import { expect, test, type Page } from '@playwright/test'
import { answer, freezeAt, row, skipHints } from './helpers.ts'

/* 넓은 화면: 가게 공유(PC는 공유 창이 없어 링크를 복사한다)와 공유 링크로 열기 */

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText())

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  // 공유 창이 없는 브라우저로 둔다(Linux Chromium에는 원래 없지만, 다른 환경에서도 같게)
  await page.addInitScript(() => {
    delete (Navigator.prototype as Partial<Navigator>).share
    delete (Navigator.prototype as Partial<Navigator>).canShare
  })
  await freezeAt(page, '2026-12-15 12:00')
})

test('상세의 공유 버튼은 가게 링크를 복사하고 알린다', async ({ page }) => {
  await page.goto('')
  await row(page, '햇쌀').locator('button.row').click()
  await page.locator('.detail').getByRole('button', { name: '햇쌀 공유' }).click()
  await expect(page.locator('.detail [role="status"]')).toHaveText('링크를 복사했어요')
  const text = await clipboard(page)
  expect(text).toContain('햇쌀 · 모란 맛집')
  expect(text).toContain('쌀국수 · 모란역 2번 출구 도보 7분')
  expect(text).toMatch(/\/go-again\/\?place=hetssal$/)
  await expect(page.locator('.detail [role="status"]')).toHaveText('', { timeout: 4000 })
})

test('공유 링크로 들어오면 그 가게가 있는 탭에서 상세가 열리고, 주소의 ?place=는 지워진다', async ({ page }) => {
  await page.goto('?place=uijeongbu-budae')
  await expect(page.locator('.segment-button[aria-pressed="true"]')).toContainText('친구랑')
  await expect(page.locator('.detail .detail-name')).toContainText('의정부집부대찌개')
  await expect(page).not.toHaveURL(/place=/)
  // 뒤로 가기·새로고침 때 다시 열지 않는다
  await page.reload()
  await expect(page.locator('.segment-button[aria-pressed="true"]')).toContainText('혼자')
})

test('모르는 가게의 링크는 평소 목록을 보여 준다', async ({ page }) => {
  await page.goto('?place=no-such-place')
  await expect(page.locator('.list li').first()).toBeVisible()
  await expect(page.locator('.segment-button[aria-pressed="true"]')).toContainText('혼자')
})

test('추천 결과의 "친구에게 보내기"는 추천된 가게 링크를 복사한다', async ({ page }) => {
  await freezeAt(page, '2026-12-14 23:30')
  await page.goto('recommend')
  await answer(page, /카페/)
  await answer(page, /잠깐 들르기/)
  await answer(page, /디저트/)
  await expect(page.locator('.rec-name')).toHaveText('히든오아시스')
  await page.getByRole('button', { name: /히든오아시스.* 친구에게 보내기$/ }).click()
  await expect(page.locator('.chat-result [role="status"]')).toHaveText('링크를 복사했어요')
  expect(await clipboard(page)).toMatch(/^[^\n]*히든오아시스[^\n]* · 모란 맛집\n.+\nhttp.+\/go-again\/\?place=hidden-oasis$/)
})
