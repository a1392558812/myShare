import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// 以 world: "MAIN" 注入页面主世界，输出固定文件名 timer-guard.js。
// 不能清空此前生成的 Popup、Content 与 Background 产物。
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
      entry: resolve(import.meta.dirname, 'src/content/timer-guard.ts'),
      formats: ['iife'],
      name: 'UnblockCopyTimerGuard',
      fileName: () => {
        return 'timer-guard.js'
      },
    },
  },
})
