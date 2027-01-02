import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { collide, HIT } from '../game/systems/collision'
import { trace, pathDistance } from '../game/combat/light'
import { formationState, formationPaths, formationShots, newFormation, finaleAngle } from '../game/combat/formations'
import { controls, Keys } from '../game/core/input'
import { Clock } from '../game/core/loop'
import { Random } from '../game/core/pool'
import { Player } from '../game/entities/player'
import { Barrage, laserState, windup } from '../game/combat/barrage'
import { accompaniment } from '../game/combat/accompaniment'
import { World } from '../game/core/world'
import { trialAt, trialClearance, trialRelease, type Trial } from '../game/combat/trials'
import { stages, totalPhases, validateStages, spellIcon } from '../data/stages'
import {
  patterns,
  tuning,
  validatePattern,
  modes,
  difficulties,
  levels,
  type Pattern,
} from '../data/patterns'
import { Enemy } from '../game/entities/enemy'
import { timeline } from '../game/stages/waves'
import { restore, initial } from '../app/save'

const start = { stage: 0, level: 'normal', practice: false } as const
const empty = controls()
test('Single spell practice locks bombs and a first hit ends the attempt, even on the last tick', () => {
  for(const level of levels) for(const [stage,scene] of stages.entries()) for(const phase of scene.phases.keys()) {
    const w=new World({level,stage,phase,practice:true,bombs:5})
    assert.equal(w.player.lives,1)
    assert.equal(w.player.bombs,0)
    w.step({...empty,special:true})
    assert.equal(w.player.beam,null)
    assert.equal(w.lastSpecial,true)
    while(w.state==='arrival')w.step(empty)
    w.timer=w.spell.seconds*60-1
    w.barrage.add(w.player.x,w.player.y,0,0,0)
    w.step(empty)
    assert.equal(w.state,'lost')
    assert.equal(w.bonus,0)
    assert.equal(w.misses,1)
  }
  const full = new World({...start,practice:true})
  assert.equal(full.player.lives,3)
  full.step({...empty,special:true})
  assert.ok(full.player.beam?.special)
})
test('Paused and orbiting rounds never acquire a new player position on release', () => {
  for(const key of ['wings','gravity','cog','pendulum'] as const){
    const flight=(x:number)=>{
      const b=new Barrage('hard',new Random(1))
      b.emit(key,b.specs[key].delay,{x:240,y:134},{x:240,y:530},()=>{})
      for(let i=0;i<151;i++)b.advance({x,y:512})
      assert.ok(b.pool.live.length)
      return b.pool.live.map(p=>[p.x,p.y,p.angle])
    }
    assert.deepEqual(flight(12),flight(468))
  }
})
test('A beam has a stationary ignition and the two halo pairs leave the center open',()=>{
  const b=new Barrage('hard',new Random(1))
  b.emit('zenith',0,{x:120,y:96},{x:260,y:518},()=>{})
  assert.equal(b.lasers.length,4)
  for(const ray of b.lasers){
    assert.deepEqual(trace(ray),trace(ray,ray.warning+10))
    for(let t=0;t<ray.active;t++)for(const y of [390,480,540,620])
      assert.ok(pathDistance({x:240,y},trace(ray,ray.warning+t))>52)
  }
})
test('Each boss has a puzzle with exact warning contours and reachable interior points', () => {
  for (const scene of stages) {
    const spells = scene.phases.filter(s => trialAt(s.motif, 'easy', 210))
    assert.equal(spells.length, 1)
    for (const level of levels) {
      let previous: Trial | undefined
      let pulses = 0
      for (let t = 0; t < 2400; t++) {
        const trial: Trial | undefined = trialAt(spells[0].motif, level, t, 240, previous)
        if (trial) {
          assert.ok(trialClearance(trial.current, trial.current.target) > HIT)
          assert.ok(trialClearance(trial.current, { x: 11, y: 18 }) < 0)
          if (trial.until === 0) {
            assert.deepEqual(trial.current, previous?.current)
            pulses++
          }
          if(trial.index===0 && trial.until===trial.warning){
            const target=trial.current.target
            for(const x of [11,469])for(const y of [18,622]){
              const a=Math.abs(target.x-x), b=Math.abs(target.y-y)
              // Eight-way movement uses diagonal steps followed by straight steps.
              assert.ok(Math.max(a,b)+(Math.SQRT2-1)*Math.min(a,b)<(trial.warning-15)*4.45)
            }
          }
          if (previous && previous.index !== trial.index) {
            const a = previous.current.target, b = trial.current.target
            // Leave time to read the new cast without a route arrow.
            assert.ok(Math.hypot(a.x-b.x,a.y-b.y) < (trial.warning-16)*4.45)
          }
        }
        previous = trial
      }
      assert.equal(pulses, level === 'hard' ? 8 : 6)
    }
  }
})
test('The halo has a dangerous center and the rift locks the chosen door until the next pulse', () => {
  const halo = trialAt('brokenHalo', 'hard', 378)!
  assert.ok(trialClearance(halo.current, { x: 240, y: 456 }) < 0)
  for (const x of [136, 344]) {
    const first = trialAt('rift', 'hard', 378, x)!
    assert.ok(trialClearance(first.current, { x, y: 512 }) > HIT)
    assert.equal(first.side, Math.sign(x - 240))
    const after = trialAt('rift', 'hard', 403, 480 - x, first)!
    assert.equal(after.index, 1)
    assert.equal(Math.sign(after.current.target.x - 240), first.side)
  }
})
test('Refuge edges are harmless before activation and phase changes clear the field', () => {
  const w = new World({ ...start, level: 'hard', practice: true, phase: 2 })
  while (w.state === 'arrival') w.step(empty)
  w.timer = 376
  w.player.invulnerable = 0
  w.player.x = 12
  w.barrage.add(12, w.player.y, 0, 0, 0)
  w.step(empty)
  assert.equal(w.trial?.until, 1)
  assert.equal(w.barrage.pool.live.length, 0)
  assert.equal(w.misses, 0)
  w.step(empty)
  assert.equal(w.misses, 1)
  w.begin(3)
  assert.equal(w.trial, undefined)
})
test('Near misses do not award points or power', () => {
  const w = new World(start)
  w.barrage.add(252, 539, 0, 0, 0)
  w.step(empty)
  assert.equal(w.player.lives, 3)
  assert.equal(w.player.power, 0)
  assert.equal(w.score, 0)
  assert.equal(collide({ x: 0, y: 0 }, { x: 6.5, y: 0 }, 4), true)
})
test('Practice starts at MAX and Shift launches homing shots from both panels', () => {
  const w = new World({ ...start, practice: true })
  assert.equal(w.player.power, 100)
  w.step({ ...empty, shoot: true, focus: true })
  const guided = w.shots.live.filter(s => s.guide)
  assert.ok(guided.some(s => s.x < w.player.x) && guided.some(s => s.x > w.player.x))
  assert.equal(w.shots.live.filter(s => !s.guide).length, 5)
  assert.equal(guided.length, 4)
  assert.ok(w.shots.live.filter(s => !s.guide).every(s => s.dx === 0))
  const normal = new World(start)
  normal.step({ ...empty, shoot: true })
  assert.equal(normal.shots.live.length, 1)
  assert.equal(normal.shots.live[0].guide, false)
})
test('Unfocused volleys keep their launch angles while focused panel shots turn', () => {
  for (const power of [0, 25, 50, 75, 100]) {
    const w = new World({ ...start, stage: 4, phase: 0, power })
    while (w.state === 'arrival') w.step(empty)
    w.player.x = 100
    w.step({ ...empty, shoot: true })
    const vectors = w.shots.live.map(s => [s.dx, s.dy])
    assert.ok(w.shots.live.every(s => !s.guide))
    if (power === 100) assert.deepEqual(vectors.map(v => v[0]), [0, -2.25, -4.5, -6.75, 2.25, 4.5, 6.75])
    for (let i = 0; i < 6; i++) w.step(empty)
    assert.deepEqual(w.shots.live.map(s => [s.dx, s.dy]), vectors)
    w.step({ ...empty, shoot: true, focus: true })
    const missile = w.shots.live.find(s => s.guide)
    assert.ok(missile)
    const dx = missile.dx
    w.step(empty)
    assert.notEqual(missile.dx, dx)
  }
})
test('Road attacks leave a break before each new formation', () => {
  for (const level of levels)
    for (const stage of stages.keys()) {
      const w = new World({ ...start, stage, level })
      w.player.invulnerable = 10000
      while (w.time < w.roadLength) {
        w.step(empty)
        if (w.time % 720 >= 600) assert.equal(w.barrage.pool.live.length, 0)
      }
    }
})
test('Every surviving road enemy fires on screen, including zero-delay and curtain patterns', () => {
  for (const level of levels)
    for (const stage of stages.keys()) {
      const w = new World({ ...start, stage, level })
      const fired = new Set<Enemy>()
      w.player.invulnerable = 10000
      const emit = w.barrage.emit.bind(w.barrage)
      w.barrage.emit = (...args) => {
        const e = args[2] as Enemy
        const count = w.barrage.pool.live.length
        const rays = w.barrage.lasers.length
        emit(...args)
        const shots = w.barrage.pool.live.slice(count)
        assert.ok(shots.length || w.barrage.lasers.length > rays, e.spawn.pattern)
        assert.ok(e.x >= 16 && e.x <= 464)
        assert.ok(shots.every(b => b.mode !== 'orbit' && b.y >= 0))
        if (stage === 7)
          assert.ok(shots.some(b => Math.abs(b.x - e.x) <= 6 && b.y === e.y && Math.sin(b.angle) > 0.6))
        fired.add(e)
      }
      while (w.time < w.roadLength) w.step(empty)
      assert.equal(fired.size, timeline(stages[stage], stage, level).length, level + ' ' + (stage + 1))
    }
})
test('Every hard refuge has a telegraphed crossing inside its boundaries', () => {
  let checked = 0
  for (const scene of stages) for (const spell of scene.phases) {
    const start = 378 - trialRelease
    const preview = trialAt(spell.motif, 'hard', start - 1)
    if (!preview) continue
    checked++
    assert.ok(preview.shots.length > 0)
    assert.deepEqual(preview.shots, trialAt(spell.motif, 'hard', start)!.shots)
    const colors = new Set<number>()
    for (let t = 378; t < 403; t++) {
      const pulse = trialAt(spell.motif, 'hard', t)!
      for (const shot of pulse.shots)
        if (trialClearance(pulse.current, shot) > HIT + shot.r) colors.add(shot.color)
    }
    assert.equal(colors.size, 2, spell.name)
  }
  assert.equal(checked, 8)
})
test('The crown rows are telegraphed, cancellable and never fire at point blank', () => {
  for (const level of levels) {
    const b = new Barrage(level, new Random(1))
    accompaniment(b, 'inverted', 198, 0)
    if (level !== 'hard') {
      assert.equal(b.cues.length, 0)
      continue
    }
    const p = b.cues[0]
    assert.ok(p?.launch)
    const safe = b.cues.filter(c => Math.hypot(c.x - p.x, c.y - p.y) > 86)
    assert.ok(safe.length > 0)
    for (let i = 0; i < windup - 1; i++) b.advance(p)
    assert.equal(b.pool.live.length, 0)
    b.advance(p)
    assert.equal(b.pool.live.length, safe.length)
    assert.ok(b.pool.live.every(bullet => Math.hypot(bullet.ox - p.x, bullet.oy - p.y) > 86))
    accompaniment(b, 'inverted', 278, 0)
    assert.ok(b.cues.length)
    b.clear()
    for (let i = 0; i <= windup; i++) b.advance(p)
    assert.equal(b.pool.live.length, 0)
  }
})
test('All 33 spells produce a distinct hard encounter and have an icon', () => {
  const icons = new Set<string>()
  for (const [stage, scene] of stages.entries()) {
    for (const phase of scene.phases.keys()) {
      icons.add(spellIcon(stage, phase))
      const counts = ['normal', 'hard'].map(level => {
        const w = new World({ ...start, level: level as 'normal' | 'hard', stage, phase, practice: true })
        w.player.invulnerable = 10000
        let shots = 0
        const add = w.barrage.add.bind(w.barrage)
        w.barrage.add = (...args) => {
          shots++
          add(...args)
        }
        let activeTicks = 0
        let rows = 0
        let visible = 0
        let frames = 0
        while (!w.finished) {
          w.step(empty)
          if (w.barrage.cues.some(c => c.launch && c.age === 1)) rows++
          if (w.trial) assert.equal(w.barrage.cues.length, 0)
          if (w.state === 'boss' && w.spell.motif === 'inverted') {
            frames++
            for (const b of w.barrage.pool.live)
              if (b.x >= 0 && b.x <= 480 && b.y >= 0 && b.y <= 640) visible++
          }
          if (w.barrage.formation && formationState(w.barrage.formation) === 'active') {
            activeTicks++
            assert.equal(w.barrage.lasers.length,0)
            assert.equal(w.barrage.pool.live.length,0)
          }
        }
        // Extra field locks and shorter response windows set the difficulty
        // of these spells, not an arbitrary number of extra projectiles.
        const cast=trialAt(w.spell.motif,w.start.level,210)
        return { rows, density: frames ? visible / frames : 0,
          strength: cast ? cast.total : w.survival ? activeTicks : shots }
      })
      const [normal, hard] = counts
      const { name, motif } = scene.phases[phase]
      assert.ok(hard.strength > normal.strength, name)
      if (motif !== 'lastLight') assert.ok(hard.rows > normal.rows, name + ' extra volleys')
      if (motif === 'inverted') {
        // Compare to v2.3 over the same full spell with a stationary player.
        assert.ok(normal.density > 135.9 && normal.density < 150)
        assert.ok(hard.density > 155.7 * 1.1 && hard.density < normal.density * 1.4)
      }
    }
  }
  assert.equal(icons.size, 33)
})
test('Each boss has a moving projectile pattern and a beam pattern with clean phase resets', () => {
  for (const [stage, scene] of stages.entries()) {
    let count = 0
    let projectiles = 0
    for (const phase of scene.phases.keys()) {
      const w = new World({ ...start, stage, phase, practice: true })
      w.player.invulnerable = 10000
      while (!w.barrage.formation && w.time < 320) w.step(empty)
      const f = w.barrage.formation
      if (!f) continue
      count++
      assert.equal(formationState(f), 'warning')
      const initial = f.paths
      assert.deepEqual(initial, formationPaths(f, f.warning))
      while (f.age < f.warning + Math.floor(f.active / 2)) w.step(empty)
      assert.equal(formationState(f), 'active')
      if (f.projectile) {
        projectiles++
        assert.ok(f.shots.length > 0)
      } else if (f.id !== 'lastLight') assert.equal(f.shots.length, 0)
      assert.notDeepEqual(initial, f.paths)
      assert.ok(
        f.paths.every(
          path => path.length > 1 && path.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)),
        ),
      )
      w.begin(0)
      assert.equal(w.barrage.formation, undefined)
    }
    assert.equal(count, 2, scene.name)
    assert.equal(projectiles, 1, scene.name)
  }
})
test('A gap between star projectiles is safe even on the outline of the shape', () => {
  const w = new World({ ...start, stage: 4, phase: 2, practice: false })
  w.player.invulnerable = 10000
  while (!w.barrage.formation && w.time < 320) w.step(empty)
  const f = w.barrage.formation!
  while (f.age < f.warning - 1) w.step(empty)
  w.barrage.pool.clear()
  w.player.invulnerable = 0
  const [a, b] = f.paths[0]
  Object.assign(w.player, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  w.step(empty)
  assert.equal(w.player.lives, 3)
  Object.assign(w.player, f.shots[0])
  w.step(empty)
  assert.equal(w.player.lives, 2)
})
test('Hard formations alone threaten most stationary positions in the lower third', () => {
  const points = [432, 480, 528, 576, 622].flatMap(y =>
    Array.from({ length: 21 }, (_, i) => ({ x: 11 + i * 22.9, y })),
  )
  let tested = 0
  for (const scene of stages)
    for (const phase of scene.phases) {
      const f = Array.from({ length: 60 }, (_, t) => newFormation(phase.motif, 'hard', t, 0, 0)).find(
        Boolean,
      )
      if (!f) continue
      tested++
      let safe = points
      for (let t = f.warning; t < f.warning + f.active && safe.length; t++) {
        const paths = formationPaths(f, t)
        const shots = formationShots(f, paths, t)
        safe = safe.filter(p =>
          f.projectile
            ? shots.every(s => !collide(p, s, s.r))
            : paths.every(path => pathDistance(p, path) > HIT + 5),
        )
      }
      assert.ok(
        safe.length < points.length * 0.3,
        f.id + ' leaves ' + safe.length + ' stationary safe spots',
      )
    }
  assert.equal(tested, 16)
})
test('A moving mirror beam only hits during emission and X cancels the formation', () => {
  const w = new World({ ...start, stage: 1, phase: 2, practice: false })
  w.player.invulnerable = 10000
  while (!w.barrage.formation && w.time < 320) w.step(empty)
  const f = w.barrage.formation!
  while (f.age < f.warning - 2) w.step(empty)
  w.barrage.pool.clear()
  w.player.invulnerable = 0
  Object.assign(w.player, f.paths[1][31])
  w.step(empty)
  assert.equal(w.player.lives, 3)
  w.step(empty)
  assert.equal(w.player.lives, 2)
  w.step({ ...empty, special: true })
  assert.equal(w.barrage.formation, undefined)
})
test('movement normalized and focus slows movement', () => {
  const p = new Player(3)
  p.move({ ...empty, focus: true, up: true, left: true })
  assert.ok(Math.abs(Math.hypot(p.x - 240, p.y - 539) - 2) < 0.001)
  for (let i = 0; i < 120; i++) p.move({ ...empty, right: true })
  assert.equal(p.x, 469)
})
test('Ctrl charges, X bombs, power persists and life is replenished', () => {
  const keys = new Keys()
  for (const code of ['ControlLeft', 'ControlRight']) {
    keys.handle({ code, type: 'keydown', preventDefault() {} } as KeyboardEvent)
    assert.ok(keys.input.charge)
    keys.clear()
  }
  keys.handle({ code: 'KeyC', type: 'keydown', preventDefault() {} } as KeyboardEvent)
  assert.ok(!keys.input.special)
  keys.handle({ code: 'KeyX', type: 'keydown', preventDefault() {} } as KeyboardEvent)
  assert.ok(keys.input.special && !keys.input.charge)
  const w = new World(start)
  w.player.mana = 0
  for (let i = 0; i < 200; i++) w.step(empty)
  assert.ok(w.player.mana >= 19)
  w.player.strengthen(100)
  w.player.lives = 1
  const next = new World(w.next())
  assert.equal(next.player.lives, 3)
  assert.equal(next.player.tier, 4)
  next.step({ ...empty, shoot: true })
  assert.equal(next.shots.live.length, 7)
})
test('0 to MAX increases basic shot damage at every tier', () => {
  let previous = 0
  for (const [tier, count] of [1, 3, 5, 5, 7].entries()) {
    const w = new World({ ...start, power: tier * 25 })
    w.step({ ...empty, shoot: true })
    assert.equal(w.shots.live.length, count)
    const damage = w.shots.live.reduce((a, b) => a + b.damage, 0)
    assert.ok(damage > previous)
    previous = damage
  }
})
test('All enemy types in all difficulties stay in their lanes until they exit', () => {
  assert.equal(new Set(stages.flatMap(s => s.phases.map(p => p.motif))).size, 33)
  for (const [i, scene] of stages.entries()) {
    let previous = 0
    for (const level of levels) {
      const events = timeline(scene, i, level)
      assert.ok(events.length > previous)
      previous = events.length
      assert.ok(events.some(e => e.rank === 2 && e.pattern === scene.guard))
      assert.ok(events.some(e => e.rank === 4 && e.pattern === scene.escort))
      for (const spawn of events) {
        const e = new Enemy(spawn, i, 1)
        assert.ok(e.y <= 212 && e.y > 0)
        while (!e.move()) {
          assert.equal(e.y, spawn.y)
          assert.ok(e.age < 850)
        }
      }
    }
  }
})
test('Bullet count and fire frequency scale up independently of boss HP', () => {
  let previous = 0
  for (const level of levels) {
    const w = new World({ ...start, level, phase: 0 })
    let count = 0
    const original = w.barrage.add.bind(w.barrage)
    w.barrage.add = (...args) => {
      count++
      return original(...args)
    }
    w.player.invulnerable = 5000
    while (w.time < 765) w.step(empty)
    console.log(level, 'first spell, 10 seconds:', count)
    assert.ok(count > previous)
    previous = count
  }
})
test('Ctrl fires once only when mana is full and X cancels bullets', () => {
  const w = new World(start)
  w.player.mana = 50
  w.step({ ...empty, charge: true })
  assert.equal(w.shots.live.length, 0)
  w.step(empty)
  w.player.mana = 100
  w.step({ ...empty, charge: true })
  assert.equal(w.shots.live.length, 5)
  assert.ok(w.shots.live.every(s => s.guide))
  assert.ok(w.player.mana < 1)
  w.step({ ...empty, charge: true })
  assert.equal(w.shots.live.length, 5)
  w.barrage.add(230, 200, 0, 10, 0)
  w.step({ ...empty, special: true })
  assert.equal(w.barrage.pool.live.length, 0)
  assert.equal(w.player.bombs, 2)
})
test('Both shooting modes start at the same power and Ctrl fires after natural recovery', () => {
  for (const focus of [false, true]) {
    const w = new World(start)
    w.step({ ...empty, shoot: true, focus })
    assert.equal(w.shots.live.length, 1)
    assert.equal(w.shots.live[0].guide, false)
  }
  const w = new World(start)
  const keys = new Keys()
  w.player.mana = 99
  while (w.player.mana < 100) w.step(empty)
  keys.handle({ code: 'ControlLeft', type: 'keydown', preventDefault() {} } as KeyboardEvent)
  w.step(keys.input)
  keys.consumed()
  assert.equal(w.shots.live.filter(s => s.damage === 150).length, 5)
  assert.equal(w.player.mana, 0)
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
test('Low-power basic fire can defeat moving bosses before the timeout', () => {
  for (const stage of [0, 1, 4]) {
    for (const power of [0, 25, 50]) {
      for (const focus of [false, true]) {
        const w = new World({ ...start, stage, power, phase: 0, level: 'hard' })
        w.player.invulnerable = 10000
        let ticks = 0
        while (!w.finished) {
          if (w.state === 'boss') ticks++
          const target = 240 + 160 * Math.sin(w.time / 105)
          w.step({ ...empty, shoot: true, focus, left: w.player.x > target + 2, right: w.player.x < target - 2 })
        }
        assert.equal(w.defeated, 1, `stage ${stage + 1} power ${power} focus ${focus}`)
        assert.ok(ticks < 37 * 60)
      }
    }
  }
})
test('Hard non-final spells die to MAX basic fire while strafing across the field', () => {
  for (const focus of [false,true]) for (const [stage,scene] of stages.entries()) {
    for(const phase of scene.phases.keys()) {
      const w=new World({...start,stage,phase,practice:true,level:'hard'})
      if(w.spell.motif==='lastLight') continue
      w.player.invulnerable=10000
      let ticks=0
      while(!w.finished) {
        if(w.state==='boss') ticks++
        const target=240+160*Math.sin(w.time/105)
        w.step({...empty,shoot:true,focus,left:w.player.x>target+2,right:w.player.x<target-2})
      }
      assert.equal(w.defeated,1,stage+'-'+phase+' focus '+focus)
      assert.ok(ticks<35*60,stage+'-'+phase+' takes '+ticks/60)
    }
  }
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
test('A quick upward tap survives until the first tick and does not stick', () => {
  const keys = new Keys()
  const p = new Player(3)
  const press = (type: string, code: string, key = code) =>
    keys.handle({ type, code, key, preventDefault() {} } as KeyboardEvent)
  press('keydown', 'ArrowUp')
  press('keyup', 'ArrowUp')
  const before = p.y
  p.move(keys.input)
  keys.consumed()
  assert.ok(p.y < before)
  const after = p.y
  p.move(keys.input)
  assert.equal(p.y, after)
  press('keydown', 'KeyW')
  press('keydown', 'Numpad8', 'ArrowUp')
  keys.consumed()
  press('keyup', 'Numpad8', 'ArrowUp')
  assert.ok(keys.input.up)
  press('keyup', 'KeyW')
  assert.ok(!keys.input.up)
  press('keydown', '', 'ArrowUp')
  keys.clear()
  assert.ok(!keys.input.up)
})
test('Up overrides a held down key during diagonal movement and Shift fire', () => {
  const keys = new Keys()
  const press = (code: string, type = 'keydown') =>
    keys.handle({ code, type, preventDefault() {} } as KeyboardEvent)
  for (const code of ['ArrowDown', 'ArrowRight', 'KeyZ', 'ShiftLeft', 'ArrowUp']) press(code)
  const w = new World(start)
  w.step(keys.input)
  keys.consumed()
  assert.ok(w.player.y < 539 && w.player.x > 240 && w.player.focus)
  assert.equal(w.shots.live.filter(s => !s.guide).length, 1)
  press('ArrowDown')
  assert.ok(keys.input.up)
  press('ArrowUp', 'keyup')
  assert.ok(keys.input.down && !keys.input.up)
  keys.clear()
  keys.handle({ type: 'keydown', key: 'Up', code: 'Unidentified', preventDefault() {} } as KeyboardEvent)
  assert.ok(keys.input.up)
})
test('Standalone orbit patterns release their bullets toward the play area', () => {
  for (const name of ['nautilus', 'singularity'] as const) {
    const b = new Barrage('hard', new Random(8))
    const player = { x: 240, y: 539 }
    b.emit(name, b.specs[name].delay, { x: 240, y: 120 }, player, () => {})
    assert.ok(b.pool.live.length > 0)
    for (let i = 0; i < 60; i++) b.advance(player)
    assert.ok(b.pool.live.every(s => s.mode === 'line' && s.y > 120))
  }
})
test('Up wins again after a missed keyup and V allows focus movement without holding Z', () => {
  const keys = new Keys()
  const send = (code: string, type = 'keydown', repeat = false) =>
    keys.handle({ code, type, repeat, preventDefault() {} } as KeyboardEvent)
  const w = new World({ ...start, stage: 7, level: 'hard', practice: true })
  w.player.y = 622
  send('KeyV')
  send('KeyV', 'keydown', true)
  send('ShiftLeft')
  send('ArrowUp')
  send('ArrowDown')
  send('ArrowUp')
  for (let i = 0; i < 20; i++) {
    w.step(keys.input)
    keys.consumed()
  }
  assert.equal(w.player.y, 582)
  assert.ok(w.shots.live.some(s => s.guide))
  send('ArrowUp', 'keyup')
  send('Space')
  assert.ok(keys.input.up && !keys.input.down)
  send('KeyV')
  assert.equal(keys.input.shoot, false)
})
test('Both orbital passes hold the preview positions and spires lock to their warning', () => {
  const w = new World({ ...start, level: 'hard', stage: 7, phase: 2, practice: true })
  w.player.invulnerable = 5000
  const passes = new Set<number>()
  let checked = 0
  for (let i = 0; i < 1000; i++) {
    w.step(empty)
    const f = w.barrage.formation
    if (f && f.age === 1) {
      passes.add(f.side)
      const preview = f.shots
      while (f.age < f.warning + 12) w.step(empty)
      assert.deepEqual(f.shots, preview)
      w.step(empty)
      assert.notDeepEqual(f.shots, preview)
    }
    for (const ray of w.barrage.lasers)
      if (ray.id === 'spires' && ray.age === 1) {
        assert.ok(ray.warning >= 70)
        assert.deepEqual(trace(ray), trace(ray, ray.warning + ray.active - 1))
        checked++
      }
  }
  assert.equal(passes.size, 2)
  assert.ok(checked > 0)
})
test('Support volleys keep their direction and ignore the player after appearing', () => {
  for (const [id, spec] of Object.entries(patterns)) {
    if (spec.mode === 'laser' || spec.mode === 'summon') continue
    const run = (x: number) => {
      const b = new Barrage('hard', new Random(8))
      b.emit(id as keyof typeof patterns, spec.delay, { x: 240, y: 120 }, { x, y: 539 }, () => {}, false, 'hard', true)
      const bullets = [...b.pool.live]
      const angles = bullets.map(p => p.angle)
      for (let t = 0; t < 120; t++) {
        b.advance({ x: t % 2 ? 11 : 469, y: 539 })
        for (const p of bullets) {
          assert.equal(p.mode, 'line', id)
          assert.equal(p.accel, 0, id)
          assert.equal(p.angle, angles[bullets.indexOf(p)], id)
        }
      }
      return bullets.map(({angle,speed}) => [angle,speed])
    }
    assert.deepEqual(run(11), run(469), id)
  }
})
test('Refuge interference stays straight while the refuge moves', () => {
  let checked=0
  for(const scene of stages)for(const spell of scene.phases) {
    if(!trialAt(spell.motif,'hard',210))continue
    const frames=[378,379,380].map(t=>trialAt(spell.motif,'hard',t,136)!.shots)
    assert.ok(frames[0].length>0)
    assert.equal(frames[0].length,frames[2].length)
    for(let i=0;i<frames[0].length;i++) {
      const [a,b,c]=frames.map(f=>f[i])
      assert.ok(Math.abs(c.x-2*b.x+a.x)<1e-6,spell.name)
      assert.ok(Math.abs(c.y-2*b.y+a.y)<1e-6,spell.name)
    }
    checked++
  }
  assert.equal(checked,8)
})
test('Finale stars travel in straight lines through every movement', () => {
  for(const cycle of [0,3,6]) {
    const f=newFormation('lastLight','hard',24,cycle,0)!
    const frames=[120,121,122].map(t=>formationShots(f,formationPaths(f,f.warning+t),f.warning+t))
    let checked=0
    for(const a of frames[0]) {
      const b=frames[1].find(p=>p.track===a.track)
      const c=frames[2].find(p=>p.track===a.track)
      if(!b||!c)continue
      assert.ok(Math.abs(c.x-2*b.x+a.x)<1e-6)
      assert.ok(Math.abs(c.y-2*b.y+a.y)<1e-6)
      checked++
    }
    assert.ok(checked>10, 'movement '+cycle)
  }
})
test('First finale movement requires weaving while the third leaves a wider central route', () => {
  const margins = [0,6].map(cycle => {
    const f = newFormation('lastLight','hard',24,cycle,0)!
    let margin = Infinity
    for(let t=f.warning;t<f.warning+f.active;t++) {
      const u=Math.max(0,(t-f.warning-9)/(f.active-9))
      const a=finaleAngle(f,u,310)
      const x=240+310*Math.cos(a),y=231+310*Math.sin(a)
      for(const s of formationShots(f,formationPaths(f,t),t))
        margin=Math.min(margin,Math.hypot(x-s.x,y-s.y)-s.r-HIT)
    }
    return margin
  })
  assert.ok(margins[0]<0)
  assert.ok(margins[1]>18)
})
test('Mirror spell replies never spawn independently aimed familiars', () => {
  for(const level of levels) {
    const w=new World({...start,stage:1,phase:1,level,practice:true})
    w.player.invulnerable=5000
    while(!w.finished) {
      w.step(empty)
      assert.equal(w.enemies.length,0)
    }
  }
})
test('Finale interleaves damaging stars between shells on both upper levels', () => {
  const totals = []
  for (const level of ['normal', 'hard'] as const) {
    const w = new World({ ...start, stage: 7, phase: 4, level, practice: true })
    while (w.state === 'arrival') w.step(empty)
    w.timer = 1200 + 24
    w.player.invulnerable = 5000
    w.step(empty)
    const f = w.barrage.formation!
    assert.equal(f.cycle, 3)
    assert.equal(f.shots.length, 0)
    while (f.age < f.warning + 127) w.step(empty)
    const next = formationPaths(f, f.age + 1)
    const stars = formationShots(f, next, f.age + 1)
    totals.push(stars.length)
    const star = stars.find(p => p.x > 60 && p.x < 420 && p.y > 340 && p.y < 610 &&
      next.every(path => pathDistance(p, path) > 30))
    assert.ok(star)
    Object.assign(w.player, { x: star.x, y: star.y, invulnerable: 0 })
    w.step(empty)
    assert.equal(w.misses, 1)
  }
  assert.ok(totals[1] > totals[0])
})
test('Finale crossover stays wide throughout the last movement', () => {
  for (const level of ['normal', 'hard'] as const) {
    const f = newFormation('lastLight', level, 24, 6, 0)!
    const gap = (u: number) => {
      const [inner,outer] = formationPaths(f, f.warning + 9 + (f.active - 9) * u)
      return Math.hypot(outer[0].x - 240, outer[0].y - 231) -
        Math.hypot(inner.at(-1)!.x - 240, inner.at(-1)!.y - 231)
    }
    const width = level === 'hard' ? 130.95 : 117.37
    assert.ok(Math.abs(gap(0.4) - width) < 0.01)
    assert.ok(Math.abs(gap(0.9) - width) < 0.01)
  }
})
test('Hard last light lasts sixty seconds under full fire with three different movements', () => {
  const w = new World({ ...start, level: 'hard', stage: 7, phase: 4, practice: true })
  w.player.invulnerable = 5000
  while (w.state === 'arrival') w.step(empty)
  const geometries: number[] = []
  while (w.timer < 3599 && w.state === 'boss') {
    w.step({ ...empty, shoot: true, focus: true, charge: w.timer % 90 < 30 })
    const f = w.barrage.formation
    if (f && f.cycle % 3 === 0 && f.age === f.warning + 125) geometries.push(f.paths.length)
    assert.equal(w.boss.hp, w.boss.max)
    assert.equal(w.exposed, false)
  }
  assert.deepEqual(geometries, [14, 4, 24])
  assert.equal(w.state, 'boss')
  w.step(empty)
  assert.equal(w.state, 'collapse')
  assert.equal(w.defeated, 0)
  assert.equal(new World({ ...start, stage: 7, phase: 4 }).survival, true)
  assert.equal(new World({ ...start, level: 'easy', stage: 7, phase: 4 }).survival, false)
})
test('Final spell cannot be survived motionless in either bottom corner', () => {
  for (const x of [11, 469]) {
    const w = new World({ ...start, level: 'hard', stage: 7, phase: 4, practice: true })
    w.player.x = x
    w.player.y = 622
    w.player.invulnerable = 0
    while (w.misses === 0 && !w.finished) w.step(empty)
    assert.ok(w.misses > 0, 'corner ' + x)
  }
})
test('A curved telegraph is harmless until its core lights up, then fades', () => {
  const w = new World(start)
  const { player: p, barrage: b } = w
  p.invulnerable = 0
  b.emit('prism', 0, { x: 240, y: 100 }, p, () => {})
  const ray = b.lasers[0]
  assert.equal(laserState(ray), 'warning')
  ray.angle = Math.PI / 2
  const path = trace(ray)
  const point = path[14]
  assert.ok(pathDistance({ x: ray.x, y: point.y }, path) > 25)
  assert.ok(pathDistance(point, path) < 0.001)
  Object.assign(p, point)
  for (let i = 1; i < ray.warning; i++) w.step(empty)
  assert.equal(p.lives, 3)
  w.step(empty)
  assert.equal(p.lives, 2)
  assert.equal(laserState(ray), 'active')
  for (let i = 0; i < ray.active; i++) w.step(empty)
  assert.equal(laserState(ray), 'fading')
  assert.ok(pathDistance({ x: 240, y: 5 }, path) > 90)
})
test('Moving arcs preview their starting and ending positions and leave an opening', () => {
  const b = new Barrage('normal', new Random(23))
  b.emit('corona', 0, { x: 240, y: 140 }, { x: 240, y: 539 }, () => {})
  const ring = b.lasers[0]
  const initial = trace(ring)
  assert.deepEqual(initial, trace(ring, ring.warning))
  assert.ok(pathDistance({ x: 240, y: ring.y + 212 }, initial) > 90)
  assert.ok(pathDistance({ x: 240, y: ring.y - 212 }, initial) < 1)
  assert.notDeepEqual(initial, trace(ring, ring.warning + ring.active))
  b.clear()
  b.emit('glass', 0, { x: 240, y: 140 }, { x: 240, y: 539 }, () => {})
  assert.ok(b.lasers.every(ray => trace(ray).every(p => p.x >= 0 && p.x <= 480)))
})
test('Shift makes the mana volley homing and X produces a growing burst', () => {
  const w = new World({ ...start, practice: false, phase: 0 })
  for (let i = 0; i < 175; i++) w.step(empty)
  w.player.x = 125
  w.step({ ...empty, charge: true, focus: true })
  assert.equal(w.shots.live.length, 5)
  assert.ok(w.shots.live.every(s => s.guide))
  w.step({ ...empty, special: true })
  const radius = w.player.blastRadius
  w.step(empty)
  assert.ok(w.player.blastRadius > radius)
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
test('difficulty scales patterns and HP with three lives throughout', () => {
  assert.deepEqual(
    levels.map(l => tuning(patterns.halo, l).count),
    [31, 35, 38],
  )
  assert.deepEqual(
    levels.map(l => new World({ ...start, level: l }).player.lives),
    [3, 3, 3],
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
      if (w.survival) w.timer = w.spell.seconds * 60 - 1
      else w.boss.hp = 0
      for (let i = 0; i < 130; i++) w.step(empty)
      assert.equal(w.state, 'clear')
    }
})
test('eight connected stages and 33 phases with natural timeout, road and clear timing', () => {
  const cues: Record<string, number> = {}
  let w = new World(start),
    frames = 0,
    seen = 0
  for (const [stage, scene] of stages.entries()) {
    assert.equal(w.start.stage, stage)
    assert.ok(timeline(scene, stage).length > 20)
    if (!stage) assert.equal(w.roadLength, 2880)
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
    if (stage < stages.length - 1) {
      const next = new World(w.next())
      assert.equal(next.score, w.score)
      w = next
    }
  }
  assert.equal(seen, totalPhases)
  assert.equal(seen, 33)
  assert.deepEqual(cues, JSON.parse(readFileSync('scripts/score.json', 'utf8')))
  assert.equal(frames, 116832)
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
  assert.equal(p.cleared.hard, 8)
})
