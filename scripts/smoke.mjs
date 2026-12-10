/**
 * An end-to-end smoke test, run against a production build in a real browser.
 *
 * It walks the app the way a person would — set targets, add foods, scan-free
 * logging, build a meal, step back a day, read the history — and finishes by
 * cutting the network to prove the service worker really does serve the whole
 * app offline.
 *
 *   npm run build
 *   npm run preview        # in another terminal
 *   npm run smoke
 *
 * Needs a local Chrome. Set CHROME_PATH if it is somewhere unusual, and
 * SMOKE_URL if the preview is not on its default port.
 */

import { existsSync, mkdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const URL_UNDER_TEST = process.env.SMOKE_URL ?? 'http://localhost:4173/MacroLog/'
const SHOTS = 'screenshots'

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)

const chrome = CANDIDATES.find((path) => existsSync(path))
if (!chrome) {
  console.error('No Chrome found. Set CHROME_PATH to its executable.')
  process.exit(1)
}

mkdirSync(SHOTS, { recursive: true })

const problems = []
const steps = []

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: 'shell',
  args: ['--no-sandbox'],
})
// The camera is denied for the whole run. That exercises the permission-denied
// path and the manual fallback, and makes sure a test never opens a real
// webcam on whoever's machine this runs on.
await browser.defaultBrowserContext().overridePermissions(new URL(URL_UNDER_TEST).origin, [])

const page = await browser.newPage()
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })

