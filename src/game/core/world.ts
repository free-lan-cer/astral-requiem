import { stages } from '../../data/stages'
import { difficulties, type Level } from '../../data/patterns'
import { Barrage, laserState } from '../combat/barrage'
import { Enemy } from '../entities/enemy'
import { Player } from '../entities/player'
import { timeline } from '../stages/waves'
import { collide, graze, rayDistance, HIT, GRAZE } from '../systems/collision'
import { Pool, Random, dist2, type Point } from './pool'
import type { Controls } from './input'

export interface Start {
  level: Level
  stage: number
  practice: boolean
  phase?: number
  score?: number
  lives?: number
  bombs?: number
  seed?: number
}
export type State = 'road' | 'arrival' | 'boss' | 'collapse' | 'clear' | 'lost'
export type Sfx =
  | 'shots'
  | 'charge'
  | 'fire'
  | 'stream'
  | 'fade'
  | 'graze'
  | 'hurt'
  | 'burst'
  | 'shift'
  | 'cursor'
  | 'decide'
  | 'nova'
  | 'alert'
export type Effect = Point & { kind: 'spark' | 'break' | 'graze' | 'hit' | 'cast' | 'burst'; power: number }
type Shot = Point & { dx: number; dy: number; damage: number }
export class World {
  readonly scene
  readonly d
  readonly rng
  readonly barrage
  readonly spawns
  readonly player
  readonly shots = new Pool<Shot>(() => ({ x: 0, y: 0, dx: 0, dy: 0, damage: 0 }))
  enemies: Enemy[] = []
  state: State = 'road'
  private bossStart?: number
  time = 0
  elapsed = 0
  index = 0
  phase = 0
  timer = 0
  score = 0
  grazes = 0
  kills = 0
  misses = 0
  bonus = 0
  paused = false
  lastSpecial = false
  shake = 0
  flash = 0
  grazeFlash = 0
  insufficient = 0
  defeated = 0
  boss = { x: 240, y: -80, hp: 0, max: 1, hit: 0 }
  sound: (id: Sfx) => void = () => {}
  effect: (event: Effect) => void = () => {}
  constructor(readonly start: Start) {
    this.rng = new Random(start.seed ?? 4573 + start.stage)
    this.d = difficulties[start.level]
    this.scene = stages[start.stage]
    this.spawns = timeline(this.scene, start.stage)
    this.player = new Player(start.lives ?? this.d.lives, start.bombs)
    this.score = start.score ?? 0
    this.barrage = new Barrage(start.level, this.rng)
    if (start.phase !== undefined) {
      this.player.mana = 100
      this.begin(start.phase)
    }
  }
  get music() {
    return (this.bossStart === undefined ? 'road' : 'witch') + (this.start.stage + 1)
  }
  get musicSeconds() {
    return (this.time - (this.bossStart ?? 0)) / 60
  }
  get roadLength() {
    return this.scene.acts.length * 1800
  }
  get spell() {
    return this.scene.phases[this.phase]
  }
  get finished() {
    return this.state === 'clear' || this.state === 'lost'
  }
  get exposed() {
    return this.start.stage === 5 && this.phase === 3 && this.state === 'boss' && this.timer % 540 >= 355
  }
  get warning() {
    return this.state === 'road' && this.time >= this.roadLength - 240
  }
  next(): Start {
    return {
      stage: this.start.stage + 1,
      level: this.start.level,
      practice: false,
      score: this.score,
      lives: Math.min(this.d.lives + 2, this.player.lives + 1),
      bombs: Math.min(4, this.player.bombs + 1),
    }
  }
  pause(value: boolean) {
    if (this.finished) return
    this.paused = value
    this.player.charge = 0
  }
  private fx(pos: Point, kind: Effect['kind'], power = 1) {
    this.effect({ x: pos.x, y: pos.y, kind, power })
  }
  private clearScreen() {
    this.barrage.clear()
    for (const e of this.enemies) this.fx(e, 'burst')
    this.enemies.length = 0
  }
  begin(phase: number) {
    this.bossStart ??= this.time
    this.clearScreen()
    this.phase = phase
    this.state = 'arrival'
    this.timer = 0
    this.boss.hp = this.boss.max = Math.round(this.spell.hp * this.d.hp)
    this.player.beam = null
    this.player.charge = 0
    if (phase > 0) {
      this.sound('shift')
      this.flash = 9
      this.shake = 9
      this.fx(this.boss, 'break', 2)
    }
  }
  private finishPhase() {
    if (this.boss.hp <= 0) {
      this.score += 10000
      this.defeated++
    }
    this.score +=
      25000 + this.phase * 5000 + Math.max(0, this.spell.seconds - Math.ceil(this.timer / 60)) * 250
    this.player.gain(19)
    if (this.phase < this.scene.phases.length - 1 && this.start.phase === undefined)
      this.begin(this.phase + 1)
    else {
      this.clearScreen()
      this.sound('nova')
      this.state = 'collapse'
      this.timer = 0
      this.shake = 22
      this.flash = 15
      this.player.beam = null
      this.fx(this.boss, 'break', 5)
      this.bonus = this.misses === 0 ? 50000 : 0
      this.score += this.bonus
    }
  }
  private hurt() {
    if (!this.player.hit()) return
    this.misses++
    this.sound('hurt')
    this.shake = 13
    this.flash = 8
    this.fx(this.player, 'hit', 3)
    if (!this.player.lives) this.state = 'lost'
  }
  private skim() {
    this.grazes++
    this.score += 160
    this.player.gain(2.3 * this.d.gain)
    this.grazeFlash = 17
    this.fx(this.player, 'graze')
    this.sound('graze')
  }
  private hazardChecks() {
    const p = this.player
    for (const b of this.barrage.pool.live) {
      if (collide(p, b, b.r)) this.hurt()
      else if (graze(p, b, b.r)) this.skim()
    }
    for (const l of this.barrage.lasers) {
      if (laserState(l) !== 'active') continue
      const distance = rayDistance(p, l, l.angle)
      if (distance <= HIT + 6) this.hurt()
      else if (!l.grazed && distance <= GRAZE + 6) {
        this.skim()
        l.grazed = true
      }
    }
    for (const e of this.enemies) if (collide(p, e, e.r * 0.8)) this.hurt()
    if (this.state === 'boss' && collide(p, this.boss, 30)) this.hurt()
  }
  private weapons(input: Controls) {
    const p = this.player
    if (input.special && !this.lastSpecial && p.fire(true)) {
      this.barrage.clear()
      this.sound('nova')
      this.shake = 14
      this.flash = 12
      this.fx(p, 'cast', 4)
    }
    this.lastSpecial = input.special
    if (input.charge && !p.beam) {
      if (!p.charge) this.sound('charge')
      p.charge = Math.min(90, p.charge + 1)
    } else if (p.charge) {
      if (p.fire()) {
        this.shake = 10
        this.sound('fire')
        this.fx(p, 'cast', 2)
      } else {
        this.insufficient = 55
        p.charge = 0
      }
    }
    if (input.shoot && p.cool === 0) {
      this.sound('shots')
      p.cool = 5
      for (const dir of [-1, 1]) {
        Object.assign(this.shots.get(), { x: p.x + dir * 6, y: p.y - 10, dx: 0, dy: -13, damage: 5 })
        Object.assign(this.shots.get(), {
          x: p.x + dir * (p.focus ? 11 : 21),
          y: p.y,
          dx: dir * (p.focus ? 0.09 : 2.5),
          dy: -12,
          damage: 3,
        })
      }
    }
    if (p.beam?.time === 1) this.sound('fade')
    if (p.beam?.special && p.beam.time > 72) this.barrage.clear()
  }
  private damage() {
    const p = this.player,
      beam = p.beam
    const bossOn = this.state === 'boss'
    const b = this.boss
    const bossRadius = this.start.stage === 5 ? 53 : 39
    const inBeam = (at: Point, r: number) =>
      beam && at.y < p.y + r && Math.abs(at.x - p.x) < beam.width * 0.5 + r
    if (inBeam(b, bossRadius) && bossOn && beam) {
      b.hp -= beam.damage * (this.exposed ? 2.7 : 1)
      b.hit = 4
      if (this.time % 3 === 0) this.fx(b, 'spark')
    }
    for (let i = this.shots.live.length - 1; i >= 0; i--) {
      const s = this.shots.live[i]
      s.x += s.dx
      s.y += s.dy
      let used = s.y < -20 || s.x < -15 || s.x > 495
      if (!used)
        for (const e of this.enemies) {
          if (e.hp > 0 && dist2(e, s) <= (e.r + 6) ** 2) {
            e.hp -= s.damage
            used = true
            break
          }
        }
      if (!used && bossOn && dist2(s, b) <= (bossRadius + 5) ** 2) {
        b.hp -= s.damage
        b.hit = 3
        used = true
      }
      if (used) {
        if (s.y >= 0 && i % 2 === 0) this.fx(s, 'spark')
        this.shots.remove(i)
      }
    }
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i],
        rank = e.spawn.rank
      if (beam && inBeam(e, e.r)) e.hp -= beam.damage
      if (e.hp > 0) continue
      this.enemies.splice(i, 1)
      this.kills++
      p.gain([5, 14, 34, 6][rank] * this.d.gain)
      if (rank === 2) {
        p.bombs = Math.min(5, p.bombs + 1)
        this.barrage.clear()
        this.flash = 6
      }
      this.score += [850, 3500, 16000, 1400][rank]
      this.sound(rank === 2 ? 'shift' : 'burst')
      this.fx(e, 'burst', rank === 2 ? 4 : rank === 1 ? 2 : 1)
    }
  }
  private summon = (x: number, y: number) => {
    if (this.enemies.filter(e => e.spawn.rank === 3).length >= 4) return
    this.enemies.push(
      new Enemy(
        { at: 0, x, y, path: 'familiar', dir: 1, pattern: 'petal', rank: 3 },
        this.start.stage,
        this.d.hp,
      ),
    )
  }
  private wave() {
    if (this.time === this.roadLength - 240) this.sound('alert')
    if (this.time >= this.roadLength) {
      this.begin(0)
      return
    }
    while (this.index < this.spawns.length && this.spawns[this.index].at <= this.time) {
      this.enemies.push(new Enemy(this.spawns[this.index++], this.start.stage, this.d.hp))
    }
  }
  private bossTick() {
    const b = this.boss
    if (this.state === 'arrival') {
      const intro = this.phase === 0 ? 170 : 96
      b.y += ((this.start.stage === 5 ? 164 : 137) - b.y) * 0.056
      b.x += (240 - b.x) * 0.06
      if (this.timer >= intro) {
        this.state = 'boss'
        this.timer = 0
      }
      return
    }
    if (this.state !== 'boss') return
    const t = this.timer
    b.x = 240 + Math.sin(t * 0.011 + this.phase * 0.6) * Math.min(1, t / 110) * (88 + this.start.stage * 6)
    b.y = (this.start.stage === 5 ? 164 : 137) + Math.sin(t * 0.022) * 16
    const part = Math.floor(t / 720)
    let set = part % 2 === 0 ? this.spell.attacks : this.spell.variation
    if (this.start.level === 'easy' && set.length > 2) set = set.slice(0, 2)
    for (const key of set) this.barrage.emit(key, t % 720, b, this.player, this.summon)
    if (this.start.level === 'hard' && this.spell.hard)
      this.barrage.emit(this.spell.hard, t % 720, b, this.player, this.summon)
  }
  step(input: Controls) {
    if (this.paused || this.finished) return
    this.time++
    this.elapsed++
    this.timer++
    for (const key of ['shake', 'flash', 'grazeFlash', 'insufficient'] as const) if (this[key]) this[key]--
    if (this.boss.hit) this.boss.hit--
    if (this.state === 'collapse') {
      if (this.timer < 80 && this.timer % 9 === 0)
        this.fx(
          { x: this.boss.x + this.rng.next() * 135 - 67, y: this.boss.y + this.rng.next() * 92 - 46 },
          'break',
          2,
        )
      if (this.timer >= 124) this.state = 'clear'
      return
    }
    this.player.move(input)
    this.weapons(input)
    if (this.state === 'road') this.wave()
    else this.bossTick()
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]
      if (e.move()) {
        this.enemies.splice(i, 1)
        continue
      }
      if (e.y > 0 && e.y < 390 && dist2(e, this.player) > 64 ** 2) {
        this.barrage.emit(e.spawn.pattern, e.age, e, this.player, this.summon)
        if (e.spawn.rank === 2) this.barrage.emit('gaze', e.age, e, this.player, this.summon)
      }
    }
    this.barrage.advance(this.player)
    this.damage()
    if (this.state === 'boss' && (this.boss.hp <= 0 || this.timer >= this.spell.seconds * 60))
      this.finishPhase()
    this.hazardChecks()
  }
}
