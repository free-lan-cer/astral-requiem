import type { Phase } from '../../data/stages'
import type { PatternId } from '../../data/patterns'
import type { Point } from '../core/pool'
import type { Barrage } from './barrage'
import { newFormation, formationState, finalePart } from './formations'

export const finaleCycle = 400
export const finaleNames = ['회전 성광', '부서진 고리', '별의 수렴']

// Three linked, twenty-second movements. Short rests let the next warning
// read cleanly. No emitter acquires a new target after a shot has left.
function survival(barrage: Barrage, time: number, boss: Point, player: Point) {
  const cycle = Math.floor(time / finaleCycle)
  const beat = time % finaleCycle
  const part = finalePart(cycle)
  const hard = barrage.level === 'hard'
  const formation = newFormation('lastLight', barrage.level, beat, cycle, barrage.specs.lastLight.color)
  if (formation) barrage.formation = formation
  const f = barrage.formation
  if (!f || f.cycle !== cycle) return
  const tick = f.age - f.warning
  if (part === 1) {
    // Each incoming ring has a group of falling stars aimed at its solid side.
    for (let i = 0; i < 3; i++) {
      if (tick !== i * 58 - 24) continue
      const side = f.side * (i === 1 ? -1 : 1)
      barrage.cues.push({ x: 240, y: 126, age: 0, color: 2 })
      const half = hard ? 16 : 12
      for (let j = -half; j <= half; j++) {
        const a = j * 1.26 / half
        if (Math.abs(a - side * 0.235) < (hard ? 0.185 : 0.23)) continue
        barrage.add(240, 126, Math.PI / 2 + a, 151, 2, 'orb')
      }
    }
    return
  }
  const period = part === 2 ? (hard ? 42 : 55) : (hard ? 51 : 69)
  if (tick >= -46 && tick < 174 && (tick + 46) % period === 0) {
    const angle = Math.atan2(player.y - boss.y, player.x - boss.x)
    barrage.cues.push({ ...boss, age: 0, color: 1 })
    for (const offset of [-0.21, 0, 0.21]) barrage.add(boss.x, boss.y, angle + offset, 152, 1, 'pearl')
  }
  if (tick === -32 || tick === 62 || (part === 2 && tick === 128)) {
    const teeth = (part === 2 ? 32 : 24) + (hard ? 8 : 0)
    for (let j = 0; j < teeth; j++) {
      if ((j + cycle) % 4 === 0) continue
      const a = ((j + (tick > 0 ? 0.5 : 0)) * Math.PI * 2) / teeth
      barrage.add(240, 150, a, 135, 3, 'needle')
    }
  }
}

// Each spell has a distinct rhythm. The second movement answers the first.
// The last entry is the counterattack used only on hard.
type Score = [length: number, first: number, answer: number, counter: PatternId]
const scores: Record<string, Score> = {
  irisOpen: [360, 168, 110, 'gaze'],
  lashSpiral: [310, 150, 96, 'lashes'],
  teardrop: [280, 132, 80, 'tears'],
  blindspot: [420, 188, 128, 'prism'],
  twoWay: [360, 154, 135, 'shard'],
  twinRays: [430, 198, 147, 'facet'],
  hall: [340, 165, 104, 'echo'],
  fracture: [375, 178, 113, 'glass'],
  stopHand: [420, 144, 174, 'tick'],
  escapement: [344, 130, 128, 'gear'],
  rewind: [390, 198, 108, 'tick'],
  toll: [360, 150, 152, 'chime'],
  applause: [320, 142, 117, 'dance'],
  redThread: [396, 175, 130, 'silk'],
  crossbar: [336, 174, 104, 'waltz'],
  solo: [315, 174, 80, 'rose'],
  firefall: [396, 197, 111, 'gaze'],
  brokenHalo: [415, 195, 120, 'zenith'],
  constellation: [450, 225, 128, 'feather'],
  twinStars: [324, 139, 116, 'amber'],
  current: [320, 171, 78, 'spray'],
  backwash: [384, 176, 113, 'floodlight'],
  jellying: [362, 166, 115, 'foam'],
  drowned: [420, 168, 147, 'undertow'],
  fireWing: [354, 137, 142, 'torch'],
  goldRing: [410, 207, 101, 'corona'],
  crescent: [318, 148, 98, 'cinder'],
  rebirth: [360, 182, 95, 'equinox'],
  inverted: [342, 155, 113, 'storm'],
  fracturedSky: [390, 206, 95, 'debris'],
  eventHorizon: [424, 190, 132, 'spires'],
  rift: [330, 150, 100, 'thorn'],
  lastLight: [450, 206, 127, 'requiem'],
}

