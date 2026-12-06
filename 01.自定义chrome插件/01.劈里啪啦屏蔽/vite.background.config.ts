import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// service worker 独立构建 dist/background.js（IIFE），避免携带 Vue 运行时。
// emptyOutDir 必须为 false，避免清空主构建（popup / options）产物。
export default defineConfig({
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
      name: 'PlplBlockBackground',
      fileName: () => 'background.js',
    },
  },
})
