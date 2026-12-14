import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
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
  // 배포 주소가 하위 경로여도 라우팅이 맞도록 vite의 base를 따른다
  { basename: import.meta.env.BASE_URL },
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
