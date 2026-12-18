import { ApiError, videoApi, type VideoJob } from './videoApi.ts'
import type { Script } from './script.ts'

export type Generation =
  | { phase: 'idle' }
  | { phase: 'confirm'; script: Script; count: number }
  | { phase: 'sending' | 'checking'; title: string }
  | { phase: 'job'; title: string; job: VideoJob }
  | { phase: 'error'; title: string; message: string; id?: string }

export function createGeneration(update: (state: Generation) => void, api = videoApi(), interval = 2000) {
  let state: Generation = { phase: 'idle' }
  let controller: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function publish(next: Generation) {
    state = next
    update(next)
  }

  function stop() {
    clearTimeout(timer)
    controller?.abort()
    controller = undefined
    state = { phase: 'idle' }
  }

  async function run(title: string, input: Script | string, signal: AbortSignal) {
    if (signal.aborted) return
    try {
      const job = typeof input === 'string' ? await api.get(input, signal) : await api.generate(input, signal)
      if (signal.aborted) return
      publish({ phase: 'job', job, title })
      if (!signal.aborted && (job.status === 'PENDING' || job.status === 'PROCESSING')) {
        timer = setTimeout(() => void run(title, job.id, signal), interval)
      }
    } catch (error) {
      if (signal.aborted) return
      const message = error instanceof ApiError ? error.message : 'Não foi possível comunicar com a API.'
      if (typeof input === 'string') {
        publish({ phase: 'error', message, title, id: input })
      } else {
        const rejected = error instanceof ApiError && [400, 404, 409, 429].includes(error.status ?? 0)
        publish({ phase: 'error', title, message: rejected ? message :
          message + ' O envio pode ter sido aceito. Verifique antes de gerar novamente.' })
      }
    }
  }

  return {
    review(script: Script, count: number) {
      if (state.phase === 'idle') publish({ phase: 'confirm', script, count })
    },
    confirm() {
      if (state.phase !== 'confirm') return
      const { script } = state
      controller = new AbortController()
      // Consume confirmation synchronously, before fetch or another click.
      publish({ phase: 'sending', title: script.title })
      return run(script.title, script, controller.signal)
    },
    resume() {
      if (state.phase !== 'error' || !state.id) return
      const { title, id } = state
      controller = new AbortController()
      publish({ phase: 'checking', title })
      return run(title, id, controller.signal)
    },
    dismiss() {
      stop()
      update(state)
    },
    stop,
  }
}
