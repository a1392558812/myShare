<template>
  <nav class="pagination-bar" role="navigation" aria-label="分页导航">
    <component v-for="partName in normalizedOrder" :is="resolvePartComponent(partName)" :key="partName" />
  </nav>
</template>

<script setup lang="jsx">
import { computed, ref, watch, useSlots } from 'vue'

/** 允许展示的三个区块，同时也是缺省展示顺序 */
const DEFAULT_DISPLAY_ORDER = ['pages', 'size-picker', 'quick-jumper']

/** 页码窗口大小的上下限与缺省值 */
const MIN_PAGE_SLOT = 3
const MAX_PAGE_SLOT = 15
const DEFAULT_PAGE_SLOT = 7

/** 缺省每页条数 */
const DEFAULT_PAGE_SIZE = 10

/** 省略号占位符 */
const ELLIPSIS_TEXT = '…'

const props = defineProps({
  /** 区块展示顺序，取值 pages / size-picker / quick-jumper */
  displayOrder: { type: Array, default: () => ['pages', 'size-picker', 'quick-jumper'] },
  /** 总条数 */
  pageTotal: { type: Number, default: 200 },
  /** 当前页码，支持 v-model */
  modelValue: { type: Number, default: 1 },
  /** 页码窗口大小，即同屏展示的页码数量 */
  pageSlot: { type: Number, default: 7 },
  /** 每页条数候选列表 */
  pageSizes: { type: Array, default: () => [10, 20, 30, 50] },
  /** 每页条数，支持 v-model:page-size */
  pageSize: { type: Number, default: 10 },
})

const componentSlots = useSlots()

/**
 * 组件事件：
 * - update:modelValue 页码变更
 * - update:pageSize 每页条数变更
 * - change 页码变更，携带 { page, pageSize }
 * - size-change 每页条数变更，携带 { page, pageSize }
 * - jump 快速跳转，携带 { from, to }
 */
const emit = defineEmits(['update:modelValue', 'update:pageSize', 'change', 'size-change', 'jump'])

/** 规范化后的展示顺序：过滤非法区块、去重，为空时回退缺省顺序 */
const normalizedOrder = computed(() => {
  const validPartList = []
  const candidateOrder = props.displayOrder || []
  candidateOrder.forEach((partName) => {
    if (!DEFAULT_DISPLAY_ORDER.includes(partName)) {
      return
    }
    if (validPartList.includes(partName)) {
      return
    }
    validPartList.push(partName)
  })
  return validPartList.length ? validPartList : DEFAULT_DISPLAY_ORDER
})

/** 总页数 */
const pageCount = computed(() => {
  return Math.ceil((props.pageTotal || 0) / (props.pageSize || DEFAULT_PAGE_SIZE))
})

/**
 * 将任意页码收敛到 [1, 总页数] 区间内的整数
 * @param {Number|String} pageValue 待校验的页码
 * @returns {Number} 合法页码
 */
const clampPage = (pageValue) => {
  const maxPage = Math.max(1, pageCount.value || 1)
  const pageNumber = Math.floor(Number(pageValue) || 1)
  return Math.min(Math.max(1, pageNumber), maxPage)
}

/** 当前页码 */
const currentPage = ref(clampPage(props.modelValue))
/** 当前每页条数 */
const currentPageSize = ref(props.pageSize || props.pageSizes[0] || DEFAULT_PAGE_SIZE)
/** 快速跳转输入框的文本 */
const jumpPageValue = ref('')

watch(() => props.modelValue, (nextPage) => {
  const safePage = clampPage(nextPage)
  currentPage.value = safePage
  if (safePage !== nextPage) {
    emit('update:modelValue', safePage)
  }
})

watch(() => props.pageTotal, () => {
  const safePage = clampPage(currentPage.value)
  if (safePage === currentPage.value) {
    return
  }
  currentPage.value = safePage
  emit('update:modelValue', safePage)
})

watch(() => props.pageSize, (nextPageSize) => {
  currentPageSize.value = nextPageSize
  const safePage = clampPage(currentPage.value)
  if (safePage === currentPage.value) {
    return
  }
  currentPage.value = safePage
  emit('update:modelValue', safePage)
  emit('change', { page: safePage, pageSize: nextPageSize })
})

/**
 * 跳转到指定页码，页码非法或与当前页相同时不处理
 * @param {Number} pageValue 目标页码
 * @returns {void}
 */
