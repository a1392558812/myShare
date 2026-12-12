<template>
  <div class="flipbook-stage" :class="{ dragging: isDragging }" @mousedown="onMouseDown" @wheel.prevent="onWheel">
    <div class="flipbook-stage-content" :style="contentStyle">
      <div class="book" :style="bookStyle">
        <!-- 左半：上一张纸翻过去后朝上的背面 -->
        <div v-if="leftSheet" class="sheet-half left">
          <div class="page-face back-face">
            <slot v-if="doubleSided" :name="leftSheet.slotKey + '-back'">{{ leftSheet.back }}</slot>
          </div>
        </div>

        <!-- 右半：当前这张纸朝上的正面 -->
        <div v-if="rightSheet" class="sheet-half right">
          <div class="page-face front-face">
            <slot :name="rightSheet.slotKey + '-front'">{{ rightSheet.front }}</slot>
          </div>
        </div>

        <!-- 唯一做 3D 旋转的纸，绕书脊翻转，正反面分别承载翻前与翻后的内容 -->
        <div v-if="flippingSheet" class="flipping-sheet" :style="flippingStyle">
          <div class="page-face front-face">
            <slot :name="flippingSheet.slotKey + '-front'">{{ flippingSheet.front }}</slot>
          </div>
          <div v-if="doubleSided" class="page-face back-face">
            <slot :name="flippingSheet.slotKey + '-back'">{{ flippingSheet.back }}</slot>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'

/** 对外事件：currentPageChange 页码变化，totalPagesChange 总页数变化 */
const emit = defineEmits(['currentPageChange', 'totalPagesChange'])

/**
 * 3D 翻书组件参数
 * pages 内页数据 [{ front, back }]，coverFront/coverBack 封面正反面，
 * backFront/backBack 封底正反面，doubleSided 是否双面显示，
 * width/height 单页尺寸，dragSensitivity 拖拽灵敏度，duration 翻页动画时长（毫秒）
 */
const props = defineProps({
  pages: { type: Array, default: () => [] },
  coverFront: { type: String, default: '封面' },
  coverBack: { type: String, default: '' },
  backFront: { type: String, default: '' },
  backBack: { type: String, default: '封底背面' },
  doubleSided: { type: Boolean, default: true },
  width: { type: Number, default: 420 },
  height: { type: Number, default: 300 },
  dragSensitivity: { type: Number, default: 1.5 },
  duration: { type: Number, default: 300 }
})

/** 已提交的页码，取值 [0, sheetCount]，0 为封面、sheetCount 为封底合上 */
const currentPage = ref(0)
/** 鼠标拖拽进行中 */
const isDragging = ref(false)
/** 松手后的补间动画进行中，期间禁止新的翻页 */
const isAnimating = ref(false)
/** 鼠标按下时的横坐标 */
const startX = ref(0)
/** 方向锁定时的横坐标，作为拖拽进度的基准 */
const lockX = ref(0)
/** 翻页方向：next / prev，null 表示当前无翻动 */
const flipDirection = ref(null)
/** 翻页进度 0-1，0 为起始态、1 为完成态 */
const flipProgress = ref(0)
/** 松手补间动画的定时器句柄 */
let animationTimer = null

/** 纸张总数：封面 + 内页 + 封底，同时也是页码上限 */
const sheetCount = computed(() => {
  return 2 + props.pages.length
})

/** 指示器页码，仅用于对外 emit：拖拽中提前显示目标页，回弹时归位 */
const displayPage = computed(() => {
  if (flipDirection.value === 'next') {
    return Math.min(currentPage.value + 1, sheetCount.value)
  }
  if (flipDirection.value === 'prev') {
    return Math.max(currentPage.value - 1, 0)
  }
  return currentPage.value
})

const contentStyle = computed(() => {
  return {
    width: `${2 * props.width}px`,
    height: `${props.height}px`
  }
})

const bookStyle = computed(() => {
  return {
    width: `${2 * props.width}px`,
    height: `${props.height}px`
  }
})

/** 正在翻动的纸张序号，无翻动时为 -1 */
const flippingSheetIndex = computed(() => {
  if (flipDirection.value === 'next') {
    return currentPage.value
  }
  if (flipDirection.value === 'prev') {
    return currentPage.value - 1
  }
  return -1
})

/**
 * 左半显示的纸张序号。
 * 向前翻时提前露出再上一张的背面，翻动纸转到左侧后会完整盖住它。
 */
