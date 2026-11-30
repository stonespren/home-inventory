import { defineConfig, devices } from '@playwright/test'

// End-to-end tests run the production build (`pnpm build` first) against a
// throwaway Postgres + Electric that scripts/e2e-server.sh recreates on every
// run (Docker required). Your development database is never touched.
const port = 3300
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL,
    trace: 'off',
  },
  webServer: {
    command: 'sh scripts/e2e-server.sh',
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      NODE_ENV: 'production',
      PORT: String(port),
      APP_URL: baseURL,
      DATABASE_URL: 'postgres://inventory:inventory@localhost:5433/inventory',
      ELECTRIC_URL: 'http://localhost:3012',
      ELECTRIC_SECRET: 'dev-electric-secret',
      BETTER_AUTH_SECRET: 'e2e-secret-e2e-secret-e2e-secret-e2e',
      STORAGE_DRIVER: 'local',
      STORAGE_PATH: './test-results/photos',
    },
  },
})
