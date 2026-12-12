<template>
  <app-container>
    <layout-com style="width: 400px" title="Marquee 跑马灯" type="panel"
      :addLayerBtnList="[{ label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }]">

      <control-item label="auto-fill：重复填充空白" inputType="checkbox" v-model="autoFill" />

      <control-item label="speed：像素/秒" inputType="number" v-model.number="speed" :label-value="`${speed} px/s`"
        :slotProps="{ min: 0, max: 300, step: 1 }" />

      <control-item label="direction：方向">
        <selectCom v-model="direction" :options="DIRECTION_OPTIONS" />
      </control-item>

      <control-item label="内容" :label-value="' ' + ''" inputType="textarea" v-model="text"
        :slotProps="{ placeholder: '输入跑马灯内容' }" />
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <div style="height: 160px;">
          <Marquee :auto-fill="autoFill" :speed="speed" :direction="direction">
            <div style="border: 1px solid #2563eb;">{{ text }}</div>
          </Marquee>
        </div>
      </template>

      <template #code>
        <code-copy-content :code="exampleCode" title="使用示例" />
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, computed } from 'vue'
import Marquee from './components/index.vue'
import {
  selectCom,
  controlItem,
  codeCopyContent,
  layoutCom,
  appContainer,
} from '../components/form-control/index.vue'
import baseConfig from '../static/hooks/extends.js'

defineOptions({
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue'),
  }),
})

/** 方向选项表：value 与 Marquee 组件的 direction 入参一一对应 */
const DIRECTION_OPTIONS = [
  { value: 'rtl', label: '右到左' },
  { value: 'ltr', label: '左到右' },
  { value: 'ttb', label: '上到下' },
  { value: 'btt', label: '下到上' },
]

/** 是否自动用内容重复铺满容器空白 */
const autoFill = ref(false)
/** 滚动速度（像素/秒），为 0 时暂停 */
const speed = ref(120)
/** 滚动方向 */
const direction = ref('rtl')
/** 跑马灯展示文本 */
const text = ref('这是一段跑马灯文本 —— Marquee Demo 这是一段跑马灯文本 —— Marquee Demo')



/** 根据当前参数生成 Marquee 组件的使用示例代码 */
const exampleCode = computed(() => {
  return `<div class="marquee-preview" style="height: 160px;">
  <Marquee auto-fill=${autoFill.value} speed=${speed.value} direction="${direction.value}">
    <div class="marquee-item">${text.value}</div>
  </Marquee>
</div>`
})
</script>
