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

export class Bullet {
  x = 0
  y = 0
  ox = 0
  oy = 0
  base = 0
  bounced = false
  angle = 0
  speed = 0
  age = 0
  life = 0
  accel = 0
  r = 0
  color = 0
  grazed = false
  mode: Mode = 'line'
  form: Form = 'orb'
}
export type Ray = Point & {
  angle: number
  age: number
  warning: number
  active: number
  color: number
  grazed: boolean
}
export const laserState = (l: Ray) =>
  l.age < l.warning ? 'warning' : l.age < l.warning + l.active ? 'active' : 'fading'
const radius = { orb: 4, pearl: 6, needle: 3, heart: 5 }

export class Barrage {
  pool = new Pool(() => new Bullet())
  lasers: Ray[] = []
  readonly cfg
  readonly specs
  constructor(
    public level: Level,
    private rng: Random,
  ) {
    this.cfg = difficulties[level]
    this.specs = Object.fromEntries(
      Object.entries(patterns).map(([id, p]) => [id, { ...p, ...tuning(p, level) }]),
    )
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
    b.speed = speed
    b.age = 0
    b.life = life
    b.form = form
    b.mode = mode
    b.r = radius[form]
    b.grazed = false
    b.color = color
    b.accel = accel
  }
  emit(id: PatternId, clock: number, origin: Point, player: Point, summon: (x: number, y: number) => void) {
    const p = this.specs[id],
      t = clock - p.delay
    if (t < 0 || t % p.interval !== 0) return
    const volley = t / p.interval
    if (volley >= p.repeat) return
    const { mode, count: n, speed, color, form } = p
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
      let angle = p.aim ? Math.atan2(player.y - y, player.x - x) : p.angle * rad
      angle += rad * (mode === 'wave' ? 32 * Math.sin(volley * p.turn * rad) : volley * p.turn)
      if (mode === 'spiralFan') angle = p.angle * rad + Math.sin(volley * p.turn * rad) * 0.87
      if (mode === 'twin') angle -= sign * (0.46 + 0.32 * Math.cos(volley * 0.67))
      if (mode === 'cross' || (mode === 'laser' && p.side)) angle -= sign * 0.48
      for (let j = 0; j < n; j++) {
        const offset = n === 1 ? 0 : j / (n - 1) - 0.5
        let a = angle + rad * (full ? (360 * j) / n : p.spread * offset)
        let velocity = speed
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
        if (mode === 'laser') {
          if (this.lasers.length < 8)
            this.lasers.push({
              x,
              y,
              angle: a,
              age: 0,
              warning: p.warning,
              active: p.active,
              color,
              grazed: false,
            })
        } else if (mode === 'summon') {
          summon(clamp(origin.x + offset * 2 * p.side, 44, 436), y + 45 + Math.abs(offset) * 45)
        } else {
          if (mode === 'rain') {
            // Offset the two meteor showers. Keep narrow, moving gaps between
            // their streams even on hard, without losing any projectiles.
            if (id === 'firefall' || id === 'shower') {
              const drift = Math.sin(volley * 0.37 + (id === 'firefall' ? Math.PI : 0))
              const lane = (j + 0.5 + 0.28 * drift + (this.rng.next() - 0.5) * 0.22) / n
              const gap = 0.5 + 0.29 * Math.sin(volley * 0.24)
              x = 432 * lane + (lane < gap ? 0 : 48)
            } else x = (480 * (j + this.rng.next())) / n
            y = -10
          }
          this.add(
            x,
            y,
            mode === 'rain' ? angle : a,
            mode === 'petals' ? speed * (0.81 + 0.32 * Math.cos((10 * Math.PI * j) / n)) : velocity,
            color,
            form,
            mode,
            p.accel * this.cfg.speed,
            p.lifetime,
          )
          if (mode === 'rings') this.add(x, y, a + Math.PI / n, speed * 0.74, (color + 2) % 4, 'orb')
        }
      }
    }
  }
  advance(player: Point) {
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
      if (b.mode === 'dialFace' && t < 72) b.angle += 0.014
      if (b.mode === 'sine') b.angle = b.base + 0.37 * Math.sin(t * 0.073 + b.ox * 0.012)
      if (b.mode === 'bend' && t <= 92) b.angle += b.color === 2 ? -0.01 : 0.01
      if (b.mode === 'bounce' && !b.bounced && (b.x < 4 || b.x > 476)) {
        b.bounced = true
        b.angle = Math.PI - b.angle
        b.color = (b.color + 2) % 4
      }
      if (b.mode === 'orbit' && t <= 74) {
        b.angle += 0.033
        b.x = b.ox + Math.cos(b.angle) * t * 1.41
        b.y = b.oy + Math.sin(b.angle) * t * 1.41
        continue
      }
      if (b.mode === 'split' && t === 81) {
        for (const a of [-0.52, 0.52])
          this.add(b.x, b.y, b.angle + a, b.speed * 1.24, (b.color + 1) % 4, 'needle')
        b.r = 3
        b.form = 'needle'
      }
      if (b.mode === 'stop') {
        if (t > 59 && t < 113) continue
        if (t === 113) {
          const aim = Math.atan2(player.y - b.y, player.x - b.x)
          b.angle += Math.sin(aim - b.angle) * 0.36
          b.accel = 37
          b.color = (b.color + 1) % 4
        }
      }
      if (b.accel && (b.mode !== 'accel' || t > 60)) b.speed = clamp(b.speed + b.accel / 60, 24, 255)
      b.x += (Math.cos(b.angle) * b.speed) / 60
      b.y += (Math.sin(b.angle) * b.speed) / 60
    }
  }
  clear() {
    this.pool.clear()
    this.lasers.length = 0
  }
}
