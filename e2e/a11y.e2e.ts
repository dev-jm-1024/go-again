import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { answer, freezeAt, skipHints } from './helpers.ts'

/* 접근성 자동 검사(axe, WCAG 2.1 AA). 위반이 하나라도 있으면 실패한다. */

const scan = async (page: Page) => {
  // 서서히 나타나거나 사라지는 중이면 반투명이라 대비를 잘못 잰다. 시간으로 흐르는 애니메이션·전환이 끝난 뒤에 검사한다.
  // 계속 반복되는 장식, 스크롤에 묶인 효과(스크롤할 때 위아래 흐림)는 기다리지 않는다.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.timeline !== document.timeline || a.effect?.getTiming().iterations === Infinity),
  )
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return violations.map((v) => `${v.id} ×${v.nodes.length}: ${v.nodes[0].target.join(' ')}`)
}

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 12:00')
})

test('목록과 상세', async ({ page }) => {
  await page.goto('')
  await expect(page.locator('.detail')).toBeVisible()
  expect(await scan(page)).toEqual([])
})

test('추천 질문, 결과, 자세히 보기', async ({ page }) => {
  await page.goto('recommend?tab=solo')
  await expect(page.locator('dialog[open]')).toBeVisible()
  expect(await scan(page)).toEqual([])
  await answer(page, /식당/)
  await answer(page, /국물/)
  await answer(page, /상관없어요/)
  await expect(page.locator('.rec-name')).toBeVisible()
  // 선택 카드 시트가 사라지는 중에는 반투명이라 대비를 잘못 잰다. 다 닫힌 뒤에 검사한다.
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  expect(await scan(page)).toEqual([])
  await page.locator('.rec-detail').click()
  await expect(page.locator('dialog.sheet[open]')).toBeVisible()
  expect(await scan(page)).toEqual([])
})

test('즐겨찾기: 비었을 때, 저장한 곳이 있을 때, 편집할 때', async ({ page }) => {
  await page.goto('?favorites=1')
  await expect(page.locator('.favorites-empty')).toBeVisible()
  expect(await scan(page)).toEqual([])
  await page.getByRole('button', { name: '즐겨찾기 닫기' }).click()
  await page.locator('.detail .favorite-button').click()
  await page.getByRole('button', { name: '즐겨찾기 보기' }).click()
  await expect(page.locator('.row-favorite')).toHaveCount(1)
  expect(await scan(page)).toEqual([])
  await page.getByRole('button', { name: '편집' }).click()
  expect(await scan(page)).toEqual([])
  await page.getByRole('checkbox', { name: '전체 선택' }).click()
  expect(await scan(page)).toEqual([])
  await page.getByRole('button', { name: '1곳 해제' }).click()
  await expect(page.locator('.favorites-empty')).toBeVisible()
  expect(await scan(page)).toEqual([])
})

test('지역 시트', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: '지역' }).click()
  await expect(page.locator('dialog[open]')).toBeVisible()
  expect(await scan(page)).toEqual([])
})

test('검색: 결과가 있을 때와 없을 때', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: '가게 검색' }).click()
  await page.getByRole('searchbox').fill('부대')
  await expect(page.locator('.count')).toHaveText(/^검색 결과 3곳/)
  expect(await scan(page)).toEqual([])
  await page.getByRole('searchbox').fill('없는가게')
  await expect(page.locator('.empty')).toBeVisible()
  expect(await scan(page)).toEqual([])
})

test('시간으로 찾기: 묶음 결과와 직접 고르기 창', async ({ page }) => {
  await page.goto('?search=1')
  await page.getByRole('button', { name: '저녁' }).click()
  await page.getByRole('button', { name: /못 가는 \d+곳 보기/ }).click()
  await expect(page.locator('.row-item[data-closed]').first()).toBeVisible()
  expect(await scan(page)).toEqual([])
  await page.getByRole('button', { name: /변경/ }).click()
  await expect(page.locator('dialog[open]')).toBeVisible()
  expect(await scan(page)).toEqual([])
})
