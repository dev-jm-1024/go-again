import { expect, type Locator, type Page } from '@playwright/test'
import { ROW_SWIPE_HINT, SHEET_SWIPE_HINT } from '../src/swipeHint.ts'

/** 서울 시각 'YYYY-MM-DD HH:MM' → Date */
export const kst = (s: string) => new Date(`${s.replace(' ', 'T')}:00+09:00`)

/** 시계를 그 시각에 멈춘다(타이머는 그대로 흐른다). 화면 전환이 있는 흐름에 쓴다. */
export const freezeAt = (page: Page, s: string) => page.clock.setFixedTime(kst(s))

/** 목록 줄의 이름과 상태 */
export const rows = (page: Page) =>
  page.$$eval('.list li', (els) =>
    els.map((e) => ({
      name: e.querySelector('.row-name')?.textContent?.trim() ?? '',
      status: e.querySelector('.row-status')?.textContent?.trim() ?? '',
    })),
  )

export const row = (page: Page, name: string) => page.locator('.list li', { hasText: name })
export const rowButton = (page: Page, index: number) => page.locator('.list li').nth(index).locator('button.row')

/** 첫 방문 안내(줄 살짝 밀기 등)를 이미 본 것으로 둔다. 안내 애니메이션이 테스트를 흔들지 않게 한다. */
export async function skipHints(page: Page) {
  await page.addInitScript((keys) => {
    for (const k of keys) localStorage.setItem(k, '1')
  }, [ROW_SWIPE_HINT, SHEET_SWIPE_HINT])
}

/** 추천 채팅에서 선택 카드 시트가 뜨면 그 답을 누른다 */
export async function answer(page: Page, label: RegExp) {
  const option = page.locator('dialog[open] button', { hasText: label }).first()
  await expect(option).toBeVisible()
  await option.click()
}

/** 터치 하나로 (x1,y)에서 (x2,y)까지 민다. Chromium 전용(CDP). */
export async function swipe(page: Page, x1: number, y: number, x2: number, steps = 8) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y, id: 1 }] })
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + ((x2 - x1) * i) / steps, y, id: 1 }] })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  // 손 떼기가 화면에 반영될 때까지(부하가 있으면 늦게 처리된다) 두 프레임 기다린다
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r)))))
}

/** 요소 안에서 가로로 민다. from·to는 요소 너비에 대한 비율(0~1). */
export async function swipeIn(page: Page, target: Locator, from: number, to: number) {
  const box = (await target.boundingBox())!
  await swipe(page, box.x + box.width * from, box.y + Math.min(box.height / 2, 80), box.x + box.width * to)
}
