import { expect, test, type Page } from '@playwright/test'
import { freezeAt, row, rowButton, rows, skipHints, swipe, swipeIn } from './helpers.ts'
import { ROW_SWIPE_HINT } from '../src/swipeHint.ts'

/* 휴대폰 화면: 상세 시트와 줄 밀기 */

const sheet = (page: Page) => page.locator('dialog.sheet[open]')
const title = (page: Page) => page.locator('#sheet-title')
const position = async (page: Page) => (await page.locator('.sheet-count').innerText()).replace(/\s+/g, '')
/**
 * 터치 포인터 이벤트를 요소에 직접 보낸다. 두 손가락처럼 브라우저가 제스처로 해석하는 경우
 * CDP 터치는 타이밍에 따라 결과가 달라지므로, 컴포넌트가 받는 이벤트 순서를 그대로 만들어 확인한다.
 */
async function pointers(page: Page, selector: string, steps: [type: string, id: number, x: number, y: number][]) {
  await page.$eval(
    selector,
    (el, steps) => {
      for (const [type, id, x, y] of steps) {
        el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id !== 2, clientX: x, clientY: y }))
      }
    },
    steps,
  )
}
const transformOf = (page: Page, selector: string) =>
  page.$eval(selector, (el) => (el as HTMLElement).style.transform || getComputedStyle(el).transform)

test.beforeEach(async ({ page }) => {
  await skipHints(page)
})

