import { expect, test } from '@playwright/test'

/* 배포본에는 묶인 라이브러리, 글꼴, 이모지의 저작권 고지가 있어야 한다(MIT, OFL, CC BY 4.0) */

for (const [name, texts] of [
  ['오픈소스 라이선스', ['## react ', '## react-dom ', '## react-router ', '## scheduler ', '## @hyunbinseo/holidays-kr ', 'noto-sans-kr', 'SIL OPEN FONT LICENSE', 'Copyright (c) Meta Platforms', 'Permission is hereby granted']],
  ['CC BY 4.0', ['Copyright Twitter, Inc and other contributors', 'Attribution 4.0 International']],
] as const) {
  test(`아래 안내의 "${name}"에서 저작권 고지를 볼 수 있다`, async ({ page }) => {
    await page.goto('')
    await page.locator('.footer').getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(/\.txt$/)
    for (const text of texts) await expect(page.locator('body')).toContainText(text)
  })
}
