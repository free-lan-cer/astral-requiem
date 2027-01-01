export const difficulties = {
  easy: {
    label: '쉬움',
    density: 1,
    speed: 0.9,
    hp: 0.93,
    lives: 3,
    gain: 1.3,
    cap: 950,
    minInterval: 11,
  },
  normal: {
    label: '보통',
    density: 1.18,
    speed: 1,
    hp: 1,
    lives: 3,
    gain: 1,
    cap: 1500,
    minInterval: 8,
  },
  hard: {
    label: '어려움',
    density: 1.36,
    speed: 1.11,
    hp: 1.03,
    lives: 3,
    gain: 0.85,
    cap: 2100,
    minInterval: 5,
  },
}
export type Level = keyof typeof difficulties
export const levels = Object.keys(difficulties) as Level[]
export const modes = [
  'line',
  'aim',
  'fan',
  'ring',
  'rings',
  'spiral',
  'reverse',
  'cross',
  'wave',
  'accel',
  'stop',
  'split',
  'orbit',
  'laser',
  'summon',
  'rain',
  'bend',
  'bounce',
  'petals',
  'sine',
  'spiralFan',
  'lens',
  'twin',
  'dialFace',
  'needles',
  'arcLight',
  'plait',
] as const
export const types = ['orb', 'pearl', 'needle', 'heart'] as const
export type Mode = (typeof modes)[number]
export type Form = (typeof types)[number]
export type Pattern = {
  mode: Mode
  interval: number
  count: number
  speed: number
  angle: number
  turn: number
  spread: number
  delay: number
  repeat: number
  lifetime: number
  accel: number
  aim: boolean
  form: Form
  color: number
  side: number
  warning: number
  active: number
}