const goTo = (pageValue) => {
  const safePage = clampPage(pageValue)
  if (safePage === currentPage.value) {
    return
  }
  currentPage.value = safePage
  emit('update:modelValue', safePage)
  emit('change', { page: safePage, pageSize: currentPageSize.value })
}

/**
 * 跳转到上一页
 * @returns {void}
 */
const goToPrevPage = () => {
  goTo(currentPage.value - 1)
}

/**
 * 跳转到下一页
 * @returns {void}
 */
const goToNextPage = () => {
  goTo(currentPage.value + 1)
}

/** 页码列表：数字为页码，省略号以 ELLIPSIS_TEXT 表示 */
const pageItems = computed(() => {
  const totalPages = Math.max(1, pageCount.value || 1)
  const slotSize = Math.max(MIN_PAGE_SLOT, Math.min(MAX_PAGE_SLOT, props.pageSlot || DEFAULT_PAGE_SLOT))

  if (totalPages <= slotSize) {
    const fullPageList = []
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
      fullPageList.push(pageNumber)
    }
    return fullPageList
  }

  let visibleCount = slotSize
  const needFirstPage = currentPage.value > Math.ceil(slotSize / 2)
  const needLastPage = currentPage.value < totalPages - Math.floor(slotSize / 2)
  if (needFirstPage) {
    visibleCount--
  }
  if (needLastPage) {
    visibleCount--
  }

  const halfWindow = Math.floor(visibleCount / 2)
  let windowStart = Math.max(1, currentPage.value - halfWindow)
  let windowEnd = Math.min(totalPages, windowStart + visibleCount - 1)
  if (windowEnd - windowStart + 1 < visibleCount) {
    windowStart = Math.max(1, windowEnd - visibleCount + 1)
  }

  const pageList = []
  if (windowStart > 1) {
    pageList.push(1)
    if (windowStart > 2) {
      pageList.push(ELLIPSIS_TEXT)
    }
  }

  for (let pageNumber = windowStart; pageNumber <= windowEnd; pageNumber++) {
    pageList.push(pageNumber)
  }

  if (windowEnd < totalPages) {
    if (windowEnd < totalPages - 1) {
      pageList.push(ELLIPSIS_TEXT)
    }
    pageList.push(totalPages)
  }

  return pageList
})

/**
 * 切换每页条数
 * @param {Number} nextPageSize 新的每页条数
 * @returns {void}
 */
const changePageSize = (nextPageSize) => {
  if (nextPageSize === currentPageSize.value) {
    return
  }
  currentPageSize.value = nextPageSize
  emit('update:pageSize', nextPageSize)
  emit('size-change', { page: currentPage.value, pageSize: nextPageSize })
}

/**
 * 提交快速跳转输入框中的页码
 * @returns {void}
 */
const submitJump = () => {
  const targetNumber = Number(jumpPageValue.value)
  if (!Number.isFinite(targetNumber)) {
    return
  }
  const targetPage = clampPage(targetNumber)
  emit('jump', { from: currentPage.value, to: targetPage })
  goTo(targetPage)
  jumpPageValue.value = ''
}

/** 兜底空区块，避免非法区块名导致渲染报错 */
const EmptyPart = () => {
  return null
}

/** 页码主区块：上一页 + 页码列表 + 下一页，均支持插槽覆盖 */
const PagesPart = () => {
  return (<div class="pages-wrap">
    {
      componentSlots.pagePrev
        ? componentSlots.pagePrev({ click: goToPrevPage, pageCount: pageCount.value })
        : (<button class="page-btn" disabled={currentPage.value === 1} onClick={goToPrevPage}>上一页</button>)
    }
    <ul class="pages">
      {pageItems.value.map((pageItem, pageIndex) => (
        <li key={pageIndex}>
          {
            typeof pageItem === 'number'
              ? (componentSlots.pageNumber
                ? componentSlots.pageNumber({
                  page: pageItem,
                  click: () => {
                    goTo(pageItem)
                  },
                  pageCount: pageCount.value,
                }) : (<button
                  class={pageItem === currentPage.value ? 'page-number active' : 'page-number'}
                  onClick={() => {
                    goTo(pageItem)
                  }}>{pageItem}</button>)
              )
              : (componentSlots.pageEllipsis
                ? componentSlots.pageEllipsis({ page: pageItem, pageCount: pageCount.value })
                : (<span class="ellipsis">{pageItem}</span>)
              )
          }
        </li>
      ))}
    </ul>
    {
      componentSlots.pageNext
        ? componentSlots.pageNext({ click: goToNextPage, pageCount: pageCount.value })
        : (<button class="page-btn" disabled={currentPage.value === pageCount.value} onClick={goToNextPage}>下一页</button>)
    }
  </div>)
}

