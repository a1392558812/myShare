<template>
  <app-container>
    <layout-com style="width: 380px;" title="CSS Grid 网格生成器" type="panel"
      :addLayerBtnList="[{ label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }]">
      <control-item label="容器宽度" inputType="number" v-model.number="containerSettings.width"
        :label-value="`${containerSettings.width}px`" :slotProps="{ step: 1 }" />
      <control-item label="容器高度" inputType="number" v-model.number="containerSettings.height"
        :label-value="`${containerSettings.height}px`" :slotProps="{ step: 1 }" />
      <control-item label="容器背景色" inputType="color" v-model="containerSettings.background" />
      <control-item label="显示网格线" inputType="checkbox" v-model="showGridLines" />

      <control-item label="列数" inputType="number" v-model.number="columnSettings.count"
        :label-value="columnSettings.count" :slotProps="{ min: 1, max: MAX_TRACK_COUNT, step: 1 }" />

      <control-item label="列轨道大小" :label-value="`${columnSettings.size}${columnSettings.unit}`">
        <div class="inline-labels">
          <input-com type="number" v-model.number="columnSettings.size" :min="1" :max="1000" :step="1" />
          <select-com v-model="columnSettings.unit" :options="trackUnitOptions" />
        </div>
      </control-item>

      <control-item label="自定义列模板（可选）">
        <input-com type="text" v-model="columnSettings.custom" placeholder="例如: 200px 1fr 2fr" />
      </control-item>

      <control-item label="行数" inputType="number" v-model.number="rowSettings.count" :label-value="rowSettings.count"
        :slotProps="{ min: 1, max: MAX_TRACK_COUNT, step: 1 }" />

      <control-item label="行轨道大小" :label-value="`${rowSettings.size}${rowSettings.unit}`">
        <div class="inline-labels">
          <input-com type="number" v-model.number="rowSettings.size" :min="1" :max="1000" :step="1" />
          <select-com v-model="rowSettings.unit" :options="trackUnitOptions" />
        </div>
      </control-item>

      <control-item label="自定义行模板（可选）">
        <input-com type="text" v-model="rowSettings.custom" placeholder="例如: 100px 1fr auto" />
      </control-item>

      <control-item label="行间距 row-gap" inputType="number" v-model.number="gapSettings.row"
        :label-value="`${gapSettings.row}px`" :slotProps="{ min: 0, max: 60, step: 1 }" />

      <control-item label="列间距 column-gap" inputType="number" v-model.number="gapSettings.column"
        :label-value="`${gapSettings.column}px`" :slotProps="{ min: 0, max: 60, step: 1 }" />

      <control-item label="grid-auto-flow">
        <select-com v-model="autoFlow" :options="autoFlowOptions" />
      </control-item>

      <control-item label="place-items">
        <select-com v-model="placeItems" :options="alignOptions" />
      </control-item>

      <control-item label="place-content">
        <select-com v-model="placeContent" :options="alignOptions" />
      </control-item>

      <control-item label="选中项目" :label-value="`.item-${currentItem.id}`">
        <div class="current-select">
          <select-com label-value=" " :modelValue="activeItemId" :options="itemOptions"
            @update:modelValue="onActiveItemChange" />
          <div class="inline-labels">
            <custom-btn-com @click="addGridItem(1, 1)">添加项目</custom-btn-com>
            <custom-btn-com :disabled="items.length <= 1" @click="removeGridItem(activeItemId)">删除选中项目</custom-btn-com>
          </div>

          <control-item label="标签" inputType="text" v-model="currentItem.label" label-value=" " />
          <control-item label="项目背景色" inputType="color" v-model="currentItem.background" />
          <control-item label="grid-column 起始" inputType="number" v-model.number="currentItem.columnStart"
            :label-value="currentItem.columnStart" :slotProps="{ min: 1, max: columnTrackCount, step: 1 }" />
          <control-item label="grid-column 跨度" inputType="number" v-model.number="currentItem.columnSpan"
            :label-value="currentItem.columnSpan"
            :slotProps="{ min: 1, max: Math.max(1, columnTrackCount - currentItem.columnStart + 1), step: 1 }" />
          <control-item label="grid-row 起始" inputType="number" v-model.number="currentItem.rowStart"
            :label-value="currentItem.rowStart" :slotProps="{ min: 1, max: rowTrackCount, step: 1 }" />
          <control-item label="grid-row 跨度" inputType="number" v-model.number="currentItem.rowSpan"
            :label-value="currentItem.rowSpan"
            :slotProps="{ min: 1, max: Math.max(1, rowTrackCount - currentItem.rowStart + 1), step: 1 }" />
        </div>
      </control-item>
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <div class="grid-stage">
          <div class="grid-preview-content">
            <div :style="gridContainerStyle">
              <div v-for="item in items" :key="item.id" class="grid-item" :style="buildItemStyle(item)"
                @click="setActiveItem(item.id)">
                <div>class: 【.item-{{ item.id }}】</div>
                <div>is-active: {{ item.id === activeItemId }}</div>
                <div>{{ item.label }}</div>
              </div>
            </div>

            <div :style="gridLineLayerStyle">
              <div v-for="cellIndex in overlayCellCount" :key="cellIndex" class="grid-item cell-placeholder"
                @dblclick="addItemByIndex(cellIndex - 1)">{{ cellIndex - 1 }}</div>
            </div>
          </div>
        </div>
      </template>

      <template #code>
        <code-copy-content :code="gridCssCode" title="CSS 代码" />
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, computed } from 'vue';
import {
  inputCom,
  selectCom,
  controlItem,
  customBtnCom,
  layoutCom,
  appContainer,
  codeCopyContent,
} from '../components/form-control/index.vue';
import baseConfig from '../static/hooks/extends.js';

