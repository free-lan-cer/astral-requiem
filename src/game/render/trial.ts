import { trials, type Trial, type Refuge } from '../combat/trials'
import { TAU } from '../core/pool'

function contour(area: Refuge) {
  const path = new Path2D()
  for (const ring of area.paths) {
    path.moveTo(ring[0].x, ring[0].y)
    for (const p of ring.slice(1)) path.lineTo(p.x, p.y)
    path.closePath()
  }
  return path
}

export function drawTrial(canvas: HTMLCanvasElement, trial: Trial, time: number) {
  const c = canvas.getContext('2d')!
  const { index, total, until, hold, warning, current, next, id } = trial
  const active = until <= 0
  const phase = active ? 1 + until / hold : until / warning
  const safe = contour(current)
  const outside = new Path2D(safe)
  outside.rect(0, 0, 480, 640)
  c.clearRect(0, 0, 480, 640)
  c.save()
  c.clip(outside, 'evenodd')
  c.fillStyle = active ? '#650e32a6' : '#0b0c2891'
  c.fillRect(0, 0, 480, 640)
  c.strokeStyle = active ? '#ff688951' : '#ff9ba11a'
  c.lineWidth = active ? 3 : 1
  c.beginPath()
  for (let x = -660 + (time % 24); x < 500; x += 24) {
    c.moveTo(x, 640)
    c.lineTo(x + 640, 0)
  }
  c.stroke()
  c.restore()
  c.save()
  if (id === 'stopHand') {
    c.strokeStyle = '#c0f8ffc4'
    c.lineWidth = 2
    c.beginPath()
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 48
      c.moveTo(240 + 245 * Math.cos(a), 315 + 245 * Math.sin(a))
      const r = i % 4 === 0 ? 263 : 251
      c.lineTo(240 + r * Math.cos(a), 315 + r * Math.sin(a))
    }
    c.moveTo(240, 315)
    c.lineTo(current.target.x, current.target.y)
    c.stroke()
  }
  if (id === 'redThread' || id === 'rift') {
    c.save()
    c.clip(outside, 'evenodd')
    c.strokeStyle = id === 'redThread' ? '#ff597b88' : '#9c88ff88'
    c.lineWidth = 2
    c.beginPath()
    for (const ring of current.paths) {
      for (let i = 1; i < ring.length; i++) {
        const a = ring[i - 1],
          b = ring[i]
        c.moveTo(a.x + (a.x - b.x) * 10, a.y + (a.y - b.y) * 10)
        c.lineTo(b.x + (b.x - a.x) * 10, b.y + (b.y - a.y) * 10)
      }
    }
    c.stroke()
    c.restore()
  }
  c.strokeStyle = '#ffda88'
  if (next) {
    const end = next.target
    const start = current.target
    c.lineWidth = 2
    c.setLineDash([6, 7])
    c.lineDashOffset = -time * 0.39
    c.stroke(contour(next))
    c.beginPath()
    c.moveTo(start.x, start.y)
    c.lineTo(end.x, end.y)
    c.stroke()
    c.setLineDash([])
    c.save()
    c.translate(end.x, end.y)
    c.rotate(Math.atan2(end.y - start.y, end.x - start.x))
    c.beginPath()
    c.moveTo(-7, -6)
    c.lineTo(3, 0)
    c.lineTo(-7, 6)
    c.stroke()
    c.restore()
  }
  c.fillStyle = active ? '#2dffd935' : '#00dbca2e'
  c.fill(safe, 'evenodd')
  c.shadowColor = '#2dfff4'
  c.shadowBlur = 10
  c.strokeStyle = active ? '#f3ffff' : '#61ffeb'
  c.lineWidth = active ? 4 : 2.6
  c.stroke(safe)
  c.shadowBlur = 0
  const accent = active ? '#ff8fa8' : '#67ffea'
  c.fillStyle = '#051026e6'
  c.beginPath()
  c.roundRect(56, 55, 368, 54, 11)
  c.fill()
  c.strokeStyle = accent
  c.lineWidth = 1
  c.stroke()
  c.fillStyle = '#fff6de'
  c.textAlign = 'center'
  c.font = 'bold 15px sans-serif'
  c.fillText(trials[id] + '   ' + (index + 1) + ' / ' + total, 256, 76)
  c.fillStyle = accent
  c.font = 'bold 13px sans-serif'
  const action = {
    teardrop: '청록 물방울 안으로',
    twoWay: '청록 거울 안으로',
    stopHand: '시침이 가리키는 칸으로',
    redThread: '움직이는 매듭 안으로',
    brokenHalo: index % 2 ? '중심 원 안으로' : '좁아지는 고리 위로',
    backwash: '파도를 따라 물길 안으로',
    crescent: '빛나는 초승달 안으로',
    rift: index ? '움직이는 교차점 안으로' : '좌우 중 한 곳 선택',
  }[id]
  const hint = action + (next ? '   ·   금색 점선은 다음 위치' : '')
  c.fillText(active ? '밝은 영역 안쪽 유지' : hint, 257, 97, 290)
  c.fillStyle = '#082334'
  c.fillRect(94, 106, 292, 4)
  c.fillStyle = accent
  c.fillRect(94, 106, 292 * phase, 4)
  // Anchor the countdown on the frame, away from the player's hit point.
  c.beginPath()
  c.arc(82, 81, 16, -TAU * 0.25, TAU * (phase - 0.25))
  c.lineWidth = 2
  c.stroke()
  c.font = 'bold 12px sans-serif'
  c.fillText(active ? '◆' : (Math.ceil(until / 6) / 10).toFixed(1), 82, 85)
  c.restore()
}
