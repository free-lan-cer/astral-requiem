import { dist2, type Point } from '../core/pool'
export const HIT = 3,
  GRAZE = 16
export function collide(a: Point, b: Point, r: number) {
  return dist2(a, b) <= (HIT + r) ** 2
}
export function graze(a: Point, b: Point & { grazed: boolean }, r: number) {
  const d = dist2(a, b)
  if (b.grazed || d > (GRAZE + r) ** 2 || d <= (HIT + r) ** 2) return false
  b.grazed = true
  return true
}
export function rayDistance(p: Point, origin: Point, angle: number) {
  const x = p.x - origin.x,
    y = p.y - origin.y
  if (x * Math.cos(angle) + y * Math.sin(angle) < 0) return Math.hypot(x, y)
  return Math.abs(x * Math.sin(angle) - y * Math.cos(angle))
}
