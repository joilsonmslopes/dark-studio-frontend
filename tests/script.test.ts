import test from 'node:test'
import assert from 'node:assert/strict'
import { validate, example } from '../src/script.ts'

const scene = example.scenes[0]
const check = (fields: object) => validate(JSON.stringify({ ...example, ...fields }))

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
