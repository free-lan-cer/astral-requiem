// Offline simulation. The pilot samples eight directions in short bursts.
// It has perfect object positions, imperfect prediction and no privileged immunity.
import { World } from '../src/game/core/world'
import { controls } from '../src/game/core/input'
import { levels } from '../src/data/patterns'
import { stages } from '../src/data/stages'
import { clamp } from '../src/game/core/pool'
import { rayDistance } from '../src/game/systems/collision'
import assert from 'node:assert/strict'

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
function pilot(w: World) {
  const input = controls(),
    p = w.player
  let target = w.state === 'boss' ? w.boss.x : 240
  if (w.state === 'road' && w.enemies.length) {
    const nearest = w.enemies.reduce((best, e) => (rank(e) < rank(best) ? e : best))
    function rank(e: { x: number; y: number }) {
      return e.y > p.y ? 1e3 : Math.abs(p.x - e.x) - e.y * 0.15
    }
    target = nearest.x
  }
  const threats = w.barrage.pool.live
    .filter(b => Math.abs(p.x - b.x) < 164 && Math.abs(p.y - b.y) < 164)
    .map(b => ({ ...b, vx: (Math.cos(b.angle) * b.speed) / 60, vy: (Math.sin(b.angle) * b.speed) / 60 }))
  const ships = w.enemies.filter(e => Math.abs(e.x - p.x) < 120 && Math.abs(e.y - p.y) < 120)
  let best = 1e8
  const charge = p.mana > 65 && !p.beam && (p.charge < 78 || Math.abs(p.x - target) > 30)
  for (const focus of [true, false])
    for (const [x, y] of dirs) {
      const speed = ((focus ? 2 : 4.45) * (charge ? 0.68 : 1)) / (Math.hypot(x, y) || 1)
      let risk = focus ? 0 : 0.7
      for (const t of [4, 8, 12, 17, 23]) {
        const px = clamp(p.x + speed * x * t, 11, 469),
          py = clamp(p.y + speed * y * t, 18, 622)
        risk +=
          0.016 * Math.abs(px - target) +
          0.009 * Math.abs(py - 520) +
          0.03 * Math.max(0, Math.abs(px - 240) - 183)
        if (p.invulnerable > t) continue
        let room = 50
        for (const b of threats) {
          const dx = b.x + b.vx * t - px,
            dy = b.y + b.vy * t - py
          room = Math.min(room, Math.sqrt(dx * dx + dy * dy) - b.r)
        }
        for (const e of ships) room = Math.min(room, Math.hypot(e.x - px, e.y + 1.8 * t - py) - e.r)
        for (const l of w.barrage.lasers) {
          if (l.age + t >= l.warning - 4 && l.age + t < l.warning + l.active)
            room = Math.min(room, rayDistance({ x: px, y: py }, l, l.angle) - 6)
        }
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
  input.charge = charge
  input.special = best > 100 && p.invulnerable < 6
  return input
}
for (const level of levels) {
  let total = 0,
    misses = 0
  let w = new World({ level, stage: 0, practice: false })
  for (const stage of stages.keys()) {
    let cmd = controls(),
      peak = 0,
      life = w.player.lives
    const hits = [0, 0, 0, 0, 0]
    while (!w.finished && w.time < 60000) {
      if (w.time % 7 === 0) cmd = pilot(w)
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
      w.grazes + ' graze',
      peak + ' peak',
      hits.join('/'),
      'hits',
    )
    total += w.time
    misses += w.misses
    assert.equal(w.state, 'clear', level + ' stage ' + (stage + 1))
    if (stage < stages.length - 1) w = new World(w.next())
  }
  console.log(level, (total / 3600).toFixed(2) + ' min', misses + ' hits')
}
