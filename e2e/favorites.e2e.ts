import { expect, test, type Page } from '@playwright/test'
import { FAVORITES_KEY } from '../src/favorites.ts'
import { freezeAt, row, rowButton, rows, skipHints } from './helpers.ts'

/* 즐겨찾기(넓은 화면) */

const openButton = (page: Page) => page.getByRole('button', { name: '즐겨찾기 보기' })
const closeButton = (page: Page) => page.getByRole('button', { name: '즐겨찾기 닫기' })
const star = (page: Page) => page.locator('.detail .favorite-button')
const names = async (page: Page) => (await rows(page)).map((r) => r.name).sort()
const save = (page: Page, value: string) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [FAVORITES_KEY, value])
const expectList = async (page: Page) => {
  await expect(page.getByRole('group', { name: '종류' })).toBeVisible()
  await expect(page.locator('.count')).toHaveText(/^모두 16곳/)
  expect(new URL(page.url()).search).toBe('')
}

test.beforeEach(async ({ page }) => {
  await skipHints(page)
  await freezeAt(page, '2026-12-15 12:00')
  await page.goto('')
})

test('두 탭에서 저장한 곳이 한 목록에 모이고, 새로고침해도 남는다', async ({ page }) => {
  await row(page, '햇쌀').locator('button.row').click()
  await expect(star(page)).toHaveAttribute('aria-pressed', 'false')
  await star(page).click()
  await expect(star(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(row(page, '햇쌀').locator('.row-favorite')).toBeVisible()
  await page.getByRole('button', { name: '친구랑 가기 좋은 곳' }).click()
  await row(page, '흑돼지함').locator('button.row').click()
  await expect(page.locator('.detail .detail-name')).toHaveText(/흑돼지함/)
  await star(page).click()

  await openButton(page).click()
  await expect(page.getByRole('heading', { level: 1, name: '즐겨찾기' })).toBeFocused()
  await expect(page.locator('.count')).toHaveText('모두 2곳')
  expect(await names(page)).toEqual(['햇쌀', '흑돼지함'])
  await page.reload()
  await expect(page.locator('.count')).toHaveText('모두 2곳')
  expect(await names(page)).toEqual(['햇쌀', '흑돼지함'])
})

test('닫으면 보던 탭·종류로 돌아오고 초점이 별 버튼으로 간다', async ({ page }) => {
  await page.getByRole('button', { name: '카페', exact: true }).click()
  await openButton(page).click()
  await expect(page.locator('.favorites-empty')).toContainText('아직 즐겨찾기한 곳이 없어요')
  await expect(page.locator('.detail')).toHaveCount(0)
  await closeButton(page).click()
  await expect(openButton(page)).toBeFocused()
  await expect(page.getByRole('button', { name: '카페', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(new URL(page.url()).search).toBe('')
  // 뒤로 갔으므로 앞으로 가기로 다시 열리고, 브라우저의 뒤로 가기로도 닫힌다
  await page.goForward()
  await expect(closeButton(page)).toBeVisible()
  await page.goBack()
  await expect(openButton(page)).toBeFocused()
})

test('즐겨찾기 화면에서 별을 끄면 바로 빠지고, 남아 있는 카드에서 되돌릴 수 있다', async ({ page }) => {
  await save(page, '["hetssal","sojil"]')
  await page.goto('?favorites=1')
  await expect(page.locator('.count')).toHaveText('모두 2곳')
  // 고르지 않고 처음부터 보이던 맨 위 가게의 별을 바로 꺼도 카드가 다음 가게로 넘어가지 않는다
  const name = await page.locator('.detail .detail-name').innerText()
  const before = await names(page)
  await star(page).click()
  await expect(page.locator('.count')).toHaveText('모두 1곳')
  await expect(page.locator('.list li')).toHaveCount(1)
  await expect(page.locator('.detail .detail-name')).toHaveText(name)
  await expect(star(page)).toHaveAttribute('aria-pressed', 'false')
  await star(page).click()
  await expect.poll(() => names(page)).toEqual(before)
  await expect(page.locator('.count')).toHaveText('모두 2곳')

  // 다른 가게를 고르면 카드도 넘어간다
  await star(page).click()
  await expect(page.locator('.list li')).toHaveCount(1)
  await rowButton(page, 0).click()
  await expect(page.locator('.detail .detail-name')).not.toHaveText(name)
  // 마지막 한 곳까지 빼면 안내가 나오고, 카드는 되돌릴 수 있게 남는다
  await star(page).click()
  await expect(page.locator('.favorites-empty')).toBeVisible()
  await expect(star(page)).toHaveAttribute('aria-pressed', 'false')

  // 주소로 바로 들어왔으므로 닫으면 목록으로 바뀐다
  await closeButton(page).click()
  await expectList(page)
  await expect(page.locator('.row-favorite')).toHaveCount(0)
})

test('빠지는 줄은 접히며 사라지고, 접히는 중에 별을 다시 누르면 돌아온다', async ({ page }) => {
  await save(page, '["hetssal","sojil"]')
  await page.goto('?favorites=1')
  const folding = page.locator('.row-item[inert]')
  // 접히는 도중을 볼 수 있게 애니메이션을 멈춰 둔다
  await star(page).evaluate(async (b: HTMLElement) => {
    b.click()
    await new Promise(requestAnimationFrame)
    for (const a of document.querySelector('.row-item[inert]')!.getAnimations()) {
      a.pause()
      a.currentTime = 220
    }
  })
  await expect(folding).toHaveCount(1)
  const { height, full } = await folding.evaluate((el) => ({ height: el.getBoundingClientRect().height, full: el.scrollHeight }))
  expect(height).toBeGreaterThan(0)
  expect(height).toBeLessThan(full)
  await star(page).click()
  await expect(folding).toHaveCount(0)
  await expect(page.locator('.list li')).toHaveCount(2)
  await expect.poll(() => page.locator('.list li').first().evaluate((el) => el.getAnimations().length)).toBe(0)
  await expect.poll(() => page.locator('.list li').first().evaluate((el) => Math.round(el.getBoundingClientRect().height))).toBe(full)
})

test('식당과 카페가 섞여 있으면 나눠 보이고, 각각 영업 중인 곳부터 가나다순이다', async ({ page }) => {
  // 화 16:10. 햇쌀은 브레이크타임이다.
  await freezeAt(page, '2026-12-15 16:10')
  await save(page, '["sojil","hetssal","yeokjeon-gukbap","gumo-coffee","gangsan-galbi","cheongdam-seolleongtang"]')
  await page.goto('?favorites=1')
  const titles = page.locator('h2.list-group')
  await expect(titles).toHaveText([/^식당 4곳$/, /^카페 2곳$/])
  const lists = await page.locator('.list').evaluateAll((uls) =>
    uls.map((ul) =>
      [...ul.querySelectorAll('li')].map((li) => ({
        name: li.querySelector('.row-name')!.textContent!,
        open: ['open', 'soon'].includes(li.querySelector<HTMLElement>('.row-status')?.dataset.state ?? ''),
      })),
    ),
  )
  for (const list of lists) {
    const sorted = [...list].sort((a, b) => Number(b.open) - Number(a.open) || a.name.localeCompare(b.name, 'ko'))
    expect(list).toEqual(sorted)
  }
  // 영업 중인 곳과 아닌 곳이 함께 있어야 순서를 제대로 확인한 것이다
  expect(new Set(lists.flat().map((r) => r.open)).size).toBe(2)
  // 역으로 묶지 않으므로 다른 역은 줄에 적는다
  await expect(row(page, '강산연탄갈비').locator('.row-sub')).toContainText('태평역')
})

test('한 종류만 남으면 제목이 사라지고, 되돌리면 자리를 펴며 다시 나온다', async ({ page }) => {
  await save(page, '["hetssal","sojil"]')
  await page.goto('?favorites=1')
  const titles = page.locator('h2.list-group')
  await expect(titles).toHaveCount(2)
  await page.getByRole('button', { name: '편집' }).click()
  await page.locator('.list').getByRole('checkbox', { name: '소질' }).click()
  await page.getByRole('button', { name: '1곳 해제' }).click()
  await expect(titles).toHaveCount(0)
  await expect(page.locator('.list li')).toHaveCount(1)
  const entering = await page.getByRole('button', { name: '되돌리기' }).evaluate(async (b: HTMLElement) => {
    b.click()
    await new Promise(requestAnimationFrame)
    return document.querySelectorAll('.list li[data-folding], h2[data-folding]').length
  })
  // 돌아온 줄 하나와 제목 둘. 원래 있던 줄은 움직이지 않는다.
  expect(entering).toBe(3)
  await expect(page.locator('[data-folding]')).toHaveCount(0)
  await expect(titles).toHaveCount(2)
})

test('움직임 줄이기 설정이면 접히는 효과 없이 바로 사라진다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await save(page, '["hetssal","sojil"]')
  await page.goto('?favorites=1')
  const left = await star(page).evaluate(async (b: HTMLElement) => {
    b.click()
    await new Promise(requestAnimationFrame)
    return document.querySelectorAll('.list li').length
  })
  expect(left).toBe(1)
})

test.describe('편집', () => {
  const pick = (page: Page, name: string) => page.locator('.list').getByRole('checkbox', { name })
  const all = (page: Page) => page.getByRole('checkbox', { name: '전체 선택' })
  const toast = (page: Page) => page.locator('.undo-toast')

  test.beforeEach(async ({ page }) => {
    await save(page, '["hetssal","sojil","gumo-coffee"]')
    await page.goto('?favorites=1')
  })

  test('고른 곳만 한 번에 해제하고 되돌린다', async ({ page }) => {
    const card = await page.locator('.detail .detail-name').innerText()
    await page.getByRole('button', { name: '편집' }).click()
    await expect(page.locator('.pick-bar button')).toBeDisabled()
    await pick(page, '햇쌀').click()
    await pick(page, '소질').click()
    await expect(pick(page, '햇쌀')).toBeChecked()
    await expect(page.locator('.count')).toHaveText('2곳 골랐어요')
    // 고르는 동안에는 카드가 바뀌지 않는다
    await expect(page.locator('.detail .detail-name')).toHaveText(card)
    await page.getByRole('button', { name: '2곳 해제' }).click()

    await expect.poll(() => names(page)).toEqual(['구모 커피 삼에프'])
    await expect(page.locator('.count')).toHaveText('모두 1곳')
    await expect(page.getByRole('checkbox')).toHaveCount(0)
    await expect(toast(page)).toContainText('즐겨찾기에서 2곳을 뺐어요')
    await page.getByRole('button', { name: '되돌리기' }).click()
    await expect(page.locator('.count')).toHaveText('모두 3곳')
    await expect(toast(page).getByRole('button')).toHaveCount(0)
  })

  test('전체를 골라 모두 해제하면 안내가 나오고, 거기서도 되돌릴 수 있다', async ({ page }) => {
    await page.getByRole('button', { name: '편집' }).click()
    await pick(page, '햇쌀').click()
    await expect(all(page)).toHaveAttribute('aria-checked', 'mixed')
    await all(page).click()
    await expect(all(page)).toBeChecked()
    await all(page).click()
    await expect(page.locator('.count')).toHaveText('해제할 곳을 골라 주세요')
    await all(page).click()
    await page.getByRole('button', { name: '3곳 해제' }).click()
    await expect(page.locator('.favorites-empty')).toBeVisible()
    await expect(page.getByRole('button', { name: '편집' })).toHaveCount(0)
    await page.getByRole('button', { name: '되돌리기' }).click()
    await expect(page.locator('.list li')).toHaveCount(3)
  })

  test('취소하면 그대로 남고, 다시 편집하면 고른 것이 비어 있다', async ({ page }) => {
    await page.getByRole('button', { name: '편집' }).click()
    await all(page).click()
    await page.getByRole('button', { name: '취소' }).click()
    await expect(page.locator('.row-favorite')).toHaveCount(3)
    await page.getByRole('button', { name: '편집' }).click()
    await expect(page.locator('.pick-bar button')).toBeDisabled()
  })

  test('되돌리기는 잠시 뒤 사라지고, 화면을 나가면 바로 사라진다', async ({ page }) => {
    await page.clock.install()
    const removeAll = async () => {
      await page.getByRole('button', { name: '편집' }).click()
      await all(page).click()
      await page.locator('.pick-bar button').click()
    }
    await removeAll()
    await page.mouse.move(0, 0)
    await expect(toast(page).getByRole('button')).toBeVisible()
    await page.clock.runFor(8500)
    await expect(toast(page).getByRole('button')).toHaveCount(0)

    await save(page, '["hetssal"]')
    await page.reload()
    await removeAll()
    await closeButton(page).click()
    await expect(toast(page).getByRole('button')).toHaveCount(0)
  })
})

test('없어진 가게의 id나 깨진 값이 저장돼 있어도 열린다', async ({ page }) => {
  await save(page, '["없어진-가게","sojil"]')
  await page.goto('?favorites=1')
  await expect.poll(() => names(page)).toEqual(['소질'])
  await save(page, '{깨짐')
  await page.reload()
  await expect(page.locator('.favorites-empty')).toBeVisible()
})

test('없어진 가게가 저장된 채로 다른 탭에서 저장소를 비워도 안내가 나온다', async ({ page, context }) => {
  await save(page, '["없어진-가게","sojil"]')
  await page.goto('?favorites=1')
  await expect.poll(() => names(page)).toEqual(['소질'])
  const other = await context.newPage()
  await other.goto('')
  await other.evaluate(() => localStorage.clear())
  await expect(page.locator('.list li')).toHaveCount(0)
  await expect(page.locator('.favorites-empty')).toBeVisible()
})

test('다른 탭에서 저장한 것도 바로 보인다', async ({ page, context }) => {
  const other = await context.newPage()
  await other.goto('')
  await save(other, '["hetssal"]')
  await expect(row(page, '햇쌀').locator('.row-favorite')).toBeVisible()
})

test('추천 화면에 있는 동안 다른 탭에서 저장한 것도 돌아오면 보이고, 덮어쓰지 않는다', async ({ page, context }) => {
  await page.getByRole('button', { name: '추천', exact: true }).click()
  await expect(page).toHaveURL(/recommend/)
  const other = await context.newPage()
  await other.goto('')
  await save(other, '["hetssal"]')
  await page.goBack()
  await expect(row(page, '햇쌀').locator('.row-favorite')).toBeVisible()
  await row(page, '소질').locator('button.row').click()
  await expect(page.locator('.detail .detail-name')).toHaveText(/소질/)
  await star(page).click()
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), FAVORITES_KEY)).toBe('["hetssal","sojil"]')
})

test('되돌린 뒤 목록으로 나가면 줄이 다시 펴지지 않는다', async ({ page }) => {
  await save(page, '["hetssal","sojil"]')
  await page.goto('')
  await openButton(page).click()
  await page.getByRole('button', { name: '편집' }).click()
  await page.getByRole('checkbox', { name: '전체 선택' }).click()
  await page.getByRole('button', { name: '2곳 해제' }).click()
  await page.getByRole('button', { name: '되돌리기' }).click()
  await expect(page.locator('.list li')).toHaveCount(2)
  await expect(page.locator('[data-folding]')).toHaveCount(0)
  const folding = await closeButton(page).evaluate(async (b: HTMLElement) => {
    b.click()
    await new Promise(requestAnimationFrame)
    return document.querySelectorAll('[data-folding]').length
  })
  expect(folding).toBe(0)
  await expectList(page)
})

test('아주 빠르게 열고 닫거나 닫기를 연달아 눌러도 목록으로 돌아온다', async ({ page }) => {
  await page.evaluate(() => {
    for (const label of ['즐겨찾기 보기', '즐겨찾기 닫기']) document.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!.click()
  })
  await expectList(page)
  await openButton(page).click()
  await expect(page).toHaveURL(/favorites=1/)
  await closeButton(page).evaluate((b: HTMLElement) => {
    b.click()
    b.click()
  })
  await expectList(page)
  await page.waitForTimeout(200)
  await expectList(page)
})
