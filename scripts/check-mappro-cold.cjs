const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const assert = require('node:assert/strict')
const os = require('node:os')
const path = require('node:path')

const url = process.env.PREVIEW_URL || 'http://localhost:5173/mappro'
const runs = Number(process.argv[2] || 12)
const target = process.env.MAPPRO_TARGET || 'city'

// Each Chrome process launch can trigger a Windows logon failure for the
// sandbox user. Isolate site data and HTTP cache per context, not per process.
async function sample(browser, delay, core) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(requirePollution => {
      const probe = window.flightProbe = { frames: [] }
      window.addEventListener('click', () => { probe.click = performance.now() }, { capture: true, once: true })
      function frame(t) {
        probe.frames.push(t)
        if (!probe.ready && (!requirePollution || (document.querySelector('.mappro__wash') &&
            document.querySelectorAll('.mappro__point-keys button').length === 9)) && document.querySelector('.mappro__points') &&
            document.querySelector('[aria-keyshortcuts]') &&
            document.querySelectorAll('.leaflet-tile-loaded').length === 32) probe.ready = t
        if (!probe.click || t < probe.click + 2100) requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    }, core || process.env.MAPPRO_POLLUTION === '1')
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.flightProbe.ready)
    if (delay) await page.waitForTimeout(delay)
    if (core) await page.mouse.click(181, 193)
    else await page.mouse.click(469, 175)
    await page.waitForTimeout(2250)
    if (core) assert.equal(await page.locator('#mappro-core-title').textContent(), '瓦什库特陷坑')
    else assert.equal(await page.locator('#mappro-city-title').textContent(), '塞利米耶')
    assert.equal(await page.locator('[role=alert]').count(), 0)
    assert.deepEqual(errors, [])
    const result = await page.evaluate(() => {
      const { ready, click, frames } = window.flightProbe
      const gaps = frames.slice(1).map((t, i) => ({ ms: t - frames[i], end: t - click }))
        .filter(gap => gap.end >= 0).sort((a, b) => b.ms - a.ms)
      const round = n => Math.round(n * 10) / 10
      return {
        ready: round(ready), clickAfterReady: round(click - ready),
        p95: round(gaps[Math.floor(gaps.length * .05)].ms),
        max: round(gaps[0].ms), peakAt: round(gaps[0].end),
        over50: gaps.filter(gap => gap.ms > 50).length,
        middleMax: round(Math.max(...gaps.filter(gap => gap.end >= 500 && gap.end <= 900).map(gap => gap.ms))),
      }
    })
    return { isolation: 'context', target: core ? 'core' : 'city', delay, ...result }
  } finally {
    await context.close()
  }
}

// Exercise both pane translation and the redraw beyond the overscan margin.
async function checkDrag(browser) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(url)
    await page.waitForSelector('.mappro__wash')
    await page.waitForSelector('.mappro__points')
    const core = require('../src/mappro/pollution.json').cores.find(p => p.title === '麦肯齐测点')
    const samplePixels = () => page.evaluate(({ x, y }) => {
      const canvas = document.querySelector('.mappro__points')
      const r = canvas.getBoundingClientRect()
      const w = document.querySelector('.mappro__wash').getBoundingClientRect()
      const cx = Math.round((w.x + x * w.width / 2048 - r.x) * canvas.width / r.width)
      const cy = Math.round((w.y + y * w.height / 1024 - r.y) * canvas.height / r.height)
      const pixels = canvas.getContext('2d').getImageData(cx - 16, cy - 16, 32, 32).data
      let red = 0, shadow = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] <= 5) continue
        if (pixels[i] < 80) shadow++
        if (pixels[i] > 130) red++
      }
      return { red, shadow, mapX: w.x, canvasX: r.x }
    }, core)
    const before = await samplePixels()
    assert(before.red > 20 && before.shadow > 30)
    await page.mouse.move(500, 390)
    await page.mouse.down()
    for (const x of [460, 380, 320]) {
      await page.mouse.move(x, 390, { steps: 8 })
      await page.waitForTimeout(100)
      const during = await samplePixels()
      assert(Math.abs(during.mapX - before.mapX) >= 35)
      if (x === 380) assert(Math.abs(during.canvasX - before.canvasX) < 90)
      assert.equal(during.red, before.red)
      assert.equal(during.shadow, before.shadow)
    }
    await page.mouse.up()
    await page.waitForTimeout(300)
    assert.equal((await samplePixels()).shadow, before.shadow)
    console.log('Drag shadow passed', before)
  } finally {
    await page.close()
  }
}

