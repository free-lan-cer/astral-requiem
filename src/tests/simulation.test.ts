import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { collide, graze, rayDistance } from '../game/systems/collision'
import { controls } from '../game/core/input'
import { Clock } from '../game/core/loop'
import { Random } from '../game/core/pool'
import { Player } from '../game/entities/player'
import { Barrage, laserState } from '../game/combat/barrage'
import { World } from '../game/core/world'
import { stages, totalPhases, validateStages } from '../data/stages'
import {
  patterns,
  tuning,
  validatePattern,
  modes,
  difficulties,
  levels,
  type Pattern,
} from '../data/patterns'
import { timeline } from '../game/stages/waves'
import { restore, initial } from '../app/save'

const start = { stage: 0, level: 'normal', practice: false } as const
const empty = controls()
test('3 px hitbox and one graze per pooled bullet', () => {
  const p = { x: 0, y: 0 },
    b = { x: 7, y: 0, grazed: false }
  assert.equal(collide(p, b, 4), true)
  assert.equal(graze(p, b, 4), false)
  b.x = 21
  assert.equal(graze(p, b, 4), false)
  b.x = 20
  assert.equal(graze(p, b, 4), true)
  assert.equal(graze(p, b, 4), false)
  const world = new World(start)
  for (let i = 0; i < 2; i++) {
    world.barrage.add(252, 539, 0, 0, 0)
    world.step(empty)
    world.step(empty)
    world.barrage.clear()
  }
  assert.equal(world.grazes, 2)
  assert.ok(world.player.mana > 35)
})
test('movement normalized and focus slows movement', () => {
  const p = new Player(3)
  p.move({ ...empty, focus: true, up: true, left: true })
  assert.ok(Math.abs(Math.hypot(p.x - 240, p.y - 539) - 2) < 0.001)
  for (let i = 0; i < 120; i++) p.move({ ...empty, right: true })
  assert.equal(p.x, 469)
})
test('X has a minimum cost, release scales with charge, C alone cancels bullets', () => {
  const w = new World(start),
    p = w.player
  p.mana = 24
  p.charge = 90
  assert.equal(p.fire(), false)
  assert.equal(p.mana, 24)
  p.mana = 25
  assert.equal(p.fire(), true)
  assert.equal(p.mana, 0)
  const first = p.beam!
  const big = new Player(5)
  big.mana = 100
  big.charge = 90
  assert.ok(big.fire())
  assert.ok(big.beam!.width > first.width && big.beam!.time > first.time && big.beam!.damage > first.damage)
  w.barrage.add(230, 200, 0, 10, 0)
  w.step(empty)
  assert.equal(w.barrage.pool.live.length, 1)
  w.step({ ...empty, special: true })
  w.step({ ...empty, special: true })
  assert.equal(w.barrage.pool.live.length, 0)
  assert.equal(p.bombs, 2)
  assert.ok(p.invulnerable > 120)
  const release = new World(start)
  for (let i = 0; i < 10; i++) release.step({ ...empty, charge: true })
  release.step(empty)
  assert.ok(release.player.beam)
  assert.ok(release.player.mana < 10)
})
test('hit, invulnerability, game over, retry and pause', () => {
  const w = new World(start),
    p = w.player
  p.invulnerable = 0
  w.barrage.add(p.x, p.y, 0, 0, 0)
  w.step(empty)
  assert.equal(p.lives, 2)
  for (let t = 0; t < 119; t++) w.step(empty)
  assert.equal(p.lives, 2)
  w.pause(true)
  w.step({ ...empty, special: true })
  assert.equal(w.time, 120)
  w.pause(false)
  w.step(empty)
  assert.equal(p.lives, 1)
  for (let t = 0; t < 120; t++) w.step(empty)
  assert.equal(w.state, 'lost')
  const reset = new World(w.start)
  assert.equal(reset.player.lives, 3)
  assert.equal(reset.state, 'road')
  assert.equal(reset.score, 0)
})
test('reject unsupported pattern, missing asset, invalid numeric values and excess counts', () => {
  for (const bad of [
    { mode: 'bogus' },
    { interval: 0 },
    { speed: Infinity },
    { speed: NaN },
    { count: 100 },
    { repeat: -1 },
    { delay: -1 },
    { lifetime: 0.5 },
    { form: 'unknown' },
    { mode: 'laser', count: 6 },
  ])
    assert.throws(() => validatePattern({ ...patterns.halo, ...bad } as Pattern))
  assert.throws(() => validateStages([{ ...stages[0], art: '' }]))
  assert.throws(() => validateStages([{ ...stages[0], waves: ['bad' as 'tick'] }]))
  assert.deepEqual(new Set(Object.values(patterns).map(p => p.mode)), new Set(modes))
})
test('laser telegraph is not live, fires along the fixed ray, then fades', () => {
  const w = new World(start)
  const { player: p, barrage: b } = w
  p.invulnerable = 0
  b.emit('prism', 0, { x: 240, y: 100 }, p, () => {})
  const ray = b.lasers[0]
  assert.equal(laserState(ray), 'warning')
  assert.equal(rayDistance({ x: 10, y: 10 }, { x: 10, y: 5 }, Math.PI / 2) < 0.001, true)
  ray.angle = Math.PI / 2
  for (let i = 1; i < ray.warning; i++) w.step(empty)
  assert.equal(p.lives, 3)
  w.step(empty)
  assert.equal(p.lives, 2)
  assert.equal(laserState(ray), 'active')
  for (let i = 0; i < ray.active; i++) w.step(empty)
  assert.equal(laserState(ray), 'fading')
  assert.ok(rayDistance({ x: 10, y: 5 }, { x: 10, y: 100 }, Math.PI / 2) > 90)
})
test('seeded random streams and random meteor positions repeat', () => {
  const sample = (seed: number) => {
    const b = new Barrage('normal', new Random(seed))
    b.emit('shower', 0, { x: 1, y: 50 }, { x: 240, y: 560 }, () => {})
    return b.pool.live.map(p => p.x)
  }
  assert.deepEqual(sample(100), sample(100))
  assert.notDeepEqual(sample(1), sample(2))
})
test('difficulty changes capped density, speed, HP and lives', () => {
  assert.deepEqual(
    levels.map(l => tuning(patterns.halo, l).count),
    [12, 20, 30],
  )
  assert.deepEqual(
    levels.map(l => new World({ ...start, level: l }).player.lives),
    [5, 3, 2],
  )
  for (const level of levels) {
    const w = new World({ ...start, level, phase: 1 })
    const d = difficulties[level]
    assert.equal(w.boss.max, Math.round(d.hp * w.spell.hp))
    assert.equal(tuning(patterns.halo, level).speed, d.speed * patterns.halo.speed)
    for (let i = 0; i < 4200; i++) w.barrage.add(42, 42, 0, 42, 0)
    assert.equal(w.barrage.pool.live.length, d.cap)
  }
})
test('clock catches up within five ticks, inactive tab does not advance', () => {
  const c = new Clock()
  let ticks = 0
  c.run(10, false, () => ticks++)
  c.run(1010, false, () => ticks++)
  assert.ok(ticks >= 4 && ticks <= 5)
  const before = ticks
  c.run(5010, true, () => ticks++)
  c.run(28010, false, () => ticks++)
  assert.equal(ticks, before)
})
test('HP or timeout triggers clean phase transition followed by intro', () => {
  const w = new World(start)
  w.begin(0)
  assert.equal(w.state, 'arrival')
  assert.equal(w.musicSeconds, 0)
  for (let i = 0; i < 170; i++) w.step(empty)
  w.pause(true)
  for (let i = 0; i < 120; i++) w.step(empty)
  assert.equal(w.musicSeconds, 170 / 60)
  w.pause(false)
  assert.equal(w.state, 'boss')
  w.barrage.add(44, 44, 0, 0, 0)
  w.boss.hp = 0
  w.step(empty)
  assert.equal(w.phase, 1)
  assert.equal(w.musicSeconds, 171 / 60)
  assert.equal(w.barrage.pool.live.length, 0)
  for (let i = 0; i < 96; i++) w.step(empty)
  w.timer = w.spell.seconds * 60 - 1
  w.step(empty)
  assert.equal(w.phase, 2)
  assert.equal(w.barrage.pool.live.length, 0)
})
test('every practice entry ends after the selected phase', () => {
  for (const [stage, scene] of stages.entries())
    for (const phase of scene.phases.keys()) {
      const w = new World({ ...start, practice: true, stage, phase })
      assert.equal(w.spell, scene.phases[phase])
      for (let i = 0; i < 171; i++) w.step(empty)
      w.boss.hp = 0
      for (let i = 0; i < 130; i++) w.step(empty)
      assert.equal(w.state, 'clear')
    }
})
test('six connected stages and 19 phases with natural timeout, road and clear timing', () => {
  const cues: Record<string, number> = {}
  let w = new World(start),
    frames = 0,
    seen = 0
  for (const [stage, scene] of stages.entries()) {
    assert.equal(w.start.stage, stage)
    assert.ok(timeline(scene, stage).length > 35)
    if (!stage) assert.equal(w.roadLength, 5400)
    w.player.invulnerable = 1e7
    const phases = new Set<number>()
    while (!w.finished && w.time < 60000) {
      const id = w.music
      const played = cues[id] ?? 0
      assert.equal(w.musicSeconds, played / 60)
      cues[id] = played + 1
      w.step(empty)
      if (w.state === 'boss') phases.add(w.phase)
    }
    assert.equal(w.state, 'clear')
    seen += phases.size
    frames += w.time
    assert.equal(w.misses, 0)
    assert.ok(w.bonus > 0)
    if (stage < 5) {
      const next = new World(w.next())
      assert.equal(next.score, w.score)
      w = next
    }
  }
  assert.equal(seen, totalPhases)
  assert.equal(seen, 19)
  assert.deepEqual(cues, JSON.parse(readFileSync('scripts/score.json', 'utf8')))
  assert.ok(frames >= 45 * 3600 && frames <= 60 * 3600)
  console.log('Timeout route incl. transitions (minutes)', frames / 3600)
})
test('versioned data, corruption recovery, bounds and disabled storage', () => {
  const get = (s: string) => restore({ getItem: () => s })
  assert.deepEqual(get('{'), initial())
  assert.deepEqual(get('{"version":2}'), initial())
  assert.deepEqual(
    restore({
      getItem() {
        throw Error('disabled')
      },
    }),
    initial(),
  )
  const p = get(
    '{"version":1,"options":{"bgm":120,"sfx":-1,"shake":"yes"},"best":{"hard":4500,"normal":-3},"cleared":{"hard":8}}',
  )
  assert.equal(p.options.bgm, 100)
  assert.equal(p.options.sfx, 0)
  assert.equal(p.options.shake, true)
  assert.equal(p.best.hard, 4500)
  assert.equal(p.best.normal, 0)
  assert.equal(p.cleared.hard, 6)
})
