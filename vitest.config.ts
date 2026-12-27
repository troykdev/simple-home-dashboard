import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Fixed so the date tests mean the same thing everywhere. New York is behind UTC and has daylight
// saving, which is where date bugs show up.
process.env.TZ = 'America/New_York'

export default defineConfig({
  // Never load .env.local: it can hold a real Home Assistant token.
  envDir: false,
  resolve: {
    alias: [
      // Always test against the example, never the rooms and entities of whoever runs the tests.
      {
        find: /^(\.\.?\/)+dashboard\.config$/,
        replacement: fileURLToPath(new URL('./src/dashboard.config.example.ts', import.meta.url)),
      },
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    setupFiles: ['src/test/setup.ts'],
    restoreMocks: true,
    unstubEnvs: true,
  },
})
