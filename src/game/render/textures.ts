import { TAU } from '../core/pool'
import type { Scene } from '../../data/stages'
import { picture } from '../../data/files'

export type Source = HTMLCanvasElement | HTMLImageElement
export const inks = ['#ff3168', '#ffae24', '#b778ff', '#ff55cc']
export function tile(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  c.translate(w / 2, h / 2)
  draw(c)
  return canvas
}
function disk(c: CanvasRenderingContext2D, r: number, fill: string | CanvasGradient) {
  c.beginPath()
  c.arc(0, 0, r, 0, TAU)
  c.fillStyle = fill
  c.fill()
}
function gleam(color: string) {
  return tile(128, 128, c => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.22, color + 'dd')
    g.addColorStop(0.6, color + '40')
    g.addColorStop(1, color + '00')
    disk(c, 64, g)
  })
}
function ring(color: string, final = false) {
  return tile(512, 512, c => {
    c.strokeStyle = color
    c.fillStyle = color
    c.lineWidth = 2
    for (const r of [172, 178, 215, 222, 246]) {
      c.beginPath()
      c.arc(0, 0, r, 0, TAU)
      c.stroke()
    }
    for (let i = 0; i < 72; i++) {
      c.rotate(TAU / 72)
      c.fillRect(-1, 222, 2, i % 3 === 0 ? 22 : 9)
      if (i % 6 === 0) {
        c.beginPath()
        c.moveTo(0, 175)
        c.lineTo(10, 192)
        c.lineTo(0, 222)
        c.lineTo(-10, 192)
        c.closePath()
        c.stroke()
        if (final) {
          c.fillRect(-14, 234, 28, 20)
          c.fillRect(-6, 160, 12, 21)
        }
        c.beginPath()
        c.moveTo(0, 172)
        c.lineTo(149, -86)
        c.stroke()
      }
    }
  })
}
function materials() {
  const assets: Record<string, Source> = {
    trial: document.createElement('canvas'),
    dot: tile(4, 4, c => {
      c.fillStyle = '#fff'
      c.fillRect(-2, -2, 4, 4)
    }),
    shade: tile(4, 4, c => {
      c.fillStyle = '#050822'
      c.fillRect(-2, -2, 4, 4)
    }),
    blue: gleam('#2dadff'),
    pink: gleam('#f23fa9'),
    gold: gleam('#ffaf45'),
    magic: ring('#63f7ff'),
    clock: ring('#ffce81', true),
    red: ring('#ff457c', true),
    star: tile(48, 48, c => {
      c.fillStyle = '#fff'
      c.beginPath()
      c.moveTo(0, -24)
      c.quadraticCurveTo(2, -2, 23, 0)
      c.quadraticCurveTo(2, 2, 0, 24)
      c.quadraticCurveTo(-2, 2, -23, 0)
      c.quadraticCurveTo(-2, -2, 0, -24)
      c.fill()
    }),
    guide: tile(32, 88, c => {
      // Open turquoise chevron, never the round filled shape of enemy shots.
      const trail = c.createLinearGradient(0, -32, 0, 44)
      trail.addColorStop(0, '#bafff1')
      trail.addColorStop(0.25, '#32ffd2')
      trail.addColorStop(1, '#00d7bd00')
      c.fillStyle = trail
      c.beginPath()
      c.moveTo(0, -40)
      c.lineTo(15, 4)
      c.lineTo(5, -6)
      c.lineTo(0, 44)
      c.lineTo(-5, -6)
      c.lineTo(-15, 4)
      c.closePath()
      c.fill()
    }),
    shot: tile(20, 72, c => {
      const g = c.createLinearGradient(0, -36, 0, 36)
      g.addColorStop(0, '#fff')
      g.addColorStop(0.29, '#adffff')
      g.addColorStop(0.68, '#1cdaff99')
      g.addColorStop(1, '#2165ff00')
      c.fillStyle = g
      c.shadowColor = '#42dfff'
      c.shadowBlur = 5
      c.beginPath()
      c.moveTo(0, -36)
      c.quadraticCurveTo(12, -29, 0, 36)
      c.quadraticCurveTo(-12, -29, 0, -36)
      c.fill()
    }),
    target: tile(64, 64, c => {
      disk(c, 30, '#080723')
      disk(c, 26, '#fff')
      disk(c, 21, '#e51f56')
      disk(c, 13, '#fff')
    }),
    base: tile(52, 52, c => {
      disk(c, 25, '#fff')
      disk(c, 21, '#4e3496')
      disk(c, 16, '#22d2ff')
      disk(c, 9, '#fff')
    }),
    hp: tile(4, 4, c => {
      c.fillStyle = '#ffca6d'
      c.fillRect(-2, -2, 4, 4)
    }),
    dark: tile(100, 100, c => {
      disk(c, 50, '#080420')
    }),
    crown: tile(400, 160, c => {
      const g = c.createLinearGradient(-175, 0, 174, 0)
      g.addColorStop(0, '#9b5c32')
      g.addColorStop(0.44, '#ffe6a7')
      g.addColorStop(1, '#ca7842')
      c.strokeStyle = g
      c.lineWidth = 5
      c.fillStyle = '#190e2d'
      c.beginPath()
      c.moveTo(-173, -51)
      c.quadraticCurveTo(0, -10, 173, -51)
      for (let i = 3; i >= -3; i--) {
        c.lineTo(i * 47, 59 - Math.abs(i) * 17)
        c.lineTo(i * 47 - 23, -14)
      }
      c.closePath()
      c.fill()
      c.stroke()
    }),
  }
  for (const [i, col] of [...inks, '#25dfff', '#789cff'].entries()) {
    assets['orb' + i] = tile(64, 64, c => {
      c.shadowColor = col
      c.shadowBlur = 7
      disk(c, 23, '#190928')
      c.shadowBlur = 0
      disk(c, 21, '#ffeafa')
      disk(c, 18, col)
      disk(c, 11, col)
      disk(c, 8, '#fff9f4')
    })
    assets['heart' + i] = tile(64, 64, c => {
      c.beginPath()
      c.moveTo(0, 25)
      c.bezierCurveTo(-56, -11, -14, -38, 0, -13)
      c.bezierCurveTo(14, -38, 56, -11, 0, 25)
      c.strokeStyle = '#240a3e'
      c.lineWidth = 8
      c.stroke()
      c.strokeStyle = '#fffbf3'
      c.lineWidth = 4
      c.stroke()
      c.fillStyle = col
      c.fill()
      disk(c, 7, '#fff')
    })
    assets['halo' + i] = tile(64, 128, c => {
      const across = c.createLinearGradient(0, -64, 0, 64)
      across.addColorStop(0, col + '00')
      across.addColorStop(0.5, col)
      across.addColorStop(1, col + '00')
      c.fillStyle = across
      c.fillRect(-32, -64, 64, 128)
      // Adjacent segments overlap by half. Taper the ends to keep
      // the glow continuous along the outside of each bend.
      const along = c.createLinearGradient(-32, 0, 32, 0)
      along.addColorStop(0, '#0000')
      along.addColorStop(0.5, '#fff')
      along.addColorStop(1, '#0000')
      c.globalCompositeOperation = 'destination-in'
      c.fillStyle = along
      c.fillRect(-32, -64, 64, 128)
    })
    assets['beam' + i] = tile(8, 128, c => {
      const g = c.createLinearGradient(0, -64, 0, 64)
      for (const [x, s] of [
        [0, '00'],
        [0.18, '40'],
        [0.28, 'cc'],
        [0.42, 'ff'],
        [0.58, 'ff'],
        [0.72, 'cc'],
        [0.82, '40'],
        [1, '00'],
      ] as const)
        g.addColorStop(x, x > 0.4 && x < 0.6 ? '#fff' : col + s)
      c.fillStyle = g
      c.fillRect(-4, -64, 8, 128)
    })
    assets['line' + i] = tile(4, 4, c => {
      c.fillStyle = col
      c.fillRect(-2, -2, 4, 4)
    })
  }
  return assets
}
export async function textures(scene: Scene, number: number) {
  const a = materials()
  a.trial.width = 480
  a.trial.height = 640
  const paths: Record<string, string> = {
    sky: 'stage/' + scene.art,
    route: 'stage/route' + number,
    arena: 'stage/arena' + number,
    player: 'sprite/seren',
    panel: 'sprite/panel',
    boss: 'sprite/' + scene.body,
    small: 'sprite/' + scene.familiar,
    mid: 'sprite/' + scene.champion,
    scout: 'sprite/scout' + number,
    warden: 'sprite/warden' + number,
    sigil: 'vfx/orbit',
    seal: 'vfx/seal' + number,
    prism: 'vfx/prism',
    wing: 'vfx/wing',
    petal: 'vfx/petal',
    flare: 'vfx/flare',
    moon: 'vfx/moon',
  }
  await Promise.all(
    Object.entries(paths).map(async ([key, id]) => {
      const img = new Image()
      img.src = picture(id)
      try {
        await img.decode()
        a[key] = img
      } catch {
        a[key] = ['sky', 'route', 'arena'].includes(key)
          ? a.shade
          : key === 'sigil'
            ? a.magic
            : key === 'player'
              ? a.base
              : a.orb0
      }
    }),
  )
  return a
}
