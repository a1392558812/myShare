<template>
  <app-container>
    <layout-com style="width: 350px;" title="阴影层控制" type="panel"
      :addLayerBtnList="[{ label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }]">
      <custom-btn-com :disabled="shadowLayers.length >= MAX_LAYER_COUNT" @click="addShadowLayer">
        + 添加阴影层
      </custom-btn-com>

      <div v-for="(layer, layerIndex) in shadowLayers" :key="layerIndex" :style="{
        border: `1px solid ${activeLayerIndex === layerIndex ? '#000' : '#eee'}`,
        padding: '10px'
      }" @click="setActiveLayer(layerIndex)">
        <div>阴影层-{{ layerIndex + 1 }}</div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 5px;">
          <div>visible:{{ layer.visible + '' }}</div>
          <div style="display: flex; align-items: center; gap: 5px;">
            <custom-btn-com :title="layer.visible ? '隐藏此层' : '显示此层'" @click.stop="toggleLayerVisibility(layerIndex)">
              {{ layer.visible ? '隐藏' : '显示' }}
            </custom-btn-com>
            <custom-btn-com title="删除此层" :disabled="shadowLayers.length <= 1"
              @click.stop="removeShadowLayer(layerIndex)">
              删除
            </custom-btn-com>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 5px;">
          <control-item label="X轴偏移" inputType="range" v-model.number="layer.x" :label-value="`${layer.x}px`"
            :slotProps="{ min: -50, max: 50, step: 1 }" />

          <control-item label="Y轴偏移" inputType="range" v-model.number="layer.y" :label-value="`${layer.y}px`"
            :slotProps="{ min: -50, max: 50, step: 1 }" />

          <control-item label="模糊半径" inputType="range" v-model.number="layer.blur" :label-value="`${layer.blur}px`"
            :slotProps="{ min: 0, max: 100, step: 1 }" />

          <control-item label="扩散半径" inputType="range" v-model.number="layer.spread" :label-value="`${layer.spread}px`"
            :slotProps="{ min: -50, max: 50, step: 1 }" />

          <control-item label="阴影颜色" inputType="color" v-model="layer.color" />

          <control-item label="不透明度" inputType="range" v-model.number="layer.opacity"
            :label-value="layer.opacity.toFixed(2)" :slotProps="{ min: 0, max: 1, step: 0.01 }" />

          <control-item label="内阴影" inputType="checkbox" v-model="layer.inset" />

        </div>
      </div>

      <control-item label="预设">
        <div style="display: flex; align-items: center; gap: 5px; flex-wrap: wrap;">
          <custom-btn-com v-for="preset in presetList" :key="preset.key" @click="loadPreset(preset.key)">
            {{ preset.label }}
          </custom-btn-com>
        </div>
      </control-item>

    </layout-com>

    <layout-com style="min-width: 800px;" title="预览" type="preview">
      <template #preview>
        <div :style="[{
          height: '400px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '20px',
        }, boxShadowStyle]">
          多层阴影效果
        </div>
      </template>

      <template #code>
        <code-copy-content :code="boxShadowCSS" title="CSS 代码" />
        <code-copy-content :code="usageExampleCode" title="使用示例" />
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, computed } from 'vue';
import {
  controlItem,
  customBtnCom,
  codeCopyContent,
  layoutCom,
  appContainer,
} from '../components/form-control/index.vue';
import baseConfig from '../static/hooks/extends.js';

defineOptions({
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue'),
  }),
});

/** 阴影层数量上限 */
const MAX_LAYER_COUNT = 5;

/** 创建单层阴影配置，层序越大默认偏移与模糊越明显 */
const createShadowLayer = (layerIndex = 0) => {
  return {
    x: 2 + layerIndex * 3,
    y: 2 + layerIndex * 3,
    blur: 5 + layerIndex * 5,
    spread: 1 + layerIndex * 2,
    color: layerIndex === 0 ? '#000000' : '#4a90e2',
    opacity: 0.3 + layerIndex * 0.1,
    inset: false,
    visible: true,
  };
};

