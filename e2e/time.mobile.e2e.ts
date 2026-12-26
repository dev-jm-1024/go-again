import { expect, test, type Page } from '@playwright/test'
import { freezeAt, rowButton, rows, skipHints } from './helpers.ts'

/* 시간으로 찾기(휴대폰 화면) */

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 16:10')
  await page.goto('?search=1')
})

const sheet = (page: Page) => page.locator('dialog.time-sheet[open]')
const picked = (page: Page) => sheet(page).locator('.time-picked strong')
const hours = (page: Page) => sheet(page).locator('.time-hours')
const openSheet = async (page: Page) => {
  await page.getByRole('button', { name: '직접' }).tap()
  await expect(sheet(page)).toBeVisible()
  // 올라오는 전환이 끝나야 위치를 잴 수 있다
  await expect.poll(() => sheet(page).evaluate((d) => Math.round(d.getBoundingClientRect().bottom - innerHeight))).toBe(0)
}
const center = async (page: Page, h: number) => {
  const b = (await sheet(page).getByRole('button', { name: `${h}시`, exact: true }).boundingBox())!
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
/** 손가락 하나로 점들을 차례로 지나며 끈다(CDP) */
async function dragThrough(page: Page, points: { x: number; y: number }[]) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...points[0], id: 1 }] })
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    for (let s = 1; s <= 10; s++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: a.x + ((b.x - a.x) * s) / 10, y: a.y + ((b.y - a.y) * s) / 10, id: 1 }],
      })
      await page.waitForTimeout(16)
    }
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}

for (const [width, height, scrolls] of [[320, 454, true], [320, 568, false], [375, 553, false], [390, 664, false]] as const) {
  test(`${width}×${height}: 날짜와 아래 버튼은 늘 보인다(시간표 스크롤 ${scrolls ? '있음' : '없음'})`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const chips = await page.locator('.time-chip').evaluateAll((els) => els.map((e) => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().right <= innerWidth))
    expect(chips).toEqual([true, true, true, true, true])
    await openSheet(page)
    const size = await sheet(page).evaluate((d) => {
      const over = (el: Element) => el.scrollHeight - el.clientHeight > 1
      return {
        body: over(d.querySelector('.sheet-body')!),
        hours: over(d.querySelector('.time-hours')!),
        wide: d.querySelector('.sheet-body')!.scrollWidth - d.clientWidth,
      }
    })
    expect(size).toMatchObject({ body: false, hours: scrolls, wide: 0 })
    for (const name of [/^오늘/, '지우기', /\d+곳 보기/]) await expect(sheet(page).getByRole('button', { name })).toBeInViewport({ ratio: 1 })
    // 안내 문구는 한 줄, 고른 시간은 흐려진 가장자리에 걸리지 않는다
    expect((await sheet(page).locator('.time-tip').boundingBox())!.height).toBeLessThan(26)
    const list = (await hours(page).boundingBox())!
    for (const h of [16, 17]) expect((await center(page, h)).y + 18).toBeLessThanOrEqual(list.y + list.height - (scrolls ? 20 : 0))
  })
}

test('이웃한 두 시간의 강조 상자는 떨어져 있고, 누르는 영역은 44px 이상이다', async ({ page }) => {
  await openSheet(page)
  await expect(picked(page)).toHaveText('16:00 ~ 17:00')
  const [a, b] = await sheet(page).locator('.time-hour:is([data-part=start], [data-part=end])').evaluateAll((els) =>
    els.map((e) => {
      const box = e.firstElementChild!.getBoundingClientRect()
      return { left: box.left, right: box.right, height: box.height, target: e.getBoundingClientRect().height }
    }),
  )
  expect(b.left - a.right).toBeGreaterThanOrEqual(10)
  expect(a.height).toBeLessThan(40)
  expect(a.target).toBeGreaterThanOrEqual(44)
})

test('"닫기" 글자의 끝이 아래 요소들의 오른쪽 끝과 맞고, 배경이 없다', async ({ page }) => {
  const check = (dialog: string, below: string) =>
    page.locator(dialog).evaluate((d, below) => {
      const close = d.querySelector('.sheet-close')!
      const text = document.createRange()
      text.selectNodeContents(close)
      return {
        aligned: Math.abs(text.getBoundingClientRect().right - d.querySelector(below)!.getBoundingClientRect().right) < 1,
        background: getComputedStyle(close).backgroundColor,
      }
    }, below)
  const good = { aligned: true, background: 'rgba(0, 0, 0, 0)' }
  await openSheet(page)
  await sheet(page).locator('.sheet-close').hover()
  expect(await check('dialog.time-sheet[open]', '.time-days')).toEqual(good)
  await sheet(page).locator('.sheet-close').tap()
  await expect(sheet(page)).toHaveCount(0)
  // 가게 상세 시트도 같다
  await rowButton(page, 0).tap()
  await expect(page.locator('#sheet-title')).toBeVisible()
  expect(await check('dialog.sheet[open]', '.facts')).toEqual(good)
})

