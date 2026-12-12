<template>
  <div ref="rootRef" class="affix-root">
    <div v-if="showPlaceholder" class="affix-placeholder" :style="placeholderStyle">
      <slot name="placeholder"></slot>
    </div>
    <div ref="affixRef" class="affix-content" :style="affixStyle">
      <slot />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'

/**
 * Affix 固钉组件（经典 fixed 实现）：监听指定滚动容器，元素到达容器顶部/底部偏移时切换为
 * position: fixed 并贴住容器边缘，由根节点占位维持文档流。
 * @property {String} target - 滚动容器：选择器，默认 window（页面滚动）
 * @property {Number} top - 固定后距容器顶部的偏移（px）
 * @property {Number} bottom - 固定后距容器底部的偏移（px）
 * @property {Boolean} placeholder - 固定时是否渲染等高等宽的透明占位元素，默认 true
 */
const props = defineProps({
  target: { type: String, default: 'window' },
  top: { type: Number, default: 0 },
  bottom: { type: Number, default: 0 },
  placeholder: { type: Boolean, default: true },
})

/**
 * 对外事件：
 * - reach-top：进入顶部固定时触发
 * - reach-bottom：进入底部固定时触发
 * - scroll：未固定状态下滚动时触发
 */
const emit = defineEmits(['reach-top', 'reach-bottom', 'scroll'])

/** 进入/退出 fixed 的滞回缓冲（px），防止临界区反复抖动 */
const HYSTERESIS = 2

const rootRef = ref(null)
const affixRef = ref(null)
const isPinnedTop = ref(false)
const isPinnedBottom = ref(false)
const contentHeight = ref(0)
const affixLeft = ref(0)
const affixWidth = ref('auto')
/** 滚动容器在视口中的上下边界（已收敛到可视范围内） */
const containerTop = ref(0)
const containerBottom = ref(window.innerHeight)

/** 进入 fixed 瞬间的锚点快照：固定期间用这些值推算虚拟位置，避免实时重算 targetRect 引发抖动 */
const anchorRootTop = ref(0)
const anchorRootBottom = ref(0)
const anchorScrollTop = ref(0)

let scrollTarget = null
let scrollHandler = null
let resizeHandler = null
/** rAF 节流标记：一帧内多次 scroll 事件只触发一次 update */
let rafPending = false

/** 是否渲染占位元素：仅固定状态且开启 placeholder 时渲染 */
const showPlaceholder = computed(() => {
  return props.placeholder && (isPinnedTop.value || isPinnedBottom.value)
})

/** 占位元素样式：与固定内容等高等宽，透明占位维持文档流，避免页面跳动 */
const placeholderStyle = computed(() => {
  return { width: '100%', height: `${contentHeight.value}px` }
})

/** 内容样式：固定时贴住容器的顶部/底部，并保持原水平位置与宽度；fixed 期间用锚定的容器边界避免抖动 */
const affixStyle = computed(() => {
  if (!(isPinnedTop.value || isPinnedBottom.value)) {
    return {}
  }
  const fixedStyle = {
    position: 'fixed',
    left: `${affixLeft.value}px`,
    width: typeof affixWidth.value === 'number' ? `${affixWidth.value}px` : affixWidth.value,
    zIndex: 1000,
  }
  if (isPinnedTop.value) {
    fixedStyle.top = `${containerTop.value + props.top}px`
    fixedStyle.bottom = 'auto'
  } else {
    fixedStyle.bottom = `${window.innerHeight - containerBottom.value + props.bottom}px`
    fixedStyle.top = 'auto'
  }
  return fixedStyle
})

/** 读取滚动容器的当前 scrollTop */
const getCurrentScrollTop = () => {
  if (scrollTarget === window) {
    return window.pageYOffset
  }
  return scrollTarget ? scrollTarget.scrollTop : 0
}

const resolveScrollTarget = () => {
  if (!props.target || props.target === 'window') {
    return window
  }
  return document.querySelector(props.target)
}

/**
 * 状态机驱动的固定状态更新：进入与退出使用不同阈值（滞回缓冲），
 * 进入 fixed 的瞬间冻结锚定快照，fixed 期间用快照推算虚拟位置，
 * 避免 targetRect 实时重算引发 fixed 样式每帧跳动。
 */
