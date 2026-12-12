<template>
  <app-container>
    <layout-com :style="{ width: '400px' }" title="Pane 分配器" type="panel" :addLayerBtnList="[
      { label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }
    ]">
      <control-item label="垂直布局:" inputType="checkbox" v-model="vertical" :label-value="vertical ? '垂直' : '水平'" />

      <control-item label="按比例调整布局（逗号分隔）:" inputType="text" v-model="defaultProportion" :label-value="defaultProportion"
        :slotProps="{ placeholder: '1,2,1' }" />

      <control-item label="全局minSize:" inputType="number" v-model="minSize" :label-value="`${minSize}px`"
        :slotProps="{ min: 0 }" />

      <control-item label="全局maxSize:" inputType="number" v-model="maxSize" :label-value="`${maxSize}px`"
        :slotProps="{ min: 0 }" />

      <controlItem label="手动触发 size 调节（单位:px）:">
        <div v-for="(item, index) in paneList" :key="index" style="display: flex; align-items: center; gap: 5px;">
          <div>窗格-{{ index }}</div>
          <inputBtn type="number" :modelValue="item.size" @update:modelValue="(val) => updatePaneSize(val, index)" />
        </div>
      </controlItem>
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <div style="width:600px; height: 660px; border: 1px solid #000; overflow: auto;">
          <Allotment ref="allotmentRef" :vertical="vertical" :default-proportion="defaultProportion.split(',')"
            :min-size="minSize" :max-size="maxSize" @startDragging="(data) => onListenEmit(data, 'startDragging')"
            @handleDragging="(data) => onListenEmit(data, 'handleDragging')"
            @stopDragging="(data) => onListenEmit(data, 'stopDragging')" @layoutError="handleLayoutError">
            <Pane v-for="(item, index) in paneList" :key="index" :min-size="item.minSize" :max-size="item.maxSize">
              <template #default="{ size, isDragging }">
                <div v-if="!item.children || !item.children.length" class="pane-demo" :style="item.style">
                  <h3>窗格 {{ index }}</h3>
                  <p>{{ vertical ? '垂直布局' : '水平布局' }}</p>
                  <p>这是第{{ index }}个窗格的内容区域。</p>
                  <div>minSize: {{ item.minSize || 'undefined' }}</div>
                  <div>maxSize: {{ item.maxSize || 'undefined' }}</div>
                  <div>size: {{ size }}</div>
                  <div>isDragging: {{ isDragging }}</div>
                </div>
                <template v-else>
                  <Allotment :vertical="!vertical" :default-proportion="defaultProportion.split(',')"
                    :min-size="minSize" :max-size="maxSize"
                    @startDragging="(data) => onListenEmit(data, 'startDragging')"
                    @handleDragging="(data) => onListenEmit(data, 'handleDragging')"
                    @stopDragging="(data) => onListenEmit(data, 'stopDragging')" @layoutError="handleLayoutError">
                    <Pane v-for="(childItem, childIndex) in item.children" :key="childIndex"
                      :min-size="childItem.minSize" :max-size="childItem.maxSize">
                      <template #default="{ size: childSize, isDragging: childIsDragging }">
                        <div :style="childItem.style" class="pane-demo">
                          <h3>窗格 {{ index }}-{{ childIndex }}</h3>
                          <p>{{ !vertical ? '垂直布局' : '水平布局' }}</p>
                          <p>这是第{{ index }}-{{ childIndex }}个窗格的内容区域</p>
                          <div>minSize: {{ childItem.minSize || 'undefined' }}</div>
                          <div>maxSize: {{ childItem.maxSize || 'undefined' }}</div>
                          <div>fathSize: {{ size }}</div>
                          <div>size: {{ childSize }}</div>
                          <div>isDragging: {{ childIsDragging }}</div>
                        </div>
                      </template>
                    </Pane>
                  </Allotment>
                </template>
              </template>
            </Pane>
          </Allotment>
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
import Allotment from './components/index.vue'
import Pane from './components/item.vue'
import { toastFun } from '../components/toast/index.js'
import inputBtn from '../components/input-btn/index.vue'
import {
  controlItem,
  customBtnCom,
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

const toastContentStyle = {
  overflow: 'auto',
  whiteSpace: 'normal',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  wordBreak: 'break-all',
}

const allotmentRef = ref(null)
const vertical = ref(false)
const defaultProportion = ref('1,2,1')
const minSize = ref(100)
const maxSize = ref(999)

const paneList = ref([
  { style: { backgroundColor: 'rgba(255, 208, 255, 0.04)' }, children: [] },
  {
    children: [
      { style: { backgroundColor: 'rgba(255, 208, 28, 0.04)' }, maxSize: 999 },
      { style: { backgroundColor: 'rgba(255, 28, 208, 0.04)' }, minSize: 300, maxSize: 999 },
      { style: { backgroundColor: 'rgba(25, 208, 208, 0.04)' }, minSize: 100, maxSize: 999 },
    ],
  },
  { style: { backgroundColor: 'rgba(208, 255, 255, 0.04)' }, minSize: 150 },
])

/** 生成 Allotment / Pane 的使用示例代码 */
const exampleCode = computed(() => `<Allotment :vertical="${vertical.value}" :default-proportion="[${defaultProportion.value.split(',')}]" :min-size="${minSize.value}" :max-size="${maxSize.value}" @startDragging="onStartDragging" @handleDragging="onHandleDragging" @stopDragging="onStopDragging" @layoutError="onLayoutError">
  <Pane v-for="(item, index) in ${JSON.stringify(paneList.value)}" :key="index" :min-size="item.minSize" :max-size="item.maxSize">
    <template #default="{ size, isDragging }">
      <div v-if="!item.children || !item.children.length" class="pane-demo">
        <h3>窗格 {{ index }}</h3>
        <div>size: {{ size }}</div>
        <div>isDragging: {{ isDragging }}</div>
      </div>
      <template v-else>
        <Allotment :vertical="!${vertical.value}" :default-proportion="[${defaultProportion.value.split(',')}]" :min-size="${minSize.value}" :max-size="${maxSize.value}">
          <Pane v-for="(childItem, childIndex) in item.children" :key="childIndex"
            :min-size="childItem.minSize" :max-size="childItem.maxSize">
            <template #default="{ size: childSize, isDragging }">
              <div class="pane-demo">
                <h3>窗格 {{ index }}-{{ childIndex }}</h3>
                <div>fathSize: {{ size }}</div>
                <div>size: {{ childSize }}</div>
                <div>isDragging: {{ isDragging }}</div>
              </div>
            </template>
          </Pane>
        </Allotment>
      </template>
    </template>
  </Pane>
</Allotment>`)

/** 将按钮内输入框的值应用到第 index 个窗格 */
const updatePaneSize = (inputValue, index) => {
  const targetPane = allotmentRef.value?.panes[index]
  if (!targetPane) {
    return
  }
  const clampedSize = Math.min(Math.max(Number(inputValue) || 0, minSize.value), maxSize.value)
  allotmentRef.value.updatePaneSize(targetPane.id, clampedSize)
}

/** 用 toast 展示拖拽事件摘要（size 可能是响应式 ref 或已解包的数值） */
const onListenEmit = (payload, eventName) => {
  const targetPane = payload.panes[payload.index]
  const currentSize = typeof targetPane?.size === 'number' ? targetPane.size : (targetPane?.size?.value ?? 0)
  toastFun.open({
    message: `${eventName}: 窗格 ${payload.index} size=${currentSize}px`,
    contentStyle: toastContentStyle,
  })
}

/** 用 toast 展示布局错误 */
const handleLayoutError = (error) => {
  toastFun.open({
    message: `布局错误: ${error.message}`,
    contentStyle: toastContentStyle,
  })
}
</script>
