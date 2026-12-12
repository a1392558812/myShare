<template>
  <div ref="paneRef" class="pane-content" :style="wrapStyle">
    <slot :size="size" :isDragging="isDragging"></slot>
    <div v-if="showSplitter" class="drag-bar" :style="computedDragBarStyle" @mousedown="startDragging"
      :class="{ 'dragging': isDragging }"></div>
  </div>
</template>

<script setup>
import { inject, onMounted, onUnmounted, ref, computed } from 'vue'

/**
 * Pane 窗格：向 Allotment 注册自身、承载尺寸，并提供拖拽分隔条
 * @property {Number} minSize 该窗格最小尺寸，未传时取容器级 minSize
 * @property {Number} maxSize 该窗格最大尺寸，未传时取容器级 maxSize
 */
const props = defineProps({
  maxSize: { type: Number },
  minSize: { type: Number },
})

const allotment = inject('allotment')
const paneRef = ref(null)

const currentId = Symbol('allotment-pane')
const isDragging = ref(false)
const startPosition = ref(0)
const startSize = ref(0)
const wrapStyle = ref({})
const size = ref(0)

/** 分隔条样式：按方向切换尺寸与光标，拖拽中叠加激活态样式 */
const computedDragBarStyle = computed(() => {
  const baseStyle = isVertical.value
    ? { right: 0, bottom: 0, top: 'auto', width: '100%', height: '4px', cursor: 'ns-resize' }
    : { right: 0, top: 0, width: '4px', height: '100%', cursor: 'ew-resize' }
  Object.assign(baseStyle, allotment.dragBarStyle.value)
  if (isDragging.value) {
    Object.assign(baseStyle, allotment.activeDragBarStyle.value)
  }
  return baseStyle
})

/** 当前容器是否垂直排列 */
const isVertical = computed(() => {
  return allotment?.vertical?.value || false
})

/** 最后一个窗格不渲染分隔条 */
const showSplitter = computed(() => {
  return (allotment.panes.value.length - 1) !== allotment.panes.value.findIndex((pane) => pane.id === currentId)
})

/** 记录拖拽起点并绑定全局鼠标事件 */
const startDragging = (event) => {
  event.preventDefault()
  isDragging.value = true
  startPosition.value = isVertical.value ? event.clientY : event.clientX
  const paneElement = event.target.closest('.pane-content')
  if (paneElement) {
    startSize.value = isVertical.value ? paneElement.offsetHeight : paneElement.offsetWidth
  }
  document.addEventListener('mousemove', handleDragging)
  document.addEventListener('mouseup', stopDragging)
  document.body.style.userSelect = 'none'
  document.body.style.cursor = isVertical.value ? 'ns-resize' : 'ew-resize'
  allotment.startDragging({ id: currentId })
}

/** 按鼠标位移调整窗格尺寸，尺寸边界回退到容器级配置 */
const handleDragging = (event) => {
  if (!isDragging.value) {
    return
  }
  const delta = isVertical.value
    ? event.clientY - startPosition.value
    : event.clientX - startPosition.value
  const minSize = props.minSize ?? allotment.minSize.value
  const maxSize = props.maxSize ?? allotment.maxSize.value
  const boundedSize = Math.min(Math.max(startSize.value + delta, minSize), maxSize)
  allotment.handleDragging({ id: currentId })
  allotment.updatePaneSize(currentId, boundedSize)
}

/** 供容器调用：同步更新尺寸状态与 DOM 行内样式 */
const setSize = (newSize) => {
  setPaneSize(newSize)
  const dimension = isVertical.value ? 'height' : 'width'
  wrapStyle.value = { [dimension]: `${newSize}px` }
}

/** 更新对外暴露的 size 值 */
const setPaneSize = (newSize) => {
  size.value = newSize
}

/** 结束拖拽，解绑事件并恢复光标 */
const stopDragging = () => {
  isDragging.value = false
  document.removeEventListener('mousemove', handleDragging)
  document.removeEventListener('mouseup', stopDragging)
  document.body.style.userSelect = ''
  document.body.style.cursor = ''
  allotment.stopDragging({ id: currentId })
}

onMounted(() => {
  if (allotment) {
    // 等同一容器下所有 Pane 挂载完成后再注册，保证首次分配基于完整窗格列表
    setTimeout(() => {
      allotment.registerPane({
        id: currentId,
        maxSize: props.maxSize,
        minSize: props.minSize,
        paneRef: paneRef.value,
        size,
        setSize,
        setPaneSize,
      })
    }, 0)
  }
})

onUnmounted(() => {
  if (allotment) {
    allotment.unregisterPane({ id: currentId })
  }
  document.removeEventListener('mousemove', handleDragging)
  document.removeEventListener('mouseup', stopDragging)
})
</script>

<style lang="scss" scoped>
.pane-content {
  position: relative;
  height: 100%;
  width: 100%;
  overflow: hidden;

  .drag-bar {
    position: absolute;
    background-color: rgba(52, 152, 219, 0.1);
    box-shadow: 0 0 5px rgba(52, 152, 219, 0.1);

    &:hover {
      box-shadow: 0 0 5px rgba(52, 152, 219, 0.3);
      background-color: rgba(52, 152, 219, 0.3);
    }

    &.dragging {
      box-shadow: 0 0 5px rgba(52, 152, 219, 0.5);
      background-color: rgba(52, 152, 219, 0.5);
    }
  }
}
</style>
