import type { Scene } from '../../data/stages'
import type { PatternId } from '../../data/patterns'
export type Path =
  | 'swoop'
  | 'sweep'
  | 'hold'
  | 'dive'
  | 'weave'
  | 'guard'
  | 'familiar'
  | 'mirror'
  | 'dial'
  | 'puppet'
  | 'meteor'
  | 'spiral'
const native: Path[] = ['dive', 'mirror', 'dial', 'puppet', 'meteor', 'spiral']
export type Spawn = {
  at: number
  x: number
  y: number
  path: Path
  dir: number
  pattern: PatternId
  rank: number
}
// Each score uses six five-second measures. Lowercase events come from the left.
const scores: Record<string, string> = {
  A: 'avanVa',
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
  M: 'g--n--',
}
export function timeline(scene: Scene, index: number) {
  const events: Spawn[] = []
  for (let a = 0; a < scene.acts.length; a++) {
    const section = scene.acts[a]
    for (let i = 0; i < 6; i++) {
      const code = scores[section][i],
        t = a * 1800 + i * 300 + 42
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
        if (t + delay < scene.acts.length * 1800 - 270)
          events.push({ at: t + delay, x, y, path, pattern, rank, dir: d })
      }
      if (key === 'g') send(0, 240, -48, 'guard', scene.elite[a % 2], 2)
      if ((key === 'n' || key === 'd' || key === 'm') && index > 0) {
        for (const side of [-1, 1]) {
          for (let j = 0; j < 3; j++)
            send(
              50 * j,
              240 + side * (62 + j * 52),
              -25,
              native[index],
              j === 0 ? 'petal' : basic,
              0,
              side * dir,
            )
        }
      } else if (key === 'v' || key === 'n') {
        for (let j = -2; j <= 2; j++) {
          const leader = i === 4 && section === 'A' ? 'ripple' : 'petal'
          send(Math.abs(j) * 17, 240 + 82 * j, -28, 'dive', j === 0 ? leader : basic)
        }
      }
      if (key === 'a' || key === 's') {
        for (let j = 0; j < 5; j++)
          send(
            j * 29,
            240 - dir * (key === 'a' ? 145 : 90),
            -32,
            'swoop',
            j === 2 && key === 's' ? special : basic,
          )
      }
      if (key === 'l' || key === 'r' || key === 'b') {
        for (const d of key === 'b' ? [dir, -dir] : [dir * (key === 'l' ? 1 : -1)])
          for (let j = 0; j < (key === 'b' ? 3 : 5); j++)
            send(j * 35, 240 - d * 263, 62 + (d === 1 ? 50 : 0), 'sweep', j === 1 ? 'petal' : 'spark', 0, d)
      }
      if (key === 't') {
        send(
          0,
          240 - dir * (83 + (a % 3) * 26),
          -40,
          'hold',
          index === 0 ? 'ripple' : scene.elite[(a + i) % 2],
          1,
        )
        for (let j = 0; j < 3; j++) send(24 + j * 43, 240 + dir * 127, -24, 'dive', basic)
      }
      if (key === 'w') {
        for (let j = 0; j < 4; j++)
          send(
            j * 42,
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
