// Measure from the first simulated frame to the result screen. Count a tick
// under the music playing at its start, including all entry and break effects.
import { writeFileSync } from 'node:fs'
import { stages } from '../src/data/stages'
import { World } from '../src/game/core/world'
import { controls } from '../src/game/core/input'

const ticks: Record<string, number> = {}
for (const stage of stages.keys()) {
  const w = new World({ stage, level: 'normal', practice: false })
  const idle = controls()
  w.player.invulnerable = 100000
  while (!w.finished && w.time < 100000) {
    const track = w.music
    ticks[track] = (ticks[track] ?? 0) + 1
    w.step(idle)
  }
  if (w.state !== 'clear' || w.defeated) throw Error('Timeout measurement failed at ' + stage)
}
const output = JSON.stringify(ticks, null, 2) + '\n'
if (process.argv.includes('--write')) writeFileSync('scripts/score.json', output)
console.log(output)
