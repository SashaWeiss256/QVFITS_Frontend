import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import process from 'node:process'

// Serves POST /ai/vee during `vite dev` with the same handler the Netlify
// Function uses in production (netlify/functions/vee.mjs). The key comes from
// GEMINI_API_KEY in .env.local: no VITE_ prefix, so it never reaches the
// browser. Without it the route answers 503 and Vee uses her rules.
const veeAiDevServer = (apiKey) => ({
  name: 'vee-ai-dev-server',
  configureServer(server) {
    server.middlewares.use('/ai/vee', async (req, res) => {
      const send = (status, data) => {
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(data))
      }
      if (req.method !== 'POST') return send(405, { error: 'Method not allowed' })

      let raw = ''
      for await (const chunk of req) raw += chunk
      let body
      try {
        body = JSON.parse(raw)
      } catch {
        return send(400, { error: 'Invalid JSON body.' })
      }

      const { handleVeeRequest } = await server.ssrLoadModule('/server/vee.js')
      const { status, data } = await handleVeeRequest(body, apiKey)
      send(status, data)
    })
  },
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), veeAiDevServer(loadEnv(mode, process.cwd(), '').GEMINI_API_KEY)],
  // Busts the persisted query cache on every deploy, so a changed data shape
  // is never read back from a visitor's storage. The deploy workflow sets
  // GIT_SHA (docs/06-deployment.md).
  define: {
    __APP_BUILD__: JSON.stringify(process.env.GIT_SHA ?? Date.now().toString(36)),
  },
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  server: {
    // Mirrors the Nginx proxy, so the client calls a relative /api in every
    // environment.
    proxy: {
      '/api': 'http://localhost:5000',
      // Live updates (new orders in the admin, a shopper's order page): WebSocket to the API.
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
}))
