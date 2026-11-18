import { expect, test } from '@playwright/test'

const widths = [1456, 1280, 768, 390]
const lessonUrl = '/#/lessons/convert?value=12.375&mode=nearest'
const registerLegend = '[data-testid="register-legend"]'

type Box = { x: number; y: number; width: number; height: number }

const boxesOf = async (page: import('@playwright/test').Page, testId: string): Promise<Box[]> => {
  const locators = await page.locator(`${registerLegend} [data-testid="${testId}"]`).all()
  const boxes: Box[] = []
  for (const locator of locators) {
    const box = await locator.boundingBox()
    if (!box) throw new Error(`No box for ${testId}`)
    boxes.push(box)
  }
  return boxes
}

const gaps = (values: number[]): number[] =>
  values.slice(1).map((value, index) => value - values[index])

for (const width of widths) {
  test.describe(`Test ${width} - the register legend is aligned at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('Given the convert lesson, When the legend is measured, Then dots, texts and rows line up', async ({
      page,
    }) => {
      await page.goto(lessonUrl)
      const legend = page.locator(registerLegend)
      await expect(legend).toBeVisible()

      const dots = await boxesOf(page, 'legend-dot')
      const texts = await boxesOf(page, 'legend-text')
      const items = await boxesOf(page, 'legend-item')
      expect(dots).toHaveLength(3)
      expect(texts).toHaveLength(3)

      expect(new Set(dots.map((box) => Math.round(box.x))).size).toBe(1)
      expect(new Set(texts.map((box) => Math.round(box.x))).size).toBe(1)

      const rowGaps = gaps(items.map((box) => box.y))
      expect(new Set(rowGaps.map(Math.round)).size).toBe(1)
      expect(Math.round(rowGaps[0])).toBeGreaterThanOrEqual(28)

      dots.forEach((dot, index) => {
        const dotCenter = dot.y + dot.height / 2
        const textCenter = texts[index].y + texts[index].height / 2
        expect(Math.abs(dotCenter - textCenter)).toBeLessThanOrEqual(1)
        expect(Math.round(texts[index].x - (dot.x + dot.width))).toBe(
          Math.round(texts[0].x - (dots[0].x + dots[0].width)),
        )
      })

      const labels = await page
        .locator(`${registerLegend} [data-testid="legend-text"]`)
        .allTextContents()
      expect(labels.map((label) => label.split(' ')[0])).toEqual(['sign', 'exponent', 'fraction'])
      expect(labels.map((label) => label.split('· ')[1])).toEqual(['1 bit', '8 bits', '23 bits'])
    })

    test('Given the register, When the legend is placed, Then it keeps 16px from the drawing and overlaps nothing', async ({
      page,
    }) => {
      await page.goto(lessonUrl)
      const legend = (await page.locator(registerLegend).boundingBox()) as Box
      const drawing = (await page.locator('svg[role="img"]').first().boundingBox()) as Box
      const clearRight = legend.x - (drawing.x + drawing.width)
      const clearBelow = legend.y - (drawing.y + drawing.height)
      expect(Math.max(clearRight, clearBelow)).toBeGreaterThanOrEqual(15.5)

      const items = await boxesOf(page, 'legend-item')
      items.slice(1).forEach((box, index) => {
        expect(box.y).toBeGreaterThanOrEqual(items[index].y + items[index].height - 0.5)
      })
      const viewport = page.viewportSize()
      expect(legend.x + legend.width).toBeLessThanOrEqual((viewport?.width ?? 0) + 0.5)
      expect(legend.x).toBeGreaterThanOrEqual(0)
    })
  })
}
