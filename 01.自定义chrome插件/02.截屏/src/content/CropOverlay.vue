<template>
  <div id="__screenshot-overlay" ref="overlayElement">
    <div
      id="__screenshot-selection"
      ref="selectionElement"
      :style="selectionStyle"
    >
      <div
        v-for="direction in HANDLE_DIRECTIONS"
        :key="direction"
        class="ss-handle"
        :data-dir="direction"
      ></div>
      <div id="__screenshot-info">{{ sizeLabel }}</div>
    </div>

    <div
      id="__screenshot-toolbar"
      ref="toolbarElement"
      :style="toolbarStyle"
    >
      <button id="__btn-confirm" type="button" @click="confirmCapture">✔ 截图</button>
      <button id="__btn-cancel" type="button" @click="emit('cancel')">✕ 取消</button>
    </div>
  </div>

  <div v-show="hintVisible" id="__screenshot-hint">拖拽鼠标选择截图区域  ·  ESC 取消</div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { HANDLE_DIRECTIONS, MIN_SELECTION_SIZE, type ResizeDirection } from '@/core/constants'
import type { CaptureConfirmPayload, CropRect } from '@/core/types'

const emit = defineEmits<{
  cancel: []
  confirm: [payload: CaptureConfirmPayload]
}>()

const overlayElement = ref<HTMLElement | null>(null)
const selectionElement = ref<HTMLElement | null>(null)
const toolbarElement = ref<HTMLElement | null>(null)

const rect = reactive<CropRect>({ x: 0, y: 0, width: 0, height: 0 })
const toolbarPosition = reactive({ left: 0, top: 0 })
const selectionVisible = ref(false)
const toolbarVisible = ref(false)
const hintVisible = ref(true)

let isDrawing = false
let isDragging = false
let isResizing = false
let resizeDirection: ResizeDirection = 'se'
let startX = 0
let startY = 0
let dragOffsetX = 0
let dragOffsetY = 0
let resizeSnapshot: CropRect | null = null

