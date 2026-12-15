import { defineConfig, devices } from '@playwright/test'

/**
 * E2E(블랙박스) 테스트. 실제로 빌드한 사이트를 배포와 같은 하위 경로(/go-again/)로 띄워 브라우저로 검사한다.
 * pnpm e2e
 * 브라우저는 처음 한 번 설치한다: pnpm exec playwright install chromium
 * 이미 설치된 Chromium을 쓰려면 PW_CHROMIUM_PATH에 실행 파일 경로를 넣는다.
 */
const PORT = 4321
const BASE = '/go-again/'
const executablePath = process.env.PW_CHROMIUM_PATH || undefined

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}${BASE}`,
    trace: 'off',
    timezoneId: 'Asia/Seoul',
    locale: 'ko-KR',
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: '**/*.mobile.e2e.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 }, launchOptions: { executablePath } },
    },
    {
      // 휴대폰 화면(터치)을 Chromium으로 흉내 낸다. 터치 밀기는 Chromium의 CDP로 만든다.
      name: 'mobile',
      testMatch: '**/*.mobile.e2e.ts',
      use: { ...devices['iPhone 13'], browserName: 'chromium', launchOptions: { executablePath } },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    env: { BASE_PATH: BASE },
    url: `http://localhost:${PORT}${BASE}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
