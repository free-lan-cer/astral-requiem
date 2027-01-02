import { stages } from '../../data/stages'
import { difficulties, type Level } from '../../data/patterns'
import { Barrage, laserState } from '../combat/barrage'
import { cast, bossMotion } from '../combat/spells'
import { formationState } from '../combat/formations'
import { trialAt, trialClearance, trialRelease, type Trial } from '../combat/trials'
import { Enemy } from '../entities/enemy'
import { Player } from '../entities/player'
import { timeline } from '../stages/waves'
import { collide, HIT } from '../systems/collision'
import { pathDistance, trace } from '../combat/light'
import { Pool, Random, dist2, type Point } from './pool'
import type { Controls } from './input'

export interface Start {
  level: Level
  stage: number
  practice: boolean
  phase?: number
  score?: number
  bombs?: number
  power?: number
  seed?: number
}
export type State = 'road' | 'arrival' | 'boss' | 'collapse' | 'clear' | 'lost'
export type Sfx =
  | 'shots'
  | 'charge'
  | 'fire'
  | 'stream'
  | 'fade'
  | 'hurt'
  | 'burst'
  | 'shift'
  | 'cursor'
  | 'decide'
  | 'nova'
  | 'alert'
  | 'arc'
  | 'chime'
  | 'bloom'
