import type { Scene } from '../../data/stages'
import type { PatternId, Level } from '../../data/patterns'
export type Path =
  | 'swoop'
  | 'sweep'
  | 'hold'
  | 'arc'
  | 'float'
  | 'flare'
  | 'weave'
  | 'guard'
  | 'familiar'
  | 'mirror'
  | 'dial'
  | 'puppet'
  | 'meteor'
  | 'spiral'
const native: Path[] = ['arc', 'mirror', 'dial', 'puppet', 'meteor', 'float', 'flare', 'spiral']
export type Spawn = {
  at: number
  x: number
  y: number
  path: Path
  dir: number
  pattern: PatternId
  rank: number
}
// Each score uses six two-second measures. Lowercase events come from the left.
const scores: Record<string, string> = {
  A: 'atvnVa',
  B: 'lRbrLb',
  C: 'tbtvT-',
  D: 'vbVsSa',
  E: 'sanTbS',
  F: 'rLvWtR',
  G: 'wTbnWv',
  H: 'dLaDrB',
  I: 'TlSmAt',
  J: 'dwsDnS',
  K: 'tVbTwD',
  L: 'RaDlVs',
  M: 'g-an-S',
}
export function timeline(scene: Scene, index: number, level: Level = 'normal') {
  const events: Spawn[] = []
  for (let a = 0; a < scene.acts.length; a++) {
    const section = scene.acts[a]
    for (let i = 0; i < 6; i++) {
      const code = scores[section][i],
        t = a * 720 + i * 120 + 25
      if (i >= 4 || (section === 'M' && i > 0)) continue
      const dir = (code === code.toLowerCase() ? 1 : -1) * (a % 2 ? -1 : 1)
      const key = code.toLowerCase()
      const basic = scene.waves[(a + i) % (scene.waves.length - 1)]
      const special = scene.waves[scene.waves.length - 1]
      function send(
        delay: number,
        x: number,
        y: number,
        path: Path,
        pattern: PatternId,
        rank = 0,
        d = dir,
      ) {
        if (t + delay < scene.acts.length * 720 - 240 && (t + delay) % 720 < 395) {
          const band = (events.length * 3 + i + index) % 5
          const lane =
            rank === 2
              ? 115
              : rank === 1
                ? 86 + ((i + a) % 3) * 45
                : rank === 4
                  ? 62 + band * 31
                  : y > 0
                    ? y
                    : 58 + band * 34
          events.push({ at: t + delay, x, y: lane, path, pattern, rank, dir: d })
        }
      }
      // Stagger the escorts and leave the end of each measure free.
      if (
        key !== '-' &&
        key !== 'g' &&
        (level === 'hard' ? i < 3 : level === 'normal' ? i % 2 === 0 : i === 1)
      ) {
        const flanker = level === 'hard' && i === 1
        send(flanker ? 76 : 58, 240 - dir * 123, 0, native[index], flanker ? scene.accent : scene.escort, 4, -dir)
      }
      if (key === 'g') send(0, 240, -48, 'guard', scene.guard, 2)
      if ((key === 'n' || key === 'd' || key === 'm') && index > 0) {
        for (const side of [-1, 1]) {
          for (let j = 0; j < 2; j++)
            send(
              19 * j,
              240 + side * (62 + j * 52),
              -25,
              native[index],
              j === 0 ? special : basic,
              0,
              side * dir,
            )
        }
      } else if (key === 'v' || key === 'n') {
        for (let j = -1; j <= 1; j++) {
          const leader = special
          send(Math.abs(j) * 17, 240 + 82 * j, -28, 'arc', j === 0 ? leader : basic)
        }
      }
      if (key === 'a' || key === 's') {
        for (let j = 0; j < 3; j++)
          send(
            j * 19,
            240 - dir * (key === 'a' ? 145 : 90),
            -32,
            'swoop',
            j === 2 && key === 's' ? special : basic,
          )
      }
      if (key === 'l' || key === 'r' || key === 'b') {
        for (const d of key === 'b' ? [dir, -dir] : [dir * (key === 'l' ? 1 : -1)])
          for (let j = 0; j < (key === 'b' ? 2 : 3); j++)
            send(j * 21, 240 - d * 263, 62 + (d === 1 ? 50 : 0), 'sweep', j === 1 ? special : basic, 0, d)
      }
      if (key === 't') {
        send(0, 240 - dir * (83 + (a % 3) * 26), -40, 'hold', scene.elite[(a + i) % 2], 1)
        for (let j = 0; j < 2; j++) send(24 + j * 28, 240 + dir * 127, -24, 'arc', basic)
      }
      if (key === 'w') {
        for (let j = 0; j < 3; j++)
          send(
            j * 25,
            240 + dir * (j % 2 ? 90 : -90),
            -24,
            'weave',
            j === 0 ? special : basic,
            0,
            j % 2 ? dir : -dir,
          )
      }
    }
  }
  return events.sort((a, b) => a.at - b.at)
}
