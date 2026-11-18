import { expect, test } from '@playwright/test'

const inputs = ['0.1', '1e-45', '16777215.5', '10000000000', '1e39', '-5.5', '12.375']
const expectTape = new Set(['0.1', '16777215.5', '10000000000', '-5.5', '12.375'])
const workLimit = 520
const guideLimit = 400
const tapeWindowLimit = 7 * 28 + 4
const maximumMoves = 500

for (const input of inputs) {
  test.describe(`Test ${input} - the steps stay inside fixed heights`, () => {
    test('Given the lesson, When every move is shown, Then work, guide and tape heights stay under the limit', async ({
      page,
    }) => {
      await page.goto(`/#/lessons/convert?value=${encodeURIComponent(input)}&mode=nearest`)
      await page.locator('[data-testid="work-area"]').waitFor()
      let largestWork = 0
      let largestGuide = 0
      let largestTape = 0
      let moves = 0
      for (; moves < maximumMoves; moves += 1) {
        const work = await page.locator('[data-testid="work-area"]').boundingBox()
        const guide = await page.locator('[data-testid="guide-card"]').boundingBox()
        largestWork = Math.max(largestWork, work?.height ?? 0)
        largestGuide = Math.max(largestGuide, guide?.height ?? 0)
        for (const tapeWindow of await page.locator('[data-testid="tape-window"]').all()) {
          largestTape = Math.max(largestTape, (await tapeWindow.boundingBox())?.height ?? 0)
        }
        const label = await page
          .getByRole('button', { name: /^(Next|Replay)/ })
          .first()
          .textContent()
        if (label?.startsWith('Replay')) break
        await page.keyboard.press('ArrowRight')
      }
      expect(moves).toBeLessThan(maximumMoves)
      expect(moves).toBeGreaterThan(5)
      if (expectTape.has(input)) expect(largestTape).toBeGreaterThan(0)
      expect(largestWork).toBeLessThanOrEqual(workLimit)
      expect(largestGuide).toBeLessThanOrEqual(guideLimit)
      expect(largestTape).toBeLessThanOrEqual(tapeWindowLimit)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
    })
  })
}

test.describe('Test tape - the work tape controls', () => {
  test('Given 0.1, When the last fraction row is shown, Then the cycle, the panel and the copy button work', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/#/lessons/convert?value=0.1&mode=nearest')
    for (let press = 0; press < 80; press += 1) {
      const count = await page.locator('.tape .note').count()
      const note = count > 0 ? await page.locator('.tape .note').last().textContent() : ''
      if (note?.includes('0011 repeats forever') && note.includes('24 bits are enough')) break
      await page.keyboard.press('ArrowRight')
    }
    await expect(page.locator('.tape .note').last()).toContainText('0011 repeats forever')
    expect(await page.locator('.tape tr.cycle').count()).toBeGreaterThanOrEqual(4)
    await page.getByRole('button', { name: 'Show all rows' }).last().click()
    const panel = page.locator('[data-testid="tape-all"]')
    await expect(panel).toBeVisible()
    expect((await panel.boundingBox())?.height ?? 0).toBeLessThanOrEqual(322)
    await expect(panel).toHaveAttribute('aria-label', /All \d+ doubling rows/)
    await page.getByRole('button', { name: 'Copy rows' }).last().click()
    await expect(page.locator('.tape .status').last()).toContainText('Copied')
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied.split('\n')[0]).toBe('fraction\tstep\tproduct\tdigit')
  })
})