// The witches follow their own trajectories. Ease into each one from
// the center at the end of the spell introduction.
export function bossMotion(stage: number, phase: number, time: number): Point {
  const u = time * 0.011 + phase * 0.75
  const ease = Math.min(1, time / 96)
  const [x, y] = [
    [84 * Math.sin(u), 22 * Math.sin(2 * u)],
    [134 * Math.tanh(2 * Math.sin(u)), 24 * Math.cos(2 * u)],
    [70 * Math.sin(u), 26 * Math.cos(u * 2)],
    [102 * Math.sin(u), 36 * Math.sin(3 * u + 0.6)],
    [120 * Math.cos(u), 50 * Math.sin(u)],
    [96 * Math.sin(u * 0.72), 31 * Math.sin(u * 0.72 + 0.8) + 14 * Math.cos(u * 2)],
    [113 * Math.sin(u), 37 * Math.cos(2 * u + 0.3)],
    [118 * Math.sin(1.13 * u), 30 * Math.cos(u * 1.6)],
  ][stage]
  return { x: 240 + ease * x, y: (stage === 7 ? 164 : 137) + ease * y }
}

export function cast(
  barrage: Barrage,
  spell: Phase,
  time: number,
  boss: Point,
  player: Point,
  summon: (x: number, y: number) => void,
) {
  const [duration, first, answer, counter] = scores[spell.motif]
  const hard = barrage.level === 'hard'
  const counterattacks = barrage.level !== 'easy'
  if (counterattacks && spell.motif === 'lastLight') return survival(barrage, time, boss, player)
  const length = counterattacks ? duration - 24 : duration
  const cycle = Math.floor(time / length)
  const beat = time % length
  const side = cycle % 2 === 0 ? 1 : -1
  const id = spell.motif
  const origin = { x: boss.x, y: boss.y }
  const formation = newFormation(id, barrage.level, beat, cycle, barrage.specs[id].color)
  if (formation) barrage.formation = formation
  // Hard: bait a shot from one flank, then move before the crossing volley
  // arrives. Aim is fixed at launch. Leave the moving beam corridors clear.
  if (hard) {
    const contact = barrage.formation
    const open = contact && contact.cycle === cycle
    const puppet = id === 'crossbar' || id === 'solo'
    const cue = open ? contact.warning + contact.active - (puppet ? 44 : 68) : Math.floor(first * 0.47)
    const clock = open ? contact.age : beat
    if (clock === cue || clock === cue + 37) {
      const echo = clock !== cue
      const x = 240 + side * (echo ? -166 : 166)
      const y = echo ? 122 : 81
      const angle = Math.atan2(player.y - y, player.x - x)
      const color = (barrage.specs[id].color + (echo ? 1 : 2)) % 4
      barrage.cues.push({ x, y, age: 0, color })
      const spread = echo ? 0.137 : 0.204
      for (let i = -2; i <= 2; i++) {
        barrage.add(x, y, angle + spread * i, echo ? 197 : 163, color, echo ? 'needle' : 'orb')
      }
    }
  }
  // The crystal packets take the place of the old twin ray volley.
  if (id === 'twinRays' && beat < first) return
  const display = barrage.formation
  // Aim once on each pulse. The player can sidestep within the rotating sector.
  // Fire before the formation's early return, including when its beams are live.
  if (id === 'lastLight' && display && formationState(display) === 'active') {
    const tick = display.age - display.warning
    if (tick % (barrage.level === 'easy' ? 135 : 84) === 0) {
      const angle = Math.atan2(player.y - boss.y, player.x - boss.x)
      barrage.cues.push({ ...origin, age: 0, color: 1 })
      for (const offset of barrage.level === 'normal' ? [-0.23, 0, 0.23] : [0])
        barrage.add(boss.x, boss.y, angle + offset, 147, 1, 'pearl')
    }
  }
  // Let the current attack finish moving before the next pattern begins.
  if (
    display &&
    formationState(display) !== 'fading' &&
    (display.age >= display.warning - 26 || beat >= first)
  )
    return
  if (id === 'stopHand' && beat === 36) {
    barrage.lasers.push({
      id,
      x: 240,
      y: 288,
      angle: Math.PI / 2 + side * 0.32,
      side,
      warning: 90,
      active: 44,
      age: 0,
      color: 1,
    })
  }
  if (id === 'crescent' && beat === 12) {
    for (const wing of [-1, 1])
      barrage.lasers.push({
        id,
        x: 240 + wing * 140,
        y: 120,
        angle: Math.PI / 2 + wing * 0.13,
        side: wing,
        warning: 82,
        active: 35,
        age: 0,
        color: 0,
      })
  }
  // The origin moves with the subject of the spell.
  if (id === 'hall' || id === 'twoWay') origin.x = 240 + side * 154
  if (id === 'crossbar' || id === 'applause') origin.x = 240 + side * 66
  if (id === 'jellying' || id === 'current') origin.x = 240 + 110 * Math.sin(time / 68)
  if (id === 'rewind' || id === 'stopHand') origin.x = 240
  if (id === 'teardrop') origin.x = 240 + side * 90
  if (id === 'crescent' || id === 'goldRing') origin.x = 240
  if (id === 'rift' || id === 'fracturedSky') origin.x = 240 + side * 110
  if (id === 'eventHorizon') origin.x = 240 + 88 * Math.cos(time / 90)
  if (id === 'twinStars') origin.x = 240 + side * 62
  if (id === 'inverted') origin.y = 210
  if (id === 'lastLight') origin.x = 240

  const emit = (key: PatternId, clock: number, from: Point = origin) => {
    const spec = barrage.specs[key]
    if (clock === spec.delay && spec.mode !== 'laser' && spec.mode !== 'summon')
      barrage.cues.push({ ...from, age: 0, color: spec.color })
    barrage.emit(key, clock, from, player, summon)
  }
  if (beat < first) {
    if (id === 'eventHorizon' && beat > 0) return
    emit(id, beat)
    // A second pulse comes from the reflected position on hard.
    if (counterattacks && beat === Math.floor(first / 2) && !display) {
      const echo = { x: 480 - origin.x, y: Math.max(55, origin.y - 38) }
      const spec = barrage.specs[id]
      if (spec.mode !== 'laser') barrage.cues.push({ ...echo, age: 0, color: spec.color })
      emit(id, spec.delay + spec.interval, echo)
    }
    return
  }
  if (beat < first + answer) {
    const parts = cycle % 2 === 0 ? spell.attacks : spell.variation
    const key = parts[Math.floor(cycle / 2) % parts.length]
    const clock = beat - first
    const spec = barrage.specs[key]
    const start = Math.max(0, spec.delay - 24)
    if (barrage.level !== 'easy' || clock < 70) emit(key, clock + start, boss)
    return
  }
  if (counterattacks) {
    // Open a flank before the next movement. The counter has its own
    // telegraph and fires from the opposite side on every other cycle.
    const from = { x: 240 + side * 138, y: 96 }
    const clock = beat - first - answer
    const key = cycle % 2 === 1 && spell.hard ? spell.hard : counter
    if (clock < 65) emit(key, clock + barrage.specs[key].delay, from)
  }
}
