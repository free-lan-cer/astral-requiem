import { clamp, TAU, type Point } from '../core/pool'
import type { Level, PatternId } from '../../data/patterns'

// Offsets are in simulation ticks. Each formation replaces part of a
// spell's regular volley, leaving the player room to follow the opening.
const timings = {
  irisOpen: [38, 76, 105],
  lashSpiral: [15, 72, 158],
  twinRays: [35, 84, 122],
  hall: [14, 86, 164],
  escapement: [16, 80, 162],
  rewind: [18, 82, 188],
  crossbar: [26, 76, 156],
  solo: [16, 78, 132],
  constellation: [18, 92, 176],
  twinStars: [12, 77, 166],
  current: [20, 78, 166],
  drowned: [29, 86, 176],
  fireWing: [22, 80, 130],
  goldRing: [20, 90, 160],
  eventHorizon: [12, 100, 210],
  lastLight: [24, 94, 238],
} as const
type FormationId = keyof typeof timings
export type FormationShot = Point & { r: number; color: number; angle: number; sprite: string }
// One spell per witch uses discrete projectiles, the other uses continuous light.
const projectileSpells: Partial<Record<FormationId, string>> = {
  irisOpen: 'pearl',
  twinRays: 'prism',
  escapement: 'gear',
  solo: 'petal',
  constellation: 'flare',
  current: 'bubble',
  fireWing: 'wing',
  eventHorizon: 'star',
}
export type Formation = {
  id: FormationId
  age: number
  warning: number
  active: number
  cycle: number
  side: number
  level: Level
  color: number
  paths: Point[][]
  projectile?: string
  shots: FormationShot[]
}
export const finalePart = (cycle: number) => Math.min(2, Math.floor(cycle / 3))

const polar = (x: number, y: number, r: number, a: number) => ({
  x: x + r * Math.cos(a),
  y: y + r * Math.sin(a),
})
const sample = (n: number, point: (u: number) => Point) =>
  Array.from({ length: n + 1 }, (_, i) => point(i / n))
const arc = (x: number, y: number, r: number, start: number, sweep: number) =>
  sample(Math.ceil((Math.abs(sweep) * r) / 14), u => polar(x, y, r, start + u * sweep))

// A short hold and a gradual acceleration keep the preview and the first
// damaging frames identical, including the reverse pass.
function orbitalProgress(f: Formation, age: number) {
  const t = Math.max(0, age - f.warning - 12)
  return Math.min(1, (t < 32 ? (t * t) / 64 : t - 16) / (f.active - 28))
}

