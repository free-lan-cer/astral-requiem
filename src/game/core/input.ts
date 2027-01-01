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
  if (event.key?.startsWith('Arrow')) return event.key
  if (event.code && event.code !== 'Unidentified') return event.code
  return arrows[event.keyCode] ?? event.key
}
export class Keys {
  private held = new Set<string>()
  private pending = new Set<keyof Controls>()
  input = controls()
  handle(ev: KeyboardEvent) {
    const code = keyCode(ev)
    const key = codes[code]
    if (!key) return
    ev.preventDefault()
    if (ev.type === 'keydown') {
      if (!this.held.has(code) && ['up', 'down', 'left', 'right', 'special', 'charge'].includes(key))
        this.pending.add(key)
      this.held.add(code)
    } else this.held.delete(code)
    this.input[key] = this.pending.has(key) || this.isHeld(key)
  }
  private isHeld(key: keyof Controls) {
    for (const code of this.held) if (codes[code] === key) return true
    return false
  }
  // Keep short taps until a simulation tick has actually read them.
  consumed() {
    for (const key of this.pending) this.input[key] = this.isHeld(key)
    this.pending.clear()
  }
  clear() {
    this.pending.clear()
    this.held.clear()
    this.input = controls()
  }
}