defineOptions({
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue'),
  }),
});

/** 列数 / 行数上限 */
const MAX_TRACK_COUNT = 12;

/** repeat() 展开的最大轮次，避免异常模板导致死循环 */
const REPEAT_EXPAND_LIMIT = 10;

/** 新增项目的默认背景色 */
const DEFAULT_ITEM_BACKGROUND = '#e5e7eb';

/** 轨道尺寸单位选项 */
const trackUnitOptions = [
  { value: 'fr', label: 'fr' },
  { value: 'px', label: 'px' },
  { value: '%', label: '%' },
];

/** grid-auto-flow 选项 */
const autoFlowOptions = [
  { value: 'row', label: 'row' },
  { value: 'column', label: 'column' },
  { value: 'row dense', label: 'row dense' },
  { value: 'column dense', label: 'column dense' },
];

/** place-items / place-content 共用选项 */
const alignOptions = [
  { value: 'start', label: 'start' },
  { value: 'end', label: 'end' },
  { value: 'center', label: 'center' },
  { value: 'stretch', label: 'stretch' },
];

/** 网格线颜色与 gap 区域着色 */
const GRID_LINE_COLOR = 'rgba(0, 0, 0, 0.10)';
const GRID_GAP_COLOR = 'rgba(0, 0, 0, 0.06)';

/** 项目公共视觉样式，预览与生成的 CSS 共用 */
const ITEM_BASE_STYLE = {
  borderRadius: '6px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  fontWeight: 600,
  color: '#374151',
};

/** 容器配置 */
const containerSettings = ref({
  width: 800,
  height: 500,
  background: '#ffffff',
});

/** 列轨道配置 */
const columnSettings = ref({ count: 4, size: 1, unit: 'fr', custom: '' });

/** 行轨道配置 */
const rowSettings = ref({ count: 3, size: 1, unit: 'fr', custom: '' });

/** 行列间距配置 */
const gapSettings = ref({ row: 12, column: 12 });

/** 自动排列方向 */
const autoFlow = ref('row');

