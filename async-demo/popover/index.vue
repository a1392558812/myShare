<template>
  <app-container>
    <layout-com title="Popover 气泡" type="panel" style="width: 400px"
      :addLayerBtnList="[{ label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }]">
      <control-item label="placement：弹出位置" :label-value="placement">
        <select-com v-model="placement" :options="PLACEMENT_OPTIONS" />
      </control-item>

      <control-item label="空间不足时翻转" inputType="checkbox" v-model="flip" />
      <control-item label="是否显示箭头" inputType="checkbox" v-model="showArrow" />
      <control-item label="悬浮关闭延迟(-1为不关闭)ms" inputType="number" v-model.number="duration"
        :slotProps="{ min: -1, step: 50 }" />
      <control-item label="气泡箭头大小(px)" inputType="number" v-model.number="tipsBubbleArrowSize"
        :slotProps="{ min: 0, max: 30, step: 1 }" />
      <control-item label="气泡边框宽度(px)" inputType="number" v-model.number="tipsBubbleBorderWidth"
        :slotProps="{ min: 0, max: 10, step: 1 }" />
      <control-item label="气泡背景色" inputType="color" v-model="tipsBubbleBackgroundColor" />
      <control-item label="气泡边框颜色" inputType="color" v-model="tipsBubbleBorderColor" />
      <control-item label="气泡圆角(px)" inputType="number" v-model.number="tipsBubbleRadius"
        :slotProps="{ min: 0, max: 32, step: 1 }" />
      <control-item label="tipsBubbleOffset：箭头偏移(px)" inputType="number" v-model.number="tipsBubbleOffset"
        :slotProps="{ min: -200, max: 200, step: 1 }" />

      <control-item label="预览区域 padding 设置(px)" :label-value="previewBoxPaddingText">
        <div class="padding-grid">
          <div class="padding-row" v-for="paddingKey in Object.keys(previewBoxPadding)" :key="paddingKey">
            <span class="padding-label">{{ paddingKey }}</span>
            <input-com type="number" style="flex: 1; width: 100%;" v-model.number="previewBoxPadding[paddingKey]"
              :min="0" :max="2000" :step="1" />
          </div>
        </div>
      </control-item>

      <control-item label="自定义气泡偏移(px)"
        :label-value="`x:${customTipsBubbleOffset.x}px y:${customTipsBubbleOffset.y}px`">
        <div class="padding-grid">
          <div class="padding-row" v-for="offsetAxis in OFFSET_AXES" :key="offsetAxis.key">
            <span class="padding-label">{{ offsetAxis.label }}</span>
            <input-com type="number" style="flex: 1; width: 100%;"
              v-model.number="customTipsBubbleOffset[offsetAxis.key]" :min="-200" :max="200" :step="1" />
          </div>
        </div>
      </control-item>

      <control-item label="气泡 padding 设置(px)" :label-value="tipsBubblePaddingText">
        <div class="padding-grid">
          <div class="padding-row" v-for="paddingKey in Object.keys(tipsBubblePadding)" :key="paddingKey">
            <span class="padding-label">{{ paddingKey }}</span>
            <input-com type="number" style="flex: 1; width: 100%;" v-model.number="tipsBubblePadding[paddingKey]"
              :min="0" :max="2000" :step="1" />
          </div>
        </div>
      </control-item>

      <control-item label="自定义气泡样式(JSON)" inputType="textarea" v-model="computedCustomTipsBubbleStyle"
        :label-value="' ' + ''" :slotProps="{ rows: 4, placeholder: '自定义气泡样式' }" />

      <control-item label="弹层样式(JSON)" :label-value="' ' + ''" inputType="textarea" v-model="computedCustomContentStyle"
        :slotProps="{ rows: 4, placeholder: '自定义弹层样式' }" />

      <control-item label="自定义触发包裹元素样式(JSON)" :label-value="' ' + ''" inputType="textarea"
        v-model="computedCustomPopoverTriggerStyle" :slotProps="{ rows: 4, placeholder: '自定义触发元素样式' }" />

      <control-item label="方法">
        <div class="action-buttons">
          <custom-btn-com @click="open">open()</custom-btn-com>
          <custom-btn-com @click="close">close()</custom-btn-com>
          <custom-btn-com @click="reposition">reposition()</custom-btn-com>
        </div>
      </control-item>
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <div>
          <div class="preview-box" :style="{ padding: previewBoxPaddingStyle }">
            <Popover ref="popoverRef" :placement="placement" :flip="flip" :tipsBubbleOffset="`${tipsBubbleOffset}px`"
              :duration="duration" :show-arrow="showArrow" :custom-content-style="customContentStyle"
              :tips-bubble-arrow-size="tipsBubbleArrowSize" :tips-bubble-border-width="tipsBubbleBorderWidth"
              :tips-bubble-border-color="tipsBubbleBorderColor"
              :tips-bubble-background-color="tipsBubbleBackgroundColor" :tips-bubble-radius="`${tipsBubbleRadius}px`"
              :tips-bubble-padding="tipsBubblePaddingStyle" :custom-tips-bubble-offset="customTipsBubbleOffset"
              :custom-tips-bubble-style="customTipsBubbleStyle"
              :custom-popover-trigger-style="customPopoverTriggerStyle" @insufficient-space="onInsufficient"
              @occluded="onOccluded" @visible="onVisible">
              <template #default>
                <button class="trigger-btn">Hover me</button>
              </template>
              <template #popoverSlot>
                <div>
                  <div>Popover</div>
                  <div>左侧面板调节参数</div>
                  <div>鼠标移入弹层不会立刻关闭。</div>
                </div>
              </template>
            </Popover>
          </div>
        </div>
      </template>

      <template #code>
        <json-editor :editable="jsonEditable" :value="emitData" />
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, computed, reactive } from 'vue'
import Popover from './components/index.vue'
import jsonEditor from '../components/json-editor/index.vue'
import {
  customBtnCom,
  controlItem,
  layoutCom,
  appContainer,
  selectCom,
  inputCom,
} from '../components/form-control/index.vue'
import baseConfig from '../static/hooks/extends.js'

