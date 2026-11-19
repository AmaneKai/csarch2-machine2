import { test } from '@playwright/test'
test('cs', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#/convert/decimal/2?value=12.375&mode=nearest')
  await page.waitForTimeout(1500)
  await page.screenshot({
    path: '/private/tmp/claude-501/-Users-callo-Github-csarch2-machine2/f817a065-fbdc-44c2-b8ba-a19b5dc7441d/scratchpad/shots/big.png',
  })
})
