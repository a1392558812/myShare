<template>
  <div class="auxiliary-line-container" @dragenter="handleDragEnter" @dragover="handleDragOver" @drop="handleDrop">
    <canvas :draggable="false" ref="gridCanvas" class="grid-canvas"></canvas>
    <div :draggable="false" v-if="showHorizontalGuide" class="guide-line horizontal highlight" :style="{
      top: `${highlightY}px`,
      height: `${lineWidth + 1}px`,
      background: activeLineColor,
      boxShadow: `0 0 4px ${activeLineColor}`,
    }"></div>
    <div :draggable="false" v-if="showVerticalGuide" class="guide-line vertical highlight" :style="{
      left: `${highlightX}px`,
      width: `${lineWidth + 1}px`,
      background: activeLineColor,
      boxShadow: `0 0 4px ${activeLineColor}`,
    }"></div>

    <template v-for="guide in slotGuides" :key="guide.id">
      <div v-if="guide.ifShow" :draggable="false" class="guide-line" :class="{
        'horizontal': guide.type === 'horizontal',
        'vertical': guide.type === 'vertical',
        'slot-guide': true
      }" :style="{
        ...(guide.type === 'horizontal' ? {
          top: `${guide.position}px`,
          left: 0,
          width: '100%',
          height: `${lineWidth + 1}px`,
          background: guide.color,
          boxShadow: `0 0 4px ${guide.color}`,
        } : {
          left: `${guide.position}px`,
          top: 0,
          height: '100%',
          width: `${lineWidth + 1}px`,
          background: guide.color,
          boxShadow: `0 0 4px ${guide.color}`,
        })
      }"></div>
    </template>
    <slot :adsorption-info="adsorptionInfo"></slot>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick, watch } from 'vue';

const props = defineProps({
  xUnit: {
    type: Number,
    default: 10
  },
  yUnit: {
    type: Number,
    default: 10
  },
  lineColor: {
    type: String,
    default: '#C8C8C8'
  },
  activeLineColor: {
    type: String,
    default: 'rgba(79, 70, 229, 1)'
  },
  specialBorderLineColor: {
    type: String,
    default: 'rgba(200, 200, 200, 0.8)'
  },
  specialCenterLineColor: {
    type: String,
    default: 'rgba(163, 244, 176, 0.8)'
  },
  lineWidth: {
    type: Number,
    default: 1
  },
  adsorptionDistance: {
    type: Number,
    default: 5
  },
  nearbyThreshold: {
    type: Number,
    default: 10
  },
  showGuide: {
    type: Boolean,
    default: true
  },
  showSpecialGuide: {
    type: Boolean,
    default: true
  },
});

const emit = defineEmits(['addSlotItem']);
const showHorizontalGuide = ref(false);
const showVerticalGuide = ref(false);
const highlightX = ref(0);
const highlightY = ref(0);
const gridCanvas = ref(null);
const containerWidth = ref(1000);
const containerHeight = ref(800);
const slotPositions = ref({});
const slotGuides = ref([]);
// 跟踪是否检测到插槽覆盖
const hasSlotOverlap = ref(false);
/** 计算单个坐标轴在网格上的吸附值 */
const calculateAdsorptionPosition = (position, unit, distance) => {
  const remainder = position % unit;
  if (remainder <= distance || remainder >= unit - distance) {
    return remainder <= distance ? position - remainder : position + (unit - remainder);
  }
  return position;
}

/** 普通网格吸附 */
const getNormalGridAdsorption = (positionX, positionY) => {
  const adsorptionX = calculateAdsorptionPosition(positionX, props.xUnit, props.adsorptionDistance);
  const adsorptionY = calculateAdsorptionPosition(positionY, props.yUnit, props.adsorptionDistance);
  return { x: adsorptionX, y: adsorptionY };
};

/** 特殊辅助线吸附（优先级高于普通网格） */
const getSpecialGuideAdsorption = (positionX, positionY) => {
  if (!props.showSpecialGuide) {
    return { x: positionX, y: positionY };
  }

  let adsorptionX = positionX;
  let adsorptionY = positionY;
  // y 轴特殊辅助线吸附
  for (const guide of slotGuides.value) {
    if (guide.ifShow === false) {
      continue;
    }
    if (guide.type === 'horizontal') {
      if (Math.abs(positionY - guide.position) <= props.adsorptionDistance) {
        adsorptionY = guide.position;
        break;
      }
    }
  }
  // x 轴特殊辅助线吸附
  for (const guide of slotGuides.value) {
    if (guide.ifShow === false) {
      continue;
    }
    if (guide.type === 'vertical') {
      if (Math.abs(positionX - guide.position) <= props.adsorptionDistance) {
        adsorptionX = guide.position;
        break;
      }
    }
  }

  return { x: adsorptionX, y: adsorptionY };
};

