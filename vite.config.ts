import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // 배포 주소의 경로. GitHub Pages 프로젝트 페이지면 BASE_PATH=/저장소명/ 으로 빌드한다.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
})
