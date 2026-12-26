import { expect, test } from '@playwright/test'
import { freezeAt, row, rowButton, rows, skipHints } from './helpers.ts'

/* 넓은 화면: 목록과 오른쪽 상세 카드 */

test.beforeEach(async ({ page }) => {
  await skipHints(page)
})

test('목록 개수 표시가 줄 수와 맞고, 주문할 수 있는 곳이 위에 가나다순으로 온다', async ({ page }) => {
  await freezeAt(page, '2026-12-15 12:00') // 화
  await page.goto('')
  const list = await rows(page)
  await expect(page.locator('.count')).toHaveText(new RegExp(`^모두 ${list.length}곳`))

  const firstGroup = await page.locator('.results > .list').first().locator('li').count()
  const moran = list.slice(0, firstGroup)
  const canOrder = (s: string) => s === '영업 중' || s === '곧 닫아요'
  const firstClosed = moran.findIndex((r) => !canOrder(r.status))
  expect(firstClosed).toBeGreaterThan(0)
  expect(moran.slice(firstClosed).every((r) => !canOrder(r.status))).toBe(true)
  const openNames = moran.slice(0, firstClosed).map((r) => r.name)
  expect(openNames).toEqual([...openNames].sort(new Intl.Collator('ko').compare))
})

test('줄을 고르면 오른쪽 상세가 그 가게로 바뀌고, 링크가 안전하게 열린다', async ({ page }) => {
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
  const third = (await rows(page))[2].name
  await rowButton(page, 2).click()
  await expect(page.locator('.detail .detail-name')).toContainText(third.split(' ')[0])
  const map = page.locator('.detail a.map-button')
  await expect(map).toHaveAttribute('target', '_blank')
  await expect(map).toHaveAttribute('rel', /noopener/)
  // 가격은 적지 않고 같은 네이버 지도 페이지로 안내한다
  const price = page.locator('.detail .facts a', { hasText: '네이버 지도에서 확인' })
  await expect(price).toHaveAttribute('href', (await map.getAttribute('href'))!)
  await expect(price).toHaveAttribute('rel', /noopener/)
})

test('탭과 종류를 바꾸면 목록이 바뀐다', async ({ page }) => {
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
  await page.getByRole('button', { name: /친구랑 가기/ }).click()
  const friends = (await rows(page)).length
  await page.getByRole('button', { name: '카페', exact: true }).click()
  await expect.poll(async () => (await rows(page)).length).toBeLessThan(friends)
  expect((await rows(page)).length).toBeGreaterThan(0)
})

test('키보드만으로 줄을 골라 상세를 볼 수 있다', async ({ page }) => {
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
  for (let i = 0; i < 30 && !(await page.evaluate(() => document.activeElement?.classList.contains('row'))); i++) {
    await page.keyboard.press('Tab')
  }
  await page.keyboard.press('Tab')
  const name = await page.evaluate(() => document.activeElement?.querySelector('.row-name')?.textContent ?? '')
  await page.keyboard.press('Enter')
  await expect(page.locator('.detail .detail-name')).toContainText(name.split(' ')[0])
})

test.describe('공휴일·쉬는 날', () => {
  test('1월 1일: 칸도카레는 쉰다', async ({ page }) => {
    await freezeAt(page, '2027-01-01 12:00')
    await page.goto('')
    await expect(row(page, '칸도카레').locator('.row-status')).toHaveText('오늘 휴무')
  })

  test('크리스마스 15:30: 의정부집부대찌개는 브레이크타임 없이 영업 중', async ({ page }) => {
    await freezeAt(page, '2026-12-25 15:30')
    await page.goto('')
    await page.getByRole('button', { name: /친구랑 가기/ }).click()
    await expect(row(page, '의정부집부대찌개').locator('.row-status')).toHaveText('영업 중')
    await row(page, '의정부집부대찌개').locator('button.row').click()
    await expect(page.locator('.detail .facts-note')).toContainText('오늘은 공휴일(기독탄신일)')
  })
})

test('분이 바뀌는 순간 상태가 함께 바뀐다(라스트오더 20:30)', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-16T20:29:30+09:00') }) // 수
  await page.goto('')
  const status = row(page, '햇쌀').locator('.row-status')
  await expect(status).toHaveText('곧 닫아요')
  await page.clock.runFor(29_000)
  await expect(status).toHaveText('곧 닫아요')
  await page.clock.runFor(1_500)
  await expect(status).toHaveText('주문 마감')
})

test('모르는 주소는 목록을 보여 준다', async ({ page }) => {
  await page.goto('no-such-page')
  await expect(page.locator('.list li').first()).toBeVisible()
})

test.describe('화면 낭독기용 구조', () => {
  test.beforeEach(async ({ page }) => {
    await freezeAt(page, '2026-12-15 12:00')
    await page.goto('')
  })

  test('오른쪽 카드에 보이는 줄은 현재 항목(aria-current)이고, 토글로 알리지 않는다', async ({ page }) => {
    await rowButton(page, 2).click()
    await expect(rowButton(page, 2)).toHaveAttribute('aria-current', 'true')
    await expect(page.locator('button.row[aria-current]')).toHaveCount(1)
    await expect(page.locator('button.row[aria-pressed]')).toHaveCount(0)
  })

  test('역 묶음마다 제목이 있다(기준 역 포함)', async ({ page }) => {
    await page.getByRole('button', { name: /친구랑 가기/ }).click()
    const headings = await page.getByRole('heading', { level: 2 }).allInnerTexts()
    expect(headings.some((h) => h.startsWith('모란역 근처'))).toBe(true)
    expect(headings.some((h) => h.startsWith('태평역 근처'))).toBe(true)
  })

  test('"종류" 그룹에는 거르기 버튼만 있고 "추천"은 밖에 있다', async ({ page }) => {
    const group = page.getByRole('group', { name: '종류' })
    await expect(group.getByRole('button')).toHaveText(['전체', '식당', '카페'])
    await expect(page.getByRole('button', { name: '추천' })).toBeVisible()
    await expect(group.getByRole('button', { name: '추천' })).toHaveCount(0)
  })

  test('새 창으로 열리는 바닥글 링크는 그렇다고 알린다', async ({ page }) => {
    for (const link of await page.locator('footer a[target="_blank"]').all()) {
      await expect(link).toHaveAccessibleName(/새 창/)
    }
  })
})
