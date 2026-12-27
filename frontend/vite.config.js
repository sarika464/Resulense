import react from '@vitejs/plugin-react'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const target = process.env.RESULENSE_BACKEND_URL || env.RESULENSE_BACKEND_URL || 'http://127.0.0.1:8000'
  const apiProxy = () => ({
    '/api': {
      target,
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api/, ''),
    },
  })

  return {
    plugins: [react()],
    preview: { host: '127.0.0.1', proxy: apiProxy() },
    server: {
      host: '127.0.0.1',
      port: Number(process.env.RESULENSE_FRONTEND_PORT || 5173),
      strictPort: false,
      proxy: apiProxy(),
    },
  }
})
