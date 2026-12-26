import { expect, test, type Page } from '@playwright/test'
import { freezeAt, rowButton, rows, skipHints } from './helpers.ts'

/* 상호명 검색(넓은 화면) */

const openButton = (page: Page) => page.getByRole('button', { name: '가게 이름 검색' })
const input = (page: Page) => page.getByRole('searchbox', { name: '가게 이름 검색' })
const names = async (page: Page) => (await rows(page)).map((r) => r.name).sort()
const BUDAE = ['여기는 이가네 부대찌개', '의정부집부대찌개 태평역점', '킹콩부대찌개 성남모란점']

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
})

test('탭·종류와 상관없이 찾고, 닫으면 보던 탭·종류로 돌아온다', async ({ page }) => {
  await page.getByRole('button', { name: '카페', exact: true }).click()
  await expect(page.locator('.count')).toHaveText(/^모두 8곳/)
  const before = await names(page)

  await openButton(page).click()
  await expect(input(page)).toBeFocused()
  await expect(page.locator('.count')).toHaveText(/^모두 27곳/)
  // "혼자 가기"·"카페"를 보고 있었지만 "친구랑 가기"의 식당이 나온다
  await page.keyboard.type('부대찌개')
  await expect.poll(() => names(page)).toEqual(BUDAE)
  await expect(page.locator('.detail .detail-name')).toHaveText((await rows(page))[0].name)
  await rowButton(page, 1).click()
  await expect(page.locator('.detail .detail-name')).toHaveText((await rows(page))[1].name)

  await page.getByRole('button', { name: '검색 닫기' }).click()
  await expect(openButton(page)).toBeFocused()
  await expect(page.getByRole('button', { name: '카페', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await names(page)).toEqual(before)
  expect(new URL(page.url()).search).toBe('')
})

test('한글을 조합하는 동안에도 결과가 이어진다', async ({ page }) => {
  await openButton(page).click()
  await expect(input(page)).toBeFocused()
  await expect(page).toHaveURL(/search=1/)
  const cdp = await page.context().newCDPSession(page)
  const compose = (text: string) => cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
  for (const step of ['ㅂ', '부', '붇']) {
    await compose(step)
    await expect(input(page)).toHaveValue(step)
    expect(await names(page)).toEqual(expect.arrayContaining(BUDAE))
  }
  await compose('부')
  await cdp.send('Input.insertText', { text: '부' })
  await compose('대')
  await cdp.send('Input.insertText', { text: '대' })
  await expect(input(page)).toHaveValue('부대')
  await expect.poll(() => names(page)).toEqual(BUDAE)
})

test('없는 이름이면 알려 주고, Esc로 지운 뒤 한 번 더 누르면 닫힌다', async ({ page }) => {
  await openButton(page).click()
  await page.keyboard.type('돈까스')
  await expect(page.locator('.empty')).toContainText('“돈까스”에 맞는 가게 이름이 없어요')
  await expect(page.locator('.detail')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(input(page)).toHaveValue('')
  await expect(input(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(input(page)).toHaveCount(0)
  await expect(openButton(page)).toBeFocused()
})

test('검색 주소로 바로 들어와도 열리고, 닫으면 목록이 된다', async ({ page }) => {
  await page.goto('?search=1')
  await input(page).fill('ㅅㅈ')
  await expect.poll(() => names(page)).toEqual(['소질'])
  await page.getByRole('button', { name: '검색 닫기' }).click()
  await expect(page.getByRole('group', { name: '종류' })).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
})