// A delayed city response must never reopen a panel after selection changes.
async function checkSelection(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  let release
  const gate = new Promise(resolve => { release = resolve })
  try {
    page.setDefaultTimeout(7000)
    await page.route('**/mappro/cities/details-*.json', async route => {
      await gate
      await route.continue()
    })
    await page.goto(url)
    const map = page.locator('.mappro__map[aria-keyshortcuts]')
    const selection = page.locator('.mappro__point-selection')
    await map.waitFor()
    await page.waitForSelector('.mappro__points')
    const request = page.waitForRequest('**/mappro/cities/details-*.json')
    await page.mouse.click(469, 175)
    await request
    await page.waitForSelector('#mappro-city-title')
    assert.equal((await selection.boundingBox()).width, 48)
    await map.press('Enter')
    await page.waitForSelector('#mappro-country-title')
    assert.equal(await selection.isVisible(), false)
    const response = page.waitForResponse('**/mappro/cities/details-*.json')
    release()
    await (await response).finished()
    await page.waitForTimeout(100)
    assert.equal(await page.locator('#mappro-country-title').count(), 1)
    await page.locator('.mappro__point-keys button').first().press('Enter')
    await page.waitForSelector('#mappro-core-title')
    assert.equal(await page.locator('.mappro__detail').count(), 1)
    assert.equal((await selection.boundingBox()).width, 48)
    await page.keyboard.press('Escape')
    await page.waitForSelector('.mappro__detail', { state: 'detached' })
    assert.equal(await selection.isVisible(), false)
    assert.deepEqual(errors, [])
    console.log('Selection switching passed')
  } finally {
    release()
    await page.close()
  }
}

async function checkShips(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 } })
  const { ships } = require('../public/map-ships/placements.json')
  const requests = []
  page.on('request', request => {
    if (request.resourceType() === 'image' && /\/ships[^/]*\.webp|\/map-ships\//.test(request.url())) requests.push(request.url())
  })
  async function verify() {
    const world = await page.locator('.mappro__wash').boundingBox()
    const boxes = await page.locator('.mappro__ships span').evaluateAll(elements => elements.map(el => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return { x: x + width / 2, y: y + height / 2, size: Math.max(width, height), pointer: getComputedStyle(el).pointerEvents }
    }))
    assert.equal(boxes.length, ships.length)
    for (const [i, box] of boxes.entries()) {
      const ship = ships[i]
      assert.equal(box.pointer, 'none')
      assert(Math.abs(box.x - world.x - ship.x * world.width) < 1)
      assert(Math.abs(box.y - world.y - ship.y * world.height) < 1)
      assert(Math.abs(box.size - ship.width * world.width / 21600) < 1)
    }
  }
  try {
    await page.goto(url)
    await page.waitForSelector('.mappro__ships span')
    await page.waitForSelector('.mappro__wash')
    await verify()
    await page.mouse.move(710, 360)
    await page.mouse.wheel(0, -180)
    await page.waitForTimeout(500)
    await verify()
    await page.mouse.move(710, 360)
    await page.mouse.down()
    await page.mouse.move(560, 320, { steps: 10 })
    await verify()
    await page.mouse.up()
    await page.waitForTimeout(500)
    await verify()
    assert.equal(requests.length, 1)
    console.log('Ship positions, zoom, drag and single atlas passed:', ships.length)
  } finally {
    await page.close()
  }
}

