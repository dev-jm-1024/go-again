import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
// 글꼴을 직접 제공한다(방문자가 외부 글꼴 서버에 접속하지 않게). 화면에 나오는 글자의 조각만 내려받는다
import '@fontsource-variable/noto-sans-kr'
import './index.css'
import { HomePage } from './pages/HomePage'
import { RecommendPage } from './pages/RecommendPage'
import { RootLayout } from './RootLayout'

// 마지막 입력 방식을 기록한다. 키보드일 때만 초점 테두리를 보여 주려고 쓴다(index.css).
const root = document.documentElement
document.addEventListener('pointerdown', () => (root.dataset.input = 'pointer'), { capture: true, passive: true })
document.addEventListener('keydown', () => (root.dataset.input = 'keyboard'), { capture: true })

const router = createBrowserRouter(
  [
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'recommend', element: <RecommendPage /> },
      // 모르는 주소는 목록으로
      { path: '*', element: <HomePage /> },
    ],
  },
  ],
  // 배포 주소가 하위 경로여도 라우팅이 맞도록 vite의 base를 따른다.
  // base가 상대 경로(./, 미리보기용 빌드)여도 되도록 지금 문서 주소에 맞춰 절대 경로로 바꾼다.
  { basename: new URL(import.meta.env.BASE_URL, document.baseURI).pathname },
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
