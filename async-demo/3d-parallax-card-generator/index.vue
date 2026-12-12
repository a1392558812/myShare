<template>
  <app-container>
    <layout-com title="3D 视差卡片生成器" type="panel"
      :addLayerBtnList="[{ label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }]">

      <control-item label="视差敏感度:" inputType="range" v-model.number="settings.sensitivity"
        :label-value="settings.sensitivity.toFixed(1)" :slotProps="{ min: 0.1, max: 30, step: 0.1 }" />

      <control-item label="卡片背景 Z轴偏移:" inputType="range" v-model.number="zOffsets.background"
        :label-value="`${zOffsets.background}px`" :slotProps="{ min: -500, max: 500, step: 1 }" />

      <control-item label="卡片标题 Z轴偏移:" inputType="range" v-model.number="zOffsets.title"
        :label-value="`${zOffsets.title}px`" :slotProps="{ min: -500, max: 500, step: 1 }" />

      <control-item label="卡片描述 Z轴偏移:" inputType="range" v-model.number="zOffsets.description"
        :label-value="`${zOffsets.description}px`" :slotProps="{ min: -500, max: 500, step: 1 }" />

      <control-item label="卡片按钮 Z轴偏移:" inputType="range" v-model.number="zOffsets.button"
        :label-value="`${zOffsets.button}px`" :slotProps="{ min: -500, max: 500, step: 1 }" />

      <template v-for="(element, elementIndex) in customElements" :key="elementIndex">
        <control-item :label="`自定义元素 ${elementIndex + 1} Z轴偏移:`" inputType="range"
          v-model.number="zOffsets[`element${elementIndex}`]" :slotProps="{ min: -500, max: 500, step: 1 }">
          <template #value>
            <span>{{ zOffsets[`element${elementIndex}`] }}px</span>
            <custom-btn-com @click.stop="removeCustomElement(elementIndex)">🗑️</custom-btn-com>
          </template>
        </control-item>
      </template>

      <div class="action-row">
        <custom-btn-com :disabled="customElements.length >= 3" @click="addCustomElement">+ 添加元素</custom-btn-com>
      </div>

      <div class="preset-row">
        <custom-btn-com v-for="preset in presetList" :key="preset.key" @click="loadPreset(preset.key)">
          {{ preset.label }}
        </custom-btn-com>
      </div>
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <div class="card-stage">
          <ParallaxCard :z-offsets="zOffsets" :sensitivity="settings.sensitivity" :elements="customElements.length"
            :title="cardContent.title" :description="cardContent.description" :button-text="cardContent.buttonText">
            <template v-slot:title>{{ cardContent.title }}</template>
            <template v-slot:description>{{ cardContent.description }}</template>
            <template v-slot:button>
              <button class="card-button">{{ cardContent.buttonText }}</button>
            </template>

            <template v-for="(element, elementIndex) in customElements" :key="elementIndex"
              :v-slot:[`element-${elementIndex}`]>
              <div class="custom-element-content">
                <div class="element-dot" :style="{ backgroundColor: element.color }"></div>
              </div>
            </template>
          </ParallaxCard>
        </div>
      </template>

      <template #code>
        <code-copy-content :code="generateUsageExample" title="使用示例" />
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import ParallaxCard from './components/index.vue'
import {
  customBtnCom,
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

/** 卡片文案内容 */
const cardContent = reactive({
  title: '3D 视差卡片',
  description: '使用鼠标移动来体验视差效果，每个元素都有独立的 z 轴深度',
  buttonText: '探索更多',
})

/** 视差交互参数 */
const settings = reactive({
  sensitivity: 2,
})

/** 各图层的 z 轴偏移量，键名与 ParallaxCard 内部图层一一对应 */
const zOffsets = reactive({
  background: 0,
  title: 100,
  description: 200,
  button: 300,
})

/** 自定义元素列表（上限 3 个） */
const customElements = ref([])

/** 自定义元素的随机取色盘 */
const COLOR_PALETTE = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD']

/** 预设样式表：每个预设包含 z 轴偏移与敏感度 */
const PRESET_TABLE = {
  basic: {
    zOffsets: { background: 0, title: 30, description: 20, button: 10, decorationTop: 5, decorationBottom: 8 },
    sensitivity: 2,
  },
  strong: {
    zOffsets: { background: 0, title: 100, description: 70, button: 40, decorationTop: 20, decorationBottom: 30 },
    sensitivity: 5,
  },
  subtle: {
    zOffsets: { background: 0, title: 10, description: 5, button: 3, decorationTop: 2, decorationBottom: 4 },
    sensitivity: 0.8,
  },
  extreme: {
    zOffsets: { background: 0, title: 200, description: 150, button: 100, decorationTop: 50, decorationBottom: 80 },
    sensitivity: 10,
  },
  reset: {
    zOffsets: { background: 0, title: 30, description: 20, button: 10, decorationTop: 5, decorationBottom: 8 },
    sensitivity: 2,
  },
}

/** 预设按钮配置（展示顺序与文案） */
const presetList = [
  { key: 'basic', label: '基础视差' },
  { key: 'strong', label: '强烈视差' },
  { key: 'extreme', label: '极端视差' },
  { key: 'subtle', label: '微妙视差' },
  { key: 'reset', label: '重置' },
]

/** 从取色盘中随机返回一个颜色值 */
const getRandomColor = () => {
  return COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)]
}

/** 新增一个自定义元素（达到上限 3 个时不再添加），并初始化其 z 轴偏移 */
const addCustomElement = () => {
  if (customElements.value.length >= 3) {
    return
  }
  const elementIndex = customElements.value.length
  customElements.value.push({ color: getRandomColor() })
  zOffsets[`element${elementIndex}`] = 10 - elementIndex * 5
}

/** 移除指定下标的自定义元素，并顺延清理对应的 z 轴偏移键 */
const removeCustomElement = (elementIndex) => {
  customElements.value.splice(elementIndex, 1)
  for (let shiftIndex = elementIndex; shiftIndex < customElements.value.length; shiftIndex++) {
    zOffsets[`element${shiftIndex}`] = zOffsets[`element${shiftIndex + 1}`] || 0
  }
  delete zOffsets[`element${customElements.value.length}`]
}

/** 应用指定预设：清空自定义元素，重置 z 轴偏移与敏感度 */
const loadPreset = (presetKey) => {
  const selectedPreset = PRESET_TABLE[presetKey]
  customElements.value = []
  Object.keys(zOffsets).forEach((offsetKey) => {
    delete zOffsets[offsetKey]
  })
  Object.assign(zOffsets, selectedPreset.zOffsets)
  settings.sensitivity = selectedPreset.sensitivity
}

/** 生成组件的使用示例字符串 */
const generateUsageExample = computed(() => {
  return `<ParallaxCard
  :z-offsets="zOffsets"
  :sensitivity="${settings.sensitivity}"
  :elements="${customElements.value.length}"
  title="${cardContent.title}"
  description="${cardContent.description}"
  button-text="${cardContent.buttonText}">
</ParallaxCard>`
})
</script>

<style scoped lang="scss">
@use './async-demo/static/scss/theme.scss';

.action-row {
  display: flex;
  gap: $spacing-sm;
}

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-sm;
}

.card-stage {
  @include control-shared;
  min-height: 480px;
  display: flex;
  justify-content: center;
  align-items: center;
  background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
}

.custom-element-content {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;

  .element-dot {
    width: 50px;
    height: 50px;
    border-radius: 50%;
    opacity: 0.8;
  }
}
</style>
