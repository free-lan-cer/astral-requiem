import { bossRules } from './balance'
import type { Form, PatternId } from '../../data/patterns'
import type { Barrage } from './barrage'

// Times are relative to the spell cycle, or to the end of a moving formation.
// Each higher score keeps the previous rhythm and fills selected rests.
type Shape = 'lid' | 'mirror' | 'clock' | 'thread' | 'meteor' | 'tide' | 'wing' | 'crown'
type Part = [shape: Shape, columns: number, normal: number[], extra: number[], opening: number]
const parts: Partial<Record<PatternId, Part>> = {
  irisOpen: ['lid', 15, [0], [34], 28],
  lashSpiral: ['lid', 14, [4], [37], 56],
  teardrop: ['lid', 16, [8, 139], [71, 204], 66],
  blindspot: ['lid', 18, [45, 180, 275], [105, 230, 340], 35],
  twoWay: ['mirror', 16, [5, 165], [89, 244], 52],
  twinRays: ['mirror', 16, [0], [48], 20],
  hall: ['mirror', 17, [0, 47], [24], 60],
  fracture: ['mirror', 14, [107], [34, 233], 26],
  stopHand: ['clock', 18, [25, 205], [106, 289], 36],
  escapement: ['clock', 17, [0], [29], 50],
  rewind: ['clock', 16, [0, 48], [24], 24],
  toll: ['clock', 17, [82, 210], [150, 292], 56],
  applause: ['thread', 12, [161], [75], 48],
  redThread: ['thread', 18, [0, 191], [85, 283], 32],
  crossbar: ['thread', 18, [0, 50], [25], 52],
  solo: ['thread', 17, [0], [33], 62],
  firefall: ['meteor', 18, [22, 190], [103, 271], 20],
  brokenHalo: ['meteor', 17, [0, 196], [83, 282], 24],
  constellation: ['meteor', 19, [0, 48], [24], 56],
  twinStars: ['meteor', 18, [0, 50], [25], 42],
  current: ['tide', 18, [0, 50], [25], 70],
  backwash: ['tide', 16, [17, 196], [102, 273], 48],
  jellying: ['tide', 18, [18, 175], [96, 260], 34],
  drowned: ['tide', 19, [0], [32], 62],
  fireWing: ['wing', 18, [0, 48], [24], 64],
  goldRing: ['wing', 19, [0, 52], [26], 44],
  crescent: ['wing', 16, [45, 180], [108, 247], 15],
  rebirth: ['wing', 15, [186], [114, 264], 46],
  inverted: ['crown', 19, [118], [198, 278], 52],
  fracturedSky: ['crown', 20, [35, 87, 208], [150, 285], 24],
  eventHorizon: ['crown', 20, [0, 48], [24], 0],
  rift: ['crown', 21, [7, 144], [74, 222], 68],
}

// The horizontal drift is shared by the whole row. Its gap travels with it,
// so neither wing can sweep back across the opening when the player moves.
export function accompaniment(b: Barrage, id: PatternId, clock: number, cycle: number) {
  const part = parts[id]
  if (!part) return
  const [shape, columns, regular, extra, opening] = part
  const easy = b.level === 'easy',
    hard = b.level === 'hard'
  // A second, staggered rank follows the same opening. Leave the long
  // rest intact and never send a fresh aimed volley across the first row.
  const pulse = (t: number) => regular.includes(t) || (hard && extra.includes(t))
  const trail = !pulse(clock)
  if (trail && (!hard || id === 'twinRays' || !pulse(clock - 17))) return
  if (trail) clock -= 17
  if (easy && (cycle % 2 || clock !== regular[0])) return
  const echo = extra.includes(clock)
  const side = cycle % 2 ? -1 : 1
  const row = regular.filter(t => t < clock).length + extra.filter(t => t < clock).length
  const dir = row % 2 ? -side : side
  const center = 240 + side * opening * 0.6 + dir * (echo || id === 'inverted' ? 20 : 12)
  const color = (b.specs[id].color + (echo ? 2 : 1)) % 4
  const count = easy ? bossRules.easy.columns : columns + bossRules[b.level].columns
  for (let j = 0; j < count; j++) {
    if (trail && j % 3 === 1) continue
    const x = ((j + 0.5) * 480) / count
    const t = (x - 240) / 240
    // An arc, a reflected chevron, clock teeth, hanging threads, falling
    // stars, a travelling swell, wings and an inverted crown respectively.
    let height: number,
      drift: number,
      form: Form = 'needle'
    switch (shape) {
      case 'lid':
        height = dir * 34 * (1 - 2 * t * t)
        drift = 0.07
        form = 'orb'
        break
      case 'mirror':
        height = 35 - 70 * Math.abs(t)
        drift = 0.13
        break
      case 'clock':
        height = 16 * ((j % 4) - 1.5)
        drift = 0
        form = j % 4 ? 'needle' : 'orb'
        break
      case 'thread':
        height = 27 * Math.sin(3 * Math.PI * t)
        drift = 0.085
        form = j % 2 ? 'needle' : 'heart'
        break
      case 'meteor':
        height = 36 * dir * t
        drift = 0.16
        break
      case 'tide':
        height = 31 * Math.cos(Math.PI * t + 0.9 * row)
        drift = 0.1
        form = 'orb'
        break
      case 'wing':
        height = 36 * Math.sin(Math.PI * Math.abs(t))
        drift = 0.065
        break
      case 'crown':
        height = 28 * Math.cos(4 * Math.PI * t)
        drift = id === 'eventHorizon' ? 0 : 0.11
        form = j % 3 ? 'needle' : 'orb'
        break
    }
    // Reserve the opening at dodging height, not at the muzzle. Include
    // the individual vertical offset so slanted rows retain a common gate.
    const landing = x + dir * Math.tan(drift) * (520 - 163 - height)
    const clearance = id === 'fracturedSky' ? 82 : easy ? 78 : hard ? 52 : 61
    if (Math.abs(landing - center) < clearance) continue
    b.cues.push({
      x,
      y: 163 + height,
      color,
      age: 0,
      launch: { angle: Math.PI / 2 - dir * drift, speed: easy ? 175 : 196, form: trail ? 'needle' : form },
    })
  }
}
