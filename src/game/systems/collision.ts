import { dist2, type Point } from '../core/pool'
export const HIT = 2.5
export function collide(a: Point, b: Point, r: number) {
  return dist2(a, b) <= (HIT + r) ** 2
}