/** 项目对齐方式 */
const placeItems = ref('stretch');

/** 内容对齐方式 */
const placeContent = ref('start');

/** 是否在预览中显示网格线 */
const showGridLines = ref(true);

/** 自增项目 id */
let nextItemId = 1;

/**
 * 创建一个网格项目配置
 * @param {Object} options 项目配置
 * @param {String} [options.label] 项目标签，缺省按 id 生成
 * @param {String} [options.background] 项目背景色
 * @param {Number} [options.columnStart] 起始列
 * @param {Number} [options.columnSpan] 列跨度
 * @param {Number} [options.rowStart] 起始行
 * @param {Number} [options.rowSpan] 行跨度
 * @returns {Object} 网格项目对象
 */
const createGridItem = (options) => {
  const itemId = nextItemId++;
  return {
    id: itemId,
    label: options.label || `Item ${itemId}`,
    background: options.background || DEFAULT_ITEM_BACKGROUND,
    columnStart: options.columnStart || 1,
    columnSpan: options.columnSpan || 1,
    rowStart: options.rowStart || 1,
    rowSpan: options.rowSpan || 1,
  };
};

/** 当前所有网格项目 */
const items = ref([
  createGridItem({ label: 'Item 1', background: '#fde68a', columnStart: 1, columnSpan: 2 }),
  createGridItem({ label: 'Item 2', background: '#a7f3d0', columnStart: 3, columnSpan: 2, rowSpan: 2 }),
  createGridItem({ label: 'Item 3', background: '#93c5fd', rowStart: 2, rowSpan: 2 }),
]);

/** 当前选中（正在编辑）的项目 id */
const activeItemId = ref(items.value[0].id);

/** 当前选中的项目对象，始终回退到第一个项目 */
const currentItem = computed(() => {
  return items.value.find((item) => {
    return item.id === activeItemId.value;
  }) || items.value[0];
});

/** 项目下拉选项 */
const itemOptions = computed(() => {
  return items.value.map((item) => {
    return { value: item.id, label: `class: 【.item-${item.id}】` };
  });
});

/** 选中项目下拉框变更（select 回传字符串，统一转数字） */
const onActiveItemChange = (value) => {
  activeItemId.value = Number(value);
};

/** 设置当前选中项 */
const setActiveItem = (itemId) => {
  activeItemId.value = itemId;
};

/** 新增网格项目并选中 */
const addGridItem = (columnStart, rowStart) => {
  const newItem = createGridItem({
    columnStart,
    rowStart,
  });
  items.value.push(newItem);
  activeItemId.value = newItem.id;
};

/** 删除指定项目，至少保留一个 */
const removeGridItem = (itemId) => {
  if (items.value.length <= 1) {
    return;
  }
  const targetIndex = items.value.findIndex((item) => {
    return item.id === itemId;
  });
  if (targetIndex < 0) {
    return;
  }
  items.value.splice(targetIndex, 1);
  activeItemId.value = items.value[0].id;
};

/** 将 repeat() 语法展开为逐条书写的轨道模板 */
const expandRepeatTracks = (templateText) => {
  if (!templateText || typeof templateText !== 'string') {
    return '';
  }
  const repeatPattern = /repeat\(\s*(\d+)\s*,\s*([^)]+)\)/g;
  let expandedText = templateText.trim();
  let previousText = '';
  let expandRound = 0;
  while (previousText !== expandedText && expandRound < REPEAT_EXPAND_LIMIT) {
    previousText = expandedText;
    expandedText = expandedText.replace(repeatPattern, (repeatMatch, repeatCount, repeatBody) => {
      const trackText = repeatBody.trim().replace(/\s+/g, ' ');
      const repeatTimes = Math.max(1, Number(repeatCount) || 1);
      return new Array(repeatTimes).fill(trackText).join(' ');
    });
    expandRound++;
  }
  return expandedText;
};

