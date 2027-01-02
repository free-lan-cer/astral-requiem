import { useEffect, useState, useRef, useLayoutEffect, type ReactNode } from 'react'
import { levels, difficulties, type Level } from '../data/patterns'
import { picture, background } from '../data/files'
import { spellIcon, stages, tracks, musicTitle } from '../data/stages'
import { World, type Start } from '../game/core/world'
import { keyCode } from '../game/core/input'
import { Orchestra } from '../game/systems/sound'
import { restore, save, type Options, type Profile } from './save'
import { Battle, skills, scoreText, stageNo, formatTime } from './Battle'
import { Sky, Edge, Logo, Panel, Star, Icon } from './Ornaments'

type Page =
  | 'title'
  | 'difficulty'
  | 'practice'
  | 'practiceLevel'
  | 'practiceSpell'
  | 'music'
  | 'help'
  | 'options'
  | 'battle'
  | 'pause'
  | 'result'
  | 'ending'
const initial = restore(),
  audio = new Orchestra(initial.options)
const rotate = (n: number, m: number) => ((n % m) + m) % m
function Menu({
  children,
  action,
  className = '',
}: {
  children: ReactNode
  action: () => void
  className?: string
}) {
  return (
    <button data-nav className={'choice ' + className} onClick={action}>
      <Star />
      {children}
      <Star />
    </button>
  )
}
function Help() {
  return (
    <Panel title="조작 방법" sub="How to Play" wide>
      <div className="manual">
        <p>별빛이 모두 사라지기 전에 여덟 결계를 깨고 검은 별을 막으세요.</p>
        {skills.map(([key, hot, label, desc]) => (
          <div key={key}>
            <img src={picture('skill/' + key)} alt="" />
            <b>{label}</b>
            <kbd>{hot}</kbd>
            <span>{desc}</span>
          </div>
        ))}
        <div>
          <b>이동 · Space로도 상승</b>
          <kbd>방향키 / WASD</kbd>
        </div>
        <div>
          <b>저속 이동 · Z와 함께 집중 사격</b>
          <kbd>Shift</kbd>
        </div>
        <div>
          <b>일시정지</b>
          <kbd>Esc</kbd>
        </div>
        <p>
          마력은 자동으로 회복됩니다. 적을 처치하고 스펠을 돌파하면 기본탄이 강해집니다.
          <br />
          X로 폭탄을 쓰면 적탄이 사라집니다. 다음 면에서 생명력이 3으로 회복됩니다.
        </p>
      </div>
    </Panel>
  )
}
function Settings({ opts, change }: { opts: Options; change: (v: Options) => void }) {
  return (
    <Panel title="환경 설정" sub="Options">
      <div className="settings">
        {(['bgm', 'sfx'] as const).map((key, i) => (
          <label key={key}>
            <b>{i ? '효과음' : '배경 음악'}</b>
            <input
              data-nav
              type="range"
              min="0"
              max="100"
              step="1"
              value={opts[key]}
              onChange={e => change({ ...opts, [key]: Number(e.target.value) })}
              onPointerUp={() => audio.effect('decide')}
            />
            <strong>{opts[key]}</strong>
          </label>
        ))}
        {(['shake', 'dim'] as const).map((key, i) => (
          <button
            data-nav
            key={key}
            onClick={() => change({ ...opts, [key]: !opts[key] })}
            aria-pressed={opts[key]}
          >
            <b>{i ? '섬광 감소' : '화면 흔들림'}</b>
            <span>{opts[key] ? '켜짐' : '꺼짐'}</span>
            <i className={opts[key] ? 'switch on' : 'switch'} />
          </button>
        ))}
      </div>
    </Panel>
  )
}
function Music() {
  const [index, setIndex] = useState(0)
  const [pos, update] = useState(audio.progress)
  const [paused, stop] = useState(false)
  useEffect(() => {
    const id = setInterval(() => update(audio.progress), 500)
    return () => clearInterval(id)
  }, [])
  function play(i: number) {
    if (index === i) {
      stop(!paused)
      audio.pause(!paused)
    } else {
      setIndex(i)
      stop(false)
      audio.play(tracks[i])
    }
  }
  return (
    <Panel title="음악실" sub="Music Room" wide>
      <div className="track-now">
        <Icon name={paused ? 'note' : 'pause'} />
        <strong>{musicTitle(tracks[index])}</strong>
        <span>
          {formatTime(pos.at)} / {formatTime(pos.total)}
        </span>
      </div>
      <div className="bar">
        <i style={{ width: (pos.total ? (pos.at / pos.total) * 100 : 0) + '%' }} />
      </div>
      <div className="music-list">
        {tracks.map((id, i) => (
          <button data-nav key={id} onClick={() => play(i)} aria-pressed={index === i}>
            <small>{stageNo(i)}</small>
            <span>{musicTitle(id)}</span>
            <em>
              {i === 0
                ? '타이틀'
                : i === tracks.length - 1
                  ? '엔딩'
                  : Math.ceil(i / 2) + (i % 2 ? '면' : '면 보스')}
            </em>
          </button>
        ))}
      </div>
    </Panel>
  )
}
function PracticeStages({ stage, choose }: { stage: number; choose: (stage: number) => void }) {
  return (
    <Panel title="스테이지 선택" sub="Practice · 01 / 03" wide>
      <div className="stage-cards">
        {stages.map((s, i) => (
          <button
            data-nav
            key={s.art}
            data-default={i === stage ? '' : undefined}
            title={s.name}
            onClick={() => choose(i)}
            style={{ backgroundImage: background('stage/' + s.art) }}
          >
            <img src={picture('sprite/' + s.body)} alt="" />
            <small>STAGE {stageNo(i)}</small>
            <b>{s.name}</b>
          </button>
        ))}
      </div>
    </Panel>
  )
}
function PracticeSpells({
  stage,
  level,
  start,
}: {
  stage: number
  level: Level
  start: (s: Start) => void
}) {
  const s = stages[stage]
  return (
    <Panel title="연습 구간 선택" sub="Practice · 03 / 03" wide>
      <p className="route-label">
        {stageNo(stage)}　{s.name}　·　{difficulties[level].label}　·　화력 MAX　·　개별 스펠은 폭탄 없이 피격 시 실패
      </p>
      <div className="phase-grid">
        <div className="witch-preview">
          <img alt="" src={picture('sprite/' + s.body)} />
          <span>{s.witch}</span>
        </div>
        <div>
          <button data-nav data-default onClick={() => start({ stage, level, practice: true })}>
            스테이지 전체
            <Icon name="arrow" />
          </button>
          {s.phases.map((phase, i) => (
            <button
              data-nav
              key={phase.name}
              onClick={() => start({ stage, level, practice: true, phase: i })}
            >
              <img className="spell-art" src={picture(spellIcon(stage, i))} alt="" />
              {phase.name}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  )
}

export function App() {
  const [profile, setProfile] = useState(initial)
  const [page, show] = useState<Page>('title')
  const [world, setWorld] = useState<World>()
  const active = useRef<World | undefined>(undefined)
  const [level, setLevel] = useState<Level>('normal')
  const [stage, setStage] = useState(0)
  const [muted, setMuted] = useState(false)
  const [full, setFull] = useState(false)
  const [storageError, setError] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const inGame = page === 'battle' && !!world,
    main = page === 'title',
    win = world?.state === 'clear',
    ending = page === 'ending'
  const applied = muted ? { ...profile.options, sfx: 0, bgm: 0 } : profile.options
  useEffect(() => {
    audio.apply(applied)
  }, [profile, muted])
  useEffect(() => {
    const size = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', size)
    window.addEventListener('pointerdown', audio.unlock, true)
    window.addEventListener('keydown', audio.unlock, true)
    return () => {
      document.removeEventListener('fullscreenchange', size)
      window.removeEventListener('pointerdown', audio.unlock, true)
      window.removeEventListener('keydown', audio.unlock, true)
    }
  }, [])
  function store(p: Profile) {
    setProfile(p)
    setError(!save(p))
  }
  function start(params: Start) {
    const w = new World(params)
    active.current = w
    setWorld(w)
    show('battle')
    audio.prepareBattle(w.music)
  }
  function pause() {
    if (!world || active.current !== world || world.finished) return
    world.pause(true)
    audio.pause(true)
    show('pause')
  }
  function resume() {
    world?.pause(false)
    audio.pause(false)
    show('battle')
  }
  function leave(to: Page = 'title') {
    active.current = undefined
    setWorld(undefined)
    show(to)
    audio.play(to === 'ending' ? 'ending' : 'title')
  }
  function finish() {
    if (!world || active.current !== world) return
    const {
      score,
      start: { level: l, stage: i, practice },
    } = world
    if (!practice)
      store({
        ...profile,
        best: { ...profile.best, [l]: Math.max(profile.best[l], score) },
        cleared: {
          ...profile.cleared,
          [l]: Math.max(profile.cleared[l], world.state === 'clear' ? i + 1 : 0),
        },
      })
    if (!practice && world.state === 'clear') {
      if (i + 1 < stages.length) start(world.next())
      else {
        audio.play('ending')
        show('ending')
      }
      return
    }
    audio.pause(true)
    show('result')
  }
  function back() {
    if (main || inGame) return
    if (page === 'pause') resume()
    else if (page === 'options' && world) show('pause')
    else if (page === 'practiceSpell') show('practiceLevel')
    else if (page === 'practiceLevel') show('practice')
    else if (page === 'result' && world?.start.practice) leave('practiceSpell')
    else leave()
  }
  function entries() {
    return Array.from(menu.current?.querySelectorAll<HTMLElement>('[data-nav]') ?? [])
  }
  function highlight(el: HTMLElement | undefined) {
    if (!el) return
    const was = menu.current?.querySelector('.selected')
    if (was !== el) {
      was?.classList.remove('selected')
      el.classList.add('selected')
    }
  }
  useLayoutEffect(() => {
    const all = entries()
    highlight(all.find(el => el.hasAttribute('data-default')) ?? all[0])
  }, [page, stage])
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (e.defaultPrevented || inGame || e.ctrlKey || e.altKey || e.metaKey) return
      const all = entries(),
        idx = Math.max(
          0,
          all.findIndex(el => el.classList.contains('selected')),
        )
      const el = all[idx]
      const code = keyCode(e)
      const dir = ['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD', 'Numpad2', 'Numpad6'].includes(code)
        ? 1
        : ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA', 'Numpad8', 'Numpad4'].includes(code)
          ? -1
          : 0
      const sideways = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Numpad4', 'Numpad6'].includes(code)
      if (dir) {
        e.preventDefault()
        if (page === 'practice' && idx < stages.length) {
          const next = idx + dir * (sideways ? 1 : 2)
          highlight(all[next >= stages.length && !sideways ? stages.length : rotate(next, stages.length)])
        } else if (sideways && el instanceof HTMLInputElement) {
          const key = idx ? 'sfx' : 'bgm'
          setMuted(false)
          store({
            ...profile,
            options: { ...profile.options, [key]: Math.min(100, Math.max(0, Number(el.value) + dir * 5)) },
          })
        } else if (sideways && page === 'music')
          highlight(all[rotate(idx + tracks.length / 2, tracks.length)])
        else if (sideways && el?.hasAttribute('aria-pressed')) el.click()
        else if (all.length) highlight(all[rotate(idx + dir, all.length)])
        audio.effect('cursor')
      } else if (['Enter', 'Space', 'KeyZ', 'NumpadEnter'].includes(e.code)) {
        if (
          e.target instanceof HTMLElement &&
          e.target.classList.contains('minor') &&
          e.target.matches(':focus-visible') &&
          e.code === 'Enter'
        )
          return
        e.preventDefault()
        if (!e.repeat) el?.click()
      } else if (e.code === 'Escape' || e.code === 'KeyX') {
        e.preventDefault()
        if (!e.repeat) back()
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })
  return (
    <>
      <Sky ending={ending} guide={page === 'help'} />
      {world && !ending && (
        <Battle
          world={world}
          profile={profile}
          audio={audio}
          onPause={pause}
          onFinish={finish}
          overlay={!inGame}
        />
      )}
      {!inGame && (
        <div key={page} className={'screen ' + page + (world && !ending ? ' overlay' : '')}>
          <Edge />
          <div className="utilities">
            <button
              className="minor"
              title={muted ? '소리 켜기' : '음소거'}
              aria-label={muted ? '소리 켜기' : '음소거'}
              onClick={() => setMuted(!muted)}
            >
              <Icon name={muted ? 'mute' : 'sound'} />
            </button>
            {document.fullscreenEnabled && (
              <button
                className="minor"
                title={full ? '전체 화면 종료' : '전체 화면'}
                aria-label={full ? '전체 화면 종료' : '전체 화면'}
                onClick={() => {
                  void (
                    full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
                  ).catch(() => {})
                }}
              >
                <Icon name={full ? 'exit' : 'full'} />
              </button>
            )}
          </div>
          {!main && !ending && page !== 'result' && (
            <button className="minor return" onClick={back} aria-label="돌아가기">
              <Icon name="back" />
            </button>
          )}
          <div
            className="menu"
            ref={menu}
            key={page}
            onClickCapture={e => {
              if ((e.target as HTMLElement).closest('button')) audio.effect('decide')
            }}
            onFocus={e => highlight(e.target.closest<HTMLElement>('[data-nav]') ?? undefined)}
            onPointerMove={e => {
              const el = (e.target as HTMLElement).closest<HTMLElement>('[data-nav]')
              if (el && !el.classList.contains('selected')) {
                highlight(el)
                audio.effect('cursor')
              }
            }}
          >
            {main && (
              <>
                <Logo />
                <nav>
                  <Menu action={() => show('difficulty')}>게임 시작</Menu>
                  <Menu action={() => show('practice')}>스테이지 연습</Menu>
                  <Menu action={() => show('help')}>조작 방법</Menu>
                  <Menu action={() => show('music')}>음악실</Menu>
                  <Menu action={() => show('options')}>환경 설정</Menu>
                </nav>
              </>
            )}
            {(page === 'difficulty' || page === 'practiceLevel') && (
              <Panel title="난이도 선택" sub={page === 'difficulty' ? 'Story Mode' : 'Practice · 02 / 03'}>
                {page === 'practiceLevel' && (
                  <p className="route-label">
                    STAGE {stageNo(stage)}　{stages[stage].name}
                  </p>
                )}
                <div className="difficulties">
                  {levels.map(l => (
                    <button
                      key={l}
                      data-nav
                      data-default={l === level ? '' : undefined}
                      onClick={() => {
                        setLevel(l)
                        if (page === 'practiceLevel') show('practiceSpell')
                        else start({ level: l, practice: false, stage: 0 })
                      }}
                    >
                      <small>{l}</small>
                      <b>{difficulties[l].label}</b>
                      <span>생명력 {difficulties[l].lives}</span>
                      <em>
                        {page === 'practiceLevel'
                          ? '스테이지 연습'
                          : '최고 점수　' + scoreText(profile.best[l])}
                      </em>
                      {page === 'difficulty' && profile.cleared[l] > 0 && (
                        <i>
                          {profile.cleared[l]}/{stages.length} 클리어
                        </i>
                      )}
                    </button>
                  ))}
                </div>
              </Panel>
            )}
            {page === 'practice' && (
              <PracticeStages
                stage={stage}
                choose={i => {
                  setStage(i)
                  show('practiceLevel')
                }}
              />
            )}
            {page === 'practiceSpell' && <PracticeSpells stage={stage} level={level} start={start} />}
            {page === 'options' && (
              <Settings
                opts={profile.options}
                change={options => {
                  setMuted(false)
                  store({ ...profile, options })
                }}
              />
            )}
            {page === 'help' && <Help />}
            {page === 'music' && <Music />}
            {page === 'pause' && world && (
              <Panel title="일시정지" sub="Paused">
                <Menu action={resume}>계속하기</Menu>
                <Menu action={() => start(world.start)}>다시 시작</Menu>
                <Menu action={() => show('options')}>환경 설정</Menu>
                {world.start.practice && <Menu action={() => leave('practiceSpell')}>연습 선택</Menu>}
                <Menu action={() => leave()}>타이틀로</Menu>
              </Panel>
            )}
            {page === 'result' && world && (
              <Panel title={world.spellPractice ? (win ? '스펠 돌파' : '스펠 실패') : win ? '결계 해방' : '게임 오버'} sub={world.spellPractice ? 'Spell Practice' : win ? 'Stage Clear' : 'Game Over'}>
                <div className="summary">
                  <p>
                    {world.start.phase === undefined ? world.scene.name : world.spell.name} ·{' '}
                    {difficulties[level].label}
                  </p>
                  <strong>{scoreText(world.score)}</strong>
                  <div>
                    격파 {world.kills}　피격 {world.misses}
                  </div>
                  {win && (
                    <div>
                      화력 격파 {world.defeated}　시간 생존{' '}
                      {(world.start.phase === undefined ? world.scene.phases.length : 1) - world.defeated}
                    </div>
                  )}
                  {world.spellPractice && !win && <small>피격으로 연습이 종료되었습니다</small>}
                  {win && world.bonus > 0 && <small>{world.spellPractice ? 'NO BOMB · NO MISS' : 'NO MISS'} +50,000</small>}
                  {win && <p>{world.scene.release}</p>}
                </div>
                <Menu action={() => start(world.start)}>다시 시작</Menu>
                {world.start.practice && <Menu action={() => leave('practiceSpell')}>연습 선택</Menu>}
                <Menu action={() => leave()}>타이틀로</Menu>
              </Panel>
            )}
            {ending && world && (
              <div className="fin">
                <Logo />
                <p>
                  긴 밤이 끝나고 도시 위로 별빛이 스며들었다.
                  <br />
                  검은 별이 사라진 자리에서 첫 새벽이 밝아 왔다.
                </p>
                <small>ALL CLEAR · {difficulties[level].label}</small>
                <strong>{scoreText(world.score)}</strong>
                <Menu action={() => leave()}>타이틀로</Menu>
              </div>
            )}
            {[
              'help',
              'music',
              'practice',
              'options',
              'practiceSpell',
              'practiceLevel',
              'difficulty',
            ].includes(page) && (
              <button data-nav className="back" onClick={back}>
                돌아가기
              </button>
            )}
          </div>
          <footer>
            <div className="hints">
              {page !== 'help' && (
                <>
                  <kbd>↑</kbd>
                  <kbd>↓</kbd> 이동
                </>
              )}
              {(page === 'practice' || page === 'options') && (
                <>
                  <kbd>←</kbd>
                  <kbd>→</kbd> {page === 'practice' ? '스테이지' : '조절'}
                </>
              )}
              {page !== 'help' && (
                <>
                  <kbd>Enter</kbd> {page === 'music' ? '재생 / 정지' : '선택'}
                </>
              )}
              {!main && (
                <>
                  <kbd>Esc</kbd> 뒤로
                </>
              )}
            </div>
            {storageError && <span>기록 저장 불가</span>}
            {main && <small>Ver. 2.8.0　·　{stages.length} STAGES</small>}
          </footer>
        </div>
      )}
    </>
  )
}
