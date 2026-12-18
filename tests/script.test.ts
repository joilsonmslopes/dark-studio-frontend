import test from 'node:test'
import assert from 'node:assert/strict'
import { validate, example, changeTransition } from '../src/script.ts'

const scene = example.scenes[0]
const check = (fields: object) => validate(JSON.stringify({ ...example, ...fields }))

test('transition settings round-trip without changing the original script or narration', () => {
  const legacy = validate(JSON.stringify(example))
  assert.ok('count' in legacy)
  for (const type of ['AUTO', 'FADE', 'FADE_BLACK', 'DISSOLVE'] as const) {
    for (const duration of [undefined, 0.1, 0.55, 1.5]) {
      const updated = changeTransition(example, 1, type, duration)
      const result = validate(JSON.stringify(updated))
      assert.ok('count' in result)
      assert.equal(result.count, legacy.count)
      assert.deepEqual(result.script, updated)
      assert.equal(changeTransition(updated, 1, 'CUT').scenes[1].transitionDuration, undefined)
      assert.equal(example.scenes[1].transition, undefined)
    }
  }
})

test('rejects invalid types, durations, and an incoming blend on the first scene', () => {
  assert.ok('error' in check({ scenes: [{ ...scene, transition: 'AUTO' }] }))
  for (const fields of [{ transition: 'constructor' }, { transition: 1 }, { transitionDuration: 0.5 },
    { transition: 'CUT', transitionDuration: 0.1 }, { transition: 'AUTO', transitionDuration: 1.6 },
    { transition: 'FADE', transitionDuration: 0 }, { transition: 'FADE', transitionDuration: '0.5' }])
    assert.ok('error' in check({ scenes: [scene, { ...scene, ...fields }] }))
})

test('accepts a complete example and nullable optional fields', () => {
  assert.ok('script' in check({ description: null, hashtags: null }))
  assert.ok('script' in check({ scenes: Array(10).fill(scene) }))
})

test('rejects malformed JSON and invalid roots', () => {
  for (const text of ['{', '', 'null', '[]', '123']) assert.ok('error' in validate(text))
})

test('rejects invalid metadata and unsupported enums', () => {
  for (const fields of [{ title: ' ' }, { title: 'x'.repeat(201) }, { language: 'en' },
    { musicMood: 'constructor' }, { description: 'x'.repeat(2001) },
    { hashtags: [''] }, { hashtags: Array(16).fill('#demo') }])
    assert.ok('error' in check(fields))
})

test('enforces scene and keyword limits', () => {
  for (const scenes of [[], [null], Array(11).fill(scene)]) assert.ok('error' in check({ scenes }))
  for (const fields of [{ narration: ' ' }, { narration: 'x'.repeat(1001) }, { effect: 'NONE' },
    { mediaKeywords: [] }, { mediaKeywords: ['x'.repeat(101)] }, { mediaKeywords: Array(6).fill('a') }])
    assert.ok('error' in check({ scenes: [{ ...scene, ...fields }] }))
})

test('counts trimmed UTF-16 text and the separator between scenes at the limit', () => {
  const first = { ...scene, narration: '😀'.repeat(500) }
  const result = check({ scenes: [first, { ...scene, narration: ' ' + 'x'.repeat(999) }] })
  assert.ok('count' in result)
  assert.equal(result.count, 2000)
  assert.ok('error' in check({ scenes: [first, first] }))
})