/** 统计轨道模板中的轨道数量 */
const countGridTracks = (templateText) => {
  const expandedText = expandRepeatTracks(templateText);
  if (!expandedText) {
    return 0;
  }
  return expandedText.split(/\s+/).filter(Boolean).length;
};

/** 列轨道模板（自定义优先） */
const columnTemplate = computed(() => {
  if (columnSettings.value.custom.trim()) {
    return columnSettings.value.custom.trim();
  }
  return `repeat(${columnSettings.value.count}, ${columnSettings.value.size}${columnSettings.value.unit})`;
});

/** 行轨道模板（自定义优先） */
const rowTemplate = computed(() => {
  if (rowSettings.value.custom.trim()) {
    return rowSettings.value.custom.trim();
  }
  return `repeat(${rowSettings.value.count}, ${rowSettings.value.size}${rowSettings.value.unit})`;
});

/** 实际列轨道数量 */
const columnTrackCount = computed(() => {
  return Math.max(1, countGridTracks(columnTemplate.value));
});

/** 实际行轨道数量 */
const rowTrackCount = computed(() => {
  return Math.max(1, countGridTracks(rowTemplate.value));
});

/** 预览空白格数量 */
const overlayCellCount = computed(() => {
  return columnTrackCount.value * rowTrackCount.value;
});

/** 预览中双击空白格添加项目 */
const addItemByIndex = (cellIndex) => {
  addGridItem((cellIndex % columnTrackCount.value) + 1, Math.floor(cellIndex / columnTrackCount.value) + 1);
};

/**
 * 计算单条轨道在容器内的像素尺寸
 * @param {Number} trackCount 轨道数量
 * @param {Number} trackSize 轨道尺寸
 * @param {String} trackUnit 轨道单位
 * @param {Number} containerPixels 容器对应方向的像素尺寸
 * @param {Number} gapPixels 轨道间距像素
 * @returns {Number} 单条轨道像素尺寸
 */
const computeTrackPixels = (trackCount, trackSize, trackUnit, containerPixels, gapPixels) => {
  const trackNumber = Number(trackSize) || 0;
  if (trackUnit === 'px') {
    return Math.max(1, Math.round(trackNumber));
  }
  if (trackUnit === '%') {
    return Math.max(1, Math.round((trackNumber / 100) * containerPixels));
  }
  if (trackUnit === 'fr') {
    const totalGapPixels = Math.max(0, (trackCount - 1) * gapPixels);
    return Math.max(1, Math.floor((containerPixels - totalGapPixels) / Math.max(1, trackCount)));
  }
  return Math.max(1, Math.round(trackNumber));
};

/** 生成网格线与 gap 区域叠加的背景渐变，仅支持均分的 repeat 轨道 */
const buildGridLineBackground = () => {
  const columnGapPixels = Number(gapSettings.value.column) || 0;
  const rowGapPixels = Number(gapSettings.value.row) || 0;
  const columnTrackPixels = computeTrackPixels(
    Number(columnSettings.value.count) || 1,
    Number(columnSettings.value.size) || 0,
    columnSettings.value.unit,
    containerSettings.value.width,
    columnGapPixels,
  );
  const rowTrackPixels = computeTrackPixels(
    Number(rowSettings.value.count) || 1,
    Number(rowSettings.value.size) || 0,
    rowSettings.value.unit,
    containerSettings.value.height,
    rowGapPixels,
  );
  const columnStepPixels = Math.max(2, Math.round(columnTrackPixels + columnGapPixels));
  const rowStepPixels = Math.max(2, Math.round(rowTrackPixels + rowGapPixels));

  return `
    repeating-linear-gradient( /* 列边界线 */
      to right,
      ${GRID_LINE_COLOR} 0,
      ${GRID_LINE_COLOR} 1px,
      transparent 1px,
      transparent ${columnStepPixels}px
    ),
    repeating-linear-gradient( /* 行边界线 */
      to bottom,
      ${GRID_LINE_COLOR} 0,
      ${GRID_LINE_COLOR} 1px,
      transparent 1px,
      transparent ${rowStepPixels}px
    ),
    repeating-linear-gradient( /* 列 gap 区域着色 */
      to right,
      transparent 0,
      transparent ${columnTrackPixels}px,
      ${GRID_GAP_COLOR} ${columnTrackPixels}px,
      ${GRID_GAP_COLOR} ${columnTrackPixels + columnGapPixels}px
    ),
    repeating-linear-gradient( /* 行 gap 区域着色 */
      to bottom,
      transparent 0,
      transparent ${rowTrackPixels}px,
      ${GRID_GAP_COLOR} ${rowTrackPixels}px,
      ${GRID_GAP_COLOR} ${rowTrackPixels + rowGapPixels}px
    )`;
};

