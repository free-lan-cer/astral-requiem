import type { Phase } from '../../data/stages'
import type { PatternId } from '../../data/patterns'
import type { Point } from '../core/pool'
import { type Barrage, scoresByLevel } from './barrage'
import { newFormation, formationPeriod, replyTicks } from './formations'
import { accompaniment } from './accompaniment'

export const finaleCycle = 400
export const finaleNames = ['회전 성광', '부서진 고리', '별의 수렴']

// The finale is a single synchronized formation. The rings and spokes use
// the same clock and center, so a late aimed pellet cannot close an opening.
function survival(barrage: Barrage, time: number) {
  const f = newFormation(
    'lastLight',
    barrage.level,
    time % finaleCycle,
    Math.floor(time / finaleCycle),
    barrage.specs.lastLight.color,
  )
  if (f) barrage.formation = f
}

// Each spell has a distinct rhythm. The second movement answers the first.
// The last entry is the first counterattack above easy.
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
  const counterattacks = barrage.level !== 'easy'
  const id = spell.motif
  // Keep the former hard crown as the base for both upper difficulties.
  const level = id === 'inverted' && counterattacks ? 'hard' : barrage.level
  const specs = scoresByLevel[level]
  const hard = level === 'hard'
  if (counterattacks && id === 'lastLight') return survival(barrage, time)
  const period = formationPeriod(id, barrage.level)
  const length = period || (hard ? duration - 12 : duration)
  const cycle = Math.floor(time / length)
  const beat = time % length
  const side = cycle % 2 === 0 ? 1 : -1
  const origin = { x: boss.x, y: boss.y }
  const formation = newFormation(id, barrage.level, beat, cycle, barrage.specs[id].color)
  if (formation) {
    barrage.clear()
    barrage.formation = formation
  }
  const responses = cycle % 2 === 0 ? spell.attacks : spell.variation
  const response = responses[Math.floor(cycle / 2) % responses.length]
  if (period) {
    // Resolve the moving shape on its own. The trailing volleys are cast
    // after the sweep and dissolve before the next warning.
    const end = length - replyTicks[level]
    const clock = beat - end
    if (clock < 0) return
    accompaniment(barrage, id, id === 'twinRays' ? clock - 18 : clock, cycle)
    const key =
      id === 'eventHorizon'
        ? 'spires'
        : id === 'twinRays' || specs[response].mode === 'summon'
          ? 'gaze'
          : response
    const spec = specs[key]
    if (clock < 68 && (spec.mode !== 'laser' || clock === 0))
      barrage.emit(key, clock + spec.delay, origin, player, summon, false, level, true)
    // A paired fan grows out of the boss, with a clean opening near the axis.
    // No acquisition of the player's position, including on the second pass.
    const gap = ((cycle % 3) - 1) * 0.14
    if (id !== 'twinRays' && (clock === 12 || (counterattacks && clock === 45) || (hard && clock === 72))) {
      const n = hard ? 10 : counterattacks ? 7 : 5
      const tone = barrage.specs[id].color
      for (const dir of [-1, 1])
        for (let k = 0; k < n; k++) {
          // Repeat the rhythm of the spent shape with the same opening.
          const q = k / n
          const angle = 0.21 + 0.98 * q
          const offset =
            id === 'crossbar' || id === 'solo'
              ? 0.22 + Math.floor(k / 2) * 0.26 + (k % 2) * 0.085
              : id === 'hall'
                ? 0.24 + q * q * 0.96
                : angle
          const a = Math.PI / 2 + gap + dir * offset
          const pace =
            id === 'current' || id === 'drowned'
              ? 0.94 + 0.1 * Math.sin(6 * q + clock * 0.05)
              : id === 'escapement' || id === 'rewind'
                ? k % 2 === 0
                  ? 1.06
                  : 0.84
                : id === 'fireWing' || id === 'goldRing'
                  ? 1.08 - 0.29 * q
                  : id === 'irisOpen' || id === 'lashSpiral'
                    ? 0.84 + 0.2 * Math.sin(Math.PI * q)
                    : 1
          if (Math.hypot(player.x - origin.x, player.y - origin.y) > 86)
            barrage.add(origin.x, origin.y, a, (hard ? 174 : 158) * pace, tone, k % 3 ? 'orb' : 'needle')
        }
    }
    return
  }
  accompaniment(barrage, id, beat, cycle)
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
        // Both crescents bow inward but never exchange sides over the player.
        angle: Math.PI / 2 - wing * 0.12,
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
    if (key !== id && specs[key].mode === 'summon') key = 'gaze'
    const spec = specs[key]
    if (clock === spec.delay && spec.mode !== 'laser' && spec.mode !== 'summon')
      barrage.cues.push({ ...from, age: 0, color: spec.color })
    barrage.emit(key, clock, from, player, summon, false, level, key !== id)
  }
  if (beat < first) {
    if (id === 'eventHorizon' && beat > 0) return
    emit(id, beat)
    return
  }
  if (beat < first + answer) {
    const spec = specs[response]
    const offset = beat - first
    if (offset < (hard ? 94 : counterattacks ? 82 : 65) && (spec.mode !== 'laser' || offset === 0))
      emit(response, offset + spec.delay, boss)
    return
  }
  if (!counterattacks) return
  // Wind up for a full half-second before the reply. Never spawn a
  // simultaneous crossfire from invisible points on both sides.
  const clock = beat - first - answer
  const key = cycle % 2 === 1 && spell.hard ? spell.hard : counter
  const spec = specs[key]
  const source = { x: key === 'zenith' ? 240 : 240 + side * 124, y: 96 }
  if (clock === 0) barrage.cues.push({ ...source, age: 0, color: spec.color })
  if (clock === 30 || (hard && clock === 56 && spec.mode !== 'laser' && spec.mode !== 'summon'))
    emit(key, spec.delay + (clock === 30 ? 0 : spec.interval), source)
}
