export const difficulties = {
  easy: {
    label: '쉬움',
    density: 0.6,
    speed: 0.75,
    hp: 0.8,
    lives: 5,
    gain: 1.3,
    cap: 1100,
    minInterval: 14,
  },
  normal: { label: '보통', density: 1, speed: 1, hp: 1, lives: 3, gain: 1, cap: 2100, minInterval: 10 },
  hard: {
    label: '어려움',
    density: 1.5,
    speed: 1.2,
    hp: 1.25,
    lives: 2,
    gain: 0.85,
    cap: 4000,
    minInterval: 7,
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
  spark: p('aim', 130, 1, 107, 0, { delay: 72, repeat: 2 }),
  drop: p('line', 80, 1, 123, 1, { delay: 50, repeat: 3, form: 'needle' }),
  petal: p('fan', 125, 3, 106, 3, { spread: 49, delay: 60, repeat: 2 }),
  ripple: p('ring', 150, 12, 97, 0, { turn: 12, delay: 65, repeat: 4 }),
  halo: p('ring', 95, 20, 104, 0, { turn: 9, form: 'pearl' }),
  gaze: p('fan', 145, 5, 137, 1, { delay: 48, spread: 68, form: 'needle' }),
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
  tick: p('aim', 51, 1, 165, 0, { delay: 55 }),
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
  spires: p('laser', 177, 4, 0, 0, { spread: 89, warning: 75, active: 40 }),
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
  return {
    count: fixed
      ? Math.max(1, pattern.count - (level === 'easy' ? 1 : 0))
      : Math.min(64, Math.max(1, Math.round(pattern.count * d.density))),
    interval: Math.max(pattern.interval, d.minInterval),
    speed: pattern.speed * d.speed,
  }
}
