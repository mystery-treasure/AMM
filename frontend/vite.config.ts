import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// 从项目根目录 .env 加载共享配置
// VITE_ 前缀变量同时暴露给浏览器端 import.meta.env

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname, '..'), 'VITE_')

  return {
    envDir: '..',   // .env 文件位于项目根目录
    plugins: [react()],
    server: {
      allowedHosts: (env.VITE_ALLOWED_HOSTS || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean),
      proxy: {
        '/api': {
          target: env.VITE_API_TARGET || 'http://localhost:8000',
          changeOrigin: true,
        },
      },
    },
  }
})