defineOptions({
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue'),
  }),
})

/** 弹出位置可选项 */
const PLACEMENT_OPTIONS = [
  { value: 'top', label: 'top' },
  { value: 'right', label: 'right' },
  { value: 'bottom', label: 'bottom' },
  { value: 'left', label: 'left' },
]

/** 自定义偏移的坐标轴配置 */
const OFFSET_AXES = [
  { key: 'x', label: 'x' },
  { key: 'y', label: 'y' },
]

/** 弹出位置 */
const placement = ref('top')
/** 空间不足时是否翻转 */
const flip = ref(true)
/** 箭头相对中心偏移 */
const tipsBubbleOffset = ref(0)
/** 悬浮关闭延迟，-1 表示不自动关闭 */
const duration = ref(-1)
/** 是否显示箭头 */
const showArrow = ref(true)
/** 自定义气泡偏移 */
const customTipsBubbleOffset = reactive({ x: 0, y: 0 })
/** 预览区域内边距 */
const previewBoxPadding = reactive({ paddingT: 300, paddingR: 0, paddingB: 0, paddingL: 300 })
/** 气泡箭头大小 */
const tipsBubbleArrowSize = ref(8)
/** 气泡边框宽度 */
const tipsBubbleBorderWidth = ref(1)
/** 气泡边框颜色 */
const tipsBubbleBorderColor = ref('#111827')
/** 气泡背景颜色 */
const tipsBubbleBackgroundColor = ref('#ffffff')
/** 气泡圆角 */
const tipsBubbleRadius = ref(8)
/** 气泡内边距 */
const tipsBubblePadding = reactive({ paddingT: 12, paddingR: 12, paddingB: 12, paddingL: 12 })

/** 自定义气泡样式 */
const customTipsBubbleStyle = ref({ minWidth: '280px' })
/** 自定义弹层样式 */
const customContentStyle = ref({ maxWidth: '666px' })
/** 自定义触发元素样式 */
const customPopoverTriggerStyle = ref({ backgroundColor: 'transparent', height: '100px' })

/** 示例数据是否可编辑 */
const jsonEditable = ref(false)

