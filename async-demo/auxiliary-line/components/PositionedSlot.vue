<template>
  <div :id="elementId" ref="slotRef" class="positioned-slot" @mousedown="handleMouseDown" :style="{
    transform: isDragging ? `translate(${currentAdsorption.x}px, ${currentAdsorption.y}px)` : `translate(${position.x}px, ${position.y}px)`,
    zIndex: zIndex
  }">
    <slot :element-id="elementId"></slot>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue';

const props = defineProps({
  elementId: {
    type: String,
    required: true
  },
  zIndex: {
    type: Number,
    default: 1
  },
  initialPosition: {
    type: Object,
    default: () => ({ x: 0, y: 0 })
  },
  adsorptionInfo: {
    type: Object,
    required: true
  },
  nearbyThreshold: {
    type: Number,
    default: 10
  },
  showOverlayGuide: {
    type: Boolean,
    default: true
  }
});

const emit = defineEmits(['dragStart', 'dragMove', 'dragEnd', 'nearbySlotDetected', 'slotOverlapped']);

const isDragging = ref(false);
const mouseStart = ref({ x: 0, y: 0 });
const position = ref({ ...props.initialPosition });
const currentPos = ref({ ...props.initialPosition });
const slotRef = ref(null);

const currentAdsorption = computed(() => {
  if (props.adsorptionInfo && props.adsorptionInfo.getAdsorptionPosition) {
    return props.adsorptionInfo.getAdsorptionPosition(currentPos.value.x, currentPos.value.y, props.showOverlayGuide);
  }
  return { ...currentPos.value };
})
/** 计算两个矩形之间的最短间隙，重叠时返回 0 */
const calculateDistance = (sourceRect, targetRect) => {
  const overlapX = !(sourceRect.right < targetRect.left || sourceRect.left > targetRect.right);
  const overlapY = !(sourceRect.bottom < targetRect.top || sourceRect.top > targetRect.bottom);
  if (overlapX && overlapY) {
    return 0;
  }
  let deltaX = 0;
  let deltaY = 0;
  if (sourceRect.right < targetRect.left) {
    deltaX = targetRect.left - sourceRect.right;
  } else if (sourceRect.left > targetRect.right) {
    deltaX = sourceRect.left - targetRect.right;
  }
  if (sourceRect.bottom < targetRect.top) {
    deltaY = targetRect.top - sourceRect.bottom;
  } else if (sourceRect.top > targetRect.bottom) {
    deltaY = sourceRect.top - targetRect.bottom;
  }
  return Math.sqrt(deltaX * deltaX + deltaY * deltaY);
};

/** 判定当前元素相对目标元素的方位 */
const determineDirection = (sourceRect, targetRect) => {
  const directions = [];
  if (sourceRect.right <= targetRect.left && Math.abs(targetRect.left - sourceRect.right) < props.nearbyThreshold) {
    directions.push('left');
  } else if (sourceRect.left >= targetRect.right && Math.abs(sourceRect.left - targetRect.right) < props.nearbyThreshold) {
    directions.push('right');
  }
  if (sourceRect.bottom <= targetRect.top && Math.abs(targetRect.top - sourceRect.bottom) < props.nearbyThreshold) {
    directions.push('top');
  } else if (sourceRect.top >= targetRect.bottom && Math.abs(sourceRect.top - targetRect.bottom) < props.nearbyThreshold) {
    directions.push('bottom');
  }
  if (directions.length === 0) {
    const sourceCenter = { x: sourceRect.left + sourceRect.width / 2, y: sourceRect.top + sourceRect.height / 2 };
    const targetCenter = { x: targetRect.left + targetRect.width / 2, y: targetRect.top + targetRect.height / 2 };
    const deltaX = targetCenter.x - sourceCenter.x;
    const deltaY = targetCenter.y - sourceCenter.y;
    if (deltaX > 0) {
      directions.push('right');
    }
    if (deltaX < 0) {
      directions.push('left');
    }
    if (deltaY > 0) {
      directions.push('bottom');
    }
    if (deltaY < 0) {
      directions.push('top');
    }
  }
  return directions;
};

/** 收集与其他插槽的重叠信息，并广播附近插槽事件 */
const detectNearbySlots = () => {
  const currentRect = slotRef.value.getBoundingClientRect();
  const allSlots = Array.from(document.querySelectorAll('.positioned-slot'));
  const allOtherSlots = allSlots.filter((element) => element !== slotRef.value);

  const overlappedSlots = [];
  const nearbySlots = [];

  allOtherSlots.forEach((slotElement) => {
    const slotRect = slotElement.getBoundingClientRect();
    const distance = calculateDistance(currentRect, slotRect);
    if (distance === 0) {
      overlappedSlots.push({
        sourceId: props.elementId,
        targetElementId: slotElement.getAttribute('id'),
        targetSlot: slotElement,
        overlapArea: {
          x: Math.max(currentRect.left, slotRect.left),
          y: Math.max(currentRect.top, slotRect.top),
          width: Math.min(currentRect.right, slotRect.right) - Math.max(currentRect.left, slotRect.left),
          height: Math.min(currentRect.bottom, slotRect.bottom) - Math.max(currentRect.top, slotRect.top)
        }
      });
    } else if (distance < props.nearbyThreshold) {
      const direction = determineDirection(currentRect, slotRect);
      nearbySlots.push({
        sourceId: props.elementId,
        targetSlot: slotElement,
        distance,
        direction,
        x: currentAdsorption.value.x,
        y: currentAdsorption.value.y
      });
    }
  });
  nearbySlots.forEach((slotInfo) => {
    emit('nearbySlotDetected', slotInfo);
  });
  return overlappedSlots;
};