/** 综合普通网格与特殊辅助线，返回最终吸附位置并更新高亮辅助线 */
const getAdsorptionPosition = (positionX, positionY, showOverlayGuide = true) => {
  let normalX = positionX;
  let normalY = positionY;
  if (props.showGuide && !(showOverlayGuide === false && hasSlotOverlap.value)) {
    ({ x: normalX, y: normalY } = getNormalGridAdsorption(positionX, positionY));
  }

  const { x: specialX, y: specialY } = getSpecialGuideAdsorption(positionX, positionY);
  const adsorptionX = specialX !== positionX ? specialX : normalX;
  const adsorptionY = specialY !== positionY ? specialY : normalY;

  if (props.showGuide && adsorptionX !== positionX) {
    highlightX.value = adsorptionX;
    showVerticalGuide.value = true;
  } else {
    showVerticalGuide.value = false;
  }
  if (props.showGuide && adsorptionY !== positionY) {
    highlightY.value = adsorptionY;
    showHorizontalGuide.value = true;
  } else {
    showHorizontalGuide.value = false;
  }

  return { x: adsorptionX, y: adsorptionY };
}
const resetHighlights = () => {
  showHorizontalGuide.value = false;
  showVerticalGuide.value = false;
}
/** 按当前单位与画布尺寸重绘网格 */
const drawGrid = () => {
  const canvas = gridCanvas.value;
  if (!canvas) {
    return;
  }
  const context = canvas.getContext('2d');
  canvas.width = containerWidth.value;
  canvas.height = containerHeight.value;
  context.clearRect(0, 0, canvas.width, canvas.height);

  context.strokeStyle = props.lineColor;
  context.lineWidth = props.lineWidth;
  context.beginPath();
  for (let lineIndex = 1; lineIndex <= Math.floor(containerHeight.value / props.yUnit); lineIndex++) {
    const gridY = lineIndex * props.yUnit;
    context.moveTo(0, gridY);
    context.lineTo(canvas.width, gridY);
  }
  context.stroke();
  context.beginPath();
  for (let lineIndex = 1; lineIndex <= Math.floor(containerWidth.value / props.xUnit); lineIndex++) {
    const gridX = lineIndex * props.xUnit;
    context.moveTo(gridX, 0);
    context.lineTo(gridX, canvas.height);
  }
  context.stroke();
}
const handleResize = () => {
  const container = document.querySelector('.auxiliary-line-container');
  if (container) {
    containerWidth.value = container.clientWidth;
    containerHeight.value = container.clientHeight;
    nextTick(() => {
      drawGrid();
    });
  }
}
const updateSlotPosition = (elementId, position, size) => {
  slotPositions.value[elementId] = {
    position,
    size
  };
  updateSlotGuides();
};
const removeSlotPosition = (elementId) => {
  delete slotPositions.value[elementId];
  updateSlotGuides();
};
/** 依据所有插槽的位置与尺寸重建特殊辅助线 */
const updateSlotGuides = () => {
  const guides = [];
  Object.entries(slotPositions.value).forEach(([elementId, { position, size }]) => {
    if (!size) {
      return;
    }
    // 上边线
    guides.push({
      id: `${elementId}-top`,
      type: 'horizontal',
      position: position.y,
      source: elementId,
      color: props.specialBorderLineColor,
      ifShow: false
    });
    // 下边线
    guides.push({
      id: `${elementId}-bottom`,
      type: 'horizontal',
      position: position.y + size.height,
      source: elementId,
      color: props.specialBorderLineColor,
      ifShow: false
    });
    // 左边线
    guides.push({
      id: `${elementId}-left`,
      type: 'vertical',
      position: position.x,
      source: elementId,
      color: props.specialBorderLineColor,
      ifShow: false
    });
    // 右边线
    guides.push({
      id: `${elementId}-right`,
      type: 'vertical',
      position: position.x + size.width,
      source: elementId,
      color: props.specialBorderLineColor,
      ifShow: false
    });

    // 中心水平辅助线
    guides.push({
      id: `${elementId}-center-y`,
      type: 'horizontal',
      position: position.y + size.height / 2,
      source: elementId,
      color: props.specialCenterLineColor,
      ifShow: false
    });
    // 中心垂直辅助线
    guides.push({
      id: `${elementId}-center-x`,
      type: 'vertical',
      position: position.x + size.width / 2,
      source: elementId,
      color: props.specialCenterLineColor,
      ifShow: false
    });
  });
  slotGuides.value = guides;
};
const resetSlotGuidesVisibility = () => {
  slotGuides.value.forEach((guide) => {
    guide.ifShow = false;
  });
};
const setSlotGuidesVisibility = (elementId, visible) => {
  slotGuides.value.forEach((guide) => {
    if (guide.source === elementId) {
      guide.ifShow = props.showSpecialGuide && visible;
    }
  });
};
/** 显示拖拽点附近的特殊辅助线（排除拖拽元素自身） */
const showNearbySpecialGuides = (positionX, positionY, threshold = props.nearbyThreshold, draggingElementId = null) => {
  resetSlotGuidesVisibility();

  if (!props.showSpecialGuide) {
    return;
  }
  for (const guide of slotGuides.value) {
    if (draggingElementId && guide.source === draggingElementId) {
      continue;
    }
    if (guide.type === 'vertical' && Math.abs(positionX - guide.position) <= threshold) {
      guide.ifShow = true;
    }
    if (guide.type === 'horizontal' && Math.abs(positionY - guide.position) <= threshold) {
      guide.ifShow = true;
    }
  }
};

