export class Pool<T> {
  readonly live: T[] = []
  private free: T[] = []
  constructor(private make: () => T) {}
  get() {
    const item = this.free.pop() ?? this.make()
    this.live.push(item)
    return item
  }
  remove(i: number) {
    const last = this.live.length - 1
    this.free.push(this.live[i])
    if (i !== last) this.live[i] = this.live[last]
    this.live.pop()
  }
  clear() {
    while (this.live.length) this.free.push(this.live.pop()!)
  }
}

export class Random {
  constructor(private seed: number) {}
  next() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const rad = Math.PI / 180
export const TAU = 2 * Math.PI
export type Point = { x: number; y: number }
export const dist2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
