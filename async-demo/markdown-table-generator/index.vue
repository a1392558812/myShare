<template>
  <app-container>
    <layout-com :style="{ width: '400px' }" title="Markdown 表格生成器" type="panel"
      :addLayerBtnList="[{ label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }]">
      <div class="action-row">
        <custom-btn-com :disabled="rows >= MAX_SIZE" @click="addRow">+ 行</custom-btn-com>
        <custom-btn-com :disabled="columns >= MAX_SIZE" @click="addColumn">+ 列</custom-btn-com>
        <custom-btn-com :disabled="rows <= MIN_SIZE" @click="removeRow">- 行</custom-btn-com>
        <custom-btn-com :disabled="columns <= MIN_SIZE" @click="removeColumn">- 列</custom-btn-com>
        <custom-btn-com @click="resetTable">重置</custom-btn-com>
        <custom-btn-com @click="addSampleData">添加示例数据</custom-btn-com>
      </div>

      <control-item label="行数:" inputType="number" v-model.number="rows" :label-value="`${rows}`"
        :slotProps="{ min: MIN_SIZE, max: MAX_SIZE, step: 1 }" />
      <control-item label="列数:" inputType="number" v-model.number="columns" :label-value="`${columns}`"
        :slotProps="{ min: MIN_SIZE, max: MAX_SIZE, step: 1 }" />
      <control-item label="包含表头:" inputType="checkbox" v-model="hasHeader" :label-value="hasHeader ? '开启' : '关闭'" />
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <div class="table-stage">
          <div class="align-buttons global-align">
            <span>整体表头对齐方式：</span>
            <button v-for="alignOption in alignOptions" :key="`global-${alignOption.value}`"
              :class="{ active: isHeaderAligned(alignOption.value) }" @click="applyHeaderAlign(alignOption.value)">
              {{ alignOption.label }}
            </button>
          </div>

          <div class="preview-table-wrapper">
            <table class="preview-table">
              <thead v-if="hasHeader">
                <tr>
                  <td v-for="column in columns" :key="`header-${column}`"
                    :class="{ selected: isCellSelected(0, column - 1) }" @click="selectCell(0, column - 1)">
                    <input v-model="tableData[0][column - 1].content" type="text" class="table-cell-input"
                      :placeholder="`表头 ${column}`" />
                    <div class="align-buttons">
                      <button v-for="alignOption in alignOptions" :key="`align-${column}-${alignOption.value}`"
                        :class="{ active: tableData[0][column - 1].align === alignOption.value }"
                        @click="applyCellAlign(0, column - 1, alignOption.value)">
                        {{ alignOption.label }}
                      </button>
                    </div>
                  </td>
                </tr>
              </thead>

              <tbody>
                <tr v-for="row in rows" :key="`row-${row}`">
                  <td v-for="column in columns" :key="`cell-${row}-${column}`"
                    :class="{ selected: isCellSelected(row, column - 1) }" @click="selectCell(row, column - 1)">
                    <textarea v-model="tableData[row][column - 1].content" class="table-cell-input"
                      :placeholder="`单元格 ${row} - ${column}`" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>

      <template #code>
        <code-copy-content :code="generatedMarkdown" title="生成的 Markdown" />
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import {
  customBtnCom,
  controlItem,
  codeCopyContent,
  layoutCom,
  appContainer,
} from '../components/form-control/index.vue';
import baseConfig from '../static/hooks/extends.js';

defineOptions({
  name: 'MarkdownTableGeneratorDemo',
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue'),
  }),
});

/** 表格尺寸下限与上限 */
const MIN_SIZE = 1;
const MAX_SIZE = 10;
/** 默认表格尺寸 */
const DEFAULT_ROWS = 3;
const DEFAULT_COLUMNS = 3;
/** Markdown 分隔行的最小宽度，保证空内容时语法仍合法 */
const MIN_COLUMN_WIDTH = 3;

/** 单元格可选的对齐方式 */
const alignOptions = [
  { label: '左对齐', value: 'left' },
  { label: '居中对齐', value: 'center' },
  { label: '右对齐', value: 'right' },
];

const rows = ref(DEFAULT_ROWS);
const columns = ref(DEFAULT_COLUMNS);
const hasHeader = ref(true);
const tableData = ref([]);
const selectedCell = ref({ rowIndex: -1, columnIndex: -1 });

