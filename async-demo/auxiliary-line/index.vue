<template>
  <app-container>
    <layout-com :style="{ width: '400px' }" title="辅助线生成器" type="panel" :addLayerBtnList="[
      { label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }
    ]">
      <div>
        <span>已有更成熟的第三方库实现该需求：</span>
        <a href="https://github.com/gorkys/vue-draggable-resizable-gorkys"
          target="_blank">vue-draggable-resizable-gorkys</a>
      </div>

      <control-item label="纵向单位 (xUnit):" inputType="range" v-model.number="xUnit" :label-value="`${xUnit}px`"
        :slotProps="{ min: 5, max: 100, step: 5 }" />
      <control-item label="横向单位 (yUnit):" inputType="range" v-model.number="yUnit" :label-value="`${yUnit}px`"
        :slotProps="{ min: 5, max: 100, step: 5 }" />
      <control-item label="吸附距离:" inputType="range" v-model.number="adsorptionDistance"
        :label-value="`${adsorptionDistance}px`" :slotProps="{ min: 1, max: 100, step: 1 }" />
      <control-item label="附近检测阈值:" inputType="number" v-model.number="nearbyThreshold"
        :label-value="`${nearbyThreshold}px`" :slotProps="{ min: 1, max: 1000, step: 1 }" />
      <control-item label="辅助线宽度:" inputType="range" v-model.number="lineWidth" :label-value="`${lineWidth}px`"
        :slotProps="{ min: 0.5, max: 10, step: 0.5 }" />

      <control-item v-for="colorOption in colorOptions" :key="colorOption.key" :label="`${colorOption.label}颜色:`"
        :label-value="rgbaOf(colorOption.key)">
        <input-com v-model="colorOption.color" type="color" />
        <input-com v-model="colorOption.opacity" type="range" :min="0" :max="1" :step="0.01" />
      </control-item>

      <control-item label="启用普通辅助线:" inputType="checkbox" v-model="showGuide" />
      <control-item label="启用特殊辅助线:" inputType="checkbox" v-model="showSpecialGuide" />
      <control-item label="覆盖时显示辅助线:" inputType="checkbox" v-model="showOverlayGuide" />

      <control-item label="拖拽组件（点击添加 / 拖入画布）:">
        <div>
          <div style="padding: 10px; border: 1px solid #ccc; margin-bottom: 10px; border-radius: 8px;"
            v-for="(componentItem, componentIndex) in componentList" :key="componentItem.name" :draggable="true"
            @dragstart="handleButtonDragStart($event, componentItem)">
            <div>组件类型：{{ componentItem.name }}</div>
            <div>初始位置（拖拽时按鼠标位置定位）</div>
            <div>
              <div style="display: flex; align-items: center; gap: 5px;">
                <div style="display: flex; align-items: center; gap: 5px;" v-for="axis in ['x', 'y']" :key="axis">
                  <div>{{ axis }}</div>
                  <input-com style="width: 100px;" type="number" :modelValue="componentItem.position[axis]"
                    @update:model-value="(val) => updateInitialPosition(val, axis, componentIndex)" />
                </div>
                <custom-btn-com style="width: 4em" @click="addSlotItem({
                  name: componentItem.name,
                  initialPosition: { x: componentItem.position.x, y: componentItem.position.y }
                })">添加</custom-btn-com>
              </div>
            </div>
          </div>
        </div>
      </control-item>

      <control-item label="插槽项管理:" :label-value="`当前 ${slotList.length} 个`">
        <div>
          <div v-for="(slotItem, slotIndex) in slotList" :key="slotItem.id"
            style="margin-bottom: 10px; padding: 10px; border: 1px solid #ccc; border-radius: 8px;">
            <div>id: {{ slotItem.id }}</div>
            <div style="display: flex; align-items: center; gap: 5px;">
              <div>z-index:</div>
              <input-com v-model="slotItem.zIndex" type="number" :min="1" :max="9999" />
              <custom-btn-com @click="removeSlotItem(slotIndex)">删除</custom-btn-com>
            </div>
          </div>
        </div>
      </control-item>

      <div>最后移动位置: {{ lastPosition.x }} {{ lastPosition.y }}</div>
      <div>吸附位置: {{ lastAdsorption.x }} {{ lastAdsorption.y }}</div>
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <div style="position: relative; height: 560px;">
          <AuxiliaryLine :x-unit="xUnit" :slot-items="slotList" :y-unit="yUnit" :show-special-guide="showSpecialGuide"
            :line-color="rgbaOf('lineColor')" :active-line-color="rgbaOf('activeLineColor')"
            :special-border-line-color="rgbaOf('specialBorderLineColor')"
            :special-center-line-color="rgbaOf('specialCenterLineColor')" :show-guide="showGuide"
            :show-overlay-guide="showOverlayGuide" :line-width="lineWidth" :nearby-threshold="nearbyThreshold"
            :adsorption-distance="adsorptionDistance" @dragStart="onDragStart" @dragMove="onDragMove"
            @dragEnd="onDragEnd" @add-slot-item="handleItemDropped" @nearbySlotDetected="handleNearbySlotDetected"
            @slotOverlapped="handleSlotOverlapped">
            <template v-for="(slotItem, slotIndex) in slotList" :key="slotItem.id"
              #[`${slotItem.name}-${slotIndex}`]="{ elementId }">
              <component :is="slotItem.name" :elementId="elementId"></component>
            </template>
          </AuxiliaryLine>
        </div>
      </template>

      <template #code>
        <code-copy-content :code="exampleCode" title="使用示例" />
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, reactive, computed } from 'vue';
import AuxiliaryLine from './components/index.vue';
import { toastFun } from '../components/toast/index.js';
import {
  inputCom,
  customBtnCom,
  controlItem,
  codeCopyContent,
  layoutCom,
  appContainer,
} from '../components/form-control/index.vue';
import baseConfig from '../static/hooks/extends.js';
import { slotCom1, slotCom2, slotCom3, slotCom4 } from './components/test.js';

