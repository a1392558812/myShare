<template>
  <app-container @paste="onPaste">
    <layout-com title="图片取色与像素拾取" type="panel" style="width: 400px;"
      :addLayerBtnList="[{ label: '查看源码', callback: () => { openDialog({ overlayStyle: { zIndex: 1000 } }); } }]">

      <div>
        <div>支持屏幕截图后直接在此处粘贴进行转化</div>
        <div>支持复制文件图片、复制base64图片 在此处直接粘贴进行转化</div>
        <div>在预览区滚动滚轮可缩放（以鼠标位置为中心），按住拖拽可平移图片，点击图片即可拾取该像素颜色</div>
      </div>

      <div class="inline-labels">
        <custom-btn-com @click="resetImage">清空</custom-btn-com>
        <custom-btn-com @click="uploadImage">上传图片</custom-btn-com>
        <input ref="fileUploadInputRef" class="file-input" type="file" accept="image/*" @change="onFileChange" />
      </div>

      <control-item label="包裹器宽度:" inputType="number" v-model.number="previewWrapStyle.width"
        :slotProps="{ step: 1 }" />
      <control-item label="包裹器高度:" inputType="number" v-model.number="previewWrapStyle.height"
        :slotProps="{ step: 1 }" />

      <div v-if="imageUrl" class="pick-section">
        <control-item label="缩放最小倍数:" inputType="number" v-model.number="zoomMin"
          :slotProps="{ min: 0.01, max: 100, step: 0.01 }" />

        <control-item label="缩放最大倍数:" inputType="number" v-model.number="zoomMax"
          :slotProps="{ min: 0.01, max: 100, step: 1 }" />

        <custom-btn-com @click="resetZoom">重置缩放</custom-btn-com>

        <control-item label="鼠标点击处选取颜色：">
          <div class="pick-color-chip" :style="{ backgroundColor: selectedColor.rgba }">点击图片区域拾取颜色后，点击按钮复制拾取的颜色</div>
          <custom-btn-com @click="copyColor(selectedColor.hex)">{{ selectedColor.hex || '--' }}</custom-btn-com>
          <custom-btn-com @click="copyColor(selectedColor.rgb)">{{ selectedColor.rgb || '--' }}</custom-btn-com>
          <custom-btn-com @click="copyColor(selectedColor.rgba)">{{ selectedColor.rgba || '--' }}</custom-btn-com>

          <div class="inline-labels">
            <div v-for="key in ['x', 'y']" :key="key" style="flex: 1; overflow: hidden;" class="inline-labels">
              <span>{{ key }}:</span>
              <input-com style="flex: 1; width: 100%;" v-model="selectedColor[key]" type="number" />
            </div>
          </div>
          <custom-btn-com @click="onGetColor">
            {{ `获取图片坐标(${selectedColor.x},${selectedColor.y})处颜色` }}
          </custom-btn-com>
        </control-item>

      </div>

      <control-item label="调色板取色数量:" inputType="number" v-model.number="colorNum"
        :slotProps="{ min: 1, max: 99, step: 1 }" />

      <control-item label="最小饱和度:" inputType="range" v-model.number="minSaturation"
        :label-value="minSaturation.toFixed(2)" :slotProps="{ min: 0, max: 1, step: 0.01 }" />

      <control-item label="最小亮度:" inputType="range" v-model.number="minLightness" :label-value="minLightness.toFixed(2)"
        :slotProps="{ min: 0, max: 1, step: 0.01 }" />

      <control-item label="最大亮度:" inputType="range" v-model.number="maxLightness" :label-value="maxLightness.toFixed(2)"
        :slotProps="{ min: 0, max: 1, step: 0.01 }" />

      <control-item label="内裁剪比例:" inputType="range" v-model.number="innerCrop" :label-value="innerCrop.toFixed(2)"
        :slotProps="{ min: 0, max: 0.3, step: 0.01 }" />

      <control-item label="排除角落背景:" inputType="checkbox" v-model="excludeCornerBg" />

      <control-item label="背景颜色容差:" inputType="number" v-model.number="bgTolerance"
        :slotProps="{ min: 0, max: 255, step: 1 }" />

      <control-item label="透明度过滤阈值:" inputType="range" v-model.number="alphaThreshold"
        :slotProps="{ min: 0, max: 255, step: 1 }" />

      <control-item label="量化强度:" :label-value="levels">
        <select-com :options="LEVEL_OPTIONS" :model-value="levels" @update:model-value="onLevelsChange" />
      </control-item>
    </layout-com>

    <layout-com title="预览" type="preview">
      <template #preview>
        <GetImageColor ref="imagePreviewRef" :previewWrapStyle="{
          width: `${previewWrapStyle.width}px`,
          height: `${previewWrapStyle.height}px`,
        }" :src="imageUrl" :alpha-threshold="alphaThreshold" :levels="levels" :min-saturation="minSaturation"
          :min-lightness="minLightness" :max-lightness="maxLightness" :inner-crop="innerCrop"
          :exclude-corner-bg="excludeCornerBg" :bg-tolerance="bgTolerance" :zoom-min="zoomMin" :zoom-max="zoomMax"
          @color-change="onColorChange" @pick="onPick" />

        <div class="color-section">
          <div>调色板（总取色数量：{{ colorList.length }}）</div>
          <div class="color-palette">
            <div class="inline-labels color-item-wrap" v-for="(colorItem, paletteIndex) in visibleColorList"
              :key="paletteIndex">
              <div class="color-item" :style="{ backgroundColor: colorItem.hex }"></div>
              <div class="color-info">
                <custom-btn-com @click="copyColor(colorItem.hex)">{{ colorItem.hex }}</custom-btn-com>
                <custom-btn-com @click="copyColor(colorItem.rgba)">{{ colorItem.rgba }}</custom-btn-com>
              </div>
            </div>
          </div>
        </div>
      </template>
    </layout-com>
  </app-container>