/** 创建单个单元格：首行带默认表头文本，其余为空，默认居中对齐 */
const createCell = (rowIndex, columnIndex) => {
  return {
    content: rowIndex === 0 ? `表头 ${columnIndex + 1}` : '',
    align: 'center',
  };
};

/** 按当前行列数重建整张表格，清空内容并恢复默认表头与居中对齐 */
const initializeTableData = () => {
  const data = [];
  for (let rowIndex = 0; rowIndex <= rows.value; rowIndex++) {
    data.push([]);
    for (let columnIndex = 0; columnIndex < columns.value; columnIndex++) {
      data[rowIndex].push(createCell(rowIndex, columnIndex));
    }
  }
  tableData.value = data;
};

/** 按当前行列数同步表格尺寸，保留已有单元格内容与对齐方式 */
const syncTableSize = () => {
  const nextData = [...tableData.value];
  if (nextData.length > rows.value + 1) {
    nextData.splice(rows.value + 1);
  } else {
    for (let rowIndex = nextData.length; rowIndex <= rows.value; rowIndex++) {
      nextData.push([]);
      for (let columnIndex = 0; columnIndex < columns.value; columnIndex++) {
        nextData[rowIndex].push(createCell(rowIndex, columnIndex));
      }
    }
  }
  for (let rowIndex = 0; rowIndex < nextData.length; rowIndex++) {
    if (nextData[rowIndex].length > columns.value) {
      nextData[rowIndex].splice(columns.value);
    } else {
      for (let columnIndex = nextData[rowIndex].length; columnIndex < columns.value; columnIndex++) {
        nextData[rowIndex].push(createCell(rowIndex, columnIndex));
      }
    }
  }
  tableData.value = nextData;
};

watch([rows, columns], () => {
  syncTableSize();
});

/** 依据单元格内容与表头对齐方式生成 Markdown 表格文本 */
const generatedMarkdown = computed(() => {
  if (!tableData.value || tableData.value.length < 2) {
    return '';
  }

  const columnWidths = [];
  for (let columnIndex = 0; columnIndex < columns.value; columnIndex++) {
    let columnWidth = MIN_COLUMN_WIDTH;
    for (let rowIndex = 0; rowIndex <= rows.value; rowIndex++) {
      const content = tableData.value[rowIndex][columnIndex].content || '';
      columnWidth = Math.max(columnWidth, content.length);
    }
    columnWidths.push(columnWidth);
  }

  let markdown = '';
  if (hasHeader.value && tableData.value[0]) {
    markdown += '|';
    for (let columnIndex = 0; columnIndex < columns.value; columnIndex++) {
      const content = tableData.value[0][columnIndex].content || '';
      const padding = ' '.repeat(columnWidths[columnIndex] - content.length);
      markdown += ` ${content}${padding} |`;
    }
    markdown += '\n';

    markdown += '|';
    for (let columnIndex = 0; columnIndex < columns.value; columnIndex++) {
      const cellAlign = tableData.value[0][columnIndex].align;
      const dashes = '-'.repeat(columnWidths[columnIndex]);
      let separator;
      if (cellAlign === 'center') {
        separator = `:${dashes.substring(1, dashes.length - 1)}:`;
      } else if (cellAlign === 'right') {
        separator = ` ${dashes.substring(1)}:`;
      } else {
        separator = `:${dashes.substring(1)} `;
      }
      markdown += ` ${separator} |`;
    }
    markdown += '\n';
  }

  const startRow = hasHeader.value ? 1 : 0;
  for (let rowIndex = startRow; rowIndex <= rows.value; rowIndex++) {
    markdown += '|';
    for (let columnIndex = 0; columnIndex < columns.value; columnIndex++) {
      const content = tableData.value[rowIndex][columnIndex].content || '';
      const padding = ' '.repeat(columnWidths[columnIndex] - content.length);
      markdown += ` ${content}${padding} |`;
    }
    markdown += '\n';
  }

  return markdown.trim();
});

/** 判断整行表头是否都采用指定对齐方式 */
const isHeaderAligned = (alignValue) => {
  return tableData.value[0].every((cell) => cell.align === alignValue);
};

