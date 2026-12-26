import { expect, test, type Page } from '@playwright/test'
import { freezeAt, row, rows, skipHints } from './helpers.ts'

/* 시간으로 찾기(넓은 화면) */

const chip = (page: Page, name: string) => page.getByRole('group', { name: '언제 갈지' }).getByRole('button', { name })
const dialog = (page: Page) => page.locator('dialog.time-sheet[open]')
const hour = (page: Page, h: number) => dialog(page).getByRole('button', { name: `${h}시`, exact: true })
const summary = (page: Page) => page.locator('.time-summary')
const headings = (page: Page) => page.locator('.results h2').allInnerTexts()

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 16:10') // 화
  await page.goto('')
  await page.getByRole('button', { name: '가게 검색' }).click()
})

test('이름과 시간으로 함께 찾으면 세 묶음으로 나누고 까닭을 적는다', async ({ page }) => {
  await page.keyboard.type('부대찌개')
  await chip(page, '저녁').click()
  await expect(summary(page)).toContainText('오늘(화) 18:00 ~ 20:00')
  expect(await headings(page)).toEqual(['언제 가도 돼요 1곳', '일부 시간만 돼요 1곳', '이 시간엔 못 가요 1곳'])
  expect(await rows(page)).toEqual([
    { name: '킹콩부대찌개 성남모란점', status: '20:00까지 주문' },
    { name: '여기는 이가네 부대찌개', status: '19:30까지 주문' },
    { name: '의정부집부대찌개 태평역점', status: '쉬는 날' },
  ])
  // 역별로 묶지 않으므로 다른 역은 줄에 적는다
  await expect(row(page, '의정부집').locator('.row-sub')).toHaveText('부대찌개 · 태평역')
})

test('시간만 고르면 못 가는 곳은 접어 두고, 다시 누르면 시간이 풀린다', async ({ page }) => {
  await chip(page, '저녁').click()
  await expect(page.locator('.row-item[data-closed]')).toHaveCount(0)
  const before = (await rows(page)).length
  await page.getByRole('button', { name: /못 가는 \d+곳 보기/ }).click()
  await expect.poll(async () => (await rows(page)).length).toBe(27)
  const fold = page.getByRole('button', { name: /못 가는 \d+곳 접기/ })
  await expect(fold).toBeFocused()
  await fold.click()
  await expect.poll(async () => (await rows(page)).length).toBe(before)

  await expect(chip(page, '저녁')).toHaveAttribute('aria-pressed', 'true')
  await chip(page, '저녁').click()
  await expect(page.locator('.count')).toHaveText(/^모두 27곳/)
  await expect(summary(page)).toHaveCount(0)
})

test('지난 시간대를 누르면 내일로 찾는다', async ({ page }) => {
  await chip(page, '점심').click()
  await expect(summary(page)).toContainText('내일(수) 12:00 ~ 13:00')
})

test('직접: 오늘 지금부터 1시간이 골라져 있고, 날짜와 시작·끝을 눌러 바꾼다', async ({ page }) => {
  await chip(page, '직접').click()
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: /^오늘/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog(page).locator('.time-picked strong')).toHaveText('16:00 ~ 17:00')
  await expect(hour(page, 15)).toBeDisabled()

  await dialog(page).getByRole('button', { name: '금요일 18일' }).click()
  await expect(hour(page, 15)).toBeEnabled()
  await hour(page, 11).click()
  await expect(dialog(page).locator('.time-picked strong')).toHaveText('11:00')
  await hour(page, 14).click()
  await expect(dialog(page).locator('.time-picked strong')).toHaveText('11:00 ~ 14:00')
  const label = await dialog(page).getByRole('button', { name: /\d+곳 보기/ }).innerText()
  await dialog(page).getByRole('button', { name: /\d+곳 보기/ }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(summary(page)).toContainText('18일(금) 11:00 ~ 14:00')
  // 창의 개수와 실제 결과가 같다
  expect(label).toBe(`${(await rows(page)).length}곳 보기`)

  // 다시 열면 고른 값에서 시작하고, 지우기로 푼다
  await summary(page).click()
  await expect(dialog(page).locator('.time-picked strong')).toHaveText('11:00 ~ 14:00')
  await dialog(page).getByRole('button', { name: '지우기' }).click()
  await expect(summary(page)).toHaveCount(0)
})

test('직접: 오늘로 돌아오면 이미 지난 시간은 풀린다', async ({ page }) => {
  await chip(page, '직접').click()
  await dialog(page).getByRole('button', { name: '수요일 16일' }).click()
  await hour(page, 11).click()
  await dialog(page).getByRole('button', { name: /^오늘/ }).click()
  await expect(dialog(page).getByRole('button', { name: '시간을 골라 주세요' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(summary(page)).toHaveCount(0)
})

test('검색을 닫았다 열면 시간도 비어 있다', async ({ page }) => {
  await chip(page, '저녁').click()
  await page.getByRole('button', { name: '검색 닫기' }).click()
  await expect(page.locator('.count')).toHaveText(/^모두 16곳/)
  await page.getByRole('button', { name: '가게 검색' }).click()
  await expect(summary(page)).toHaveCount(0)
})

test('열어 둔 채 고른 시간이 지나면 알려 준다', async ({ page }) => {
  await chip(page, '직접').click()
  await dialog(page).getByRole('button', { name: /\d+곳 보기/ }).click()
  await expect(summary(page)).toContainText('16:00 ~ 17:00')
  await freezeAt(page, '2026-12-15 17:00')
  // 화면을 다시 볼 때 시각을 새로 읽는다
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.locator('.empty')).toContainText('이미 지난 시간이에요')
})