test.describe('시트', () => {
  test.beforeEach(async ({ page }) => {
    await freezeAt(page, '2026-12-15 12:00')
    await page.goto('')
    await rowButton(page, 0).tap()
    await expect(sheet(page)).toBeVisible()
  })

  test('열면 1/N이고, 다음 버튼과 옆으로 밀기로 넘긴다', async ({ page }) => {
    expect(await position(page)).toMatch(/^1\/\d+$/)
    const first = await title(page).innerText()
    await page.getByRole('button', { name: '다음 가게' }).tap()
    await expect(title(page)).not.toHaveText(first)
    expect(await position(page)).toMatch(/^2\//)
    const second = await title(page).innerText()
    await swipeIn(page, page.locator('.sheet-content'), 0.8, 0.1)
    await expect(title(page)).not.toHaveText(second)
  })

  test('←·→ 키로 연달아 넘길 수 있고, Alt+←는 무시한다', async ({ page }) => {
    await title(page).focus()
    const seen = [await title(page).innerText()]
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('ArrowRight')
      await expect(title(page)).not.toHaveText(seen.at(-1)!)
      seen.push(await title(page).innerText())
    }
    await expect(title(page)).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(title(page)).toHaveText(seen[2])
    await page.keyboard.press('Alt+ArrowLeft')
    await expect(title(page)).toHaveText(seen[2])
  })

  test('손을 뗀 신호를 놓쳐도 다음 밀기로 넘어간다', async ({ page }) => {
    const box = (await page.locator('.sheet-content').boundingBox())!
    const y = box.y + 80
    const first = await title(page).innerText()
    await pointers(page, '.sheet-content', [
      ['pointerdown', 1, box.x + 250, y],
      ['pointermove', 1, box.x + 240, y],
    ])
    await pointers(page, '.sheet-content', [
      ['pointerdown', 7, box.x + 300, y],
      ['pointermove', 7, box.x + 280, y],
      ['pointermove', 7, box.x + 100, y],
      ['pointerup', 7, box.x + 100, y],
    ])
    await expect(title(page)).not.toHaveText(first)
  })

  test('바깥(어두운 바탕)을 누르면 닫힌다', async ({ page }) => {
    await page.mouse.click(10, 10)
    await expect(sheet(page)).toBeHidden()
  })

  test('시트 안에서 끌다가 바깥에서 놓으면 닫히지 않는다', async ({ page }) => {
    // 시트 안(가게 이름)에서 눌러 바탕까지 끌고 가서 뗀다. 글자를 고르다 손이 밖으로 나가는 경우다.
    const box = (await title(page).boundingBox())!
    await page.mouse.move(box.x + 10, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(10, 10, { steps: 5 })
    await page.mouse.up()
    // 닫힐 때는 data-closing이 붙고 전환 뒤에 닫힌다. 그 시간이 지나도 열려 있어야 한다.
    await page.waitForTimeout(1000)
    await expect(sheet(page)).toBeVisible()
    await expect(sheet(page)).not.toHaveAttribute('data-closing')
  })

  test('두 손가락으로 밀다 떼도 내용이 제자리로 돌아온다', async ({ page }) => {
    const box = (await page.locator('.sheet-content').boundingBox())!
    const y = box.y + 80
    const x = box.x + 200
    // 한 손가락으로 왼쪽으로 밀다가 두 번째 손가락이 닿고, 둘 다 뗀다
    await pointers(page, '.sheet-content', [
      ['pointerdown', 1, x, y],
      ['pointermove', 1, x - 10, y],
      ['pointermove', 1, x - 30, y],
      ['pointerdown', 2, box.x + 100, y + 40],
      ['pointerup', 1, x - 30, y],
      ['pointerup', 2, box.x + 100, y + 40],
    ])
    await page.waitForTimeout(500)
    expect(await transformOf(page, '.sheet-content')).toMatch(/^(none|)$/)
  })
})

test.describe('줄 밀기', () => {
  test.beforeEach(async ({ page }) => {
    await freezeAt(page, '2026-12-15 12:00')
    await page.goto('')
  })

  test('오른쪽으로 밀면 길찾기 칸(nmap://)이 열린다', async ({ page }) => {
    const first = page.locator('.list li').first()
    await swipeIn(page, first, 0.1, 0.5)
    await expect(page.locator('[data-swiped]')).toHaveCount(1)
    await expect(first.locator('a').first()).toHaveAttribute('href', /^nmap:\/\/route\/walk\?/)
  })

  test('조금 밀었다 놓은 뒤에도 Enter 한 번에 시트가 열린다', async ({ page }) => {
    const first = page.locator('.list li').first()
    await swipeIn(page, first, 0.1, 0.18) // 칸이 열리지 않을 만큼만
    await expect(page.locator('[data-swiped]')).toHaveCount(0)
    // 손을 뗀 처리가 끝나 줄이 제자리로 돌아온 뒤에 키보드를 쓴다
    await expect.poll(() => transformOf(page, '.list li:first-child .row')).toMatch(/^(none|)$/)
    await rowButton(page, 0).focus()
    await page.keyboard.press('Enter')
    await expect(sheet(page)).toBeVisible()
  })

  test('살짝(12px) 밀었다 놓으면 시트가 열리지 않는다', async ({ page }) => {
    const box = (await page.locator('.list li').first().boundingBox())!
    await swipe(page, box.x + 40, box.y + box.height / 2, box.x + 52, 4)
    await page.waitForTimeout(800)
    await expect(sheet(page)).toHaveCount(0)
  })

  test('손을 뗀 신호를 놓쳐도 다음 밀기는 된다', async ({ page }) => {
    const box = (await page.locator('.list li').first().boundingBox())!
    const y = box.y + box.height / 2
    // 첫 손가락의 pointerup이 오지 않은 채(예: 다른 손가락으로 화면이 바뀜) 새로 민다
    await pointers(page, '.list li:first-child .row', [
      ['pointerdown', 1, box.x + 30, y],
      ['pointermove', 1, box.x + 45, y],
    ])
    await pointers(page, '.list li:first-child .row', [
      ['pointerdown', 7, box.x + 30, y],
      ['pointermove', 7, box.x + 60, y],
      ['pointermove', 7, box.x + 130, y],
      ['pointerup', 7, box.x + 130, y],
    ])
    await expect(page.locator('[data-swiped]')).toHaveCount(1)
  })

  test('두 손가락으로 밀다 떼도 줄이 제자리로 돌아온다', async ({ page }) => {
    const box = (await page.locator('.list li').first().boundingBox())!
    const y = box.y + box.height / 2
    const x = box.x + 30
    await pointers(page, '.list li:first-child .row', [
      ['pointerdown', 1, x, y],
      ['pointermove', 1, x + 15, y],
      ['pointermove', 1, x + 40, y],
      ['pointerdown', 2, box.x + 200, y + 10],
      ['pointerup', 1, x + 40, y],
      ['pointerup', 2, box.x + 200, y + 10],
    ])
    await page.waitForTimeout(500)
    await expect(page.locator('[data-swiped]')).toHaveCount(0)
    expect(await transformOf(page, '.list li:first-child .row')).toMatch(/^(none|)$/)
  })
})

test('시트가 열려 있는 동안에는 영업 상태가 바뀌어도 목록 순서가 그대로다', async ({ page }) => {
  // 수 20:29:30. 햇쌀은 20:30에 주문 마감되어 위 묶음에서 아래로 내려간다.
  await page.clock.install({ time: new Date('2026-12-16T20:29:30+09:00') })
  await page.goto('')
  const before = (await rows(page)).map((r) => r.name)
  await row(page, '햇쌀').locator('button.row').tap()
  await expect(sheet(page)).toBeVisible()
  const pos = await position(page)

  await page.clock.runFor(60_000)
  expect(await position(page)).toBe(pos)
  await page.getByRole('button', { name: '다음 가게' }).tap()
  const next = before[before.indexOf('햇쌀') + 1]
  await expect(title(page)).toContainText(next.split(' ')[0])

  // 닫으면 새 순서로 다시 정렬된다
  await page.getByRole('button', { name: '닫기' }).tap()
  await expect(sheet(page)).toBeHidden()
  const after = (await rows(page)).map((r) => r.name)
  expect(after.indexOf('햇쌀')).toBeGreaterThan(before.indexOf('햇쌀'))
})

test.describe('상세 버튼 줄(길찾기·네이버 지도·공유)', () => {
  for (const width of [320, 360, 390]) {
    test(`${width}px: 세 버튼이 한 줄이고, 높이가 같고, 글자가 위아래 가운데에 있다`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await freezeAt(page, '2026-12-15 12:00')
      await page.goto('?place=hetssal')
      const buttons = page.locator('dialog.sheet[open] .map-actions').locator('a, button')
      await expect(buttons).toHaveCount(3)
      const boxes = await buttons.evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect()
          // 보이는 글자 줄(마지막 글자 노드)의 위치
          const text = [...el.querySelectorAll('*'), el]
            .flatMap((n) => [...n.childNodes])
            .filter((n) => n.nodeType === 3 && n.textContent!.trim() && (n.parentElement as HTMLElement).offsetParent !== null && !(n.parentElement as HTMLElement).closest('.visually-hidden'))
          const range = document.createRange()
          range.setStartBefore(text[0])
          range.setEndAfter(text[text.length - 1])
          const t = range.getBoundingClientRect()
          return { label: text.map((n) => n.textContent!.trim()).join(' '), h: r.height, top: t.top - r.top, bottom: r.bottom - t.bottom, lines: range.getClientRects().length }
        }),
      )
      for (const b of boxes) {
        expect(b.h, `${b.label}: 높이`).toBeLessThanOrEqual(56)
        expect(Math.abs(b.top - b.bottom), `${b.label}: 위 ${b.top} / 아래 ${b.bottom}`).toBeLessThanOrEqual(1.5)
      }
      expect(new Set(boxes.map((b) => Math.round(b.h))).size, '세 버튼 높이가 같다').toBe(1)
    })
  }
})

