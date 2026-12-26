import { expect, test } from '@playwright/test'
import { freezeAt, row, rowButton, rows, skipHints } from './helpers.ts'

/* 상호명 검색(휴대폰 화면) */

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
  await page.getByRole('button', { name: '가게 이름 검색' }).tap()
  await expect(page.getByRole('searchbox')).toBeFocused()
})

test('결과를 누르면 시트가 열리고, 이전·다음은 검색 결과 안에서 돈다', async ({ page }) => {
  await page.getByRole('searchbox').fill('부대찌개')
  await expect(page.locator('.count')).toHaveText(/^검색 결과 3곳/)
  const second = (await rows(page))[1].name
  await rowButton(page, 0).tap()
  await expect(page.locator('dialog.sheet[open]')).toBeVisible()
  expect((await page.locator('.sheet-count').innerText()).replace(/\s+/g, '')).toBe('1/3')
  await page.getByRole('button', { name: '다음 가게' }).tap()
  await expect(page.locator('#sheet-title')).toHaveText(second)
})

test('뒤로 가기로 검색(과 열린 시트)을 닫고 목록으로 돌아온다', async ({ page }) => {
  await page.getByRole('searchbox').fill('소질')
  await row(page, '소질').locator('button.row').tap()
  await expect(page.locator('dialog.sheet[open]')).toBeVisible()
  await page.goBack()
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await expect(page.locator('.count')).toHaveText(/^모두 16곳/)
})

test('지우기 버튼은 검색어만 지우고 검색창에 초점을 남긴다', async ({ page }) => {
  await page.getByRole('searchbox').fill('소질')
  await page.getByRole('button', { name: '검색어 지우기' }).tap()
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(page.getByRole('searchbox')).toBeFocused()
  await expect(page.locator('.count')).toHaveText(/^모두 27곳/)
})
