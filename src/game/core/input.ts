export function controls() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    focus: false,
    shoot: false,
    charge: false,
    special: false,
  }
}
export type Controls = ReturnType<typeof controls>
const codes: Record<string, keyof Controls> = {
  ArrowUp: 'up',
  Space: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Numpad8: 'up',
  Numpad2: 'down',
  Numpad4: 'left',
  Numpad6: 'right',
  KeyW: 'up',
  KeyA: 'left',
  KeyS: 'down',
  KeyD: 'right',
  KeyZ: 'shoot',
  ShiftLeft: 'focus',
  ShiftRight: 'focus',
  ControlLeft: 'charge',
  ControlRight: 'charge',
  KeyX: 'special',
}
const arrows: Record<number, string> = { 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown' }
export function keyCode(event: KeyboardEvent) {
  if (event.code?.startsWith('Numpad') && codes[event.code]) return event.code
  if (event.key?.startsWith('Arrow') && codes[event.key]) return event.key
  if (event.code?.startsWith('Arrow') && codes[event.code]) return event.code
  if (['Up', 'Down', 'Left', 'Right'].includes(event.key)) return 'Arrow' + event.key
  const arrow = arrows[event.keyCode] ?? arrows[event.which] ?? arrows[event.charCode]
  if (arrow) return arrow
  if (event.key === '↑' || event.key === 'UIKeyInputUpArrow') return 'ArrowUp'
  if (event.key === ' ' || event.key === 'Spacebar') return 'Space'
  if (event.code && event.code !== 'Unidentified') return event.code
  return event.key
}
const opposite: Partial<Record<keyof Controls, keyof Controls>> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
}
export class Keys {
  private held = new Set<string>()
  private pending = new Set<keyof Controls>()
  private newest = new Set<keyof Controls>()
  autoFire = false
  input = controls()
  handle(ev: KeyboardEvent) {
    const code = keyCode(ev)
    if (code === 'KeyV') {
      ev.preventDefault()
      if (ev.type === 'keydown' && !ev.repeat) {
        this.autoFire = !this.autoFire
        this.update('shoot')
      }
      return
    }
    const key = codes[code]
    if (!key) return
    ev.preventDefault()
    if (ev.type === 'keydown') {
      // A fresh physical press can follow a lost keyup (e.g. focus or IME
      // changes). Only actual repeats should retain the old direction order.
      if (!this.held.has(code) || (ev.repeat === false && opposite[key])) {
        if (opposite[key] || key === 'special' || key === 'charge') this.pending.add(key)
        if (opposite[key]) {
          this.newest.delete(key)
          this.newest.add(key)
        }
      }
      this.held.add(code)
    } else this.held.delete(code)
    this.update(key)
  }
  private isHeld(key: keyof Controls) {
    for (const code of this.held) if (codes[code] === key) return true
    return false
  }
  private update(key: keyof Controls) {
    const other = opposite[key]
    this.input[key] = this.pending.has(key) || this.isHeld(key) || (key === 'shoot' && this.autoFire)
    if (!other) return
    this.input[other] = this.pending.has(other) || this.isHeld(other)
    if (this.input[key] && this.input[other]) {
      // A late keyup or an overlapping reversal must not cancel movement.
      const order = [...this.newest]
      const loser = order.indexOf(key) > order.indexOf(other) ? other : key
      this.input[loser] = false
    }
  }
  // Keep short taps until a simulation tick has actually read them.
  consumed() {
    const taps = [...this.pending]
    this.pending.clear()
    for (const key of taps) this.update(key)
  }
  clear() {
    this.pending.clear()
    this.newest.clear()
    this.held.clear()
    this.input = controls()
    this.input.shoot = this.autoFire
  }
}
