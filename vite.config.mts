import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'REACT_APP_'])
  // Preserve the existing Netlify setting while hosts switch to VITE_*.
  const endpoint =
    env.VITE_GRAPHQL_ENDPOINT ||
    env.REACT_APP_GRAPHQL_ENDPOINT ||
    'https://atlas.auspic.es/graphql'

  return {
    plugins: [react()],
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
