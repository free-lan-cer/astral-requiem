import { patterns, validatePattern, type PatternId } from './patterns'

export type Phase = {
  name: string
  hp: number
  seconds: number
  attacks: PatternId[]
  variation: PatternId[]
  motif: PatternId
  hard?: PatternId
}
function phase(
  name: string,
  motif: PatternId,
  seconds: number,
  hp: number,
  attacks: PatternId[],
  variation: PatternId[],
  hard?: PatternId,
): Phase {
  return { name, motif, seconds, hp, attacks, variation, hard }
}
export type Scene = {
  name: string
  witch: string
  art: string
  body: string
  familiar: string
  champion: string
  escort: PatternId
  guard: PatternId
  accent: PatternId
  tint: number
  intro: string
  release: string
  road: string
  boss: string
  acts: string
  waves: PatternId[]
  elite: PatternId[]
  phases: Phase[]
}
// Each character in acts selects a distinct 12-second wave score. M is a midboss.
export const stages: Scene[] = [
  {
    name: '망각의 결계',
    witch: '눈동자의 마녀',
    art: 'ruin',
    body: 'iris',
    familiar: 'mote',
    tint: 0x9793ff,
    intro: '네가 잊은 별을 전부 보여 줄게.',
    release: '먹구름이 걷히자 도시의 불빛이 하나둘 돌아왔다.',
    road: '잊힌 하늘을 향해',
    boss: '붉은 눈에 비친 잔상',
    acts: 'ABMC',
    champion: 'sentinel',
    escort: 'blink',
    guard: 'watcher',
    accent: 'retina',
    waves: ['wink', 'irisRain', 'petal', 'irisCurve'],
    elite: ['ripple', 'retina'],
    phases: [
      phase('깨어나는 홍채', 'irisOpen', 40, 9800, ['halo', 'gaze'], ['halo', 'tears'], 'spark'),
      phase('나선의 시선', 'lashSpiral', 40, 10000, ['helix', 'lashes'], ['helix', 'gaze']),
      phase('눈물의 삼중주', 'teardrop', 40, 10100, ['tears'], ['gaze']),
      phase('망각을 꿰뚫는 빛', 'blindspot', 40, 10200, ['prism', 'pupil'], ['pupil', 'gaze'], 'tears'),
    ],
  },
  {
    name: '거울의 미궁',
    witch: '환영의 마녀',
    art: 'glass',
    body: 'frost',
    familiar: 'facet',
    tint: 0x65e8ff,
    intro: '거울 너머의 너도 같은 꿈을 꿀까?',
    release: '유리 조각에 갇혀 있던 이름들이 바람을 타고 흩어졌다.',
    road: '수정의 회랑',
    boss: '프리즘 속의 두 사람',
    acts: 'DEMG',
    champion: 'sphinx',
    escort: 'iceDust',
    guard: 'iceCrown',
    accent: 'refraction',
    waves: ['iceFan', 'shimmer', 'icePin', 'refraction'],
    elite: ['echo', 'glint'],
    phases: [
      phase('좌우가 바뀐 세계', 'twoWay', 40, 10000, ['echo', 'shard'], ['glint', 'echo'], 'tears'),
      phase('수면 위의 분신', 'twinRays', 40, 10300, ['mirrors', 'facet'], ['mirrors', 'gaze', 'glint']),
      phase('무한 반사의 회랑', 'hall', 40, 10500, ['shard'], ['echo']),
      phase(
        '천 개의 파편',
        'fracture',
        40,
        10600,
        ['glass', 'glint'],
        ['glass', 'shard', 'tears'],
        'spark',
      ),
    ],
  },
  {
    name: '멈춰버린 시간',
    witch: '시간의 마녀',
    art: 'clock',
    body: 'dial',
    familiar: 'gear',
    tint: 0xffbf5c,
    intro: '마지막 종이 울리면 오늘은 끝없이 반복돼.',
    release: '초침이 한 칸 움직였다. 먼 탑에서 열세 번째 종이 울렸다.',
    road: '열두 시와 한 박자',
    boss: '영원의 시계추',
    acts: 'EJMGK',
    champion: 'scarab',
    escort: 'quartz',
    guard: 'flywheel',
    accent: 'ratchet',
    waves: ['tick', 'minute', 'spring', 'chime'],
    elite: ['pendulum', 'cog'],
    phases: [
      phase('박제된 순간', 'stopHand', 40, 10500, ['pendulum', 'tick'], ['hour', 'gaze']),
      phase('황금 톱니의 공전', 'escapement', 40, 10800, ['cog', 'gear'], ['cog', 'chime'], 'spark'),
      phase('거꾸로 도는 초침', 'rewind', 40, 10850, ['tick'], ['hour']),
      phase('열세 번째 타종', 'toll', 40, 10900, ['hour', 'chime'], ['pendulum', 'gear'], 'tick'),
    ],
  },
  {
    name: '인형들의 진혼곡',
    witch: '꼭두각시의 마녀',
    art: 'stage',
    body: 'doll',
    familiar: 'string',
    tint: 0xff719e,
    intro: '작은 별아, 마지막 춤은 나와 추자.',
    release: '인형은 처음으로 제 손을 들어 작별 인사를 했다.',
    road: '막이 오르는 밤',
    boss: '실이 끊긴 왈츠',
    acts: 'FBMHL',
    champion: 'mask',
    escort: 'stitch',
    guard: 'puppeteer',
    accent: 'curtain',
    waves: ['bows', 'marionette', 'darts', 'dance'],
    elite: ['waltz', 'lace'],
    phases: [
      phase('빈 객석의 환호', 'applause', 40, 10700, ['troupe', 'dance'], ['troupe', 'waltz'], 'tears'),
      phase('붉은 실의 무대', 'redThread', 40, 11000, ['silk', 'lace'], ['silk', 'dance']),
      phase('인형사의 십자대', 'crossbar', 40, 11100, ['dance'], ['waltz']),
      phase('꼭두각시의 독무', 'solo', 40, 11200, ['waltz', 'rose'], ['troupe', 'rose', 'tears']),
    ],
  },
  {
    name: '추락한 별의 성역',
    witch: '타락의 마녀',
    art: 'heaven',
    body: 'vesper',
    familiar: 'phoenix',
    tint: 0xeb9cff,
    intro: '하늘이 부서져도 그 빛을 좇을 거야?',
    release: '쏟아지던 별들이 발밑에 모여 심해로 길을 냈다.',
    road: '구름을 딛는 날개',
    boss: '추락하는 세라핌',
    acts: 'GIFMEK',
    champion: 'gryphon',
    escort: 'novaDust',
    guard: 'rainbow',
    accent: 'aurora',
    waves: ['meteor', 'feather', 'lance', 'comet'],
    elite: ['wings', 'shower'],
    phases: [
      phase('성역을 덮은 유성', 'firefall', 40, 10900, ['shower', 'comet'], ['shower', 'gaze'], 'tears'),
      phase('부서진 광륜', 'brokenHalo', 40, 11200, ['wings', 'zenith'], ['wings', 'shard']),
      phase('별자리를 잇는 번개', 'constellation', 40, 11400, ['feather'], ['wings']),
      phase('낙성의 이중주', 'twinStars', 40, 11500, ['lilac', 'amber'], ['amber', 'zenith', 'gaze']),
    ],
  },
  {
    name: '침묵의 해구',
    witch: '심해의 마녀',
    art: 'trench',
    body: 'abyss',
    familiar: 'jelly',
    tint: 0x35eed6,
    intro: '가라앉은 노래는 영영 닿지 않아.',
    release: '깊은 바다에 잠긴 목소리가 달까지 솟아올랐다.',
    road: '청람의 수평선',
    boss: '해일 속의 아리아',
    acts: 'JHMDKL',
    champion: 'kraken',
    escort: 'coral',
    guard: 'riptide',
    accent: 'deep',
    waves: ['foam', 'spray', 'nautilus', 'tide'],
    elite: ['surf', 'undertow'],
    phases: [
      phase('조류가 가른 심연', 'current', 40, 11100, ['surf', 'tide'], ['whirl', 'spray'], 'foam'),
      phase(
        '진주의 역류',
        'backwash',
        40,
        11400,
        ['undertow', 'floodlight'],
        ['surf', 'maelstrom'],
        'tide',
      ),
      phase('해파리의 긴 잠', 'jellying', 40, 11600, ['foam'], ['spray']),
      phase(
        '바다가 삼킨 별',
        'drowned',
        40,
        11700,
        ['maelstrom', 'whirl'],
        ['floodlight', 'tide', 'undertow'],
        'nautilus',
      ),
    ],
  },
  {
    name: '붉은 달의 제단',
    witch: '일식의 마녀',
    art: 'lunar',
    body: 'sol',
    familiar: 'ember',
    tint: 0xff7845,
    intro: '새벽을 부르려면 네 빛부터 태워야 해.',
    release: '가려졌던 태양의 가장자리에서 마지막 결계가 드러났다.',
    road: '불꽃이 오르는 계단',
    boss: '핏빛 고리의 맹세',
    acts: 'KADMFLE',
    champion: 'fenrir',
    escort: 'coals',
    guard: 'furnace',
    accent: 'embers',
    waves: ['willow', 'cinder', 'torch', 'plume'],
    elite: ['lantern', 'zenith'],
    phases: [
      phase('홍련의 날갯짓', 'fireWing', 40, 11400, ['plume', 'lantern'], ['pyre', 'torch'], 'cinder'),
      phase('금환의 통로', 'goldRing', 40, 11700, ['corona', 'sunburst'], ['lantern', 'pyre'], 'willow'),
      phase('두 초승달의 포옹', 'crescent', 40, 11900, ['cinder'], ['plume']),
      phase(
        '달을 태우는 불새',
        'rebirth',
        40,
        12000,
        ['sunburst', 'equinox'],
        ['corona', 'plume', 'lantern'],
        'torch',
      ),
    ],
  },
  {
    name: '종말의 밤',
    witch: '재앙의 마녀',
    art: 'storm',
    body: 'void',
    familiar: 'night',
    tint: 0xff5368,
    intro: '별이 사라진 뒤에도, 너는 무엇을 기억할까?',
    release: '여덟 결계가 모두 무너졌다. 별들은 저마다 기억하던 하늘로 돌아갔다.',
    road: '거꾸로 내리는 밤',
    boss: '검은 별의 레퀴엠',
    acts: 'HLJMCKG',
    champion: 'reaper',
    escort: 'blackout',
    guard: 'singularity',
    accent: 'umbra',
    waves: ['blight', 'coal', 'abyssal', 'storm'],
    elite: ['debris', 'gravity'],
    phases: [
      phase('거꾸로 선 왕관', 'inverted', 40, 11800, ['crown', 'storm'], ['crown', 'tick'], 'spark'),
      phase(
        '지평선의 파편',
        'fracturedSky',
        40,
        12000,
        ['debris', 'gravity'],
        ['gravity', 'choir', 'gaze'],
      ),
      phase(
        '검은 별의 궤도',
        'eventHorizon',
        40,
        12300,
        ['spires', 'vortex'],
        ['choir', 'vortex', 'thorn'],
      ),
      phase('밤하늘의 균열', 'rift', 40, 12600, ['thorn'], ['debris']),
      phase(
        '별의 기억, 최후의 포격',
        'lastLight',
        60,
        13200,
        ['eclipse', 'requiem'],
        ['finale', 'requiem', 'glint'],
        'spark',
      ),
    ],
  },
]
export function spellIcon(stage: number, index: number) {
  const added = stages[stage].phases.length - 2
  if (index === added) return 'skill/veil' + (stage + 1)
  return 'skill/spell' + (stage + 1) + (index < added ? index + 1 : index)
}
export const totalPhases = stages.reduce((sum, s) => sum + s.phases.length, 0)
// Adapted from the local dialogue drafts in scripts/lore.py.
export const replies = [
  '네 눈에 갇힌 기억, 내가 되찾아 줄게.',
  '거울 속의 나도 이제 깨어날 시간이야.',
  '멈춘 초침은 내가 움직이겠어.',
  '인형이 스스로 춤추도록 그 실을 끊겠어.',
  '흩어진 별은 다시 이어지면 돼.',
  '침묵 속에서도 그 노래가 들려.',
  '네 불꽃으로 새벽을 밝힐게.',
  '이 밤이 끝나면, 진짜 아침이 올 거야.',
]
export function validateStages(scenes: Scene[]) {
  for (const p of Object.values(patterns)) validatePattern(p)
  for (const s of scenes) {
    if (
      !s.art ||
      !s.body ||
      !s.familiar ||
      !s.champion ||
      !s.waves.length ||
      !s.elite.length ||
      !s.road ||
      !s.boss ||
      !/^[A-M]+$/.test(s.acts) ||
      !s.phases.length
    )
      throw Error('Incomplete stage')
    const ids = [...s.waves, ...s.elite, s.accent, s.escort, s.guard]
    for (const f of s.phases) {
      if (
        !(
          f.seconds >= 10 &&
          f.seconds <= 180 &&
          f.hp > 0 &&
          f.hp <= 50000 &&
          f.attacks.length &&
          f.variation.length
        )
      )
        throw Error('Invalid phase')
      ids.push(f.motif, ...f.attacks, ...f.variation)
      if (f.hard) ids.push(f.hard)
    }
    for (const id of ids) if (!Object.hasOwn(patterns, id)) throw Error('Unknown pattern ' + id)
  }
}
validateStages(stages)
export function musicTitle(track: string) {
  if (track === 'title') return '별을 잇는 서곡'
  if (track === 'ending') return '다시 찾아온 새벽'
  const s = stages[Number(track.slice(-1)) - 1]
  return track.startsWith('road') ? s.road : s.boss
}
export const tracks = [
  'title',
  ...stages.flatMap((_, i) => ['road' + (i + 1), 'witch' + (i + 1)]),
  'ending',
]
