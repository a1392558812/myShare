<template>
  <div class="popup">
    <header class="popup__header">
      <span class="popup__icon">📸</span>
      <h1 class="popup__title">截屏工具</h1>
    </header>

    <div class="popup__content">
      <button class="action action--primary" type="button" @click="handleFullscreen">
        <span class="action__emoji">🖥️</span>
        <span class="action__label">
          <span class="action__main">全屏截图</span>
          <span class="action__sub">截取当前可视区域</span>
        </span>
      </button>

      <button class="action action--secondary" type="button" @click="handleCrop">
        <span class="action__emoji">✂️</span>
        <span class="action__label">
          <span class="action__main">区域截图</span>
          <span class="action__sub">拖拽选择裁切范围</span>
        </span>
      </button>

      <div class="popup__divider"></div>

      <ul class="popup__tips">
        <li>· 全屏：直接截取可视区</li>
        <li>· 区域：拖拽框选 · 可拖动和缩放</li>
        <li>· 按 ESC 取消操作</li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { captureFullScreen, startCropMode } from '@/core/capture'

const handleFullscreen = (): void => {
  captureFullScreen()
    .catch((error: unknown) => {
      console.error('全屏截图失败:', error)
    })
    .finally(() => {
      window.close()
    })
}

const handleCrop = (): void => {
  startCropMode()
    .catch((error: unknown) => {
      console.error('区域截图启动失败:', error)
    })
    .finally(() => {
      window.close()
    })
}
</script>
