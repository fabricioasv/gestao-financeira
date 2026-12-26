import { existsSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, isPreview }) => {
  const settingsPath = new URL('../api/local.settings.json', import.meta.url)
  const settings = command === 'serve' && !isPreview && existsSync(settingsPath)
    ? JSON.parse(readFileSync(settingsPath, 'utf8'))
    : null
  const localKey = settings?.Values?.LOCAL_FINANCE_OWNER_BYPASS
  return {
    plugins: [react()],
    server: {
      host: 'localhost',
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/local.settings.json'],
      },
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:7071',
          configure(proxy) {
            proxy.on('proxyReq', (request) => {
              request.removeHeader('x-local-finance-owner')
              if (localKey) request.setHeader('x-local-finance-owner', localKey)
            })
          },
        },
      },
    },
  }
})
