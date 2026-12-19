import type { Script } from './script.ts'

const statuses = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'] as const
export type VideoStatus = typeof statuses[number]
export type VideoJob = { id: string; status: VideoStatus; error: string | null }

const errors: Record<number, string> = {
  400: 'A API recusou o roteiro. Confira os campos e o limite da narração.',
  404: 'Vídeo não encontrado. A API pode ter sido reiniciada.',
  409: 'Há um conflito com o processamento ou com os recursos do vídeo.',
  429: 'A fila está cheia. Aguarde antes de tentar novamente.',
}

export class ApiError extends Error {
  readonly status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

export function isVideoId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)
}

export function fileUrl(id: string) {
  return '/api/videos/' + encodeURIComponent(id) + '/file'
}

export function isJob(value: unknown): value is VideoJob {
  if (!value || typeof value !== 'object') return false
  const job = value as Partial<VideoJob>
  return isVideoId(job.id)
    && job.status !== undefined && statuses.includes(job.status)
    && (job.error === null || typeof job.error === 'string')
}

export function videoApi(request: typeof fetch = fetch) {
  async function send(signal: AbortSignal, input: Script | string, render = false): Promise<VideoJob> {
    const known = typeof input === 'string'
    const url = known ? '/api/videos/' + encodeURIComponent(input) + (render ? '/render' : '') : '/api/videos'
    const timeout = AbortSignal.timeout(15000)
    try {
      const response = await request(url, {
        signal: AbortSignal.any([signal, timeout]),
        redirect: 'error',
        cache: 'no-store',
        ...(known ? { method: render ? 'POST' : 'GET' } : {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
        }),
      })
      if (!response.ok) {
        if (render && response.status === 404) throw new ApiError('Pasta do vídeo não encontrada na API local.', 404)
        if (render && response.status === 409) throw new ApiError('Vídeo em processamento ou recursos locais incompletos.', 409)
        throw new ApiError(errors[response.status] ?? 'A API retornou um erro inesperado (HTTP ' + response.status + ').', response.status)
      }
      const data: unknown = await response.json()
      if (response.status !== (known && !render ? 200 : 202) || !isJob(data) || (known && data.id !== input)) {
        throw new ApiError('Resposta inválida da API.')
      }
      return data
    } catch (error) {
      if (signal.aborted || error instanceof ApiError) throw error
      if (timeout.aborted) throw new ApiError('A API demorou demais para responder.')
      if (error instanceof SyntaxError) throw new ApiError('Resposta inválida da API.')
      throw new ApiError('Falha de conexão. Confira se a API local está em execução.')
    }
  }

  return {
    generate: (script: Script, signal: AbortSignal) => send(signal, script),
    get: (id: string, signal: AbortSignal) => send(signal, id),
    render: (id: string, signal: AbortSignal) => send(signal, id, true),
  }
}
