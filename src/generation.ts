import { ApiError, videoApi, type VideoJob } from './videoApi.ts'
import type { Script } from './script.ts'
import type { Production } from './history.ts'

export type Generation =
  | { phase: 'idle' }
  | { phase: 'confirm'; script: Script; count: number }
  | { phase: 'sending' | 'checking' | 'rendering'; title: string }
  | { phase: 'job'; title: string; job: VideoJob }
  | { phase: 'error'; title: string; message: string; id?: string; missing?: boolean }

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

  async function run(title: string, input: Script | string, signal: AbortSignal, render = false) {
    if (signal.aborted) return
    try {
      const job = typeof input !== 'string' ? await api.generate(input, signal)
        : render ? await api.render(input, signal) : await api.get(input, signal)
      if (signal.aborted) return
      publish({ phase: 'job', job, title })
      if (!signal.aborted && (job.status === 'PENDING' || job.status === 'PROCESSING')) {
        timer = setTimeout(() => void run(title, job.id, signal), interval)
      }
    } catch (error) {
      if (signal.aborted) return
      const message = error instanceof ApiError ? error.message : 'Não foi possível comunicar com a API.'
      if (typeof input === 'string') {
        const missing = !render && error instanceof ApiError && error.status === 404
        publish({ phase: 'error', message: render ? 'Reprocessamento não confirmado. ' + message : message, title, id: input, missing })
      } else {
        const rejected = error instanceof ApiError && [400, 404, 409, 429].includes(error.status ?? 0)
        publish({ phase: 'error', title, message: rejected ? message :
          message + ' O envio pode ter sido aceito. Verifique antes de gerar novamente.' })
      }
    }
  }

  return {
    followRevision(job: VideoJob) {
      if (!(state.phase === 'job' && state.job.status === 'COMPLETED')
        && !(state.phase === 'error' && state.missing)) return
      const title = (state.title.replace(/ · Revisão$/, '').slice(0, 188) + ' · Revisão')
      stop()
      controller = new AbortController()
      publish({ phase: 'job', title, job })
      if (job.status === 'PENDING' || job.status === 'PROCESSING') {
        return run(title, job.id, controller.signal)
      }
    },
    open({ id, title }: Production) {
      if (state.phase !== 'idle') return
      controller = new AbortController()
      publish({ phase: 'checking', title })
      return run(title, id, controller.signal)
    },
    reprocess() {
      const id = state.phase === 'job' && ['COMPLETED', 'FAILED'].includes(state.job.status)
        ? state.job.id : state.phase === 'error' && state.missing ? state.id : undefined
      if (!id || !('title' in state)) return
      const { title } = state
      controller = new AbortController()
      publish({ phase: 'rendering', title })
      return run(title, id, controller.signal, true)
    },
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
