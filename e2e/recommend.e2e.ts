import { expect, test } from '@playwright/test'
import { answer, freezeAt, skipHints } from './helpers.ts'

/* 추천 채팅(넓은 화면) */

test.beforeEach(async ({ page }) => {
  await skipHints(page)
})

test('목록에서 추천으로 가서 끝까지 답하고, 다른 곳 보기와 뒤로 가기', async ({ page }) => {
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
  await page.getByRole('button', { name: /추천/ }).click()
  await expect(page).toHaveURL(/recommend\?tab=solo/)
  await answer(page, /식당/)
  await answer(page, /국물/)
  await answer(page, /상관없어요/)
  const name = page.locator('.rec-name')
  await expect(name).toBeVisible()
  const first = await name.innerText()
  await page.locator('.rec-again').click()
  await expect(name).not.toHaveText(first)

  await page.getByRole('button', { name: '뒤로 가기' }).click()
  await expect(page.locator('.segment-button[aria-pressed="true"]')).toContainText('혼자')
})

test('반응 문구의 개수가 추천과 맞다(월 23:30, 카페 → 잠깐 들르기 → 디저트)', async ({ page }) => {
  await freezeAt(page, '2026-12-14 23:30')
  await page.goto('recommend')
  await answer(page, /카페/)
  await answer(page, /잠깐 들르기/)
  await answer(page, /디저트/)
  await expect(page.locator('main')).toContainText('지금 연 디저트 카페는 1곳이에요.')
  await expect(page.locator('.rec-name')).toHaveText('히든오아시스')
})

test('주소의 tab 값이 틀리면 "누구랑"을 묻는다', async ({ page }) => {
  await page.goto('recommend?tab=foo&kind=식당')
  await expect(page.locator('dialog[open]')).toContainText(/혼자/)
  await expect(page.locator('main')).toContainText('누구랑')
})

test('추천 페이지에서 새로고침해도 깨지지 않는다', async ({ page }) => {
  await page.goto('recommend?tab=solo')
  await page.reload()
  await expect(page.getByRole('button', { name: '뒤로 가기' })).toBeVisible()
})

test.describe('움직임 줄이기', () => {
  test.use({ reducedMotion: 'reduce' })

  test('다음 질문과 결과로 초점이 옮겨 간다', async ({ page }) => {
    await page.goto('recommend?tab=solo')
    await answer(page, /식당/)
    await expect(page.locator('#choice-title')).toBeFocused()
    await answer(page, /국물/)
    await answer(page, /상관없어요/)
    await expect(page.locator('.rec-again')).toBeFocused()
  })
})
