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
    b.angle = angle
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
      mode === 'ring' ||
      mode === 'rings' ||
      mode === 'spiral' ||
      mode === 'reverse' ||
      mode === 'orbit' ||
      mode === 'stop' ||
      mode === 'split' ||
      mode === 'accel'
    for (const sign of mode === 'cross' || (mode === 'laser' && p.side) ? [-1, 1] : [1]) {
      let x = clamp(origin.x + (p.side && mode !== 'summon' ? p.side * sign : 0), 22, 458),
        y = origin.y
      let angle = p.aim ? Math.atan2(player.y - y, player.x - x) : p.angle * rad
      angle += rad * (mode === 'wave' ? 32 * Math.sin(volley * p.turn * rad) : volley * p.turn)
      if (mode === 'cross' || (mode === 'laser' && p.side)) angle -= sign * 0.48
      for (let j = 0; j < n; j++) {
        const offset = n === 1 ? 0 : j / (n - 1) - 0.5
        const a = angle + rad * (full ? (360 * j) / n : p.spread * offset)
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
            x = (480 * (j + this.rng.next())) / n
            y = -10
          }
          this.add(
            x,
            y,
            mode === 'rain' ? angle : a,
            speed,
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
