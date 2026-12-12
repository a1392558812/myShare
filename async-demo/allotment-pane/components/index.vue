<template>
  <div ref="containerRef" class="allotment-container" :class="{ 'vertical-layout': vertical }">
    <slot></slot>
  </div>
</template>

<script setup>
import { provide, ref, toRefs, watch, onMounted, nextTick } from 'vue'

const emit = defineEmits(['startDragging', 'handleDragging', 'stopDragging', 'layoutError']);

/**
 * Allotment 分栏容器：管理子 Pane 的注册、尺寸分配与拖拽事件派发
 * @property {Number} minSize 容器级最小尺寸（px）
 * @property {Number} maxSize 容器级最大尺寸（px）
 * @property {Boolean} vertical 是否垂直排列
 * @property {Array} defaultProportion 初始比例数组，长度需与窗格数一致
 * @property {Object} dragBarStyle 分隔条样式
 * @property {Object} activeDragBarStyle 拖拽中的分隔条样式
 */
const props = defineProps({
  maxSize: {
    type: Number,
    default: 999
  },
  minSize: {
    type: Number,
    default: 0
  },
  vertical: {
    type: Boolean,
    default: false
  },
  defaultProportion: {
    type: Array,
    default: () => []
  },
  dragBarStyle: {
    type: Object,
    default: () => ({})
  },
  activeDragBarStyle: {
    type: Object,
    default: () => ({})
  },
});
const panes = ref([]);
const containerRef = ref(null);

/** 按 id 查找窗格在 panes 中的索引 */
const getPaneIndex = (id) => {
  return panes.value.findIndex((pane) => pane.id === id);
}

/** 派发开始拖拽事件 */
const startDragging = ({ id }) => {
  emit('startDragging', { id, panes: panes.value, containerRef: containerRef.value, index: getPaneIndex(id) });
}

/** 派发拖拽中事件 */
const handleDragging = ({ id }) => {
  emit('handleDragging', { id, panes: panes.value, containerRef: containerRef.value, index: getPaneIndex(id) });
}

/** 派发结束拖拽事件 */
const stopDragging = ({ id }) => {
  emit('stopDragging', { id, panes: panes.value, containerRef: containerRef.value, index: getPaneIndex(id) });
}

/**
 * 注册窗格，注册完成后重新分配空间
 * @param {Object} paneInfo 窗格信息，含 id / minSize / maxSize / setSize
 * @returns {Symbol} 窗格 id
 */
const registerPane = (paneInfo) => {
  if (getPaneIndex(paneInfo.id) === -1) {
    panes.value.push(paneInfo);
    updateLayout();
  }
  return paneInfo.id;
}

/**
 * 注销窗格并重新分配空间
 * @param {Object} paneInfo 含 id 的窗格信息
 */
const unregisterPane = (paneInfo) => {
  const index = getPaneIndex(paneInfo.id);
  if (index > -1) {
    panes.value.splice(index, 1);
    updateLayout();
  }
}

/** 按当前方向重新分配所有窗格尺寸 */
const updateLayout = () => {
  if (panes.value.length === 0) {
    return;
  }
  distributeSpace(panes.value, props.vertical ? 'vertical' : 'horizontal');
}

/**
 * 在 DOM 更新后按方向把容器尺寸分配给各窗格；比例不合法时派发 layoutError
 * @param {Array} paneGroup 当前容器下的窗格列表
 * @param {String} direction 'vertical' | 'horizontal'
 */
const distributeSpace = (paneGroup, direction) => {
  nextTick(() => {
    if (paneGroup.length === 0) {
      return;
    }
    const containerDimension = direction === 'vertical'
      ? containerRef.value?.clientHeight
      : containerRef.value?.clientWidth;
    const totalMinSize = paneGroup.reduce((sum, pane) => sum + (pane.minSize || props.minSize), 0);

    if (totalMinSize < containerDimension) {
      const proportions = props.defaultProportion;
      const useProportions = proportions.length === paneGroup.length || proportions.length === 0;
      const totalRatio = proportions.reduce((sum, ratioText) => sum + (parseFloat(ratioText) || 1), 0);

      if (useProportions && proportions.length > 0) {
        const belowMinimum = paneGroup.some((pane, index) => {
          const ratio = parseFloat(proportions[index]) || 1;
          return containerDimension * (ratio / totalRatio) < (pane.minSize || props.minSize);
        });
        if (belowMinimum) {
          emit('layoutError', {
            message: '当前设置的比例将导致部分窗格尺寸小于最小尺寸要求，请调整比例设置！',
            proportions,
          });
        }
      }

      paneGroup.forEach((pane, index) => {
        const paneSize = useProportions && proportions.length > 0
          ? containerDimension * ((parseFloat(proportions[index]) || 1) / totalRatio)
          : containerDimension / paneGroup.length
        updatePaneSize(pane.id, Math.floor(paneSize), true)
      })
    } else {
      paneGroup.forEach((pane) => {
        updatePaneSize(pane.id, pane.minSize || props.minSize, true)
      })
    }
    if (containerDimension) {
      balanceSizes(containerDimension)
    }
  })
}
/**
 * 读取窗格当前尺寸（size 可能是响应式 ref 或已解包的数值）
 * @param {Object} paneItem 窗格信息
 * @returns {Number} 当前尺寸（px）
 */