/** 组件事件回传的数据快照 */
const emitData = reactive({
  occludedEmitData: {},
  insufficientEmitData: {},
  visibleEmitData: {},
})

/**
 * 将 padding 四方向值格式化为 CSS padding 字符串
 * @param {{ paddingT: number, paddingR: number, paddingB: number, paddingL: number }} padding - 四方向内边距
 * @returns {string} 形如 "12px 12px 12px 12px" 的字符串
 */
const formatPadding = (padding) => {
  return `${padding.paddingT}px ${padding.paddingR}px ${padding.paddingB}px ${padding.paddingL}px`
}

/** 预览区域内边距样式字符串 */
const previewBoxPaddingStyle = computed(() => {
  return formatPadding(previewBoxPadding)
})

/** 气泡内边距样式字符串 */
const tipsBubblePaddingStyle = computed(() => {
  return formatPadding(tipsBubblePadding)
})

/** 预览区域 padding 展示文本 */
const previewBoxPaddingText = computed(() => {
  return `padding:${formatPadding(previewBoxPadding)}`
})

/** 气泡 padding 展示文本 */
const tipsBubblePaddingText = computed(() => {
  return `padding:${formatPadding(tipsBubblePadding)}`
})

/** 自定义气泡样式的 JSON 文本（双向同步） */
const computedCustomTipsBubbleStyle = computed({
  get() {
    return JSON.stringify(customTipsBubbleStyle.value)
  },
  set(newValue) {
    try {
      customTipsBubbleStyle.value = JSON.parse(newValue || '{}')
    } catch (error) {
      customTipsBubbleStyle.value = {}
    }
  },
})

/** 自定义弹层样式的 JSON 文本（双向同步） */
const computedCustomContentStyle = computed({
  get() {
    return JSON.stringify(customContentStyle.value)
  },
  set(newValue) {
    try {
      customContentStyle.value = JSON.parse(newValue || '{}')
    } catch (error) {
      customContentStyle.value = {}
    }
  },
})

/** 自定义触发元素样式的 JSON 文本（双向同步） */
const computedCustomPopoverTriggerStyle = computed({
  get() {
    return JSON.stringify(customPopoverTriggerStyle.value)
  },
  set(newValue) {
    try {
      customPopoverTriggerStyle.value = JSON.parse(newValue || '{}')
    } catch (error) {
      customPopoverTriggerStyle.value = {}
    }
  },
})

/** Popover 组件实例引用 */
const popoverRef = ref(null)

/** 手动打开弹层 */
const open = () => {
  popoverRef.value?.open()
}

/** 手动关闭弹层 */
const close = () => {
  popoverRef.value?.close()
}

/** 手动重新计算弹层位置 */
const reposition = () => {
  popoverRef.value?.reposition()
}

/** 处理 occluded 事件，记录遮挡状态数据 */
const onOccluded = (data) => {
  emitData.occludedEmitData = data
}

/** 处理 insufficient-space 事件，记录空间不足数据 */
const onInsufficient = (data) => {
  emitData.insufficientEmitData = data
}

/** 处理 visible 事件，记录可见位置数据 */
const onVisible = (data) => {
  emitData.visibleEmitData = data
}
</script>

<style scoped lang="scss">
@use './async-demo/static/scss/theme.scss';

.padding-grid {
  display: flex;
  flex-direction: column;
  gap: $spacing-sm;
  border-radius: $border-radius;
  border: 1px solid $medium-gray;
  padding: $spacing-md;

  .padding-row {
    display: flex;
    align-items: center;
    gap: $spacing-md;

    .padding-label {
      flex-shrink: 0;
      color: $dark-gray;
      font-size: 14px;
    }
  }
}

.action-buttons {
  display: flex;
  gap: $spacing-sm;
}

.preview-box {
  flex-shrink: 0;
  width: 1800px;
  height: 1800px;
  background: $light-gray;
  border: 1px dashed $medium-gray;
  border-radius: $border-radius;
  display: flex;
}

.trigger-btn {
  @include button-shared;
  background-color: $primary-color;
  height: 100px;
  color: white;
}
</style>
