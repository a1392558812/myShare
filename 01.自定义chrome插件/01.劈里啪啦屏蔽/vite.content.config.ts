import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// content script 独立构建 dist/content.js（IIFE），由 manifest 注入 B 站页面。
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
      entry: resolve(import.meta.dirname, 'src/content/main.ts'),
      formats: ['iife'],
      name: 'PlplBlockContent',
      fileName: () => 'content.js',
    },
  },
})
