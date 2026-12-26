import { expect, test, type Page } from '@playwright/test'
import { FAVORITES_KEY } from '../src/favorites.ts'
import { freezeAt, row, rowButton, rows, skipHints } from './helpers.ts'

/* 즐겨찾기(넓은 화면) */

const openButton = (page: Page) => page.getByRole('button', { name: '즐겨찾기 보기' })
const closeButton = (page: Page) => page.getByRole('button', { name: '즐겨찾기 닫기' })
const star = (page: Page) => page.locator('.detail .favorite-button')
const names = async (page: Page) => (await rows(page)).map((r) => r.name).sort()
const save = (page: Page, value: string) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [FAVORITES_KEY, value])
const expectList = async (page: Page) => {
  await expect(page.getByRole('group', { name: '종류' })).toBeVisible()
  await expect(page.locator('.count')).toHaveText(/^모두 16곳/)
  expect(new URL(page.url()).search).toBe('')
}

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
})

test('두 탭에서 저장한 곳이 한 목록에 모이고, 새로고침해도 남는다', async ({ page }) => {
  await row(page, '햇쌀').locator('button.row').click()
  await expect(star(page)).toHaveAttribute('aria-pressed', 'false')
  await star(page).click()
  await expect(star(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(row(page, '햇쌀').locator('.row-favorite')).toBeVisible()
  await page.getByRole('button', { name: '친구랑 가기 좋은 곳' }).click()
  await row(page, '흑돼지함').locator('button.row').click()
  await expect(page.locator('.detail .detail-name')).toHaveText(/흑돼지함/)
  await star(page).click()

  await openButton(page).click()
  await expect(page.getByRole('heading', { level: 1, name: '즐겨찾기' })).toBeFocused()
  await expect(page.locator('.count')).toHaveText('모두 2곳')
  expect(await names(page)).toEqual(['햇쌀', '흑돼지함'])
  await page.reload()
  await expect(page.locator('.count')).toHaveText('모두 2곳')
  expect(await names(page)).toEqual(['햇쌀', '흑돼지함'])
})

test('닫으면 보던 탭·종류로 돌아오고 초점이 별 버튼으로 간다', async ({ page }) => {
  await page.getByRole('button', { name: '카페', exact: true }).click()
  await openButton(page).click()
  await expect(page.locator('.favorites-empty')).toContainText('아직 즐겨찾기한 곳이 없어요')
  await expect(page.locator('.detail')).toHaveCount(0)
  await closeButton(page).click()
  await expect(openButton(page)).toBeFocused()
  await expect(page.getByRole('button', { name: '카페', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(new URL(page.url()).search).toBe('')
  // 뒤로 갔으므로 앞으로 가기로 다시 열리고, 브라우저의 뒤로 가기로도 닫힌다
  await page.goForward()
  await expect(closeButton(page)).toBeVisible()
  await page.goBack()
  await expect(openButton(page)).toBeFocused()
})

test('즐겨찾기 화면에서 별을 꺼도 나갈 때까지 남아 있어 되돌릴 수 있다', async ({ page }) => {
  await save(page, '["hetssal","sojil"]')
  await page.goto('?favorites=1')
  await expect(page.locator('.count')).toHaveText('모두 2곳')
  await rowButton(page, 0).click()
  const name = await page.locator('.detail .detail-name').innerText()
  await star(page).click()
  await expect(star(page)).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.detail .detail-name')).toHaveText(name)
  await expect(page.locator('.list li')).toHaveCount(2)
  await expect(page.locator('.row-favorite')).toHaveCount(1)
  await star(page).click()
  await expect(page.locator('.row-favorite')).toHaveCount(2)
  await star(page).click()

  // 주소로 바로 들어왔으므로 닫으면 목록으로 바뀐다
  await closeButton(page).click()
  await expectList(page)
  await openButton(page).click()
  await expect(page.locator('.list li')).toHaveCount(1)
})

test('없어진 가게의 id나 깨진 값이 저장돼 있어도 열린다', async ({ page }) => {
  await save(page, '["없어진-가게","sojil"]')
  await page.goto('?favorites=1')
  await expect.poll(() => names(page)).toEqual(['소질'])
  await save(page, '{깨짐')
  await page.reload()
  await expect(page.locator('.favorites-empty')).toBeVisible()
})

test('다른 탭에서 저장한 것도 바로 보인다', async ({ page, context }) => {
  const other = await context.newPage()
  await other.goto('')
  await save(other, '["hetssal"]')
  await expect(row(page, '햇쌀').locator('.row-favorite')).toBeVisible()
})

test('아주 빠르게 열고 닫거나 닫기를 연달아 눌러도 목록으로 돌아온다', async ({ page }) => {
  await page.evaluate(() => {
    for (const label of ['즐겨찾기 보기', '즐겨찾기 닫기']) document.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!.click()
  })
  await expectList(page)
  await openButton(page).click()
  await expect(page).toHaveURL(/favorites=1/)
  await closeButton(page).evaluate((b: HTMLElement) => {
    b.click()
    b.click()
  })
  await expectList(page)
  await page.waitForTimeout(200)
  await expectList(page)
})