const selectionStyle = computed(() => {
  return {
    display: selectionVisible.value ? 'block' : 'none',
    left: `${rect.x}px`,
    top: `${rect.y}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  }
})

const toolbarStyle = computed(() => {
  return {
    display: toolbarVisible.value ? 'flex' : 'none',
    left: `${toolbarPosition.left}px`,
    top: `${toolbarPosition.top}px`,
  }
})

const sizeLabel = computed(() => {
  return `${Math.round(rect.width)} × ${Math.round(rect.height)}`
})

/** 让选区进入可见态，位置与尺寸由响应式样式驱动 */
const applyRect = (): void => {
  selectionVisible.value = true
}

/** 显示工具栏，待 DOM 更新后按选区位置计算坐标 */
const showToolbar = (): void => {
  toolbarVisible.value = true
  nextTick(() => {
    const toolbarHeight = 36
    const margin = 8
    let top = rect.y + rect.height + margin
    if (top + toolbarHeight > window.innerHeight) {
      top = rect.y - toolbarHeight - margin
    }
    let left = rect.x + rect.width - (toolbarElement.value?.offsetWidth ?? 0)
    if (left < 0) {
      left = rect.x
    }
    toolbarPosition.left = left
    toolbarPosition.top = top
  })
}

/** 按拖拽方向缩放选区 */
const applyResize = (clientX: number, clientY: number): void => {
  const snapshot = resizeSnapshot
  if (!snapshot) {
    return
  }
  const deltaX = clientX - startX
  const deltaY = clientY - startY
  let { x, y, width, height } = snapshot

  switch (resizeDirection) {
    case 'nw':
      x += deltaX
      y += deltaY
      width -= deltaX
      height -= deltaY
      break
    case 'n':
      y += deltaY
      height -= deltaY
      break
    case 'ne':
      y += deltaY
      width += deltaX
      height -= deltaY
      break
    case 'e':
      width += deltaX
      break
    case 'se':
      width += deltaX
      height += deltaY
      break
    case 's':
      height += deltaY
      break
    case 'sw':
      x += deltaX
      width -= deltaX
      height += deltaY
      break
    case 'w':
      x += deltaX
      width -= deltaX
      break
    default:
      break
  }

  if (width < MIN_SELECTION_SIZE) {
    if (['nw', 'sw', 'w'].includes(resizeDirection)) {
      x = snapshot.x + snapshot.width - MIN_SELECTION_SIZE
    }
    width = MIN_SELECTION_SIZE
  }
  if (height < MIN_SELECTION_SIZE) {
    if (['nw', 'ne', 'n'].includes(resizeDirection)) {
      y = snapshot.y + snapshot.height - MIN_SELECTION_SIZE
    }
    height = MIN_SELECTION_SIZE
  }

  x = Math.max(0, x)
  y = Math.max(0, y)
  if (x + width > window.innerWidth) {
    width = window.innerWidth - x
  }
  if (y + height > window.innerHeight) {
    height = window.innerHeight - y
  }

  rect.x = x
  rect.y = y
  rect.width = width
  rect.height = height
  applyRect()
}

const onMouseDown = (event: MouseEvent): void => {
  if (event.button !== 0) {
    return
  }
  const target = event.target as HTMLElement
  const overlay = overlayElement.value
  if (!overlay || !overlay.contains(target)) {
    return
  }
  if (target.closest('#__screenshot-toolbar')) {
    return
  }
  if (target.classList.contains('ss-handle')) {
    isResizing = true
    resizeDirection = (target.dataset.dir ?? 'se') as ResizeDirection
    resizeSnapshot = { ...rect }
    startX = event.clientX
    startY = event.clientY
    event.preventDefault()
    event.stopPropagation()
    return
  }
  if (selectionVisible.value && target === selectionElement.value) {
    isDragging = true
    dragOffsetX = event.clientX - rect.x
    dragOffsetY = event.clientY - rect.y
    event.preventDefault()
    event.stopPropagation()
    return
  }
  if (target === overlay) {
    isDrawing = true
    startX = event.clientX
    startY = event.clientY
    rect.x = startX
    rect.y = startY
    rect.width = 0
    rect.height = 0
    selectionVisible.value = false
    toolbarVisible.value = false
    hintVisible.value = false
    event.preventDefault()
    event.stopPropagation()
  }
}

const onMouseMove = (event: MouseEvent): void => {
  if (!overlayElement.value) {
    return
  }
  if (isDrawing) {
    rect.x = Math.min(event.clientX, startX)
    rect.y = Math.min(event.clientY, startY)
    rect.width = Math.abs(event.clientX - startX)
    rect.height = Math.abs(event.clientY - startY)
    applyRect()
    event.preventDefault()
    return
  }
  if (isDragging) {
    let nextX = event.clientX - dragOffsetX
    let nextY = event.clientY - dragOffsetY
    nextX = Math.max(0, Math.min(nextX, window.innerWidth - rect.width))
    nextY = Math.max(0, Math.min(nextY, window.innerHeight - rect.height))
    rect.x = nextX
    rect.y = nextY
    applyRect()
    event.preventDefault()
    return
  }
  if (isResizing) {
    applyResize(event.clientX, event.clientY)
    event.preventDefault()
  }
}

const onMouseUp = (event: MouseEvent): void => {
  if (event.button !== 0 || !overlayElement.value) {
    return
  }
  if (isDrawing) {
    isDrawing = false
    if (rect.width > MIN_SELECTION_SIZE && rect.height > MIN_SELECTION_SIZE) {
      applyRect()
      showToolbar()
    }
    event.preventDefault()
    return
  }
  if (isDragging) {
    isDragging = false
    showToolbar()
    event.preventDefault()
    return
  }
  if (isResizing) {
    isResizing = false
    resizeSnapshot = null
    showToolbar()
    event.preventDefault()
  }
}

/** 确认截图，把选区与像素比交给宿主脚本执行 */
const confirmCapture = (): void => {
  if (rect.width < MIN_SELECTION_SIZE || rect.height < MIN_SELECTION_SIZE) {
    return
  }
  const cropRect: CropRect = {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
  }
  emit('confirm', { cropRect, pixelRatio: window.devicePixelRatio || 1 })
}

const onKeyDown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape') {
    emit('cancel')
  }
  if (event.key === 'Enter') {
    confirmCapture()
  }
}

onMounted(() => {
  document.addEventListener('mousedown', onMouseDown, true)
  document.addEventListener('mousemove', onMouseMove, true)
  document.addEventListener('mouseup', onMouseUp, true)
  document.addEventListener('keydown', onKeyDown, true)
})

onUnmounted(() => {
  document.removeEventListener('mousedown', onMouseDown, true)
  document.removeEventListener('mousemove', onMouseMove, true)
  document.removeEventListener('mouseup', onMouseUp, true)
  document.removeEventListener('keydown', onKeyDown, true)
})
</script>