const leftSheetIndex = computed(() => {
  return flipDirection.value === 'prev'
    ? currentPage.value - 2
    : currentPage.value - 1
})

/**
 * 右半显示的纸张序号。
 * 向后翻时提前露出下一张的正面，翻动纸离开右侧后它就已经就位。
 */
const rightSheetIndex = computed(() => {
  return flipDirection.value === 'next'
    ? currentPage.value + 1
    : currentPage.value
})

/**
 * 按纸张序号取出正反内容与插槽前缀，越界返回 null
 * @param {Number} sheetIndex 纸张序号，0 为封面、末位为封底
 * @returns {Object|null} { front, back, slotKey }
 */
const sheetAt = (sheetIndex) => {
  if (sheetIndex < 0 || sheetIndex >= sheetCount.value) {
    return null
  }
  if (sheetIndex === 0) {
    return { front: props.coverFront, back: props.coverBack, slotKey: 'cover' }
  }
  if (sheetIndex === sheetCount.value - 1) {
    return { front: props.backFront, back: props.backBack, slotKey: 'back' }
  }
  const pageData = props.pages[sheetIndex - 1]
  return {
    front: pageData?.front ?? '',
    back: pageData?.back ?? '',
    slotKey: `page-${sheetIndex}`
  }
}

const leftSheet = computed(() => {
  return sheetAt(leftSheetIndex.value)
})

const rightSheet = computed(() => {
  return sheetAt(rightSheetIndex.value)
})

const flippingSheet = computed(() => {
  return sheetAt(flippingSheetIndex.value)
})

/** 纸面侧对视线时的最大明暗强度 */
const MAX_SHADING = 0.32

const flippingStyle = computed(() => {
  const angle = flipDirection.value === 'prev'
    ? -180 + 180 * flipProgress.value
    : -180 * flipProgress.value
  const shading = MAX_SHADING * Math.abs(Math.sin(angle * Math.PI / 180))
  return {
    transform: `translateZ(1px) rotateY(${angle}deg)`,
    transition: isDragging.value ? 'none' : `transform ${props.duration}ms`,
    '--flip-shading': shading.toFixed(3)
  }
})

watch([displayPage, sheetCount], ([pageValue, pagesValue], [previousPage, previousTotal]) => {
  if (pageValue !== previousPage) {
    emit('currentPageChange', pageValue)
  }
  if (pagesValue !== previousTotal) {
    emit('totalPagesChange', pagesValue)
  }
}, { immediate: true })

/** 删除内页后把越界的已提交页码钳回上限 */
watch(() => props.pages.length, () => {
  if (currentPage.value > sheetCount.value) {
    currentPage.value = sheetCount.value
  }
})

/** 把数值限制在 [minimum, maximum] 区间 */
const clamp = (value, minimum, maximum) => {
  return Math.max(minimum, Math.min(maximum, value))
}

/** 清空翻动状态并取消未完成的补间动画 */
const clearFlip = () => {
  if (animationTimer !== null) {
    window.clearTimeout(animationTimer)
    animationTimer = null
  }
  isDragging.value = false
  isAnimating.value = false
  flipDirection.value = null
  flipProgress.value = 0
}

/** 按方向建立翻动纸，进度归零 */
const startFlip = (direction) => {
  flipDirection.value = direction
  flipProgress.value = 0
}

/** 提交翻页：更新已提交页码，静态两页在翻动纸消失时接管，视觉零突变 */
const commitFlip = () => {
  if (flipDirection.value === 'next') {
    currentPage.value = Math.min(currentPage.value + 1, sheetCount.value)
  } else if (flipDirection.value === 'prev') {
    currentPage.value = Math.max(currentPage.value - 1, 0)
  }
  clearFlip()
}

/**
 * 把翻动纸补间到目标进度，动画结束后执行收尾
 * @param {Number} targetProgress 目标进度 0-1
 * @param {Function} onComplete 动画结束回调
 */
const animateTo = (targetProgress, onComplete) => {
  if (animationTimer !== null) {
    window.clearTimeout(animationTimer)
  }
  isAnimating.value = true
  flipProgress.value = targetProgress
  animationTimer = window.setTimeout(() => {
    animationTimer = null
    isAnimating.value = false
    onComplete()
  }, props.duration)
}

/**
 * 按钮 / 滚轮触发的完整翻页：先渲染起始态，下一帧再启动补间
 * @param {String} direction next 或 prev
 */
