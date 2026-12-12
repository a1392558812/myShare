<template>
  <div ref="rootRef" class="marquee-root">
    <div ref="trackRef" class="marquee-track" :style="trackStyle">
      <div v-for="segmentIndex in segmentCount" :key="segmentIndex" class="marquee-segment">
        <slot :index="segmentIndex" :segmentCount="segmentCount" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'

const props = defineProps({
  // 是否自动用内容重复铺满容器的空白
  autoFill: { type: Boolean, default: true },
  // 速度（像素/秒），为 0 时暂停
  speed: { type: Number, default: 60 },
  // 方向：rtl(右到左)、ltr(左到右)、ttb(上到下)、btt(下到上)
  direction: { type: String, default: 'rtl' },
})

/** 根容器引用，用于测量容器主轴长度 */
const rootRef = ref(null)
/** 轨道引用，用于定位首段内容并测量其尺寸 */
const trackRef = ref(null)

/** 当前渲染的内容段数量 */
const segmentCount = ref(1)
/** 滚动主轴：horizontal 水平 / vertical 垂直 */
const axis = computed(() => {
  return (props.direction === 'ttb' || props.direction === 'btt') ? 'vertical' : 'horizontal'
})
/** 是否为水平滚动 */
const isHorizontal = computed(() => {
  return axis.value === 'horizontal'
})

/** requestAnimationFrame 句柄 */
let rafId = null
/** 上一帧时间戳（ms），用于计算帧间隔 */
let lastTimestamp = 0
/** 当前主轴平移值（px） */
let translate = 0
/** 单段内容的主轴长度（px） */
let baseLength = 0
/** 容器的主轴长度（px） */
let containerMainLength = 0

/** 轨道行内样式，transform 由动画帧实时更新 */
const trackStyle = ref({})

/** 测量容器与首段内容的主轴尺寸，写入 baseLength / containerMainLength */
const measure = () => {
  const root = rootRef.value
  const firstSegment = trackRef.value?.querySelector('.marquee-segment')
  if (!root || !firstSegment) {
    return
  }
  const rootRect = root.getBoundingClientRect()
  const segmentRect = firstSegment.getBoundingClientRect()
  baseLength = isHorizontal.value ? segmentRect.width : segmentRect.height
  containerMainLength = isHorizontal.value ? rootRect.width : rootRect.height
}

/** 根据容器与内容尺寸计算需要重复的段数，保证循环无缝 */
const fillSegments = () => {
  if (!props.autoFill) {
    segmentCount.value = 1
    return
  }
  measure()
  if (baseLength <= 0) {
    segmentCount.value = 1
    return
  }
  // 至少填满容器主轴长度，再加 1 段以保证循环无缝
  const need = Math.max(2, Math.ceil(containerMainLength / baseLength) + 1)
  segmentCount.value = need
}

/** 根据当前平移值更新轨道的 transform 样式 */
const updateTransform = () => {
  const translateX = isHorizontal.value ? translate : 0
  const translateY = isHorizontal.value ? 0 : translate
  trackStyle.value = {
    display: 'flex',
    flexDirection: isHorizontal.value ? 'row' : 'column',
    transform: `translate3d(${translateX}px, ${translateY}px, 0)`,
    willChange: 'transform',
    pointerEvents: 'none',
  }
}

/** 逐帧推进滚动位移并在越过边界时回绕，保证循环播放 */
const tick = (timestamp) => {
  if (lastTimestamp === 0) {
    lastTimestamp = timestamp
  }
  const deltaTime = (timestamp - lastTimestamp) / 1000
  lastTimestamp = timestamp
  if (props.speed > 0 && baseLength > 0) {
    const moveDirection = props.direction
    const moveSpeed = props.speed
    const wrapLength = props.autoFill ? baseLength : (containerMainLength + baseLength)
    if (isHorizontal.value) {
      translate += (moveDirection === 'rtl' ? -moveSpeed : +moveSpeed) * deltaTime
      if (props.autoFill) {
        if (moveDirection === 'rtl') {
          if (translate <= -baseLength) {
            translate += baseLength
          }
        } else {
          // ltr
          if (translate >= 0) {
            translate -= baseLength
          }
        }
      } else {
        if (moveDirection === 'rtl') {
          if (translate <= -baseLength) {
            translate += wrapLength
          }
        } else {
          // ltr
          if (translate >= containerMainLength) {
            translate -= wrapLength
          }
        }
      }
    } else {
      translate += (moveDirection === 'btt' ? -moveSpeed : +moveSpeed) * deltaTime
      if (props.autoFill) {
        if (moveDirection === 'btt') {
          if (translate <= -baseLength) {
            translate += baseLength
          }
        } else {
          // ttb
          if (translate >= 0) {
            translate -= baseLength
          }
        }
      } else {
        if (moveDirection === 'btt') {
          if (translate <= -baseLength) {
            translate += wrapLength
          }
        } else {
          // ttb
          if (translate >= containerMainLength) {
            translate -= wrapLength
          }
        }
      }
    }
  }
  updateTransform()
  rafId = requestAnimationFrame(tick)
}

/** 重新测量并初始化位移，启动逐帧动画 */
const start = () => {
  cancel()
  nextTick(() => {
    fillSegments()
    measure()

    if (isHorizontal.value) {
      if (props.direction === 'rtl') {
        // 从右到左：从右边缘开始
        translate = containerMainLength - baseLength
      } else {
        // ltr：autoFill 开启时，为避免左侧出现空白，预置一个段在左侧
        translate = props.autoFill ? -baseLength : 0
      }
    } else {
      if (props.direction === 'btt') {
        // 从下到上：从下边缘开始
        translate = containerMainLength - baseLength
      } else {
        // ttb：autoFill 开启时，为避免上侧出现空白，预置一个段在上侧
        translate = props.autoFill ? -baseLength : 0
      }
    }
    updateTransform()
    lastTimestamp = 0
    rafId = requestAnimationFrame(tick)
  })
}

/** 停止逐帧动画并清理句柄 */
const cancel = () => {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

onMounted(() => {
  start()
  window.addEventListener('resize', start)
})

onBeforeUnmount(() => {
  cancel()
  window.removeEventListener('resize', start)
})

watch(() => [props.autoFill, props.speed, props.direction], () => {
  start()
})
</script>

<style scoped lang="scss">
.marquee-root {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;

  .marquee-track {
    position: absolute;
    top: 0;
    left: 0;

    .marquee-segment {
      flex: 0 0 auto;
    }
  }
}
</style>
