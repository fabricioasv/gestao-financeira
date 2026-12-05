import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import express from 'express'
import { financeApi } from './finance/api.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'finance-local',
    configureServer(server) {
      const app = express()
      app.use('/api/finance', financeApi())
      server.middlewares.use((req, res, next) => {
        if (/^\/api\/finance(?:\/|\?|$)/.test(req.url)) return app(req, res, next)
        next()
      })
    },
  }],
})
