import { expect, test } from '@playwright/test'
import { freezeAt, skipHints } from './helpers.ts'

/* 스크롤바가 늘 보이는 환경(마우스를 쓰는 Mac, Windows). Playwright는 평소 스크롤바를 숨기므로 이 파일에서만 켠다. */

test.use({ launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH || undefined, ignoreDefaultArgs: ['--hide-scrollbars'] } })

test('창을 열고 닫거나 결과가 짧아져도 화면이 옆으로 움직이지 않는다', async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 16:10')
  await page.goto('')
  // 스크롤바가 실제로 자리를 차지하는 환경인지 먼저 확인한다
  expect(await page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBeGreaterThan(5)
  const edges = () =>
    page.evaluate(() => {
      const box = document.querySelector('.topbar-inner')!.getBoundingClientRect()
      return [box.left, box.right]
    })
  const before = await edges()

  await page.getByRole('button', { name: '지역' }).click()
  await expect(page.locator('dialog[open]')).toBeVisible()
  expect(await edges()).toEqual(before)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)

  await page.getByRole('button', { name: '가게 검색' }).click()
  await page.getByRole('button', { name: '직접' }).click()
  await expect(page.locator('dialog.time-sheet[open]')).toBeVisible()
  expect(await edges()).toEqual(before)
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await page.getByRole('searchbox').fill('없는가게')
  await expect(page.locator('.empty')).toBeVisible()
  expect(await edges()).toEqual(before)
})