async function checkFlag(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const map = page.locator('.mappro__map[aria-keyshortcuts]')
  const selected = page.locator('svg[data-country-state="selected"]')
  const flag = page.locator('svg[data-country-state] path[fill^="url"]')
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(6000)
  try {
    await page.goto(url)
    await map.waitFor()
    await page.evaluate(() => {
      const times = window.flagTimes = {}
      const observer = new MutationObserver(() => {
        const svg = document.querySelector('svg[data-country-state="focus"],svg[data-country-state="selected"]')
        if (!svg) return
        const now = performance.now()
        times.start ??= now
        const node = svg.querySelector('path[fill^="url"]')
        if (node && times.flag === undefined) {
          times.flag = now - times.start
          times.samples = []
          function sample() {
            times.samples.push([Number(getComputedStyle(node).fillOpacity), Number(getComputedStyle(node.nextElementSibling).fillOpacity)])
            if (node.getAnimations().length) requestAnimationFrame(sample)
            else times.done = true
          }
          requestAnimationFrame(sample)
        }
        if (document.querySelector('aside:not([data-preparing]) #mappro-country-title')) times.drawer ??= now - times.start
        if (svg.dataset.countryState === 'selected') {
          times.end = now - times.start
          observer.disconnect()
        }
      })
      observer.observe(document.querySelector('.mappro'), {
        subtree: true, childList: true, attributes: true, attributeFilter: ['data-country-state', 'data-preparing'],
      })
    })
    await map.press('Enter')
    await page.waitForSelector('svg[data-country-state="focus"]')
    assert.equal(await flag.count(), 0)
    await flag.waitFor({ state: 'attached' })
    await page.waitForFunction(() => window.flagTimes.done)
    const samples = await page.evaluate(() => window.flagTimes.samples)
    assert(samples.some(([a, b]) => a > 0 && a < .74 && b > 0 && b < .28))
    assert.deepEqual(samples.at(-1), [.74, 0])
    assert.equal(await flag.getAttribute('fill-opacity'), '.74')
    await selected.waitFor()
    await page.waitForSelector('#mappro-country-title')
    const { flag: onset, drawer, end } = await page.evaluate(() => window.flagTimes)
    assert(onset > 0 && onset < drawer && drawer < end)
    console.log('In-flight flag crossfade passed:', samples.length, 'samples', { onset, drawer, end })
    await page.keyboard.press('Escape')
    await page.route('**/mappro/politics/flags/*.webp', async route => {
      await new Promise(resolve => setTimeout(resolve, 1700))
      await route.continue()
    })
    await page.reload()
    await map.press('Enter')
    await selected.waitFor()
    assert.equal(await selected.locator('path[stroke]').getAttribute('fill-opacity'), '.28')
    await flag.waitFor({ state: 'attached' })
    await page.keyboard.press('Escape')
    await selected.waitFor({ state: 'detached' })
    await page.unrouteAll({ behavior: 'wait' })
    await map.press('Enter')
    await flag.waitFor({ state: 'attached' })
    await page.keyboard.press('Escape')
    await flag.waitFor({ state: 'detached' })
    await page.waitForTimeout(1300)
    assert.equal(await selected.count(), 0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await map.press('Enter')
    await flag.waitFor({ state: 'attached' })
    assert.equal(await flag.evaluate(node => node.getAnimations().length), 0)
    assert.deepEqual(errors, [])
    console.log('Delayed flag, cancellation and reduced motion passed')
  } finally {
    await page.close()
  }
}

async function sampleCountry(browser, country) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 720 } })
  try {
    page.setDefaultTimeout(8000)
    await page.goto(url)
    await page.waitForFunction(() => document.querySelector('[aria-keyshortcuts]') &&
      document.querySelector('.mappro__points') && document.querySelectorAll('.leaflet-tile-loaded').length === 32)
    let flagRequests = 0
    page.on('request', request => {
      if (new URL(request.url()).pathname === country.flag) flagRequests++
    })
    const hits = await page.evaluate(({ bounds, path }) => {
      const ctx = document.createElement('canvas').getContext('2d')
      const shape = new Path2D(path)
      const [l, t, r, b] = bounds
      const hits = []
      for (let y = t; y < b; y += 6) {
        for (let x = l; x < r; x += 6) {
          if (ctx.isPointInPath(shape, x, y, 'evenodd')) hits.push([x * 1440 / 2048, y * 720 / 1024])
        }
      }
      return hits
    }, country)
    const selector = 'svg[data-country-id="' + country.id + '"][data-country-state="hover"]'
    for (let n = 0; n < 30; n++) {
      const [x, y] = hits[Math.floor(hits.length * ((.5 + n * .381966) % 1))]
      await page.mouse.move(x, y)
      await page.waitForTimeout(40)
      if (await page.locator(selector).count()) break
    }
    await page.waitForSelector(selector)
    await page.evaluate(() => {
      document.addEventListener('click', () => {
        const start = performance.now()
        const gaps = window.countryGaps = []
        let prev = start
        function frame(now) {
          if (now > prev) gaps.push([now - start, now - prev])
          prev = Math.max(now, prev)
          if (now < start + 1700) requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      }, { capture: true, once: true })
    })
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForTimeout(1800)
    assert.equal(await page.locator('#mappro-country-title').textContent(), country.title)
    assert.equal(await page.locator('svg[data-country-state="selected"] path[fill^="url"]').count(), 1)
    assert.equal(flagRequests, 1, 'The drawer and territory should share a flag request')
    const gaps = await page.evaluate(() => window.countryGaps)
    const sorted = gaps.sort((a, b) => b[1] - a[1])
    const peak = (from, to) => +sorted.find(([t]) => t >= from && t < to)[1].toFixed(1)
    return { isolation: 'context', country: country.title, p95: +sorted[Math.floor(gaps.length * .05)][1].toFixed(1),
      early: peak(0, 700), flag: peak(700, 940), drawer: peak(940, 1240), tail: peak(1240, 1700),
      peakAt: Math.round(sorted[0][0]), over50: gaps.filter(([, ms]) => ms > 50).length }
  } finally {
    await page.close()
  }
}