page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`) })
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const shot = async (name) => page.screenshot({ path: `${SHOTS}/${name}.png` })
const text = () => page.evaluate(() => document.body.innerText)
/** Waits up to ms for some text to turn up on the page. */
const waitForText = async (needle, ms = 8000) => {
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    if ((await text()).includes(needle)) return true
    await wait(200)
  }
  return false
}

const step = (name, detail = '') => {
  steps.push(`  ok  ${name}${detail ? ` — ${detail}` : ''}`)
  console.log(`  ok  ${name}${detail ? ` — ${detail}` : ''}`)
}

/** Clicks the first *visible* element of `selector` whose text matches. */
const clickText = async (selector, txt, { exact = false, nth = 0 } = {}) => {
  const handle = await page.evaluateHandle((sel, t, isExact, index) => {
    const matches = [...document.querySelectorAll(sel)].filter((node) => {
      const value = (node.textContent || '').trim()
      if (!(isExact ? value === t : value.includes(t))) return false
      // Forms carry a visually-hidden submit button for the iOS keyboard;
      // it is a real button, but 1 px and clipped.
      const box = node.getBoundingClientRect()
      return box.width > 8 && box.height > 8
    })
    return matches[index] || null
  }, selector, txt, exact, nth)

  const element = handle.asElement()
  if (!element) throw new Error(`no visible ${selector} matching "${txt}"`)
  await element.click()
  await wait(260)
}

/** Types into the field whose <label> matches, clearing it first. */
const fill = async (labelText, value) => {
  const handle = await page.evaluateHandle((t) => {
    const label = [...document.querySelectorAll('label')]
      .find((node) => (node.textContent || '').trim().replace(/\s*\*$/, '') === t)
    if (!label) return null
    const id = label.getAttribute('for')
    return id ? document.getElementById(id) : (label.parentElement?.querySelector('input') ?? null)
  }, labelText)

  const element = handle.asElement()
  if (!element) throw new Error(`no field labelled "${labelText}"`)
  await element.click()
  await page.keyboard.down('Control')
  await page.keyboard.press('KeyA')
  await page.keyboard.up('Control')
  await page.keyboard.press('Backspace')
  await element.type(value, { delay: 8 })
}

try {
  // --- First launch asks for targets ---
  await page.goto(URL_UNDER_TEST, { waitUntil: 'networkidle2' })
  await wait(700)
  let body = await text()
  if (!body.includes('Set your daily targets')) {
    throw new Error(`first launch did not open Settings. Saw: ${body.slice(0, 200)}`)
  }
  step('first launch opens Settings')

  // Commas throughout: this is what a Belgian keyboard produces.
  await fill('Protein (g)', '180')
  await fill('Carbs (g)', '200')
  await fill('Fat (g)', '70')
  await fill('Fiber (g, optional)', '30')
  await wait(200)
  body = await text()
  if (!body.includes('2150')) throw new Error(`live kcal target wrong. Saw: ${body.slice(0, 400)}`)
  step('targets show their kcal live', '2150 kcal')

  await clickText('button', 'Start tracking')
  await wait(600)
  if (!(await text()).includes('Today')) throw new Error('did not land on Today')
  step('saving targets goes to Today')
  await shot('today-empty')

  // --- Two foods, one with kcal left for the app to work out ---
  await clickText('a', 'Foods')
  await wait(400)
  await clickText('button', 'Add food')
  await wait(400)
  await fill('Name', 'Chicken breast')
  await fill('Brand (optional)', 'Delhaize')
  await fill('Barcode (optional)', '5410228142128')
  await fill('kcal', '165')
  await fill('Protein', '31')
  await fill('Carbs', '0')
  await fill('Fat', '3,6')
  await clickText('.sheet button', 'Save')
  await wait(600)

  await clickText('button', 'Add food')
  await wait(400)
  await fill('Name', 'Oats')
  await fill('Brand (optional)', 'Quaker')
  await fill('Protein', '13,2')
  await fill('Carbs', '67,7')
  await fill('Fat', '6,5')
  await fill('Fiber', '10,1')
  await wait(200)
  body = await text()
  if (!body.includes('Calculated from the macros')) throw new Error('kcal was not calculated')
  step('kcal is calculated when the field is left empty')
  await clickText('.sheet button', 'Save')
  await wait(600)

  body = await text()
  if (!body.includes('Chicken breast') || !body.includes('Oats')) throw new Error('foods not listed')
  step('foods save and list, commas accepted as decimals')
  await shot('foods')

  // --- Log one of them ---
  await clickText('button', 'Chicken breast')
  await wait(400)
  await clickText('.sheet button', 'Add food')
  await wait(400)
  await fill('Amount', '173')
  await wait(250)
  body = await text()
  if (!body.includes('285')) throw new Error(`grams sheet maths wrong. Saw: ${body.slice(0, 400)}`)
  step('the amount sheet works the macros out live', '173 g = 285 kcal')
  await clickText('.sheet button', 'Add to diary')
  await wait(700)

  await clickText('a', 'Today')
  await wait(600)
  body = await text()
  if (!body.includes('Chicken breast')) throw new Error('entry not on Today')
  if (!body.includes('1865 kcal left')) throw new Error(`kcal ring unit wrong. Saw: ${body.slice(0, 600)}`)
  step('the logged food shows on Today, with the rings counting down')
  await shot('today')

  // --- A meal of three foods, logged in one tap ---
  await clickText('a', 'Foods')
  await wait(400)
  await clickText('button', 'Add food')
  await wait(400)
  await fill('Name', 'Semi-skimmed milk')
  await fill('kcal', '47')
  await fill('Protein', '3,5')
  await fill('Carbs', '4,8')
  await fill('Fat', '1,6')
  await clickText('.sheet button', 'Save')
  await wait(600)

  await clickText('a', 'Meals')
  await wait(400)
  await clickText('button', 'New meal')
  await wait(500)
  await fill('Name', 'Breakfast')
  for (const food of ['Oats', 'Semi-skimmed milk', 'Chicken breast']) {
    await clickText('button', 'From foods')
    await wait(400)
    await clickText('.sheet button', food)
    await wait(400)
  }
  await wait(300)
  body = await text()
  // Oats and milk come in at 100 g; chicken at 173 g, the amount it was last
  // logged with. 382.1 + 47 + 285.45 = 714.55 kcal over 373 g.
  if (!body.includes('715')) throw new Error(`meal totals wrong. Saw: ${body.slice(0, 700)}`)
  if (!body.includes('373.0 g total')) throw new Error(`meal weight wrong. Saw: ${body.slice(0, 700)}`)
  step('a meal of three foods totals correctly', '715 kcal / 373 g')
  await shot('meal-builder')

  await clickText('button', 'Save')
  await wait(700)
  if (!(await text()).includes('Breakfast')) throw new Error('meal not listed')
  step('the meal saves and lists')

  await clickText('button', 'Breakfast')
  await wait(500)
  await clickText('.sheet button', 'Log meal')
  await wait(800)
  await clickText('a', 'Today')
  await wait(700)
  body = await text()
  if (!body.includes('Breakfast') || !body.includes('373.0 g')) {
    throw new Error(`logged meal missing from Today. Saw: ${body.slice(0, 900)}`)
  }
  step('the meal logs in one tap and appears on Today')
  await shot('today-with-meal')

  // --- A past day stays its own day ---
  await clickText('button[aria-label="Previous day"]', '')
  await wait(500)
  body = await text()
  if (!body.includes('Yesterday')) throw new Error('the date arrow did not move back')
  if (body.includes('Breakfast')) throw new Error("today's entries leaked into yesterday")
  step('stepping back a day shows that day, empty')

  await clickText('button', 'Add food')
  await wait(500)
  await clickText('.sheet button', 'Oats')
  await wait(450)
  await fill('Amount', '60')
  await clickText('.sheet button', 'Add to diary')
  await wait(700)
  if (!(await text()).includes('Oats')) throw new Error('past-date entry not shown')
  step('logging on a past date works')

  await clickText('button[aria-label="Next day"]', '')
  await wait(500)
  body = await text()
  if (body.includes('Oats')) throw new Error('the past-date entry leaked into today')
  if (!body.includes('Breakfast')) throw new Error("today's own entries went missing")
  step('the past-date entry shows only on that date')

  // --- History ---
  await clickText('a', 'History')
  await wait(800)
  body = await text()
  if (!/daily average/i.test(body)) throw new Error('history did not render')
  step('history renders', body.match(/Over \d+ logged days? of \d+\./)?.[0] ?? '')
  await shot('history-kcal')
  await clickText('button', 'Macros')
  await wait(500)
  await shot('history-macros')
  await clickText('button', '30 days')
  await wait(600)
  step('history switches between periods and views')

  // --- Settings ---
  await clickText('a', 'Today')
  await wait(500)
  await clickText('a[aria-label="Settings"]', '')
  await wait(600)
  if (!/stored only on this device/i.test(await text())) throw new Error('storage note missing')
  step('settings shows the targets and what happens to the data')
  await shot('settings')

  // --- Scanning: an unknown code, then the same code again ---
  await clickText('a', 'Scan')
  // Chrome can take a moment to decide the permission is refused.
  if (!(await waitForText('cannot use the camera'))) {
    throw new Error(`denied camera not reported. Saw: ${(await text()).slice(0, 300)}`)
  }
  step('a refused camera says so, and offers to type the barcode')
  await shot('scan-no-camera')

  await clickText('button', 'Type barcode')
  await wait(400)
  await fill('Enter a barcode', '4006381333931')
  await clickText('button', 'Look up')
  await wait(700)
  body = await text()
  if (!body.includes('New food')) throw new Error(`unknown barcode did not open the form. Saw: ${body.slice(0, 300)}`)
  const prefilled = await page.evaluate(() => {
    const label = [...document.querySelectorAll('label')]
      .find((node) => (node.textContent || '').trim() === 'Barcode (optional)')
    const id = label?.getAttribute('for')
    return id ? (document.getElementById(id)?.value ?? '') : ''
  })
  if (prefilled !== '4006381333931') throw new Error(`barcode not prefilled, got "${prefilled}"`)
  step('an unknown barcode opens the form with the code filled in')

  await fill('Name', 'Hazelnut spread')
  await fill('kcal', '539')
  await fill('Protein', '6,3')
  await fill('Carbs', '57,5')
  await fill('Fat', '30,9')
  await clickText('.sheet button', 'Save')
  await wait(800)
  body = await text()
  if (!body.includes('Hazelnut spread') || !body.includes('Amount')) {
    throw new Error(`saving did not carry on to the amount. Saw: ${body.slice(0, 400)}`)
  }
  step('saving a scanned food carries straight on to the amount')
  await fill('Amount', '30')
  await clickText('.sheet button', 'Add to diary')
  await wait(800)

  await clickText('button', 'Type barcode')
  await wait(400)
  await fill('Enter a barcode', '4006381333931')
  await clickText('button', 'Look up')
  await wait(700)
  body = await text()
  if (body.includes('New food')) throw new Error('the saved barcode was not found the second time')
  if (!body.includes('Hazelnut spread')) throw new Error(`second scan did not find the food. Saw: ${body.slice(0, 300)}`)
  step('scanning the same code again finds the saved food')
  await shot('scan-found')
  await clickText('.sheet button[aria-label="Close"]', '')
  await wait(300)

  // --- Offline: the whole point of the service worker ---
  await page.goto(URL_UNDER_TEST, { waitUntil: 'networkidle2' })
  await page.evaluate(() => navigator.serviceWorker.ready)
  await wait(1500)

  const cachedWasm = await page.evaluate(async () => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      const keys = await cache.keys()
      if (keys.some((request) => request.url.endsWith('.wasm'))) return true
    }
    return false
  })
  if (!cachedWasm) throw new Error("the scanner's WASM is not in the cache")
  step("the scanner's WASM is precached")

  await page.setOfflineMode(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await wait(1500)
  body = await text()
  if (!body.includes('Today')) throw new Error(`the app did not load offline. Saw: ${body.slice(0, 300)}`)
  if (!body.includes('Breakfast')) throw new Error('the diary did not survive going offline')
  step('the app loads and shows the diary with the network off')
  await shot('offline')
  await page.setOfflineMode(false)

  // --- Sheets at iPhone sizes, with and without a home indicator ---
  //
  // Everything above runs at one size. This part is about the geometry that
  // only goes wrong on a phone: a sheet covered by the tab bar, its main
  // button hidden under the home indicator, a list opening too short to show
  // even its first row.
  const VIEWPORTS = [
    { label: '390x844', width: 390, height: 844 },
    { label: '430x932', width: 430, height: 932 },
  ]
  const SAFE_AREAS = [
    { label: 'no safe area', top: 0, bottom: 0 },
    { label: '34 px home indicator', top: 47, bottom: 34 },
  ]

  /** Fakes the notch and the home indicator by overriding the inset variables. */
  const setSafeArea = async ({ top, bottom }) => {
    await page.evaluate((t, b) => {
      let style = document.getElementById('safe-area-sim')
      if (!style) {
        style = document.createElement('style')
        style.id = 'safe-area-sim'
        document.head.appendChild(style)
      }
      style.textContent = ':root { --safe-top: ' + t + 'px; --safe-bottom: ' + b + 'px; }'
    }, top, bottom)
    await wait(140)
  }

  const closeAnySheet = async () => {
    for (let i = 0; i < 5; i++) {
      if (!(await page.evaluate(() => !!document.querySelector('.sheet')))) return
      await page.keyboard.press('Escape')
      await wait(240)
    }
    throw new Error('a sheet would not close')
  }

  /**
   * Measures the open sheet inside the page: where its parts are, what is
   * painted on top of them, and whether the tab bar is still reachable.
   */
  const measureSheet = () => page.evaluate(() => {
    const backdrop = document.querySelector('.sheet-backdrop')
    const sheet = document.querySelector('.sheet')
    if (!backdrop || !sheet) return { error: 'no sheet is open' }

    const name = (node) =>
      node ? (node.tagName.toLowerCase() + '.' + (node.className || '?')).trim() : null
    const centreHit = (element) => {
      const box = element.getBoundingClientRect()
      return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    }

    const visibleHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight
    const safeBottom =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom')) || 0

    // The main action: the footer's primary button, or for a list sheet the
    // first row, which is what a list sheet is opened to tap.
    const footer = sheet.querySelector('.sheet__footer')
    const primary =
      (footer && (footer.querySelector('button.btn--primary') || footer.querySelector('button'))) ||
      sheet.querySelector('.sheet__body .list-item__tap')

    const body = sheet.querySelector('.sheet__body')
    const field = body ? body.querySelector('input') : null
    const tabbar = document.querySelector('.tabbar')

    const sheetBox = sheet.getBoundingClientRect()
    const backdropBox = backdrop.getBoundingClientRect()

    let tabbarCovered = null
    let tabbarHit = null
    if (tabbar) {
      const hit = centreHit(tabbar)
      tabbarHit = name(hit)
      tabbarCovered = !!hit && !tabbar.contains(hit) && (hit === backdrop || backdrop.contains(hit))
    }

    let primaryReport = null
    if (primary) {
      const box = primary.getBoundingClientRect()
      const hit = centreHit(primary)
      primaryReport = {
        label: (primary.textContent || '').trim().slice(0, 40),
        top: box.top,
        bottom: box.bottom,
        ownsItsCentre: !!hit && (hit === primary || primary.contains(hit)),
        hit: name(hit),
      }
    }

    let fieldReport = null
    if (field && body) {
      const box = field.getBoundingClientRect()
      const bodyBox = body.getBoundingClientRect()
      fieldReport = {
        visible: box.top >= bodyBox.top - 1 && box.bottom <= bodyBox.bottom + 1,
        top: box.top,
        bodyTop: bodyBox.top,
      }
    }

    return {
      visibleHeight,
      safeBottom,
      innerWidth: window.innerWidth,
      sheetTop: sheetBox.top,
      sheetBottom: sheetBox.bottom,
      sheetWidth: sheetBox.width,
      backdropTop: backdropBox.top,
      backdropBottom: backdropBox.bottom,
      primary: primaryReport,
      tabbarPresent: !!tabbar,
      tabbarCovered,
      tabbarHit,
      firstField: fieldReport,
    }
  })

  const SHEETS = [
    {
      name: 'New food',
      open: async () => {
        await clickText('a', 'Foods')
        await wait(350)
        await clickText('button', 'Add food')
      },
    },
    {
      name: 'the log-food sheet',
      open: async () => {
        await clickText('a', 'Foods')
        await wait(350)
        await clickText('button', 'Chicken breast')
        await wait(350)
        await clickText('.sheet button', 'Add food')
      },
    },
    {
      name: 'Add food',
      list: true,
      open: async () => {
        await clickText('a', 'Today')
        await wait(400)
        await clickText('button', 'Add food')
      },
    },
    {
      name: 'Log meal',
      list: true,
      open: async () => {
        await clickText('a', 'Today')
        await wait(400)
        await clickText('button', 'Log meal')
      },
    },
    {
      name: 'the meal sheet',
      open: async () => {
        await clickText('a', 'Meals')
        await wait(350)
        await clickText('button', 'Breakfast')
      },
    },
  ]

  let openings = 0
  for (const viewport of VIEWPORTS) {
    await page.setViewport({
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    })

    for (const safeArea of SAFE_AREAS) {
      await setSafeArea(safeArea)
      const where = viewport.label + ', ' + safeArea.label

      for (const subject of SHEETS) {
        await closeAnySheet()
        await subject.open()
        await wait(420)

        const m = await measureSheet()
        const say = (problem) => problems.push(subject.name + ' @ ' + where + ': ' + problem)
        if (m.error) {
          say(m.error)
          continue
        }
        openings++

        // 1. The main action is whole, on screen, and nothing covers it.
        if (!m.primary) {
          say('no main button and no first row to tap')
        } else {
          const p = m.primary
          if (!p.ownsItsCentre) {
            say('"' + p.label + '" is covered — elementFromPoint at its centre hit ' + p.hit)
          }
          if (p.top < m.backdropTop - 1 || p.bottom > m.visibleHeight + 1) {
            say('"' + p.label + '" is not fully on screen (' + p.top.toFixed(0) + '–' + p.bottom.toFixed(0) + ' of ' + m.visibleHeight + ')')
          }
          if (p.bottom > m.visibleHeight - m.safeBottom + 1) {
            say('"' + p.label + '" reaches into the home indicator (bottom ' + p.bottom.toFixed(0) + ', inset ' + m.safeBottom + ')')
          }
        }

        // 2. The tab bar is behind the backdrop, not bright beside the sheet.
        if (m.tabbarPresent && !m.tabbarCovered) {
          say('the tab bar is not covered — elementFromPoint on it hit ' + m.tabbarHit)
        }

        // 3. The sheet fills the width and reaches the bottom edge.
        if (Math.abs(m.sheetWidth - m.innerWidth) > 1) {
          say('the sheet is ' + m.sheetWidth.toFixed(0) + ' px wide, not the full ' + m.innerWidth)
        }
        if (m.sheetBottom < m.backdropBottom - 1) {
          say('the sheet stops ' + (m.backdropBottom - m.sheetBottom).toFixed(0) + ' px short of the bottom')
        }

        // 4. A list sheet opens tall enough to be a list.
        if (subject.list) {
          const used = (m.sheetBottom - m.sheetTop) / m.visibleHeight
          if (used < 0.8) say('a list sheet opened at only ' + Math.round(used * 100) + '% of the screen')
        }

        // 5. The first field is in view, not scrolled off the top.
        if (m.firstField && !m.firstField.visible) {
          say('the first field is out of view (top ' + m.firstField.top.toFixed(0) + ', body starts at ' + m.firstField.bodyTop.toFixed(0) + ')')
        }
      }

      await closeAnySheet()
      step('sheets sit right at ' + where, SHEETS.length + ' sheets')
    }

    await setSafeArea({ top: 47, bottom: 34 })
    await clickText('a', 'Today')
    await wait(500)
    await page.evaluate(() => {
      const pane = document.querySelector('.screen')
      if (pane) pane.scrollTo(0, 400)
    })
    await wait(300)
    await shot('layout-today-' + viewport.label)
    await clickText('button', 'Add food')
    await wait(500)
    await shot('layout-add-food-' + viewport.label)
    await closeAnySheet()

    await clickText('a', 'Foods')
    await wait(400)
    await clickText('button', 'Add food')
    await wait(500)
    await shot('layout-new-food-' + viewport.label)
    await closeAnySheet()

    await clickText('button', 'Chicken breast')
    await wait(400)
    await clickText('.sheet button', 'Add food')
    await wait(500)
    await shot('layout-log-food-' + viewport.label)
    await closeAnySheet()
  }

  // The top bar stays put while the page scrolls under it, which is what
  // keeps the pie chart out from behind the clock and the battery.
  await clickText('a', 'Today')
  await wait(500)
  const topBar = await page.evaluate(() => {
    const pane = document.querySelector('.screen')
    const bar = document.querySelector('.today__header')
    if (!pane || !bar) return { error: 'no Today header to measure' }
    pane.scrollTo(0, 0)
    const atRest = bar.getBoundingClientRect().top
    pane.scrollTo(0, 500)
    const scrolled = bar.getBoundingClientRect().top
    const style = getComputedStyle(bar)
    return {
      atRest,
      scrolled,
      paddingTop: parseFloat(style.paddingTop),
      // Either a blur does the hiding, or the bar is simply solid.
      background: style.backgroundColor,
      blurred: style.backdropFilter !== 'none' && style.backdropFilter !== '',
    }
  })
  if (topBar.error) throw new Error(topBar.error)
  if (Math.abs(topBar.atRest - topBar.scrolled) > 1) {
    problems.push('the top bar moved ' + (topBar.atRest - topBar.scrolled).toFixed(0) + ' px when the page scrolled')
  }
  if (topBar.paddingTop < 47) {
    problems.push('the top bar pads only ' + topBar.paddingTop + ' px for a 47 px notch')
  }
  const alpha = Number((topBar.background.match(/[\d.]+\)$/) || ['1)'])[0].replace(')', ''))
  if (!topBar.blurred && alpha < 0.98) {
    problems.push('the top bar is ' + topBar.background + ' with no blur, so content shows through it')
  }
  step('the top bar holds the status bar area while the page scrolls under it', topBar.paddingTop + ' px of padding, ' + (topBar.blurred ? 'blurred' : topBar.background))

  // Dragging the grab handle down closes the sheet, exactly like the X.
  await clickText('button', 'Add food')
  await wait(450)
  const grab = await page.$('.sheet__grab')
  if (!grab) throw new Error('the sheet has no grab handle')
  const grabBox = await grab.boundingBox()
  await page.mouse.move(grabBox.x + grabBox.width / 2, grabBox.y + grabBox.height / 2)
  await page.mouse.down()
  for (const travelled of [40, 90, 150, 220]) {
    await page.mouse.move(grabBox.x + grabBox.width / 2, grabBox.y + grabBox.height / 2 + travelled)
    await wait(40)
  }
  await page.mouse.up()
  await wait(450)
  if (await page.evaluate(() => !!document.querySelector('.sheet'))) {
    throw new Error('dragging the grab handle down did not close the sheet')
  }
  step('dragging the grab handle down closes the sheet')

  // Opening and closing a sheet leaves the screen where it was.
  // Today is the long screen, so there is something to lose the place in.
  await clickText('a', 'Today')
  await wait(500)
  await page.evaluate(() => {
    const pane = document.querySelector('.screen')
    if (pane) pane.scrollTo(0, 200)
  })
  await wait(250)
  const scrollBefore = await page.evaluate(() => {
    const pane = document.querySelector('.screen')
    return pane ? pane.scrollTop : -1
  })
  await clickText('button', 'Add food')
  await wait(450)
  const wasLocked = await page.evaluate(() => {
    const pane = document.querySelector('.screen')
    return pane ? pane.classList.contains('is-scroll-locked') : false
  })
  await closeAnySheet()
  await wait(350)
  const scrollAfter = await page.evaluate(() => {
    const pane = document.querySelector('.screen')
    return pane ? pane.scrollTop : -1
  })
  if (scrollBefore < 100) {
    problems.push('the scroll-restore check is vacuous: the screen only scrolled to ' + scrollBefore)
  }
  if (!wasLocked) problems.push('the screen behind the sheet was not locked')
  if (Math.abs(scrollBefore - scrollAfter) > 2) {
    problems.push('closing the sheet moved the screen from ' + scrollBefore + ' to ' + scrollAfter)
  }
  step('the screen is frozen behind a sheet and keeps its place', scrollAfter + ' px')

  step('sheet layout checked at every size', openings + ' sheet openings')
} catch (error) {
  problems.push(`FAILED: ${error.message}`)
  await shot('failure')
}

await browser.close()

console.log('\nSteps')
console.log(steps.join('\n'))
console.log('\nProblems')
console.log(problems.length ? problems.map((p) => `  ${p}`).join('\n') : '  none')
console.log(`\nScreenshots in ${SHOTS}/`)
process.exit(problems.length ? 1 : 0)
