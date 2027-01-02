import { bossRules } from './balance'
import {
  patterns,
  tuning,
  difficulties,
  type PatternId,
  type Level,
  type Mode,
  type Form,
} from '../../data/patterns'
import { Pool, Random, rad, clamp, type Point } from '../core/pool'
import { type Ray } from './light'
import { formationPaths, formationShots, type Formation } from './formations'
export { laserState } from './light'

export class Bullet {
  x = 0
  y = 0
  ox = 0
  oy = 0
  base = 0
  bounced = false
  releasedAngle = 0
  angle = 0
  speed = 0
  age = 0
  life = 0
  accel = 0
  r = 0
  color = 0

  mode: Mode = 'line'
  spell?: PatternId
  form: Form = 'orb'
}
const radius = { orb: 4, pearl: 6, needle: 3, heart: 5 }
const score = (level: Level) =>
  Object.fromEntries(Object.entries(patterns).map(([id, p]) => [id, { ...p, ...tuning(p, level) }]))
export const scoresByLevel = { easy: score('easy'), normal: score('normal'), hard: score('hard') }

type Launch = { angle: number; speed: number; form: Form }
export const windup = 24

export class Barrage {
  pool = new Pool(() => new Bullet())
  lasers: Ray[] = []
  formation?: Formation
  cues: (Point & { age: number; color: number; launch?: Launch })[] = []
  readonly cfg
  readonly specs
  constructor(
    public level: Level,
    private rng: Random,
  ) {
    this.cfg = difficulties[level]
    this.specs = scoresByLevel[level]
  }
  add(
    x: number,
    y: number,
    angle: number,
    speed: number,
    color: number,
    form: Form = 'orb',
    mode: Mode = 'line',
    accel = 0,
    life = 560,
  ) {
    if (this.pool.live.length >= this.cfg.cap) return
    const b = this.pool.get()
    b.x = b.ox = x
    b.y = b.oy = y
    b.base = b.angle = angle
    b.bounced = false
    b.releasedAngle = angle
    b.speed = speed
    b.age = 0
    b.life = life
    b.form = form
    b.mode = mode
    b.spell = undefined
    b.r = radius[form] * 0.9

    b.color = color
    b.accel = accel
  }
  emit(
    id: PatternId,
    clock: number,
    origin: Point,
    player: Point,
    summon: (x: number, y: number) => void,
    enemy = false,
    scoreLevel = this.level,
    steady = false,
  ) {
    const p = scoresByLevel[scoreLevel][id],
      t = clock - p.delay
    if (t < 0 || t % p.interval !== 0) return
    if (!enemy && p.mode === 'laser' && this.lasers.some(l => l.age < l.warning + l.active)) return
    const volley = t / p.interval
    if (volley >= p.repeat) return
    const { mode, speed, color, form } = p
    const extra =
      enemy && p.count >= 5 && mode !== 'laser' && mode !== 'summon'
        ? Math.round(p.count * (this.level === 'hard' ? 0.16 : this.level === 'normal' ? 0.09 : 0.055))
        : 0
    const n =
      id === 'zenith' && !enemy ? 4 : id === 'teardrop' ? (this.level === 'easy' ? 3 : 6) : p.count + extra
    const full =
      mode === 'lens' ||
      mode === 'dialFace' ||
      mode === 'petals' ||
      mode === 'bend' ||
      mode === 'ring' ||
      mode === 'rings' ||
      mode === 'spiral' ||
      mode === 'reverse' ||
      mode === 'orbit' ||
      mode === 'stop' ||
      mode === 'split' ||
      mode === 'accel'
    for (const sign of mode === 'twin' || mode === 'cross' || (mode === 'laser' && p.side)
      ? [-1, 1]
      : [1]) {
      let x = clamp(origin.x + (p.side && mode !== 'summon' ? p.side * sign : 0), 22, 458),
        y = origin.y
      // Stock fans face downfield during boss attacks. Only dedicated aimed
      // shots and telegraphed lasers acquire a target.
      const lock = !steady && p.aim && (enemy || mode === 'aim' || id === 'prism')
      let angle = lock ? Math.atan2(player.y - y, player.x - x) : p.angle * rad
      angle += rad * (mode === 'wave' ? 32 * Math.sin(volley * p.turn * rad) : volley * p.turn)
      if (mode === 'spiralFan') angle = p.angle * rad + Math.sin(volley * p.turn * rad) * 0.87
      if (mode === 'twin') angle -= sign * (0.46 + 0.32 * Math.cos(volley * 0.67))
      if (mode === 'cross' || (mode === 'laser' && p.side)) angle -= sign * 0.48
      for (let j = 0; j < n; j++) {
        const offset = n === 1 ? 0 : j / (n - 1) - 0.5
        let a = angle + rad * (full ? (360 * j) / n : p.spread * offset)
        let velocity = speed * (!enemy && !steady ? bossRules[this.level].mainSpeed : 1)
        if (mode === 'lens') {
          const theta = (2 * Math.PI * j) / n
          const rx = Math.cos(theta),
            ry = Math.sin(theta) * (0.58 + 0.24 * Math.sin(volley * 0.84))
          velocity *= Math.hypot(rx, ry)
          a = angle + Math.atan2(ry, rx)
        } else if (mode === 'dialFace') {
          if (j % 3 === 0) velocity *= 1.42
          a += (Math.floor(volley / 4) * Math.PI) / 12
        } else if (mode === 'needles') {
          x = 24 + ((j + 0.5) * 432) / n
          y = 18 + 14 * Math.sin(j * 0.8 + volley)
          a = Math.PI / 2 + 0.21 * Math.sin(volley * 0.69)
        } else if (mode === 'arcLight') {
          a = Math.PI / 2 + rad * offset * p.spread + 0.33 * Math.sin(volley * 0.34)
          velocity *= 0.8 + Math.abs(offset) * 0.84
        }
        // A spell can arrange its own projectile paths without changing
        // other enemies that use the same base motion.
        if (id === 'teardrop') {
          x = origin.x + 46 * ((j % 3) - 1)
          a = Math.PI / 2 + ((j % 3) - 1) * 0.19
          velocity *= 0.8 + 0.24 * Math.floor(j / 3)
        } else if (id === 'hall') {
          x = origin.x < 240 ? 28 : 452
          a = Math.PI / 2 + (x < 240 ? -1 : 1) * (0.88 + offset * 0.45)
        } else if (id === 'rewind') {
          a = Math.PI / 2 + (j % 2 ? -1 : 1) * (volley * 0.43 + (Math.floor(j / 2) * Math.PI) / 3)
        } else if (id === 'crossbar') {
          y = 96 + 45 * (volley % 2)
          a = Math.PI / 2 + sign * (0.6 - offset * 0.95)
        } else if (id === 'constellation') {
          const point = ((j + volley * 2) * Math.PI) / 3
          x = 240 + 178 * Math.cos(point)
          y = 130 + 76 * Math.sin(point)
          a = Math.atan2(518 - y, 240 - x) + offset * 0.98
        } else if (id === 'jellying') {
          // Two tentacle columns share a permanent middle channel.
          if (Math.abs(offset) < 0.16) continue
          x = origin.x + offset * 176
          a = Math.PI / 2
          velocity *= 0.85 + Math.abs(offset) * 0.4
        } else if (id === 'crescent') {
          a = Math.PI / 2 - sign * (0.31 + offset * 0.52)
          velocity *= 1 - 0.4 * Math.cos(offset * Math.PI)
        } else if (id === 'rift') {
          const gap = origin.x < 240 ? 145 : 335
          x = ((j + 0.5) * 480) / n
          if (Math.abs(x - gap) < 64) continue
          y = 26 + Math.abs(x - gap) * 0.45
          a = Math.PI / 2 + Math.sign(x - gap) * 0.25
        } else if (id === 'irisOpen') {
          if (Math.abs(Math.sin(a)) > 0.96 && volley % 2 === 0) continue
        } else if (id === 'lashSpiral') {
          a = Math.PI / 2 + (j * Math.PI * 2) / n + volley * 0.33
          velocity *= j % 2 ? 0.92 : 1.15
        } else if (id === 'blindspot') {
          if (Math.abs(offset) < 0.15) continue
          a = Math.PI / 2 + offset * 1.7
        } else if (id === 'twoWay') {
          a = Math.PI / 2 + sign * (offset * 1.35 + 0.28)
        } else if (id === 'twinRays') {
          a = Math.PI / 2 + sign * (0.52 + offset * 0.4)
        } else if (id === 'fracture') {
          a = Math.PI / 2 + offset * 2.85
          velocity *= 1 - 0.32 * Math.abs(offset)
        } else if (id === 'stopHand') {
          a = Math.PI / 2 + (j * Math.PI * 2) / n + (volley * Math.PI) / 6
          if (j % 3 === 0) velocity *= 0.68
        } else if (id === 'escapement') {
          velocity *= 1 + 0.28 * Math.cos(6 * a)
        } else if (id === 'toll') {
          if (j % 4 === 0) continue
          velocity *= 0.82 + 0.18 * (volley % 2)
        } else if (id === 'applause') {
          a = Math.PI / 2 + sign * (0.5 + offset * 0.93)
          velocity *= 1 + 0.2 * Math.sin(j * 2)
        } else if (id === 'redThread') {
          x = ((j + 0.5) * 480) / n
          a = Math.PI / 2 + (j % 2 ? 0.32 : -0.32)
        } else if (id === 'solo') {
          velocity *= 1 + 0.25 * Math.sin(3 * a)
        } else if (id === 'brokenHalo') {
          if (j === volley % n || j === (volley + 1) % n) continue
        } else if (id === 'twinStars') {
          a = Math.PI / 2 + sign * (0.55 + offset * 1.22)
          y = origin.y + sign * 28
        } else if (id === 'current') {
          a = Math.PI / 2 + 0.7 * Math.sin(volley * 0.6) + offset * 1.2
        } else if (id === 'backwash') {
          x = 240 + offset * 385
          a = Math.PI / 2 + 0.25 * Math.sin(j * 1.5 + volley)
        } else if (id === 'drowned') {
          velocity *= 0.72 + 0.24 * Math.sin(4 * a + volley)
        } else if (id === 'fireWing') {
          if (Math.abs(offset) < 0.14) continue
          a = Math.PI / 2 + offset * 2.4
          velocity *= 0.7 + Math.abs(offset)
        } else if (id === 'goldRing') {
          if (Math.abs(Math.cos(a)) < 0.26) continue
        } else if (id === 'rebirth') {
          x = 240 + offset * 210
          a = Math.PI / 2 + offset * 1.65
        } else if (id === 'inverted') {
          a = Math.PI / 2 + offset * 2.6
          velocity *= 0.7 + 0.7 * Math.abs(offset)
        } else if (id === 'fracturedSky') {
          if (Math.abs(offset) < 0.14) continue
          y = 20 + 42 * Math.abs(offset)
          a = Math.PI / 2 - Math.sign(x - 240) * 0.12
        } else if (id === 'eventHorizon') {
          velocity *= 0.8 + 0.22 * Math.sin(5 * a)
        } else if (id === 'lastLight') {
          if (Math.abs(Math.sin(a)) > 0.95) continue
          velocity *= 0.8 + 0.24 * Math.cos(4 * a)
        }
        if (mode === 'laser') {
          if (id === 'corona') {
            if (j || sign < 0) continue
            x = 240
            y = 278
            a = Math.PI / 2 + Math.sin(volley * 0.9) * 0.54
          }
          if (id === 'glass') a = Math.PI / 2 - sign * (0.62 + offset * 0.32)
          if (id === 'zenith' && !enemy) {
            // Each pair bends outwards together. No two crossing beams can
            // seal the middle when the halo releases its last set of shards.
            x = 240
            a = Math.PI / 2 + offset * 1.08
          }
          if (id === 'silk') a = Math.PI / 2 + offset * 1.42
          if (id === 'requiem') a = Math.PI / 2 + offset * 1.25
          if (this.lasers.length < 8)
            this.lasers.push({
              id,
              side: id === 'zenith' && !enemy ? Math.sign(offset) : p.side ? sign : j % 2 === 0 ? 1 : -1,
              x,
              y,
              angle: a,
              age: 0,
              warning: p.warning,
              active: ['zenith', 'floodlight', 'corona'].includes(id) ? 66 : p.active,
              color,
            })
        } else if (mode === 'summon') {
          summon(clamp(origin.x + offset * 2 * p.side, 44, 436), y + 45 + Math.abs(offset) * 45)
        } else {
          if (enemy && mode === 'rain') {
            // Rain fired by a scout fans out from its muzzle. Boss rain falls from above.
            a = Math.atan2(player.y - y, player.x - x) + offset * 1.45 + 0.12 * Math.sin(volley * 2)
            velocity *= 0.86 + 0.26 * Math.abs(offset)
          } else if (mode === 'rain') {
            // Meteor curtains leave a moving lane wide enough to cross.
            if (id === 'firefall' || id === 'shower') {
              const lane = (j + 0.5) / n
              const gap = 0.5 + 0.24 * Math.sin(volley * 0.22)
              if (Math.abs(lane - gap) < 0.155) continue
              x = 480 * lane + (steady ? 0 : (this.rng.next() - 0.5) * 7)
            } else x = (480 * (j + (steady ? 0.5 : this.rng.next()))) / n
            y = -10
          }
          if (!enemy && Math.hypot(player.x - x, player.y - y) < 86) continue
          const count = this.pool.live.length
          this.add(
            x,
            y,
            mode === 'rain' && !enemy ? angle : a,
            mode === 'petals' ? speed * (0.81 + 0.32 * Math.cos((10 * Math.PI * j) / n)) : velocity,
            color,
            form,
            mode,
            p.accel * this.cfg.speed,
            p.lifetime,
          )
          if (this.pool.live.length > count) {
            const bullet = this.pool.live[count]
            bullet.spell = steady ? undefined : id
            if (steady) {
              bullet.mode = 'line'
              bullet.accel = 0
            }
            // Lock the exit direction when the projectile first appears.
            // Later movement of the player must not bend a stopped or orbiting shot.
            if (mode === 'orbit') {
              const release = id === 'nautilus' || id === 'singularity' ? 28 : 74
              const exit = bullet.angle + (release - 1) * 0.033
              bullet.releasedAngle = Math.PI / 2 - 0.94 * Math.cos(exit)
            }
            if (enemy && (mode === 'orbit' || id === 'blight' || id === 'gravity')) {
              // Release a staggered fan instead of parking a ring near the enemy.
              bullet.mode = 'line'
              bullet.angle =
                Math.atan2(player.y - y, player.x - x) +
                offset * (id === 'gravity' || id === 'singularity' ? 2.45 : 1.86) +
                0.16 * Math.sin(volley * 2)
              bullet.speed *= j % 2 ? 1.06 : 0.79
            }
          }
          if (mode === 'rings') this.add(x, y, a + Math.PI / n, speed * 0.74, (color + 2) % 4, 'orb')
        }
      }
    }
  }
  advance(player: Point) {
    const f = this.formation
    if (f) {
      f.age++
      if (f.age > f.warning + f.active + 20) this.formation = undefined
      else if (f.age >= f.warning && f.age <= f.warning + f.active) {
        f.paths = formationPaths(f)
        f.shots = formationShots(f, f.paths)
      }
    }
    for (let i = this.cues.length - 1; i >= 0; i--) {
      const cue = this.cues[i]
      cue.age++
      if (cue.launch && cue.age >= windup) {
        const { x, y, launch, color } = cue
        if (Math.hypot(player.x - x, player.y - y) > 86)
          this.add(x, y, launch.angle, launch.speed, color, launch.form)
        this.cues.splice(i, 1)
      } else if (cue.age > 30) this.cues.splice(i, 1)
    }
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i]
      if (++l.age > l.warning + l.active + 20) this.lasers.splice(i, 1)
    }
    for (let i = this.pool.live.length - 1; i >= 0; i--) {
      const b = this.pool.live[i],
        t = ++b.age
      if (t > b.life || b.x < -40 || b.x > 520 || b.y < -65 || b.y > 695) {
        this.pool.remove(i)
        continue
      }
      if (b.mode === 'plait') b.angle = b.base + 0.46 * Math.sin(t * 0.083 + b.base * 5)
      if (b.spell === 'teardrop' && t < 52) b.speed += 1.1
      if (b.spell === 'rewind' && t > 50 && t < 96) b.angle -= 0.035
      if (b.spell === 'jellying' && t % 96 > 52 && t % 96 < 82) continue
      if (b.spell === 'crescent' && t < 95) b.angle += Math.sign(b.ox - 240) * 0.0065
      if (b.spell === 'crossbar' && t >= 58 && t < 78) b.angle += (Math.PI / 2 - b.base) / 20
      if (b.spell === 'backwash' && t > 70 && t < 112) b.angle += 0.02 * Math.sign(240 - b.ox)
      if (b.spell === 'lashSpiral' && t < 90) b.angle += (b.speed > 118 * this.cfg.speed ? 1 : -1) * 0.009

      if (b.spell === 'lastLight' && t > 82 && t < 125) b.angle += 0.015 * Math.sign(b.ox - 240)
      if (b.mode === 'dialFace' && t < 72) b.angle += 0.014
      if (b.mode === 'sine')
        b.angle = b.base + (b.spell === 'jellying' ? 0.19 : 0.37) * Math.sin(t * 0.073 + b.ox * 0.012)
      if (b.mode === 'bend' && t <= 92) b.angle += b.color === 2 ? -0.01 : 0.01
      if (b.mode === 'bounce' && !b.bounced && (b.x < 4 || b.x > 476)) {
        b.bounced = true
        b.angle = Math.PI - b.angle
        b.color = (b.color + 2) % 4
      }
      if (b.mode === 'orbit') {
        const release = b.spell === 'nautilus' || b.spell === 'singularity' ? 28 : 74
        if (t < release) {
          b.angle += 0.033
          b.x = b.ox + Math.cos(b.angle) * t * 1.41
          b.y = b.oy + Math.sin(b.angle) * t * 1.41
          continue
        }
        if (t === release) {
          b.angle = b.releasedAngle
          b.color = (b.color + 1) % 4
          b.mode = 'line'
        }
      }
      if (b.mode === 'split' && t === 81 && b.life - t > 30) {
        for (const a of [-0.52, 0.52])
          this.add(b.x, b.y, b.angle + a, b.speed * 1.24, (b.color + 1) % 4, 'needle')
        b.r = 3
        b.form = 'needle'
      }
      if (b.mode === 'stop') {
        if (t > 59 && t < 113) continue
        if (t === 113) {
          b.accel = 27
          b.color = (b.color + 1) % 4
        }
      }
      if (b.accel && (b.mode !== 'accel' || t > 60)) b.speed = clamp(b.speed + b.accel / 60, 24, 255)
      b.x += (Math.cos(b.angle) * b.speed) / 60
      b.y += (Math.sin(b.angle) * b.speed) / 60
    }
  }
  clear() {
    this.formation = undefined
    this.pool.clear()
    this.lasers.length = 0
    this.cues.length = 0
  }
}
