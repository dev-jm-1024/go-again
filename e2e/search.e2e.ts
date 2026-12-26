import { expect, test, type Page } from '@playwright/test'
import { freezeAt, rowButton, rows, skipHints } from './helpers.ts'

/* 상호명 검색(넓은 화면) */

const openButton = (page: Page) => page.getByRole('button', { name: '가게 이름 검색' })
const input = (page: Page) => page.getByRole('searchbox', { name: '가게 이름 검색' })
const names = async (page: Page) => (await rows(page)).map((r) => r.name).sort()
const BUDAE = ['여기는 이가네 부대찌개', '의정부집부대찌개 태평역점', '킹콩부대찌개 성남모란점']

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
})

test('탭·종류와 상관없이 찾고, 닫으면 보던 탭·종류로 돌아온다', async ({ page }) => {
  await page.getByRole('button', { name: '카페', exact: true }).click()
  await expect(page.locator('.count')).toHaveText(/^모두 8곳/)
  const before = await names(page)

  await openButton(page).click()
  await expect(input(page)).toBeFocused()
  await expect(page.locator('.count')).toHaveText(/^모두 27곳/)
  // "혼자 가기"·"카페"를 보고 있었지만 "친구랑 가기"의 식당이 나온다
  await page.keyboard.type('부대찌개')
  await expect.poll(() => names(page)).toEqual(BUDAE)
  await expect(page.locator('.detail .detail-name')).toHaveText((await rows(page))[0].name)
  await rowButton(page, 1).click()
  await expect(page.locator('.detail .detail-name')).toHaveText((await rows(page))[1].name)

  await page.getByRole('button', { name: '검색 닫기' }).click()
  await expect(openButton(page)).toBeFocused()
  await expect(page.getByRole('button', { name: '카페', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await names(page)).toEqual(before)
  expect(new URL(page.url()).search).toBe('')
})

test('한글을 조합하는 동안에도 결과가 이어진다', async ({ page }) => {
  await openButton(page).click()
  await expect(input(page)).toBeFocused()
  await expect(page).toHaveURL(/search=1/)
  const cdp = await page.context().newCDPSession(page)
  const compose = (text: string) => cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
  for (const step of ['ㅂ', '부', '붇']) {
    await compose(step)
    await expect(input(page)).toHaveValue(step)
    expect(await names(page)).toEqual(expect.arrayContaining(BUDAE))
  }
  await compose('부')
  await cdp.send('Input.insertText', { text: '부' })
  await compose('대')
  await cdp.send('Input.insertText', { text: '대' })
  await expect(input(page)).toHaveValue('부대')
  await expect.poll(() => names(page)).toEqual(BUDAE)
})

test('없는 이름이면 알려 주고, Esc로 지운 뒤 한 번 더 누르면 닫힌다', async ({ page }) => {
  await openButton(page).click()
  await page.keyboard.type('돈까스')
  await expect(page.locator('.empty')).toContainText('“돈까스”에 맞는 가게 이름이 없어요')
  await expect(page.locator('.detail')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(input(page)).toHaveValue('')
  await expect(input(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(input(page)).toHaveCount(0)
  await expect(openButton(page)).toBeFocused()
})

test('검색 주소로 바로 들어와도 열리고, 닫으면 목록이 된다', async ({ page }) => {
  await page.goto('?search=1')
  await input(page).fill('ㅅㅈ')
  await expect.poll(() => names(page)).toEqual(['소질'])
  await page.getByRole('button', { name: '검색 닫기' }).click()
  await expect(page.getByRole('group', { name: '종류' })).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
})

test('다시 열면 검색어가 비어 있고, 닫을 때는 새 기록을 남기지 않고 뒤로 간다', async ({ page }) => {
  await openButton(page).click()
  await input(page).fill('부대찌개')
  await page.getByRole('button', { name: '검색 닫기' }).click()
  await expect(input(page)).toHaveCount(0)
  // 뒤로 갔으므로 앞으로 가기로 검색이 다시 열린다
  await page.goForward()
  await expect(input(page)).toHaveValue('')
  await page.goBack()
  await openButton(page).click()
  await expect(input(page)).toHaveValue('')
  await expect(page.locator('.count')).toHaveText(/^모두 27곳/)
})

test('한글을 조합하는 중의 Esc는 검색어를 지우거나 검색을 닫지 않는다', async ({ page }) => {
  await openButton(page).click()
  await input(page).fill('부대')
  // 브라우저마다 다른 두 가지: isComposing이 켜져 있거나, 조합이 먼저 끝나고 keyCode만 229다(Safari)
  for (const init of [{ isComposing: true, keyCode: 27 }, { isComposing: false, keyCode: 229 }]) {
    await input(page).evaluate(
      (el, init) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init })),
      init,
    )
    await expect(input(page)).toHaveValue('부대')
  }
  await page.keyboard.press('Escape')
  await expect(input(page)).toHaveValue('')
})

test('다른 역 가게만 나와도 어느 역 근처인지 보인다', async ({ page }) => {
  await openButton(page).click()
  await input(page).fill('강산')
  await expect.poll(() => names(page)).toEqual(['강산연탄갈비'])
  const heading = page.getByRole('heading', { name: /태평역 근처/ })
  await expect(heading).toHaveClass('list-group')
  await expect(page.locator('.count')).toHaveText('검색 결과 1곳')
})

test.describe('아주 빠르게 누를 때', () => {
  const expectList = async (page: Page) => {
    await expect(input(page)).toHaveCount(0)
    await expect(page.locator('.count')).toHaveText(/^모두 16곳/)
    expect(new URL(page.url()).search).toBe('')
  }

  test('열자마자 닫기를 눌러도 검색 화면에 갇히지 않는다', async ({ page }) => {
    await page.evaluate(() => {
      for (const label of ['가게 이름 검색', '검색 닫기']) document.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!.click()
    })
    await expectList(page)
  })

  test('열자마자 뒤로 가도 검색 화면에 갇히지 않는다', async ({ page }) => {
    // 느린 휴대폰처럼 만들고, 주소가 바뀌자마자(화면이 따라오기 전에) 뒤로 간다
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
    await page.evaluate(() => {
      const push = history.pushState.bind(history)
      history.pushState = (...args) => {
        push(...args)
        history.back()
      }
      document.querySelector<HTMLElement>('button[aria-label="가게 이름 검색"]')!.click()
    })
    await expect.poll(() => new URL(page.url()).search).toBe('')
    await expectList(page)
  })

  test('닫기를 연달아 눌러도 사이트를 나가지 않는다', async ({ page }) => {
    await openButton(page).click()
    await expect(page).toHaveURL(/search=1/)
    // 두 번째 누름이 그려지기 전에 들어온 것처럼 같은 버튼을 두 번 누른다
    await page.getByRole('button', { name: '검색 닫기' }).evaluate((b: HTMLElement) => {
      b.click()
      b.click()
    })
    await expectList(page)
    await page.waitForTimeout(200)
    await expectList(page)
  })
})
