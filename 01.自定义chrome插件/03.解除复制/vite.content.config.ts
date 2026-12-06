import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// Content Script 作为经典脚本注入，必须独立构建为固定文件名的 IIFE。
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
      entry: resolve(import.meta.dirname, 'src/content/main.ts'),
      formats: ['iife'],
      name: 'UnblockCopyContent',
      fileName: () => {
        return 'content.js'
      },
    },
  },
})
