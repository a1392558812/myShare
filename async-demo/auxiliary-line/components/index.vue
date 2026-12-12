<template>
  <CanvasComponent :x-unit="xUnit" :y-unit="yUnit" :line-color="lineColor" :active-line-color="activeLineColor"
    :special-border-line-color="specialBorderLineColor" :special-center-line-color="specialCenterLineColor"
    :line-width="lineWidth" :adsorption-distance="adsorptionDistance" :show-overlay-guide="showOverlayGuide"
    :nearby-threshold="nearbyThreshold" :show-guide="showGuide" :show-special-guide="showSpecialGuide"
    @add-slot-item="emit('addSlotItem', $event)">
    <template #default="{ adsorptionInfo }">
      <PositionedSlot v-for="(slotItem, index) in slotItems" :key="slotItem.id" :element-id="slotItem.id"
        :initial-position="slotItem.initialPosition" :show-overlay-guide="showOverlayGuide"
        :adsorption-info="adsorptionInfo" :z-index="slotItem.zIndex" :nearby-threshold="nearbyThreshold"
        @drag-start="(event) => handleDragStart(event, slotItem, index)"
        @drag-move="(event) => handleDragMove(event, slotItem, index)"
        @drag-end="(event) => handleDragEnd(event, slotItem, index)"
        @nearby-slot-detected="(event) => handleNearbySlotDetected(event, slotItem, index)"
        @slot-overlapped="(event) => handleSlotOverlapped(event, slotItem, index)">
        <slot :name="`${slotItem.name}-${index}`" :element-id="slotItem.id"></slot>
      </PositionedSlot>
    </template>
  </CanvasComponent>
</template>

<script setup>
import { ref } from 'vue';
import CanvasComponent from './CanvasComponent.vue';
import PositionedSlot from './PositionedSlot.vue';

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
    default: 'rgba(200, 200, 200, 0.3)'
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
  showGuide: {
    type: Boolean,
    default: true
  },
  showOverlayGuide: {
    type: Boolean,
    default: true
  },
  lineWidth: {
    type: Number,
    default: 1
  },
  adsorptionDistance: {
    type: Number,
    default: 5
  },
  slotItems: {
    type: Array,
    default: () => []
  },
  nearbyThreshold: {
    type: Number,
    default: 10
  },
  showSpecialGuide: {
    type: Boolean,
    default: true
  }
});
const emit = defineEmits([
  'addSlotItem',
  'dragStart',
  'dragMove',
  'dragEnd',
  'nearbySlotDetected',
  'slotOverlapped',
  'positionChanged'
]);
const elementsPositions = ref({});

const handleDragStart = (event, slotItem, slotIndex) => {
  emit('dragStart', {
    ...event,
    slotItem,
    slotIndex,
    allPositions: { ...elementsPositions.value }
  });
}
const handleDragMove = (event, slotItem, slotIndex) => {
  emit('dragMove', {
    ...event,
    slotItem,
    slotIndex,
    allPositions: { ...elementsPositions.value }
  });
}
const handleDragEnd = (event, slotItem, slotIndex) => {
  emit('dragEnd', {
    ...event,
    slotItem,
    slotIndex,
    allPositions: { ...elementsPositions.value }
  });
}

const handleNearbySlotDetected = (event, slotItem, slotIndex) => {
  emit('nearbySlotDetected', {
    ...event,
    slotItem,
    slotIndex,
    allPositions: { ...elementsPositions.value }
  });
};

const handleSlotOverlapped = (event, slotItem, slotIndex) => {
  emit('slotOverlapped', {
    ...event,
    slotItem,
    slotIndex,
    allPositions: { ...elementsPositions.value }
  });
};

defineExpose({
  /** 读取单个元素的位置快照 */
  getElementPosition(elementId) {
    return elementsPositions.value[elementId] || null;
  },
  /** 读取全部元素的位置快照 */
  getAllPositions() {
    return { ...elementsPositions.value };
  },
  /** 设置单个元素位置并广播 positionChanged */
  setElementPosition(elementId, position) {
    elementsPositions.value[elementId] = { ...position };
    emit('positionChanged', {
      elementId,
      ...position,
      allPositions: { ...elementsPositions.value }
    });
  }
});
</script>
