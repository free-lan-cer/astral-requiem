import { clamp, TAU, type Point } from '../core/pool'
import type { Level, PatternId } from '../../data/patterns'

// Offsets are in simulation ticks. Each formation replaces part of a
// spell's regular volley, leaving the player room to follow the opening.
const timings = {
  irisOpen: [38, 76, 105],
  lashSpiral: [15, 72, 124],
  twinRays: [35, 84, 122],
  hall: [14, 86, 136],
  escapement: [16, 80, 162],
  rewind: [18, 82, 146],
  crossbar: [26, 76, 126],
  solo: [16, 78, 132],
  constellation: [18, 92, 176],
  twinStars: [12, 77, 146],
  current: [20, 78, 166],
  drowned: [29, 86, 176],
  fireWing: [22, 80, 130],
  goldRing: [20, 90, 160],
  eventHorizon: [12, 86, 204],
  lastLight: [24, 94, 215],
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

const polar = (x: number, y: number, r: number, a: number) => ({
  x: x + r * Math.cos(a),
  y: y + r * Math.sin(a),
})
const sample = (n: number, point: (u: number) => Point) =>
  Array.from({ length: n + 1 }, (_, i) => point(i / n))
const arc = (x: number, y: number, r: number, start: number, sweep: number) =>
  sample(Math.ceil((Math.abs(sweep) * r) / 14), u => polar(x, y, r, start + u * sweep))

export function formationPaths(f: Formation, age = f.age): Point[][] {
  const u = clamp((age - f.warning) / f.active, 0, 1)
  const side = f.side
  const hard = f.level === 'hard'
  const easy = f.level === 'easy'
  const phase = side * (u - 0.5)
  const paths: Point[][] = []
  switch (f.id) {
    case 'irisOpen': {
      // The pupil opens and closes as it descends.
      const height = 66 + 74 * Math.sin(u * Math.PI)
      for (const lid of [-1, 1])
        paths.push(
          sample(36, t => ({
            x: 240 + 190 * Math.cos(t * Math.PI),
            y: 207 + 250 * u + lid * height * Math.sin(t * Math.PI) + phase * 54 * Math.cos(t * Math.PI),
          })),
        )
      break
    }
    case 'lashSpiral': {
      const arms = hard ? 4 : easy ? 2 : 3
      for (let i = 0; i < arms; i++)
        paths.push(
          sample(40, t => polar(240, 163, 54 + 400 * t, (TAU * i) / arms + phase * 1.32 + 1.55 * t)),
        )
      break
    }
    case 'twinRays': {
      // The reflected fans open and close a central lane.
      for (const mirror of [-1, 1]) {
        for (let i = 0; i < (easy ? 2 : hard ? 4 : 3); i++)
          paths.push(
            sample(40, t => {
              const x = 240 + mirror * (150 - 62 * t + 43 * Math.sin(TAU * t + phase * 2) + (i - 1) * 45)
              return { x, y: 105 + 555 * t }
            }),
          )
      }
      break
    }
    case 'hall': {
      // Light bounces off the side walls. A wide central lane travels
      // across the screen with the rest of the mirror corridor.
      const center = 240 + side * 48 * Math.cos(u * Math.PI)
      for (const dir of [-1, 1]) {
        for (let i = 0; i < (easy ? 2 : hard ? 4 : 3); i++)
          paths.push(
            sample(44, t => {
              const drift = 12 * Math.sin(TAU * t + u * 2.5)
              const width = (easy ? 86 : 73) + i * 47 + drift
              // Fan out the reflection instead of folding a second ray
              // back over the first one against the edge.
              const x = 240 + dir * width + (center - 240) * (1 - width / 238)
              return { x, y: 76 + 584 * t }
            }),
          )
      }
      break
    }
    case 'escapement': {
      const teeth = hard ? 12 : easy ? 6 : 9
      const center = 173 + 245 * Math.sin(u * Math.PI)
      for (let i = 0; i < teeth; i++) {
        const a = (TAU * i) / teeth + phase * TAU
        paths.push([
          polar(240, center, 70, a),
          polar(240, center, 142, a),
          polar(240, center, 167, a + 0.13),
        ])
      }
      break
    }
    case 'rewind': {
      // The minute hand runs backwards, then briefly winds forward again.
      const turn = side * (u < 0.72 ? -u * 1.58 : -1.14 + (u - 0.72) * 1.9)
      const a = Math.PI / 2 + turn + side * 0.45
      paths.push([polar(240, 146, 42, a), polar(240, 146, 464, a)])
      const short = Math.PI / 2 - turn * 0.42 - side * 0.86
      paths.push([polar(240, 146, 42, short), polar(240, 146, 258, short)])
      break
    }
    case 'crossbar': {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + phase * 1.52
        const pin = polar(240, 152, 103, a)
        const end = polar(240, 152, 374, a + 0.34 * side)
        paths.push([pin, end])
        if (!easy)
          paths.push(
            sample(24, t => ({
              x: pin.x + (end.x - pin.x) * t + 38 * Math.sin(Math.PI * t) * Math.cos(a),
              y: pin.y + (end.y - pin.y) * t + 38 * Math.sin(Math.PI * t) * Math.sin(a),
            })),
          )
      }
      break
    }
    case 'solo': {
      const petals = hard ? 6 : 5
      for (let i = 0; i < petals; i++) {
        const a = (TAU * i) / petals + phase * 1.78
        paths.push(
          sample(40, t =>
            polar(
              240,
              188 + 135 * Math.sin(u * Math.PI),
              42 + 255 * Math.sin(Math.PI * t),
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
        polar(240, 198 + 310 * u, 180, (TAU * i) / 5 + phase * 2.35 - Math.PI / 2),
      )
      for (let i = 0; i < 5; i++) paths.push([vertices[i], vertices[(i + 2) % 5]])
      break
    }
    case 'twinStars': {
      for (const dir of [-1, 1]) {
        const center = polar(240, 225 + 63 * Math.sin(u * Math.PI), 118, phase * 2.75 + (dir * Math.PI) / 2)
        paths.push(sample(38, t => polar(center.x, center.y, 32 + 154 * t, dir * (t * 1.86 + u * 1.1))))
        paths.push(arc(center.x, center.y, 44, phase * 3, TAU))
      }
      break
    }
    case 'current': {
      // A crest passes from top to bottom. The opening drifts with it.
      const gap = 240 + side * 102 * Math.sin(u * TAU)
      for (const dir of [-1, 1]) {
        const start = gap + dir * (easy ? 84 : 66)
        paths.push(
          sample(28, t => {
            const x = start + ((dir < 0 ? -5 : 485) - start) * t
            return { x, y: 115 + 490 * u + 33 * Math.sin(x * 0.022 - u * TAU) }
          }),
        )
      }
      break
    }
    case 'drowned': {
      const arms = hard ? 4 : 3
      for (let i = 0; i < arms; i++)
        paths.push(
          sample(54, t => polar(240, 232, 45 + 326 * t, (TAU * i) / arms + phase * 1.53 + side * 3.9 * t)),
        )
      break
    }
    case 'fireWing': {
      for (const wing of [-1, 1]) {
        for (let i = 0; i < (easy ? 2 : hard ? 5 : 4); i++)
          paths.push(
            sample(32, t => ({
              x: 240 + wing * (43 + (76 + 34 * i) * t + 62 * Math.sin(t * Math.PI + phase * 1.2)),
              y: 119 + 415 * t + 38 * Math.sin(t * TAU + i * 0.35 + u * 2),
            })),
          )
      }
      break
    }
    case 'goldRing': {
      const gap = 1.62
      for (const radius of [142, 234]) {
        const a = Math.PI / 2 + phase * (radius === 142 ? 2.3 : -1.65)
        paths.push(arc(240, 253 + 100 * Math.sin(Math.PI * u), radius, a + gap / 2, TAU - gap))
      }
      break
    }
    case 'eventHorizon': {
      for (let i = 0; i < (hard ? 5 : 4); i++)
        paths.push(
          sample(58, t =>
            polar(240, 190, 62 + 386 * t, (TAU * i) / (hard ? 5 : 4) + phase * 1.72 + 1.78 * t),
          ),
        )
      break
    }
    case 'lastLight': {
      // The outer tips turn into the next gap. The center stays open.
      const arms = easy ? 4 : hard ? 6 : 5
      for (let i = 0; i < arms; i++) {
        const angle = (TAU * i) / arms + phase * (hard ? 1.16 : 0.92) + f.cycle * 0.37
        paths.push(
          sample(48, t => polar(240, 168, 80 + 379 * t, angle + side * 0.43 * Math.sin(t * Math.PI))),
        )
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
    warning: warning + (level === 'easy' ? 22 : 0),
    active: active + (level === 'easy' ? 26 : 0),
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
  const stride = f.level === 'easy' ? 5 : f.level === 'hard' ? 3 : 4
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
      const steps = f.level === 'hard' ? 12 : f.level === 'easy' ? 8 : 10
      for (let j = 1; j < steps; j++) {
        if (j === Math.floor(steps * 0.5 + Math.sin(progress * TAU + index) * 2)) continue
        const t = j / steps
        add({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, angle, 4)
      }
      continue
    }
    if (f.id === 'escapement') {
      // The teeth carry three clockwork pieces that spread apart on descent.
      const a = path[0],
        b = path[1],
        c = path[2]
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      add(a, angle, 7)
      add({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, angle)
      add(c, angle, 6)
      continue
    }
    if (f.id === 'twinRays') {
      // Crystals travel down the mirror rails in staggered packets.
      const spacing = f.level === 'hard' ? 8 : 10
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
    const gap = f.id === 'current' ? 3 : stride
    const travel = f.id === 'eventHorizon' ? progress * 12 : 0
    const offset = travel % gap
    for (let pos = offset; pos < path.length; pos += gap) {
      const i = Math.floor(pos)
      const a = path[i],
        b = path[Math.min(i + 1, path.length - 1)]
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      const pulse = Math.sin(progress * TAU + i * 0.6 + index)
      const radius = f.id === 'irisOpen' ? 5 + 1.5 * pulse : f.id === 'current' ? 5 + 1.2 * pulse : 5
      const flutter = f.id === 'fireWing' ? Math.sin(progress * TAU * 2 + i * 0.55) * 8 : 0
      const wave = f.id === 'current' ? 10 * pulse : 0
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
  const midway = ['escapement', 'rewind', 'goldRing', 'solo', 'twinStars', 'current'].includes(f.id)
  return formationPaths(f, f.warning + f.active * (midway ? 0.5 : 1))
}
