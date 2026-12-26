import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * 링크 공유 미리보기(og:url·og:image)는 도메인까지 든 주소가 필요하다.
 * SITE_URL(예: https://dev-jm-1024.github.io/go-again)이 있을 때만 넣는다. 배포 워크플로가 넘겨 준다.
 */
function socialUrls(): Plugin {
  return {
    name: 'social-urls',
    transformIndexHtml(html) {
      const site = process.env.SITE_URL?.replace(/\/+$/, '')
      if (!site) return html
      return {
        html,
        tags: [
          { tag: 'meta', attrs: { property: 'og:url', content: `${site}/` }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:image', content: `${site}/img/icon-512.png` }, injectTo: 'head' },
        ],
      }
    },
  }
}

/** GitHub Pages는 모르는 주소에 404.html을 보여 준다. index.html과 같게 두어 /recommend 같은 주소로 바로 들어와도 앱이 뜨게 한다. */
function spaFallback(): Plugin {
  return {
    name: 'spa-fallback',
    apply: 'build',
    // 파일을 다 쓴 뒤에만 불린다. 빌드가 실패하면 불리지 않아 원래 에러가 그대로 보인다.
    writeBundle(options) {
      const dir = options.dir ?? 'dist'
      copyFileSync(resolve(dir, 'index.html'), resolve(dir, '404.html'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // 배포 주소의 경로. GitHub Pages 프로젝트 페이지면 BASE_PATH=/저장소명/ 으로 빌드한다.
  base: process.env.BASE_PATH ?? '/',
  // 묶인 라이브러리(MIT)의 저작권 고지를 배포본에 같이 넣는다. footer에서 연결한다.
  build: { license: { fileName: 'licenses.txt' } },
  plugins: [react(), socialUrls(), spaFallback()],
})
