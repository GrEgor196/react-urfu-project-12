import { defineConfig, mergeConfig } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'
import viteConfig from './vite.config.js'

export default mergeConfig(viteConfig, defineConfig({
  test: {
    include: ['__tests__/initialization.test.jsx'],
    restoreMocks: true,
    testTimeout: 15000,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({
        launchOptions: { channel: process.env.VITEST_BROWSER_CHANNEL || undefined },
      }),
      instances: [{ browser: 'chromium' }],
      screenshotDirectory: './tmp/artifacts/screenshots',
    },
  },
}))
