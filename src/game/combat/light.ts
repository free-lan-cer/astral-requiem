import type { PatternId } from '../../data/patterns'
import type { Point } from '../core/pool'
import { clamp, TAU } from '../core/pool'

export type Ray = Point & {
  id: PatternId
  angle: number
  age: number
  warning: number
  active: number
  color: number
  side: number
}

export const laserState = (ray: Ray) =>
  ray.age < ray.warning ? 'warning' : ray.age < ray.warning + ray.active ? 'active' : 'fading'

// The warning shows the starting path. Sweeping effects also show their end
// position, so the player can move away before the luminous core lights up.
export function trace(ray: Ray, age = ray.age): Point[] {
  const { x, y, id, side, angle } = ray
  const progress = clamp((age - ray.warning) / ray.active, 0, 1)
  const path: Point[] = []
  if (id === 'corona' || id === 'stopHand') {
    const radius = id === 'corona' ? 212 : 208
    const opening = id === 'corona' ? 1.55 : 1.9
    const start = angle + opening / 2 + side * progress * 0.55
    for (let i = 0; i <= 48; i++) {
      const a = start + ((TAU - opening) * i) / 48
      path.push({ x: x + radius * Math.cos(a), y: y + radius * Math.sin(a) })
    }
    return path
  }
  // The curved spires between orbital waves lock to their warning line.
  const turn = id === 'zenith' ? 0.28 : 0
  const direction = angle + side * turn * progress
  const cos = Math.cos(direction)
  const sin = Math.sin(direction)
  for (let i = 0; i <= 56; i++) {
    const length = i * 15
    const u = length / 840
    let lateral = 0
    switch (id) {
      case 'prism':
        lateral = side * 48 * Math.sin(u * Math.PI * 2)
        break
      case 'twinRays':
        lateral = side * 60 * Math.sin(u * Math.PI * 3)
        break
      case 'glass':
        lateral = side * 42 * Math.sin(u * Math.PI)
        break
      case 'silk':
        lateral = side * 32 * Math.sin(u * TAU * 3)
        break
      case 'constellation':
        lateral = side * 42 * (1 - Math.abs((i % 12) - 6) / 6)
        break
      case 'zenith':
        lateral = side * 76 * Math.sin(u * Math.PI)
        break
      case 'floodlight':
        lateral = 44 * (Math.sin(u * TAU * 2 - progress * 1.4) + Math.sin(progress * 1.4))
        break
      case 'spires':
        lateral = side * 74 * Math.sin(u * Math.PI) * Math.cos(u * Math.PI * 3)
        break
      case 'requiem':
        lateral = side * 94 * Math.sin(u * TAU * 1.5) * Math.sin(u * Math.PI)
        break
      case 'crescent':
        lateral = side * 105 * Math.sin(u * Math.PI)
        break
    }
    let px = x + cos * length - sin * lateral
    if (id === 'glass') {
      // Mirror the part of the path beyond either wall.
      const wall = ((px % 960) + 960) % 960
      px = wall > 480 ? 960 - wall : wall
    }
    path.push({ x: px, y: y + sin * length + cos * lateral })
  }
  return path
}

export function pathDistance(point: Point, path: Point[]) {
  let nearest = Infinity
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]
    const dx = path[i].x - a.x
    const dy = path[i].y - a.y
    const length = dx * dx + dy * dy
    if (!length) continue
    const t = clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / length, 0, 1)
    const x = point.x - a.x - t * dx
    const y = point.y - a.y - t * dy
    nearest = Math.min(nearest, x * x + y * y)
  }
  return Math.sqrt(nearest)
}

// The pair of strands crosses along a shared axis. Focus locks its direction at release.
export function cannonPaths(source: Point, width: number, age: number, aim: number) {
  const paths: Point[][] = [[], []]
  for (let i = 0; i <= 48; i++) {
    const distance = i * 15
    const u = distance / 720
    const wave = Math.sin(u * TAU * 1.45 - age * 0.14)
    const amplitude = 12 + width * 0.45
    const span = amplitude * Math.sin(u * Math.PI) * wave
    for (const [index, side] of [-1, 1].entries())
      paths[index].push({ x: source.x + aim * distance + side * span, y: source.y - distance })
  }
  return paths
}
