// Measures what is painted, so alignment is checked against pixels and not layout boxes.
// Needs Playwright, resolved from the folder you run it in.
//
//   node measure.mjs line   <url> <target> <target>...   do these share an edge? (--edge left)
//   node measure.mjs center <url> <container> <target>   is the target's visual weight in the middle?
//   node measure.mjs gaps   <url> <container> <target>   the clear space on each side of the target, negative where it sticks out
//
// A target is a CSS or Playwright selector, first visible match, with an optional suffix:
//   .icon          the pixels it paints
//   .button::text  the pixels of its text alone, without its icon or fill
//   .button::cap   the band its capitals fill, whatever letters the label has (vertical checks)
//   .title::origin where its text starts, without the first letter's own side bearing (horizontal
//                  checks between different font sizes)
//   .badge::box    its border box, for a fill or border that is the edge the eye reads
//
//   --edge left|right|top|bottom|middle   line only; middle compares vertical centers
//   --axis x|y|both                       center only, default both
//   --widths 1280,375   --roots 16,20     viewport widths and root font sizes to repeat at
//   --tolerance 0.5     --dark            px allowed off; emulate a dark color scheme
//   --dpr 4             device pixels per px: 4 checks the math, 2 or 1 shows a real screen's rounding
//
// Exits 1 when something is off by more than the tolerance, 2 when it could not measure.
import { createRequire } from 'node:module'
import { parseArgs } from 'node:util'

const HEIGHT = 900
const PAD = 8

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    edge: { type: 'string', default: 'left' },
    axis: { type: 'string', default: 'both' },
    widths: { type: 'string', default: '1280,375' },
    roots: { type: 'string', default: '16,20' },
    tolerance: { type: 'string', default: '0.5' },
    dpr: { type: 'string', default: '4' },
    dark: { type: 'boolean', default: false },
  },
})

const [mode, url, ...targets] = positionals
const edges = ['left', 'right', 'top', 'bottom', 'middle']
const numbers = (list) => list.split(',').map(Number)
const widths = numbers(values.widths)
const roots = numbers(values.roots)
const tolerance = Number(values.tolerance)
const dpr = Number(values.dpr)
const usable =
  ['line', 'center', 'gaps'].includes(mode) &&
  url &&
  (mode === 'line' ? targets.length > 1 : targets.length === 2) &&
  edges.includes(values.edge) &&
  ['x', 'y', 'both'].includes(values.axis) &&
  [...widths, ...roots, tolerance, dpr].every((n) => n > 0)

if (!usable) {
  console.error('usage: node measure.mjs line|center|gaps <url> <target> <target>... (options are listed at the top of this file)')
  process.exit(2)
}

const parse = (target) => {
  const [, selector, kind = 'ink'] = target.match(/^(.*?)(?:::(text|origin|cap|box))?$/s)
  return { selector, kind }
}

// Runs in a blank page, so the measured page's CSP never matters. The ink is whatever differs
// between a shot with the target and one without it, weighted by how much it differs.
const diff = async ([a, b]) => {
  const pixels = async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
    context.drawImage(image, 0, 0)
    return context.getImageData(0, 0, image.width, image.height)
  }
  const [on, off] = await Promise.all([pixels(a), pixels(b)])
  const { width, height } = on
  const weight = new Float32Array(width * height)
  let max = 0
  for (let i = 0; i < weight.length; i++) {
    const at = i * 4
    weight[i] = Math.max(...[0, 1, 2].map((c) => Math.abs(on.data[at + c] - off.data[at + c])))
    max = Math.max(max, weight[i])
  }
  if (max === 0) return null
  let [left, top, right, bottom, mass, x, y] = [width, height, 0, 0, 0, 0, 0]
  for (let i = 0; i < weight.length; i++) {
    const share = weight[i] / max
    if (share < 0.25) continue
    const px = i % width
    const py = Math.floor(i / width)
    left = Math.min(left, px)
    right = Math.max(right, px + 1)
    top = Math.min(top, py)
    bottom = Math.max(bottom, py + 1)
    mass += share
    x += share * (px + 0.5)
    y += share * (py + 0.5)
  }
  return { left, top, right, bottom, x: x / mass, y: y / mass }
}

const { chromium } = createRequire(`${process.cwd()}/`)('playwright')
// The real scale factor, not Playwright's emulated one, which rounds positions to whole CSS pixels.
const browser = await chromium.launch({ args: [`--force-device-scale-factor=${dpr}`] })
const fixed = (n) => (Math.abs(n) < 0.005 ? 0 : n).toFixed(2)
const signed = (n) => `${n > 0 ? '+' : ''}${fixed(n)}`

