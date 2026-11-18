import { expect, type Page, test } from '@playwright/test'

const desktopViewports = [
  { name: '1456x913', width: 1456, height: 913 },
  { name: '1280x720', width: 1280, height: 720 },
]

const sampleLessons = [
  { label: 'convert/decimal', hash: '#/convert/decimal/1?value=12.375&mode=nearest' },
  { label: 'rounding/methods', hash: '#/rounding/methods/4?value=2.345&digits=2' },
  { label: 'arithmetic/add', hash: '#/arithmetic/add/4?a=12.375&b=0.1&mode=nearest' },
  { label: 'arithmetic/multiply', hash: '#/arithmetic/multiply/4?a=12.375&b=2&mode=nearest' },
  { label: 'reference/player', hash: '#/reference/player/1' },
]

const assertMinimumFontSize = async (page: Page): Promise<void> => {
  const smallTextOffenders = await page.evaluate(() => {
    const visibleFontSize = (element: HTMLElement | null): number | null => {
      if (!element || element.closest('.sr-only')) return null
      const style = window.getComputedStyle(element)
      if (style.display === 'none' || style.visibility === 'hidden') return null
      const rect = element.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      return Number.parseFloat(style.fontSize)
    }
    const offenders: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim() ?? ''
      const element = node.parentElement
      const size = text === '' ? null : visibleFontSize(element)
      if (size !== null && size < 11.9 && element) {
        offenders.push(`${element.tagName}:${text.slice(0, 24)}=${size}`)
      }
    }
    return offenders
  })
  expect(smallTextOffenders).toEqual([])
}

const assertNoOverlappingSvgTexts = async (page: Page): Promise<void> => {
  const overlaps = await page.evaluate(() => {
    const collisions: string[] = []
    const texts = Array.from(document.querySelectorAll('svg[role="img"] text'))
    const boxes = texts
      .map((element) => ({
        text: element.textContent?.trim() ?? '',
        rect: element.getBoundingClientRect(),
      }))
      .filter((entry) => entry.text !== '' && entry.rect.width > 0 && entry.rect.height > 0)
    for (let firstIndex = 0; firstIndex < boxes.length; firstIndex += 1) {
      for (let secondIndex = firstIndex + 1; secondIndex < boxes.length; secondIndex += 1) {
        const firstRect = boxes[firstIndex].rect
        const secondRect = boxes[secondIndex].rect
        const overlapX =
          Math.min(firstRect.right, secondRect.right) - Math.max(firstRect.left, secondRect.left)
        const overlapY =
          Math.min(firstRect.bottom, secondRect.bottom) - Math.max(firstRect.top, secondRect.top)
        if (overlapX > 1.5 && overlapY > 1.5) {
          collisions.push(`"${boxes[firstIndex].text}" vs "${boxes[secondIndex].text}"`)
        }
      }
    }
    return collisions
  })
  expect(overlaps).toEqual([])
}

const assertSingleRowStageHeader = async (page: Page): Promise<void> => {
  const replayBox = await page.getByRole('button', { name: 'Replay step' }).last().boundingBox()
  const updateBox = await page.getByRole('button', { name: 'Update' }).boundingBox()
  const examplesBox = await page.getByRole('button', { name: 'Examples' }).boundingBox()
  expect(replayBox).not.toBeNull()
  expect(updateBox).not.toBeNull()
  if (replayBox && updateBox) {
    expect(Math.abs(replayBox.y - updateBox.y)).toBeLessThanOrEqual(6)
    expect(updateBox.x + updateBox.width).toBeLessThanOrEqual(replayBox.x - 1)
  }
  if (replayBox && examplesBox) {
    expect(examplesBox.x + examplesBox.width).toBeLessThanOrEqual(replayBox.x - 1)
  }
}

for (const viewport of desktopViewports) {
  test.describe(`Desktop ${viewport.name} layout & sizing`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const lesson of sampleLessons) {
      test(`${lesson.label}: fits on screen, no overlaps, Next/timeline visible, >=12px`, async ({
        page,
      }) => {
        await page.goto(`/${lesson.hash}`)
        await page.locator('h1').waitFor()
        await page.waitForTimeout(300)

        const metrics = await page.evaluate(() => ({
          scrollHeight: document.documentElement.scrollHeight,
          innerHeight: window.innerHeight,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }))
        expect(metrics.scrollHeight).toBeLessThanOrEqual(metrics.innerHeight)
        expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth)

        const timeline = page.getByLabel('Lesson progress')
        await expect(timeline).toBeVisible()
        const nextBtn = page.getByRole('button', { name: /^(Next|Next lesson):/ }).first()
        await expect(nextBtn).toBeVisible()

        if (lesson.label !== 'reference/player') {
          await assertSingleRowStageHeader(page)
        }

        if (lesson.label.startsWith('arithmetic/')) {
          const minCellWidth = await page.evaluate(() => {
            const rects = Array.from(
              document.querySelectorAll('svg[role="img"] rect.empty, svg[role="img"] g.bit rect'),
            )
            const widths = rects
              .map((element) => element.getBoundingClientRect().width)
              .filter((width) => width > 0)
            return widths.length > 0 ? Math.min(...widths) : 0
          })
          expect(minCellWidth).toBeGreaterThanOrEqual(17.5)
        }

        await assertNoOverlappingSvgTexts(page)
        await assertMinimumFontSize(page)
      })
    }
  })
}

