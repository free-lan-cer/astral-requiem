import { patterns, validatePattern, type PatternId } from './patterns'

export type Phase = {
  name: string
  hp: number
  seconds: number
  attacks: PatternId[]
  variation: PatternId[]
  hard?: PatternId
}
function phase(
  name: string,
  seconds: number,
  hp: number,
  attacks: PatternId[],
  variation: PatternId[],
  hard?: PatternId,
): Phase {
  return { name, seconds, hp, attacks, variation, hard }
}
export type Scene = {
  name: string
  witch: string
  art: string
  body: string
  familiar: string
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
// Each character in acts selects a distinct 30-second wave score. M is a midboss.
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
    acts: 'ABC',
    waves: ['spark', 'drop', 'petal'],
    elite: ['ripple', 'spark'],
    phases: [
      phase('깨어나는 홍채', 40, 4100, ['halo', 'gaze'], ['halo', 'tears'], 'spark'),
      phase('나선의 시선', 42, 4550, ['helix', 'lashes'], ['helix', 'gaze']),
      phase('망각을 꿰뚫는 빛', 45, 5150, ['prism', 'pupil'], ['pupil', 'gaze'], 'tears'),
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
    acts: 'DBEFCMGHIDK',
    waves: ['petal', 'drop', 'spark', 'shard'],
    elite: ['echo', 'glint'],
    phases: [
      phase('좌우가 바뀐 세계', 53, 5550, ['echo', 'shard'], ['glint', 'echo'], 'tears'),
      phase('수면 위의 분신', 56, 6100, ['mirrors', 'facet'], ['mirrors', 'gaze', 'glint']),
      phase('천 개의 파편', 60, 6550, ['glass', 'glint'], ['glass', 'shard', 'tears'], 'spark'),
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
    acts: 'EJCGDMFHBLKI',
    waves: ['drop', 'spark', 'petal', 'tick'],
    elite: ['pendulum', 'cog'],
    phases: [
      phase('박제된 순간', 60, 6700, ['pendulum', 'tick'], ['hour', 'gaze']),
      phase('황금 톱니의 공전', 62, 7100, ['cog', 'gear'], ['cog', 'chime'], 'spark'),
      phase('열세 번째 타종', 66, 7500, ['hour', 'chime'], ['pendulum', 'gear'], 'tick'),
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
    acts: 'FBHEMCLJGIDMK',
    waves: ['spark', 'petal', 'drop', 'dance'],
    elite: ['troupe', 'waltz'],
    phases: [
      phase('빈 객석의 환호', 65, 7450, ['troupe', 'dance'], ['troupe', 'waltz'], 'tears'),
      phase('붉은 실의 무대', 68, 7900, ['silk', 'lace'], ['silk', 'dance']),
      phase('꼭두각시의 독무', 73, 8350, ['waltz', 'rose'], ['troupe', 'rose', 'tears']),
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
    release: '쏟아지던 별들이 발밑에 모여 마지막 밤으로 길을 냈다.',
    road: '구름을 딛는 날개',
    boss: '추락하는 세라핌',
    acts: 'GIFLMHEBKDJMCF',
    waves: ['drop', 'petal', 'tick', 'comet'],
    elite: ['wings', 'shower'],
    phases: [
      phase('성역을 덮은 유성', 71, 8000, ['shower', 'comet'], ['shower', 'gaze'], 'tears'),
      phase('부서진 광륜', 75, 8500, ['wings', 'zenith'], ['wings', 'shard']),
      phase('낙성의 이중주', 79, 9050, ['lilac', 'amber'], ['amber', 'zenith', 'gaze']),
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
    release: '여섯 결계가 모두 무너졌다. 별들은 저마다 기억하던 하늘로 돌아갔다.',
    road: '거꾸로 내리는 밤',
    boss: '검은 별의 레퀴엠',
    acts: 'HKEDMIFJLCMGBKH',
    waves: ['petal', 'tick', 'drop', 'storm'],
    elite: ['debris', 'gravity'],
    phases: [
      phase('거꾸로 선 왕관', 74, 8650, ['crown', 'storm'], ['crown', 'tick'], 'spark'),
      phase('지평선의 파편', 78, 9100, ['debris', 'gravity'], ['gravity', 'choir', 'gaze']),
      phase('검은 별의 궤도', 83, 9400, ['spires', 'vortex'], ['choir', 'vortex', 'thorn']),
      phase(
        '별의 기억, 최후의 포격',
        90,
        10500,
        ['eclipse', 'requiem'],
        ['finale', 'requiem', 'glint'],
        'spark',
      ),
    ],
  },
]
export const totalPhases = stages.reduce((sum, s) => sum + s.phases.length, 0)
// Adapted from the six local dialogue drafts in scripts/lore.py.
export const replies = [
  '네 눈에 갇힌 기억, 내가 되찾아 줄게.',
  '거울 속의 나도 이제 깨어날 시간이야.',
  '멈춘 초침은 내가 움직이겠어.',
  '인형이 스스로 춤추도록 그 실을 끊겠어.',
  '흩어진 별은 다시 이어지면 돼.',
  '이 밤이 끝나면, 진짜 아침이 올 거야.',
]
export function validateStages(scenes: Scene[]) {
  for (const p of Object.values(patterns)) validatePattern(p)
  for (const s of scenes) {
    if (
      !s.art ||
      !s.body ||
      !s.familiar ||
      !s.road ||
      !s.boss ||
      !/^[A-M]+$/.test(s.acts) ||
      !s.phases.length
    )
      throw Error('Incomplete stage')
    const ids = [...s.waves, ...s.elite]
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
      ids.push(...f.attacks, ...f.variation)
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
