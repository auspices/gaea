import type { IncomingMessage, ServerResponse } from 'node:http'
import { Writable } from 'node:stream'
import atlasOriginal from './netlify/edge-functions/atlas-original.ts'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Run the same download route under Vite without requiring the Netlify CLI.
async function serveOriginal(req: IncomingMessage, res: ServerResponse) {
  const controller = new AbortController()
  res.on('close', () => controller.abort())
  try {
    const response = await atlasOriginal(
      new Request('http://localhost/__atlas-original' + req.url, {
        method: req.method,
        signal: controller.signal,
      })
    )
    res.writeHead(response.status, Object.fromEntries(response.headers))
    if (response.body) await response.body.pipeTo(Writable.toWeb(res))
    else res.end()
  } catch {
    if (!res.headersSent) res.writeHead(502).end()
    else res.destroy()
  }
}

const localOriginals: Plugin = {
  name: 'atlas-originals',
  configureServer(server) {
    server.middlewares.use('/__atlas-original', serveOriginal)
  },
  configurePreviewServer(server) {
    server.middlewares.use('/__atlas-original', serveOriginal)
  },
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'REACT_APP_'])
  // Preserve the existing Netlify setting while hosts switch to VITE_*.
  const endpoint =
    env.VITE_GRAPHQL_ENDPOINT ||
    env.REACT_APP_GRAPHQL_ENDPOINT ||
    'https://atlas.auspic.es/graphql'

  return {
    plugins: [react(), localOriginals],
    define: {
      'import.meta.env.VITE_GRAPHQL_ENDPOINT': JSON.stringify(endpoint),
    },
    build: {
      outDir: 'build',
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react',
                test: /node_modules\/(react|react-dom|scheduler)\//,
              },
              {
                name: 'graphql',
                test: /node_modules\/(@apollo|graphql|graphql-tag)\//,
              },
            ],
          },
        },
      },
    },
    server: { port: 3000 },
  }
})
