import type { Effect, World } from '../core/world'
import { clamp, Pool, TAU, Random } from '../core/pool'
import { laserState, trace } from '../combat/light'
import { windup } from '../combat/barrage'
import { trialRelease } from '../combat/trials'
import {
  formationState,
  formationPaths,
  finalePart,
  finaleArms,
  shellBearing,
  shellGap,
} from '../combat/formations'
import type { Point } from '../core/pool'
import { textures, type Source } from './textures'
import { surface, type Screen, type Draw } from './surface'
import type { Options } from '../../app/save'
import { stages } from '../../data/stages'
import { drawTrial } from './trial'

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
    const n = (e.kind === 'spark' ? 2 : 14) * e.power
    for (let i = 0; i < n && this.particles.live.length < 500; i++) {
      const p = this.particles.get(),
        angle = this.rand.next() * TAU
      const v = (this.rand.next() * 2.8 + 0.4) * Math.sqrt(e.power)
      p.x = e.x
      p.y = e.y
      p.vx = Math.cos(angle) * v
      p.vy = Math.sin(angle) * v
      p.life = p.max = e.kind === 'spark' ? 10 : 18 + this.rand.next() * 22
      p.id = i % 3 === 0 ? 'star' : e.kind === 'hit' ? 'pink' : e.kind === 'cast' ? 'blue' : 'gold'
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
    const kind = ['red', 'magic', 'clock', 'red', 'clock', 'magic', 'clock', 'red'][w.start.stage]
    d(kind, x, y, h * 1.5, h * 1.5, -t * 0.009, 0.57, true)
    if (final) {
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
      for (let i = w.phase; i < w.scene.phases.length; i++) {
        const a = (i / w.scene.phases.length) * TAU + t * 0.012
        this.art('mid', x + Math.cos(a) * 158, y + Math.sin(a) * 86, 38, a + 0.7, 0.79)
      }
      d('crown', x, y + 64, 237, 84, Math.sin(t * 0.021) * 0.06, 0.96)
    }
    this.art('boss', x, y, h, Math.sin(t * 0.033) * 0.033)
    if (final) {
      if (w.exposed) {
        d('gold', x, y, 74, 74, 0, 0.6, true)
        d('clock', x, y, 87, 87, -t * 0.05, 0.85, true)
      }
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
    const o = p.focus ? 32 : 28
    for (let j = 0; j < p.tier; j++) {
      const a = t * 0.045 + (j * TAU) / p.tier
      d('base', x + Math.cos(a) * (o + 12), y + Math.sin(a) * 14, 7, 7, t * 0.05, 0.9, true)
    }
    d('blue', x, y + 6, 74, 74, 0, 0.66, true)
    for (const dir of [-1, 1]) {
      const px = x + o * dir,
        py = y + 4 + Math.sin(t * 0.11) * 3
      d('blue', px, py, 26, 26, 0, 0.85, true)
      this.art('panel', px, py, p.focus ? 29 : 19, dir * 0.24)
      if (!p.focus) d('shot', px, py + 18, 6, 36, 0, 0.88, true)
    }
    if (p.invulnerable > 0) d('magic', x, y, 71, 71, t * 0.04, 0.72, true)
    this.art('player', x, y - 4, 54, p.vx * 0.14, p.invulnerable > 0 && t % 9 < 4 ? 0.52 : 1)
    if (p.mana >= 100) d('magic', x, y, 72, 72, t * 0.018, 0.42, true)
    if (p.focus) d('magic', x, y, 35, 35, -t * 0.036, 0.94, true)
  }
  private ribbon(path: Point[], color: number, width: number, alpha: number, warning = false) {
    const d = this.d
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      const x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2
      if (
        Math.max(a.x, b.x) < -38 ||
        Math.min(a.x, b.x) > 518 ||
        Math.max(a.y, b.y) < -38 ||
        Math.min(a.y, b.y) > 678
      )
        continue
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const length = Math.hypot(b.y - a.y, b.x - a.x) + 1.8
      if (warning) {
        d('line' + color, x, y, length, 2.6, angle, alpha)
        d('dot', x, y, length, 0.8, angle, alpha * 0.85)
      } else {
        d('halo' + color, x, y, length * 2.4, width * 2.85, angle, alpha * 0.43, true)
        d('beam' + color, x, y, length, width, angle, alpha)
      }
    }
  }
  private cannon() {
    const { w, d } = this
    const p = w.player,
      b = p.beam
    if (!b) return
    const age = b.max - b.time
    const fade = Math.min(1, b.time / 13)
    const x = p.x,
      y = b.special ? p.y : p.y - 13,
      spin = age * 0.064
    if (b.special) {
      const radius = p.blastRadius
      const pulse = Math.max(0, 1 - age / 68)
      d('gold', x, y, Math.min(850, radius * 2.3), Math.min(850, radius * 2.3), 0, 0.65 * pulse, true)
      d('clock', x, y, radius * 2, radius * 2, spin, 0.92 * pulse, true)
      d('red', x, y, radius * 1.56, radius * 1.56, -spin, pulse, true)
      d('sigil', x, y, 236, 236, -spin, fade * 0.83, true)
      for (let i = 0; i < 16; i++) {
        const angle = (TAU * i) / 16 + spin * 0.24
        const r = radius * (i % 2 ? 0.74 : 0.96)
        const px = x + Math.cos(angle) * r,
          py = y + Math.sin(angle) * r
        this.art(i % 2 ? 'petal' : 'flare', px, py, 34 + 18 * pulse, angle + spin, pulse)
        d('star', px, py, 36, 36, angle, pulse, true)
      }
      this.art('flare', x, y, 110 + 20 * Math.sin(spin * 3), spin, fade)
      return
    }
    for (const [index, path] of p.beamPaths.entries()) {
      this.ribbon(path, 4 + index, b.width * 0.75, fade)
      for (let i = 0; i < 5; i++) {
        const point = path[(age * 2 + i * 10 + index * 4) % path.length]
        this.art(
          'wing',
          point.x,
          point.y,
          26 + 6 * Math.sin(spin * 4 + i),
          spin + index * Math.PI,
          fade * 0.84,
        )
        d('star', point.x, point.y, 17, 17, -spin, fade, true)
      }
    }
    d('blue', x, y, b.width * 2, b.width * 2, 0, fade * 0.7, true)
    d('sigil', x, y, b.width + 61, b.width + 61, spin, 0.83 * fade, true)
    d('magic', x, y, b.width + 86, b.width + 86, -spin, 0.9 * fade, true)
    this.art('prism', x, y, 48, spin, fade)
  }
  private danger() {
    const { w, d } = this,
      t = w.time
    for (const cue of w.barrage.cues) {
      if (cue.launch) {
        // Tiny falling sparks preview the line of fire, including its missing teeth.
        const u = cue.age / windup
        const angle = cue.launch.angle
        const size = 5 + 8 * u
        d('star', cue.x, cue.y, size, size, t * 0.05, 0.4 + 0.5 * u, true)
        d(
          'orb' + cue.color,
          cue.x + 17 * u * Math.cos(angle),
          cue.y + 17 * u * Math.sin(angle),
          7,
          7,
          0,
          0.6,
          true,
        )
        continue
      }
      const size = 28 + cue.age * 2.4
      d('clock', cue.x, cue.y, size, size, -cue.age * 0.13, 1 - cue.age / 31, true)
      d('orb' + cue.color, cue.x, cue.y, 22, 22, 0, 1 - cue.age / 31, true)
    }
    const f = w.barrage.formation
    if (f) {
      const state = formationState(f)
      const warning = state === 'warning'
      const fade = state === 'fading' ? Math.max(0, 1 - (f.age - f.warning - f.active) / 20) : 1
      const color = [3, 4, 1, 0, 1, 4, 0, 2][w.start.stage]
      // Only the starting line lights up. A short travelling glint shows
      // the direction without drawing a second, fictitious laser.
      const finale = f.id === 'lastLight' && f.level !== 'easy'
      const shells = finale && finalePart(f.cycle) === 1
      const spokeCount = !finale
        ? f.paths.length
        : shells
          ? 0
          : finaleArms(f) * (finalePart(f.cycle) === 2 ? 2 : 1)
      if (shells && state !== 'fading') {
        // Show the mouths of successive shells as they expand, even if the
        // source is hidden by the boss. This is a non-damaging guide.
        for (const [i, path] of f.paths.entries()) {
          const radius = Math.hypot(path[0].x - 240, path[0].y - 126)
          if (radius > 310) continue
          const a = shellBearing(f, i)
          for (const sign of [-1, 1]) {
            const angle = a + sign * shellGap(f) * 0.5
            for (let r = Math.max(130, radius + 20); r < 350; r += 26)
              d('star', 240 + Math.cos(angle) * r, 126 + Math.sin(angle) * r, 8, 8, t * 0.03, 0.8, true)
          }
        }
      }
      const lead = warning && !f.projectile && !shells ? formationPaths(f, f.warning + 27) : []
      for (const shot of f.shots) {
        const { x, y, r, sprite, angle } = shot
        if (x < -24 || x > 504 || y < -24 || y > 664) continue
        const size = 2 * r + 5
        const light = warning ? 0.24 + (0.22 * f.age) / f.warning : fade
        const ink = sprite === 'bubble' ? 4 : shot.color
        d('orb' + ink, x, y, size * 1.3, size * 1.3, 0, light)
        if (sprite === 'gear') this.art('seal', x, y, size * 1.6, angle + t * 0.04, light)
        else if (sprite === 'wing' || sprite === 'petal' || sprite === 'prism' || sprite === 'flare')
          this.art(sprite, x, y, size * 1.65, angle + (sprite === 'wing' ? Math.PI / 2 : t * 0.035), light)
        else if (sprite === 'star') d('star', x, y, size * 1.28, size * 1.28, angle + t * 0.03, light, true)
        else if (sprite === 'bubble') d('blue', x, y, size * 2.1, size * 2.1, 0, light * 0.63, true)
      }
      if (f.projectile && warning) {
        for (const path of f.paths) {
          this.ribbon(path, color, 1, f.id === 'eventHorizon' ? 0.72 : 0.25, true)
          if (f.id !== 'eventHorizon') continue
          // Animated chevrons give direction without drawing a second false rail.
          for (let k = 20; k < path.length; k += 17) {
            const pt = path[k]
            const a = Math.atan2(pt.y - 260, pt.x - 240) + (f.side * Math.PI) / 2
            const advance = 10 + (f.age % 32) * 0.65
            const tip = { x: pt.x + advance * Math.cos(a), y: pt.y + advance * Math.sin(a) }
            const tail = (sign: number) => ({
              x: tip.x - 9 * Math.cos(a + sign * 0.6),
              y: tip.y - 9 * Math.sin(a + sign * 0.6),
            })
            this.ribbon([tail(-1), tip, tail(1)], 4, 2, 1, true)
          }
        }
      }
      for (const [index, path] of (f.projectile ? [] : f.paths).entries()) {
        const tone = index % 2 ? f.color : color
        this.ribbon(
          path,
          tone,
          warning ? 2 : 19 * fade,
          warning ? 0.68 + 0.26 * Math.sin(t * 0.23) : fade,
          warning,
        )
        if (index >= spokeCount && !shells) continue
        if (shells) {
          for (const end of [path[0], path[path.length - 1]])
            d('star', end.x, end.y, 18, 18, t * 0.05, fade, true)
          continue
        }
        if (lead[index]) {
          for (let k = 3; k < path.length; k += 12) {
            const p = path[k],
              q = lead[index][Math.round((k * (lead[index].length - 1)) / (path.length - 1))]
            const u = (f.age % 36) / 36
            d('star', p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u, 10, 10, t * 0.07, 1 - u * 0.7, true)
          }
        }
        if (finale && index > 0 && (spokeCount < 24 || index % 2 === 0)) continue
        const head = path[0]
        const size = warning ? 16 + (f.age / f.warning) * 14 : 32
        this.art('seal', head.x, head.y, size, f.side * t * 0.048, fade)
        for (let i = 1; i < path.length; i += Math.max(1, Math.round(path.length / 4))) {
          const p = path[i]
          if (p.x < 0 || p.x > 480 || p.y < 0 || p.y > 640) continue
          const pulse = 0.7 + 0.3 * Math.sin(t * 0.09 + i)
          d('star', p.x, p.y, warning ? 8 : 17, warning ? 8 : 17, t * 0.051, pulse * fade, true)
        }
      }
    }
    for (const l of w.barrage.lasers) {
      const state = laserState(l)
      const path = trace(l)
      const warning = state === 'warning'
      const fade = state === 'fading' ? Math.max(0, (l.active + l.warning + 20 - l.age) / 20) : 1
      const symbol =
        l.id === 'silk'
          ? 'petal'
          : l.id === 'corona' || l.id === 'crescent'
            ? 'moon'
            : l.id === 'zenith' || l.id === 'constellation' || l.id === 'stopHand' || l.id === 'rewind'
              ? 'flare'
              : 'prism'
      if (warning) {
        const lead = trace(l, l.warning + Math.min(l.active, 23))
        for (let i = 5; i < path.length; i += 10) {
          const u = (l.age % 32) / 32
          d(
            'star',
            path[i].x + (lead[i].x - path[i].x) * u,
            path[i].y + (lead[i].y - path[i].y) * u,
            9,
            9,
            t * 0.07,
            0.9,
            true,
          )
        }
        this.ribbon(path, l.color, 2, 0.77 + 0.2 * Math.sin(t * 0.28), true)
      } else {
        this.ribbon(path, l.color, 25 * fade, fade)
      }
      const head = path[0]
      const size = warning ? 22 + (15 * l.age) / l.warning : 37
      d('pink', head.x, head.y, size * 2.1, size * 2.1, 0, 0.65 * fade, true)
      this.art(symbol, head.x, head.y, size, t * 0.045, fade)
      for (let i = 6; i < path.length; i += 12) {
        const a = path[i]
        if (a.x < 0 || a.x > 480 || a.y > 640) continue
        if (warning) d('star', a.x, a.y, 10, 10, t * 0.067, 0.76, true)
        else {
          this.art(symbol, a.x, a.y, 20, t * 0.076 + i, fade * 0.82)
          d('star', a.x, a.y, 13, 13, t * 0.045, fade, true)
        }
      }
    }
    if (w.trial) {
      const preview = w.trial.until > trialRelease
      for (const { x, y, color } of w.trial.shots) {
        if (preview) d('star', x, y, 10, 10, t * 0.06, 0.6, true)
        else d('orb' + color, x, y, 16, 16, 0, 1)
      }
    }
    for (const b of w.barrage.pool.live) {
      const s = (b.r + 2) * 2.64
      const remaining =
        b.mode === 'split'
          ? 81 - b.age
          : b.mode === 'stop'
            ? 113 - b.age
            : b.mode === 'orbit'
              ? 74 - b.age
              : 0
      if (remaining > 0 && remaining <= 24) {
        const offsets = b.mode === 'split' ? [-0.52, 0.52] : [0]
        for (const off of offsets) {
          const a = (b.mode === 'orbit' ? b.releasedAngle : b.angle) + off
          d('star', b.x + 13 * Math.cos(a), b.y + 13 * Math.sin(a), 8, 8, a, 1 - remaining / 30, true)
        }
      }
      const fade = Math.min(1, (b.life - b.age) / 30)
      if (b.form === 'needle') d('orb' + b.color, b.x, b.y, 27, 12, b.angle, fade)
      else d((b.form === 'heart' ? 'heart' : 'orb') + b.color, b.x, b.y, s, s, 0, fade)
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
      if (r === 2 && !e.withdrawing) d('magic', x, y, e.r * 3.3, e.r * 3.3, 0, 0.45, true)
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
    if (w.trial) {
      drawTrial(this.a.trial as HTMLCanvasElement, this.a.omen, w.trial, w.time, options.dim)
      d('trial', 240, 320, 480, 640)
    }
    if (w.state !== 'road' && w.state !== 'lost') this.witch()
    for (const s of w.shots.live) {
      if (s.guide && s.damage < 100) {
        const alpha = Math.hypot(s.x - p.x, s.y - p.y) < 95 ? 0.38 : 0.7
        d('guide', s.x, s.y, 10, 31, Math.atan2(s.dx, -s.dy), alpha)
        continue
      }
      if (s.damage >= 100) {
        const a = Math.atan2(s.dx, -s.dy)
        d('shot', s.x - s.dx * 2, s.y - s.dy * 2, 14, 66, a, 0.4)
        this.art('flare', s.x, s.y, 44, a, 0.86)
      }
      d(
        s.damage >= 100 ? 'orb1' : 'shot',
        s.x,
        s.y,
        s.damage >= 100 ? 36 : s.damage > 10 ? 12 : 8,
        s.damage >= 100 ? 44 : 33,
        Math.atan2(s.dx, -s.dy),
        s.guide ? 1 : 0.68,
        !s.guide,
      )
    }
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
