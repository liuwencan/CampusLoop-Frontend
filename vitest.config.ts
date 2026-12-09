import { mergeConfig, defineConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig({ command: 'serve', mode: 'test' }),
  defineConfig({ test: { environment: 'jsdom', clearMocks: true, restoreMocks: true } }),
)