const handleMouseDown = (event) => {
  event.stopPropagation();
  isDragging.value = true;
  mouseStart.value = {
    x: event.clientX,
    y: event.clientY
  };
  currentPos.value = { ...position.value };
  document.addEventListener('mousemove', handleMouseMove);
  document.addEventListener('mouseup', handleMouseUp);
  if (props.adsorptionInfo && props.adsorptionInfo.resetSlotGuidesVisibility) {
    props.adsorptionInfo.resetSlotGuidesVisibility();
  }
  emit('dragStart', {
    elementId: props.elementId,
    x: position.value.x,
    y: position.value.y
  });
}

/** 拖拽过程中更新位置、辅助线可见性与重叠状态 */
const handleMouseMove = (event) => {
  if (!isDragging.value) {
    return;
  }
  const deltaX = event.clientX - mouseStart.value.x;
  const deltaY = event.clientY - mouseStart.value.y;
  currentPos.value = {
    x: position.value.x + deltaX,
    y: position.value.y + deltaY
  };
  emit('dragMove', {
    elementId: props.elementId,
    x: currentPos.value.x,
    y: currentPos.value.y,
    adsorptionX: currentAdsorption.value.x,
    adsorptionY: currentAdsorption.value.y
  });
  if (props.adsorptionInfo && props.adsorptionInfo.showNearbySpecialGuides) {
    props.adsorptionInfo.showNearbySpecialGuides(currentPos.value.x, currentPos.value.y, props.nearbyThreshold, props.elementId);
  }
  const currentRect = slotRef.value.getBoundingClientRect();
  const allSlots = Array.from(document.querySelectorAll('.positioned-slot'));
  const allOtherSlots = allSlots.filter((element) => element !== slotRef.value);
  allOtherSlots.forEach((slotElement) => {
    const slotElementId = slotElement.getAttribute('id');
    const slotRect = slotElement.getBoundingClientRect();
    const distance = calculateDistance(currentRect, slotRect);
    if (distance < props.nearbyThreshold) {
      if (props.adsorptionInfo && props.adsorptionInfo.setSlotGuidesVisibility) {
        props.adsorptionInfo.setSlotGuidesVisibility(slotElementId, true);
      }
    }
  });
  const overlappedSlots = detectNearbySlots();
  if (overlappedSlots.length > 0) {
    const overlapData = {
      sourceId: props.elementId,
      overlappedSlots,
      position: {
        x: position.value.x,
        y: position.value.y
      }
    };
    emit('slotOverlapped', overlapData);
    if (props.adsorptionInfo && !props.showOverlayGuide) {
      props.adsorptionInfo.setSlotOverlap(true);
    }
  } else if (props.adsorptionInfo && !props.showOverlayGuide) {
    props.adsorptionInfo.resetSlotOverlap();
  }
}

/** 将当前插槽的位置与尺寸同步给画布辅助线系统 */
const updatePositionInfo = () => {
  if (!props.adsorptionInfo || !props.adsorptionInfo.updateSlotPosition || !slotRef.value) {
    return;
  }
  const slotRect = slotRef.value.getBoundingClientRect();
  const size = {
    width: slotRect.width,
    height: slotRect.height
  };
  props.adsorptionInfo.updateSlotPosition(props.elementId, position.value, size);
};

/** 松开鼠标时提交吸附后的最终位置并广播 dragEnd */
const handleMouseUp = () => {
  if (!isDragging.value) {
    return;
  }
  position.value = {
    x: currentAdsorption.value.x,
    y: currentAdsorption.value.y
  };
  isDragging.value = false;
  document.removeEventListener('mousemove', handleMouseMove);
  document.removeEventListener('mouseup', handleMouseUp);
  if (props.adsorptionInfo && props.adsorptionInfo.resetHighlights) {
    props.adsorptionInfo.resetHighlights();
  }
  if (props.adsorptionInfo && props.adsorptionInfo.resetSlotGuidesVisibility) {
    props.adsorptionInfo.resetSlotGuidesVisibility();
  }
  updatePositionInfo();
  emit('dragEnd', {
    elementId: props.elementId,
    x: position.value.x,
    y: position.value.y,
  });
};

onMounted(() => {
  nextTick(() => {
    updatePositionInfo();
  });
});

onUnmounted(() => {
  if (props.adsorptionInfo && props.adsorptionInfo.removeSlotPosition) {
    props.adsorptionInfo.removeSlotPosition(props.elementId);
  }
});

defineExpose({
  /** 读取当前插槽位置快照 */
  getCurrentPosition() {
    return { ...position.value };
  },
  /** 设置插槽位置并同步辅助线 */
  setPosition(newPosition) {
    position.value = { ...newPosition };
    updatePositionInfo();
  },
  /** 恢复插槽到初始位置并同步辅助线 */
  resetPosition() {
    position.value = { ...props.initialPosition };
    updatePositionInfo();
  }
});

</script>

<style lang="scss" scoped>
.positioned-slot {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: top left;
  transition: transform 0.05s ease;
  cursor: move;

  &>* {
    cursor: inherit;
  }
}
</style>