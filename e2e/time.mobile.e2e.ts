import { expect, test } from '@playwright/test'
import { freezeAt, rowButton, rows, skipHints } from './helpers.ts'

/* 시간으로 찾기(휴대폰 화면) */

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 16:10')
  await page.goto('?search=1')
})

for (const [width, height] of [[320, 568], [390, 664]]) {
  test(`${width}×${height}: 버튼과 시간표가 잘리지 않고, 창은 스크롤 없이 다 보인다`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const chips = await page.locator('.time-chip').evaluateAll((els) => els.map((e) => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().right <= innerWidth))
    expect(chips).toEqual([true, true, true, true, true])
    await page.getByRole('button', { name: '직접' }).tap()
    const body = page.locator('dialog.time-sheet[open] .sheet-body')
    await expect(body).toBeVisible()
    expect(await body.evaluate((e) => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth])).toEqual([0, 0])
  })
}

test('시간으로 찾은 결과에서 시트를 열면 보이는 결과 안에서만 넘긴다', async ({ page }) => {
  await page.getByRole('button', { name: '저녁' }).tap()
  const list = await rows(page)
  await rowButton(page, 0).tap()
  await expect(page.locator('dialog.sheet[open] #sheet-title')).toBeVisible()
  expect((await page.locator('.sheet-count').innerText()).replace(/\s+/g, '')).toBe(`1/${list.length}`)
  await page.getByRole('button', { name: '이전 가게' }).tap()
  await expect(page.locator('#sheet-title')).toHaveText(list.at(-1)!.name)
})
