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

// Leave an independent response after a moving formation. No new formation
// can interrupt an active sweep, or a laser still travelling across the field.
export function formationPeriod(id: PatternId, level: Level) {
  if (!Object.hasOwn(timings, id)) return 0
  const [start, warning, active] = timings[id as FormationId]
  return start + warning + active + (level === 'easy' ? 210 : level === 'normal' ? 192 : 180)
}
export const shellCount = (level: Level) => (level === 'hard' ? 5 : 4)
export const shellGap = (f: Formation) => (f.level === 'hard' ? 0.307 : 0.362)
export function shellBearing(f: Formation, i: number) {
  return Math.PI / 2 + f.side * (i % 2 ? -1 : 1) * (f.level === 'hard' ? 0.182 : 0.197)
}
// All gates share the same rotating frame as the spokes. There are no
// independent aimed emitters that could seal a sector after the player enters.
export function finaleAngle(f: Formation, u: number, radius: number) {
  const end = finalePart(f.cycle) === 2
  const curve = Math.sin(Math.PI * clamp((radius - 80) / 405, 0, 1)) - 0.96
  return (
    Math.PI / 2 +
    f.side *
      ((u - 0.5) * (f.level === 'hard' ? 1.54 : 1.32) +
        curve * 0.32 +
        (end ? 0.2 * Math.sin(TAU * u) : 0.11 * Math.sin(TAU * u)))
  )
}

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
  const elapsed = Math.max(0, age - f.warning)
  // Hold the lit preview before moving. Ease through direction reversals.
  const u = clamp((elapsed - 9) / (f.active - 9), 0, 1)
  const side = f.side
  const hard = f.level === 'hard'
  const advanced = f.level !== 'easy'
  const easy = f.level === 'easy'
  const phase = side * (u - 0.5)
  const paths: Point[][] = []
  switch (f.id) {
    case 'irisOpen': {
      // The pupil opens and closes as it descends.
      const height = 54 + 56 * Math.sin(u * Math.PI)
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
      // A moving annular break lets someone near a wall change sectors.
      const gate = 0.735 - 0.24 * u
      for (let i = 0; i < arms; i++) {
        const point = (t: number) =>
          polar(
            240,
            163,
            54 + 498 * t,
            (TAU * i) / arms + phase * (hard ? 0.89 : advanced ? 0.74 : 0.66) + 1.36 * t + f.cycle * 0.32,
          )
        paths.push(
          sample(26, t => point((gate - 0.067) * t)),
          sample(20, t => point(gate + 0.067 + (0.933 - gate) * t)),
        )
      }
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
                side * (hard ? 75 : 62) * Math.cos(u * Math.PI) +
                mirror *
                  ((easy ? 76 : hard ? 49 : 56) +
                    (advanced ? 41 : 56) * i +
                    14 * Math.sin(TAU * t + phase * 4))
              return { x, y: 105 + 555 * t }
            }),
          )
      }
      break
    }
    case 'hall': {
      // Light bounces off the side walls. A wide central lane travels
      // across the screen with the rest of the mirror corridor.
      const center = 240 + side * (hard ? 99 : advanced ? 84 : 70) * Math.cos(u * Math.PI)
      for (const dir of [-1, 1]) {
        for (let i = 0; i < (easy ? 3 : 7); i++)
          paths.push(
            sample(44, t => {
              const drift = 19 * Math.sin(TAU * t + u * 2.5)
              const width = (easy ? 75 : hard ? 49 : 56) + i * (easy ? 84 : 46)
              const x = center + dir * width + drift
              return { x, y: 76 + 584 * t }
            }),
          )
      }
      break
    }
    case 'escapement': {
      const teeth = hard ? 14 : advanced ? 12 : 9
      const center = 280 + 171 * Math.sin(u * Math.PI)
      for (let i = 0; i < teeth; i++) {
        const a = (TAU * i) / teeth + phase * (hard ? 1.88 : advanced ? 1.64 : 1.42)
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
      const turn = side * (hard ? 0.57 : advanced ? 0.47 : 0.38) * Math.cos(TAU * u) * 0.5
      const spacing = easy ? 0.55 : hard ? 0.29 : 0.33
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
      const span = hard ? 108 : advanced ? 118 : 137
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
        const a = (TAU * i) / petals + phase * (hard ? 1.48 : 1.24)
        paths.push(
          sample(40, t =>
            polar(
              240,
              254 + 158 * Math.sin(u * Math.PI),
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
        polar(
          240 + 40 * phase,
          257 + 304 * u,
          247,
          (TAU * i) / 5 + phase * (hard ? 1.52 : 1.32) - Math.PI / 2,
        ),
      )
      for (let i = 0; i < 5; i++) paths.push([vertices[i], vertices[(i + 2) % 5]])
      break
    }
    case 'twinStars': {
      // A binary pair carries two safe interiors. Their radii never overlap.
      for (const dir of [-1, 1]) {
        const center = polar(
          240,
          428 + 51 * Math.sin(u * Math.PI),
          117,
          phase * (hard ? 1.85 : 1.48) + (dir < 0 ? Math.PI : 0),
        )
        const radius = (hard ? 66 : advanced ? 75 : 89) + 10 * Math.cos(u * TAU)
        // Keep an exit on the inner side of each pair, even at maximum tilt.
        const facing = Math.atan2(428 + 51 * Math.sin(u * Math.PI) - center.y, 240 - center.x)
        paths.push(arc(center.x, center.y, radius, facing + 0.42, TAU - 0.84))
        paths.push(arc(center.x, center.y, 110, facing + 0.42, TAU - 0.84))
      }
      paths.push(arc(240, 428 + 51 * Math.sin(u * Math.PI), 241, Math.PI / 2 + 0.28, TAU - 0.56))
      break
    }
    case 'current': {
      // A crest passes from top to bottom. The opening drifts with it.
      for (let row = 0; row < (easy ? 2 : 4); row++) {
        const gap = 240 + side * (hard ? 74 : advanced ? 66 : 56) * Math.sin(1.9 * u + row * 1.03)
        for (const dir of [-1, 1]) {
          const start = gap + dir * (easy ? 82 : hard ? 66 : 72)
          paths.push(
            sample(26, t => {
              const x = start + ((dir < 0 ? -8 : 488) - start) * t
              return { x, y: 407 - row * 112 + 584 * u + 17 * Math.sin(x * 0.022 - u * TAU) }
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
          sample(64, t =>
            polar(
              240,
              303,
              50 + 391 * t,
              (TAU * i) / arms + phase * (hard ? 1.32 : 1.12) + side * 2.58 * t,
            ),
          ),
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
                side * (hard ? 88 : 74) * Math.cos(u * Math.PI) +
                wing *
                  ((easy ? 85 : hard ? 50 : 57) + 55 * i * t + 22 * Math.sin(t * Math.PI + phase * 3.2)),
              y: 119 + 565 * t + 23 * Math.sin(t * TAU + i * 0.35 + u * 2),
            })),
          )
      }
      break
    }
    case 'goldRing': {
      const gap = hard ? 0.67 : advanced ? 0.76 : 0.95
      for (let i = 0; i < (advanced ? 5 : 3); i++) {
        const radius = 80 + i * (advanced ? 63 : 89)
        const a = Math.PI / 2 + phase * (i % 2 ? 1.65 : -1.65)
        paths.push(
          arc(240 + 108 * phase, 345 + 109 * Math.sin(Math.PI * u), radius, a + gap / 2, TAU - gap),
        )
      }
      break
    }
    case 'eventHorizon': {
      const arms = hard ? 8 : advanced ? 7 : 6
      const turn = side * (orbitalProgress(f, age) - 0.5) * (hard ? 1.13 : 1.01)
      for (let i = 0; i < arms; i++)
        paths.push(sample(72, t => polar(240, 260, 62 + 408 * t, (TAU * i) / arms + turn + 1.38 * t)))
      break
    }
    case 'lastLight': {
      const part = advanced ? finalePart(f.cycle) : 0
      if (part === 1) {
        const count = shellCount(f.level)
        const span = hard ? 215 : 222
        for (let i = 0; i < count; i++) {
          const radius = 46 + (560 + span * (count - 1)) * u - span * i
          if (radius < 1) continue
          const bearing = shellBearing(f, i)
          const gap = shellGap(f)
          paths.push(arc(240, 126, radius, bearing + gap / 2, TAU - gap))
        }
        break
      }
      const arms = hard ? (part === 2 ? 16 : 14) : advanced ? (part === 2 ? 14 : 12) : 9
      const spacing = TAU / arms
      for (let i = 0; i < arms; i++) {
        const spoke = (t: number) => {
          const r = (advanced ? 0 : 80) + (advanced ? 485 : 405) * t
          return polar(240, 231, r, finaleAngle(f, u, r) + (i + 0.5) * spacing)
        }
        if (part === 2) {
          const gate = 0.81 - 0.4 * u
          paths.push(
            sample(28, t => spoke((gate - 0.095) * t)),
            sample(28, t => spoke(gate + 0.095 + (0.905 - gate) * t)),
          )
        } else paths.push(sample(48, spoke))
      }
      if (advanced) {
        // Annular pulses enter from the hub. Each sector retains an opening.
        const count = part === 2 ? 3 : 2
        for (let j = 0; j < count; j++) {
          const r = 35 + (505 + (count - 1) * 205) * u - j * 205
          if (r < 1) continue
          const half = spacing * (hard ? 0.288 : 0.32)
          const bias = spacing * (j % 2 === 0 ? 0.142 : -0.142) * side
          for (let i = 0; i < arms; i++) {
            const angle = finaleAngle(f, u, r) + spacing * i + bias
            paths.push(arc(240, 231, r, angle + half, spacing - 2 * half))
          }
        }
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
    warning: warning + (id === 'lastLight' ? 0 : level === 'easy' ? 27 : level === 'normal' ? 19 : 14),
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
  const progress = clamp((age - f.warning - 9) / (f.active - 9), 0, 1)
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
        if (Math.abs(j - steps * 0.5) <= 1.5) continue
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
        ? f.level === 'easy'
          ? 2
          : 1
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
        if (
          Math.abs(a.x + (b.x - a.x) * (pos - i) - pupil) <
          (f.level === 'hard' ? 42 : f.level === 'normal' ? 49 : 55)
        )
          continue
      }
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const pulse = Math.sin(progress * TAU + i * 0.6 + index)
      const radius =
        f.id === 'irisOpen'
          ? 5 + 1.5 * pulse
          : f.id === 'current'
            ? 5 + 1.2 * pulse
            : f.id === 'eventHorizon'
              ? 4
              : 5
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
