import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [vue()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      strictPort: true,
      // 保留 /api 前缀，与 Spring Controller 路径一致；不改动后端跨域配置。
      proxy: {
        '/ws/chat': {
          target: env.VITE_API_PROXY_TARGET || 'http://localhost:8082',
          ws: true,
          // 保留浏览器 Origin，让后端聊天 Origin 白名单校验前端来源。
          changeOrigin: false,
        },
        '/api': {
          target: env.VITE_API_PROXY_TARGET || 'http://localhost:8082',
          changeOrigin: true,
        },
      },
    },
  }
})