</template>

<script setup>
import { ref, computed } from 'vue';
import { toastFun } from '../components/toast/index.js';
import baseConfig from '../static/hooks/extends.js';
import {
  appContainer,
  layoutCom,
  controlItem,
  inputCom,
  selectCom,
  customBtnCom,
} from '../components/form-control/index.vue';
import GetImageColor from './components/index.vue';

defineOptions({
  extends: baseConfig({
    customDialog: import('../components/dialog/index.vue'),
  }),
});

/** 量化强度选项：数值越小颜色聚合越强，数值越大保留的细节越多 */
const LEVEL_OPTIONS = [
  { value: 8, label: '8：强聚合，适合 Logo、纯色海报等留白较多的素材' },
  { value: 12, label: '12：兼顾稳定与细节，适合插画与 UI 素材' },
  { value: 16, label: '16：默认平衡点，多数场景可抑制噪声并保留主色' },
  { value: 24, label: '24：细节更丰富，适合多色块或轻渐变图片' },
  { value: 32, label: '32：保留渐变与摄影细节，适合色彩丰富的照片' },
  { value: 48, label: '48：极高细节，仅在需要精细颜色分布时使用' },
  { value: 64, label: '64：超高细节，通常不推荐，仅适合像素较少的图片' },
];

/** 当前图片地址（本地 ObjectURL） */
const imageUrl = ref('');
/** 预览组件引用，用于读取指定像素颜色与重置缩放 */
const imagePreviewRef = ref(null);
/** 缩放最小倍数 */
const zoomMin = ref(0.01);
/** 缩放最大倍数 */
const zoomMax = ref(100);
/** 当前拾取的像素颜色与位置 */
const selectedColor = ref({ hex: '', rgb: '', rgba: '', x: 0, y: 0 });
/** 调色板取色数量 */
const colorNum = ref(8);
/** 子组件返回的调色板颜色列表 */
const colorList = ref([]);
/** 隐藏的文件选择框引用 */
const fileUploadInputRef = ref(null);
/** 颜色量化级数 */
const levels = ref(16);
/** 参与统计的最小饱和度 */
const minSaturation = ref(0);
/** 参与统计的最小亮度 */
const minLightness = ref(0);
/** 参与统计的最大亮度 */
const maxLightness = ref(1);
/** 四边内裁剪比例 */
const innerCrop = ref(0);
/** 是否排除与四角背景色相近的像素 */
const excludeCornerBg = ref(false);
/** 背景颜色容差 */
const bgTolerance = ref(0);
/** 透明度过滤阈值 */
const alphaThreshold = ref(0);
/** 包裹器自定义宽高 */
const previewWrapStyle = ref({
  width: 800,
  height: 360
})

/** 实际展示的调色板条目（受取色数量限制） */
const visibleColorList = computed(() => {
  return colorList.value.slice(0, Math.min(colorNum.value, colorList.value.length));
});


/**
 * 清空当前图片：释放本地 ObjectURL 缓存并重置调色板与拾取结果。
 */
const resetImage = () => {
  URL.revokeObjectURL(imageUrl.value);
  imageUrl.value = '';
  colorList.value = [];
  selectedColor.value = { hex: '', rgb: '', rgba: '', x: 0, y: 0 };
};

