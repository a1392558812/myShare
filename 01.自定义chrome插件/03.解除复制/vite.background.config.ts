import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// MV3 Service Worker 引用固定文件名，且不能清空此前生成的 Popup 与 Content 产物。
export default defineConfig({
  publicDir: false,
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'chrome110',
    lib: {
      entry: resolve(import.meta.dirname, 'src/background/main.ts'),
      formats: ['iife'],
      name: 'UnblockCopyBackground',
      fileName: () => {
        return 'background.js'
      },
    },
  },
})