test('끌어서 고른다: 옆으로, 거꾸로, 다음 줄까지', async ({ page }) => {
  await openSheet(page)
  await dragThrough(page, [await center(page, 16), await center(page, 19)])
  await expect(picked(page)).toHaveText('16:00 ~ 19:00')
  await dragThrough(page, [await center(page, 22), await center(page, 20)])
  await expect(picked(page)).toHaveText('20:00 ~ 22:00')
  await dragThrough(page, [await center(page, 17), await center(page, 22)])
  await expect(picked(page)).toHaveText('17:00 ~ 22:00')
  // 지난 시간(15시까지)으로는 이어지지 않는다
  await dragThrough(page, [await center(page, 18), await center(page, 15)])
  await expect(picked(page)).toHaveText('16:00 ~ 18:00')
  // 끈 뒤에도 누르기는 그대로 된다
  await sheet(page).getByRole('button', { name: '21시' }).tap()
  await expect(picked(page)).toHaveText('21:00')
})

test('작은 화면: 위아래로 밀면 스크롤만 되고, 옆으로 끌기 시작하면 시간을 잇는다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 454 })
  await openSheet(page)
  await expect(hours(page)).toHaveAttribute('data-scrollable', 'true')
  const top = () => hours(page).evaluate((e) => Math.round(e.scrollTop))
  await hours(page).evaluate((e) => (e.scrollTop = 0))
  const box = (await hours(page).boundingBox())!
  const x = box.x + box.width / 2
  await dragThrough(page, [{ x, y: box.y + box.height - 10 }, { x, y: box.y - 40 }])
  await expect.poll(top).toBeGreaterThan(10)
  await expect(picked(page)).toHaveText('16:00 ~ 17:00')

  const [from, side] = [await center(page, 21), await center(page, 23)]
  const before = await top()
  await dragThrough(page, [from, side])
  await expect(picked(page)).toHaveText('21:00 ~ 23:00')
  expect(await top()).toBe(before)
})

test('시간으로 찾은 결과에서 시트를 열면 보이는 결과 안에서만 넘긴다', async ({ page }) => {
  await page.getByRole('button', { name: '저녁' }).tap()
  const list = await rows(page)
  await rowButton(page, 0).tap()
  await expect(page.locator('dialog.sheet[open] #sheet-title')).toBeVisible()
  expect((await page.locator('.sheet-count').innerText()).replace(/\s+/g, '')).toBe(`1/${list.length}`)
  await page.getByRole('button', { name: '이전 가게' }).tap()
  await expect(page.locator('#sheet-title')).toHaveText(list.at(-1)!.name)
})

for (const [width, height] of [[375, 380], [844, 340], [932, 380]]) {
  test(`${width}×${height}(아주 낮은 화면): 아래 버튼이 늘 보이고, 시간표까지 스크롤해 고를 수 있다`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.getByRole('button', { name: '직접' }).tap()
    await expect(sheet(page)).toBeVisible()
    await expect.poll(() => sheet(page).evaluate((d) => d.getAnimations().length)).toBe(0)
    const buttons = ['지우기', /\d+곳 보기/].map((name) => sheet(page).getByRole('button', { name }))
    for (const b of buttons) await expect(b).toBeInViewport({ ratio: 1 })
    const body = sheet(page).locator('.sheet-body')
    await expect(hours(page)).toHaveAttribute('data-scrollable', 'true')
    // 시간표 위에서 밀어도 시트가 스크롤된다
    await body.evaluate((e) => (e.scrollTop = 0))
    const start = await center(page, 17)
    const y = Math.min(start.y, height - 100)
    await dragThrough(page, [{ x: start.x, y }, { x: start.x, y: y - 120 }])
    await expect.poll(() => body.evaluate((e) => e.scrollTop)).toBeGreaterThan(30)
    await expect(picked(page)).toHaveText('16:00 ~ 17:00')
    await body.evaluate((e) => (e.scrollTop = e.scrollHeight))
    for (const b of buttons) await expect(b).toBeInViewport({ ratio: 1 })
    // 끝까지 내리면 시간표의 마지막 줄이 버튼에 가려지지 않는다
    await dragThrough(page, [await center(page, 21), await center(page, 24)])
    await expect(picked(page)).toHaveText('21:00 ~ 24:00')
  })
}

test('시간으로 찾은 상세를 연 채 뒤로 가도, 시트가 내려가는 동안 내용이 바뀌지 않는다', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: '가게 검색' }).tap()
  await page.getByRole('button', { name: '저녁' }).tap()
  await rowButton(page, 0).tap()
  const lines = page.locator('dialog.sheet .status')
  await expect(lines).toHaveCount(2)
  // 닫히는 동안의 줄 수를 프레임마다 모은다
  const seen = page.evaluate(async () => {
    const d = document.querySelector<HTMLDialogElement>('dialog.sheet[open]')!
    const counts = new Set<number>()
    for (const t = performance.now(); d.open && performance.now() - t < 3000; ) {
      counts.add(d.querySelectorAll('.status').length)
      await new Promise(requestAnimationFrame)
    }
    return { counts: [...counts], open: d.open }
  })
  await page.goBack()
  expect(await seen).toEqual({ counts: [2], open: false })
})