try {
  const canvas = await (await browser.newContext()).newPage()
  let failed = false

  for (const width of widths) {
    const context = await browser.newContext({
      viewport: null,
      reducedMotion: 'reduce',
      colorScheme: values.dark ? 'dark' : 'light',
    })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    const { windowId } = await cdp.send('Browser.getWindowForTarget')
    await cdp.send('Browser.setWindowBounds', { windowId, bounds: { width, height: HEIGHT } })
    page.setDefaultTimeout(5000)
    await page.goto(url, { waitUntil: 'load', timeout: 30000 })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(500)
    const actual = await page.evaluate(() => innerWidth)
    if (actual !== width) throw new Error(`asked for a ${width}px viewport and got ${actual}px`)

    for (const root of roots) {
      // A percentage, as a reader's browser setting would be, so rem and em both follow it.
      await page.evaluate((px) => {
        document.documentElement.style.setProperty('font-size', `${(px / 16) * 100}%`, 'important')
        document.documentElement.style.setProperty('scroll-behavior', 'auto', 'important')
      }, root)
      await page.waitForTimeout(250)

      const box = async (handle, text) => {
        await handle.scrollIntoViewIfNeeded()
        return await handle.evaluate((el, ofText) => {
          const range = document.createRange()
          range.selectNodeContents(el)
          const r = (ofText ? range : el).getBoundingClientRect()
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, sx: scrollX, sy: scrollY }
        }, text)
      }

      const measure = async (target) => {
        const { selector, kind } = parse(target)
        const locator = page.locator(selector).filter({ visible: true }).first()
        const handle = await locator.elementHandle().catch(() => null)
        if (!handle) throw new Error(`${target}: nothing visible matches at ${width}px`)
        const rect = await box(handle, kind === 'origin')
        const page_ = (r) => ({ ...r, left: r.left + rect.sx, right: r.right + rect.sx, top: r.top + rect.sy, bottom: r.bottom + rect.sy, x: r.x + rect.sx, y: r.y + rect.sy })
        if (kind === 'box' || kind === 'origin') return page_({ ...rect, x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 })

        const x = Math.max(0, Math.floor(rect.left) - PAD)
        const y = Math.max(0, Math.floor(rect.top) - PAD)
        const clip = {
          x,
          y,
          width: Math.min(width, Math.ceil(rect.right) + PAD) - x,
          height: Math.min(HEIGHT, Math.ceil(rect.bottom) + PAD) - y,
        }
        if (clip.width <= 0 || clip.height <= 0) throw new Error(`${target}: nothing of it is on screen at ${width}px`)
        // Shoots until two in a row match, so nothing still painting or moving counts as ink.
        const shot = async () => {
          let last
          for (let i = 0; i < 6; i++) {
            const next = (await page.screenshot({ clip, animations: 'disabled', caret: 'hide' })).toString('base64')
            if (next === last) return next
            last = next
          }
          throw new Error(`${target}: the page keeps changing behind it, so stop what moves there and measure again`)
        }

        // Swaps the text for one H and back: its ink is exactly the cap height.
        const capitals = (on) =>
          handle.evaluate((el, swap) => {
            if (!swap) return el.__texts.forEach(([node, text]) => (node.data = text))
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
            el.__texts = []
            while (walker.nextNode()) if (walker.currentNode.data.trim()) el.__texts.push([walker.currentNode, walker.currentNode.data])
            el.__texts.forEach(([node], i) => (node.data = i ? '' : 'H'))
          }, on)
        const hide = (on) =>
          handle.evaluate((el, [hidden, text]) => {
            // A constructed sheet: a strict style-src blocks an injected <style>.
            if (!window.__alignSheet) document.adoptedStyleSheets.push((window.__alignSheet = new CSSStyleSheet()))
            el.toggleAttribute('data-align-target', hidden)
            const all = '[data-align-target], [data-align-target] *'
            window.__alignSheet.replaceSync(`*, *::before, *::after { transition: none !important } ${all} { ${text ? '-webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; text-shadow: none !important' : 'visibility: hidden !important'} }`)
          }, [on, kind !== 'ink'])

        await hide(false)
        if (kind === 'cap') await capitals(true)
        // Hidden first, so both shots come from a fresh repaint: edges at fractions of a pixel round alike.
        await hide(true)
        const off = await shot()
        await hide(false)
        const on = await shot()
        if (kind === 'cap') await capitals(false)

        const ink = await canvas.evaluate(diff, [on, off])
        if (!ink) throw new Error(`${target}: it paints nothing at ${width}px`)
        const css = (n, origin) => n / dpr + origin
        return page_({ left: css(ink.left, clip.x), right: css(ink.right, clip.x), top: css(ink.top, clip.y), bottom: css(ink.bottom, clip.y), x: css(ink.x, clip.x), y: css(ink.y, clip.y) })
      }

      const report = (off, text) => {
        const bad = off !== null && off > tolerance
        failed ||= bad
        console.log(`  ${off === null ? '   ' : bad ? 'OFF' : 'ok '} ${text}`)
      }
      console.log(`${width}px wide, ${root}px root`)

      if (mode === 'line') {
        const at = (r) => (values.edge === 'middle' ? (r.top + r.bottom) / 2 : r[values.edge])
        const first = at(await measure(targets[0]))
        console.log(`      ${targets[0]}  ${values.edge} ${fixed(first)}`)
        for (const target of targets.slice(1)) {
          const delta = at(await measure(target)) - first
          report(Math.abs(delta), `${target}  ${signed(delta)}px`)
        }
      } else {
        const [outer, inner] = [await measure(`${parse(targets[0]).selector}::box`), await measure(targets[1])]
        if (mode === 'gaps') {
          const clear = (side) => (['left', 'top'].includes(side) ? inner[side] - outer[side] : outer[side] - inner[side])
          report(null, ['left', 'right', 'top', 'bottom'].map((side) => `${side} ${fixed(clear(side))}`).join('  '))
        } else {
          const own = await measure(`${parse(targets[1]).selector}::box`)
          for (const [axis, size] of [['x', own.right - own.left], ['y', own.bottom - own.top]]) {
            if (![axis, 'both'].includes(values.axis)) continue
            const delta = inner[axis] - outer[axis]
            const shift = own[axis] - inner[axis]
            report(Math.abs(delta), `${axis}  centroid ${signed(delta)}px off center  (centered by its box, this shape needs translate ${axis} ${signed((shift / size) * 100)}%)`)
          }
        }
      }
    }
    await context.close()
  }
  process.exitCode = failed ? 1 : 0
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
} finally {
  await browser.close()
}
