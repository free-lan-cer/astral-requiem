import type { Trial, TrialId, Refuge } from '../combat/trials'
import { TAU } from '../core/pool'
import type { Source } from './textures'

const inks: Record<TrialId, [string, string]> = {
  teardrop: ['#af55ff', '#ffbadf'],
  twoWay: ['#2f9cff', '#98ffff'],
  stopHand: ['#f9862c', '#ffed97'],
  redThread: ['#ff244e', '#ffcec3'],
  brokenHalo: ['#f9943b', '#fff5ae'],
  backwash: ['#2c83ff', '#a7ffef'],
  crescent: ['#ff5622', '#ffdf88'],
  rift: ['#a341fd', '#ffbcf9'],
}

function contour(area: Refuge) {
  const path = new Path2D()
  for (const ring of area.paths) {
    path.moveTo(ring[0].x, ring[0].y)
    for (const p of ring) path.lineTo(p.x, p.y)
    path.closePath()
  }
  return path
}

// The cast builds up in the dangerous area, leaving actual holes in the effect.
// Render only the current attack, including the inside of the broken halo.
export function drawTrial(canvas: HTMLCanvasElement, art: Source, trial: Trial, t: number, dim: boolean) {
  const c = canvas.getContext('2d')!
  const { id, current, until, warning, side, index } = trial
  const [ink, light] = inks[id]
  const active = until <= 0
  const charge = active ? 1 : 1 - until / warning
  const intensity = (active ? 1 : 0.42 + 0.38 * charge) * (dim ? 0.78 : 1)
  const edge = contour(current)
  const field = new Path2D(edge)
  field.rect(0, 0, 480, 640)
  c.clearRect(0, 0, 480, 640)
  c.save()
  c.clip(field, 'evenodd')
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const wash = c.createLinearGradient(0, 45, 0, 560)
  wash.addColorStop(0, ink + '00')
  wash.addColorStop(0.5, ink + '50')
  wash.addColorStop(1, ink + '81')
  c.globalAlpha = intensity
  c.fillStyle = wash
  c.fillRect(0, 0, 480, 640)
  c.globalCompositeOperation = 'lighter'

  function stroke(alpha: number, width = 1, color = light) {
    c.globalAlpha = alpha * intensity
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function line(x: number, y: number, u: number, v: number) {
    c.moveTo(x, y)
    c.lineTo(u, v)
  }
  function arc(x: number, y: number, r: number) {
    c.moveTo(x + r, y)
    c.arc(x, y, r, 0, TAU)
  }
  function relic(x: number, y: number, size: number, angle = 0, alpha = 1) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.globalAlpha = alpha * (0.55 + 0.45 * intensity)
    const scale = size / Math.max(art.width, art.height)
    c.drawImage(
      art,
      (-art.width * scale) / 2,
      (-art.height * scale) / 2,
      art.width * scale,
      art.height * scale,
    )
    c.restore()
  }
  const { x, y } = current.target
  switch (id) {
    case 'teardrop':
      // Crystal rain gathers in columns before the deluge.
      c.beginPath()
      for (let i = 0; i < 36; i++) {
        const bx = ((i + 0.5) * 480) / 36
        const by = 80 + ((i * 193 + t * (1.35 + (i % 3) * 0.43)) % 665)
        line(bx, by - 165, bx, by)
        if (i % 2) relic(bx, by, 24 + (i % 4) * 4)
      }
      stroke(0.23, 4, ink)
      stroke(0.58, 1.2)
      break
    case 'twoWay': {
      // Reflections advance from both sides of the mirror seam.
      const mirror = current.paths[0]
      c.beginPath()
      for (const corner of mirror) {
        line(corner.x, 0, corner.x, 640)
        line(0, corner.y, 480, corner.y)
      }
      stroke(0.24, 6, ink)
      stroke(0.6, 1)
      for (let i = 0; i < 8; i++) {
        const by = 150 + ((i * 131 + t * 0.65) % 510)
        const dx = 44 + Math.abs(Math.sin(t * 0.017 + i)) * 168
        for (const dir of [-1, 1]) {
          const bx = 240 + dir * dx
          c.beginPath()
          line(bx - 95, by + 135, bx + 95, by - 135)
          stroke(0.32, 2)
          relic(bx, by, 30 + 14 * Math.sin(t * 0.12 + i), dir * 0.35)
        }
      }
      break
    }
    case 'stopHand': {
      relic(240, 315, 155, t * 0.005)
      c.beginPath()
      for (const r of [117, 126, 240, 248]) arc(240, 315, r)
      for (let i = 0; i < 60; i++) {
        const a = (i * TAU) / 60,
          dx = Math.cos(a),
          dy = Math.sin(a)
        const end = i % 5 === 0 ? 288 : 258
        line(240 + dx * 240, 315 + dy * 240, 240 + dx * end, 315 + dy * end)
        if (i % 5 === 0) line(240 + dx * 85, 315 + dy * 85, 240 + dx * 420, 315 + dy * 420)
      }
      stroke(0.62, 1.45)
      const hand = Math.atan2(y - 315, x - 240) - side * (1 - charge) * 1.68
      c.beginPath()
      line(240, 315, 240 + 225 * Math.cos(hand), 315 + 225 * Math.sin(hand))
      stroke(0.54, 9, ink)
      stroke(0.94, 2.6)
      break
    }
    case 'redThread':
    case 'rift': {
      // Silken threads span each knot. The rift splinters along its facets.
      const silk = id === 'redThread'
      for (const ring of current.paths) {
        for (let j = 1; j < ring.length; j++) {
          const p = ring[j - 1],
            q = ring[j]
          const angle = Math.atan2(q.y - p.y, q.x - p.x)
          const dx = Math.cos(angle),
            dy = Math.sin(angle)
          const gap = 13 + (1 - charge) * 28
          c.beginPath()
          for (let i = -4; i <= 4; i++) {
            const bx = p.x - i * dy * gap,
              by = p.y + i * dx * gap
            if (silk) {
              const slack = (1 - charge) * Math.sin(i + t * 0.025) * 34
              c.moveTo(bx - dx * 600, by - dy * 600)
              c.quadraticCurveTo(bx + slack, by, bx + dx * 600, by + dy * 600)
            } else {
              c.moveTo(bx - dx * 650, by - dy * 650)
              for (let k = -9; k <= 9; k++) {
                const depth = Math.sin(i * 19 + k * 37 + j) * 9
                c.lineTo(bx + dx * k * 65 + depth, by + dy * k * 65)
              }
            }
          }
          stroke(0.21, silk ? 1 : 1.5)
          for (const sign of [-1, 1]) {
            const d = sign * (38 + (1 - charge) * 185)
            relic(p.x + dx * d, p.y + dy * d, silk ? 49 : 38, angle + 0.9)
          }
        }
      }
      break
    }
    case 'brokenHalo': {
      const r = index % 2 ? 85 : 133
      c.beginPath()
      for (let i = 0; i < 5; i++) arc(240, 456, 24 + ((i * 67 + t * 1.4) % 335))
      stroke(0.35, 1.4)
      c.beginPath()
      for (let i = 0; i < 32; i++) {
        const a = (TAU * i) / 32 + t * 0.006,
          dx = Math.cos(a),
          dy = Math.sin(a)
        line(240 + dx * 14, 456 + dy * 14, 240 + dx * 427, 456 + dy * 427)
        if (i % 2 === 0) {
          const radius = r + 55 + (1 - charge) * 71
          relic(240 + dx * radius, 456 + dy * radius, 63, a + 1.2)
        }
      }
      stroke(0.28, 1.6)
      if (index % 2 === 0) relic(240, 456, 116, -0.7)
      break
    }
    case 'backwash': {
      for (let i = 0; i < 19; i++) {
        const wave = (k: number) => 84 + i * 33 + 23 * Math.sin(k * 0.016 + t * 0.029 + i * 0.35)
        c.beginPath()
        c.moveTo(0, wave(0))
        for (let k = 8; k <= 480; k += 8) c.lineTo(k, wave(k))
        stroke(0.27, 7, ink)
        stroke(0.53, 1.35)
        const bx = ((i * 179 + t * 1.25) % 560) - 40
        if (i % 2 === 0) relic(bx, wave(bx), 47, 0.25 * Math.sin(t * 0.07 + i))
        c.beginPath()
        for (let j = 0; j < 5; j++) arc((bx + 91 * j) % 480, wave(bx) - 17 - j * 5, 2 + j * 0.83)
        stroke(0.44)
      }
      break
    }
    case 'crescent': {
      const sign = x > 240 ? 1 : -1
      const sun = 240 - sign * (68 + 86 * (1 - charge))
      c.beginPath()
      for (let i = 0; i < 56; i++) {
        const a = (TAU * i) / 56 + t * 0.006
        const dx = Math.cos(a),
          dy = Math.sin(a)
        line(sun + dx * 118, y + dy * 118, sun + dx * (270 + 95 * (i % 2)), y + dy * (270 + 95 * (i % 2)))
        if (i % 7 === 0) relic(240 + Math.cos(a) * 187, y + Math.sin(a) * 187, 53, a)
      }
      stroke(0.46, 1.45)
      c.beginPath()
      arc(sun, y, 114)
      arc(sun, y, 121)
      arc(240, y, 142)
      stroke(0.68, 2.4)
      relic(sun, y, 137, sign * 0.32)
      break
    }
  }
  // Rim light spills outwards only. The inner edge stays on the collision path.
  c.strokeStyle = ink
  c.globalAlpha = intensity * 0.35
  c.lineWidth = 22
  c.stroke(edge)
  c.lineWidth = 9
  c.globalAlpha = intensity * 0.84
  c.stroke(edge)
  c.strokeStyle = active ? '#fff' : light
  c.globalAlpha = active ? 1 : 0.64 + 0.36 * charge
  c.lineWidth = active ? 6 : 2 + 2 * charge
  c.stroke(edge)
  c.restore()
}
