import { useEffect, useState, useRef, useLayoutEffect, type ReactNode } from 'react'
import { levels, difficulties, type Level } from '../data/patterns'
import { picture, background } from '../data/files'
import { stages, tracks, musicTitle } from '../data/stages'
import { World, type Start } from '../game/core/world'
import { Orchestra } from '../game/systems/sound'
import { restore, save, type Options, type Profile } from './save'
import { Battle, skills, scoreText, stageNo, formatTime } from './Battle'
import { Sky, Edge, Logo, Panel, Star, Icon } from './Ornaments'

type Page =
  | 'title'
  | 'difficulty'
  | 'practice'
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
        <p>세렌과 함께 별의 기억을 빼앗은 여섯 마녀의 결계를 해방하세요.</p>
        {skills.map(([key, hot, label, desc]) => (
          <div key={key}>
            <img src={picture('skill/' + key)} alt="" />
            <b>{label}</b>
            <kbd>{hot}</kbd>
            <span>{desc}</span>
          </div>
        ))}
        <div>
          <b>이동</b>
          <kbd>방향키 / WASD</kbd>
        </div>
        <div>
          <b>저속 이동 · 집중 사격 · 피격점 표시</b>
          <kbd>Shift</kbd>
        </div>
        <div>
          <b>일시정지</b>
          <kbd>Esc</kbd>
        </div>
        <p>
          적을 쓰러뜨리거나 탄에 스치면 마력이 찹니다.
          <br />
          포격은 적탄을 통과합니다. 탄을 지울 때는 필살기를 쓰세요.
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
              {i === 0 ? '타이틀' : i === 13 ? '엔딩' : Math.ceil(i / 2) + (i % 2 ? '면' : '면 보스')}
            </em>
          </button>
        ))}
      </div>
    </Panel>
  )
}
function Practice({
  stage,
  level,
  stageChange,
  setLevel,
  start,
}: {
  stage: number
  level: Level
  stageChange: (i: number) => void
  setLevel: (l: Level) => void
  start: (s: Start) => void
}) {
  const s = stages[stage]
  function move(n: number) {
    stageChange(rotate(stage + n, stages.length))
  }
  return (
    <Panel title="스테이지 연습" sub="Practice" wide>
      <div className="practice">
        <div className="picker">
          <button className="prev" aria-label="이전 스테이지" onClick={() => move(-1)}>
            <Icon name="arrow" />
          </button>
          <div>
            <small>STAGE {stageNo(stage)}</small>
            <b>{s.name}</b>
          </div>
          <button aria-label="다음 스테이지" onClick={() => move(1)}>
            <Icon name="arrow" />
          </button>
        </div>
        <div className="stage-selection">
          {stages.map((item, i) => (
            <button
              key={item.art}
              aria-pressed={i === stage}
              onClick={() => stageChange(i)}
              title={item.name}
              style={{ backgroundImage: background('stage/' + item.art) }}
            >
              {stageNo(i)}
            </button>
          ))}
        </div>
        <div className="levels">
          {levels.map(l => (
            <button key={l} data-nav aria-pressed={l === level} onClick={() => setLevel(l)}>
              {difficulties[l].label}
            </button>
          ))}
        </div>
        <div className="phase-grid">
          <div className="witch-preview">
            <img alt="" src={picture('sprite/' + s.body)} />
            <span>{s.witch}</span>
          </div>
          <div>
            <button data-nav data-default onClick={() => start({ level, stage, practice: true })}>
              스테이지 전체
              <Icon name="arrow" />
            </button>
            {s.phases.map((p, i) => (
              <button
                data-nav
                key={p.name}
                onClick={() => start({ level, stage, phase: i, practice: true })}
              >
                <small>{stageNo(i)}</small>
                {p.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  )
}

export function App() {
  const [profile, setProfile] = useState(initial)
  const [page, show] = useState<Page>('title')
  const [world, setWorld] = useState<World>()
  const [level, setLevel] = useState<Level>('normal')
  const [stage, setStage] = useState(0)
  const [muted, setMuted] = useState(false)
  const [full, setFull] = useState(false)
  const [gameId, setId] = useState(0)
  const [storageError, setError] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const inGame = page === 'battle',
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
    setWorld(w)
    show('battle')
    setId(id => id + 1)
    audio.prepareBattle(w.music)
  }
  function pause() {
    world?.pause(true)
    audio.pause(true)
    show('pause')
  }
  function resume() {
    world?.pause(false)
    audio.pause(false)
    show('battle')
  }
  function leave(to: Page = 'title') {
    setWorld(undefined)
    show(to)
    audio.play(to === 'ending' ? 'ending' : 'title')
  }
  function finish() {
    if (!world) return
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
    show('result')
    audio.pause(true)
    if (world.state === 'clear' && i === 5 && !practice) {
      audio.play('ending')
    }
  }
  function back() {
    if (main || inGame) return
    if (page === 'pause') resume()
    else if (page === 'options' && world) show('pause')
    else if (page === 'result' && world?.start.practice) leave('practice')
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
      const dir = ['ArrowDown', 'KeyS', 'ArrowRight', 'KeyD'].includes(e.code)
        ? 1
        : ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA'].includes(e.code)
          ? -1
          : 0
      const sideways = ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)
      if (dir) {
        e.preventDefault()
        if (sideways && page === 'practice') setStage(rotate(stage + dir, 6))
        else if (sideways && el instanceof HTMLInputElement) {
          const key = idx ? 'sfx' : 'bgm'
          setMuted(false)
          store({
            ...profile,
            options: { ...profile.options, [key]: Math.min(100, Math.max(0, Number(el.value) + dir * 5)) },
          })
        } else if (sideways && page === 'music') highlight(all[rotate(idx + 7, 14)])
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
      {world && !ending ? (
        <Battle
          key={gameId}
          world={world}
          profile={profile}
          audio={audio}
          onPause={pause}
          onFinish={finish}
          overlay={!inGame}
        />
      ) : (
        <Sky ending={ending} guide={page === 'help'} />
      )}
      {!inGame && (
        <div className={'screen ' + page + (world && !ending ? ' overlay' : '')}>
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
            {page === 'difficulty' && (
              <Panel title="난이도 선택" sub="Story Mode">
                <div className="difficulties">
                  {levels.map(l => (
                    <button
                      key={l}
                      data-nav
                      data-default={l === level ? '' : undefined}
                      onClick={() => {
                        setLevel(l)
                        start({ level: l, practice: false, stage: 0 })
                      }}
                    >
                      <small>{l}</small>
                      <b>{difficulties[l].label}</b>
                      <span>잔기 {difficulties[l].lives}</span>
                      <em>최고 점수　{scoreText(profile.best[l])}</em>
                      {profile.cleared[l] > 0 && <i>{profile.cleared[l]}/6 클리어</i>}
                    </button>
                  ))}
                </div>
              </Panel>
            )}
            {page === 'practice' && (
              <Practice
                stage={stage}
                stageChange={setStage}
                level={level}
                setLevel={setLevel}
                start={start}
              />
            )}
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
                {world.start.practice && <Menu action={() => leave('practice')}>연습 선택</Menu>}
                <Menu action={() => leave()}>타이틀로</Menu>
              </Panel>
            )}
            {page === 'result' && world && (
              <Panel title={win ? '결계 해방' : '게임 오버'} sub={win ? 'Stage Clear' : 'Game Over'}>
                <div className="summary">
                  <p>
                    {world.start.phase === undefined ? world.scene.name : world.spell.name} ·{' '}
                    {difficulties[level].label}
                  </p>
                  <strong>{scoreText(world.score)}</strong>
                  <div>
                    격파 {world.kills}　그레이즈 {world.grazes}　피격 {world.misses}
                  </div>
                  {win && (
                    <div>
                      화력 격파 {world.defeated}　시간 생존{' '}
                      {(world.start.phase === undefined ? world.scene.phases.length : 1) - world.defeated}
                    </div>
                  )}
                  {win && world.bonus > 0 && <small>NO MISS +50,000</small>}
                  {win && !world.start.practice && <p>{world.scene.release}</p>}
                </div>
                {win &&
                  !world.start.practice &&
                  (world.start.stage < 5 ? (
                    <Menu action={() => start(world.next())}>다음 스테이지</Menu>
                  ) : (
                    <Menu action={() => show('ending')}>엔딩 보기</Menu>
                  ))}
                <Menu action={() => start(world.start)}>다시 시작</Menu>
                {world.start.practice && <Menu action={() => leave('practice')}>연습 선택</Menu>}
                <Menu action={() => leave()}>타이틀로</Menu>
              </Panel>
            )}
            {ending && world && (
              <div className="fin">
                <Logo />
                <p>
                  긴 밤이 끝나고 도시 위로 별빛이 스며들었다.
                  <br />
                  소녀는 마력포를 내려놓고 첫 아침을 기억에 새겼다.
                </p>
                <small>ALL CLEAR · {difficulties[level].label}</small>
                <strong>{scoreText(world.score)}</strong>
                <Menu action={() => leave()}>타이틀로</Menu>
              </div>
            )}
            {['help', 'music', 'practice', 'options', 'difficulty'].includes(page) && (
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
            {storageError ? <span>기록 저장 불가</span> : main && <small>Ver. 1.0.0</small>}
          </footer>
        </div>
      )}
    </>
  )
}
