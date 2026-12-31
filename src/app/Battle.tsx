import { useState, useEffect, useRef } from 'react'
import { Clock } from '../game/core/loop'
import { Keys } from '../game/core/input'
import type { World } from '../game/core/world'
import { type Orchestra } from '../game/systems/sound'
import { createView, type BattleView } from '../game/render/battle'
import { difficulties } from '../data/patterns'
import { musicTitle, replies } from '../data/stages'
import { picture, background } from '../data/files'
import type { Profile } from './save'
import { Icon, Star } from './Ornaments'

export const scoreText = (n: number) => n.toLocaleString('en-US', { minimumIntegerDigits: 9 })
export const stageNo = (n: number) => String(n + 1).padStart(2, '0')
export const formatTime = (n: number) =>
  Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
export const skills = [
  ['volley', 'Z', '마력탄', '누르고 있으면 연사'],
  ['cannon', 'X', '마력 포격', '누른 뒤 떼면 발사 · 마력 25 이상'],
  ['requiem', 'C', '레퀴엠', '탄막 소거 · 무적 포격'],
]
function FieldText({ w }: { w: World }) {
  const p = w.player
  const guard = w.enemies.find(e => e.spawn.rank === 2)
  const tip =
    w.elapsed < 350
      ? '방향키로 이동  ·  Z로 연사'
      : w.elapsed < 720
        ? 'Shift를 누르면 저속 이동'
        : w.elapsed < 1120
          ? '탄에 스치면 마력 충전'
          : w.elapsed < 1500
            ? 'X를 모았다 떼면 포격  ·  C로 탄막 소거'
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
          <small>PHASE {stageNo(w.phase)}</small>
          <h2>{w.phase ? w.spell.name : w.scene.witch}</h2>
          {!w.phase && <p>“{w.scene.intro}”</p>}
        </div>
      )}
      {w.state === 'boss' && (
        <div className="bossbar">
          <div>
            <small>
              {stageNo(w.phase)} / {stageNo(w.scene.phases.length - 1)}
            </small>
            <b>{w.spell.name}</b>
            <strong>{Math.max(0, w.spell.seconds - Math.floor(w.timer / 60))}</strong>
          </div>
          <div className="bar">
            <i style={{ width: (w.boss.hp / w.boss.max) * 100 + '%' }} />
          </div>
        </div>
      )}
      {guard && (
        <div className="bossbar">
          <div>결계의 파수꾼</div>
          <div className="bar">
            <i style={{ width: (guard.hp / guard.max) * 100 + '%' }} />
          </div>
        </div>
      )}
      {w.state === 'collapse' && w.timer > 36 && (
        <div className="banner">
          <small>BARRIER BREAK</small>
          <h2>결계 해방</h2>
        </div>
      )}
      <div className="field-hint">
        {w.insufficient
          ? '마력 25 이상 필요'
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
          <i style={{ width: (p.charge / 90) * 100 + '%', background: p.mana < 25 ? '#ff7793' : '' }} />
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
  const [ready, setReady] = useState(false)
  const [failure, setFailure] = useState(false)
  const [, refresh] = useState(0)
  const latest = useRef({ profile, onPause, onFinish })
  latest.current = { profile, onPause, onFinish }
  useEffect(() => {
    let destroyed = false,
      id = 0,
      view: BattleView | undefined,
      lastUpdate = 0
    const clock = new Clock(),
      keys = new Keys()
    const pause = () => {
      if (!w.paused && !w.finished) {
        keys.clear()
        clock.reset()
        latest.current.onPause()
      }
    }
    function press(e: KeyboardEvent) {
      if (w.paused || w.finished) return
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault()
        pause()
        return
      }
      keys.handle(e)
    }
    function lift(e: KeyboardEvent) {
      keys.handle(e)
    }
    function hidden() {
      if (document.hidden) pause()
    }
    function frame(now: number) {
      if (!view || destroyed) return
      if (w.paused) {
        keys.clear()
        clock.reset()
        id = requestAnimationFrame(frame)
        return
      }
      clock.run(now, false, () => w.step(keys.input))
      view.draw(latest.current.profile.options)
      if (!w.finished) audio.syncBattle(w.music, w.musicSeconds)
      audio.loop('stream', !!w.player.beam)
      if (!w.player.charge) audio.loop('charge', false)
      if (now - lastUpdate > 70 || w.finished) {
        refresh(w.time)
        lastUpdate = now
      }
      if (w.finished) {
        audio.loop('stream', false)
        audio.loop('charge', false)
        latest.current.onFinish()
        return
      }
      id = requestAnimationFrame(frame)
    }
    w.sound = audio.effect
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', lift)
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', hidden)
    createView(w)
      .then(stage => {
        if (destroyed) {
          stage.destroy()
          return
        }
        view = stage
        wrap.current!.appendChild(stage.screen.canvas)
        setReady(true)
        view.draw(latest.current.profile.options)
        hidden()
        id = requestAnimationFrame(frame)
      })
      .catch(e => {
        console.error(e)
        setFailure(true)
        pause()
      })
    return () => {
      destroyed = true
      cancelAnimationFrame(id)
      view?.destroy()
      audio.loop('stream', false)
      audio.loop('charge', false)
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', lift)
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [w, audio])
  const p = w.player,
    l = w.start.level
  return (
    <div className="battle">
      <div className="battle-art" style={{ backgroundImage: background('stage/' + w.scene.art) }} />
      <aside className="left-hud hud">
        <div className="chapter">
          <small>STAGE {stageNo(w.start.stage)}</small>
          <h2>{w.scene.name}</h2>
          <span>
            {w.start.practice ? '연습 모드' : '스토리 모드'} · {difficulties[l].label}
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
            <span>잔기</span>
            <strong className="life" aria-label={p.lives + '개'}>
              {Array.from({ length: p.lives }, (_, i) => (
                <span key={i}>♥</span>
              ))}
            </strong>
          </div>
          <div>
            <span>필살기</span>
            <strong className="bomb" aria-label={p.bombs + '개'}>
              {Array.from({ length: p.bombs }, (_, i) => (
                <Star key={i} />
              ))}
            </strong>
          </div>
          <div>
            <span>마력</span>
            <b>
              {Math.floor(p.mana)} <em>/ 100</em>
            </b>
          </div>
          <div className="bar">
            <i style={{ width: p.mana + '%' }} />
          </div>
          <div className={w.grazeFlash ? 'glint' : ''}>
            <span>그레이즈</span>
            <b>{w.grazes.toLocaleString()}</b>
          </div>
        </div>
        <div className="hotkeys">
          {skills.map(([id, key, label]) => (
            <div
              key={id}
              className={(key === 'X' && p.mana < 25) || (key === 'C' && !p.bombs) ? 'empty' : ''}
            >
              <img src={picture('skill/' + id)} alt="" />
              <span>{label}</span>
              <kbd>{key}</kbd>
            </div>
          ))}
          <div>
            <span>저속 이동</span>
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
