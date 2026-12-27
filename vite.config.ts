import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const DEFAULT_TITLE = 'Simple Home Dashboard'

/**
 * Serves /manifest.json with the configured title. Files in public/ are copied untouched, so a
 * static manifest would name the installed app the same thing whatever the title was set to.
 */
function webManifest(title: string): Plugin {
  const source = JSON.stringify(
    {
      name: title,
      start_url: '/',
      display: 'standalone',
      background_color: '#0f1115',
      theme_color: '#0f1115',
      icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    },
    null,
    2,
  )

  return {
    name: 'web-manifest',
    configureServer(server) {
      server.middlewares.use('/manifest.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/manifest+json')
        res.end(source)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.json', source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const title = loadEnv(mode, process.cwd()).VITE_DASHBOARD_TITLE?.trim() || DEFAULT_TITLE

  return {
    plugins: [react(), webManifest(title)],
    // Fills in the default for both the app code and the %VITE_DASHBOARD_TITLE% in index.html.
    define: { 'import.meta.env.VITE_DASHBOARD_TITLE': JSON.stringify(title) },
  }
})
