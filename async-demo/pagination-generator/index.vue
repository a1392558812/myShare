<template>
  <app-container>
    <layout-com style="width: 400px;" title="分页器生成器" type="panel"
      :addLayerBtnList="[{ label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }]">

      <div>
        <div>当前页：<code>{{ currentPage }}</code></div>
        <div>每页条数：<code>{{ pageSize }}</code></div>
        <div>总页数：<code>{{ totalPageCount }}</code></div>
      </div>

      <control-item label="总条数 (page-total):" inputType="range" v-model.number="pageTotal"
        :slotProps="{ min: MIN_PAGE_TOTAL, max: MAX_PAGE_TOTAL, step: 1 }" />

      <control-item label="页码窗口大小 (page-slot):" inputType="range" v-model.number="pageSlot"
        :slotProps="{ min: MIN_PAGE_SLOT, max: MAX_PAGE_SLOT, step: 1 }" />

      <control-item label="每页条数候选 (page-sizes):" inputType="text" v-model="pageSizesText" label-value="使用英文,进行隔开" />

      <control-item label="当前每页条数 (page-size):" inputType="number" v-model.number="pageSize"
        :slotProps="{ min: 1, max: pageTotal, step: 1 }" />

      <control-item label="跳转至:" :modelValue="jumpPageValue" inputType="number"
        @update:modelValue="(val) => jumpToPage(val)" :slotProps="{ min: 1, max: pageTotal, step: 1 }" />

      <control-item label="展示顺序 (display-order):">
        <selectCom v-model="activeOrderIndex" :options="ORDER_PRESET_LIST.map((item, index) => {
          return {
            label: item.join(' → '),
            value: index,
          }
        })" />
      </control-item>

      <custom-btn-com :disabled="currentPage === 1" @click="paginationRef.goToPrevPage()">上一页</custom-btn-com>
      <custom-btn-com :disabled="currentPage === totalPageCount"
        @click="paginationRef.goToNextPage()">下一页</custom-btn-com>
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <Pagination ref="paginationRef" v-model="currentPage" v-model:page-size="pageSize" :page-total="pageTotal"
          :page-slot="pageSlot" :page-sizes="pageSizes" :display-order="displayOrder">
          <template #pageNumber="{ page, click }">
            <button class="page-number" :class="{ active: page === currentPage }" @click="click">{{ page }}</button>
          </template>

          <template #pageEllipsis="{ page }">
            <span class="ellipsis">{{ page }}</span>
          </template>

          <template #pagePrev="{ click }">
            <button class="page-btn" :disabled="currentPage === 1" @click="click">上一页</button>
          </template>

          <template #pageNext="{ click }">
            <button class="page-btn" :disabled="currentPage === totalPageCount" @click="click">下一页</button>
          </template>
        </Pagination>
      </template>

      <template #code>
        <code-copy-content :code="paginationUsageCode" title="使用示例" />
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import Pagination from './components/index.vue'
import {
  inputCom,
  customBtnCom,
  controlItem,
  codeCopyContent,
  layoutCom,
  appContainer,
  selectCom,
} from '../components/form-control/index.vue'
import baseConfig from '../static/hooks/extends.js'

defineOptions({
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue'),
  }),
})

/** 总条数的可调范围 */
const MIN_PAGE_TOTAL = 1
const MAX_PAGE_TOTAL = 2000

/** 页码窗口大小的可调范围，与分页组件内部限制保持一致 */
const MIN_PAGE_SLOT = 3
const MAX_PAGE_SLOT = 15

/** 展示顺序预设表：每一项的三个区块名顺序即渲染顺序 */
const ORDER_PRESET_LIST = [
  ['pages', 'size-picker', 'quick-jumper'],
  ['size-picker', 'pages', 'quick-jumper'],
  ['quick-jumper', 'pages', 'size-picker'],
]

/** 分页组件实例，用于触发组件内部的分页方法 */
const paginationRef = ref(null)

/** 总条数 */
const pageTotal = ref(200)
/** 页码窗口大小 */
const pageSlot = ref(5)
/** 每页条数候选的输入文本 */
const pageSizesText = ref('10,20,30,50')
/** 待跳转的目标页码 */
const jumpPageValue = ref(1)
/** 当前选中的展示顺序预设下标 */
const activeOrderIndex = ref(0)
/** 当前页码 */
const currentPage = ref(1)
/** 当前每页条数 */
const pageSize = ref(10)

/** 每页条数候选列表：逗号分隔，过滤非法值后去重并升序 */
const pageSizes = computed(() => {
  const sizeList = pageSizesText.value
    .split(',')
    .map((sizeText) => Number(sizeText.trim()))
    .filter((sizeNumber) => Number.isFinite(sizeNumber) && sizeNumber > 0)
  const uniqueSizeList = Array.from(new Set(sizeList))
  return uniqueSizeList.sort((firstSize, secondSize) => firstSize - secondSize)
})

/** 当前生效的展示顺序 */
const displayOrder = computed(() => {
  return ORDER_PRESET_LIST[activeOrderIndex.value] || ORDER_PRESET_LIST[0]
})

/** 总页数 */
const totalPageCount = computed(() => {
  return Math.max(1, Math.ceil(pageTotal.value / pageSize.value))
})

/** 跳转到输入框指定的页码 */
const jumpToPage = (val) => {
  jumpPageValue.value = val
  paginationRef.value.goTo(jumpPageValue.value)
}

watch(pageTotal, (nextPageTotal) => {
  if (currentPage.value > Math.max(1, Math.ceil(nextPageTotal / pageSize.value))) {
    currentPage.value = Math.max(1, Math.ceil(nextPageTotal / pageSize.value))
  }
})

watch(pageSize, () => {
  if (currentPage.value > totalPageCount.value) {
    currentPage.value = totalPageCount.value
  }
})

watch(pageSizes, (nextPageSizes) => {
  if (nextPageSizes.length && !nextPageSizes.includes(pageSize.value)) {
    pageSize.value = nextPageSizes[0]
  }
})

/** 根据当前参数生成分页组件的使用示例代码 */
const paginationUsageCode = computed(() => {
  const orderText = displayOrder.value.map((partName) => `'${partName}'`).join(', ')
  return `<Pagination
  v-model="currentPage"
  v-model:page-size="pageSize"
  :page-total="${pageTotal.value}"
  :page-slot="${pageSlot.value}"
  :page-sizes="[${pageSizes.value.join(', ')}]"
  :display-order="[${orderText}]">
  <template #pageNumber="{ page, click }">
    <button :class="{ active: page === currentPage }" @click="click">{{ page }}</button>
  </template>
</Pagination>`
})
</script>
