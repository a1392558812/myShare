<template>
  <appContainer>
    <layoutCom style="width: 460px;" title="翻翻书（3D 图书）" type="panel"
      :addLayerBtnList="[{ label: '显示源码', callback: () => openDialog({ overlayStyle: { zIndex: 1000 } }) }]">
      <div>
        <customBtnCom @click="addPage">添加新页</customBtnCom>
        <customBtnCom :disabled="pages.length <= 1" @click="removePage">删除最后一页</customBtnCom>
      </div>

      <controlItem label="拖拽灵敏度:" :label-value="dragSensitivity.toFixed(2)">
        <inputCom type="range" :min="0.8" :max="3" :step="0.1" :modelValue="dragSensitivity"
          @update:modelValue="(value) => updateField('dragSensitivity', value)" />
      </controlItem>

      <controlItem label="每一页是否正反两面显示:">
        <inputCom type="checkbox" :modelValue="doubleSided"
          @update:modelValue="(value) => updateField('doubleSided', value)" />
      </controlItem>

      <controlItem label="封面（正面）内容:">
        <inputCom type="text" :modelValue="coverFront" placeholder="封面标题"
          @update:modelValue="(value) => updateField('coverFront', value)" />
      </controlItem>

      <controlItem label="封面（背面）内容:">
        <inputCom type="text" :modelValue="coverBack" placeholder="封面背面文字"
          @update:modelValue="(value) => updateField('coverBack', value)" />
      </controlItem>

      <controlItem label="封底（正面）内容:">
        <inputCom type="text" :modelValue="backFront" placeholder="封底正面内容"
          @update:modelValue="(value) => updateField('backFront', value)" />
      </controlItem>

      <controlItem label="封底（背面）内容:">
        <inputCom type="text" :modelValue="backBack" placeholder="封底背面内容"
          @update:modelValue="(value) => updateField('backBack', value)" />
      </controlItem>

      <controlItem label="操作：拖拽书页或滚动滚轮均可翻页">
        <div>
          <customBtnCom @click="prevPage">上一页</customBtnCom>
          <span>{{ currentPage }} / {{ totalPages }}</span>
          <customBtnCom @click="nextPage">下一页</customBtnCom>
        </div>

        <div style="display: flex; align-items: center; gap: 5px;">
          <span>跳转到</span>
          <inputBtn type="number" :modelValue="currentPage" @update:modelValue="onGotoPage" />
        </div>
      </controlItem>

      <controlItem label="内页内容:">
        <div v-for="(page, pageIndex) in pages" :key="pageIndex"
          style="border: 1px solid #ccc; padding: 10px; margin-bottom: 10px;">
          <controlItem :label="`第 ${pageIndex + 1} 页内容`">
            <inputCom type="text" :modelValue="page.front" placeholder="正面内容"
              @update:modelValue="(value) => updatePage(pageIndex, 'front', value)" />
            <inputCom v-if="doubleSided" type="text" :modelValue="page.back" placeholder="背面内容"
              @update:modelValue="(value) => updatePage(pageIndex, 'back', value)" />
          </controlItem>
        </div>

      </controlItem>
    </layoutCom>

    <layoutCom style="min-width: 520px;" title="预览" type="preview">
      <template #preview>
        <div>
          <FlipBook ref="flipBookRef" :pages="pages" :cover-front="coverFront" :cover-back="coverBack"
            :back-front="backFront" :back-back="backBack" :double-sided="doubleSided" :width="200" :height="300"
            :drag-sensitivity="dragSensitivity" @currentPageChange="onCurrentPageChange"
            @totalPagesChange="onTotalPagesChange" />
        </div>
      </template>

      <template #code>
        <codeCopyContent :code="usageCode" title="使用示例" />
      </template>
    </layoutCom>
  </appContainer>
</template>

<script setup>
import { ref, computed } from 'vue'
import FlipBook from './components/index.vue'
import inputBtn from '../components/input-btn/index.vue'
import {
  inputCom,
  customBtnCom,
  controlItem,
  codeCopyContent,
  layoutCom,
  appContainer
} from '../components/form-control/index.vue'
import baseConfig from '../static/hooks/extends.js'

defineOptions({
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue')
  })
})

const dragSensitivity = ref(1.5)
const doubleSided = ref(true)
const coverFront = ref('Books封面-大标题')
const coverBack = ref('封面背面')
const backFront = ref('封底正面')
const backBack = ref('谢谢阅读')
const flipBookRef = ref(null)
const currentPage = ref(0)
const totalPages = ref(0)

const fieldRefs = {
  dragSensitivity,
  doubleSided,
  coverFront,
  coverBack,
  backFront,
  backBack,
  currentPage
}

/** 生成 10 页初始内容 */
const createInitialPages = () => {
  return Array.from({ length: 10 }, (item, index) => {
    return {
      front: `第 ${index + 1} 页`,
      back: `第 ${index + 1} 页背面`
    }
  })
}

const pages = ref(createInitialPages())

/** 按字段名写回表单值 */
const updateField = (fieldName, value) => {
  fieldRefs[fieldName].value = value
}

/** 修改某一页的正面或背面文字 */
const updatePage = (pageIndex, faceName, value) => {
  pages.value[pageIndex][faceName] = value
}

const addPage = () => {
  pages.value.push({
    front: `新页 ${pages.value.length + 1}`,
    back: `新页背面 ${pages.value.length + 1}`
  })
}

const removePage = () => {
  if (pages.value.length > 1) {
    pages.value.pop()
  }
}

const onCurrentPageChange = (currentPageValue) => {
  currentPage.value = currentPageValue
}

const onTotalPagesChange = (totalPagesValue) => {
  totalPages.value = totalPagesValue
}

const prevPage = () => {
  flipBookRef.value.prevPage()
}

const nextPage = () => {
  flipBookRef.value.nextPage()
}

/** 跳转到输入的页码，超出总页数时钳到最后一页 */
const onGotoPage = (value) => {
  console.log('onGotoPage', value)
  updateField('currentPage', value)
  const targetPage = Math.round(Number(currentPage.value)) || 0
  flipBookRef.value.goTo(Math.min(targetPage, totalPages.value))
}

const usageCode = computed(() => {
  return [
    '<FlipBook',
    '  ref="flipBookRef"',
    '  :pages="pages"',
    `  cover-front="${coverFront.value}"`,
    `  cover-back="${coverBack.value}"`,
    `  back-front="${backFront.value}"`,
    `  back-back="${backBack.value}"`,
    `  :double-sided="${doubleSided.value}"`,
    '  :width="200"',
    '  :height="300"',
    `  :drag-sensitivity="${dragSensitivity.value}"`,
    '  @currentPageChange="onCurrentPageChange"',
    '  @totalPagesChange="onTotalPagesChange"',
    '/>',
    '',
    '// 通过组件 ref 翻页：',
    '// flipBookRef.value.nextPage() / prevPage() / goTo(2)'
  ].join('\n')
})
</script>