async function checkDetails(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const tool = name => page.getByRole('button', { name, exact: true })
  const capture = async name => {
    if (process.env.MAPPRO_SCREENSHOTS) await page.screenshot({ path: path.join(os.tmpdir(), 'mp-' + name + '.png') })
  }
  const checkViewport = async (width, height) => {
    assert.deepEqual(await page.locator('.mappro__map').boundingBox(), { x: 0, y: 0, width, height })
    const grain = page.locator('.mappro__grain')
    assert.deepEqual(await grain.boundingBox(), { x: 0, y: 0, width, height })
    assert.equal(await grain.evaluate(el => getComputedStyle(el).pointerEvents), 'none')
    assert.equal(await page.locator('.mappro__rail,.page-rail').count(), 0)
  }
  try {
    await page.goto(url + '?region=political-1')
    await page.waitForSelector('svg[data-country-state="selected"] path[fill^="url"]')
    await checkViewport(1280, 720)
    await capture('country')
    assert.equal(await page.locator('#mappro-country-title').textContent(), '奥兰尼亚王国')
    await page.waitForSelector('.map-country-character')
    assert.equal(await page.locator('.map-country-overview dt').count(), 6)
    assert.equal(await page.locator('.map-region-preview path').count(), 1)
    await tool('定位此地').click()
    await page.goto(url + '?point=bda4eae3-738b-4172-b4a4-063c7c539031')
    await page.waitForSelector('.mappro__owner')
    await page.waitForTimeout(350)
    await capture('city')
    assert.equal(await page.locator('.map-city-dossier__translation').first().innerText(), 'Bin Sütunlu Sarnıç')
    await page.locator('.mappro__owner').click()
    await page.waitForSelector('#mappro-country-title')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url + '?point=pollution-core-western-mountains')
    await page.waitForSelector('#mappro-core-title')
    await page.waitForTimeout(250)
    await checkViewport(390, 844)
    await capture('mobile')
    assert.equal(await page.locator('.map-core-report__record dt').count(), 2)
    await page.waitForFunction(() => {
      const preview = document.querySelector('.map-core-report__map img')
      return preview?.naturalWidth === 1408
    })
    await tool('分享此资料').click()
    const sharedCore = await page.getByLabel('视野链接').inputValue()
    await page.goto(sharedCore)
    await page.waitForSelector('#mappro-core-title')
    const card = page.locator('aside')
    const half = (await card.boundingBox()).height
    await tool('摘要').click()
    assert((await card.boundingBox()).height < half)
    await tool('展开').click()
    assert((await card.boundingBox()).height > half)
    const handle = await tool('拖动调整资料卡高度').boundingBox()
    await page.mouse.move(190, handle.y + 8)
    await page.mouse.down()
    await page.mouse.move(190, handle.y + 365, { steps: 10 })
    await page.mouse.up()
    assert.equal(await card.getAttribute('data-size'), '1')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    await tool('关闭资料卡').click()
    await page.goto(new URL('/character-profile.html', url).href)
    await page.waitForFunction(() => new URL(location.href).searchParams.has('id'), null, { timeout: 15000 })
    await capture('paper-mobile')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    assert.equal(await page.locator('.page-rail,.character-rail').count(), 0)
    assert.equal(await page.locator('.threshold').evaluate(el => el.getBoundingClientRect().x), 0)
    assert.deepEqual(errors, [])
    console.log('Full viewport, country link, mobile share and paper profile passed')
  } finally {
    await page.close()
  }
}

