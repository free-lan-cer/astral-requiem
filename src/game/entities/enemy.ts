import type { Spawn } from '../stages/waves'
export class Enemy {
  age = 0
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
    this.x = spawn.x
    this.y = spawn.y
    this.r = [14, 27, 38, 16][spawn.rank]
    this.hp = this.max = [24 + index * 3, 355 + index * 25, 2380 + index * 180, 93][spawn.rank] * hpScale
  }
  move() {
    const { x, y, path, dir } = this.spawn,
      a = ++this.age
    switch (path) {
      case 'swoop':
        this.x = x + dir * (1 - Math.cos(a * 0.017)) * 165
        this.y = y + a * 1.88
        break
      case 'sweep':
        this.x = x + dir * a * 2.37
        this.y = y + a * 0.73 + Math.sin(a * 0.023) * 36
        break
      case 'dive':
        this.x = x + 26 * dir * Math.sin(a * 0.022)
        this.y = y + 1.83 * a
        break
      case 'hold':
        this.x = x + dir * 58 * Math.sin(a * 0.019)
        this.y = y + Math.min(172, a * 2.4) + Math.max(0, a - 452) * 2.8
        break
      case 'guard':
        this.x = x + Math.sin(a * 0.014) * 141
        this.y = y + Math.min(178, a * 2.6) + Math.sin(a * 0.024) * 38 - Math.max(0, a - 1530) * 3
        break
      case 'weave':
        this.x = x + dir * Math.sin(a * 0.039) * 93
        this.y = y + 1.52 * a
        break
      case 'mirror':
        this.x = 240 + (x - 240) * Math.cos(a * 0.029)
        this.y = y + a * 1.74
        break
      case 'dial': {
        const angle = a * 0.032 + (Math.PI / 2) * (dir - 1)
        this.x = 240 + Math.abs(x - 240) * Math.cos(angle)
        this.y = y + Math.min(a * 3, 205) + Math.sin(angle) * 93 + Math.max(a - 242, 0) * 2.7
        break
      }
      case 'puppet':
        this.x = x + dir * 53 * Math.sin(a * 0.026)
        this.y = y + Math.min(a * 4, 158) + Math.abs(Math.sin(a * 0.03)) * 136 + Math.max(a - 234, 0) * 3
        break
      case 'meteor':
        this.x = x + ((240 - x) * a) / 166
        this.y = y + 1.67 * a + 0.009 * a * a
        break
      case 'spiral': {
        const radius = Math.min(175, Math.abs(x - 240) * 0.46 + a * 0.31)
        this.x = 240 + dir * radius * Math.cos(a * 0.044)
        this.y = y + a * 1.8 + dir * Math.min(a, 68) * Math.sin(a * 0.044)
        break
      }
      case 'familiar':
        this.x = x + Math.sin(a * 0.047) * 29
        this.y = y + Math.sin(a * 0.03) * 26
        break
    }
    return this.x < -58 || this.x > 538 || this.y > 701 || this.y < -75 || (path === 'familiar' && a > 282)
  }
}
