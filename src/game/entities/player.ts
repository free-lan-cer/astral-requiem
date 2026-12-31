import { clamp } from '../core/pool'
import type { Controls } from '../core/input'
export type Beam = { time: number; max: number; width: number; damage: number; special: boolean }
export class Player {
  x = 240
  y = 539
  vx = 0
  focus = false
  mana = 35
  charge = 0
  cool = 0
  invulnerable = 90
  beam: Beam | null = null
  constructor(
    public lives: number,
    public bombs = 3,
  ) {}
  move(keys: Controls) {
    if (this.invulnerable > 0) this.invulnerable--
    this.focus = keys.focus
    const x = +keys.right - +keys.left,
      y = +keys.down - +keys.up
    const speed = ((keys.focus ? 2 : 4.45) * (keys.charge ? 0.68 : 1)) / (Math.hypot(x, y) || 1)
    this.vx += 0.2 * (x - this.vx)
    this.x = clamp(this.x + x * speed, 11, 469)
    this.y = clamp(this.y + y * speed, 18, 622)
    if (this.cool > 0) this.cool--
    if (this.beam && --this.beam.time <= 0) this.beam = null
  }
  gain(amount: number) {
    this.mana = Math.min(100, this.mana + amount)
  }
  hit() {
    if (this.invulnerable > 0 || !this.lives) return false
    this.invulnerable = 120
    this.lives--
    this.charge = 0
    return true
  }
  fire(special = false) {
    if (special) {
      if (this.bombs <= 0 || this.beam?.special) return false
      this.bombs--
      this.beam = { time: 123, max: 123, width: 218, damage: 12, special: true }
      this.invulnerable = 165
    } else {
      if (this.mana < 25 || this.beam || !this.charge) return false
      const cost = Math.min(this.mana, 25 + (this.charge / 90) * 75)
      this.mana -= cost
      const t = Math.round(31 + cost * 0.74)
      this.beam = { time: t, max: t, width: 26 + cost * 0.72, damage: 5.4 + cost * 0.115, special: false }
    }
    this.charge = 0
    this.y = Math.min(622, this.y + 6)
    return true
  }
}