const updateAffix = () => {
  const rootElement = rootRef.value
  if (!rootElement) {
    return
  }
  const listenTarget = scrollTarget || window
  const rootRect = rootElement.getBoundingClientRect()
  const affixElement = affixRef.value
  contentHeight.value = affixElement ? affixElement.offsetHeight : 0
  affixLeft.value = rootRect.left
  affixWidth.value = rootRect.width

  let liveContainerTop = 0
  let liveContainerBottom = window.innerHeight
  if (listenTarget !== window && listenTarget.getBoundingClientRect) {
    const targetRect = listenTarget.getBoundingClientRect()
    // 容器超出视口时收敛到可视范围，避免固定到视口外
    liveContainerTop = Math.max(targetRect.top, 0)
    liveContainerBottom = Math.min(targetRect.bottom, window.innerHeight)
  }

  // 已固定：检查退出条件（使用滞回缓冲），containerTop/Bottom 维持锚定快照不实时变更
  if (isPinnedTop.value) {
    const scrollDelta = getCurrentScrollTop() - anchorScrollTop.value
    // scrollTop 增大 → 内容视口上移 → 视口坐标减小，所以锚点减去 delta
    const virtualTop = anchorRootTop.value - scrollDelta
    if (virtualTop > liveContainerTop + props.top + HYSTERESIS) {
      isPinnedTop.value = false
      // 退出 fixed 后恢复实时容器边界
      containerTop.value = liveContainerTop
      containerBottom.value = liveContainerBottom
      emit('scroll', { rootRect, containerTop: liveContainerTop, containerBottom: liveContainerBottom })
    }
    return
  }

  if (isPinnedBottom.value) {
    const scrollDelta = getCurrentScrollTop() - anchorScrollTop.value
    const virtualBottom = anchorRootBottom.value - scrollDelta
    if (virtualBottom < liveContainerBottom - props.bottom - HYSTERESIS) {
      isPinnedBottom.value = false
      containerTop.value = liveContainerTop
      containerBottom.value = liveContainerBottom
      emit('scroll', { rootRect, containerTop: liveContainerTop, containerBottom: liveContainerBottom })
    }
    return
  }

  // 非固定：实时计算容器边界，检测进入条件；进入瞬间冻结锚定快照
  containerTop.value = liveContainerTop
  containerBottom.value = liveContainerBottom
  const enterTop = rootRect.top <= liveContainerTop + props.top
  const enterBottom = rootRect.bottom >= liveContainerBottom - props.bottom

  if (enterTop) {
    isPinnedTop.value = true
    anchorRootTop.value = rootRect.top
    anchorRootBottom.value = rootRect.bottom
    anchorScrollTop.value = getCurrentScrollTop()
    emit('reach-top', { rootRect, containerTop: liveContainerTop, containerBottom: liveContainerBottom })
  } else if (enterBottom) {
    isPinnedBottom.value = true
    anchorRootTop.value = rootRect.top
    anchorRootBottom.value = rootRect.bottom
    anchorScrollTop.value = getCurrentScrollTop()
    emit('reach-bottom', { rootRect, containerTop: liveContainerTop, containerBottom: liveContainerBottom })
  } else {
    emit('scroll', { rootRect, containerTop: liveContainerTop, containerBottom: liveContainerBottom })
  }
}

/** rAF 节流包装：同一帧内多次 scroll 事件只触发一次 updateAffix */
const scheduleUpdate = () => {
  if (rafPending) {
    return
  }
  rafPending = true
  requestAnimationFrame(() => {
    rafPending = false
    updateAffix()
  })
}

/** 绑定滚动、窗口尺寸监听，并立即计算一次初始状态 */
const updateListen = () => {
  scrollTarget = resolveScrollTarget()
  scrollHandler = () => {
    scheduleUpdate()
  }
  resizeHandler = () => {
    // resize 时立即更新（不走 rAF 也可，频率低）
    updateAffix()
  }
  // 只有当滚动目标是 window 时才注册 window scroll，避免容器场景下双触发源竞争
  if (scrollTarget === window) {
    window.addEventListener('scroll', scrollHandler, { passive: true })
  } else {
    scrollTarget.addEventListener('scroll', scrollHandler, { passive: true })
  }
  window.addEventListener('resize', resizeHandler)
  updateAffix()
}

/** 解绑全部监听 */
const withdrawListen = () => {
  if (scrollTarget === window) {
    window.removeEventListener('scroll', scrollHandler)
  } else if (scrollTarget) {
    scrollTarget.removeEventListener('scroll', scrollHandler)
  }
  window.removeEventListener('resize', resizeHandler)
  scrollTarget = null
}

onMounted(() => {
  updateListen()
})

onBeforeUnmount(() => {
  withdrawListen()
})

watch(
  () => {
    return [props.target, props.top, props.bottom, props.placeholder]
  },
  () => {
    withdrawListen()
    updateListen()
  }
)
</script>

<style scoped lang="scss">
.affix-root {
  width: 100%;
}

.affix-content {
  width: 100%;
}
</style>
