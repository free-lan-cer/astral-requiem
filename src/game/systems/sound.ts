import type { Options } from '../../app/save'
import type { Sfx } from '../core/world'
import { asset } from '../../data/files'
const levels: Record<Sfx, number> = {
  shots: 0.077,
  charge: 0.48,
  fire: 0.8,
  stream: 0.2,
  fade: 0.42,
  hurt: 0.86,
  burst: 0.32,
  shift: 0.7,
  cursor: 0.35,
  decide: 0.53,
  nova: 0.88,
  alert: 0.74,
  chime: 0.43,
  arc: 0.72,
  bloom: 0.65,
}
export class Orchestra {
  private ctx?: AudioContext
  private effects?: GainNode
  private music?: HTMLAudioElement
  private loops = new Map<Sfx, { sound: AudioBufferSourceNode; gain: GainNode }>()
  private buffers = new Map<Sfx, AudioBuffer>()
  private last = new Map<Sfx, number>()
  private options: Options
  private track = ''
  private bus?: GainNode
  private node?: AudioBufferSourceNode
  private envelope?: GainNode
  private decoded?: AudioBuffer
  private pending?: { track: string; ready: Promise<AudioBuffer | null> }
  private generation = 0
  private offset?: number
  private mediaStarted = false
  private startedAt = 0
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
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -7
        limiter.knee.value = 5
        limiter.ratio.value = 14
        limiter.attack.value = 0.003
        limiter.release.value = 0.13
        limiter.connect(ctx.destination)
        this.bus = ctx.createGain()
        this.bus.connect(limiter)
        this.effects = ctx.createGain()
        this.effects.connect(limiter)
        this.apply(this.options)
        for (const name of Object.keys(levels) as Sfx[])
          fetch(asset('sfx/' + name + '.ogg'))
            .then(r => r.arrayBuffer())
            .then(b => ctx.decodeAudioData(b))
            .then(b => this.buffers.set(name, b))
            .catch(() => {})
      }
      if (!this.track) this.load('title', true)
    }
    if (this.ctx?.state === 'suspended' && !this.stopped) void this.ctx.resume().catch(() => {})
    this.resumeIfAllowed()
  }
  apply(opts: Options) {
    this.options = opts
    if (this.effects)
      this.effects.gain.setTargetAtTime(opts.sfx * 0.008, this.effects.context.currentTime, 0.012)
    if (this.bus) this.bus.gain.setTargetAtTime(opts.bgm * 0.008, this.bus.context.currentTime, 0.012)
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
      void a.play().catch(error => {
        if (error.name !== 'AbortError') console.warn('Music playback failed', this.track, error)
      })
  }
  private stopSource() {
    if (this.node) {
      const source = this.node,
        gain = this.envelope!,
        now = source.context.currentTime
      this.offset = Math.max(0, now - this.startedAt)
      gain.gain.cancelScheduledValues(now)
      gain.gain.setTargetAtTime(0, now, 0.002)
      source.onended = () => {
        source.disconnect()
        gain.disconnect()
      }
      source.stop(now + 0.012)
      this.node = undefined
      this.envelope = undefined
    }
  }
  // Title, ending and music-room previews can loop indefinitely.
  play(track: string) {
    ++this.generation
    this.stopSource()
    this.decoded = undefined
    this.pending = undefined
    if (track !== this.track || !this.music?.loop) this.load(track, true)
    this.awaitingFrame = false
    this.pause(false)
  }
  // Decode the next cue ahead of the warning. It starts on the context
  // unlocked at the title screen, with no new play gesture at the boss.
  preload(track: string) {
    if (this.pending?.track === track) return
    const ctx = this.ctx
    const ready = ctx
      ? fetch(asset('bgm/' + track + '.ogg'))
          .then(r => {
            if (!r.ok) throw Error(track + ' ' + r.status)
            return r.arrayBuffer()
          })
          .then(bytes => ctx.decodeAudioData(bytes))
          .catch(error => {
            console.warn('Using media fallback', track, error)
            return null
          })
      : Promise.resolve(null)
    this.pending = { track, ready }
  }
  prepareBattle(track: string) {
    this.stopSource()
    this.music?.pause()
    this.offset = undefined
    this.mediaStarted = false
    this.music = undefined
    this.track = track
    this.decoded = undefined
    this.stopped = false
    if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {})
    this.awaitingFrame = true
    this.preload(track)
    const request = this.pending!
    // A preload for the next section must never invalidate the current decode.
    this.pending = undefined
    const generation = ++this.generation
    request.ready.then(buffer => {
      if (generation !== this.generation) return
      if (buffer) this.decoded = buffer
      else this.load(track, false)
    })
  }
  syncBattle(track: string, seconds: number) {
    if (this.stopped) return
    if (track !== this.track || this.music?.loop) this.prepareBattle(track)
    this.awaitingFrame = false
    const ctx = this.ctx,
      buffer = this.decoded
    // The audio clock owns playback once a cue has begun. A slow render
    // frame must not rewind the track or repeatedly restart an Ogg decoder.
    if (buffer && ctx && this.bus) {
      if (this.node || ctx.state !== 'running') return
      const offset = this.offset ?? seconds
      if (offset >= buffer.duration) return
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const envelope = (this.envelope = ctx.createGain())
      envelope.gain.value = 0
      envelope.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.012)
      source.connect(envelope).connect(this.bus)
      this.startedAt = ctx.currentTime - offset
      source.start(0, offset)
      this.node = source
    } else if (this.music && !this.mediaStarted) {
      const a = this.music
      if (a.readyState < 1) return
      this.mediaStarted = true
      if (seconds > 0 && seconds < a.duration) a.currentTime = seconds
      this.resumeIfAllowed()
    }
  }
  pause(value: boolean) {
    this.stopped = value
    if (value) {
      this.stopSource()
      this.music?.pause()
      this.loop('stream', false)
      this.loop('charge', false)
    } else {
      if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {})
      this.resumeIfAllowed()
    }
  }
  effect = (name: Sfx, loop = false) => {
    const ctx = this.ctx,
      buffer = this.buffers.get(name)
    if (!ctx || ctx.state !== 'running' || !this.effects || !buffer || this.options.sfx === 0) return
    if (
      !loop &&
      ctx.currentTime - (this.last.get(name) ?? -1) <
        (name === 'shots' ? 0.105 : name === 'burst' ? 0.09 : 0.048)
    )
      return
    this.last.set(name, ctx.currentTime)
    const sound = ctx.createBufferSource(),
      gain = ctx.createGain()
    sound.buffer = buffer
    sound.loop = loop
    if (loop) {
      gain.gain.value = 0
      gain.gain.linearRampToValueAtTime(levels[name], ctx.currentTime + 0.015)
    } else gain.gain.value = levels[name]
    sound.connect(gain).connect(this.effects)
    sound.start()
    if (loop || name === 'charge') {
      this.loops.set(name, { sound, gain })
      sound.onended = () => {
        if (this.loops.get(name)?.sound === sound) this.loops.delete(name)
      }
    }
  }
  loop(name: Sfx, active: boolean) {
    if (active && !this.loops.has(name)) this.effect(name, true)
    if (!active && this.loops.has(name)) {
      const { sound, gain } = this.loops.get(name)!
      const now = sound.context.currentTime
      gain.gain.cancelScheduledValues(now)
      gain.gain.setTargetAtTime(0, now, 0.005)
      sound.stop(now + 0.03)
      this.loops.delete(name)
    }
  }
  get progress() {
    const a = this.music
    return { at: a?.currentTime || 0, total: a?.duration || 0 }
  }
}
