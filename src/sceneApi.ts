import { ApiError, isJob } from './videoApi.ts'

export type SceneView = { number: number; narration: string; keywords: string[]; provider: string }
export type Candidate = { id: number; preview: string; author: string }
export type Choice = { file: File; author: string } | { query: string; imageId: number }

const errors: Record<number, string> = {
  400: 'Imagem inválida ou seleção expirada. Confira o arquivo ou refaça a busca.',
  404: 'A cena ou a pasta do vídeo não foi encontrada.',
  409: 'Vídeo ocupado ou arquivos e créditos locais incompletos.',
  413: 'O arquivo ultrapassa 8 MB.',
  429: 'Fila cheia. Aguarde antes de tentar outra vez.',
  502: 'Não foi possível obter imagens do Pixabay.',
}

export function scenesUrl(id: string) {
  return '/api/videos/' + encodeURIComponent(id) + '/scenes'
}

export function sceneApi(request: typeof fetch = fetch) {
  async function send(url: string, signal: AbortSignal, init: RequestInit = {}, expected = 200) {
    try {
      const response = await request(url, { ...init, cache: 'no-store', redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]) })
      if (response.status !== expected)
        throw new ApiError(errors[response.status] ?? 'Resposta inesperada da API.', response.status)
      return await response.json()
    } catch (error) {
      if (signal.aborted || error instanceof ApiError) throw error
      throw new ApiError(expected === 202 ? 'Envio não confirmado. Confira o servidor antes de repetir.'
        : 'Falha na consulta. Verifique a API local.')
    }
  }
  return {
    async list(id: string, signal: AbortSignal): Promise<SceneView[]> {
      const data = await send(scenesUrl(id), signal)
      if (!Array.isArray(data) || !data.length || data.length > 10 || !data.every((s, i) =>
        s?.number === i + 1 && typeof s.narration === 'string' && Array.isArray(s.keywords)
        && s.keywords.every((k: unknown) => typeof k === 'string') && typeof s.provider === 'string'))
        throw new ApiError('Cenas inválidas.')
      return data
    },
    async search(id: string, number: number, query: string, signal: AbortSignal): Promise<Candidate[]> {
      const data = await send(scenesUrl(id) + '/' + number + '/alternatives', signal, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }),
      })
      if (!Array.isArray(data) || !data.every(c => Number.isSafeInteger(c?.id)
        && typeof c.preview === 'string' && /^https:\/\/(cdn\.)?pixabay\.com\//i.test(c.preview)
        && typeof c.author === 'string')) throw new ApiError('Alternativas inválidas.')
      return data
    },
    async revise(id: string, number: number, choice: Choice, signal: AbortSignal) {
      const body = new FormData()
      if ('file' in choice) {
        body.set('file', choice.file, 'image')
        body.set('author', choice.author)
      } else {
        body.set('query', choice.query)
        body.set('imageId', String(choice.imageId))
      }
      const job = await send(scenesUrl(id) + '/' + number + '/revisions', signal, {
        method: 'POST', headers: { 'X-Dark-Studio': 'revision' }, body,
      }, 202)
      if (!isJob(job) || job.id === id) throw new ApiError('A API não confirmou a nova versão.')
      return job
    },
  }
}