test.describe('Mobile 390x844 layout & sizing', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('Convert: no tab clip, compact Edit bar, Current action above wrapped 8-bit register (>=28px), >=12px text', async ({
    page,
  }) => {
    await page.goto('/#/convert/decimal/1?value=12.375&mode=nearest')
    await page.locator('h1').waitFor()
    await page.waitForTimeout(300)

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)

    await expect(page.getByRole('button', { name: 'Edit' })).toBeVisible()
    await page.getByRole('button', { name: 'Edit' }).click()
    await expect(page.getByRole('button', { name: 'Update' })).toBeVisible()
    await page.getByRole('button', { name: 'Edit' }).click()

    const minBitSize = await page.evaluate(() => {
      const cells = Array.from(document.querySelectorAll('.mobile-grid-svg g rect[rx="5"]'))
      return Math.min(...cells.map((element) => element.getBoundingClientRect().width))
    })
    expect(minBitSize).toBeGreaterThanOrEqual(28)

    const actionBox = await page.locator('.info-card').boundingBox()
    const diagramBox = await page.locator('svg[role="img"]').first().boundingBox()
    const legendBox = await page.locator('[data-testid="register-legend"]').boundingBox()
    expect(actionBox && diagramBox && legendBox).toBeTruthy()
    if (actionBox && diagramBox && legendBox) {
      expect(actionBox.y + actionBox.height).toBeLessThanOrEqual(diagramBox.y + 2)
      expect(diagramBox.y + diagramBox.height).toBeLessThanOrEqual(legendBox.y + 2)
    }

    await expect(page.getByLabel('Lesson progress')).toBeVisible()
    await expect(page.getByRole('button', { name: /^(Next|Next lesson):/ }).last()).toBeVisible()
    await assertMinimumFontSize(page)
  })
})

test('Convert steps 2 and 3 drive the scene diagram directly', async ({ page }) => {
  await page.goto('/#/convert/decimal/2?value=12.375&mode=nearest')
  await expect(page.locator('[data-testid="scene-bits-tray"]')).toBeVisible()
  await expect(page.locator('[data-testid="scene-bits-tray"]')).toContainText('bits so far')
  await expect(page.locator('[data-testid="scene-bits-tray"] .bit-tile').first()).toBeVisible()

  await page.goto('/#/convert/decimal/3?value=12.375&mode=nearest')
  await expect(page.locator('[data-testid="scene-normalize"]')).toBeVisible()
  await expect(page.locator('[data-testid="scene-exponent-counter"]')).toBeVisible()
  const initialBox = await page.locator('.point-slider').boundingBox()
  await expect(page.locator('[data-testid="scene-exponent-counter"]')).toContainText('+3')
  const finalBox = await page.locator('.point-slider').boundingBox()
  expect(initialBox && finalBox).toBeTruthy()
  if (initialBox && finalBox) {
    expect(finalBox.x).toBeLessThan(initialBox.x)
  }
})

test('Keyboard focus stays on Next/Back, Home/End navigate, last step button opens next lesson, and progress resets & completes cleanly', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!window.sessionStorage.getItem('seeded-stale')) {
      window.localStorage.setItem(
        'machine2.progress.v1',
        JSON.stringify({ 'convert/special': true }),
      )
      window.localStorage.removeItem('machine2.progress.version')
      window.sessionStorage.setItem('seeded-stale', '1')
    }
  })

  await page.goto('/#/convert/decimal/1?value=12.375&mode=nearest')
  await page.locator('h1').waitFor()
  await expect(page.locator('.progress-value, footer:has-text("PROGRESS")')).toContainText('0 / 8')

  const nextBtn = page.getByRole('button', { name: /^Next:/ }).first()
  await nextBtn.focus()
  await nextBtn.click()
  await expect(page).toHaveURL(/#\/convert\/decimal\/2/)
  await expect(page.getByRole('button', { name: /^Next:/ }).first()).toBeFocused()
  await expect(page.locator('[data-testid="step-live-region"]')).toContainText('Step 2 of 6')

  const backBtn = page.getByRole('button', { name: 'Back', exact: true }).first()
  await backBtn.click()
  await expect(page).toHaveURL(/#\/convert\/decimal\/1/)
  await expect(backBtn).toBeFocused()

  await page.keyboard.press('End')
  await expect(page).toHaveURL(/#\/convert\/decimal\/6/)
  await expect(page.getByRole('button', { name: /^Next lesson:/ }).first()).toBeVisible()
  await expect(page.locator('footer:has-text("PROGRESS")')).toContainText('1 / 8')

  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/#\/convert\/decimal\/6/)

  await page.keyboard.press('Home')
  await expect(page).toHaveURL(/#\/convert\/decimal\/1/)
})
