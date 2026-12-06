import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const toAbsolutePath = (relativePath: string): string => {
  return fileURLToPath(new URL(relativePath, import.meta.url))
}

export default defineConfig({
  base: './',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': toAbsolutePath('./src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome110',
    rollupOptions: {
      input: {
        popup: toAbsolutePath('./popup.html'),
        options: toAbsolutePath('./options.html'),
        manage: toAbsolutePath('./manage.html'),
      },
    },
  },
})