test('첫 방문이면 맨 윗줄에 좌표가 없어도 길찾기 안내(줄 살짝 밀기)를 보여 준다', async ({ browser }) => {
  // 이 파일의 다른 테스트와 달리 안내를 본 적 없는 새 화면에서 시작한다
  const page = await browser.newPage()
  // 수요일 아침에는 좌표가 없는 모란 카페 키모가 맨 위다
  await freezeAt(page, '2026-12-16 09:30')
  await page.goto('')
  const first = page.locator('.list li').first()
  await expect(first).toContainText('모란 카페 키모')
  await expect(first.locator('.row-action')).toHaveCount(0)
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), ROW_SWIPE_HINT)).toBe('1')
  await page.close()
})

test('시트 아래 블러는 바닥에 붙어 있고(중간에 끊긴 선이 없게), 끝까지 내리면 사라진다', async ({ page }) => {
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('?place=uijeongbu-budae')
  await expect(sheet(page)).toBeVisible()
  const body = page.locator('dialog.sheet[open] .sheet-body')
  // 블러는 가상 요소라 위치를 바로 잴 수 없다. 누름을 받게 만들어, 버튼 위의 점을 블러가 덮는지로 잰다.
  await page.addStyleTag({ content: '.sheet-body::after { pointer-events: auto !important; }' })
  // 올라오는 전환이 끝나야 위치를 잴 수 있다
  await expect.poll(() => sheet(page).evaluate((d) => Math.round(d.getBoundingClientRect().bottom - innerHeight))).toBe(0)

  const covered = await body.evaluate((el) => {
    const button = el.querySelector('.map-button')!
    const bottom = el.getBoundingClientRect().bottom
    // 버튼의 가운데가 시트 바닥에 걸치게 내린다
    const at = button.getBoundingClientRect()
    el.scrollTop += at.top + at.height / 2 - bottom
    const { left, width, top } = button.getBoundingClientRect()
    const hit = (y: number) => document.elementFromPoint(left + width / 2, y) === el
    return { overlaps: top < bottom - 10, atBottom: hit(bottom - 1), above: hit(top + 1) }
  })
  expect(covered).toEqual({ overlaps: true, atBottom: true, above: true })

  const end = await body.evaluate((el) => {
    el.scrollTop = el.scrollHeight
    return el.getBoundingClientRect().bottom - el.querySelector('.map-button')!.getBoundingClientRect().bottom
  })
  // 블러 상자가 스크롤을 늘리지 않아 마지막 버튼 아래에는 안쪽 여백만 남는다
  expect(end).toBeCloseTo(24, 0)
  await expect.poll(() => body.evaluate((el) => getComputedStyle(el, '::after').opacity)).toBe('0')
})