export type Effect = Point & { kind: 'spark' | 'break' | 'hit' | 'cast' | 'burst'; power: number }
type Shot = Point & { guide: boolean; dx: number; dy: number; damage: number; bossDamage: number; volley: number }
export class World {
  readonly scene
  readonly d
  readonly rng
  readonly barrage
  trial?: Trial
  private resumeVolleysAt = 0
  readonly spawns
  readonly player
  readonly shots = new Pool<Shot>(() => ({ guide: false, x: 0, y: 0, dx: 0, dy: 0, damage: 0, bossDamage: 0, volley: 0 }))
  private lastFanHit = 0
  enemies: Enemy[] = []
  state: State = 'road'
  private bossStart?: number
  time = 0
  elapsed = 0
  index = 0
  phase = 0
  timer = 0
  score = 0
  kills = 0
  misses = 0
  bonus = 0
  paused = false
  lastSpecial = false
  lastCharge = false
  shake = 0
  flash = 0
  insufficient = 0
  defeated = 0
  boss = { x: 240, y: -80, hp: 0, max: 1, hit: 0 }
  sound: (id: Sfx) => void = () => {}
  effect: (event: Effect) => void = () => {}
  constructor(readonly start: Start) {
    this.rng = new Random(start.seed ?? 4573 + start.stage)
    this.d = difficulties[start.level]
    this.scene = stages[start.stage]
    this.spawns = timeline(this.scene, start.stage, start.level)
    this.player = this.spellPractice ? new Player(1, 0) : new Player(3, start.bombs)
    this.player.power = start.practice ? 100 : (start.power ?? 0)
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
  get spellPractice() {
    return this.start.practice && this.start.phase !== undefined
  }
  get musicSeconds() {
    return (this.time - (this.bossStart ?? 0)) / 60
  }
  get scenery() {
    const t = this.bossStart === undefined ? this.time / this.roadLength : 1
    const blend = (from: number, to: number) => {
      const x = Math.min(1, Math.max(0, (t - from) / (to - from)))
      return x * x * (3 - 2 * x)
    }
    return [blend(0.24, 0.44), blend(0.68, 0.96)]
  }
  get roadLength() {
    return this.scene.acts.length * 720
  }
  get spell() {
    return this.scene.phases[this.phase]
  }
  get finished() {
    return this.state === 'clear' || this.state === 'lost'
  }
  get finalStage() {
    return this.start.stage === stages.length - 1
  }
  get survival() {
    return this.start.level !== 'easy' && this.spell.motif === 'lastLight'
  }
  get exposed() {
    return (
      this.finalStage &&
      !this.survival &&
      this.phase === this.scene.phases.length - 1 &&
      this.state === 'boss' &&
      this.timer % 540 >= 355
    )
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
      power: this.player.power,
      bombs: Math.min(4, this.player.bombs + 1),
    }
  }
  pause(value: boolean) {
    if (this.finished) return
    this.paused = value
    this.player.charge = 0
    if (value) this.lastCharge = false
  }
  private fx(pos: Point, kind: Effect['kind'], power = 1) {
    this.effect({ x: pos.x, y: pos.y, kind, power })
  }
  private clearScreen() {
    this.trial = undefined
    this.resumeVolleysAt = 0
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
    if (!this.survival && this.boss.hp <= 0) {
      this.score += 10000
      this.defeated++
    }
    if (this.survival) this.score += 10000
    this.score +=
      25000 + this.phase * 5000 + Math.max(0, this.spell.seconds - Math.ceil(this.timer / 60)) * 250
    this.player.gain(12)
    this.player.strengthen(this.boss.hp <= 0 ? 3 : 1)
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
  private hazardChecks() {
    const p = this.player
    if (this.trial && this.trial.until <= 0 && trialClearance(this.trial.current, p) <= HIT) this.hurt()
    if (this.trial && this.trial.until <= trialRelease && this.trial.shots.some(s => collide(p, s, s.r))) this.hurt()
    for (const b of this.barrage.pool.live) {
      if (collide(p, b, b.r)) this.hurt()
    }
    const formation = this.barrage.formation
    if (formation && formationState(formation) === 'active') {
      const hit = formation.shots.some(shot => collide(p, shot, shot.r)) ||
        (!formation.projectile && formation.paths.some(path => pathDistance(p, path) <= HIT + 5))
      if (hit) this.hurt()
    }
    for (const l of this.barrage.lasers) {
      if (laserState(l) !== 'active') continue
      const distance = pathDistance(p, trace(l))
      if (distance <= HIT + 6) this.hurt()
    }
    if (this.state === 'boss' && collide(p, this.boss, 30)) this.hurt()
  }
  private weapons(input: Controls) {
    const p = this.player
    if (!this.spellPractice && input.special && !this.lastSpecial && p.fire(true)) {
      this.barrage.clear()
      this.sound('nova')
      this.shake = 14
      this.flash = 12
      this.fx(p, 'cast', 4)
    }
    this.lastSpecial = input.special
    if (input.charge && !this.lastCharge) {
      if (p.mana >= 100) {
        p.mana = 0
        for (const side of [-2, -1, 0, 1, 2]) {
          Object.assign(this.shots.get(), {
            x: p.x + side * 15, y: p.y - 12, dx: side * 3, dy: -9,
            damage: 150, bossDamage: 150, guide: true, volley: 0,
          })
        }
        this.sound('fire')
        this.fx(p, 'cast', 1)
      } else this.insufficient = 55
    }
    this.lastCharge = input.charge
    if (input.shoot && p.cool === 0) {
      this.sound('shots')
      p.cool = 5
      const tier = p.tier
      // At low power aim the central bolt once. Only focused shots steer in flight.
      const trackCore = this.state === 'boss' && tier < 2
      const lead = trackCore && !p.focus
        ? bossMotion(this.start.stage, this.phase, this.timer + Math.round((p.y - this.boss.y) / 16))
        : undefined
      // At tier one, the two focused satellites already contribute 13.75 per volley.
      const coreDamage = tier === 0 ? 28 : p.focus ? 16.25 : 30
      const fire = (lateral: number, damage: number, guide = false) => {
        const side = Math.sign(lateral)
        const offset = guide ? side * 32 : (p.focus ? 10 : 13) * lateral
        const aim = lead && !lateral
          ? Math.atan2(lead.x - p.x, p.y - 12 - lead.y)
          : 0
        Object.assign(this.shots.get(), {
          x: p.x + offset,
          y: p.y + (guide ? (Math.abs(lateral) === 1 ? 2 : 11) : -12),
          dx: guide ? side * (2 + Math.abs(lateral)) : p.focus ? 0 : lateral * 2.25 + 16 * Math.sin(aim),
          dy: guide ? -12 : -16 * Math.cos(aim),
          damage,
          bossDamage: trackCore && lateral === 0 ? coreDamage : damage * (guide ? 2.5 : 1.15),
          guide: guide || (p.focus && trackCore && lateral === 0),
          volley: !p.focus && tier >= 2 ? this.time : 0,
        })
      }
      fire(0, 14 + 2 * tier)
      for (const sign of [-1, 1]) {
        if (p.focus) {
          if (tier >= 1) fire(sign, 3 + tier * 0.5)
          if (tier >= 3) fire(sign * 2, 3)
          if (tier >= 1) fire(sign, 2 + tier * 0.75, true)
          if (tier >= 2) fire(sign * 2, 2 + tier * 0.25, true)
          continue
        }
        if (tier >= 1) fire(sign, 5 + tier)
        if (tier >= 2) fire(sign * 2, 5 + tier)
        if (tier === 4) fire(sign * 3, 9)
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
    const bossRadius = this.finalStage ? 53 : 39
    const paths = p.beamPaths
    const inBeam = (at: Point, r: number) => {
      if (!beam) return false
      if (beam.special) return dist2(p, at) <= (p.blastRadius + r) ** 2
      return paths.some(path => pathDistance(at, path) <= r + beam.width * 0.2)
    }
    if (inBeam(b, bossRadius) && bossOn && beam && !this.survival) {
      b.hp -= beam.damage * (this.exposed ? 2 : 1)
      b.hit = 4
      if (this.time % 3 === 0) this.fx(b, 'spark')
    }
    for (let i = this.shots.live.length - 1; i >= 0; i--) {
      const s = this.shots.live[i]
      if (s.guide) {
        let target: Point | undefined = bossOn ? b : undefined
        if (!bossOn) {
          for (const enemy of this.enemies) {
            if (enemy.hp <= 0 || enemy.x < 0 || enemy.x > 480) continue
            if (!target || dist2(s, enemy) < dist2(s, target)) target = enemy
          }
        }
        if (target) {
          const angle = Math.atan2(target.y - s.y, target.x - s.x)
          const current = Math.atan2(s.dy, s.dx)
          const delta = Math.atan2(Math.sin(angle - current), Math.cos(angle - current))
          const heading = current + Math.max(-0.19, Math.min(0.19, delta))
          const speed = s.damage >= 100 ? 10 : 14
          s.dx = Math.cos(heading) * speed
          s.dy = Math.sin(heading) * speed
        } else s.dx *= 0.88
      }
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
        if (!this.survival) {
          b.hp -= s.bossDamage * (s.damage >= 100 && this.exposed ? 2 : 1)
          // Award the primary impact once per spread, even on an outer hit.
          if (s.volley > this.lastFanHit) {
            this.lastFanHit = s.volley
            b.hp -= 30
          }
          b.hit = 3
        }
        used = true
      }
      if (used) {
        if (s.y >= 0 && s.damage >= 100) {
          this.fx(s, 'burst', 1.5)
          this.sound('bloom')
          this.shake = Math.max(this.shake, 2)
        } else if (s.y >= 0 && i % 2 === 0) this.fx(s, 'spark')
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
      p.strengthen([0.5, 2, 5, 0.25, 0.8][rank])
      p.gain([3, 10, 24, 4, 4][rank] * this.d.gain)
      if (rank === 2) {
        p.bombs = Math.min(5, p.bombs + 1)
        this.barrage.clear()
        this.flash = 6
      }
      this.score += [850, 3500, 16000, 1400, 1400][rank]
      this.sound(rank === 2 ? 'shift' : 'burst')
      this.fx(e, 'burst', rank === 2 ? 4 : rank === 1 ? 2 : 1)
    }
  }
  private summon = (x: number, y: number) => {
    if (this.enemies.filter(e => e.spawn.rank === 3).length >= 4) return
    this.enemies.push(
      new Enemy(
        {
          at: 0,
          x,
          y: Math.min(210, y),
          path: 'familiar',
          dir: x < 240 ? -1 : 1,
          pattern: this.scene.escort,
          rank: 3,
        },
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
      b.y += ((this.finalStage ? 164 : 137) - b.y) * 0.056
      b.x += (240 - b.x) * 0.06
      if (this.timer >= intro) {
        this.state = 'boss'
        this.timer = 0
      }
      return
    }
    if (this.state !== 'boss') return
    const t = this.timer
    const position = bossMotion(this.start.stage, this.phase, t)
    b.x = position.x
    b.y = position.y
    const trial = trialAt(this.spell.motif, this.start.level, t, this.player.x, this.trial)
    if (trial && !this.trial) this.clearScreen()
    this.trial = trial
    if (trial) {
      // Give the last moving boundary time to clear before a new aimed volley.
      this.resumeVolleysAt = t + 19
      if (trial.until === trial.warning) this.sound('chime')
      if (trial.until === 0) this.sound('arc')
      return
    }
    if (t >= this.resumeVolleysAt) cast(this.barrage, this.spell, t - 1, b, this.player, this.summon)
    if (this.barrage.formation?.age === 0) this.enemies.length = 0
  }
  step(input: Controls) {
    if (this.paused || this.finished) return
    this.time++
    this.elapsed++
    this.timer++
    for (const key of ['shake', 'flash', 'insufficient'] as const) if (this[key]) this[key]--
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
      if (this.state === 'road' && (this.time % 720 >= 450 || this.warning)) e.withdrawing = true
      if (e.move()) {
        this.enemies.splice(i, 1)
        continue
      }
      // Hold the fire clock outside the field or at point-blank range. Delay-zero
      // patterns used to spend their first volley before their owner even entered.
      if (e.withdrawing || e.x < 16 || e.x > 464 || dist2(e, this.player) <= 64 ** 2) continue
      const { pattern, rank } = e.spawn
      const spec = this.barrage.specs[pattern]
      const limit =
        rank === 2 || rank === 3
          ? spec.repeat
          : Math.min(
              spec.repeat,
              rank === 1 || this.start.level !== 'easy' ? 4 : 3,
            )
      const t = ++e.fireClock - 14
      if (t < 0 || t % spec.interval) continue
      this.barrage.cues.push({ x: e.x, y: e.y, age: 0, color: spec.color })
      this.barrage.emit(pattern, spec.delay + t, e, this.player, this.summon, true)
      if (t / spec.interval + 1 >= limit) e.withdrawing = true
    }
    this.barrage.advance(this.player)
    const formation = this.barrage.formation
    if (formation?.age === 1 || this.barrage.lasers.some(l => l.age === 1)) this.sound('chime')
    if (
      (formation && formation.age === formation.warning) ||
      this.barrage.lasers.some(l => l.age === l.warning)
    )
      this.sound(formation?.projectile && formation.age === formation.warning ? 'bloom' : 'arc')
    // Dissolve the remaining shots before the next formation enters.
    if (this.state === 'road' && this.time % 720 === 555) {
      for (const bullet of this.barrage.pool.live) bullet.life = Math.min(bullet.life, bullet.age + 30)
    }
    this.damage()
    // A trade on the very last tick is still a miss in single-spell practice.
    if (this.spellPractice) this.hazardChecks()
    if (
      this.state === 'boss' &&
      ((!this.survival && this.boss.hp <= 0) || this.timer >= this.spell.seconds * 60)
    )
      this.finishPhase()
    if (!this.spellPractice) this.hazardChecks()
  }
}
