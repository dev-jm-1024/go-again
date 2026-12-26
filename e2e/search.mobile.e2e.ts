import { expect, test } from '@playwright/test'
import { freezeAt, row, rowButton, rows, skipHints } from './helpers.ts'

/* 상호명 검색(휴대폰 화면) */

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
  await page.getByRole('button', { name: '가게 검색' }).tap()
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

test('시트를 연 채 뒤로 가면, 연 줄이 목록에 없을 때 초점이 검색 버튼으로 간다', async ({ page }) => {
  // 킹콩부대찌개는 "친구랑 가기"에만 있어 돌아온 목록("혼자 가기")에 줄이 없다
  await page.getByRole('searchbox').fill('킹콩')
  await rowButton(page, 0).tap()
  await expect(page.locator('dialog.sheet[open]')).toBeVisible()
  await page.goBack()
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '가게 검색' })).toBeFocused()
})

test('목록에서 시트를 연 채 앞으로 가기로 검색에 가면 시트가 닫히고 순서가 섞이지 않는다', async ({ page }) => {
  const order = (await rows(page)).map((r) => r.name)
  await page.goBack()
  await expect(page.locator('.count')).toHaveText(/^모두 16곳/)
  await rowButton(page, 2).tap()
  await expect(page.locator('dialog.sheet[open]')).toBeVisible()
  await page.goForward()
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  await expect(page.locator('.count')).toHaveText(/^모두 27곳/)
  expect((await rows(page)).map((r) => r.name)).toEqual(order)
})

test('공유 주소와 검색 주소가 함께 있어도 시트의 순서가 목록과 같다', async ({ page }) => {
  await page.goto('?place=hetssal&search=1')
  await expect(page.locator('dialog.sheet[open]')).toBeVisible()
  const names = (await rows(page)).map((r) => r.name)
  const at = names.indexOf('햇쌀') + 1
  expect((await page.locator('.sheet-count').innerText()).replace(/\s+/g, '')).toBe(`${at}/27`)
  await page.locator('dialog.sheet[open]').press('Escape')
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  expect((await rows(page)).map((r) => r.name)).toEqual(names)
})

test('닫힌 시트 안에 초점이 잠깐 남아 있어도 검색 버튼으로 옮긴다', async ({ page }) => {
  // 브라우저는 숨겨진 시트의 초점을 다음 화면을 그릴 때 치운다. 부하가 있으면 close 이벤트가 먼저 오므로, 그 순서를 만들어 확인한다.
  await page.evaluate(() => {
    const close = HTMLDialogElement.prototype.close
    HTMLDialogElement.prototype.close = function () {
      close.call(this)
      this.dispatchEvent(new Event('close'))
    }
  })
  await page.getByRole('searchbox').fill('킹콩')
  await rowButton(page, 0).tap()
  await expect(page.locator('dialog.sheet[open]')).toBeVisible()
  await page.goBack()
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '가게 검색' })).toBeFocused()
})
