import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { createGeneration, type Generation } from '../src/generation.ts'
import { videoApi, type VideoStatus } from '../src/videoApi.ts'
import { example, validate } from '../src/script.ts'
import { createHistory, readHistory, saveHistory } from '../src/history.ts'
import { fileUrl } from '../src/videoApi.ts'

const id = crypto.randomUUID()
const script = validate(JSON.stringify(example))
assert.ok('count' in script)
const count = script.count
const job = (status: VideoStatus, code = 200) => Response.json({
  id, status, error: status === 'FAILED' ? 'Synthetic failure' : null,
}, { status: code })

function setup(request: typeof fetch, interval = 1) {
  const states: Generation[] = []
  const flow = createGeneration(state => states.push(state), videoApi(request), interval)
  const review = () => flow.review(example, count)
  return { flow, states, review }
}

test('requires explicit confirmation, consumes it once and stops on completion', async () => {
  const calls: string[] = []
  const post = Promise.withResolvers<Response>()
  const { flow, states, review } = setup(async (url, init) => {
    calls.push(init?.method + ' ' + url)
    if (init?.method === 'POST') {
      assert.deepEqual(JSON.parse(String(init.body)), example)
      return post.promise
    }
    return job('COMPLETED')
  })
  await flow.confirm()
  review()
  assert.deepEqual(states.at(-1), { phase: 'confirm', script: example, count })
  flow.dismiss()
  await flow.confirm()
  assert.equal(calls.length, 0)
  review()
  const first = flow.confirm()
  review()
  await flow.confirm()
  assert.deepEqual(calls, ['POST /api/videos'])
  post.resolve(job('PENDING', 202))
  await first
  await delay(30)
  assert.deepEqual(calls, ['POST /api/videos', 'GET /api/videos/' + id])
  assert.deepEqual(states.slice(-3).map(s => s.phase === 'job' ? s.job.status : s.phase),
    ['sending', 'PENDING', 'COMPLETED'])
  flow.stop()
})

test('waits for each GET and stops after FAILED', async () => {
  const pending = Promise.withResolvers<Response>()
  let gets = 0
  const { flow, review, states } = setup(async (_, init) => {
    if (init?.method === 'POST') return job('PENDING', 202)
    return ++gets === 1 ? pending.promise : job('FAILED')
  })
  review()
  await flow.confirm()
  await delay(20)
  assert.equal(gets, 1)
  pending.resolve(job('PROCESSING'))
  await delay(30)
  assert.equal(gets, 2)
  assert.deepEqual(states.filter(s => s.phase === 'job').map(s => s.job.status),
    ['PENDING', 'PROCESSING', 'FAILED'])
  flow.stop()
})

test('cleanup cancels scheduled polls and aborts in-flight GETs without stale updates', async () => {
  for (const immediate of [true, false]) {
    let signal: AbortSignal | undefined
    const pending = Promise.withResolvers<Response>()
    const { flow, review, states } = setup(async (_, init) => {
      if (init?.method === 'POST') return job('PROCESSING', 202)
      signal = init?.signal ?? undefined
      return pending.promise
    })
    review()
    await flow.confirm()
    if (!immediate) await delay(20)
    flow.stop()
    pending.resolve(job('COMPLETED'))
    await delay(20)
    assert.equal(signal?.aborted, immediate ? undefined : true)
    assert.equal(states.length, 3)
  }
})

test('never retries an uncertain POST, even on connection loss', async () => {
  let calls = 0
  const { flow, review, states } = setup(async () => {
    calls++
    throw new TypeError('offline')
  })
  review()
  await flow.confirm()
  await flow.resume()
  await flow.confirm()
  await delay(20)
  const state = states.at(-1)
  assert.ok(state?.phase === 'error' && !state.id)
  assert.match(state.message, /pode ter sido aceito/)
  assert.equal(calls, 1)
})

test('communication errors retain the job and resume only GET', async () => {
  const methods: string[] = []
  const { flow, review, states } = setup(async (_, init) => {
    methods.push(init!.method!)
    if (methods.length === 1) return job('PENDING', 202)
    if (methods.length === 2) throw new TypeError('offline')
    return job('COMPLETED')
  })
  review()
  await flow.confirm()
  await delay(20)
  const failure = states.at(-1)
  assert.ok(failure?.phase === 'error' && failure.id === id)
  await Promise.all([flow.resume(), flow.resume()])
  assert.deepEqual(methods, ['POST', 'GET', 'GET'])
  const final = states.at(-1)
  assert.ok(final?.phase === 'job' && final.job.status === 'COMPLETED')
})

test('handles HTTP errors without exposing response bodies', async () => {
  for (const [status, pattern] of [[400, /roteiro/], [404, /encontrado/], [409, /conflito/],
    [429, /fila/], [503, /503/]] as const) {
    const api = videoApi(async () => new Response('private test detail', { status }))
    await assert.rejects(api.generate(example, new AbortController().signal), {
      name: 'Error', status, message: pattern,
    })
  }
})

