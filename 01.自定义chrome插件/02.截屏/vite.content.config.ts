import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const toAbsolutePath = (relativePath: string): string => {
  return fileURLToPath(new URL(relativePath, import.meta.url))
}

// content script 独立构建 dist/content.js 与独立样式 dist/content.css，
// 由 manifest.json 的 content_scripts 注入到目标页面。
// emptyOutDir 必须为 false，避免清空主构建（popup）产物。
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
      '@': toAbsolutePath('./src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'chrome110',
    lib: {
      entry: toAbsolutePath('./src/content/main.ts'),
      formats: ['iife'],
      name: 'ScreenshotContent',
      fileName: () => 'content.js',
      cssFileName: 'content',
    },
  },
})
