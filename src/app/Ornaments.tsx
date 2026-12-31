import type { ReactNode, CSSProperties } from 'react'
import { Random } from '../game/core/pool'

const rng = new Random(38)
const stars = Array.from({ length: 158 }, (_, i) => ({
  left: rng.next() * 100 + '%',
  top: rng.next() * 100 + '%',
  animationDelay: -rng.next() * 7 + 's',
  animationDuration: rng.next() * 5 + 3 + 's',
  width: (i % 9 === 0 ? 0.35 + rng.next() * 0.67 : 0.064 + rng.next() * 0.15) + 'vh',
}))
export function Stardust() {
  return (
    <div className="dust" aria-hidden>
      {stars.map((style, i) => (
        <i key={i} className={i % 9 ? '' : 'ray'} style={style} />
      ))}
    </div>
  )
}
export function Sky({ ending = false, guide = false }: { ending?: boolean; guide?: boolean }) {
  return (
    <div className={'sky' + (ending ? ' sunrise' : guide ? ' guide' : '')} aria-hidden>
      <div className="mountains" />
      <div className="hero" />
      <div className="twilight" />
      <Stardust />
    </div>
  )
}
export function Star({ className = '' }: { className?: string }) {
  return (
    <svg className={'star ' + className} viewBox="0 0 40 40" fill="currentColor" aria-hidden>
      <path d="m20 0 3.8 15.8L40 20l-16.2 4.2L20 40l-3.8-15.8L0 20l16.2-4.2Z" />
      <path d="m7 7 13 10L33 7 23 20l10 13-13-10L7 33l10-13Z" opacity=".8" />
    </svg>
  )
}
export function Edge() {
  return (
    <div className="edge" aria-hidden>
      {[0, 1, 2, 3].map(k => (
        <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" key={k}>
          <path d="M1 85V1H85M7 67V7H67M1 34 34 1M9 46Q9 9 46 9M2 58 8 51M58 2 51 8" />
          <path
            fill="currentColor"
            stroke="none"
            d="m9 9 17 8-5 1 10 13-13-10-1 5ZM6 34l2 10 2-10-2-5ZM34 6l10 2-10 2-5-2Z"
          />
          <path d="m37 28 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" fill="currentColor" />
        </svg>
      ))}
    </div>
  )
}
export function Crest() {
  return (
    <svg viewBox="0 0 320 98" className="crest" fill="none" stroke="currentColor" aria-hidden>
      {[1, -1].map(s => (
        <g key={s} transform={'translate(160 0) scale(' + s + ' 1)'}>
          <path d="M6 58C32 58 44 42 66 42L150 42M18 62Q43 49 66 49L98 49M38 56 70 56 108 48" />
          <path
            fill="currentColor"
            stroke="none"
            d="M17 61C57 29 65 49 118 32 90 52 59 35 17 61ZM51 60Q63 53 101 52 84 58 51 60ZM82 42l14-2 24 2-24 2Z"
          />
          <path d="m120 42 8-3 8 3-8 3Zm-84-5-4-5 4-5 4 5Z" />
        </g>
      ))}
      <circle cx="160" cy="47" r="37" strokeDasharray="1 4" />
      <circle cx="160" cy="47" r="29" strokeWidth=".65" />
      <path d="M136 30A29 29 0 1 0 184 30Q192 63 160 70 128 63 136 30Z" fill="currentColor" />
      <path
        fill="currentColor"
        d="m160 3 4.5 32L180 22l-11 16 32 5-32 4 10 14-15-11-4 42-4-42-15 11 10-14-32-4 32-5-11-16 15.5 13Z"
      />
      <path d="m160 27 5 15-5 16-5-16Z" stroke="#fff4c5" fill="#26335b" />
      <path d="m160 35 2 7-2 7-2-7Z" fill="#fff" />
    </svg>
  )
}
export function Logo() {
  return (
    <div className="logo">
      <div className="astrolabe" aria-hidden>
        <svg viewBox="-200 -200 400 400" fill="none" stroke="currentColor">
          {[196, 185, 158, 132].map(r => (
            <circle r={r} key={r} strokeWidth=".5" />
          ))}
          <circle r="191" strokeWidth="4" strokeDasharray="0.5 5" />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={'rotate(' + i * 30 + ')'}>
              <path strokeWidth=".5" d="M0-195 5-170 0-149-5-170ZM0-185 131 131 -171-71Z" />
              <path d="M-5-185 0-194 5-185 0-176Z" fill="currentColor" />
            </g>
          ))}
        </svg>
      </div>
      <Crest />
      <h1 aria-label="Astral Requiem">
        <span>Astral</span>
        <span>Requiem</span>
      </h1>
      <div className="subtitle">
        <i />
        마녀의 종언
        <i />
      </div>
    </div>
  )
}

export function Panel({
  title,
  sub,
  children,
  wide = false,
  style,
}: {
  title: string
  sub: string
  children: ReactNode
  wide?: boolean
  style?: CSSProperties
}) {
  return (
    <section className={'panel' + (wide ? ' wide' : '')} style={style}>
      <div className="heading">
        <small>
          <Star />
          {sub}
          <Star />
        </small>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  )
}
type IconName = 'sound' | 'mute' | 'full' | 'exit' | 'back' | 'pause' | 'note' | 'check' | 'arrow'
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d={
          {
            sound: 'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
            mute: 'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6',
            full: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
            exit: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
            back: 'M21 12H3l7-7M3 12l7 7',
            pause: 'M8 5v14m8-14v14',
            note: 'M9 18V5l11-2v13M9 9l11-2M9 18a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 16a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
            check: 'M4 12l5 5L20 6',
            arrow: 'm9 5 7 7-7 7',
          }[name]
        }
      />
    </svg>
  )
}
