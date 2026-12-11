import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const rawAppUrl = env.VITE_APP_URL || process.env.VITE_APP_URL || ''
  const appUrl = rawAppUrl.replace(/\/+$/, '')

  return {
    plugins: [
      tailwindcss(),
      react(),
      {
        name: 'resolve-app-url-html',
        transformIndexHtml(html) {
          let resolved = html.replace(/%VITE_APP_URL%/g, appUrl)
          if (rawAppUrl && rawAppUrl !== appUrl) {
            resolved = resolved.replaceAll(`${rawAppUrl}/`, `${appUrl}/`)
          }
          return resolved
        },
      },
    ],
  }
})
