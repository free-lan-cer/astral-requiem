import type { Effect, World } from '../core/world'
import { clamp, Pool, TAU, Random } from '../core/pool'
import { laserState } from '../combat/barrage'
import { textures, type Source } from './textures'
import { surface, type Screen, type Draw } from './surface'
import type { Options } from '../../app/save'
import { stages } from '../../data/stages'

export async function createView(w: World, previous?: BattleView, cancelled = () => false) {
  const a = await (previous?.prepared(w.start.stage) ?? textures(w.scene, w.start.stage + 1))
  if (cancelled()) return
  if (previous) {
    previous.rebind(w, a)
    return previous
  }
  const screen = await surface(a)
  return new BattleView(screen, w, a)
}

export class BattleView {
  private particles = new Pool(() => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, size: 0, id: '' }))
  private rand = new Random(242)
  private stars = Array.from({ length: 120 }, (_, i) => ({
    x: this.rand.next() * 480,
    y: this.rand.next() * 700,
    z: (i % 4) + 1,
  }))
  private d: Draw
  private last = 0
  private upcoming?: Promise<Record<string, Source>>
  prepared(stage: number) {
    return stage === this.w.start.stage + 1 ? this.upcoming : undefined
  }
  constructor(
    public screen: Screen,
    private w: World,
    private a: Record<string, Source>,
  ) {
    w.effect = this.fx
    this.d = screen.draw
    screen.canvas.dataset.renderer = screen.type
  }
  rebind(w: World, a: Record<string, Source>) {
    this.screen.replace(a)
    this.upcoming = undefined
    this.w.effect = () => {}
    this.w = w
    this.a = a
    this.particles.clear()
    this.last = 0
    w.effect = this.fx
  }
  destroy() {
    this.w.effect = () => {}
    this.screen.destroy()
  }
  fx = (e: Effect) => {
    const n = (e.kind === 'spark' ? 2 : e.kind === 'graze' ? 4 : 14) * e.power
    for (let i = 0; i < n && this.particles.live.length < 500; i++) {
      const p = this.particles.get(),
        angle = this.rand.next() * TAU
      const v = (this.rand.next() * 2.8 + 0.4) * Math.sqrt(e.power)
      p.x = e.x
      p.y = e.y
      p.vx = Math.cos(angle) * v
      p.vy = Math.sin(angle) * v
      p.life = p.max = e.kind === 'spark' ? 10 : 18 + this.rand.next() * 22
      p.id =
        i % 3 === 0
          ? 'star'
          : e.kind === 'hit'
            ? 'pink'
            : e.kind === 'cast' || e.kind === 'graze'
              ? 'blue'
              : 'gold'
      p.size = (e.kind === 'spark' ? 8 : 18) * (0.6 + this.rand.next())
    }
  }
  private art(id: string, x: number, y: number, h: number, r = 0, a = 1) {
    const src = this.a[id]
    this.d(id, x, y, (h * src.width) / src.height, h, r, a)
  }
  private background() {
    const { w, d } = this,
      t = w.time
    // Climb through three separate paintings. The foreground moves faster
    // than distant landmarks and the destination remains visible in combat.
    const [middle, destination] = w.scenery
    const travel = Math.min(t / w.roadLength, 1)
    for (const [i, name] of ['sky', 'route', 'arena'].entries()) {
      const alpha = [1, middle, destination][i]
      if (alpha === 0 || (i === 0 && middle === 1) || (i === 1 && destination === 1)) continue
      const u = w.state === 'road' ? clamp((travel - [0, 0.24, 0.68][i]) / [0.44, 0.72, 0.32][i], 0, 1) : 1
      const drift = t * 0.009 + i * 2.4
      const width = 656 + 72 * u + 24 * Math.sin(drift * 0.34)
      const h = (width * this.a[name].height) / this.a[name].width
      const y = 320 + (u - 0.5) * (h - 724) + Math.sin(drift * 0.53) * 27
      d(name, 240 + 32 * Math.sin(drift * 0.48), y, width, h, Math.sin(drift * 0.45) * 0.024, alpha)
    }
    d('shade', 240, 320, 490, 664, 0, 0.38 + 0.13 * destination)
    for (const s of this.stars) {
      const y = ((s.y + t * s.z * 0.44) % 700) - 30
      const x = s.x + Math.sin(s.y + t * 0.009) * 7
      d(
        s.z === 4 ? 'star' : 'dot',
        x,
        y,
        s.z * 0.77,
        s.z * 1.65,
        0.17,
        0.24 + 0.2 * Math.sin(s.y + t * 0.04),
        true,
      )
    }
    if (w.state !== 'road') {
      d('sigil', w.boss.x, w.boss.y + 24, 530, 530, -t * 0.002, 0.24, true)
      d('pink', w.boss.x, w.boss.y, 300, 300, 0, 0.32, true)
    }
  }
  private witch() {
    const { w, d } = this,
      { x, y, hit } = w.boss,
      t = w.time
    const final = w.finalStage
    const h = (final ? 204 : 154) * (w.state === 'collapse' ? clamp((87 - w.timer) / 48, 0, 1) : 1)
    if (h <= 1) return
    d('clock', x, y, h * 1.5, h * 1.5, -t * 0.009, 0.67, true)
    if (final) {
      d('dark', x, y, h * 0.9, h * 0.9, 0, 0.9)
      d(
        'red',
        x,
        y,
        h * (1.72 + w.phase * 0.12),
        h * (1.72 + w.phase * 0.12),
        t * 0.006 * (w.phase + 1),
        0.67,
        true,
      )
      for (let i = w.phase; i < 6; i++) {
        const a = (i / 6) * TAU + t * 0.012
        this.art('mid', x + Math.cos(a) * 158, y + Math.sin(a) * 86, 38, a + 0.7, 0.79)
      }
      d('crown', x, y + 64, 237, 84, Math.sin(t * 0.021) * 0.06, 0.96)
    }
    this.art('boss', x, y, h, Math.sin(t * 0.033) * 0.033)
    if (final) {
      d('dark', x, y, 64)
      d(w.exposed ? 'gold' : 'pink', x, y, 67, 67, 0, 0.9, true)
      d(w.exposed ? 'clock' : 'red', x, y, 87, 87, -t * 0.05, 1, true)
    }
    if (hit) d('gold', x, y, 98, 98, 0, 0.27, true)
    d('line0', x, 636, 18, 3, 0, 0.85)
    d('star', x, 635, 10, 10)
  }
  private hero() {
    const { w, d } = this,
      t = w.time,
      p = w.player,
      x = p.x,
      y = p.y
    const o = p.focus ? 14 : 28
    for (let j = 0; j < p.tier; j++) {
      const a = t * 0.045 + (j * TAU) / p.tier
      d('base', x + Math.cos(a) * (o + 12), y + Math.sin(a) * 14, 7, 7, t * 0.05, 0.9, true)
    }
    d('blue', x, y + 6, 74, 74, 0, 0.66, true)
    for (const dir of [-1, 1]) {
      const px = x + o * dir,
        py = y + 4 + Math.sin(t * 0.11) * 3
      d('blue', px, py, 26, 26, 0, 0.85, true)
      d('base', px, py, 10, 10)
      d('shot', px, py + 18, 6, 36, 0, 0.88, true)
    }
    if (p.invulnerable > 0) d('magic', x, y, 71, 71, t * 0.04, 0.72, true)
    this.art('player', x, y - 4, 54, p.vx * 0.14, p.invulnerable > 0 && t % 9 < 4 ? 0.52 : 1)
    if (p.charge) {
      const size = 44 + p.charge * 0.75
      d('sigil', x, y - 14, size, size, t * 0.05, 0.82, true)
      d('magic', x, y - 14, size * 1.23, size * 1.23, -t * 0.051, 1, true)
      d('blue', x, y - 22, size, size, 0, 0.85, true)
    }
    if (p.focus) d('magic', x, y, 35, 35, -t * 0.036, 0.94, true)
  }
  private cannon() {
    const { w, d } = this,
      p = w.player,
      t = w.time,
      b = p.beam
    if (!b) return
    const fade = Math.min(1, b.time / 13),
      power = b.width * fade,
      spin = t * 0.051,
      x = p.x,
      y = p.y - 13
    d('beam4', x, y / 2, y + 8, power * 1.9, -Math.PI / 2, 0.83 * fade)
    for (const s of [-1, 1])
      d('beam4', x + s * power * 0.42, y / 2, y + 6, 6 + Math.sin(t) * 2, -Math.PI / 2, 0.96, true)
    d('sigil', x, y, power + 61, power + 61, spin, 0.83 * fade, true)
    d('magic', x, y, power + 86, power + 86, -spin, 0.9 * fade, true)
    d('blue', x, y, power + 70, power + 70, 0, fade, true)
  }
  private danger() {
    const { w, d } = this,
      t = w.time
    for (const l of w.barrage.lasers) {
      const x = l.x + Math.cos(l.angle) * 420,
        y = l.y + Math.sin(l.angle) * 420
      const state = laserState(l)
      if (state === 'warning') {
        d('line' + l.color, x, y, 840, 1.5, l.angle, 0.81)
        d('dot', x, y, 840, 0.7, l.angle, 0.5 + 0.39 * Math.sin(t * 0.3))
        const r = 8 + (22 * l.age) / l.warning
        d('pink', l.x, l.y, r * 2, r * 2, 0, 0.86, true)
        d('red', l.x, l.y, r, r, t * 0.042, 1, true)
      } else {
        const fade = state === 'fading' ? Math.max(0, (l.active + l.warning + 20 - l.age) / 20) : 1
        d('beam' + l.color, x, y, 840, 24 * fade, l.angle, fade)
      }
    }
    for (const b of w.barrage.pool.live) {
      const s = (b.r + 2) * 2.64
      if (b.form === 'needle') d('orb' + b.color, b.x, b.y, 27, 12, b.angle)
      else d((b.form === 'heart' ? 'heart' : 'orb') + b.color, b.x, b.y, s, s)
    }
  }
  draw(options: Options) {
    const { w, d, screen } = this,
      p = w.player
    if (w.state === 'collapse' && !w.start.practice && !w.finalStage && !this.upcoming) {
      const next = w.start.stage + 1
      this.upcoming = textures(stages[next], next + 1)
    }
    const steps = w.time - this.last
    this.last = w.time
    screen.reset()
    this.background()
    for (const e of w.enemies) {
      const { x, y, spawn } = e
      const r = spawn.rank
      if (r > 0 && r !== 4) d('red', x, y, e.r * 3.3, e.r * 3.3, -w.time * 0.014, 0.7, true)
      this.art(
        r === 2
          ? 'warden'
          : r === 1
            ? 'mid'
            : r === 4
              ? 'scout'
              : r === 3 && w.start.stage === 1
                ? 'boss'
                : 'small',
        x,
        y,
        [37, 65, 107, 43, 43][r],
        Math.sin(e.age * 0.058) * 0.11,
      )
    }
    if (w.state !== 'road' && w.state !== 'lost') this.witch()
    for (const s of w.shots.live)
      d('shot', s.x, s.y, s.damage > 5 ? 12 : 8, 33, Math.atan2(s.dx, -s.dy), 0.68, true)
    this.cannon()
    this.hero()
    for (let i = this.particles.live.length - 1; i >= 0; i--) {
      const a = this.particles.live[i]
      a.life -= steps
      if (a.life <= 0) {
        this.particles.remove(i)
        continue
      }
      a.x += a.vx * steps
      a.y += a.vy * steps
      d(a.id, a.x, a.y, a.size, a.size, a.life * 0.14, a.life / a.max, true)
    }
    this.danger()
    if (p.focus || p.beam || p.charge) d('target', p.x, p.y, 14)
    if (w.flash && !options.dim) d('dot', 240, 320, 480, 640, 0, Math.min(0.4, w.flash * 0.03))
    const amp = options.shake ? w.shake * 0.34 : 0
    screen.canvas.style.transform = amp
      ? 'translate(' + amp * Math.sin(w.time * 5) + 'px,' + amp * Math.cos(w.time * 2) + 'px)'
      : ''
    screen.finish()
  }
}