defineOptions({
  name: 'AuxiliaryLineDemo',
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue')
  }),
  components: {
    slotCom1,
    slotCom2,
    slotCom3,
    slotCom4,
  }
})

/** toast 内容区样式：长文本自动换行并居中 */
const toastContentStyle = {
  overflow: 'auto',
  whiteSpace: 'normal',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  wordBreak: 'break-all',
}

/** 将 HEX 颜色与透明度转换为 RGBA 字符串 */
const hexToRgba = (hexColor, alpha = 1) => {
  const hexRegex = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
  const hexMatch = hexColor.match(hexRegex);
  if (!hexMatch) {
    throw new Error('无效的 hex 颜色格式，请使用 3 位或 6 位十六进制');
  }
  const fullHex = hexMatch[1].length === 3
    ? hexMatch[1].split('').map((character) => character + character).join('')
    : hexMatch[1].toLowerCase();
  const red = parseInt(fullHex.slice(0, 2), 16);
  const green = parseInt(fullHex.slice(2, 4), 16);
  const blue = parseInt(fullHex.slice(4, 6), 16);
  const clampedAlpha = Math.min(Math.max(alpha, 0), 1);
  return `rgba(${red}, ${green}, ${blue}, ${clampedAlpha})`;
}

/** 生成符合 RFC 4122 v4 格式的唯一标识 */
const generateUuid = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (placeholder) => {
    const randomDigit = Math.random() * 16 | 0;
    const variantDigit = placeholder === 'x' ? randomDigit : (randomDigit & 0x3 | 0x8);
    return variantDigit.toString(16);
  });
}

const xUnit = ref(20);
const yUnit = ref(20);
const lineWidth = ref(1);
const showOverlayGuide = ref(true);
const showGuide = ref(true);
const showSpecialGuide = ref(true);
const nearbyThreshold = ref(10);
const adsorptionDistance = ref(5);
const lastPosition = ref({ x: 0, y: 0 });
const lastAdsorption = ref({ x: 0, y: 0 });

/** 四组辅助线配色：key 与 AuxiliaryLine 的颜色 prop 一一对应 */
const colorOptions = reactive([
  { key: 'lineColor', label: '普通辅助线', color: '#c8c8c8', opacity: 0.8 },
  { key: 'activeLineColor', label: '普通辅助线激活', color: '#4F46E5', opacity: 0.8 },
  { key: 'specialBorderLineColor', label: '特殊四边辅助线', color: '#f4a3b0', opacity: 0.8 },
  { key: 'specialCenterLineColor', label: '特殊中心辅助线', color: '#a3f4b0', opacity: 0.8 },
]);

/** 按配置键取当前颜色的 RGBA 字符串 */
const rgbaOf = (configKey) => {
  const colorOption = colorOptions.find((option) => option.key === configKey);
  return hexToRgba(colorOption.color, colorOption.opacity);
}

/** 可拖拽添加的组件清单，position 为点击添加时的初始坐标 */
const componentList = ref([
  { name: 'slotCom1', position: { x: 0, y: 0 } },
  { name: 'slotCom2', position: { x: 0, y: 0 } },
  { name: 'slotCom3', position: { x: 0, y: 0 } },
  { name: 'slotCom4', position: { x: 0, y: 0 } },
]);

