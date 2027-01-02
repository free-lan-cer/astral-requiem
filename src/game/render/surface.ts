import type { Source } from './textures'

export type Draw = (
  id: string,
  x: number,
  y: number,
  width: number,
  height?: number,
  rotation?: number,
  alpha?: number,
  add?: boolean,
) => void
export interface Screen {
  canvas: HTMLCanvasElement
  reset: () => void
  draw: Draw
  finish: () => void
  replace: (sources: Record<string, Source>) => void
  destroy: () => void
  type: string
}
export async function surface(sources: Record<string, Source>): Promise<Screen> {
  try {
    const { Application, Texture, Sprite } = await import('pixi.js')
    const app = new Application()
    await app.init({
      width: 480,
      height: 640,
      preference: 'webgl',
      autoStart: false,
      background: 0x060a1e,
      antialias: false,
      resolution: Math.min(2, Math.max(1, Math.ceil((window.innerHeight * window.devicePixelRatio) / 640))),
      roundPixels: false,
      hello: false,
    })
    app.stage.eventMode = 'none'
    const textures = Object.fromEntries(Object.entries(sources).map(([id, src]) => [id, Texture.from(src)]))
    for (const tex of Object.values(textures)) {
      tex.source.scaleMode = 'linear'
      if (tex !== textures.trial && tex.width > 128 && tex.height > 128) tex.source.autoGenerateMipmaps = true
    }
    const sprites: InstanceType<typeof Sprite>[] = []
    let n = 0
    return {
      canvas: app.canvas,
      type: 'WebGL',
      reset: () => {
        n = 0
      },
      draw(id, x, y, w, h = w, r = 0, a = 1, add = false) {
        if (a <= 0 || w < 0.1 || h < 0.1) return
        if (id === 'trial') textures.trial.source.update()
        let s = sprites[n++]
        if (!s) {
          s = new Sprite(textures[id])
          s.anchor.set(0.5)
          s.eventMode = 'none'
          app.stage.addChild(s)
          sprites.push(s)
        }
        s.visible = true
        s.texture = textures[id]
        s.position.set(x, y)
        s.rotation = r
        s.setSize(w, h)
        s.alpha = a
        s.blendMode = add ? 'add' : 'normal'
      },
      finish() {
        for (let i = n; i < sprites.length && sprites[i].visible; i++) sprites[i].visible = false
        app.render()
      },
      replace(next) {
        const stale = new Set(Object.values(textures))
        for (const [id, src] of Object.entries(next)) {
          const tex = (textures[id] = Texture.from(src))
          tex.source.scaleMode = 'linear'
          if (id !== 'trial' && tex.width > 128 && tex.height > 128) tex.source.autoGenerateMipmaps = true
          stale.delete(tex)
        }
        for (const s of sprites) {
          s.visible = false
          s.texture = textures.sky
        }
        for (const old of stale) old.destroy(true)
      },
      destroy() {
        // Release the view even when the driver has already lost its WebGL context.
        app.canvas?.remove()
        try {
          app.destroy({ removeView: false }, { children: true })
          for (const tex of new Set(Object.values(textures))) if (!tex.destroyed) tex.destroy(true)
        } catch (error) {
          console.warn('Renderer cleanup', error)
        }
      },
    }
  } catch (error) {
    console.warn('2D graphics fallback', error)
    return canvasSurface(sources)
  }
}
function canvasSurface(sources: Record<string, Source>): Screen {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 640
  const c = canvas.getContext('2d')!
  return {
    canvas,
    type: 'Canvas 2D',
    reset() {
      c.resetTransform()
      c.clearRect(0, 0, 480, 640)
    },
    draw(id, x, y, w, h = w, r = 0, a = 1, add = false) {
      if (a <= 0 || w < 0.1 || h < 0.1) return
      c.setTransform(1, 0, 0, 1, x, y)
      if (r) c.rotate(r)
      c.globalAlpha = a
      c.globalCompositeOperation = add ? 'lighter' : 'source-over'
      c.drawImage(sources[id], -w / 2, -h / 2, w, h)
    },
    finish() {},
    replace(next) {
      sources = next
    },
    destroy() {
      canvas.remove()
    },
  }
}
