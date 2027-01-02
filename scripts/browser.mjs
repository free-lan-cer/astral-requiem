/** Real browser UI tests. Keeps all test hooks in Playwright, outside the game. */
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { createServer, preview } from 'vite'

const mode = process.argv[2] ?? 'dev',
  dir = '.local/screens/' + mode
mkdirSync(dir, { recursive: true })
const portable = mode === 'portable'
let server, browser
const errors = []
const score = JSON.parse(readFileSync('scripts/score.json', 'utf8'))
try {
  let url
  if (portable) {
    const path = resolve('release/Astral-Requiem.html')
    assert.ok(existsSync(path))
    url = pathToFileURL(path).href
  } else {
    if (mode === 'build') server = await preview({ preview: { host: '127.0.0.1', port: 5410 } })
    else {
      server = await createServer({ server: { host: '127.0.0.1', port: 5411, hmr: false } })
      await server.listen()
    }
    url = server.resolvedUrls.local[0]
  }
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(9000)
  page.on('pageerror', e => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', e => {
    if (e.type() === 'error' || e.type() === 'warning') console.log(e.text().slice(0, 220))
  })
  page.on('response', r => {
    if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url().slice(0, 120))
  })
  page.on('request', r => {
    if (portable && /^https?:/.test(r.url())) errors.push('External request ' + r.url().slice(0, 120))
    if (portable && r.url().startsWith('file:') && !r.isNavigationRequest())
      errors.push('Separate file requested ' + r.url().slice(0, 160))
  })
  if (portable) await page.context().setOffline(true)
  await page.addInitScript(() => {
    window.played = []
    const graph = AudioNode.prototype.connect
    const links = new WeakMap()
    AudioNode.prototype.connect = function (dest, ...args) {
      links.set(this, dest)
      return graph.call(this, dest, ...args)
    }
    const proto = AudioBufferSourceNode.prototype
    const start = proto.start,
      stop = proto.stop
    proto.start = function (when, offset = 0, ...args) {
      if (this.buffer?.duration > 15) {
        const gain = links.get(this)
        const analyser = this.context.createAnalyser()
        graph.call(gain, analyser)
        const info = (window.cue = {
          source: this,
          offset,
          analyser,
          since: this.context.currentTime,
          duration: this.buffer.duration,
        })
        info.at = () => info.stop ?? info.offset + this.context.currentTime - info.since
        info.audible = () => {
          const a = new Float32Array(1024)
          analyser.getFloatTimeDomainData(a)
          return this.context.state === 'running' && a.some(v => Math.abs(v) > 0.0005)
        }
      }
      return start.call(this, when, offset, ...args)
    }
    proto.stop = function (...args) {
      if (window.cue?.source === this) window.cue.stop = window.cue.at()
      return stop.apply(this, args)
    }
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (!window.played.includes(this)) window.played.push(this)
      return play.call(this)
    }
  })
  await page.goto(url, { waitUntil: 'load' })
  const key = k => page.keyboard.press(k)
  const text = s => page.getByText(s, { exact: true })
  const click = s => text(s).click()
  async function verifyPaused(track, settings = false) {
    await text('계속하기').waitFor()
    const read = () =>
      page.evaluate(() => {
        const a = window.cue
        return {
          paused: window.played.every(m => m.paused) && a.stop !== undefined,
          time: a.at(),
          duration: a.duration,
          loop: a.source.loop,
          count: window.played.length,
          tick: window.world?.time,
        }
      })
    const start = await read()
    assert.ok(start.paused && !start.loop && start.time > 0.05, JSON.stringify(start))
    assert.ok(Math.abs(start.duration - score[track] / 60) < 0.01, track)
    if (settings) {
      await click('환경 설정')
      await key('ArrowRight')
      await key('ArrowLeft')
      await key('Escape')
      await text('계속하기').waitFor()
    }
    await key('ArrowDown')
    await page.waitForTimeout(420)
    assert.deepEqual(await read(), start, 'Music or simulation advanced in pause')
    return start
  }
  async function verifyResume(start, method) {
    await method()
    await page.waitForFunction(t => {
      const m = window.cue
      return m.stop === undefined && m.at() > t + 0.035 && m.audible()
    }, start.time)
    const after = await page.evaluate(() => [window.played.length, window.cue.at()])
    assert.equal(after[0], start.count)
    assert.ok(after[1] - start.time < 0.9, 'Music position skipped on resume')
  }
  const shot = async name => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(400)
    await page.screenshot({ path: dir + '/' + name + '.png' })
  }
  await text('게임 시작').waitFor()
  await shot('title')
  for (const size of [
    [1280, 720],
    [1024, 768],
    [1920, 1080],
    [1280, 1024],
    [900, 1200],
  ]) {
    await page.setViewportSize({ width: size[0], height: size[1] })
    const visible = await page.evaluate(() =>
      [...document.querySelectorAll('h1,.choice,.crest')].every(e => {
        const r = e.getBoundingClientRect()
        return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth
      }),
    )
    assert.ok(visible, 'title clipping ' + size)
  }
  await page.setViewportSize({ width: 1366, height: 768 })
  await click('음악실')
  await page.waitForFunction(() => window.played.at(-1)?.currentTime > 0.08)
  const tracks = page.locator('.music-list button')
  assert.equal(await tracks.count(), 18)
  for (let i = 1; i < 18; i++) {
    await tracks.nth(i).click()
    await page.waitForFunction(
      n => window.played.length >= n && window.played.at(-1)?.currentTime > 0,
      i + 1,
    )
  }
  await shot('music')
  const lengths = await page.evaluate(() => window.played.map(m => m.duration))
  for (const [i, name] of Object.keys(score).entries())
    assert.ok(
      Math.abs(lengths[i + 1] - score[name] / 60) < 0.01,
      name + ' decoded duration ' + lengths[i + 1],
    )
  assert.equal(
    await page.evaluate(() => window.played.every(m => !m.error && m.duration > 45 && m.loop)),
    true,
  )
  await key('Escape')
  await click('환경 설정')
  const range = page.locator('input').first()
  await key('ArrowRight')
  assert.equal(await range.inputValue(), '60')
  await page.locator('.settings button').first().click()
  await shot('settings')
  await key('Escape')
  await click('조작 방법')
  await shot('controls')
  await key('Escape')
  await key('Enter')
  await text('난이도 선택').waitFor()
  await shot('difficulty')
  await key('Enter')
  await page.waitForSelector('canvas')
  console.log(mode, 'renderer:', await page.locator('canvas').getAttribute('data-renderer'))
  if (mode === 'dev') {
    await page.evaluate(async () => {
      const { World } = await import('/src/game/core/world.ts')
      const step = World.prototype.step
      World.prototype.step = function (input) {
        window.world = this
        step.call(this, input)
      }
    })
    await page.waitForFunction(() => !!window.world)
  }
  await page.keyboard.down('z')
  await page.keyboard.down('ArrowDown')
  await page.keyboard.down('ArrowUp')
  await page.waitForSelector('.directions.up')
  await page.keyboard.up('ArrowDown')
  await page.keyboard.up('ArrowUp')
  if (mode === 'dev') {
    const y = await page.evaluate(() => window.world.player.y)
    await key('ArrowUp')
    await page.waitForFunction(start => window.world.player.y < start, y)
  }
  await page.keyboard.down('ArrowLeft')
  await page.waitForTimeout(280)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.down('Shift')
  await page.keyboard.down('ArrowUp')
  await page.waitForSelector('.directions.up')
  await page.keyboard.down('Control')
  await page.waitForTimeout(610)
  await page.keyboard.up('Control')
  await page.keyboard.up('ArrowUp')
  await shot('cannon')
  if (mode === 'dev')
    assert.ok(
      await page.evaluate(
        () => window.world.player.x < 240 && window.world.player.y < 530 && window.world.player.mana > 0,
      ),
    )
  await page.keyboard.up('Shift')
  await page.keyboard.up('z')
  await page.waitForFunction(() => window.cue?.audible())
  await page.evaluate(() => {
    window.firstCue = window.cue.source
    const begin = performance.now()
    while (performance.now() - begin < 530) {
      /* simulate a stalled renderer */
    }
  })
  await page.waitForTimeout(150)
  assert.ok(
    await page.evaluate(() => window.firstCue === window.cue.source && window.cue.audible()),
    'Audio restarted after frame stall',
  )
  await page.keyboard.down('x')
  await page.waitForTimeout(75)
  await page.keyboard.up('x')
  await page.waitForFunction(() => document.querySelector('.bomb')?.getAttribute('aria-label') === '2개')
  await shot('special')
  await key('Escape')
  const paused = await verifyPaused('road1', true)
  await shot('paused')
  await verifyResume(paused, () => click('계속하기'))
  await page.waitForTimeout(190)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await verifyPaused('road1')
  await click('다시 시작')
  await page.waitForSelector('canvas')
  await page.waitForTimeout(450)
  if (mode === 'dev') {
    await page.evaluate(() => {
      const w = window.world
      w.player.lives = 1
      w.player.invulnerable = 0
      w.barrage.add(w.player.x, w.player.y, 0, 0, 0)
    })
    await text('게임 오버').waitFor()
    await shot('lost')
    await click('다시 시작')
    await page.waitForSelector('canvas')
    await page.waitForFunction(() => window.world.time > 2 && !window.world.finished)
    assert.equal(await page.evaluate(() => window.world.player.lives), 3)
    await page.evaluate(() => {
      window.first = document.querySelector('canvas')
    })
    for (let stage = 0; stage < 8; stage++) {
      await page.waitForFunction(
        stage => window.world.start.stage === stage && window.world.time > 3,
        stage,
      )
      assert.ok(
        await page.evaluate(
          () => window.first === document.querySelector('canvas') && window.world.player.lives === 3,
        ),
      )
      await page.waitForFunction(
        n =>
          window.cue?.stop === undefined &&
          Math.abs(window.cue?.duration - n) < 0.01 &&
          window.cue.audible(),
        score['road' + (stage + 1)] / 60,
      )
      await page.evaluate(() => {
        const w = window.world
        w.time = w.roadLength - 45
        w.index = w.spawns.length
        w.player.lives = 1
        w.player.invulnerable = 20000
      })
      await page.waitForFunction(
        d =>
          window.world.state !== 'road' &&
          window.cue.stop === undefined &&
          Math.abs(window.cue.duration - d) < 0.01 &&
          window.cue.audible(),
        score['witch' + (stage + 1)] / 60,
      )
      console.log('Playing boss', stage + 1, 'verified Web Audio output')
      if (!stage) await shot('arrival')
      await page.evaluate(() => {
        window.current = window.cue.source
      })
      for (let phase = 0; phase < (stage === 7 ? 5 : 4); phase++) {
        await page.evaluate(() => {
          const w = window.world
          if (w.survival) w.state = 'boss'
          w.timer = w.survival ? w.spell.seconds * 60 - 1 : 190
          w.boss.hp = 0
        })
        await page.waitForFunction(p => window.world.phase > p || window.world.state === 'collapse', phase)
      }
      assert.ok(await page.evaluate(() => window.cue.source === window.current))
      if (!stage) await shot('clear')
      await page.evaluate(() => (window.world.timer = 123))
    }
    await page.locator('.fin').waitFor()
    await shot('ending')
    await click('타이틀로')
    await key('Enter')
    await text('8/8 클리어').waitFor()
    await key('Escape')
  } else {
    await key('Escape')
    await click('타이틀로')
  }
  await click('스테이지 연습')
  await shot('practice')
  assert.equal(await page.locator('.stage-cards button').count(), 8)
  await page.getByTitle('종말의 밤').click()
  await text('난이도 선택').waitFor()
  await page.locator('.difficulties button').last().click()
  await text('연습 구간 선택').waitFor()
  assert.equal(await page.locator('.phase-grid button').count(), 6)
  await page.locator('.phase-grid img').evaluateAll(images => Promise.all(images.map(img => img.decode())))
  assert.ok(
    await page.locator('.phase-grid img').evaluateAll(images => images.every(img => img.naturalWidth > 0)),
  )
  await key('Escape')
  await text('난이도 선택').waitFor()
  await key('Enter')
  await text('연습 구간 선택').waitFor()
  await shot('spells')
  // Reproduce stage 8 from the lower boundary with concentrated fire held.
  await page.locator('.phase-grid button').first().click()
  await page.waitForSelector('canvas')
  await page.keyboard.down('z')
  await page.keyboard.down('Shift')
  await page.keyboard.down('ArrowDown')
  await page.waitForSelector('.directions[data-y="622"]')
  await page.keyboard.up('ArrowDown')
  for (const code of ['ArrowUp', 'Space']) {
    const y = Number(await page.locator('.directions').getAttribute('data-y'))
    await page.keyboard.down(code)
    await page.waitForFunction(
      before => Number(document.querySelector('.directions')?.dataset.y) < before - 15,
      y,
    )
    await page.keyboard.up(code)
  }
  await page.keyboard.up('z')
  await key('v')
  await text('자동 연사').waitFor()
  const autoY = Number(await page.locator('.directions').getAttribute('data-y'))
  await page.keyboard.down('ArrowUp')
  await page.waitForSelector('.directions.up')
  await page.waitForFunction(
    before => Number(document.querySelector('.directions')?.dataset.y) < before - 15,
    autoY,
  )
  await page.keyboard.up('ArrowUp')
  await page.keyboard.up('Shift')
  await key('Escape')
  await click('연습 선택')
  await text('연습 구간 선택').waitFor()
  console.log('Stage 8: up and Space from the lower boundary with Z + Shift and V verified')
  assert.equal(await page.getByText('퍼즐').count(), 0)
  const puzzle = page.locator('.phase-grid button').filter({ hasText: '밤하늘의 균열' })
  assert.equal(await puzzle.count(), 1)
  await puzzle.click()
  await text('밤하늘의 균열').waitFor()
  await page.waitForSelector('.bossbar strong')
  await key('x')
  await text('봉인').waitFor()
  await page.waitForFunction(() => document.querySelector('.bossbar strong')?.textContent === '39')
  await shot('rift-volley')
  // The first hard crown volley reaches a stationary player before the field lock.
  await text('스펠 실패').waitFor()
  await shot('spell-loss')
  await click('연습 선택')
  await text('연습 구간 선택').waitFor()
  await page.locator('.phase-grid button').last().click()
  await page.waitForSelector('canvas')
  await text('생명력').waitFor()
  await text('MAX').waitFor()
  assert.equal(await text('그레이즈').count(), 0)
  assert.equal(await page.locator('.life span').count(), 1)
  await text('봉인').waitFor()
  if (mode === 'dev')
    await page.waitForFunction(() => window.world.start.level === 'hard' && window.world.start.stage === 7)
  await page.waitForFunction(() => document.querySelector('.bossbar strong')?.textContent === '59')
  await text('생존 1/3 · 회전 성광').waitFor()
  await shot('finale')
  await page.getByRole('button', { name: '일시정지', exact: true }).click()
  const bossPause = await verifyPaused('witch8')
  await verifyResume(bossPause, () => key('Escape'))
  console.log('16 battle durations, pause menu, settings, blur and boss resume checked')
  if (mode === 'dev') {
    assert.equal(await page.evaluate(() => window.world.phase), 4)
    await page.evaluate(() => {
      const w = window.world
      w.timer = w.spell.seconds * 60 - 1
    })
    await page.waitForFunction(() => window.world.state === 'collapse')
    await page.evaluate(() => (window.world.timer = 123))
    await text('연습 선택').waitFor()
    await click('타이틀로')
    if (process.argv.includes('--stress')) {
      const results = await page.evaluate(async () => {
        const { World } = await import('/src/game/core/world.ts')
        const { controls } = await import('/src/game/core/input.ts')
        const { createView } = await import('/src/game/render/battle.ts')
        const w = new World({ stage: 0, level: 'hard', practice: true, phase: 0 })
        const view = await createView(w),
          input = controls(),
          opts = { shake: false, dim: true }
        const canvas = view.screen.canvas
        canvas.style.cssText = 'position:fixed;top:0;left:20%;height:95vh;aspect-ratio:3/4;z-index:5'
        document.body.appendChild(canvas)
        const out = {
          renderer: view.screen.type,
          viewport: [innerWidth, innerHeight],
          dpr: devicePixelRatio,
          backing: [canvas.width, canvas.height],
          frames: 120,
        }
        let gl = view.screen.canvas.getContext('webgl2') || view.screen.canvas.getContext('webgl')
        const dbg = gl?.getExtension('WEBGL_debug_renderer_info')
        if (dbg) out.device = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
        for (const n of [1000, 2000, 4000]) {
          w.barrage.clear()
          w.time = 0
          w.timer = 0
          w.player.invulnerable = 10000
          for (let i = 0; i < n; i++)
            w.barrage.add(10 + ((i * 53) % 460), 40 + ((i * 19) % 520), i * 0.7, 8, i % 4)
          const dt = [],
            cost = []
          let then = 0
          for (let i = 0; i <= 150; i++) {
            await new Promise(r => requestAnimationFrame(r))
            const start = performance.now()
            w.timer = 0
            w.step(input)
            view.draw(opts)
            const end = performance.now()
            if (i > 30) {
              dt.push(start - then)
              cost.push(end - start)
            }
            then = start
          }
          const mean = a => Number((a.reduce((s, v) => s + v, 0) / a.length).toFixed(3))
          out[n] = {
            count: w.barrage.pool.live.length,
            avg: mean(dt),
            p95: Number(dt.sort((a, b) => a - b)[113].toFixed(3)),
            cpuMs: mean(cost),
          }
        }
        view.destroy()
        return out
      })
      console.log(results)
      writeFileSync('.local/performance.json', JSON.stringify(results, null, 2))
    }
  }
  if (portable || mode === 'build') {
    await key('Escape')
    await click('타이틀로')
  }
  await text('게임 시작').waitFor()
  await page.locator('.sky .hero').waitFor()
  assert.equal(await page.locator('canvas').count(), 0)
  await shot('returned')
  assert.deepEqual(errors, [])
  console.log(mode, 'passed')
} finally {
  await browser?.close()
  await server?.close()
}
