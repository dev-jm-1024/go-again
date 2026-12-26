import { expect, test } from '@playwright/test'
import { FAVORITES_KEY } from '../src/favorites.ts'
import { freezeAt, row, rowButton, skipHints } from './helpers.ts'

/* 즐겨찾기(휴대폰 화면): 상세 시트에서 저장하고 모아 본다 */

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
})

test('시트에서 저장하고, 즐겨찾기 안에서만 넘겨 본다', async ({ page }) => {
  const sheet = page.locator('dialog.sheet[open]')
  const star = sheet.locator('.favorite-button')
  await rowButton(page, 0).tap()
  await star.tap()
  await expect(star).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '다음 가게' }).tap()
  await expect(star).toHaveAttribute('aria-pressed', 'false')
  await star.tap()
  await page.getByRole('button', { name: '닫기', exact: true }).tap()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator('.row-favorite')).toHaveCount(2)

  await page.getByRole('button', { name: '즐겨찾기 보기' }).tap()
  await expect(page.locator('.list li')).toHaveCount(2)
  await rowButton(page, 0).tap()
  await expect(page.locator('.sheet-count')).toHaveText('1 / 2')
  // 시트를 연 채 별을 꺼도 넘겨 보던 순서가 그대로고, 다시 눌러 되돌릴 수 있다
  await star.tap()
  await expect(page.locator('.sheet-count')).toHaveText('1 / 2')
  await expect(page.locator('.list li')).toHaveCount(2)
  await star.tap()
  await page.getByRole('button', { name: '닫기', exact: true }).tap()
  await expect(sheet).toHaveCount(0)
  await expect(rowButton(page, 0)).toBeFocused()
  await expect(page.locator('.row-favorite')).toHaveCount(2)

  // 별을 끄고 시트를 닫으면 그 줄이 빠지고, 초점은 제목으로 간다
  const name = await rowButton(page, 0).locator('.row-name').innerText()
  await rowButton(page, 0).tap()
  await star.tap()
  await page.getByRole('button', { name: '닫기', exact: true }).tap()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator('.list li')).toHaveCount(1)
  await expect(row(page, name)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: '즐겨찾기' })).toBeFocused()

  // 시트를 연 채 뒤로 가면 시트와 함께 닫히고 목록으로 돌아온다. 시트를 연 줄이 목록에도 있으므로 초점은 그 줄로 간다.
  const last = await rowButton(page, 0).locator('.row-name').innerText()
  await rowButton(page, 0).tap()
  await expect(sheet).toBeVisible()
  await page.goBack()
  await expect(sheet).toHaveCount(0)
  await expect(row(page, last).locator('button.row')).toBeFocused()
  await expect(page.getByRole('button', { name: '즐겨찾기 보기' })).toBeVisible()
  await expect(page.locator('.row-favorite')).toHaveCount(1)
})

test('편집 중에는 줄을 눌러도 시트가 열리지 않고 골라진다', async ({ page }) => {
  await page.evaluate((k) => localStorage.setItem(k, '["hetssal","sojil"]'), FAVORITES_KEY)
  await page.goto('?favorites=1')
  await page.getByRole('button', { name: '편집' }).tap()
  await rowButton(page, 0).tap()
  await expect(rowButton(page, 0)).toBeChecked()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  // 밀어서 길찾기도 쉰다
  await expect(page.locator('.row-action')).toHaveCount(0)
  // 맨 끝까지 내리면 푸터가 해제 버튼에 가려지지 않는다
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const footer = (await page.locator('.footer p').last().boundingBox())!
  const bar = (await page.locator('.pick-bar button').boundingBox())!
  expect(footer.y + footer.height).toBeLessThanOrEqual(bar.y)
  await page.getByRole('button', { name: '1곳 해제' }).tap()
  await expect(page.locator('.list li')).toHaveCount(1)
  await expect(page.locator('.row-action')).toHaveCount(1)
})