/** 预览容器样式 */
const gridContainerStyle = computed(() => {
  const styleMap = {
    display: 'grid',
    width: `${containerSettings.value.width}px`,
    height: `${containerSettings.value.height}px`,
    background: containerSettings.value.background,
    gridTemplateColumns: columnTemplate.value,
    gridTemplateRows: rowTemplate.value,
    rowGap: `${gapSettings.value.row}px`,
    columnGap: `${gapSettings.value.column}px`,
    gridAutoFlow: autoFlow.value,
    placeItems: placeItems.value,
    placeContent: placeContent.value,
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
    position: 'relative',
    overflow: 'hidden',
  };
  // 自定义模板无法准确推算单轨尺寸，此时不叠加网格线
  if (showGridLines.value && !columnSettings.value.custom.trim() && !rowSettings.value.custom.trim()) {
    styleMap.backgroundImage = buildGridLineBackground();
  }
  return styleMap;
});

/** 空白格叠加层样式：复用网格轨道，仅去掉容器描边与背景 */
const gridLineLayerStyle = computed(() => {
  return {
    ...gridContainerStyle.value,
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    background: 'transparent',
    backgroundImage: 'none',
  };
});

/**
 * 生成单个网格项目的行内样式
 * @param {Object} item 网格项目
 * @returns {Object} 行内样式对象
 */
const buildItemStyle = (item) => {
  return {
    ...ITEM_BASE_STYLE,
    gridColumn: `${item.columnStart} / span ${item.columnSpan}`,
    gridRow: `${item.rowStart} / span ${item.rowSpan}`,
    background: item.background,
    zIndex: 1,
  };
};

/** 将 camelCase 的样式属性名转换为 kebab-case */
const toKebabCase = (propertyName) => {
  return propertyName
    .replace(/[A-Z]/g, (upperChar) => `-${upperChar.toLowerCase()}`)
    .replace(/^-/, '');
};

/** 将样式对象格式化为 CSS 声明文本 */
const formatCssDeclarations = (styleMap) => {
  return Object.entries(styleMap)
    .map(([propertyName, propertyValue]) => {
      return `  ${toKebabCase(propertyName)}: ${propertyValue};`;
    })
    .join('\n');
};

/** 生成的 CSS 代码文本 */
const gridCssCode = computed(() => {
  const itemRules = items.value.map((item) => {
    return `.item-${item.id} {\n${formatCssDeclarations(buildItemStyle(item))}\n}`;
  }).join('\n');
  return `.container {\n${formatCssDeclarations(gridContainerStyle.value)}\n}\n${itemRules}`;
});
</script>

<style lang="scss" scoped>
@use './async-demo/static/scss/theme.scss';


.inline-labels {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: $spacing-sm;
}

.current-select {
  padding: $spacing-md;
  border: 1px solid $medium-gray;
  display: flex;
  flex-direction: column;
  gap: $spacing-sm;
  border-radius: $border-radius;
}

.grid-stage {
  display: flex;
  justify-content: center;
  overflow: auto;

  .grid-preview-content {
    position: relative;
    margin: $spacing-sm;
  }
}
</style>
