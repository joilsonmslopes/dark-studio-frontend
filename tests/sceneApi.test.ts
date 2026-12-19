import test from 'node:test'
import assert from 'node:assert/strict'
import { sceneApi } from '../src/sceneApi.ts'
import { createGeneration, type Generation } from '../src/generation.ts'
import { videoApi, type VideoJob } from '../src/videoApi.ts'

const id = crypto.randomUUID()
const job: VideoJob = { id: crypto.randomUUID(), status: 'PENDING', error: null }
const signal = new AbortController().signal

test('preview, explicit search and revision send only the selected candidate', async () => {
  const calls: string[] = []
  const api = sceneApi(async (url, init) => {
    calls.push(String(url))
    if (calls.length === 1) return Response.json([{ number: 1, narration: 'Test', keywords: ['sea'], provider: 'Local' }])
    if (calls.length === 2) {
      assert.equal(init?.body, JSON.stringify({ query: 'sea' }))
      return Response.json([{ id: 3, preview: 'https://cdn.pixabay.com/test.jpg', author: 'Test' }])
    }
    assert.ok(init?.body instanceof FormData)
    assert.deepEqual([...init.body], [['query', 'sea'], ['imageId', '3']])
    return Response.json(job, { status: 202 })
  })
  const url = '/api/videos/' + id + '/scenes'
  await api.list(id, signal)
  assert.deepEqual(calls, [url])
  const results = await api.search(id, 1, 'sea', signal)
  assert.deepEqual(await api.revise(id, 1, { query: 'sea', imageId: results[0].id }, signal), job)
  assert.deepEqual(calls, [url, url + '/1/alternatives', url + '/1/revisions'])
})

test('upload omits the original filename and handles failures without retrying', async () => {
  const file = new File(['a'], 'private.png', { type: 'image/png' })
  for (const status of [400, 404, 409, 413, 429, 502]) {
    let count = 0
    const api = sceneApi(async (_, init) => {
      count++
      assert.ok(init?.body instanceof FormData)
      const part = init.body.get('file')
      assert.ok(part instanceof File && part.name === 'image')
      return new Response('private', { status })
    })
    await assert.rejects(api.revise(id, 7, { file, author: '' }, signal), { status })
    assert.equal(count, 1)
  }
})

test('after a restart only the new job is polled, without generating narration', async () => {
  const calls: string[] = []
  const states: Generation[] = []
  const flow = createGeneration(state => states.push(state), videoApi(async (url, init) => {
    calls.push(init?.method + ' ' + url)
    if (calls.length === 1) return new Response(null, { status: 404 })
    return Response.json({ ...job, status: 'COMPLETED' })
  }))
  await flow.open({ id, title: 'Test' })
  await flow.followRevision(job)
  assert.deepEqual(calls, ['GET /api/videos/' + id, 'GET /api/videos/' + job.id])
  const last = states.at(-1)
  assert.ok(last?.phase === 'job' && last.job.status === 'COMPLETED' && last.title.includes('Revisão'))
})
