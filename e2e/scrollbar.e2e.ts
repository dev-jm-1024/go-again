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

test('시트가 열리면 비워 둔 스크롤바 자리도 뒤 화면과 같은 어둡기가 된다', async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 16:10')
  const colors = () => page.evaluate(() => [document.documentElement, document.body].map((e) => getComputedStyle(e).backgroundColor))
  const [white, dimmed] = ['rgb(255, 255, 255)', 'rgb(153, 153, 153)']
  await page.goto('')
  await page.getByRole('button', { name: '지역' }).click()
  await expect.poll(colors).toEqual([dimmed, white])
  // 닫히는 동안에도 어두운 바탕과 같은 빠르기로 밝아진다
  const speeds = await page.evaluate(async () => {
    const d = document.querySelector('dialog.sheet[open]')!
    d.dispatchEvent(new Event('cancel', { cancelable: true }))
    while (!d.hasAttribute('data-closing')) await new Promise(requestAnimationFrame)
    return [getComputedStyle(document.documentElement), getComputedStyle(d, '::backdrop')].map((s) => s.transitionDuration)
  })
  expect(speeds[0]).toBe(speeds[1])
  await expect.poll(colors).toEqual([white, white])
  // 넓은 화면의 시간 고르기는 뒤를 어둡게 하지 않으므로 그대로다
  await page.goto('?search=1')
  await page.getByRole('button', { name: '직접' }).click()
  await expect(page.locator('dialog.time-sheet[open]')).toBeVisible()
  await page.waitForTimeout(400)
  expect(await colors()).toEqual([white, white])
})