/** 每页条数选择区块，支持 sizePicker 插槽覆盖 */
const SizePickerPart = () => {
  if (componentSlots.sizePicker) {
    return componentSlots.sizePicker({ pageCount: pageCount.value })
  }
  return (<div class="size-picker">
    每页：
    {
      props.pageSizes.includes(currentPageSize.value)
        ? (<select value={currentPageSize.value} onChange={(changeEvent) => {
          changePageSize(Number(changeEvent.target.value))
        }}>
          {props.pageSizes.map((pageSizeOption) => {
            return <option key={pageSizeOption} value={pageSizeOption}>{pageSizeOption}</option>
          })}
        </select>)
        : (<span class="size-text">{currentPageSize.value}</span>)
    }
  </div>)
}

/** 快速跳转区块，支持 quickJumper 插槽覆盖 */
const QuickJumperPart = () => {
  if (componentSlots.quickJumper) {
    return componentSlots.quickJumper({ pageCount: pageCount.value })
  }
  return (<div class="quick-jumper">
    跳至：
    <input type="number" value={jumpPageValue.value} min="1" step="1" onInput={(inputEvent) => {
      jumpPageValue.value = inputEvent.target.value
    }} />
    <button class="go-btn" onClick={submitJump}>Go</button>
  </div>)
}

/**
 * 按区块名返回对应的函数式组件
 * @param {String} partName 区块名
 * @returns {Function} 区块组件
 */
const resolvePartComponent = (partName) => {
  if (partName === 'pages') {
    return PagesPart
  }
  if (partName === 'size-picker') {
    return SizePickerPart
  }
  if (partName === 'quick-jumper') {
    return QuickJumperPart
  }
  return EmptyPart
}

defineExpose({
  goTo,
  goToPrevPage,
  goToNextPage,
  changePageSize,
  submitJump,
})
</script>

<style scoped lang="scss">
@use './async-demo/static/scss/theme.scss';

.pagination-bar {
  @include control-shared;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $spacing-md;
  padding: $spacing-sm $spacing-md;
  background: #fff;
  border: 1px solid $medium-gray;
  border-radius: $border-radius;
  box-shadow: $shadow-light;

  :deep(.quick-jumper) {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: $spacing-xs;

    input {
      width: 80px;
      padding: 6px 10px;
      border: 1px solid $medium-gray;
      border-radius: $border-radius;

      &:focus {
        outline: none;
        border-color: $primary-color;
      }
    }

    .go-btn {
      @include button-shared;
      background-color: $primary-color;
      color: white;
      padding: 6px 10px;

      &:hover {
        background-color: darken($primary-color, 10%);
      }
    }
  }

  :deep(.size-picker) {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: $spacing-xs;

    select {
      padding: 6px 10px;
      border: 1px solid $medium-gray;
      border-radius: $border-radius;

      &:focus {
        outline: none;
        border-color: $primary-color;
      }
    }

    .size-text {
      color: $dark-gray;
      font-family: monospace;
    }
  }

  :deep(.pages) {
    display: flex;
    list-style: none;
    margin: 0;
    padding: 0;
    gap: $spacing-xs;

    .page-number {
      @include button-shared;
      background-color: white;
      border: 1px solid $medium-gray;
      padding: 6px 10px;

      &.active {
        border-color: $primary-color;
        color: $primary-color;
        box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.1);
      }
    }

    .ellipsis {
      color: $secondary-color;
      padding: 0 6px;
    }
  }

  :deep(.pages-wrap) {
    display: flex;
    align-items: center;
    gap: $spacing-sm;

    .page-btn {
      flex-shrink: 0;
      @include button-shared;
      background-color: $light-gray;
      color: $dark-gray;
      padding: 6px 10px;

      &:hover {
        background-color: $medium-gray;
      }

      &:disabled {
        cursor: not-allowed;
        opacity: 0.6;
      }
    }
  }
}
</style>
