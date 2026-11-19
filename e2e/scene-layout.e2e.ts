import { expect, type Page, test } from '@playwright/test'

const widths = [360, 768, 1280, 1920]
const lessons: { name: string; url: (step: number) => string; steps: number }[] = [
  {
    name: 'convert 12.375',
    url: (step) => `/#/convert/decimal/${step}?value=12.375&mode=nearest`,
    steps: 6,
  },
  {
    name: 'convert -0.15625',
    url: (step) => `/#/convert/decimal/${step}?value=-0.15625&mode=nearest`,
    steps: 6,
  },
  {
    name: 'convert 67.67',
    url: (step) => `/#/convert/decimal/${step}?value=67.67&mode=nearest`,
    steps: 7,
  },
  {
    name: 'convert 0.1',
    url: (step) => `/#/convert/decimal/${step}?value=0.1&mode=nearest`,
    steps: 7,
  },
  {
    name: 'special NaN',
    url: (step) => `/#/convert/special/${step}?value=NaN&mode=nearest`,
    steps: 4,
  },
  {
    name: 'overflow',
    url: (step) => `/#/convert/subnormal/${step}?value=1e39&mode=nearest`,
    steps: 6,
  },
  {
    name: 'subnormal',
    url: (step) => `/#/convert/subnormal/${step}?value=1e-45&mode=nearest`,
    steps: 7,
  },
  {
    name: 'rounding',
    url: (step) => `/#/rounding/methods/${step}?value=1.101011&digits=3`,
    steps: 8,
  },
  {
    name: 'ties 2.5',
    url: (step) => `/#/rounding/ties/${step}?value=2.5&digits=1`,
    steps: 5,
  },
  {
    name: 'ties 3.5',
    url: (step) => `/#/rounding/ties/${step}?value=3.5&digits=1`,
    steps: 5,
  },
  {
    name: 'ties exact',
    url: (step) => `/#/rounding/ties/${step}?value=0.0625&digits=3`,
    steps: 2,
  },
  { name: 'add', url: () => '/#/arithmetic/add/1?a=13.5&b=1.3125&mode=nearest', steps: 12 },
  { name: 'multiply', url: () => '/#/arithmetic/multiply/1?a=0.1&b=0.2&mode=nearest', steps: 12 },
]
const outputDirectory = process.env.SCENE_SHOTS ?? 'test-results/scene-shots'

type Report = { clipped: string[]; small: string[]; fill: number; svgs: number; empty: number }

/** Every text in every scene drawing must lie inside its drawing, and the drawing must fill its box. */
const measure = (page: Page): Promise<Report> =>
  page.evaluate(() => {
    const svgs = [
      ...document.querySelectorAll(
        '[data-testid="convert-scene"], [data-testid="rounding-scene"] svg, [data-testid="main-asset"]',
      ),
    ].filter((svg) => svg.getBoundingClientRect().width > 0)
    const clipped: string[] = []
    const small: string[] = []
    let fill = 1
    for (const svg of svgs) {
      const frame = svg.getBoundingClientRect()
      for (const text of svg.querySelectorAll('text')) {
        if (!text.textContent?.trim()) continue
        const style = getComputedStyle(text)
        if (Number(style.opacity) === 0 || text.closest('[opacity="0"]')) continue
        const box = text.getBoundingClientRect()
        if (box.width === 0) continue
        const matrix = (text as SVGGraphicsElement).getScreenCTM()
        const size = Number.parseFloat(text.getAttribute('font-size') ?? '0')
        if (matrix && size * Math.hypot(matrix.a, matrix.b) < 10.9)
          small.push(`${text.textContent} ${(size * Math.hypot(matrix.a, matrix.b)).toFixed(1)}px`)
        if (
          box.left < frame.left - 1 ||
          box.right > frame.right + 1 ||
          box.top < frame.top - 1 ||
          box.bottom > frame.bottom + 1
        ) {
          clipped.push(
            `${text.textContent} (${Math.round(box.left - frame.left)},${Math.round(frame.right - box.right)})`,
          )
        }
      }
      const inner = (svg as SVGGraphicsElement).getBBox?.()
      const view = (svg as SVGSVGElement).viewBox?.baseVal
      if (inner && view && view.width > 0) {
        fill = Math.min(fill, Math.max(inner.width / view.width, inner.height / view.height))
      }
    }
    const empty = svgs.filter((svg) => svg.childElementCount === 0).length
    return { clipped, small, fill, svgs: svgs.length, empty }
  })

for (const width of widths) {
  test.describe(`Test ${width} - scene layout at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 800 ? 900 : 900 }, reducedMotion: 'reduce' })
    for (const lesson of lessons) {
      test(`Given ${lesson.name}, When every step is drawn, Then no label is clipped and the scene fills its box`, async ({
        page,
      }) => {
        for (let step = 1; step <= lesson.steps; step += 1) {
          const arithmetic = lesson.name === 'add' || lesson.name === 'multiply'
          if (!arithmetic || step === 1) {
            await page.goto('about:blank')
            await page.goto(lesson.url(step))
            await page.waitForTimeout(900)
          } else {
            await page.keyboard.press('ArrowRight')
            await page.waitForTimeout(250)
          }
          const report = await measure(page)
          const tableOnly = lesson.name === 'rounding' && step === lesson.steps
          if (!tableOnly)
            expect(report.svgs, `${lesson.name} step ${step}: a scene is drawn`).toBeGreaterThan(0)
          expect(report.empty, `${lesson.name} step ${step}: empty scene`).toBe(0)
          expect(report.clipped, `${lesson.name} step ${step}: clipped labels`).toEqual([])
          expect(report.small, `${lesson.name} step ${step}: text under 11px`).toEqual([])
          if (report.svgs > 0)
            expect(report.fill, `${lesson.name} step ${step}: fill`).toBeGreaterThan(0.35)
          if (width === 1280 && step === Math.min(2, lesson.steps)) {
            await page.emulateMedia({ colorScheme: 'dark' })
            await page.waitForTimeout(300)
            const dark = await measure(page)
            expect(
              dark.clipped,
              `${lesson.name} step ${step}: clipped labels in dark mode`,
            ).toEqual([])
            await page.screenshot({
              path: `${outputDirectory}/${lesson.name.replace(/\W+/g, '-')}-${width}-dark.png`,
            })
            await page.emulateMedia({ colorScheme: 'light' })
            await page.waitForTimeout(700)
            await page.screenshot({
              path: `${outputDirectory}/${lesson.name.replace(/\W+/g, '-')}-${width}.png`,
            })
          }
        }
      })
    }
  })
}