/** 画布上已添加的插槽项 */
const slotList = ref([
  { name: 'slotCom1', id: generateUuid(), initialPosition: { x: 0, y: 0 }, zIndex: 1 },
]);

/** 限制并写回拖拽组件的初始坐标 */
const updateInitialPosition = (val, axis, componentIndex) => {
  const inputValue = Number(val);
  const clampedValue = Math.min(Math.max(Number.isNaN(inputValue) ? 0 : inputValue, 0), 9999);
  componentList.value[componentIndex].position[axis] = clampedValue;
}

/** 阻止组件按钮内输入框的事件冒泡到外层按钮 */
const stopInputPropagation = (event) => {
  event.stopPropagation();
  event.preventDefault();
}

/** 向画布追加一个插槽项并提示 */
const addSlotItem = (slotConfig) => {
  const newSlotItem = {
    name: slotConfig.name,
    id: generateUuid(),
    initialPosition: slotConfig.initialPosition,
    zIndex: slotConfig.zIndex || 1,
  }
  slotList.value.push(newSlotItem);
  toastFun.open({
    message: `新项已添加到画布:${JSON.stringify(newSlotItem)}`,
    contentStyle: toastContentStyle
  });
}

/** 删除指定下标的插槽项并提示 */
const removeSlotItem = (slotIndex) => {
  slotList.value.splice(slotIndex, 1);
  toastFun.open({
    message: `已删除索引为 ${slotIndex} 的插槽项`,
    contentStyle: toastContentStyle
  });
}

/** 拖拽组件按钮时写入拖拽数据 */
const handleButtonDragStart = (event, componentItem) => {
  event.dataTransfer.setData('text/plain', JSON.stringify({
    name: componentItem.name,
    type: 'slotItem'
  }));
  event.dataTransfer.effectAllowed = 'copy';
}

/** 处理从画布投放进入的组件 */
const handleItemDropped = (droppedData) => {
  if (droppedData.type === 'slotItem') {
    addSlotItem({
      name: droppedData.name,
      initialPosition: droppedData.dropPosition || { x: 40, y: 40 }
    });
  }
}

/** 拖拽开始提示 */
const onDragStart = (event) => {
  toastFun.open({
    message: `鼠标按下:${JSON.stringify(event)}`,
    contentStyle: toastContentStyle
  });
}

/** 拖拽移动提示并记录位置 */
const onDragMove = (event) => {
  lastPosition.value = { x: event.x, y: event.y };
  lastAdsorption.value = { x: event.adsorptionX || 0, y: event.adsorptionY || 0 };
  toastFun.open({
    message: `鼠标移动:${JSON.stringify(event)}`,
    contentStyle: toastContentStyle
  });
}

/** 拖拽结束提示并记录位置 */
const onDragEnd = (event) => {
  lastPosition.value = { x: event.x, y: event.y };
  lastAdsorption.value = { x: event.adsorptionX || 0, y: event.adsorptionY || 0 };
  toastFun.open({
    message: `鼠标移动松开，最终位置:${JSON.stringify(event)}`,
    contentStyle: toastContentStyle
  });
}

/** 检测到附近插槽时提示 */
const handleNearbySlotDetected = (event) => {
  toastFun.open({
    message: `检测到附近插槽:${JSON.stringify(event)}`,
    contentStyle: toastContentStyle
  });
}

/** 插槽重叠时提示 */
const handleSlotOverlapped = (event) => {
  toastFun.open({
    message: `插槽重叠:${JSON.stringify(event)}`,
    contentStyle: toastContentStyle
  });
}

/** 生成 AuxiliaryLine 的使用示例代码 */
const exampleCode = computed(() => {
  return `<AuxiliaryLine
  :x-unit="${xUnit.value}"
  :y-unit="${yUnit.value}"
  :slot-items="slotList"
  :line-color="'${rgbaOf('lineColor')}'"
  :active-line-color="'${rgbaOf('activeLineColor')}'"
  :special-border-line-color="'${rgbaOf('specialBorderLineColor')}'"
  :special-center-line-color="'${rgbaOf('specialCenterLineColor')}'"
  :line-width="${lineWidth.value}"
  :adsorption-distance="${adsorptionDistance.value}"
  :nearby-threshold="${nearbyThreshold.value}"
  :show-guide="${showGuide.value}"
  :show-special-guide="${showSpecialGuide.value}"
  :show-overlay-guide="${showOverlayGuide.value}"
  @dragStart="onDragStart" @dragMove="onDragMove" @dragEnd="onDragEnd">
  <template v-for="(slotItem, index) in slotList" #[slotItem.name + '-' + index]="{ elementId }">
    <component :is="slotItem.name" :elementId="elementId" />
  </template>
</AuxiliaryLine>`
})
</script>