/** 返回全部特殊辅助线 */
const getSpecialGuides = () => {
  return slotGuides.value.filter((guide) => guide.type === 'vertical' || guide.type === 'horizontal');
};

/** 通过默认插槽暴露给 PositionedSlot 的吸附能力集合 */
const adsorptionInfo = {
  getAdsorptionPosition,
  getNormalGridAdsorption,
  getSpecialGuideAdsorption,
  resetHighlights,
  updateSlotPosition,
  removeSlotPosition,
  resetSlotGuidesVisibility,
  setSlotGuidesVisibility,
  showNearbySpecialGuides,
  getSpecialGuides,
  /** 设置插槽覆盖状态 */
  setSlotOverlap: (value) => {
    hasSlotOverlap.value = value;
  },
  /** 重置插槽覆盖状态 */
  resetSlotOverlap: () => {
    hasSlotOverlap.value = false;
  },
  xUnit: props.xUnit,
  yUnit: props.yUnit,
  adsorptionDistance: props.adsorptionDistance,
  showGuide: props.showGuide,
  showSpecialGuide: props.showSpecialGuide
};
watch(() => [props.xUnit, props.yUnit, props.lineColor, props.lineWidth, props.showGuide, props.showSpecialGuide], () => {
  nextTick(() => {
    drawGrid();
  });
});
const handleDragEnter = (event) => {
  event.preventDefault();
  event.stopPropagation();
}
const handleDragOver = (event) => {
  event.preventDefault();
  event.stopPropagation();
}
/** 接收拖入的组件数据并计算投放坐标 */
const handleDrop = (event) => {
  event.preventDefault();
  event.stopPropagation();
  const dragData = event.dataTransfer.getData('text/plain');
  if (dragData) {
    try {
      const droppedItem = JSON.parse(dragData);
      const container = event.currentTarget;
      const containerRect = container.getBoundingClientRect();
      const dropX = event.clientX - containerRect.left;
      const dropY = event.clientY - containerRect.top;
      emit('addSlotItem', {
        ...droppedItem,
        dropPosition: { x: dropX, y: dropY }
      });
    } catch (error) {
      console.error('解析拖拽数据失败:', error);
    }
  }
}

onMounted(() => {
  handleResize();
  window.addEventListener('resize', handleResize);
});
onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
});
</script>

<style lang="scss" scoped>
@use './async-demo/static/scss/theme.scss';

.auxiliary-line-container {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: $light-gray;
  border: 1px solid $medium-gray;
  border-radius: $border-radius;

  .grid-canvas {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .guide-line {
    position: absolute;
    pointer-events: none;
    z-index: 10;
  }

  .guide-line.horizontal {
    left: 0;
    width: 100%;
  }

  .guide-line.vertical {
    top: 0;
    height: 100%;
  }
}
</style>