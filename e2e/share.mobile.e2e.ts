import { expect, test, type Page } from '@playwright/test'
import { freezeAt, row, skipHints } from './helpers.ts'

/* 휴대폰 화면: 공유 창(Web Share)과 공유 링크로 열기 */

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

/** 공유 창을 흉내 낸다. mode: ok(보냄), abort(닫음), deny(막힘), open(닫지 않고 떠 있음, 그동안 또 부르면 InvalidStateError) */
async function fakeShare(page: Page, mode: 'ok' | 'abort' | 'deny' | 'open') {
  await page.addInitScript((mode) => {
    const w = window as unknown as { shared: ShareData[] }
    w.shared = []
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      value: async (data: ShareData) => {
        if (mode === 'open' && w.shared.length > 0) throw new DOMException('이미 떠 있음', 'InvalidStateError')
        w.shared.push(data)
        if (mode === 'open') return new Promise(() => {})
        if (mode === 'abort') throw new DOMException('닫음', 'AbortError')
        if (mode === 'deny') throw new DOMException('막힘', 'NotAllowedError')
      },
    })
    Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => true })
  }, mode)
}
const shared = (page: Page) => page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared)
const sheet = (page: Page) => page.locator('dialog.sheet[open]')

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 12:00')
})

test('시트의 공유 버튼은 공유 창에 가게 이름·위치·링크를 넘긴다', async ({ page }) => {
  await fakeShare(page, 'ok')
  await page.goto('')
  await row(page, '햇쌀').locator('button.row').tap()
  await sheet(page).getByRole('button', { name: '햇쌀 공유' }).tap()
  await expect.poll(() => shared(page)).toHaveLength(1)
  const [data] = await shared(page)
  expect(data.title).toBe('햇쌀 · 모란 맛집')
  expect(data.text).toBe('햇쌀 · 쌀국수 · 모란역 2번 출구 도보 7분')
  expect(data.url).toMatch(/\/go-again\/\?place=hetssal$/)
  // 공유 창으로 보냈으면 따로 알리지 않는다
  // 기다리지 않고 지금 값을 본다(말풍선은 2.5초 뒤 저절로 사라지므로 기다리면 늘 통과한다)
  expect(await sheet(page).locator('[role="status"]').textContent()).toBe('')
})

test('공유 창을 닫으면 복사하지 않는다', async ({ page }) => {
  await fakeShare(page, 'abort')
  await page.goto('')
  await row(page, '햇쌀').locator('button.row').tap()
  await sheet(page).getByRole('button', { name: '햇쌀 공유' }).tap()
  await expect.poll(() => shared(page)).toHaveLength(1)
  await page.waitForTimeout(300)
  // 기다리지 않고 지금 값을 본다(말풍선은 2.5초 뒤 저절로 사라지므로 기다리면 늘 통과한다)
  expect(await sheet(page).locator('[role="status"]').textContent()).toBe('')
})

test('공유 창이 떠 있는 동안 다시 눌러도 복사하지 않는다', async ({ page }) => {
  await fakeShare(page, 'open')
  await page.goto('')
  await row(page, '햇쌀').locator('button.row').tap()
  const button = sheet(page).getByRole('button', { name: '햇쌀 공유' })
  await button.tap()
  await expect.poll(() => shared(page)).toHaveLength(1)
  await page.waitForTimeout(200)
  await button.tap()
  await page.waitForTimeout(500)
  expect(await shared(page)).toHaveLength(1)
  // 기다리지 않고 지금 값을 본다(말풍선은 2.5초 뒤 저절로 사라지므로 기다리면 늘 통과한다)
  expect(await sheet(page).locator('[role="status"]').textContent()).toBe('')
})

test('공유 창이 막혀 있으면(미리보기 틀 등) 링크를 복사한다', async ({ page }) => {
  await fakeShare(page, 'deny')
  await page.goto('')
  await row(page, '햇쌀').locator('button.row').tap()
  await sheet(page).getByRole('button', { name: '햇쌀 공유' }).tap()
  await expect(sheet(page).locator('[role="status"]')).toHaveText('링크를 복사했어요')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\?place=hetssal$/)
})

test('공유 링크로 들어오면 그 가게 시트가 열린다', async ({ page }) => {
  await page.goto('?place=hetssal')
  await expect(sheet(page)).toBeVisible()
  await expect(page.locator('#sheet-title')).toHaveText('햇쌀')
  await expect(page).not.toHaveURL(/place=/)
  // 닫으면 평소 목록
  await page.getByRole('button', { name: '닫기' }).tap()
  await expect(sheet(page)).toBeHidden()
})

test('공유 링크로 연 시트도 열려 있는 동안 목록 순서가 그대로다', async ({ page }) => {
  // 수 20:29:30. 햇쌀은 20:30에 주문 마감되어 목록 위 묶음에서 아래로 내려간다.
  await page.clock.install({ time: new Date('2026-12-16T20:29:30+09:00') })
  await page.goto('?place=hetssal')
  await expect(sheet(page)).toBeVisible()
  const pos = (await page.locator('.sheet-count').innerText()).replace(/\s+/g, '')
  await page.clock.runFor(60_000)
  await page.waitForTimeout(300)
  expect((await page.locator('.sheet-count').innerText()).replace(/\s+/g, '')).toBe(pos)
})
