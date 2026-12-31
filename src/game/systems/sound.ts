import type { Options } from '../../app/save'
import type { Sfx } from '../core/world'
import { asset } from '../../data/files'
const levels: Record<Sfx, number> = {
  shots: 0.14,
  charge: 0.48,
  fire: 0.8,
  stream: 0.32,
  fade: 0.42,
  graze: 0.3,
  hurt: 0.86,
  burst: 0.32,
  shift: 0.7,
  cursor: 0.35,
  decide: 0.53,
  nova: 0.88,
  alert: 0.74,
}
export class Orchestra {
  private ctx?: AudioContext
  private effects?: GainNode
  private music?: HTMLAudioElement
  private loops = new Map<Sfx, AudioBufferSourceNode>()
  private buffers = new Map<Sfx, AudioBuffer>()
  private last = new Map<Sfx, number>()
  private options: Options
  private track = ''
  private awaitingFrame = false
  private stopped = false
  private unlocked = false
  constructor(options: Options) {
    this.options = options
  }
  unlock = () => {
    if (!this.unlocked) {
      this.unlocked = true
      if (window.AudioContext) {
        const ctx = (this.ctx = new AudioContext())
        this.effects = ctx.createGain()
        this.effects.connect(ctx.destination)
        this.apply(this.options)
        for (const name of Object.keys(levels) as Sfx[])
          fetch(asset('sfx/' + name + '.ogg'))
            .then(r => r.arrayBuffer())
            .then(b => ctx.decodeAudioData(b))
            .then(b => this.buffers.set(name, b))
            .catch(() => {})
      }
      if (!this.music) this.load('title', true)
    }
    if (this.ctx?.state === 'suspended' && !this.stopped) void this.ctx.resume().catch(() => {})
    this.resumeIfAllowed()
  }
  apply(opts: Options) {
    this.options = opts
    if (this.effects) this.effects.gain.value = opts.sfx * 0.01
    if (this.music) this.music.volume = opts.bgm * 0.008
  }
  private load(track: string, loop: boolean) {
    this.music?.pause()
    this.track = track
    const a = (this.music = new Audio(asset('bgm/' + track + '.ogg')))
    a.loop = loop
    a.preload = 'auto'
    this.apply(this.options)
  }
  private resumeIfAllowed() {
    const a = this.music
    if (this.unlocked && !this.stopped && !this.awaitingFrame && a?.paused && !a.ended)
      void a.play().catch(() => {})
  }
  // Title, ending and music-room previews can loop indefinitely.
  play(track: string) {
    if (track !== this.track || !this.music?.loop) this.load(track, true)
    this.awaitingFrame = false
    this.pause(false)
  }
  prepareBattle(track: string) {
    this.awaitingFrame = true
    this.stopped = false
    this.load(track, false)
  }
  syncBattle(track: string, seconds: number) {
    if (this.stopped) return
    if (this.track !== track || this.music?.loop) this.prepareBattle(track)
    if (this.awaitingFrame) {
      this.awaitingFrame = false
      this.resumeIfAllowed()
    }
    // Keep the one-shot score on simulation time after a long frame or a
    // slow load. Never seek during a pause or when merely switching phases.
    const a = this.music
    if (
      a &&
      a.readyState >= 1 &&
      !a.seeking &&
      seconds < a.duration &&
      Math.abs(a.currentTime - seconds) > 0.25
    ) {
      const ended = a.ended
      a.currentTime = seconds
      if (ended) this.resumeIfAllowed()
    }
  }
  pause(value: boolean) {
    this.stopped = value
    if (value) {
      this.music?.pause()
      this.loop('stream', false)
      this.loop('charge', false)
    } else this.resumeIfAllowed()
  }
  effect = (name: Sfx, loop = false) => {
    const ctx = this.ctx,
      buffer = this.buffers.get(name)
    if (!ctx || !this.effects || !buffer || this.options.sfx === 0) return
    if (!loop && ctx.currentTime - (this.last.get(name) ?? -1) < (name === 'burst' ? 0.069 : 0.048)) return
    this.last.set(name, ctx.currentTime)
    const sound = ctx.createBufferSource(),
      gain = ctx.createGain()
    sound.buffer = buffer
    sound.loop = loop
    gain.gain.value = levels[name]
    sound.connect(gain).connect(this.effects)
    sound.start()
    if (loop || name === 'charge') this.loops.set(name, sound)
  }
  loop(name: Sfx, active: boolean) {
    if (active && !this.loops.has(name)) this.effect(name, true)
    if (!active && this.loops.has(name)) {
      this.loops.get(name)?.stop()
      this.loops.delete(name)
    }
  }
  get progress() {
    const a = this.music
    return { at: a?.currentTime || 0, total: a?.duration || 0 }
  }
}