/** 预设样式表：每个预设为一组完整的阴影层配置 */
const PRESET_TABLE = {
  'soft-glow': [
    { x: 0, y: 0, blur: 10, spread: 0, color: '#4f46e5', opacity: 0.3, inset: false, visible: true },
    { x: 0, y: 0, blur: 20, spread: 0, color: '#8b5cf6', opacity: 0.2, inset: false, visible: true },
    { x: 0, y: 0, blur: 30, spread: 0, color: '#ec4899', opacity: 0.1, inset: false, visible: true },
  ],
  layered: [
    { x: 1, y: 1, blur: 0, spread: 1, color: '#000000', opacity: 0.2, inset: false, visible: true },
    { x: 3, y: 3, blur: 0, spread: 3, color: '#000000', opacity: 0.1, inset: false, visible: true },
    { x: 5, y: 5, blur: 10, spread: 5, color: '#000000', opacity: 0.05, inset: false, visible: true },
  ],
  neon: [
    { x: 0, y: 0, blur: 5, spread: 0, color: '#39ff14', opacity: 0.7, inset: false, visible: true },
    { x: 0, y: 0, blur: 10, spread: 0, color: '#39ff14', opacity: 0.5, inset: false, visible: true },
    { x: 0, y: 0, blur: 15, spread: 0, color: '#39ff14', opacity: 0.3, inset: false, visible: true },
  ],
  reset: [createShadowLayer(0)],
};

/** 预设按钮配置（展示顺序与文案） */
const presetList = [
  { key: 'soft-glow', label: '柔和发光' },
  { key: 'layered', label: '分层阴影' },
  { key: 'neon', label: '霓虹效果' },
  { key: 'reset', label: '重置' },
];

/** 当前所有阴影层 */
const shadowLayers = ref([createShadowLayer(0)]);

/** 当前高亮（正在编辑）的阴影层下标 */
const activeLayerIndex = ref(0);

/** 设置当前高亮的阴影层 */
const setActiveLayer = (layerIndex) => {
  activeLayerIndex.value = layerIndex;
};

/** 新增阴影层（达到上限时不再添加） */
const addShadowLayer = () => {
  if (shadowLayers.value.length >= MAX_LAYER_COUNT) {
    return;
  }
  shadowLayers.value.push(createShadowLayer(shadowLayers.value.length));
  activeLayerIndex.value = shadowLayers.value.length - 1;
};

/** 删除指定阴影层（至少保留一层，并修正高亮下标） */
const removeShadowLayer = (layerIndex) => {
  if (shadowLayers.value.length <= 1) {
    return;
  }
  shadowLayers.value.splice(layerIndex, 1);
  if (activeLayerIndex.value >= shadowLayers.value.length) {
    activeLayerIndex.value = shadowLayers.value.length - 1;
  }
};

/** 切换指定阴影层的显示状态 */
const toggleLayerVisibility = (layerIndex) => {
  shadowLayers.value[layerIndex].visible = !shadowLayers.value[layerIndex].visible;
};

/** 将十六进制颜色与不透明度组合为 rgba 字符串 */
const getColorWithOpacity = (layer) => {
  const red = parseInt(layer.color.slice(1, 3), 16);
  const green = parseInt(layer.color.slice(3, 5), 16);
  const blue = parseInt(layer.color.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${layer.opacity})`;
};

/** 将单层阴影配置格式化为 box-shadow 片段 */
const formatShadowFragment = (layer) => {
  const insetPrefix = layer.inset ? 'inset ' : '';
  return `${insetPrefix}${layer.x}px ${layer.y}px ${layer.blur}px ${layer.spread}px ${getColorWithOpacity(layer)}`;
};

/** 当前可见的阴影层（隐藏层不参与预览与代码生成） */
const visibleLayers = computed(() => {
  return shadowLayers.value.filter((layer) => {
    return layer.visible;
  });
});

/** 预览区使用的 box-shadow 样式 */
const boxShadowStyle = computed(() => {
  return {
    boxShadow: visibleLayers.value.map(formatShadowFragment).join(', '),
  };
});

/** 生成的 CSS 代码文本（层数超过 2 时换行展示） */
const boxShadowCSS = computed(() => {
  if (visibleLayers.value.length === 0) {
    return 'box-shadow: none;';
  }
  const fragments = visibleLayers.value.map(formatShadowFragment);
  const joinWith = fragments.length > 2 ? ',\n  ' : ', ';
  return `box-shadow: ${fragments.join(joinWith)};`;
});

/** 生成的使用示例代码文本 */
const usageExampleCode = computed(() => {
  return `.your-element {
  ${boxShadowCSS.value}
}`;
});

/** 应用指定预设：深拷贝配置，避免与预设表共享引用 */
const loadPreset = (presetKey) => {
  shadowLayers.value = PRESET_TABLE[presetKey].map((layer) => {
    return { ...layer };
  });
  activeLayerIndex.value = 0;
};
</script>
