import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

const toAbsolutePath = (relativePath: string): string => {
  return fileURLToPath(new URL(relativePath, import.meta.url))
}

// service worker 独立构建 dist/background.js，不引入 Vue，
// emptyOutDir 为 false，避免清空 popup / content 的构建产物。
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'chrome110',
    lib: {
      entry: toAbsolutePath('./src/background/main.ts'),
      formats: ['iife'],
      name: 'ScreenshotBackground',
      fileName: () => 'background.js',
    },
  },
})