const readPaneSize = (paneItem) => {
  return typeof paneItem.size === 'number' ? paneItem.size : (paneItem.size?.value ?? 0)
}

/**
 * 生成从目标窗格向两侧扩散的补偿顺序，优先影响相邻窗格
 * @param {Number} index 目标窗格索引
 * @param {Number} total 窗格总数
 * @returns {Array<Number>} 其它窗格的索引顺序
 */
const buildNeighborOrder = (index, total) => {
  const order = []
  for (let step = 1; step < total; step++) {
    if (index + step < total) {
      order.push(index + step)
    }
    if (index - step >= 0) {
      order.push(index - step)
    }
  }
  return order
}

/**
 * 把当前所有窗格尺寸按容器尺寸做守恒校正：差额由非优先窗格在各自定义边界内承担，
 * 保证总和恒等于容器尺寸，不会溢出包裹层
 * @param {Number} containerDimension 容器可用尺寸（px）
 * @param {Number} preferredIndex 需要保留尺寸的窗格索引，-1 表示无偏好
 */
const balanceSizes = (containerDimension, preferredIndex = -1) => {
  const snapshot = panes.value.map((paneItem) => ({
    paneItem,
    size: readPaneSize(paneItem),
    minSize: paneItem.minSize || props.minSize,
    maxSize: paneItem.maxSize || props.maxSize,
  }))
  let difference = containerDimension - snapshot.reduce((sum, item) => sum + item.size, 0)
  if (difference === 0) {
    return
  }
  const order = preferredIndex >= 0
    ? buildNeighborOrder(preferredIndex, snapshot.length)
    : snapshot.map((_, paneIndex) => paneIndex)
  const nextSizes = snapshot.map((item) => item.size)
  for (const targetIndex of order) {
    if (difference === 0) {
      break
    }
    const item = snapshot[targetIndex]
    const capacity = difference > 0
      ? item.maxSize - nextSizes[targetIndex]
      : nextSizes[targetIndex] - item.minSize
    const change = Math.sign(difference) * Math.min(Math.abs(difference), Math.max(0, capacity))
    nextSizes[targetIndex] += change
    difference -= change
  }
  snapshot.forEach((item, paneIndex) => {
    item.paneItem.setSize(nextSizes[paneIndex])
  })
}

/**
 * 调整指定窗格尺寸：先按容器实际可用宽度算出目标窗格的可达区间（即其它窗格能
 * 让出/吸收的富裕宽度），超出余量就钳制；再把差额按「优先相邻」补偿给其它窗格，
 * 保证所有窗格尺寸之和恒等于容器尺寸，不会溢出包裹层
 * @param {Symbol} paneId 窗格 id
 * @param {Number} newSize 目标尺寸（px）
 * @param {Boolean} skipAdjacentAdjustment 初始化分配时为 true，仅设置自身
 */
const updatePaneSize = (paneId, newSize, skipAdjacentAdjustment = false) => {
  const pane = panes.value.find((paneItem) => paneItem.id === paneId)
  if (!pane) {
    return
  }
  const minSize = pane.minSize || props.minSize
  const maxSize = pane.maxSize || props.maxSize
  const boundedSize = Math.min(Math.max(newSize, minSize), maxSize)

  if (skipAdjacentAdjustment) {
    pane.setSize(boundedSize)
    return
  }

  const containerDimension = props.vertical
    ? containerRef.value?.clientHeight
    : containerRef.value?.clientWidth
  if (!containerDimension) {
    pane.setSize(boundedSize)
    return
  }

  const index = getPaneIndex(paneId)
  const others = panes.value.filter((_, paneIndex) => paneIndex !== index)
  const othersMinTotal = others.reduce((sum, item) => sum + (item.minSize || props.minSize), 0)
  const othersMaxTotal = others.reduce((sum, item) => sum + (item.maxSize || props.maxSize), 0)

  // 其它窗格最多让到 min、最多吃到 max，由此夹出目标窗格实际可达尺寸
  const reachableMin = Math.max(minSize, containerDimension - othersMaxTotal)
  const reachableMax = Math.min(maxSize, containerDimension - othersMinTotal)
  const finalSize = Math.round(Math.min(Math.max(boundedSize, reachableMin), reachableMax))

  pane.setSize(finalSize)
  balanceSizes(containerDimension, index)
}

/** 向子 Pane 注入注册、尺寸调整与拖拽事件能力 */
provide('allotment', {
  registerPane,
  unregisterPane,
  updatePaneSize,
  updateLayout,
  startDragging,
  handleDragging,
  stopDragging,
  panes,
  ...toRefs(props)
});

/** 对外暴露尺寸调整接口与窗格列表 */
defineExpose({
  updatePaneSize,
  panes,
});

/** 布局相关配置变化时重新分配空间 */
watch(() => [
  props.vertical,
  props.defaultProportion.join(','),
  props.minSize,
  props.maxSize,
], (currentValues, previousValues) => {
  if (currentValues.some((value, index) => value !== previousValues[index])) {
    updateLayout();
  }
});
</script>

<style scoped lang="scss">
.allotment-container {
  display: flex;
  flex-direction: row;
  width: 100%;
  height: 100%;
  overflow: hidden;

  &.vertical-layout {
    flex-direction: column;
  }

  :deep(.pane-content) {
    flex-shrink: 0;
  }
}
</style>