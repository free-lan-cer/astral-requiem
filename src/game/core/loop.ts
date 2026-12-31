const frame = 1000 / 60
export class Clock {
  last = 0
  buffer = 0
  reset() {
    this.last = 0
    this.buffer = 0
  }
  run(now: number, paused: boolean, step: () => void) {
    if (paused) return this.reset()
    const dt = this.last ? Math.min(now - this.last, frame * 5) : 0
    this.last = now
    this.buffer += dt
    while (this.buffer >= frame) {
      step()
      this.buffer -= frame
    }
  }
}
