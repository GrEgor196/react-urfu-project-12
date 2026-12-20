import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.js'

export default mergeConfig(viteConfig, defineConfig({
  test: {
    exclude: [...configDefaults.exclude, '**/*.browser.test.jsx'],
    environment: 'jsdom',
    setupFiles: ['./__tests__/setup.js'],
    restoreMocks: true,
  },
}))