async function main() {
  assert(Number.isInteger(runs) && runs > 0)
  // Reuse only the test browser's local settings across Windows sandbox runs.
  // A fresh Chrome profile can cause event 4625 (Chromium issue 562403601).
  const user = os.userInfo().username
  const sandbox = process.platform === 'win32' && /^CodexSandbox(Online|Offline)$/i.test(user)
  const profile = sandbox ? await chromium.launchPersistentContext(
    path.join(os.tmpdir(), 'celestian-mappro-chrome-' + user), { channel: 'chrome' }
  ) : null
  const browser = profile ? profile.browser() : await chromium.launch({ channel: 'chrome' })
  try {
    assert(browser, 'This Playwright version cannot isolate contexts in a persistent browser')
    const countries = require('../public/mappro/politics/regions.json').countries
    const targets = target === 'both' ? ['city', 'core'] : [target]
    for (let i = 0; i < runs; i++) {
      if (target === 'country') {
        for (const id of ['political-1', 'political-7', 'custom-region-31013']) {
          console.log(JSON.stringify(await sampleCountry(browser, countries.find(c => c.id === id))))
        }
        continue
      }
      for (const kind of targets) {
        console.log(JSON.stringify(await sample(browser, i % 2 ? 350 : 0, kind === 'core')))
      }
    }
    if (process.env.MAPPRO_DETAILS === '1') await checkDetails(browser)
    if (process.env.MAPPRO_FLAG === '1') await checkFlag(browser)
    if (process.env.MAPPRO_SHIPS === '1') await checkShips(browser)
    if (process.env.MAPPRO_SELECTION === '1') await checkSelection(browser)
    if (process.env.MAPPRO_DRAG === '1') await checkDrag(browser)
  } finally {
    await (profile || browser).close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
