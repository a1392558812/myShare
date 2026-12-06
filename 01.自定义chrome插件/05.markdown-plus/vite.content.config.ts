import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// content script 独立构建 dist/content.js 与独立样式 dist/content.css，
// 由 manifest.json 的 content_scripts 注入到 .md/.txt 原始文本页。
// emptyOutDir 必须为 false，避免清空主构建（viewer/popup）产物。
export default defineConfig({
  plugins: [vue()],
  // lib 模式不会自动替换 process.env.NODE_ENV，Vue 运行时残留该引用，
  // 注入普通页面后会报 "Uncaught ReferenceError: process is not defined"
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
  },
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
      name: 'MarkdownPlusContent',
      fileName: () => 'content.js',
      cssFileName: 'content',
    },
  },
})
