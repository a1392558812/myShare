<template>
  <app-container>
    <layout-com :style="{ width: '400px' }" title="Affix 固钉" type="panel" :addLayerBtnList="[
      { label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }
    ]">
      <control-item label="top（固定后距容器顶部）:" inputType="number" v-model="top" :label-value="`${top}px`"
        :slotProps="{ min: 0, max: 200, step: 1, placeholder: '固定后距滚动容器顶部的距离' }" />

      <control-item label="bottom（固定后距容器底部）:" inputType="number" v-model="bottom" :label-value="`${bottom}px`"
        :slotProps="{ min: 0, max: 200, step: 1, placeholder: '固定后距滚动容器底部的距离' }" />

      <control-item label="placeholder（固定时是否占位）:" :label-value="placeholderValue">
        <select-com v-model="placeholderValue" :options="placeholderOptions" />
      </control-item>

      <div class="log-message">{{ logMessage }}</div>
    </layout-com>

    <layout-com title="预览（容器内滚动）" type="preview">
      <template #preview>
        <div id="affix-scroll" class="scroll-area">
          <div class="spacer">上方内容占位：滚动容器试试</div>
          <Affix target="#affix-scroll" :top="top" :bottom="bottom" :placeholder="placeholderValue === 'true'"
            @reach-top="onAffixReachTop" @reach-bottom="onAffixReachBottom" @scroll="onAffixScroll">
            <div class="affix-demo">
              我是 Affix，滚动容器时会固定在容器顶部 / 底部，top={{ top }} / bottom={{ bottom }}
            </div>
            <template #placeholder>
              <div style="width: 100%; height: 100%; background-color: red; color: #fff;">自定义占位元素</div>
            </template>
          </Affix>
          <div class="spacer">下方内容占位：继续滚动</div>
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
import Affix from './components/index.vue'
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

const logMessage = ref('')

const top = ref(16)
const bottom = ref(16)
const placeholderValue = ref('true')

/** placeholder 可选项（select 组件只回传字符串，使用字符串值） */
const placeholderOptions = [
  { label: 'true', value: 'true' },
  { label: 'false', value: 'false' },
]

/** 进入顶部固定状态 */
const onAffixReachTop = (snapshot) => {
  logMessage.value = `触顶：${JSON.stringify(snapshot)}`
}

/** 进入底部固定状态 */
const onAffixReachBottom = (snapshot) => {
  logMessage.value = `触底：${JSON.stringify(snapshot)}`
}

/** 上一次滚动日志的时间戳，用于节流，避免滚动时高频更新 DOM */
let lastScrollLogAt = 0

/** 非固定状态下滚动（节流 300ms，避免每帧更新 DOM） */
const onAffixScroll = (snapshot) => {
  const now = Date.now()
  if (now - lastScrollLogAt < 300) {
    return
  }
  lastScrollLogAt = now
  logMessage.value = `滚动中：${JSON.stringify(snapshot)}`
}

/** 生成 Affix 使用示例代码 */
const exampleCode = computed(() => {
  return `<div id="affix-scroll" class="scroll-area">
  <Affix target="#affix-scroll" top="${top.value}" bottom="${bottom.value}" placeholder="${placeholderValue.value}">
    <div class="affix-demo">Affix Demo</div>
  </Affix>
</div>`
})
</script>

<style scoped lang="scss">
@use './async-demo/static/scss/theme.scss';

.scroll-area {
  height: 320px;
  overflow: auto;
  background: $light-gray;
  border-radius: $border-radius;
  border: 1px dashed $medium-gray;
  padding: $spacing-lg;
}

.spacer {
  height: 600px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: $dark-gray;
}

.log-message {
  word-break: break-all;
  font-size: 12px;
  line-height: 1.6;
  color: $dark-gray;
}

.affix-demo {
  background: $primary-color;
  color: #fff;
  padding: 10px 12px;
  border-radius: 6px;
  box-shadow: $shadow-light;
  border: 1px solid rgba(255, 255, 255, 0.2);
}
</style>
