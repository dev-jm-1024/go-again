import { expect, test } from '@playwright/test'

/* 방문자의 IP가 다른 회사로 가지 않게, 글꼴까지 모두 이 사이트에서 받는다 */

test('화면을 여는 동안 외부 서버에 접속하지 않고, 글꼴을 직접 받는다', async ({ page }) => {
  const urls: string[] = []
  page.on('request', (r) => urls.push(r.url()))
  for (const path of ['', 'recommend']) {
    await page.goto(path, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
  }
  const origin = new URL(page.url()).origin
  expect(urls.filter((u) => /^https?:/.test(u) && new URL(u).origin !== origin)).toEqual([])
  expect(urls.some((u) => u.endsWith('.woff2'))).toBe(true)
  expect(await page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Noto Sans KR') && f.status === 'loaded'))).toBe(true)
})