// Units: simulation ticks (60 Hz), degrees, pixels/second and pixels/second².
function p(
  mode: Mode,
  interval: number,
  count: number,
  speed: number,
  color: number,
  opts: Partial<Pattern> = {},
): Pattern {
  return {
    mode,
    interval,
    count,
    speed,
    color,
    angle: 90,
    turn: 0,
    spread: 50,
    delay: 0,
    repeat: 512,
    lifetime: 570,
    accel: 0,
    aim: mode === 'aim' || mode === 'fan',
    form: 'orb',
    side: 0,
    warning: 84,
    active: 36,
    ...opts,
  }
}
export const patterns = {
  // Flank shots and the eight distinct guardian barrages.
  blink: p('fan', 59, 4, 151, 3, { delay: 36, spread: 53, form: 'heart' }),
  iceDust: p('bounce', 68, 4, 161, 2, { delay: 33, spread: 95, form: 'needle' }),
  quartz: p('stop', 78, 9, 135, 1, { delay: 35, turn: 15 }),
  stitch: p('plait', 45, 4, 141, 3, { delay: 33, spread: 66, form: 'needle' }),
  novaDust: p('accel', 64, 9, 96, 1, { delay: 36, turn: 23, accel: 48 }),
  coral: p('sine', 62, 5, 147, 2, { delay: 38, spread: 86 }),
  coals: p('bend', 54, 9, 127, 0, { delay: 40, turn: -13 }),
  blackout: p('fan', 54, 5, 178, 2, { delay: 36, spread: 77, form: 'pearl' }),
  watcher: p('lens', 50, 19, 124, 0, { delay: 44, turn: 11 }),
  iceCrown: p('twin', 55, 6, 144, 2, { side: 64, spread: 81, delay: 40, form: 'needle' }),
  flywheel: p('dialFace', 49, 12, 110, 1, { turn: 17, delay: 42 }),
  puppeteer: p('plait', 34, 8, 132, 0, { spread: 119, delay: 40 }),
  rainbow: p('arcLight', 35, 9, 158, 1, { turn: 21, delay: 44, spread: 108 }),
  riptide: p('sine', 43, 10, 160, 2, { delay: 41, spread: 128, form: 'needle' }),
  furnace: p('petals', 54, 24, 150, 1, { delay: 40, turn: 11 }),
  singularity: p('orbit', 54, 19, 148, 0, { delay: 42, turn: 19 }),
  // One signature per spell. These clocks do not reset on section changes.
  irisOpen: p('lens', 56, 24, 120, 3, { delay: 25, turn: 8 }),
  lashSpiral: p('bend', 44, 12, 118, 0, { turn: 17, form: 'needle' }),
  blindspot: p('arcLight', 43, 8, 164, 3, { spread: 92, turn: 12 }),
  twoWay: p('twin', 52, 6, 149, 2, { side: 111, spread: 89, form: 'needle' }),
  twinRays: p('laser', 170, 2, 0, 2, { side: 132, spread: 31, warning: 86, active: 27 }),
  fracture: p('bounce', 42, 8, 158, 1, { spread: 128, form: 'needle' }),
  stopHand: p('dialFace', 48, 12, 121, 1, { turn: 5, form: 'needle' }),
  escapement: p('stop', 62, 18, 139, 0, { turn: -13 }),
  toll: p('rings', 80, 17, 136, 1, { turn: 19 }),
  applause: p('twin', 38, 6, 142, 3, { side: 142, spread: 82, form: 'heart' }),
  redThread: p('needles', 37, 8, 148, 0, { turn: 22, form: 'needle' }),
  solo: p('petals', 44, 18, 156, 3, { turn: 16, form: 'heart' }),
  firefall: p('rain', 26, 5, 167, 0, { angle: 73, form: 'needle' }),
  brokenHalo: p('split', 78, 10, 134, 1, { turn: 23 }),
  twinStars: p('twin', 53, 6, 148, 2, { side: 88, spread: 84, form: 'pearl' }),
  current: p('wave', 29, 7, 154, 2, { spread: 118, turn: 24 }),
  backwash: p('sine', 39, 9, 133, 3, { spread: 122, form: 'pearl' }),
  drowned: p('bend', 48, 18, 135, 2, { turn: 16 }),
  fireWing: p('arcLight', 34, 10, 144, 0, { turn: 18, spread: 119 }),
  goldRing: p('rings', 70, 17, 132, 1, { turn: 9 }),
  rebirth: p('plait', 30, 8, 143, 0, { spread: 125, form: 'needle' }),
  inverted: p('lens', 52, 26, 145, 1, { turn: -11, form: 'needle' }),
  fracturedSky: p('needles', 39, 9, 163, 0, { turn: 13, form: 'needle' }),
  eventHorizon: p('orbit', 52, 18, 151, 3, { turn: 17 }),
  lastLight: p('petals', 43, 26, 142, 1, { turn: 17, form: 'needle' }),
  teardrop: p('fan', 59, 5, 128, 3, { aim: true, spread: 36, form: 'pearl' }),
  hall: p('bounce', 74, 6, 141, 2, { spread: 95, form: 'needle' }),
  rewind: p('dialFace', 68, 12, 117, 1, { turn: -15, form: 'needle' }),
  crossbar: p('cross', 70, 5, 138, 0, { side: 120, spread: 74 }),
  constellation: p('laser', 160, 2, 0, 1, { warning: 96, active: 25, spread: 46 }),
  jellying: p('sine', 58, 6, 122, 2, { spread: 110, form: 'pearl' }),
  crescent: p('twin', 65, 6, 125, 0, { side: 122, spread: 75, form: 'needle' }),
  rift: p('needles', 70, 8, 140, 3, { form: 'needle' }),
  // Short volleys are fired on entry. Long volleys belong to named spells.
  wink: p('fan', 61, 3, 138, 0, { delay: 32, spread: 38, repeat: 2 }),
  irisRain: p('line', 49, 4, 142, 2, { spread: 54, delay: 42, form: 'needle', repeat: 2 }),
  irisCurve: p('bend', 91, 7, 118, 3, { delay: 40, turn: 12, repeat: 2 }),
  retina: p('petals', 71, 21, 115, 3, { turn: 13, form: 'heart', delay: 25 }),
  iceFan: p('fan', 74, 4, 151, 2, { delay: 30, spread: 58, form: 'needle', repeat: 2 }),
  shimmer: p('bounce', 85, 3, 139, 1, { delay: 40, spread: 90, repeat: 2 }),
  icePin: p('line', 51, 3, 163, 2, { delay: 28, spread: 36, repeat: 3, form: 'needle' }),
  refraction: p('bounce', 68, 6, 144, 2, { delay: 44, spread: 124, form: 'needle' }),
  minute: p('stop', 99, 8, 135, 1, { delay: 32, turn: 15, repeat: 1 }),
  spring: p('fan', 69, 4, 157, 1, { spread: 66, delay: 38, repeat: 2, form: 'needle' }),
  ratchet: p('stop', 84, 20, 129, 0, { delay: 25, turn: 18 }),
  bows: p('sine', 78, 4, 148, 3, { spread: 62, delay: 31, repeat: 2, form: 'heart' }),
  marionette: p('split', 94, 4, 119, 3, { delay: 43, turn: 33, repeat: 1 }),
  darts: p('fan', 51, 3, 181, 0, { spread: 44, delay: 41, repeat: 2, form: 'needle' }),
  curtain: p('sine', 59, 9, 132, 3, { spread: 115, delay: 25, form: 'heart' }),
  meteor: p('line', 55, 4, 119, 1, { accel: 42, delay: 38, form: 'needle', repeat: 2 }),
  feather: p('bend', 64, 7, 126, 2, { turn: -12, delay: 31, form: 'needle', repeat: 2 }),
  lance: p('fan', 64, 3, 172, 1, { spread: 32, delay: 39, form: 'pearl', repeat: 2 }),
  aurora: p('rain', 37, 6, 158, 2, { angle: 83, delay: 20, form: 'needle' }),
  foam: p('sine', 60, 3, 142, 2, { spread: 51, delay: 37, repeat: 2 }),
  spray: p('fan', 66, 5, 164, 1, { spread: 81, delay: 34, form: 'needle' }),
  nautilus: p('orbit', 82, 7, 128, 2, { turn: 16, delay: 29, repeat: 2 }),
  tide: p('wave', 34, 6, 139, 2, { turn: 32, spread: 96, delay: 37 }),
  surf: p('sine', 48, 10, 134, 1, { spread: 124, form: 'needle', delay: 20 }),
  whirl: p('bend', 38, 14, 132, 2, { turn: 19, form: 'pearl' }),
  undertow: p('spiralFan', 27, 6, 151, 3, { turn: 16, spread: 56, delay: 54 }),
  maelstrom: p('orbit', 43, 19, 132, 2, { turn: 16 }),
  floodlight: p('laser', 132, 3, 0, 2, { aim: true, spread: 68, warning: 64, active: 31 }),
  deep: p('cross', 74, 6, 143, 2, { delay: 23, side: 118, spread: 70 }),
  willow: p('bend', 80, 8, 139, 0, { turn: 9, delay: 34, form: 'needle', repeat: 2 }),
  torch: p('fan', 49, 5, 178, 1, { spread: 63, delay: 34, form: 'needle' }),
  cinder: p('accel', 94, 7, 83, 0, { accel: 56, delay: 36, repeat: 2 }),
  plume: p('spiralFan', 33, 7, 138, 0, { spread: 75, turn: -19, delay: 30 }),
  lantern: p('split', 85, 10, 113, 1, { turn: 18, form: 'pearl', delay: 44 }),
  pyre: p('reverse', 18, 8, 152, 0, { turn: -10, form: 'needle' }),
  corona: p('laser', 127, 2, 0, 1, { spread: 49, side: 84, warning: 65, active: 30 }),
  sunburst: p('petals', 47, 27, 148, 0, { turn: 8 }),
  equinox: p('spiral', 17, 8, 129, 1, { turn: 13, form: 'needle' }),
  embers: p('accel', 61, 18, 68, 1, { turn: 15, accel: 63, delay: 18 }),
  blight: p('stop', 75, 9, 155, 3, { delay: 36, repeat: 2 }),
  coal: p('fan', 52, 5, 179, 0, { spread: 73, delay: 42, form: 'needle', repeat: 2 }),
  abyssal: p('spiralFan', 52, 4, 144, 2, { spread: 72, delay: 29, turn: 31, repeat: 3 }),
  umbra: p('petals', 62, 32, 141, 3, { turn: -9, form: 'needle', delay: 29 }),
  spark: p('aim', 130, 1, 107, 0, { delay: 72, repeat: 2 }),
  drop: p('line', 80, 1, 123, 1, { delay: 50, repeat: 3, form: 'needle' }),
  petal: p('fan', 69, 4, 134, 3, { spread: 49, delay: 60, repeat: 2 }),
  ripple: p('ring', 150, 12, 97, 0, { turn: 12, delay: 65, repeat: 4 }),
  halo: p('ring', 56, 26, 119, 0, { turn: 9, form: 'pearl' }),
  gaze: p('fan', 89, 7, 137, 1, { delay: 48, spread: 68, form: 'needle' }),
  helix: p('spiral', 18, 7, 117, 2, { turn: 11 }),
  lashes: p('fan', 110, 6, 147, 0, { spread: 86, delay: 54, form: 'needle' }),
  prism: p('laser', 208, 2, 0, 0, { aim: true, spread: 34, warning: 94, active: 35 }),
  pupil: p('rings', 119, 16, 120, 1, { turn: 9, delay: 32 }),
  tears: p('aim', 62, 1, 138, 3, { form: 'heart', delay: 47 }),
  // Reflecting lanes. Offsets are mirrored around the caster.
  echo: p('cross', 96, 5, 115, 2, { side: 95, spread: 75, form: 'needle', delay: 50 }),
  shard: p('wave', 56, 5, 139, 1, { spread: 72, turn: 28, form: 'needle' }),
  facet: p('reverse', 23, 6, 125, 3, { turn: -14, side: 106 }),
  mirrors: p('summon', 360, 2, 101, 0, { side: 135, delay: 28 }),
  glass: p('laser', 184, 2, 0, 2, { side: 112, spread: 48, warning: 80, active: 31 }),
  glint: p('ring', 85, 18, 126, 1, { turn: 14 }),
  pendulum: p('stop', 108, 18, 132, 1, { turn: 11, form: 'needle' }),
  tick: p('fan', 50, 3, 165, 0, { delay: 55 }),
  cog: p('orbit', 76, 18, 133, 2, { turn: 8 }),
  gear: p('reverse', 33, 6, 112, 1, { turn: -15, form: 'pearl' }),
  hour: p('accel', 87, 18, 49, 0, { accel: 58, turn: 27 }),
  chime: p('fan', 114, 7, 164, 3, { spread: 95, delay: 55 }),
  troupe: p('summon', 340, 3, 121, 3, { delay: 8, side: 130 }),
  dance: p('wave', 47, 7, 126, 0, { turn: 25, spread: 100, form: 'heart' }),
  silk: p('laser', 183, 4, 0, 3, { spread: 84, warning: 86, active: 42 }),
  lace: p('split', 131, 9, 108, 1, { turn: 22, delay: 32, form: 'pearl' }),
  waltz: p('cross', 80, 6, 126, 0, { spread: 93, side: 116, form: 'needle' }),
  rose: p('spiral', 16, 7, 140, 3, { turn: 12, form: 'heart' }),
  shower: p('rain', 35, 5, 152, 1, { angle: 100, form: 'needle', accel: 6 }),
  comet: p('accel', 104, 19, 73, 3, { turn: 16, accel: 46, form: 'pearl' }),
  wings: p('orbit', 88, 18, 130, 1, { turn: 13 }),
  zenith: p('laser', 209, 3, 0, 0, { spread: 70, aim: true, warning: 75 }),
  lilac: p('spiral', 19, 7, 137, 2, { turn: 11 }),
  amber: p('reverse', 20, 6, 146, 1, { turn: -11, delay: 48, form: 'needle' }),
  crown: p('rings', 100, 19, 128, 0, { turn: 12 }),
  storm: p('rain', 45, 5, 168, 2, { angle: 79, form: 'needle' }),
  debris: p('split', 126, 10, 129, 0, { turn: 16, form: 'pearl' }),
  gravity: p('stop', 102, 20, 145, 3, { turn: 15 }),
  spires: p('laser', 177, 4, 0, 0, { spread: 89, warning: 110, active: 40 }),
  vortex: p('orbit', 74, 15, 142, 2, { turn: 17 }),
  choir: p('summon', 323, 3, 125, 1, { side: 170 }),
  eclipse: p('spiral', 16, 9, 152, 0, { turn: 8 }),
  requiem: p('laser', 215, 3, 0, 1, { spread: 60, aim: true, warning: 91, active: 45 }),
  finale: p('fan', 92, 7, 172, 3, { spread: 100, form: 'needle' }),
  thorn: p('aim', 91, 2, 185, 1, { spread: 27, delay: 60, form: 'needle' }),
} satisfies Record<string, Pattern>
export type PatternId = keyof typeof patterns
export function validatePattern(pattern: Pattern) {
  const limits: Record<Exclude<keyof Pattern, 'mode' | 'form' | 'aim'>, [number, number]> = {
    interval: [1, 3600],
    count: [1, 60],
    speed: [0, 490],
    angle: [-360, 360],
    turn: [-180, 180],
    delay: [0, 3600],
    spread: [0, 360],
    lifetime: [1, 1200],
    repeat: [1, 2000],
    accel: [-120, 120],
    color: [0, 3],
    side: [-240, 240],
    warning: [50, 240],
    active: [1, 120],
  }
  if (!modes.includes(pattern.mode) || !types.includes(pattern.form) || typeof pattern.aim !== 'boolean')
    throw Error('Unknown pattern or form')
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const val = pattern[key],
      [min, max] = limits[key]
    if (!Number.isInteger(val) || val < min || val > max) throw Error('Invalid pattern ' + key)
  }
  if ((pattern.mode === 'laser' || pattern.mode === 'summon') && pattern.count > 5)
    throw Error('Too many emitters')
}
export function tuning(pattern: Pattern, level: Level) {
  const d = difficulties[level]
  const fixed = pattern.mode === 'laser' || pattern.mode === 'summon'
  // Preserve the spacing of volleys that cross moving beam corridors.
  const corridor = [patterns.crossbar, patterns.dance, patterns.waltz, patterns.rose, patterns.sunburst, patterns.lantern, patterns.pyre].includes(pattern)
  const interleaved = [patterns.jellying, patterns.foam, patterns.spray, patterns.fireWing, patterns.plume, patterns.torch, patterns.cinder].includes(pattern)
  const density = corridor ? { easy: 0.92, normal: 1.08, hard: 1.25 }[level] :
    interleaved ? { easy: 0.97, normal: 1.14, hard: 1.32 }[level] : d.density
  // Preserve the stagger between interleaved curtains, the waves and their gaps.
  const staggered =
    ['cross', 'sine', 'wave', 'laser', 'summon', 'split', 'bend', 'spiralFan', 'accel', 'orbit'].includes(
      pattern.mode,
    ) || pattern === patterns.spray
  return {
    count: fixed
      ? Math.max(1, pattern.count - (level === 'easy' ? 1 : 0))
      : Math.min(64, Math.max(1, Math.round(pattern.count * density))),
    interval: Math.max(
      d.minInterval,
      Math.round(
        pattern.interval *
          (staggered ? 1 : level === 'hard' ? 0.95 : level === 'normal' ? 0.96 : 0.98) *
          (pattern.mode === 'laser'
            ? level === 'easy'
              ? 0.94
              : level === 'normal'
                ? 0.85
                : 0.76
            : level === 'easy'
              ? 0.96
              : level === 'normal'
                ? 0.83
                : 0.71),
      ),
    ),
    warning:
      pattern.mode === 'laser'
        ? Math.max(
            50,
            Math.round(pattern.warning * (level === 'easy' ? 0.92 : level === 'normal' ? 0.78 : 0.68)),
          )
        : pattern.warning,
    speed: pattern.speed * d.speed,
  }
}