test('시트가 조금만 넘치면 가려진 만큼만 흐려지고, 다 보이는 버튼은 또렷하다', async ({ page }) => {
  await freezeAt(page, '2026-12-26 23:34')
  await page.goto('?place=sinsagol-gamjatang')
  await expect(sheet(page)).toBeVisible()
  const body = page.locator('dialog.sheet[open] .sheet-body')
  // 넉넉한 화면에서 내용 전체의 높이를 잰다. 너비가 바뀌어 줄이 다시 나뉜 뒤의 값이어야 한다.
  await page.setViewportSize({ width: 360, height: 1000 })
  await expect.poll(() => body.evaluate((e) => e.clientWidth)).toBe(360)
  await page.evaluate(() => document.fonts.ready)
  const full = await body.evaluate((e) => e.scrollHeight)
  const look = () =>
    body.evaluate((e) => {
      const s = getComputedStyle(e)
      return {
        over: e.scrollHeight - e.clientHeight,
        top: parseFloat(s.getPropertyValue('--fade-top')),
        bottom: parseFloat(s.getPropertyValue('--fade-bottom')),
        blur: Number(getComputedStyle(e, '::after').opacity),
        // 버튼 아래로 남은 거리. 흐려지는 높이보다 크면 버튼은 또렷하다
        below: e.getBoundingClientRect().bottom - e.querySelector('.map-button')!.getBoundingClientRect().bottom,
      }
    })
  for (const over of [10, 14, 60, 200]) {
    // 시트는 화면 높이의 85%까지 커진다
    await page.setViewportSize({ width: 360, height: Math.round((full - over) / 0.85) })
    // 크기를 바꾼 뒤와 그 크기로 새로 열었을 때가 같아야 한다
    if (over !== 14) {
      await page.goto('?place=sinsagol-gamjatang')
      await expect(sheet(page)).toBeVisible()
    }
    // 스크롤에 묶인 값은 다음 화면을 그릴 때 바뀐다. 바로 읽으면 직전 값일 수 있어, 맞을 때까지 다시 읽는다.
    // 글꼴 등에 따라 몇 px 다를 수 있으므로, 넘친 양은 실제로 잰 값을 쓴다.
    await expect(async () => {
      const s = await look()
      const hidden = Math.min(s.over, 96)
      expect(s.over).toBeGreaterThan(0)
      expect(Math.abs(s.over - over)).toBeLessThanOrEqual(6)
      expect(Math.abs(s.bottom - hidden), `${over}px 넘침`).toBeLessThanOrEqual(1)
      expect(Math.abs(s.blur - hidden / 96)).toBeLessThan(0.02)
      expect(s.top).toBe(0)
      if (s.over <= 12) expect(s.bottom).toBeLessThanOrEqual(s.below)
    }).toPass({ timeout: 5000 })
    // 끝까지 내리면 아래는 또렷하고 위가 흐려진다
    await body.evaluate((e) => (e.scrollTop = e.scrollHeight))
    await expect(async () => {
      const s = await look()
      expect(s.bottom).toBeLessThan(0.5)
      expect(Math.abs(s.top - Math.min(s.over, 40))).toBeLessThanOrEqual(1)
    }).toPass({ timeout: 5000 })
    await body.evaluate((e) => (e.scrollTop = 0))
  }
})
