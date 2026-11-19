import { expect, test } from '@playwright/test'

test('the root route opens the QA playground', async ({ page }) => {
  await page.goto('/#/')
  await expect(page.locator('h1')).toHaveText('Machine 2 playground')
  await expect(page).toHaveURL(/#\/$|\/$/)
})

test('the learn route redirects to the first lesson', async ({ page }) => {
  await page.goto('/#/learn')
  await expect(page).toHaveURL(/#\/convert\/decimal\/1/)
  await expect(page.locator('h1')).toHaveText('Decimal to binary32')
})

test('Right-arrow guard: pressing ArrowRight steps through the lesson without leaving', async ({
  page,
}) => {
  await page.goto('/#/convert/decimal/1?value=12.375&mode=nearest')
  await expect(page.locator('h1')).toHaveText('Decimal to binary32')

  for (let step = 1; step <= 6; step += 1) {
    await expect(page).toHaveURL(new RegExp(`#/convert/decimal/${step}\\?value=12\\.375`))
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(80)
  }

  // Pressing ArrowRight on the last step does nothing
  await expect(page).toHaveURL(/#\/convert\/decimal\/6\?value=12\.375/)
  await expect(page.locator('h1')).toHaveText('Decimal to binary32')
})

test('updating the number restarts the lesson cleanly at step 1', async ({ page }) => {
  await page.goto('/#/convert/decimal/2?value=12.375&mode=nearest')
  const numberInput = page.locator('.stage-card input[type="text"]').first()
  await numberInput.fill('0.1')
  await page.getByRole('button', { name: 'Update' }).click()
  await expect(page).toHaveURL(/#\/convert\/decimal\/1\?value=0\.1/)

  // Pressing Enter from a later step also restarts fresh at step 1.
  await page.goto('/#/convert/decimal/3?value=0.1&mode=nearest')
  await numberInput.fill('67.67')
  await numberInput.press('Enter')
  await expect(page).toHaveURL(/#\/convert\/decimal\/1\?value=67\.67/)

  // Rounding and Arithmetic also restart cleanly on Enter/Update.
  await page.goto('/#/rounding/ties/4?value=2.5&digits=1')
  const roundInput = page.locator('.stage-card input[type="text"]').first()
  await roundInput.fill('3.5')
  await roundInput.press('Enter')
  await expect(page).toHaveURL(/#\/rounding\/ties\/1\?value=3\.5&digits=1/)
})

test('1280x720 fits on one screen with no page scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  for (const value of ['12.375', '0.1', '1e-45', '16777215.5', '10000000000']) {
    await page.goto(`/#/convert/decimal/2?value=${encodeURIComponent(value)}&mode=nearest`)
    await page.waitForTimeout(200)
    const { scrollHeight, innerHeight } = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))
    expect(scrollHeight, `value=${value}`).toBeLessThanOrEqual(innerHeight)
  }
})

test('legacy routes redirect to the new shell', async ({ page }) => {
  await page.goto('/#/lessons/convert?value=12.375')
  await expect(page).toHaveURL(/#\/convert\/decimal\/1\?value=12\.375/)
})
