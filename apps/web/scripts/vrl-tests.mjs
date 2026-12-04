import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { test } from 'node:test'
import ts from 'typescript'

const root = new URL('../src/vrl/', import.meta.url)
const urls = new Map()
async function moduleUrl(name) {
  if (urls.has(name)) return urls.get(name)
  const source = await readFile(new URL(name + '.ts', root), 'utf8')
  let js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  for (const match of [...js.matchAll(/from ['"]\.\/(\w+)['"]/g)]) {
    js = js.replace(match[0], 'from ' + JSON.stringify(await moduleUrl(match[1])))
  }
  const url = 'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
  urls.set(name, url)
  return url
}

const core = await import(await moduleUrl('core'))
const { compileDocument, localCapabilities } = await import(await moduleUrl('compiler'))
const { renderLocal } = await import(await moduleUrl('local'))
const { documentKey, loadDocument, saveDocument } = await import(await moduleUrl('storage'))
const { schema } = await import(await moduleUrl('schema'))
const { referenceMedia, vrlPrompt } = await import(await moduleUrl('prompt'))

const schemaFile = new URL('vrl.schema.json', root)
const schemaText = JSON.stringify(schema, null, 2) + '\n'
if (process.argv.includes('--write-schema')) {
  await writeFile(schemaFile, schemaText)
} else {
  assert.equal(await readFile(schemaFile, 'utf8'), schemaText, 'Run npm run vrl:schema to synchronize the exchange schema.')
}

const doc = (...annotations) => ({
  schemaVersion: '1.0', id: 'test-vrl', revision: 1, source: { assetId: 'original', width: 4, height: 2 },
  annotations: annotations.map((a, order) => ({ id: 'op' + order, order, enabled: true, feather: 0, ...a })),
})
const global = { kind: 'global' }
const box = (x, y, width, height) => ({ kind: 'rect', x, y, width, height })
const pixels = (value = 100) => ({ width: 4, height: 2, data: new Uint8ClampedArray(Array.from({ length: 8 }, () => [value, value, value, 255]).flat()) })
const run = (input, ...annotations) => renderLocal(input, compileDocument(doc(...annotations)))

test('registers 19 operations and validates exchange documents strictly', () => {
  assert.equal(Object.keys(core.operations).length, 19)
  assert.equal(schema.annotations, undefined)
  assert.equal(schema.properties.annotations.items.oneOf.length, 19)
  const valid = doc({ op: 'dodge', region: global, params: { ev: 0.5 } })
  assert.deepEqual(core.parseDocument(JSON.parse(core.serializeDocument(valid))), valid)
  assert.throws(() => core.parseDocument({ ...valid, schemaVersion: '2.0' }), /Version/)
  assert.throws(() => core.parseDocument(doc({ op: 'dodge', region: global, params: { ev: Infinity } })), /paramètres/)
  assert.throws(() => core.parseDocument(doc({ op: 'dodge', region: global, params: { ev: 0.5, extra: true } })), /paramètres/)
  assert.throws(() => core.parseDocument(doc({ op: 'crop', region: box(0.9, 0, 0.2, 1), params: {} })), /hors image/)
  assert.throws(() => core.parseDocument(doc({ op: 'rotate', region: global, params: { degrees: 90 } },
    { op: 'crop', region: box(0, 0, 1, 1), params: {} })), /une seule/)
})

test('applies dodge and burn while preserving source and pixels outside the region', async () => {
  const input = pixels()
  const { pixels: corrected } = await run(input,
    { op: 'dodge', region: box(0, 0, 0.5, 1), params: { ev: 0.5 } },
    { op: 'burn', region: box(0.5, 0, 0.25, 1), params: { ev: -0.5 } },
    { op: 'preserve', region: box(0.25, 0, 0.25, 1), params: {} })
  assert.deepEqual([0, 4, 8, 12].map((i) => corrected.data[i]), [141, 100, 71, 100])
  assert.deepEqual(input.data, pixels().data)
})

test('executes all local tonal, color and texture adjustments', async () => {
  const input = pixels()
  input.data.set([60, 120, 180, 255], 0)
  const cases = [
    ['contrast_up', { amount: 100 }, [0, 112, 232]],
    ['contrast_down', { amount: 100 }, [128, 128, 128]],
    ['saturate', { amount: 100 }, [8, 128, 248]],
    ['desaturate', { amount: 100 }, [112, 112, 112]],
    ['warm', { amount: 100 }, [108, 120, 132]],
    ['cool', { amount: 100 }, [12, 120, 228]],
    ['sharpen', { amount: 100 }, [38, 131, 224]],
    ['soften', { amount: 100 }, [82, 109, 136]],
    ['recolor', { amount: 100, color: '#4477AA' }, [68, 119, 170]],
  ]
  for (const [op, params, expected] of cases) {
    const result = await run(input, { op, region: box(0, 0, 0.25, 0.5), params })
    assert.deepEqual([...result.pixels.data.subarray(0, 3)], expected, op)
    assert.deepEqual(result.pixels.data.subarray(4), input.data.subarray(4), op)
  }
})

test('crops and rotates last, preserving dimensions and audit context', async () => {
  const result = await run(pixels(), { op: 'crop', region: box(0.25, 0, 0.5, 1), params: {} },
    { op: 'dodge', region: global, params: { ev: 1 } })
  assert.deepEqual([result.pixels.width, result.pixels.height, result.pixels.data[0]], [2, 2, 200])
  assert.equal(result.manifest.engine, localCapabilities.id)
  const rotated = await run(pixels(), { op: 'rotate', region: global, params: { degrees: 90 } })
  assert.deepEqual([rotated.pixels.width, rotated.pixels.height], [2, 4])
})

test('duplicates from a snapshot and refuses protected origins or destinations', async () => {
  const input = pixels()
  input.data[0] = 45
  const clone = { op: 'clone', region: box(0, 0, 0.25, 0.5), params: {
    sourceAnchor: { x: 0.125, y: 0.25 }, targetAnchor: { x: 0.375, y: 0.25 },
  } }
  assert.equal((await run(input, clone)).pixels.data[4], 45)
  await assert.rejects(run(input, clone, { op: 'preserve', region: box(0.25, 0, 0.25, 0.5), params: {} }), /protégée/)
})

test('blocks unsupported rendering before execution and ignores disabled instructions', () => {
  const remove = { op: 'remove', region: box(0, 0, 0.25, 1), params: { fill: 'content_aware' } }
  assert.throws(() => compileDocument(doc(remove)), /inpainting/)
  assert.throws(() => compileDocument(doc({ op: 'dodge', region: { kind: 'mask', assetId: 'mask' }, params: { ev: 1 } })), /fichiers de masque/)
  assert.equal(compileDocument(doc({ ...remove, enabled: false }, { op: 'dodge', region: global, params: { ev: 1 } })).steps.length, 1)
})

test('stores valid revisions by account and image and detects stale writes', () => {
  const values = new Map()
  globalThis.localStorage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }
  const key = documentKey('account-a', 'original')
  const original = doc({ op: 'preserve', region: global, params: {} })
  saveDocument(key, original, null)
  assert.deepEqual(loadDocument(key), original)
  assert.equal(loadDocument(documentKey('account-b', 'original')), null)
  assert.throws(() => saveDocument(key, { ...original, revision: 2 }, null), /autre onglet/)
  saveDocument(key, { ...original, revision: 2 }, 1)
  assert.equal(loadDocument(key).revision, 2)
})

test('« Générer ici » carries a prompt, validates it and only runs through a generation model', () => {
  const create = (prompt, reference = '') => ({ op: 'create', region: box(0.25, 0, 0.5, 1), params: { prompt, reference } })
  const valid = doc(create('a golden watch on the wrist'))
  assert.deepEqual(core.parseDocument(JSON.parse(core.serializeDocument(valid))), valid)
  assert.deepEqual(core.createAnnotation('create', global, 0).params, { prompt: '', reference: '' })
  assert.throws(() => core.parseDocument(doc(create('x'.repeat(501)))), /paramètres/)
  assert.throws(() => core.parseDocument(doc({ op: 'create', region: global, params: {} })), /paramètres/)
  assert.throws(() => compileDocument(valid), /Générer depuis ces annotations/)
  const prompt = vrlPrompt(valid, true)
  assert.match(prompt, /1\. Generate inside the rectangular area .*: a golden watch on the wrist\./)
  assert.match(prompt, /change nothing outside this area/)
  assert.doesNotMatch(prompt, /reference image 3/)
})

test('« Générer ici » can take an image of the gallery as reference', () => {
  const create = (prompt, reference) => ({ op: 'create', region: box(0.25, 0, 0.5, 1), params: { prompt, reference } })
  const watch = doc(create('a watch', 'media-watch'), create('a ring', 'media-ring'), create('a bracelet', 'media-watch'))
  assert.deepEqual(core.parseDocument(JSON.parse(core.serializeDocument(watch))), watch)
  assert.throws(() => core.parseDocument(doc(create('a watch', 42))), /paramètres/)
  assert.deepEqual(referenceMedia(watch), ['media-watch', 'media-ring'])
  const prompt = vrlPrompt(watch, { marks: 2, media: new Map([['media-watch', 3], ['media-ring', 4]]) })
  assert.match(prompt, /^Edit the photo in reference image 1\.\nReference image 2 is the same photo with numbered retouching marks/)
  assert.match(prompt, /1\. Generate .*: a watch, using the item shown in reference image 3 as the visual model/)
  assert.match(prompt, /2\. Generate .*: a ring, using the item shown in reference image 4 /)
  assert.match(prompt, /3\. Generate .*: a bracelet, using the item shown in reference image 3 /)
  // Without room for it (reference not wired), the zone still describes what to create.
  assert.doesNotMatch(vrlPrompt(watch, { media: new Map() }), /reference image [2-9]/)
  assert.match(vrlPrompt(watch, false), /^Edit the reference photo\./)
})
