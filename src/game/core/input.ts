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
export class Keys {
  private held = new Set<string>()
  input = controls()
  handle(ev: KeyboardEvent) {
    const key = codes[ev.code]
    if (!key) return
    ev.preventDefault()
    if (ev.type === 'keydown') this.held.add(ev.code)
    else this.held.delete(ev.code)
    this.input[key] = [...this.held].some(code => codes[code] === key)
  }
  clear() {
    this.held.clear()
    this.input = controls()
  }
}
