// Offline simulation. The pilot samples eight directions in short bursts.
// It has perfect object positions, imperfect prediction and no privileged immunity.
import { World } from '../src/game/core/world'
import { controls } from '../src/game/core/input'
import { levels } from '../src/data/patterns'
import { stages } from '../src/data/stages'
import { Barrage } from '../src/game/combat/barrage'
import { Random, clamp } from '../src/game/core/pool'
import { laserState, pathDistance, trace } from '../src/game/combat/light'
import {
  formationPaths,
  formationShots,
  formationState,
  finalePart,
  finaleAngle,
  shellBearing,
  shellCount,
} from '../src/game/combat/formations'
import { HIT } from '../src/game/systems/collision'
import { trialClearance, trialShots, trialRelease, trialRow, trialRefuge } from '../src/game/combat/trials'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'

const dirs = [
  [0, 0],
  [0, 1],
  [0, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [1, 1],
  [1, -1],
  [-1, -1],
]
// Use the same motion rules for existing bullets, including curves and splits.
// The forecast never sees future spawns and never mutates the actual world.
const forecast = new Barrage('hard', new Random(1))
const samples = [1, 3, 5, 8, 11, 14, 17, 20, 24]
const basicOnly = process.argv.includes('--basic')
// Visibility delay for a newly appearing hazard. This is still a scripted
// route with knowledge of existing trajectories, not a human playtest.
const reaction = process.argv.includes('--tempo') ? 15 : 0
function pilot(w: World) {
  const input = controls(),
    p = w.player
  let target = w.state === 'boss' && !process.argv.includes('--routes') ? w.boss.x : 240
  let altitude = 520
  if (w.state === 'road' && w.enemies.length) {
    const nearest = w.enemies.reduce((best, e) => (rank(e) < rank(best) ? e : best))
    function rank(e: { x: number; y: number }) {
      return e.y > p.y ? 1e3 : Math.abs(p.x - e.x) - e.y * 0.15
    }
    target = nearest.x
  }
  forecast.clear()
  for (const b of w.barrage.pool.live) {
    if (b.age < reaction) continue
    if (Math.abs(p.x - b.x) < 186 && Math.abs(p.y - b.y) < 186) Object.assign(forecast.pool.get(), b)
  }
  let tick = 0
  const threats = samples.map(t => {
    while (tick < t) {
      forecast.advance(p)
      tick++
    }
    return forecast.pool.live.map(({ x, y, r }) => ({ x, y, r }))
  })
  const paths = samples.map(t =>
    w.barrage.lasers
      .filter(l => l.age >= reaction && l.age + t >= l.warning - 4 && l.age + t < l.warning + l.active)
      .map(l => trace(l, l.age + t)),
  )
  const f = w.barrage.formation
  if (f && f.age >= reaction) {
    if (w.survival && f.id === 'lastLight') {
      target = 240
      altitude = 491
      if (finalePart(f.cycle) === 1) {
        // Track the next opening, then switch sides after the trailing edge.
        altitude = 440
        const radius = Math.hypot(p.x - 240, p.y - 126)
        const passed = f.paths.filter(
          path => Math.hypot(path[0].x - 240, path[0].y - 126) > radius + 10,
        ).length
        if (passed < shellCount(f.level)) target = 240 + (p.y - 126) / Math.tan(shellBearing(f, passed))
      } else {
        // Follow a single moving sector, rather than waiting at the edge.
        const u = clamp((f.age + 12 - f.warning - 9) / (f.active - 9), 0, 1)
        const angle = finaleAngle(f, u, 260)
        target = 240 + 260 * Math.cos(angle)
        altitude = 231 + 260 * Math.sin(angle)
      }
    }
    if (f.id === 'irisOpen' && f.age < f.warning + f.active) {
      const progress = clamp((f.age + 12 - f.warning) / f.active, 0, 1)
      target = 240 + f.side * 86 * (progress - 0.5)
    }
    // Leave room to follow the next spiral instead of chasing the boss to the wall.
    if (f.id === 'eventHorizon' && f.age < f.warning + f.active) {
      target = 240
      altitude = 472
    }
    if ((f.id === 'hall' || f.id === 'twinRays') && f.age < f.warning + f.active) {
      // Aim for the center of the open corridor, not a crossing through a wall.
      const rails = formationPaths(f, f.age + 18)
      const y = rails[0].reduce(
        (best, pt, i, line) => (Math.abs(pt.y - p.y) < Math.abs(line[best].y - p.y) ? i : best),
        0,
      )
      target = (rails[0][y].x + rails[rails.length / 2][y].x) / 2
    }
    if (f.id === 'current' && f.age < f.warning + f.active) {
      // Read the opening in the closest crest that hasn't passed us.
      const crests = formationPaths(f)
      for (let i = 0; i < crests.length; i += 2) {
        const left = crests[i][0],
          right = crests[i + 1][0]
        if (Math.min(left.y, right.y) > p.y + 10) continue
        target = (left.x + right.x) / 2
        break
      }
    }
    if (f.id === 'twinStars' && f.age < f.warning + f.active) {
      const rings = formationPaths(f, f.age + 12)
      const ring = rings[p.x < 240 ? 0 : 2]
      target = (Math.min(...ring.map(v => v.x)) + Math.max(...ring.map(v => v.x))) / 2
      altitude = (Math.min(...ring.map(v => v.y)) + Math.max(...ring.map(v => v.y))) / 2
    }
    if (f.id === 'crossbar') {
      const u = clamp((f.age + 12 - f.warning - 9) / (f.active - 9), 0, 1)
      target = 240 + f.side * (u - 0.5) * (f.level === 'hard' ? 154 : f.level === 'normal' ? 130 : 96)
      altitude = 493 + (f.level === 'easy' ? 33 : 52) * Math.sin(u * Math.PI)
    }
    if (f.id === 'escapement') {
      target = 240
      altitude = 280 + 171 * Math.sin(clamp((f.age + 12 - f.warning - 9) / (f.active - 9), 0, 1) * Math.PI)
    }
    if (f.id === 'constellation') {
      // Enter the visible pentagon before the star starts to fall.
      const star = formationPaths(f, f.age + 12)
      target = star.reduce((sum, line) => sum + line[0].x, 0) / 5
      altitude = star.reduce((sum, line) => sum + line[0].y, 0) / 5
    }
    for (const [i, t] of samples.entries()) {
      if (f.age + t >= f.warning - 4 && f.age + t < f.warning + f.active) {
        const geometry = formationPaths(f, f.age + t)
        threats[i].push(...formationShots(f, geometry, f.age + t))
        if (!f.projectile) paths[i].push(...geometry)
      }
    }
  }
  const field = w.trial && w.trial.warning - w.trial.until >= reaction ? w.trial : undefined
  const boundaries = field
    ? samples.map(t => (t >= field.until && t < field.until + field.hold ? trialRefuge(field, t) : null))
    : []
  if (field) {
    // Use a point inside the advertised contour. The pilot still has to reach
    // it with ordinary key input and stay there for the full pulse.
    const center = trialRefuge(field, 10).target
    target = center.x
    altitude = center.y
    if (field.until <= trialRelease + 28 - reaction) {
      // Read the visible break in the incoming row rather than standing
      // at the center of the refuge while the row sweeps over it.
      const { angle, shift } = trialRow(field, Number(field.level === 'hard' && field.until < 7))
      if (field.id === 'brokenHalo' && field.index % 2 === 0) altitude += shift * field.side
      else {
        target += Math.cos(angle) * shift * (field.id === 'rift' && !field.index ? field.side : 1)
        altitude += Math.sin(angle) * shift
      }
      for (const [i, t] of samples.entries())
        if (field.until - t <= trialRelease) threats[i].push(...trialShots(field, t))
    }
  }
  let best = 1e8
  for (const focus of [true, false])
    for (const [x, y] of dirs) {
      const speed = (focus ? 2 : 4.45) / (Math.hypot(x, y) || 1)
      let risk = focus ? 0 : 0.7
      for (const [i, t] of samples.entries()) {
        const px = clamp(p.x + speed * x * t, 11, 469),
          py = clamp(p.y + speed * y * t, 18, 622)
        risk +=
          0.016 * Math.abs(px - target) +
          0.009 * Math.abs(py - altitude) +
          0.03 * Math.max(0, Math.abs(px - 240) - 183)
        if (p.invulnerable > t) continue
        let room = 50
        const boundary = boundaries[i]
        if (boundary) room = trialClearance(boundary, { x: px, y: py })
        for (const b of threats[i]) {
          const dx = b.x - px,
            dy = b.y - py
          room = Math.min(room, Math.sqrt(dx * dx + dy * dy) - b.r)
        }
        if (w.state === 'boss') room = Math.min(room, Math.hypot(w.boss.x - px, w.boss.y - py) - 30)
        for (const path of paths[i]) room = Math.min(room, pathDistance({ x: px, y: py }, path) - 6)
        risk +=
          ((room < 5 ? 500 : room < 10 ? (10 - room) * 4 : Math.max(0, (22 - room) * 0.22)) * (24 - t)) / 20
        if (risk > best) break
      }
      if (risk < best) {
        best = risk
        Object.assign(input, { up: y < 0, down: y > 0, left: x < 0, right: x > 0, focus })
      }
    }
  input.shoot = true
  input.charge = !basicOnly && p.mana >= 100
  input.special = !basicOnly && best > 100 && p.invulnerable < 6
  return input
}
// Do not shorten any encounter. Feed legal movement inputs to the actual
// game and stop at the first hit. No shooting, bombs, charging or immunity.
if (process.argv.includes('--routes')) {
  const results: string[] = []
  const interval = Number(
    process.argv.find(v => v.startsWith('--interval='))?.split('=')[1] ?? (reaction || 5),
  )
  if (!Number.isInteger(interval) || interval < 1 || interval > 24)
    throw new Error('Invalid input interval')
  for (const level of levels) {
    let passed = 0
    for (const [stage, scene] of stages.entries()) {
      for (const phase of [...(reaction ? [] : [undefined]), ...scene.phases.keys()]) {
        const w = new World({ level, stage, phase, practice: true })
        w.player.invulnerable = 0
        let input = controls()
        let smallest = Infinity
        let minLane = Infinity
        let measured = 0
        const record =
          process.argv.includes('--record') &&
          level === 'hard' &&
          stage === 7 &&
          (phase === 2 || phase === 4)
        const frames: unknown[] = []
        const route: number[][] = []
        while (!w.finished && !w.misses && (phase !== undefined || w.state === 'road')) {
          if (w.time % interval === 0) {
            input = pilot(w)
            input.charge = input.shoot = input.special = false
          }
          w.step(input)
          const p = w.player
          const b = w.barrage
          let clearance =
            w.state === 'boss' ? Math.hypot(p.x - w.boss.x, p.y - w.boss.y) - 30 - HIT : Infinity
          if (w.trial && w.trial.until <= 0)
            clearance = Math.min(clearance, trialClearance(w.trial.current, p) - HIT)
          if (w.trial && w.trial.until <= trialRelease)
            for (const shot of w.trial.shots)
              clearance = Math.min(clearance, Math.hypot(shot.x - p.x, shot.y - p.y) - shot.r - HIT)
          for (const bullet of b.pool.live)
            clearance = Math.min(clearance, Math.hypot(bullet.x - p.x, bullet.y - p.y) - bullet.r - HIT)
          for (const ray of b.lasers)
            if (laserState(ray) === 'active')
              clearance = Math.min(clearance, pathDistance(p, trace(ray)) - HIT - 6)
          const f = b.formation
          if (f && formationState(f) === 'active') {
            for (const shot of f.shots)
              clearance = Math.min(clearance, Math.hypot(shot.x - p.x, shot.y - p.y) - shot.r - HIT)
            if (!f.projectile) {
              for (const path of f.paths) clearance = Math.min(clearance, pathDistance(p, path) - HIT - 5)
            }
            minLane = Math.min(minLane, clearance)
            measured++
            if (record && f.cycle === 0) {
              route.push([p.x, p.y])
              if (
                [0, 0.33, 0.66, 1].some(
                  progress => Math.floor(progress * (f.active - 1)) === f.age - f.warning,
                )
              )
                frames.push({
                  time: w.timer / 60,
                  x: p.x,
                  y: p.y,
                  clearance,
                  boss: w.boss,
                  paths: f.projectile ? [] : f.paths,
                  bullets: [...b.pool.live, ...f.shots].map(({ x, y, r, color }) => ({ x, y, r, color })),
                })
            }
          }
          smallest = Math.min(smallest, clearance)
        }
        if (record && !w.misses) {
          mkdirSync('.local', { recursive: true })
          writeFileSync(
            '.local/route' + (phase! + 1) + '.json',
            JSON.stringify({ frames, route, smallest, interval }),
          )
        }
        const label = level + ' ' + (stage + 1) + '-' + (phase === undefined ? 'road' : phase + 1)
        if (w.misses) results.push(label + ' hit at ' + (w.timer / 60).toFixed(2) + 's (' + pText(w) + ')')
        else passed++
        if (level === 'hard' && stage === 7)
          console.log(
            label,
            'margin',
            smallest.toFixed(2),
            'formation',
            minLane.toFixed(2),
            'frames',
            measured,
          )
      }
    }
    console.log(
      level,
      passed + '/' + ((reaction ? 0 : stages.length) + stages.reduce((sum, s) => sum + s.phases.length, 0)),
    )
  }
  function pText(w: World) {
    return Math.round(w.player.x) + ',' + Math.round(w.player.y)
  }
  console.log(results.join('\n'))
  process.exitCode = results.length ? 1 : 0
} else if (process.argv.includes('--power')) {
  const times: number[] = []
  for (const [stage, s] of stages.entries()) {
    const row = []
    for (const phase of s.phases.keys()) {
      const w = new World({ level: 'normal', stage, phase, practice: true })
      const p = w.player
      p.invulnerable = 10000
      let ticks = 0
      while (!w.finished) {
        const dx = w.boss.x - p.x
        if (w.state === 'boss') ticks++
        w.step({ ...controls(), shoot: true, focus: true, left: dx < -1, right: dx > 1 })
      }
      row.push(+(ticks / 60).toFixed(1))
      times.push(ticks / 60)
    }
    console.log(stage + 1, row)
  }
  console.log(
    'Focused shot minimum, mean, maximum',
    Math.min(...times),
    times.reduce((a, b) => a + b, 0) / times.length,
    Math.max(...times),
  )
  process.exit()
}
if (!process.argv.includes('--routes'))
  for (const level of levels) {
    let total = 0,
      misses = 0
    let w = new World({ level, stage: 0, practice: false })
    for (const stage of stages.keys()) {
      let cmd = controls(),
        peak = 0,
        life = w.player.lives
      const hits = Array(w.scene.phases.length + 1).fill(0)
      const times = Array(w.scene.phases.length).fill(0)
      let entryPower = 0
      while (!w.finished && w.time < 60000) {
        if (w.time % (level === 'hard' ? 3 : 5) === 0) cmd = pilot(w)
        if (w.state === 'boss') {
          if (!w.phase && !times[0]) entryPower = w.player.power
          times[w.phase]++
        }
        w.step(cmd)
        peak = Math.max(peak, w.barrage.pool.live.length)
        if (life !== w.player.lives) {
          hits[w.state === 'road' ? 0 : w.phase + 1]++
          life = w.player.lives
        }
      }
      console.log(
        level,
        stage + 1,
        Math.round(w.time / 60) + 's',
        w.defeated + '/' + w.scene.phases.length + ' phases by damage',
        Math.round(w.player.power) + ' power',
        peak + ' peak',
        hits.join('/'),
        'hits',
        ...(basicOnly ? ['entry', entryPower, 'seconds', times.map(t => +(t / 60).toFixed(1))] : []),
      )
      if (basicOnly && w.defeated < w.scene.phases.length - Number(w.survival)) process.exitCode = 1
      total += w.time
      misses += w.misses
      assert.equal(w.state, 'clear', level + ' stage ' + (stage + 1))
      if (stage < stages.length - 1) w = new World(w.next())
    }
    console.log(level, (total / 3600).toFixed(2) + ' min', misses + ' hits')
  }
