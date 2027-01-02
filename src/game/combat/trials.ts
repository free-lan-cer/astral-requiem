import { TAU, type Point } from '../core/pool'
import { pathDistance } from './light'
import type { Level, PatternId } from '../../data/patterns'

export const trials = {
  teardrop: '세 방울의 순서',
  twoWay: '거울 너머의 분신',
  stopHand: '멈춰 선 시침',
  redThread: '실이 묶이는 자리',
  brokenHalo: '광륜의 안과 밖',
  backwash: '진주의 물길',
  crescent: '서로 가리는 달',
  rift: '균열의 교차점',
} as const

export type TrialId = keyof typeof trials
export type Refuge = { paths: Point[][]; target: Point }
export type Trial = {
  id: TrialId
  index: number
  total: number
  until: number
  warning: number
  hold: number
  side: number
  current: Refuge
  next?: Refuge
}

const circle = (x: number, y: number, r: number, steps = 64) =>
  Array.from({ length: steps + 1 }, (_, i) => ({
    x: x + r * Math.cos((TAU * i) / steps),
    y: y + r * Math.sin((TAU * i) / steps),
  }))
function polygon(points: Point[], x: number, y: number): Refuge {
  return { paths: [[...points, points[0]]], target: { x, y } }
}

// The same closed contours drive the preview, the illuminated field and collision.
// Target is an interior point for practice-route verification, never a movement input.
function refuge(id: TrialId, i: number, side: number, r: number, u: number): Refuge {
  const sign = i % 2 ? -side : side
  switch (id) {
    case 'teardrop': {
      const x = 240 + [0, 111, -80, 32][i] * side
      const y = [523, 413, 454, 546][i]
      return polygon(
        circle(0, 0, r).map(p => ({
          x: x + p.x * (1 + (p.y / r) * 0.34),
          y: y + p.y * 1.23,
        })),
        x,
        y,
      )
    }
    case 'twoWay': {
      // Reflection across the vertical axis, then across the horizontal axis.
      const x = 240 + (i === 0 || i === 3 ? side : -side) * 94
      const y = i < 2 ? 534 : 393
      return polygon(
        [
          { x: x - r, y: y - 1.3 * r },
          { x: x + r, y: y - 1.3 * r },
          { x: x + r, y: y + 1.3 * r },
          { x: x - r, y: y + 1.3 * r },
        ],
        x,
        y,
      )
    }
    case 'stopHand': {
      const a = Math.PI / 2 + side * [-0.78, 0, 0.78, -0.24][i]
      const at = (t: number, d: number) => ({ x: 240 + d * Math.cos(t), y: 315 + d * Math.sin(t) })
      const half = r / 206
      const outer = Array.from({ length: 21 }, (_, k) => at(a + half * (k / 10 - 1), 236))
      const inner = Array.from({ length: 21 }, (_, k) => at(a - half * (k / 10 - 1), 130))
      const center = at(a, 183)
      return polygon([...outer, ...inner], center.x, center.y)
    }
    case 'redThread': {
      // Follow the sliding knot while the two diagonals are taut.
      const x = 240 + sign * (96 - 48 * u)
      const y = 458 + (i % 2 ? 55 : -37)
      return polygon(
        [
          { x, y: y - r * 1.5 },
          { x: x + r, y },
          { x, y: y + r * 1.5 },
          { x: x - r, y },
        ],
        x,
        y,
      )
    }
    case 'brokenHalo': {
      if (i % 2) return { paths: [circle(240, 456, r)], target: { x: 240, y: 456 } }
      const ring = 133 - 32 * u
      return {
        paths: [circle(240, 456, ring + r * 0.72), circle(240, 456, ring - r * 0.72)],
        target: { x: 240 + ring * sign, y: 456 },
      }
    }
    case 'backwash': {
      const wave = (x: number) => 451 + sign * 85 + 39 * Math.sin(x * 0.016 + side * (i + u * 1.3))
      const crest = Array.from({ length: 51 }, (_, k) => ({ x: k * 10 - 10, y: wave(k * 10 - 10) }))
      return polygon(
        [
          ...crest.map(p => ({ ...p, y: p.y - r * 0.78 })),
          ...crest.reverse().map(p => ({ ...p, y: p.y + r * 0.78 })),
        ],
        240,
        wave(240),
      )
    }
    case 'crescent': {
      const y = 461 + 27 * Math.sin((i * Math.PI) / 2)
      const outer = Array.from({ length: 49 }, (_, k) => {
        const a = (k / 48 - 0.5) * Math.PI
        return { x: 240 + sign * 135 * Math.cos(a), y: y + 135 * Math.sin(a) }
      })
      const inner = outer
        .slice()
        .reverse()
        .map(p => ({ ...p, x: 240 + (p.x - 240) * (1 - (r * 1.72) / 135) }))
      return polygon([...outer, ...inner], 240 + sign * (135 - r * 0.86), y)
    }
    case 'rift': {
      // The two oblique bands intersect in a moving parallelogram.
      const x = 240 + side * [104, 94, -93, 0][i] + (i ? sign * 42 * u : 0)
      const y = [512, 418, 416, 546][i]
      const at = (a: number, b: number) => ({ x: x + r * (a + b) * 0.72, y: y + r * (a - b) * 0.92 })
      return polygon([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], x, y)
    }
  }
}

// One timed puzzle between volleys. A warning never changes its shape before
// activation. Moving shapes begin at the exact outline that was telegraphed.
export function trialAt(
  motif: PatternId,
  level: Level,
  tick: number,
  playerX = 240,
  previous?: Trial,
): Trial | undefined {
  if (!Object.hasOwn(trials, motif)) return
  const id = motif as TrialId
  const first = { easy: 148, normal: 125, hard: 109 }[level]
  const step = { easy: 120, normal: 99, hard: 84 }[level]
  const radius = { easy: 65, normal: 51, hard: 41 }[level]
  const hold = 25
  const total = level === 'hard' ? 4 : 3
  // Leave the last seconds free for a complete volley, never half a puzzle.
  const time = tick >= 1140 ? tick - 1140 : tick - 210
  if (time < 0 || time >= first + step * (total - 1) + hold) return
  const index = Math.max(0, Math.floor((time - first - hold) / step) + 1)
  const until = first + index * step - time
  let side = tick >= 1140 ? -1 : 1
  if (id === 'rift') {
    // Both doors are safe. Lock the route only when the first pulse lands.
    side = index === 0 && until >= 0 ? (playerX < 240 ? -1 : 1) : (previous?.side ?? side)
  }
  const current = refuge(id, index, side, radius, Math.max(0, -until) / (hold - 1))
  if (id === 'rift' && index === 0) {
    current.paths.push(...refuge(id, index, -side, radius, 0).paths)
    current.paths.sort((a, b) => a[0].x - b[0].x)
  }
  return {
    id,
    index,
    total,
    until,
    hold,
    side,
    warning: index === 0 ? first : step - hold,
    current,
    next: index + 1 < total ? refuge(id, index + 1, side, radius, 0) : undefined,
  }
}

// Even-odd fill handles the dark interior of the annulus. Use the nearest
// edge for hitbox clearance, including the inner edges and curved tips.
export function trialClearance(safe: Refuge, p: Point) {
  let inside = false,
    distance = Infinity
  for (const path of safe.paths) {
    distance = Math.min(distance, pathDistance(p, path))
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)) inside = !inside
    }
  }
  return inside ? distance : -distance
}