export function formationPaths(f: Formation, age = f.age): Point[][] {
  const u = clamp((age - f.warning) / f.active, 0, 1)
  const side = f.side
  const hard = f.level === 'hard'
  const advanced = f.level !== 'easy'
  const easy = f.level === 'easy'
  const phase = side * (u - 0.5)
  const paths: Point[][] = []
  switch (f.id) {
    case 'irisOpen': {
      // The pupil opens and closes as it descends.
      const height = 54 + 68 * Math.sin(u * Math.PI)
      for (const lid of [-1, 1])
        paths.push(
          sample(36, t => ({
            x: 240 + 254 * Math.cos(t * Math.PI),
            y: 234 + 435 * u + lid * height * Math.sin(t * Math.PI) + phase * 54 * Math.cos(t * Math.PI),
          })),
        )
      break
    }
    case 'lashSpiral': {
      // Curved lashes sweep through the bottom edge as well as the center.
      const arms = hard ? 12 : advanced ? 10 : 7
      for (let i = 0; i < arms; i++)
        paths.push(
          sample(40, t =>
            polar(
              240,
              163,
              54 + 498 * t,
              (TAU * i) / arms + phase * (hard ? 1.06 : advanced ? 0.83 : 0.66) + 1.36 * t + f.cycle * 0.32,
            ),
          ),
        )
      break
    }
    case 'twinRays': {
      // The reflected fans open and close a central lane.
      for (const mirror of [-1, 1]) {
        for (let i = 0; i < (easy ? 3 : 6); i++)
          paths.push(
            sample(40, t => {
              const x =
                240 +
                side * (hard ? 83 : 69) * Math.cos(u * Math.PI) +
                mirror *
                  ((easy ? 76 : 32) + (advanced ? 41 : 56) * i + 14 * Math.sin(TAU * t + phase * 4))
              return { x, y: 105 + 555 * t }
            }),
          )
      }
      break
    }
    case 'hall': {
      // Light bounces off the side walls. A wide central lane travels
      // across the screen with the rest of the mirror corridor.
      const center = 240 + side * (hard ? 109 : advanced ? 92 : 70) * Math.cos(u * Math.PI)
      for (const dir of [-1, 1]) {
        for (let i = 0; i < (easy ? 3 : 7); i++)
          paths.push(
            sample(44, t => {
              const drift = 19 * Math.sin(TAU * t + u * 2.5)
              const width = (easy ? 75 : 35) + i * (easy ? 84 : 46)
              const x = center + dir * width + drift
              return { x, y: 76 + 584 * t }
            }),
          )
      }
      break
    }
    case 'escapement': {
      const teeth = hard ? 14 : advanced ? 12 : 9
      const center = 280 + 216 * Math.sin(u * Math.PI)
      for (let i = 0; i < teeth; i++) {
        const a = (TAU * i) / teeth + phase * (advanced ? 2.48 : 2.0)
        paths.push([
          polar(240, center, 70, a),
          polar(240, center, 161, a),
          polar(240, center, 224, a + 0.13),
        ])
      }
      break
    }
    case 'rewind': {
      // The minute hand runs backwards, then briefly winds forward again.
      const turn = side * (hard ? 0.74 : advanced ? 0.63 : 0.48) * (u < 0.58 ? 0.5 - u / 0.58 : (u - 0.58) / 0.42 - 0.5)
      const spacing = easy ? 0.55 : 0.24
      const hands = advanced ? 5 : 2
      for (let i = -hands; i < hands; i++) {
        const a = Math.PI / 2 + turn + (i + 0.5) * spacing
        paths.push([polar(240, 146, 78, a), polar(240, 146, 566, a)])
      }
      const short = Math.PI / 2 - turn * 2
      paths.push([polar(240, 146, 42, short), polar(240, 146, 248, short)])
      break
    }
    case 'crossbar': {
      // Marionette strings share one translation, so each diamond stays open.
      const span = hard ? 90 : advanced ? 99 : 137
      const dx = phase * (hard ? 154 : advanced ? 130 : 96)
      const dy = (advanced ? 52 : 33) * Math.sin(u * Math.PI)
      for (const slope of [-0.67, 0.67])
        for (let i = -6; i <= 6; i++) {
          const x = 240 + dx + (i + 0.5) * span
          const at = (y: number) => ({ x: x + slope * (y - 493 - dy), y })
          paths.push(sample(24, t => at(40 + t * 635)))
        }
      break
    }
    case 'solo': {
      const petals = hard ? 7 : advanced ? 6 : 5
      for (let i = 0; i < petals; i++) {
        const a = (TAU * i) / petals + phase * 1.78
        paths.push(
          sample(40, t =>
            polar(
              240,
              254 + 190 * Math.sin(u * Math.PI),
              42 + 301 * Math.sin(Math.PI * t),
              a + 0.78 * (t - 0.5),
            ),
          ),
        )
      }
      break
    }
    case 'constellation': {
      // A falling star turns as it crosses the field.
      const vertices = Array.from({ length: 5 }, (_, i) =>
        polar(240 + 40 * phase, 238 + 364 * u, 247, (TAU * i) / 5 + phase * (hard ? 2.17 : 1.82) - Math.PI / 2),
      )
      for (let i = 0; i < 5; i++) paths.push([vertices[i], vertices[(i + 2) % 5]])
      break
    }
    case 'twinStars': {
      // A binary pair carries two safe interiors. Their radii never overlap.
      for (const dir of [-1, 1]) {
        const center = polar(
          240,
          446 + 65 * Math.sin(u * Math.PI),
          117,
          phase * (hard ? 1.85 : 1.48) + (dir < 0 ? Math.PI : 0),
        )
        const radius = (advanced ? 51 : 94) + 10 * Math.cos(u * TAU)
        paths.push(arc(center.x, center.y, radius, 0, TAU))
        paths.push(arc(center.x, center.y, 110, 0, TAU))
      }
      paths.push(arc(240, 446 + 65 * Math.sin(u * Math.PI), 241, 0, TAU))
      break
    }
    case 'current': {
      // A crest passes from top to bottom. The opening drifts with it.
      for (let row = 0; row < (easy ? 2 : 4); row++) {
        const gap = 240 + side * (hard ? 86 : advanced ? 75 : 62) * Math.sin(1.9 * u + row * 1.03)
        for (const dir of [-1, 1]) {
          const start = gap + dir * (easy ? 82 : 45)
          paths.push(
            sample(26, t => {
              const x = start + ((dir < 0 ? -8 : 488) - start) * t
              return { x, y: 497 - row * 126 + 547 * u + 24 * Math.sin(x * 0.022 - u * TAU) }
            }),
          )
        }
      }
      break
    }
    case 'drowned': {
      const arms = hard ? 8 : advanced ? 7 : 5
      for (let i = 0; i < arms; i++)
        paths.push(
          sample(64, t => polar(240, 303, 50 + 391 * t, (TAU * i) / arms + phase * 1.48 + side * 3.4 * t)),
        )
      break
    }
    case 'fireWing': {
      for (const wing of [-1, 1]) {
        for (let i = 0; i < (easy ? 2 : 5); i++)
          paths.push(
            sample(32, t => ({
              x:
                240 +
                side * (hard ? 102 : 88) * Math.cos(u * Math.PI) +
                wing *
                  ((easy ? 85 : 35) + 55 * i * t + 22 * Math.sin(t * Math.PI + phase * 3.2)),
              y: 119 + 565 * t + 23 * Math.sin(t * TAU + i * 0.35 + u * 2),
            })),
          )
      }
      break
    }
    case 'goldRing': {
      const gap = hard ? 0.48 : advanced ? 0.55 : 0.95
      for (let i = 0; i < (advanced ? 5 : 3); i++) {
        const radius = 80 + i * (advanced ? 63 : 89)
        const a = Math.PI / 2 + phase * (i % 2 ? 1.65 : -1.65)
        paths.push(
          arc(240 + 108 * phase, 345 + 146 * Math.sin(Math.PI * u), radius, a + gap / 2, TAU - gap),
        )
      }
      break
    }
    case 'eventHorizon': {
      const arms = hard ? 8 : advanced ? 7 : 6
      const turn = side * (orbitalProgress(f, age) - 0.5) * (hard ? 1.24 : 1.08)
      for (let i = 0; i < arms; i++)
        paths.push(sample(72, t => polar(240, 260, 62 + 408 * t, (TAU * i) / arms + turn + 1.38 * t)))
      break
    }
    case 'lastLight': {
      const part = advanced ? finalePart(f.cycle) : 0
      if (part === 1) {
        // Three expanding shells. The opening stays on the same bearing
        // for the whole flight of a shell. Adjacent bearings alternate.
        for (let i = 0; i < 3; i++) {
          const radius = 55 + 817 * u - 170 * i
          if (radius <= 0) continue
          const bearing = Math.PI / 2 + side * (i === 1 ? -0.235 : 0.235)
          const gap = (hard ? 0.32 : 0.39) + 0.08 * Math.cos(Math.PI * u)
          paths.push(arc(240, 126, radius, bearing + gap / 2, TAU - gap))
        }
        break
      }
      const arms = hard ? (part === 2 ? 17 : 14) : advanced ? (part === 2 ? 14 : 12) : 9
      for (let i = 0; i < arms; i++) {
        const angle = (TAU * i) / arms + phase * (hard ? 1.32 : advanced ? 1.14 : 0.9) + f.cycle * 0.37
        const spoke = (t: number) =>
          polar(240, 231, 80 + 405 * t, angle + side * 0.34 * Math.sin(t * Math.PI))
        if (part === 2) {
          // A contracting annulus lets the player cross into the next sector.
          const gate = 0.75 - 0.43 * u
          paths.push(
            sample(28, t => spoke((gate - 0.085) * t)),
            sample(28, t => spoke(gate + 0.085 + (1 - gate - 0.085) * t)),
          )
        } else paths.push(sample(48, spoke))
      }
      break
    }
  }
  return paths
}

