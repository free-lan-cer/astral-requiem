import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { Clock } from '../game/core/loop'
import { Keys } from '../game/core/input'
import { finaleCycle, finaleNames } from '../game/combat/spells'
import { finalePart } from '../game/combat/formations'
import type { World } from '../game/core/world'
import { type Orchestra } from '../game/systems/sound'
import { createView, type BattleView } from '../game/render/battle'
import { difficulties } from '../data/patterns'
import { spellIcon, musicTitle, replies } from '../data/stages'
import { picture, background } from '../data/files'
import type { Profile } from './save'
import { Icon, Star } from './Ornaments'

export const scoreText = (n: number) => n.toLocaleString('en-US', { minimumIntegerDigits: 9 })
export const stageNo = (n: number) => String(n + 1).padStart(2, '0')
export const formatTime = (n: number) =>
  Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
export const skills = [
  ['salvo', 'Z', '마력탄', '확산 사격 · Shift 집중 유도 · V 자동 연사'],
  ['lumen', 'Ctrl', '마력 포격', '마력 100에서 대형 유도탄 발사'],
  ['novaheart', 'X', '폭탄', '탄막 소거 · 별빛 폭발'],
]
function FieldText({ w }: { w: World }) {
  const p = w.player
  const chapter = finalePart(Math.floor(Math.max(0, w.timer - 1) / finaleCycle))
  const badge = <img className="spell-art" src={picture(spellIcon(w.start.stage, w.phase))} alt="" />
  const tip =
    w.elapsed < 350
      ? '방향키 이동  ·  Space 상승  ·  V 자동 연사'
      : w.elapsed < 720
        ? 'Shift를 누르면 저속 이동'
        : w.elapsed < 1120
          ? 'Z 확산 사격 · Shift 집중 사격과 청록색 유도탄'
          : w.elapsed < 1500
            ? '마력 100에서 Ctrl로 포격  ·  X로 탄막 소거'
            : ''
  return (
    <>
      {w.state === 'road' && w.time < 172 && (
        <div className="banner">
          <small>STAGE {stageNo(w.start.stage)}</small>
          <h2>{w.scene.name}</h2>
        </div>
      )}
      {w.warning && (
        <div className="danger">
          WARNING<small>결계의 주인 출현</small>
        </div>
      )}
      {w.state === 'arrival' && (
        <div className="banner arrival">
          {badge}
          <small>PHASE {stageNo(w.phase)}</small>
          <h2>{w.phase || w.spellPractice ? w.spell.name : w.scene.witch}</h2>
          {w.spellPractice && <p>폭탄 사용 불가 · 한 번 피격되면 실패</p>}
          {w.survival && <p>60초 생존 · 공격으로 무너뜨릴 수 없습니다</p>}
          {!w.phase && !w.spellPractice && <p>“{w.scene.intro}”</p>}
        </div>
      )}
      {w.state === 'boss' && (
        <div className="bossbar">
          <div>
            <small>
              {stageNo(w.phase)} / {stageNo(w.scene.phases.length - 1)}
            </small>
            {badge}
            <b>{w.survival ? '생존 ' + (chapter + 1) + '/3 · ' + finaleNames[chapter] : w.spell.name}</b>
            <strong>{Math.max(0, w.spell.seconds - Math.floor(w.timer / 60))}</strong>
          </div>
          <div className="bar">
            <i
              style={{
                width:
                  (w.survival ? 1 - w.timer / (w.spell.seconds * 60) : w.boss.hp / w.boss.max) * 100 + '%',
              }}
            />
          </div>
        </div>
      )}
      {w.state === 'collapse' && w.timer > 36 && (
        <div className="banner">
          <small>BARRIER BREAK</small>
          <h2>결계 해방</h2>
          {!w.start.practice && !w.finalStage && <p>생명력 회복 · 다음 결계로 이동</p>}
        </div>
      )}
      <div className="field-hint">
        {w.insufficient
          ? '마력이 가득 차야 포격할 수 있습니다'
          : w.exposed
            ? '핵 노출 · 포격 피해 증가'
            : w.start.stage === 0 && w.state === 'road'
              ? tip
              : ''}
      </div>
      {p.charge > 0 && (
        <div
          className="charge"
          style={{
            left: Math.min(92, Math.max(8, p.x / 4.8)) + '%',
            top: (p.y > 580 ? p.y - 47 : p.y + 36) / 6.4 + '%',
          }}
        >
          <i style={{ width: (p.charge / 42) * 100 + '%', background: p.mana < 25 ? '#ff7793' : '' }} />
        </div>
      )}
    </>
  )
}
type Props = {
  world: World
  profile: Profile
  audio: Orchestra
  onPause: () => void
  onFinish: () => void
  overlay: boolean
}
export function Battle({ world: w, profile, audio, onPause, onFinish, overlay }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const previous = useRef<BattleView | undefined>(undefined)
  const held = useRef(new Keys())
  const directions = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState<World>()
  const ready = loaded === w
  useEffect(
    () => () => {
      previous.current?.destroy()
      previous.current = undefined
    },
    [],
  )
  const [failure, setFailure] = useState(false)
  const [, refresh] = useState(0)
  const latest = useRef({ profile, onPause, onFinish })
  latest.current = { profile, onPause, onFinish }
  useLayoutEffect(() => {
    let destroyed = false,
      id = 0,
      view: BattleView | undefined,
      lastUpdate = 0
    const clock = new Clock(),
      keys = held.current
    setFailure(false)
    const pause = () => {
      if (!w.paused && !w.finished) {
        keys.clear()
        clock.reset()
        if (!destroyed) latest.current.onPause()
      }
    }
    function reflectMovement() {
      const hud = directions.current
      if (!hud) return
      for (const key of ['left', 'up', 'down', 'right'] as const) hud.classList.toggle(key, keys.input[key])
    }
    function press(e: KeyboardEvent) {
      if (w.paused || w.finished) return
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault()
        pause()
        return
      }
      keys.handle(e)
      reflectMovement()
    }
    function lift(e: KeyboardEvent) {
      keys.handle(e)
      reflectMovement()
    }
    function hidden() {
      if (document.hidden) pause()
    }
    function frame(now: number) {
      if (!view || destroyed) return
      if (w.paused) {
        keys.clear()
        reflectMovement()
        clock.reset()
        id = requestAnimationFrame(frame)
        return
      }
      clock.run(now, false, () => {
        w.step(keys.input)
        keys.consumed()
      })
      reflectMovement()
      view.draw(latest.current.profile.options)
      if (!w.finished) audio.syncBattle(w.music, w.musicSeconds)
      if (w.state === 'road' && w.time >= w.roadLength - 720) audio.preload('witch' + (w.start.stage + 1))
      if (w.state === 'collapse' && !w.start.practice && !w.finalStage)
        audio.preload('road' + (w.start.stage + 2))
      audio.loop('stream', !!w.player.beam)
      if (!w.player.charge) audio.loop('charge', false)
      if (now - lastUpdate > 70 || w.finished) {
        refresh(w.time)
        lastUpdate = now
      }
      if (w.finished) {
        audio.loop('stream', false)
        audio.loop('charge', false)
        if (w.state === 'lost' || w.start.practice) keys.clear()
        latest.current.onFinish()
        return
      }
      id = requestAnimationFrame(frame)
    }
    w.sound = audio.effect
    window.addEventListener('keydown', press, true)
    window.addEventListener('keyup', lift, true)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', hidden)
    createView(w, previous.current, () => destroyed)
      .then(stage => {
        if (!stage) return
        if (destroyed) {
          if (previous.current !== stage) stage.destroy()
          return
        }
        previous.current = view = stage
        if (!stage.screen.canvas.isConnected) wrap.current!.appendChild(stage.screen.canvas)
        setLoaded(w)
        view.draw(latest.current.profile.options)
        hidden()
        id = requestAnimationFrame(frame)
      })
      .catch(e => {
        if (destroyed) return
        console.error(e)
        setFailure(true)
        pause()
      })
    return () => {
      destroyed = true
      cancelAnimationFrame(id)
      audio.loop('stream', false)
      audio.loop('charge', false)
      window.removeEventListener('keydown', press, true)
      window.removeEventListener('keyup', lift, true)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [w, audio])
  const p = w.player,
    l = w.start.level
  return (
    <div className="battle">
      <div className="battle-art" style={{ backgroundImage: background('stage/' + w.scene.art) }} />
      {['route', 'arena'].map((kind, i) => (
        <div
          key={kind}
          className="battle-art"
          style={{
            backgroundImage: background('stage/' + kind + (w.start.stage + 1)),
            opacity: w.scenery[i],
          }}
        />
      ))}
      <aside className="left-hud hud">
        <div className="chapter">
          <small>STAGE {stageNo(w.start.stage)}</small>
          <h2>{w.scene.name}</h2>
          <span>
            {w.spellPractice ? '스펠 연습' : w.start.practice ? '연습 모드' : '스토리 모드'} · {difficulties[l].label}
          </span>
        </div>
        <div className="portrait">
          <img src={picture('sprite/' + w.scene.body)} alt="" />
          <p>{w.scene.witch}</p>
          {w.state === 'arrival' && w.phase === 0 && (
            <div className="reply">
              <b>세렌</b>“{replies[w.start.stage]}”
            </div>
          )}
        </div>
        <div className="now">
          <Icon name="note" />
          <span>{musicTitle(w.music)}</span>
        </div>
      </aside>
      <div className="field">
        <div ref={wrap} className="scene" />
        {!ready ? (
          <div className="banner">
            <small>{failure ? '그래픽 초기화 실패' : '결계를 여는 중'}</small>
          </div>
        ) : (
          <FieldText w={w} />
        )}
      </div>
      <aside className="right-hud hud">
        <div className="scores">
          <small>HIGH SCORE</small>
          <div>{scoreText(Math.max(profile.best[l], w.start.practice ? 0 : w.score))}</div>
          <small>SCORE</small>
          <strong>{scoreText(w.score)}</strong>
        </div>
        <div className="resources">
          <div>
            <span>생명력</span>
            <strong className="life" aria-label={p.lives + '개'}>
              {Array.from({ length: p.lives }, (_, i) => (
                <span key={i}>♥</span>
              ))}
            </strong>
          </div>
          <div>
            <span>폭탄</span>
            <strong className="bomb" aria-label={p.bombs + '개'}>
              {w.spellPractice && <small>봉인</small>}
              {Array.from({ length: p.bombs }, (_, i) => (
                <Star key={i} />
              ))}
            </strong>
          </div>
          <div>
            <span>기본 화력</span>
            <b className="power">
              {p.tier === 4 ? 'MAX' : 'Lv. ' + p.tier + ' · ' + Math.floor(p.power) + '%'}
            </b>
          </div>
          <div className="bar power">
            <i style={{ width: p.power + '%' }} />
          </div>
          <div>
            <span>마력</span>
            <b>
              {Math.floor(p.mana)}% <em>{p.mana >= 100 ? '포격 준비' : '충전 중'}</em>
            </b>
          </div>
          <div className="bar">
            <i style={{ width: p.mana + '%' }} />
          </div>
        </div>
        <div className="hotkeys">
          <div className="directions" ref={directions} aria-label="이동 입력" data-y={Math.round(p.y)}>
            <kbd>←</kbd>
            <kbd title="↑ / W / Space / 숫자패드 8">↑</kbd>
            <kbd>↓</kbd>
            <kbd>→</kbd>
          </div>
          {skills.filter(([,key]) => !w.spellPractice || key !== 'X').map(([id, key, label]) => (
            <div
              key={id}
              className={(key === 'Ctrl' && p.mana < 100) || (key === 'X' && !p.bombs) ? 'empty' : ''}
            >
              <img src={picture('skill/' + id)} alt="" />
              <span>{key === 'Z' && held.current.autoFire ? '자동 연사' : label}</span>
              <kbd>{key === 'Z' ? 'Z / V' : key}</kbd>
            </div>
          ))}
          <div>
            <span>집중 사격</span>
            <kbd>Shift</kbd>
          </div>
        </div>
      </aside>
      {!overlay && (
        <button className="minor pause" onClick={onPause} aria-label="일시정지">
          <Icon name="pause" />
        </button>
      )}
    </div>
  )
}