const playFlip = (direction) => {
  if (isAnimating.value || flipDirection.value !== null) {
    return
  }
  if (direction === 'next' && currentPage.value >= sheetCount.value) {
    return
  }
  if (direction === 'prev' && currentPage.value <= 0) {
    return
  }
  startFlip(direction)
  nextTick().then(() => {
    window.requestAnimationFrame(() => {
      animateTo(1, commitFlip)
    })
  })
}

const onMouseDown = (event) => {
  if (event.button !== 0 || isAnimating.value || flipDirection.value !== null) {
    return
  }
  isDragging.value = true
  startX.value = event.clientX
  lockX.value = event.clientX
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', onMouseUp)
}

const onMouseMove = (event) => {
  if (!isDragging.value) {
    return
  }
  const dragDistance = event.clientX - startX.value
  if (flipDirection.value === null) {
    if (dragDistance < -5 && currentPage.value < sheetCount.value) {
      startFlip('next')
      lockX.value = event.clientX
    } else if (dragDistance > 5 && currentPage.value > 0) {
      startFlip('prev')
      lockX.value = event.clientX
    } else {
      return
    }
  }
  const directedDistance = flipDirection.value === 'next'
    ? lockX.value - event.clientX
    : event.clientX - lockX.value
  flipProgress.value = clamp(directedDistance / props.width * props.dragSensitivity, 0, 1)
}

const onMouseUp = () => {
  if (!isDragging.value) {
    return
  }
  isDragging.value = false
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
  if (flipDirection.value === null) {
    return
  }
  const shouldCommit = flipProgress.value > 0.5
  const targetProgress = shouldCommit ? 1 : 0
  if (Math.abs(flipProgress.value - targetProgress) < 0.02) {
    if (shouldCommit) {
      commitFlip()
    } else {
      clearFlip()
    }
    return
  }
  const onComplete = shouldCommit ? commitFlip : clearFlip
  window.requestAnimationFrame(() => {
    animateTo(targetProgress, onComplete)
  })
}

const onWheel = (event) => {
  playFlip(event.deltaY > 0 ? 'next' : 'prev')
}

/** 翻到下一页，已到封底时不再翻动 */
const nextPage = () => {
  playFlip('next')
}

/** 翻到上一页，已在封面时不再翻动 */
const prevPage = () => {
  playFlip('prev')
}

/**
 * 跳转到指定页码，不带动画
 * @param {Number} page 目标页码，自动钳制到 [0, sheetCount]
 */
const goTo = (page) => {
  clearFlip()
  currentPage.value = clamp(page, 0, sheetCount.value)
}

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
  if (animationTimer !== null) {
    window.clearTimeout(animationTimer)
    animationTimer = null
  }
})

/**
 * 对外暴露的翻页控制方法
 * nextPage 下一页，prevPage 上一页，goTo(page) 跳转指定页
 */
defineExpose({
  nextPage,
  prevPage,
  goTo
})
</script>

<style scoped lang="scss">
@use './async-demo/static/scss/theme.scss';

.flipbook-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $spacing-sm;
  user-select: none;
  cursor: grab;

  &.dragging {
    cursor: grabbing;
  }

  .flipbook-stage-content {
    position: relative;
    border-radius: $border-radius;

    .book {
      position: absolute;
      top: 0;
      left: 0;
      perspective: 1100px;
      transform-style: preserve-3d;

      .sheet-half {
        position: absolute;
        top: 0;
        width: 50%;
        height: 100%;
        border-radius: $border-radius;
        box-shadow: $shadow-medium;
        transform: translateZ(0);

        &.left {
          left: 0;
        }

        &.right {
          left: 50%;
        }
      }

      .page-face {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: $spacing-md;
        font-size: 16px;
        border-radius: $border-radius;
      }

      .front-face {
        background: #fff;
        color: $dark-gray;
      }

      .back-face {
        background: lighten($primary-color, 45%);
        color: $secondary-color;
      }

      .flipping-sheet {
        position: absolute;
        top: 0;
        left: 50%;
        width: 50%;
        height: 100%;
        transform-origin: left center;
        transform-style: preserve-3d;
        border-radius: $border-radius;
        box-shadow: $shadow-medium;
        z-index: 5;

        .page-face {
          backface-visibility: hidden;

          &::after {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: inherit;
            pointer-events: none;
            background: linear-gradient(90deg, rgba(0, 0, 0, var(--flip-shading)) 0%, rgba(0, 0, 0, 0) 60%);
          }
        }

        .back-face {
          transform: rotateY(180deg) translateZ(0.6px);
        }
      }
    }
  }
}
</style>
