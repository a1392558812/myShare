<template>
  <div ref="bubbleRef" :style="bubbleStyle">
    <slot>{{ text }}</slot>
    <template v-if="showArrow">
      <!-- 叠两个三角：上层为填充色，下层为边框色 -->
      <div v-if="arrowBorderWidth" :style="arrowBorderStyle"></div>
      <div :style="arrowFillStyle"></div>
    </template>
  </div>
</template>

<script setup>
import { computed, watch, ref, nextTick } from 'vue'

const emit = defineEmits(['updateStyle'])
const bubbleRef = ref(null)

/**
 * Tips 气泡组件属性。
 * @property {String} text - 默认气泡文本，可被默认插槽覆盖
 * @property {String} position - 箭头位置：top / right / bottom / left
 * @property {String} offset - 箭头相对中心点的偏移量
 * @property {Number} arrowSize - 填充箭头尺寸
 * @property {Number} arrowBorderWidth - 箭头边框宽度
 * @property {Number} borderWidth - 气泡边框宽度
 * @property {String} borderColor - 气泡与箭头边框颜色
 * @property {String} backgroundColor - 气泡与填充箭头背景色
 * @property {String} color - 气泡文本颜色
 * @property {String} radius - 气泡圆角
 * @property {String} padding - 气泡内边距
 * @property {Boolean} showArrow - 是否显示箭头
 * @property {Object} customTipsBubbleStyle - 覆盖气泡主体的自定义样式
 */
const props = defineProps({
  text: { type: String, default: '' },
  position: { type: String, default: 'top' },
  offset: { type: String, default: '0px' },
  arrowSize: { type: Number, default: 8 },
  arrowBorderWidth: { type: Number, default: 1 },
  borderWidth: { type: Number, default: 1 },
  borderColor: { type: String, default: '#111827' },
  backgroundColor: { type: String, default: '#ffffff' },
  color: { type: String, default: '#111827' },
  radius: { type: String, default: '8px' },
  padding: { type: String, default: '12px' },
  showArrow: { type: Boolean, default: true },
  customTipsBubbleStyle: {
    type: Object,
    default: () => {
      return {}
    },
  },
})

const bubbleStyle = computed(() => {
  return {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: props.backgroundColor,
    color: props.color,
    padding: props.padding,
    borderRadius: props.radius,
    border: `${props.borderWidth}px solid ${props.borderColor}`,
    ...props.customTipsBubbleStyle,
  }
})

const arrowBorderStyle = ref({})
const arrowFillStyle = ref({})

const baseArrowPlacement = (arrowSize, arrowOffset, arrowPosition) => {
  if (!bubbleRef.value) {
    return {}
  }
  const bubbleRect = bubbleRef.value.getBoundingClientRect()
  const centerTransform = arrowPosition === 'top' || arrowPosition === 'bottom'
    ? `translateX(calc(${bubbleRect.width ? `${bubbleRect.width / 2}px` : '-50%'}))`
    : `translateY(calc(${bubbleRect.height ? `${bubbleRect.height / 2}px` : '-50%'}))`
  const commonArrowStyle = {
    position: 'absolute',
    width: 0,
    height: 0,
    pointerEvents: 'none',
  }
  switch (arrowPosition) {
    case 'top':
      return {
        ...commonArrowStyle,
        left: arrowOffset,
        transform: centerTransform,
        top: `-${arrowSize}px`,
      }
    case 'bottom':
      return {
        ...commonArrowStyle,
        left: arrowOffset,
        transform: centerTransform,
        bottom: `-${arrowSize}px`,
      }
    case 'left':
      return {
        ...commonArrowStyle,
        top: arrowOffset,
        transform: centerTransform,
        left: `-${arrowSize}px`,
      }
    case 'right':
      return {
        ...commonArrowStyle,
        top: arrowOffset,
        transform: centerTransform,
        right: `-${arrowSize}px`,
      }
    default:
      return commonArrowStyle
  }
}

const createArrowBorderStyle = () => {
  const borderArrowSize = props.arrowSize + props.arrowBorderWidth
  const baseArrowStyle = baseArrowPlacement(
    borderArrowSize,
    `calc(-${borderArrowSize}px + ${props.offset})`,
    props.position,
  )
  switch (props.position) {
    case 'top':
      return {
        ...baseArrowStyle,
        borderLeft: `${borderArrowSize}px solid transparent`,
        borderRight: `${borderArrowSize}px solid transparent`,
        borderBottom: `${borderArrowSize}px solid ${props.borderColor}`,
      }
    case 'bottom':
      return {
        ...baseArrowStyle,
        borderLeft: `${borderArrowSize}px solid transparent`,
        borderRight: `${borderArrowSize}px solid transparent`,
        borderTop: `${borderArrowSize}px solid ${props.borderColor}`,
      }
    case 'left':
      return {
        ...baseArrowStyle,
        borderTop: `${borderArrowSize}px solid transparent`,
        borderBottom: `${borderArrowSize}px solid transparent`,
        borderRight: `${borderArrowSize}px solid ${props.borderColor}`,
      }
    case 'right':
      return {
        ...baseArrowStyle,
        borderTop: `${borderArrowSize}px solid transparent`,
        borderBottom: `${borderArrowSize}px solid transparent`,
        borderLeft: `${borderArrowSize}px solid ${props.borderColor}`,
      }
    default:
      return baseArrowStyle
  }
}

const createArrowFillStyle = () => {
  const fillArrowSize = props.arrowSize
  const baseArrowStyle = baseArrowPlacement(
    fillArrowSize,
    `calc(-${props.arrowSize + props.arrowBorderWidth}px + ${props.arrowBorderWidth}px + ${props.offset})`,
    props.position,
  )
  switch (props.position) {
    case 'top':
      return {
        ...baseArrowStyle,
        borderLeft: `${fillArrowSize}px solid transparent`,
        borderRight: `${fillArrowSize}px solid transparent`,
        borderBottom: `${fillArrowSize}px solid ${props.backgroundColor}`,
      }
    case 'bottom':
      return {
        ...baseArrowStyle,
        borderLeft: `${fillArrowSize}px solid transparent`,
        borderRight: `${fillArrowSize}px solid transparent`,
        borderTop: `${fillArrowSize}px solid ${props.backgroundColor}`,
      }
    case 'left':
      return {
        ...baseArrowStyle,
        borderTop: `${fillArrowSize}px solid transparent`,
        borderBottom: `${fillArrowSize}px solid transparent`,
        borderRight: `${fillArrowSize}px solid ${props.backgroundColor}`,
      }
    case 'right':
      return {
        ...baseArrowStyle,
        borderTop: `${fillArrowSize}px solid transparent`,
        borderBottom: `${fillArrowSize}px solid transparent`,
        borderLeft: `${fillArrowSize}px solid ${props.backgroundColor}`,
      }
    default:
      return baseArrowStyle
  }
}

watch(props, () => {
  nextTick(() => {
    arrowBorderStyle.value = createArrowBorderStyle()
    arrowFillStyle.value = createArrowFillStyle()
    emit('updateStyle', {
      bubbleStyle: bubbleStyle.value,
      arrowBorderStyle: arrowBorderStyle.value,
      arrowFillStyle: arrowFillStyle.value,
    })
  })
}, {
  immediate: true,
})
</script>