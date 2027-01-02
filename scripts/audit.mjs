import { readFileSync, statSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const catalog = JSON.parse(readFileSync('assets-manifest.json', 'utf8'))
const score = JSON.parse(readFileSync('scripts/score.json', 'utf8'))
const checked = new Set()
const ids = new Set(),
  paths = new Set()
for (const row of catalog) {
  const { id, relativePath, source, model, license, prompt, fallback, loop, type, metrics } = row
  assert.ok(!ids.has(id) && !paths.has(relativePath), id)
  ids.add(id)
  paths.add(relativePath)
  assert.match(relativePath, /^assets\/[a-z]+\/[0-9a-z]+\.(webp|ogg)$/)
  assert.equal(relativePath, 'assets/' + id + (type === 'image' ? '.webp' : '.ogg'))
  assert.ok(
    source === 'local-llm-asset' && model && license && prompt && fallback && typeof loop === 'boolean',
  )
  const file = 'public/' + relativePath
  assert.ok(statSync(file).size > 1000, file)
  const bytes = readFileSync(file)
  assert.equal(bytes.toString('ascii', 0, 4), type === 'image' ? 'RIFF' : 'OggS', file)
  if (type === 'bgm') {
    assert.ok(metrics.seconds > 45 && metrics.peak < 1, id)
    if (id === 'bgm/title' || id === 'bgm/ending') {
      assert.ok(metrics.crossfadeMs > 0 && loop, id)
    } else {
      const key = id.slice(4)
      if (key.startsWith('witch')) {
        assert.ok(metrics.introRms >= metrics.rms * 0.9, 'Quiet opening ' + key)
      }
      const ticks = score[key]
      assert.ok(Number.isInteger(ticks) && ticks > 0, id)
      assert.equal(loop, false, id)
      assert.equal(metrics.gameTicks, ticks, id)
      assert.equal(metrics.seconds, ticks / 60, id)
      // The last Ogg page records the number of decoded PCM frames.
      const header = bytes.indexOf('\x01vorbis')
      const last = bytes.lastIndexOf('OggS')
      assert.ok(header > 0 && last > header && bytes[last + 5] & 4, id)
      const rate = bytes.readUInt32LE(header + 12)
      const frames = Number(bytes.readBigUInt64LE(last + 6))
      assert.equal(rate, metrics.sampleRate, id)
      assert.equal(frames, metrics.frames, id)
      assert.equal(frames * 60, ticks * rate, id)
      checked.add(key)
    }
  }
}
assert.equal(checked.size, 16)
assert.equal(checked.size, Object.keys(score).length)
console.log(
  'Verified maximum combat duration in seconds',
  Object.values(score).reduce((a, b) => a + b, 0) / 60,
)
for (const name of readdirSync('public/assets', { recursive: true })) {
  if (/\.(webp|ogg)$/.test(name)) assert.ok(paths.has('assets/' + name.replaceAll('\\', '/')), name)
}
const stages = readFileSync('src/data/stages.ts', 'utf8')
for (const [, kind, name] of stages.matchAll(/(art|body|familiar|champion):\s*['"]([a-z]+)['"]/g))
  assert.ok(ids.has((kind === 'art' ? 'stage/' : 'sprite/') + name), name)
for (let i = 1; i <= 8; i++)
  for (const scene of ['arena', 'route']) assert.ok(ids.has('stage/' + scene + i))
for (const key of [
  'title',
  'ending',
  ...Array.from({ length: 8 }, (_, i) => ['road' + (i + 1), 'witch' + (i + 1)]).flat(),
])
  assert.ok(ids.has('bgm/' + key), key)
for (let i = 1; i <= 8; i++) {
  for (const kind of ['scout', 'warden']) assert.ok(ids.has('sprite/' + kind + i))
  for (let j = 1; j <= (i === 8 ? 4 : 3); j++) assert.ok(ids.has('skill/spell' + i + j))
  assert.ok(ids.has('skill/veil' + i))
  assert.ok(ids.has('vfx/seal' + i))
  assert.ok(ids.has('vfx/omen' + i))
}
for (const key of ['salvo', 'lumen', 'novaheart', 'volley', 'cannon', 'requiem'])
  assert.ok(ids.has('skill/' + key))
for (const key of [
  'sprite/seren',
  'sprite/panel',
  'sprite/sentinel',
  'vfx/orbit',
  'vfx/prism',
  'vfx/wing',
  'vfx/petal',
  'vfx/flare',
  'vfx/moon',
  'title/sidera',
  'title/dawn',
  'title/guardian1',
  'stage/city',
])
  assert.ok(ids.has(key))
for (const name of [
  'shots',
  'charge',
  'fire',
  'stream',
  'fade',
  'graze',
  'hurt',
  'burst',
  'shift',
  'cursor',
  'decide',
  'nova',
  'alert',
  'chime',
  'arc',
  'bloom',
])
  assert.ok(ids.has('sfx/' + name))
console.log('OK', ids.size, 'local assets,', catalog.filter(x => x.type === 'bgm').length, 'music tracks')