export function newFormation(id: PatternId, level: Level, beat: number, cycle: number, color: number) {
  if (!(id in timings)) return
  const key = id as FormationId
  const [start, warning, active] = timings[key]
  if (beat !== start) return
  const f: Formation = {
    id: key,
    age: 0,
    warning: warning + (level === 'easy' ? 12 : 0),
    active: id === 'lastLight' && level !== 'easy' ? (level === 'hard' ? 281 : 278) : active,
    cycle,
    side: cycle % 2 === 0 ? 1 : -1,
    level,
    color,
    projectile: projectileSpells[key],
    shots: [],
    paths: [],
  }
  f.paths = formationPaths(f)
  f.shots = formationShots(f, f.paths)
  return f
}

export function formationState(f: Formation) {
  return f.age < f.warning ? 'warning' : f.age < f.warning + f.active ? 'active' : 'fading'
}

// A point on the outline is a projectile center. Empty space between
// projectiles is safe, even when the outline is moving across the player.
export function formationShots(f: Formation, paths: Point[][], age = f.age): FormationShot[] {
  const sprite = f.projectile
  if (!sprite) return []
  const shots: FormationShot[] = []
  const progress = clamp((age - f.warning) / f.active, 0, 1)
  const stride = f.level === 'easy' ? 4 : 3
  for (const [index, path] of paths.entries()) {
    const color = (f.color + (index % 2)) % 4
    const add = (p: Point, angle: number, r = 5) => shots.push({ ...p, r, angle, color, sprite })
    if (f.id === 'constellation') {
      // The five stars have bright centers and a row of smaller stars
      // between each pair of tips. Each edge has its own opening.
      const a = path[0],
        b = path[1]
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      add(a, angle, 8)
      const steps = f.level === 'hard' ? 25 : f.level === 'easy' ? 18 : 22
      for (let j = 1; j < steps; j++) {
        if (j === Math.floor(steps * 0.5 + Math.sin(progress * TAU + index) * 2)) continue
        const t = j / steps
        add({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, angle, 4)
      }
      continue
    }
    if (f.id === 'escapement') {
      // Each rotating tooth has an inner and outer band with an open notch.
      const a = path[0],
        b = path[1],
        c = path[2]
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      add(a, angle, 7)
      for (const t of [0.3, 0.6, 0.9]) add({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, angle)
      if (f.level !== 'easy') add({ x: 0.3 * b.x + 0.7 * c.x, y: 0.3 * b.y + 0.7 * c.y }, angle)
      add(c, angle, 6)
      continue
    }
    if (f.id === 'twinRays') {
      // Crystals travel down the mirror rails in staggered packets.
      const spacing = f.level === 'hard' ? 2.6 : f.level === 'easy' ? 5 : 3
      const head = progress * 56 - (index % 3) * 2
      for (let pos = head; pos >= 0; pos -= spacing) {
        if (pos >= path.length - 1) continue
        const i = Math.floor(pos)
        const a = path[i],
          b = path[i + 1]
        add(
          { x: a.x + (b.x - a.x) * (pos - i), y: a.y + (b.y - a.y) * (pos - i) },
          Math.atan2(b.y - a.y, b.x - a.x),
          6,
        )
      }
      continue
    }
    const gap =
      f.id === 'irisOpen'
        ? f.level === 'easy' ? 2 : 1
        : f.id === 'current'
          ? f.level === 'easy'
            ? 2
            : 1
          : f.id === 'eventHorizon' || f.id === 'fireWing'
            ? stride - 1
            : stride
    const travel =
      f.id === 'irisOpen'
        ? progress * 5
        : f.id === 'eventHorizon'
          ? orbitalProgress(f, age) * 10
          : f.id === 'fireWing'
            ? progress * 16
            : 0
    const offset = travel % gap
    for (let pos = offset; pos < path.length; pos += gap) {
      const i = Math.floor(pos)
      const a = path[i],
        b = path[Math.min(i + 1, path.length - 1)]
      if (f.id === 'irisOpen') {
        // The two lids share a moving pupil. Follow its horizontal drift
        // to cross both rows without having to outrun the descending eye.
        const pupil = 240 + f.side * 86 * (progress - 0.5)
        if (Math.abs(a.x + (b.x - a.x) * (pos - i) - pupil) < (f.level === 'hard' ? 29 : f.level === 'normal' ? 35 : 55)) continue
      }
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const pulse = Math.sin(progress * TAU + i * 0.6 + index)
      const radius = f.id === 'irisOpen' ? 5 + 1.5 * pulse : f.id === 'current' ? 5 + 1.2 * pulse : f.id === 'eventHorizon' ? 4 : 5
      const flutter = f.id === 'fireWing' ? Math.sin(progress * TAU * 2 + i * 0.55) * 8 : 0
      const wave = f.id === 'current' ? 3 * pulse : 0
      add(
        { x: a.x + (b.x - a.x) * (pos - i) + flutter, y: a.y + (b.y - a.y) * (pos - i) + wave },
        angle,
        radius,
      )
    }
  }
  return shots
}

// Show where a descending or returning shape will be at mid-sweep.
// A full turn has identical start and end positions.
export function previewPaths(f: Formation) {
  if (f.id === 'lastLight' && f.level !== 'easy' && finalePart(f.cycle) === 1)
    return formationPaths(f, f.warning + f.active * 0.63)
  const midway = ['escapement', 'rewind', 'goldRing', 'solo', 'current'].includes(f.id)
  return formationPaths(f, f.warning + f.active * (midway ? 0.5 : 1))
}
