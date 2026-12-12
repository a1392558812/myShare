<template>
  <app-container>
    <layout-com style="width: 400px;" title="Tips 气泡生成器" type="panel" :addLayerBtnList="[{
      label: '查看源码',
      callback: () => {
        openDialog({ overlayStyle: { zIndex: 1000 } })
      }
    }]">
      <control-item label="文本:" inputType="text" v-model="text" :label-value="' ' + ''" />

      <control-item label="背景色:" :label-value="backgroundColor">
        <colorPicker :tipsStyle="{ transform: 'translateX(0)' }" v-model="backgroundColor" />
      </control-item>

      <control-item label="文本色:" :label-value="color">
        <colorPicker :tipsStyle="{ transform: 'translateX(0)' }" v-model="color" />
      </control-item>

      <control-item label="圆角:" inputType="number" v-model.number="radius" :label-value="`${radius}px`"
        :slotProps="{ min: 0, max: 32, step: 1 }" />

      <control-item label="气泡 padding:" inputType="number" v-model.number="padding" :label-value="`${padding}px`"
        :slotProps="{ min: 4, max: 30, step: 1 }" />

      <control-item label="边框宽度:" inputType="number" v-model.number="borderWidth" :label-value="`${borderWidth}px`"
        :slotProps="{ min: 0, max: 16, step: 1 }" />

      <control-item label="边框颜色:" :label-value="borderColor">
        <colorPicker :tipsStyle="{ transform: 'translateX(0)' }" v-model="borderColor" />
      </control-item>

      <control-item label="箭头位置:">
        <select-com v-model="position" :options="positionOptions" />
      </control-item>

      <control-item label="箭头大小:" inputType="number" v-model.number="arrowSize" :label-value="`${arrowSize}px`"
        :slotProps="{ min: 4, max: 48, step: 1 }" />

      <control-item label="箭头偏移:" inputType="range" v-model.number="offset" :label-value="`${offset}px`"
        :slotProps="{ min: -200, max: 200, step: 1 }" />
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <div class="bubble-preview">
          <Bubble :text="text" :position="position" :offset="`${offset}px`" :arrow-size="arrowSize"
            :arrow-border-width="borderWidth" :border-color="borderColor" :border-width="borderWidth"
            :background-color="backgroundColor" :color="color" :radius="`${radius}px`" :padding="`${padding}px`"
            @updateStyle="updateStyle" />
        </div>
      </template>

      <template #code>
        <code-copy-content v-for="codeSection in codeSectionList" :key="codeSection.key"
          :code="generatedCode[codeSection.key]" :title="codeSection.label" />
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, reactive } from 'vue'
import Bubble from './components/index.vue'
import { colorPicker } from '../components/color-picker/index.js'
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

const text = ref('这是一条提示🐮🐮气泡')
const backgroundColor = ref('rgba(255, 255, 255, 1)')
const color = ref('rgba(0, 0, 0, 1)')
const radius = ref(8)
const padding = ref(12)
const borderWidth = ref(1)
const borderColor = ref('rgba(17, 24, 39, 1)')
const position = ref('top')
const arrowSize = ref(8)
const offset = ref(0)

const positionOptions = [
  { value: 'top', label: '上' },
  { value: 'right', label: '右' },
  { value: 'bottom', label: '下' },
  { value: 'left', label: '左' },
]

const codeSectionList = [
  { key: 'html', label: 'HTML 代码' },
  { key: 'css', label: 'CSS 代码' },
]

const generatedCode = reactive({
  html: '',
  css: '',
})

/** 将组件内联样式对象格式化为带缩进的 CSS 声明 */
const formatStyleRules = (styleObject) => {
  return Object.entries(styleObject).map(([propertyName, propertyValue]) => {
    const cssPropertyName = propertyName
      .replace(/[A-Z]/g, (matchedCharacter) => {
        return `-${matchedCharacter.toLowerCase()}`
      })
      .replace(/^-/, '')
    return `  ${cssPropertyName}: ${propertyValue};`
  }).join('\n')
}

/** 根据气泡组件的最新样式同步 HTML 与 CSS 使用示例 */
const updateStyle = (styleSnapshot) => {
  let arrowBorderHtml = ''
  let arrowBorderCss = ''

  if (borderWidth.value) {
    arrowBorderHtml = `    <!-- 叠两个三角：上层为填充色，下层为边框色 -->\n` +
      `    <div class="arrow-border-style"></div>\n`
    arrowBorderCss = `.arrow-border-style {\n` +
      `${formatStyleRules(styleSnapshot.arrowBorderStyle)}\n` +
      `}\n`
  }

  generatedCode.html = `<template>\n` +
    `  <div class="bubbleStyle">\n` +
    `    <slot>{{ text }}</slot>\n` +
    arrowBorderHtml +
    `    <div class="arrow-fill-style"></div>\n` +
    `  </div>\n` +
    `</template>\n`
  generatedCode.css = `.bubbleStyle {\n` +
    `${formatStyleRules(styleSnapshot.bubbleStyle)}\n` +
    `}\n` +
    arrowBorderCss +
    `.arrow-fill-style {\n` +
    `${formatStyleRules(styleSnapshot.arrowFillStyle)}\n` +
    `}\n`
}
</script>

<style scoped lang="scss">
.bubble-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
}
</style>