/**
 * 切换图片地址，切换前先清理上一张图片与调色板。
 * @param {String} nextUrl - 新的图片地址
 */
const setImageUrl = (nextUrl) => {
  resetImage();
  imageUrl.value = nextUrl;
};

/** 触发隐藏的文件选择框 */
const uploadImage = () => {
  fileUploadInputRef.value.click();
};

/**
 * 选择本地图片后生成可预览的 ObjectURL。
 * @param {Event} event - 文件选择框的 change 事件
 */
const onFileChange = (event) => {
  const selectedFile = event.target.files && event.target.files[0];
  if (!selectedFile) {
    return;
  }
  setImageUrl(URL.createObjectURL(selectedFile));
};

/**
 * 接收子组件提取完成的调色板数据。
 * @param {Array<Object>} paletteList - 颜色列表，元素形如 { hex, rgba }
 */
const onColorChange = (paletteList) => {
  colorList.value = paletteList;
};

/**
 * 接收子组件回传的像素拾取结果。
 * @param {{ x: Number, y: Number, hex: String, rgb: String, rgba: String }} colorInfo - 像素颜色（含透明通道）与原始坐标
 */
const onPick = (colorInfo) => {
  selectedColor.value = colorInfo;
};

/** 重置预览图片的缩放与平移 */
const resetZoom = () => {
  imagePreviewRef.value.resetZoom();
};

/** 按当前输入的像素坐标重新读取颜色 */
const onGetColor = () => {
  const colorInfo = imagePreviewRef.value.getColorAt(selectedColor.value.x, selectedColor.value.y);
  if (!colorInfo) {
    return;
  }
  selectedColor.value = colorInfo;
};

/**
 * 复制颜色值到剪贴板并给出提示。
 * @param {String} colorText - 待复制的颜色文本
 */
const copyColor = (colorText) => {
  if (!colorText) {
    return;
  }
  navigator.clipboard.writeText(colorText).then(() => {
    toastFun.open({
      message: `复制成功：【${colorText}】`,
      style: {
        width: 'auto',
        minWidth: 'auto',
      },
      duration: 2000,
    });
  });
};

/**
 * select 组件回传字符串，统一转换为数字后写入量化级数。
 * @param {String} selectedLevel - 选中的量化级数
 */
const onLevelsChange = (selectedLevel) => {
  levels.value = Number(selectedLevel);
};

/**
 * 处理粘贴：优先读取剪贴板中的图片文件，其次识别图片地址文本。
 * @param {ClipboardEvent} event - 粘贴事件
 */
const onPaste = (event) => {
  const clipboardData = event.clipboardData || window.clipboardData;
  if (!clipboardData) {
    return;
  }

  const clipboardItems = clipboardData.items || [];
  for (let itemIndex = 0; itemIndex < clipboardItems.length; itemIndex++) {
    const clipboardItem = clipboardItems[itemIndex];
    if (clipboardItem.kind === 'file' && clipboardItem.type.startsWith('image/')) {
      const imageFile = clipboardItem.getAsFile && clipboardItem.getAsFile();
      if (imageFile) {
        setImageUrl(URL.createObjectURL(imageFile));
        event.preventDefault();
        return;
      }
    }
  }

  const text = clipboardData.getData ? clipboardData.getData('text') : '';
  const trimmedText = (text || '').trim();
  if (!trimmedText) {
    return;
  }

  if (isDataImageUrl(trimmedText)) {
    setImageUrl(trimmedText);
    event.preventDefault();
  }
};

/**
 * 判断文本是否为 dataURL 形式的图片。
 * @param {String} text - 待判断的文本
 * @returns {Boolean} 是否为 dataURL 图片
 */
const isDataImageUrl = (text) => {
  return /^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(text);
};
</script>

<style scoped lang="scss">
@use './async-demo/static/scss/theme.scss';

.inline-labels {
  display: flex;
  align-items: center;
  gap: $spacing-sm;

  .file-input {
    display: none;
  }
}

.pick-section {
  padding: $spacing-md;
  border-radius: $border-radius;
  border: 1px solid $medium-gray;
  display: flex;
  flex-direction: column;
  gap: $spacing-sm;

  .pick-color-chip {
    width: 100%;
    height: 32px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid $medium-gray;
    border-radius: $border-radius;
  }
}

.color-section {
  padding: $spacing-md;

  .color-palette {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: $spacing-md;

    .color-item-wrap {
      .color-item {
        width: 60px;
        height: 60px;
        border-radius: $border-radius;
        flex-shrink: 0;
      }

      .color-info {
        display: flex;
        flex-direction: column;
        gap: $spacing-xs;
      }
    }
  }
}
</style>
