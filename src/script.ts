export const moods = {
  MYSTERIOUS: 'Mistério', CINEMATIC: 'Cinematográfico', INSPIRATIONAL: 'Inspirador',
  DRAMATIC: 'Dramático', CALM: 'Calmo',
}
export const effects = { ZOOM_IN: 'Zoom in', ZOOM_OUT: 'Zoom out', STATIC: 'Estático' }
export const transitions = {
  CUT: 'Corte direto', AUTO: 'Automática', FADE: 'Fusão suave',
  FADE_BLACK: 'Fade para preto', DISSOLVE: 'Dissolução',
}
export type Transition = keyof typeof transitions

export type Scene = {
  narration: string
  mediaKeywords: string[]
  effect: keyof typeof effects
  transition?: Transition | null
  transitionDuration?: number | null
}

export type Script = {
  title: string
  language: string
  description?: string | null
  hashtags?: string[] | null
  musicMood: keyof typeof moods
  scenes: Scene[]
}

export function changeTransition(script: Script, index: number, type: Transition, seconds?: number): Script {
  const scenes = [...script.scenes]
  const scene = { ...scenes[index], transition: type }
  if (type === 'CUT' || seconds == null) delete scene.transitionDuration
  else scene.transitionDuration = seconds
  scenes[index] = scene
  return { ...script, scenes }
}

export const example: Script = {
  title: 'Mistérios do oceano',
  language: 'pt-BR',
  musicMood: 'MYSTERIOUS',
  scenes: [
    {
      narration: 'Nas profundezas do oceano, existe um mundo onde a luz do sol nunca chega.',
      mediaKeywords: ['deep ocean', 'underwater'],
      effect: 'ZOOM_IN',
    },
    {
      narration: 'Na escuridão, algumas criaturas produzem a própria luz para atrair suas presas.',
      mediaKeywords: ['jellyfish', 'bioluminescence'],
      effect: 'ZOOM_OUT',
    },
    {
      narration: 'Que outros segredos ainda se escondem no fundo do mar?',
      mediaKeywords: ['ocean floor', 'deep sea'],
      effect: 'STATIC',
    },
  ],
}

// Match Java String.strip(), including its treatment of non-breaking spaces.
function strip(text: string) {
  // oxlint-disable-next-line no-control-regex -- Java also strips the four ASCII separators.
  return text.replace(/^[\t-\r\u001c-\u0020\u1680\u2000-\u2006\u2008-\u200a\u2028\u2029\u205f\u3000]+|[\t-\r\u001c-\u0020\u1680\u2000-\u2006\u2008-\u200a\u2028\u2029\u205f\u3000]+$/gu, '')
}

function filled(value: unknown, max = Infinity): value is string {
  return typeof value === 'string' && value.length <= max && strip(value).length > 0
}
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

type Validation = { error: string } | { script: Script; count: number }

export function validate(text: string): Validation {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { error: text.trim() ? 'JSON inválido. Confira as aspas, vírgulas e chaves.' : 'Cole um roteiro ou carregue o exemplo.' }
  }
  if (!object(data)) return { error: 'O roteiro deve ser um objeto JSON.' }
  if (!filled(data.title, 200)) return { error: 'Informe um título de até 200 caracteres.' }
  if (typeof data.language !== 'string' || data.language.toLowerCase() !== 'pt-br')
    return { error: 'Use "pt-BR" em language.' }
  if (data.description != null && (typeof data.description !== 'string' || data.description.length > 2000))
    return { error: 'A descrição deve ser um texto de até 2.000 caracteres.' }
  if (data.hashtags != null && (!Array.isArray(data.hashtags) || data.hashtags.length > 15 || !data.hashtags.every(h => filled(h))))
    return { error: 'Use uma lista de até 15 hashtags com texto.' }
  if (typeof data.musicMood !== 'string' || !Object.hasOwn(moods, data.musicMood))
    return { error: 'Em musicMood, use ' + Object.keys(moods).join(', ') + '.' }
  if (!Array.isArray(data.scenes) || !data.scenes.length || data.scenes.length > 10)
    return { error: 'Inclua de 1 a 10 cenas em scenes.' }

  const narration: string[] = []
  for (const [index, scene] of data.scenes.entries()) {
    const label = 'Cena ' + (index + 1) + ' — '
    if (!object(scene) || !filled(scene.narration, 1000))
      return { error: label + 'informe uma narração de até 1.000 caracteres.' }
    const keys = scene.mediaKeywords
    if (!Array.isArray(keys) || !keys.length || keys.length > 5 || !keys.every(k => filled(k, 100)))
      return { error: label + 'use de 1 a 5 palavras-chave de até 100 caracteres cada.' }
    if (typeof scene.effect !== 'string' || !Object.hasOwn(effects, scene.effect))
      return { error: label + 'use ZOOM_IN, ZOOM_OUT ou STATIC em effect.' }
    const type = scene.transition ?? 'CUT'
    if (typeof type !== 'string' || !Object.hasOwn(transitions, type))
      return { error: label + 'use CUT, AUTO, FADE, FADE_BLACK ou DISSOLVE em transition.' }
    if (index === 0 && type !== 'CUT')
      return { error: label + 'a primeira cena não tem transição de entrada.' }
    const seconds = scene.transitionDuration
    if (seconds != null && type === 'CUT')
      return { error: label + 'remova transitionDuration para usar corte direto.' }
    if (seconds != null && (typeof seconds !== 'number' || seconds < 0.1 || seconds > 1.5))
      return { error: label + 'use transitionDuration entre 0.1 e 1.5 segundos.' }
    narration.push(strip(scene.narration))
  }
  const count = narration.join(' ').length
  if (count > 2000) return { error: 'Narração com ' + count + ' caracteres. Reduza para até 2.000.' }
  return { script: data as Script, count }
}