/** 统一设置整行表头的对齐方式 */
const applyHeaderAlign = (alignValue) => {
  tableData.value[0].forEach((cell) => {
    cell.align = alignValue;
  });
};

/** 设置指定单元格的对齐方式 */
const applyCellAlign = (rowIndex, columnIndex, alignValue) => {
  const targetCell = tableData.value[rowIndex]?.[columnIndex];
  if (!targetCell) {
    return;
  }
  targetCell.align = alignValue;
};

/** 判断指定单元格是否处于选中态 */
const isCellSelected = (rowIndex, columnIndex) => {
  return selectedCell.value.rowIndex === rowIndex && selectedCell.value.columnIndex === columnIndex;
};

/** 记录当前选中的单元格 */
const selectCell = (rowIndex, columnIndex) => {
  selectedCell.value = { rowIndex, columnIndex };
};

/** 增加一行，不超过尺寸上限 */
const addRow = () => {
  if (rows.value < MAX_SIZE) {
    rows.value += 1;
  }
};

/** 删除一行，不低于尺寸下限 */
const removeRow = () => {
  if (rows.value > MIN_SIZE) {
    rows.value -= 1;
  }
};

/** 增加一列，不超过尺寸上限 */
const addColumn = () => {
  if (columns.value < MAX_SIZE) {
    columns.value += 1;
  }
};

/** 删除一列，不低于尺寸下限 */
const removeColumn = () => {
  if (columns.value > MIN_SIZE) {
    columns.value -= 1;
  }
};

/** 重置为默认尺寸并恢复初始表头、表头开关与选中态 */
const resetTable = () => {
  rows.value = DEFAULT_ROWS;
  columns.value = DEFAULT_COLUMNS;
  hasHeader.value = true;
  selectedCell.value = { rowIndex: -1, columnIndex: -1 };
  initializeTableData();
};

/** 填充示例数据：至少 3 行 3 列，表头为列名、内容为行列坐标 */
const addSampleData = () => {
  rows.value = Math.max(rows.value, DEFAULT_ROWS);
  columns.value = Math.max(columns.value, DEFAULT_COLUMNS);
  syncTableSize();
  for (let rowIndex = 0; rowIndex <= rows.value; rowIndex++) {
    for (let columnIndex = 0; columnIndex < columns.value; columnIndex++) {
      tableData.value[rowIndex][columnIndex].content = rowIndex === 0
        ? `列 ${columnIndex + 1}`
        : `${rowIndex}-${columnIndex}`;
    }
  }
};

initializeTableData();
</script>

<style lang="scss" scoped>
@use './async-demo/static/scss/theme.scss';

.action-row {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-sm;
}

.table-stage {
  height: 420px;
  display: flex;
  flex-direction: column;
  gap: $spacing-md;
  overflow: auto;
}

.global-align {
  flex-shrink: 0;
}

.align-buttons {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: $spacing-xs;
  margin: $spacing-xs 0;

  button {
    @include button-shared;
    flex-shrink: 0;
    padding: 2px $spacing-sm;
    font-size: 12px;
    background-color: $light-gray;
    color: $dark-gray;
    border: 1px solid $medium-gray;
    border-radius: $border-radius;
    cursor: pointer;
    transition: all $transition-speed;

    &.active {
      background-color: $primary-color;
      color: white;
      border-color: $primary-color;
    }
  }
}

.preview-table-wrapper {
  flex: 1;
  overflow-x: auto;
  padding: $spacing-sm;
  background-color: $light-gray;
  border-radius: $border-radius;

  .preview-table {
    width: 100%;
    border-collapse: collapse;
    background: white;
    border-radius: $border-radius;
    overflow: hidden;

    thead td {
      min-width: 180px;
    }

    th,
    td {
      border: 1px solid $medium-gray;
      padding: 8px;
      position: relative;
      transition: all $transition-speed;

      .table-cell-input {
        width: calc(100% - $spacing-xs * 2);
        padding: $spacing-xs;
        resize: none;
        max-height: 200px;
        border: 1px solid transparent;
        border-radius: $border-radius;
        font-size: 13px;
        transition: all $transition-speed;
        background: transparent;

        &:focus {
          outline: none;
          border-color: $primary-color;
          background: rgba(255, 255, 255, 0.8);
        }
      }
    }
  }
}
</style>
