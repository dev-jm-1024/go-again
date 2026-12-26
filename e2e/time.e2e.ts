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
  await expect(page.locator('.count')).toHaveText(`갈 수 있는 곳 ${label.replace(' 보기', '')}`)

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

test('직접: 마우스로 끌어서 고르고, 시간표 밖에서 놓아도 된다', async ({ page }) => {
  await chip(page, '직접').click()
  const at = async (h: number) => {
    const b = (await hour(page, h).boundingBox())!
    return [b.x + b.width / 2, b.y + b.height / 2] as const
  }
  await expect.poll(() => dialog(page).evaluate((d) => getComputedStyle(d).opacity)).toBe('1')
  await page.mouse.move(...(await at(18)))
  await page.mouse.down()
  await page.mouse.move(...(await at(21)), { steps: 5 })
  await expect(dialog(page).locator('.time-picked strong')).toHaveText('18:00 ~ 21:00')
  // 오른쪽 아래 바깥은 가장 가까운 24시로 본다
  await page.mouse.move(1100, (await at(24))[1], { steps: 5 })
  await page.mouse.up()
  await expect(dialog(page).locator('.time-picked strong')).toHaveText('18:00 ~ 24:00')
  await expect(dialog(page)).toBeVisible()
  // 제자리로 돌아와 놓으면 그 시간 하나만 고른다
  await page.mouse.move(...(await at(19)))
  await page.mouse.down()
  await page.mouse.move(...(await at(20)), { steps: 5 })
  await page.mouse.move(...(await at(19)), { steps: 5 })
  await page.mouse.up()
  await expect(dialog(page).locator('.time-picked strong')).toHaveText('19:00')
})

test('열어 둔 채 고른 가게가 못 가는 곳으로 넘어가도 카드는 그대로다', async ({ page }) => {
  await freezeAt(page, '2026-12-15 19:29')
  await page.goto('?search=1')
  await chip(page, '지금').click()
  await row(page, '이가네').locator('button.row').click()
  await expect(page.locator('.detail-name')).toContainText('이가네')
  await freezeAt(page, '2026-12-15 19:30')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(row(page, '이가네')).toHaveCount(0)
  await expect(page.locator('.detail-name')).toContainText('이가네')
})

test('"변경"으로 열어 지우면 초점이 "직접"으로 간다', async ({ page }) => {
  await chip(page, '저녁').click()
  await summary(page).press('Enter')
  await dialog(page).getByRole('button', { name: '지우기' }).press('Enter')
  await expect(summary(page)).toHaveCount(0)
  await expect(chip(page, '직접')).toBeFocused()
})

test('창은 시간 버튼 아래에 붙어 있고(크기를 바꿔도), 닫힐 때 아래로 떨어지지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 950, height: 900 })
  await chip(page, '직접').click()
  const gap = () =>
    page.evaluate(() => {
      const [a, b] = ['.time-filter', 'dialog.time-sheet'].map((q) => document.querySelector(q)!.getBoundingClientRect())
      return [Math.round(b.left - a.left), Math.round(b.top - a.bottom)]
    })
  await expect.poll(gap).toEqual([0, 8])
  await page.setViewportSize({ width: 1400, height: 900 })
  await expect.poll(gap).toEqual([0, 8])
  const lowest = await page.evaluate(async () => {
    const d = document.querySelector<HTMLDialogElement>('dialog.time-sheet')!
    const from = d.getBoundingClientRect().top
    d.querySelector<HTMLElement>('.sheet-close')!.click()
    let max = 0
    for (const t = performance.now(); performance.now() - t < 600 && d.open; ) {
      max = Math.max(max, d.getBoundingClientRect().top - from)
      await new Promise(requestAnimationFrame)
    }
    return max
  })
  expect(lowest).toBeLessThan(10)
})

test('영업시간을 모르는 곳은 못 가는 곳에 넣지 않고 따로 알린다', async ({ page }) => {
  await chip(page, '저녁').click()
  expect(await headings(page)).toContain('영업시간을 확인해 주세요 1곳')
  await expect(row(page, '세설').locator('.row-status')).toHaveText('영업시간 모름')
})

test('창을 열어 둔 채 자정이 지나면 새 날짜로 다시 시작한다', async ({ page }) => {
  await freezeAt(page, '2026-12-15 23:50')
  await page.goto('?search=1')
  await chip(page, '직접').click()
  await expect(dialog(page).locator('.time-picked strong')).toHaveText('23:00 ~ 24:00')
  await freezeAt(page, '2026-12-16 00:00')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(dialog(page).locator('.time-picked strong')).toHaveText('10:00 ~ 11:00')
  await expect(dialog(page).getByRole('button', { name: '오늘, 수요일 16일' })).toHaveAttribute('aria-pressed', 'true')
})

test('시간으로 찾았으면 상세도 그 시간의 결과를 먼저 보여 준다', async ({ page }) => {
  await freezeAt(page, '2026-12-15 21:30')
  await page.goto('?search=1')
  await chip(page, '저녁').click()
  await page.getByRole('searchbox').fill('킹콩')
  const lines = page.locator('.detail .status')
  await expect(lines).toHaveText(['내일(수) 18:00 ~ 20:00 · 20:00까지 주문', /^지금은 영업 끝 · 내일 09:30에 열어요$/])
  // 시간을 풀거나 "지금"이면 전처럼 지금 상태만
  await chip(page, '저녁').click()
  await expect(lines).toHaveText([/^영업 끝/])
  await chip(page, '지금').click()
  await expect(lines).toHaveText([/^영업 끝/])
})

test('직접: 마우스를 시간표 밖에서 놓으면, 다시 지나가기만 해서는 고른 시간이 바뀌지 않는다', async ({ page }) => {
  await chip(page, '직접').click()
  const picked = dialog(page).locator('.time-picked strong')
  await expect.poll(() => dialog(page).evaluate((d) => getComputedStyle(d).opacity)).toBe('1')
  const at = async (h: number) => {
    const b = (await hour(page, h).boundingBox())!
    return [b.x + b.width / 2, b.y + b.height / 2] as const
  }
  const day = (await dialog(page).getByRole('button', { name: '목요일 17일' }).boundingBox())!
  // 내일로 바꿔 첫 줄(12시)에서 누르고 바로 위 날짜 칸에서 놓는다
  await dialog(page).getByRole('button', { name: '수요일 16일' }).click()
  await page.mouse.move(...(await at(12)))
  await page.mouse.down()
  await page.mouse.move(day.x + day.width / 2, day.y + day.height / 2)
  await page.mouse.up()
  const before = await picked.innerText()
  await page.mouse.move(...(await at(18)), { steps: 5 })
  await page.mouse.move(...(await at(23)), { steps: 5 })
  await expect(picked).toHaveText(before)
})