test('rejects malformed responses, unknown statuses and mismatched job IDs', async () => {
  for (const response of [new Response('invalid'), Response.json({ id, status: 'UNKNOWN', error: null }),
    Response.json({ id: crypto.randomUUID(), status: 'COMPLETED', error: null })]) {
    await assert.rejects(videoApi(async () => response).get(id, new AbortController().signal), /inválida/)
  }
})

test('recovers after GET 404 with one explicit bodyless render and resumes polling', async () => {
  const calls: string[] = []
  const url = '/api/videos/' + id
  const { flow, states } = setup(async (target, init) => {
    calls.push(init?.method + ' ' + target)
    assert.equal(init?.body, undefined)
    if (calls.length === 1) return new Response(null, { status: 404 })
    return calls.length === 2 ? job('PENDING', 202) : job('COMPLETED')
  })
  const entry = { id, title: 'Teste' }
  await Promise.all([flow.open(entry), flow.open(entry)])
  const missing = states.at(-1)
  assert.ok(missing?.phase === 'error' && missing.missing)
  assert.deepEqual(calls, ['GET ' + url])
  await Promise.all([flow.reprocess(), flow.reprocess()])
  await delay(40)
  assert.deepEqual(calls, ['GET ' + url, 'POST ' + url + '/render', 'GET ' + url])
  const result = states.at(-1)
  assert.ok(result?.phase === 'job' && result.job.status === 'COMPLETED')
  assert.equal(fileUrl(result.job.id), url + '/file')
})

test('render failure allows GET only on resume and never falls back to generation', async () => {
  for (const code of [404, 409, 429, 503, 0]) {
    const calls: string[] = []
    const { flow, states } = setup(async (target, init) => {
      calls.push(init!.method!)
      if (init?.method === 'GET') return job('COMPLETED')
      assert.equal(target, '/api/videos/' + id + '/render')
      if (!code) throw new TypeError('offline')
      return new Response('private detail', { status: code })
    })
    await flow.open({ id, title: 'Teste' })
    await flow.reprocess()
    const state = states.at(-1)
    assert.ok(state?.phase === 'error' && !state.missing && !state.message.includes('private detail'))
    await flow.reprocess()
    await flow.resume()
    assert.deepEqual(calls, ['GET', 'POST', 'GET'])
  }
})

test('history persists only IDs and titles, filters malformed records and deduplicates', () => {
  const item = { id, title: 'Teste' }
  let value = ''
  const storage = { setItem: (_: string, data: string) => { value = data }, getItem: () => value }
  const extra = { ...item, script: example }
  saveHistory(storage, [extra])
  assert.deepEqual(JSON.parse(value), [item])
  value = JSON.stringify([null, {}, { ...item, id: '../' }, { id, title: ' ' }, item, extra])
  assert.deepEqual(readHistory(storage), [item])
  saveHistory(storage, [])
  assert.deepEqual(readHistory(storage), [])
})

test('unavailable storage keeps a session history without blocking playback', () => {
  const notices: string[] = []
  const history = createHistory(message => notices.push(message), () => { throw new Error() })
  const item = { id, title: 'Teste' }
  history.remember(item)
  history.remember(item)
  assert.deepEqual(history.list(), [item])
  assert.deepEqual(history.remove(id), [])
  assert.equal(notices.length, 1)
})

test('a late status cannot replace the next video after switching history entries', async () => {
  const pending = Promise.withResolvers<Response>()
  const other = crypto.randomUUID()
  const { flow, states } = setup(async url => String(url).endsWith(id)
    ? pending.promise : Response.json({ id: other, status: 'COMPLETED', error: null }))
  const first = flow.open({ id, title: 'Primeiro' })
  flow.dismiss()
  await flow.open({ id: other, title: 'Segundo' })
  pending.resolve(job('FAILED'))
  await first
  const last = states.at(-1)
  assert.ok(last?.phase === 'job' && last.job.id === other && last.job.status === 'COMPLETED')
})

test('queue overflow leaves the script available and requires a fresh confirmation', async () => {
  let calls = 0
  const { flow, review, states } = setup(async () => {
    calls++
    return calls === 1 ? new Response(null, { status: 429 }) : job('COMPLETED', 202)
  })
  review()
  await flow.confirm()
  const state = states.at(-1)
  assert.ok(state?.phase === 'error' && state.message.includes('fila'))
  await flow.confirm()
  await flow.resume()
  assert.equal(calls, 1)
  flow.dismiss()
  review()
  await flow.confirm()
  assert.equal(calls, 2)
  const final = states.at(-1)
  assert.ok(final?.phase === 'job' && final.job.status === 'COMPLETED')
})
