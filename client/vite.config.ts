import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  build: {
    // Fonts stay files: the page's security policy refuses data: fonts.
    assetsInlineLimit: 0,
    // The page in front of a closed app is one of its own, so that it is there at once: src/lock/
    rolldownOptions: { input: ['index.html', 'lock.html'] },
  },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
  // Days turn at a local time, so the tests say where they are.
  test: { environment: 'jsdom', env: { TZ: 'Asia/Kolkata' } },
})
