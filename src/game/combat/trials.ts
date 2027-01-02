import { TAU, type Point } from '../core/pool'
import { pathDistance } from './light'
import type { Level, PatternId } from '../../data/patterns'

const motifs = [
  'teardrop',
  'twoWay',
  'stopHand',
  'redThread',
  'brokenHalo',
  'backwash',
  'crescent',
  'rift',
] as const

export type TrialId = (typeof motifs)[number]
export type Refuge = { paths: Point[][]; target: Point }
export type Trial = {
  id: TrialId
  level: Level
  shots: TrialShot[]
  index: number
  total: number
  until: number
  warning: number
  hold: number
  side: number
  current: Refuge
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
      const x = 240 + sign * (92 - 38 * u)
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
      const ring = 127 - 26 * u
      return {
        paths: [circle(240, 456, ring + r * 0.72), circle(240, 456, ring - r * 0.72)],
        target: { x: 240 + ring * sign, y: 456 },
      }
    }
    case 'backwash': {
      const wave = (x: number) => 451 + sign * 74 + 30 * Math.sin(x * 0.016 + side * (i + u * 1.3))
      const crest = Array.from({ length: 51 }, (_, k) => ({ x: k * 10 - 10, y: wave(k * 10 - 10) }))
      return polygon(
        [
          ...crest.map(p => ({ ...p, y: p.y - r * 0.88 })),
          ...crest.reverse().map(p => ({ ...p, y: p.y + r * 0.88 })),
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
      const x = 240 + side * [104, 89, -89, 0][i] + (i ? sign * 33 * u : 0)
      const y = [512, 418, 416, 546][i]
      const at = (a: number, b: number) => ({ x: x + r * (a + b) * 0.72, y: y + r * (a - b) * 0.92 })
      return polygon([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], x, y)
    }
  }
}

export type TrialShot = Point & { r: number; color: number }
export const trialRelease = 46
const radii = { easy: 68, normal: 56, hard: 47 }
export function trialRefuge(trial: Trial, ahead: number) {
  const u = Math.min(1, Math.max(0, (ahead - trial.until) / (trial.hold - 1)))
  if (u === 0 || (trial.id === 'rift' && trial.index === 0)) return trial.current
  return refuge(trial.id, trial.index, trial.side, radii[trial.level], u)
}

export function trialRow(trial: Trial, row: number) {
  const {
    id,
    side,
    index,
    level,
    current: { target },
  } = trial
  const sign = id === 'rift' && index === 0 ? 1 : side * (index % 2 ? -1 : 1)
  const angle =
    id === 'twoWay'
      ? Math.PI / 2
      : id === 'stopHand'
        ? Math.atan2(target.y - 315, target.x - 240) - Math.PI / 2
        : id === 'redThread'
          ? sign * 0.62
          : id === 'rift'
            ? 0.47
            : 0
  const shift = sign * (level === 'easy' ? 10 : level === 'normal' ? 27 : row ? -18 : 22)
  return { angle, shift, sign }
}

// The bright row travels from its faint preview and never tracks the player.
// Its gap translates with the contour, including while a knot slides shut.
export function trialShots(trial: Trial, ahead = 0): TrialShot[] {
  const { id, level, index, hold } = trial
  const until = trial.until - ahead
  if (until > trialRelease + 28 || until <= -hold) return []
  const hard = level === 'hard',
    easy = level === 'easy'
  const u = Math.max(0, -until / (hold - 1))
  const double = id === 'rift' && index === 0
  const target = ahead ? trialRefuge(trial, ahead).target : trial.current.target
  const shots: TrialShot[] = []
  const elapsed = -Math.min(until, trialRelease)
  const spacing = easy ? 18 : hard ? 13 : 15
  const gap = easy ? 37 : hard ? 25 : 30
  for (let row = 0; row < (hard ? 2 : 1); row++) {
    const travel = (elapsed - (hard ? (row ? 21 : -8) : 9)) * 3.6
    const { angle, shift, sign } = trialRow(trial, row)
    const color = row ? 1 : 0
    // Four openings cross the annulus, leaving both sides playable.
    if (id === 'brokenHalo' && index % 2 === 0) {
      const ring = 127 - 26 * u
      const r = ring + travel * 0.54
      const count = Math.ceil((TAU * 127) / spacing)
      for (let i = 0; i < count; i++) {
        const angle = (i * TAU) / count
        if (Math.abs(Math.sin(2 * (angle - shift / 127))) < Math.sin((2 * gap) / 127)) continue
        shots.push({ x: 240 + r * Math.cos(angle), y: 456 + r * Math.sin(angle), r: 4, color })
      }
      continue
    }
    const extent = id === 'backwash' ? 270 : double ? 65 : 112
    for (const wing of [-1, 1]) {
      for (let k = 0; k * spacing < extent; k++) {
        const lateral = shift + wing * (gap + k * spacing)
        let depth = travel
        if (id === 'teardrop') depth -= 0.003 * lateral ** 2
        if (id === 'backwash') depth += 9 * Math.sin(lateral * 0.028 + index)
        if (id === 'crescent') depth += sign * 0.22 * Math.abs(lateral)
        if (id === 'stopHand') depth -= 0.002 * lateral ** 2
        const x = lateral * Math.cos(angle) - depth * Math.sin(angle)
        const y = lateral * Math.sin(angle) + depth * Math.cos(angle)
        if (double) {
          for (const door of [-1, 1])
            shots.push({ x: 240 + door * (104 + x), y: target.y + y, r: 4, color })
        } else shots.push({ x: target.x + x, y: target.y + y, r: 4, color })
      }
    }
  }
  return shots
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
  if (!motifs.includes(motif as TrialId)) return
  const id = motif as TrialId
  const first = { easy: 187, normal: 178, hard: 168 }[level]
  const step = { easy: 127, normal: 114, hard: 103 }[level]
  const radius = radii[level]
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
  const trial: Trial = {
    id,
    level,
    shots: [],
    index,
    total,
    until,
    hold,
    side,
    warning: index === 0 ? first : step - hold,
    current,
  }
  trial.shots = trialShots(trial)
  return trial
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
