import type { Spawn } from '../stages/waves'
export class Enemy {
  age = 0
  fireClock = 0
  withdrawing = false
  x: number
  y: number
  hp: number
  max: number
  r: number
  constructor(
    public spawn: Spawn,
    index: number,
    hpScale: number,
  ) {
    this.x = spawn.path === 'familiar' ? spawn.x : 240 - 315 * spawn.dir
    this.y = spawn.y
    this.r = [14, 27, 38, 16, 16][spawn.rank]
    this.hp = this.max =
      [35 + index * 5, 540 + index * 48, 2720 + index * 140, 93, 65 + index * 5][spawn.rank] * hpScale
  }
  move() {
    const { x, dir, path } = this.spawn
    const a = ++this.age
    if (this.withdrawing) {
      this.x += (this.x < 240 ? -1 : 1) * 6
      return this.x < -64 || this.x > 544
    }
    // Fixed altitude. All entries, attacks and retreats are horizontal.
    if (path === 'familiar') {
      this.x = x + Math.sin(a * 0.047) * 29 + Math.max(0, a - 195) * dir * 6
      return this.x < -64 || this.x > 544
    }
    if (path === 'sweep' || path === 'swoop') {
      this.x = 240 + dir * (-286 + a * (path === 'sweep' ? 2.86 : 3.38))
      return a > 50 && (this.x < -60 || this.x > 540)
    }
    const duration = path === 'guard' ? 640 : path === 'hold' ? 255 : this.spawn.rank === 4 ? 205 : 174
    const phase = Math.max(0, a - 34)
    const arcs: Record<typeof path, number> = {
      guard: 146,
      hold: 65,
      arc: 54,
      float: 72,
      flare: 105,
      weave: 88,
      mirror: 0,
      dial: 0,
      puppet: 61,
      meteor: 82,
      spiral: 106,
    }
    const drift =
      path === 'mirror'
        ? 240 + (x - 240) * Math.cos(phase * 0.031)
        : path === 'dial'
          ? 240 + dir * Math.max(44, Math.abs(x - 240)) * Math.sin(phase * 0.041)
          : path === 'puppet'
            ? x + dir * arcs[path] * Math.tanh(3 * Math.sin(phase * 0.04))
            : x +
              dir *
                arcs[path] *
                Math.sin(phase * (path === 'guard' ? 0.017 : path === 'weave' ? 0.047 : 0.029))
    const anchor = Math.max(36, Math.min(444, drift))
    const from = 240 - dir * 315
    const u = Math.min(1, a / 34)
    this.x = from + (anchor - from) * (1 - (1 - u) ** 3) + Math.max(0, a - duration) * dir * 8
    return a > duration && (this.x < -65 || this.x > 545)
  }
}
