<template>
  <div ref="previewRef" class="gic-preview" :class="{ 'is-dragging': isDragging }" :style="previewWrapStyle"
    @wheel.prevent="onWheel" @pointerdown="onPointerDown" @click="onPreviewClick">
    <img v-if="src" ref="imgRef" class="gic-image" :src="src" alt="预览图片" :style="imageTransformStyle" draggable="false"
      @load="onImageLoad" @error="onImageError" />
    <div v-else class="gic-empty">请选择本地图片或输入图片链接</div>
    <div v-if="src" class="gic-zoom-badge">{{ zoomPercentText }}</div>
    <canvas ref="canvasRef" class="gic-hidden-canvas"></canvas>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { createRgba, rgbaToHex } from '../../components/color-picker/index.js';

/** 滚轮单档缩放倍率 */
const ZOOM_WHEEL_STEP = 1.2;
/** 缩放倍率安全下限，避免缩放到 0 后布局测量失效 */
const MIN_SAFE_SCALE = 0.01;
/** 判定为拖拽的最小位移（像素），小于该值仍视为点击 */
const DRAG_START_DISTANCE = 3;

/**
 * 图片取色组件：将图片绘制到隐藏画布做颜色量化统计并输出主色列表；
 * 同时支持在包裹层上滚轮以鼠标位置为中心缩放、拖拽平移图片，并点击拾取像素颜色。
 * @property {String} src - 图片地址（网络地址、dataURL 或 ObjectURL）
 * @property {Number} levels - 颜色量化级数（4 ~ 64）
 * @property {Number} minSaturation - 参与统计的最小饱和度（0 ~ 1）
 * @property {Number} minLightness - 参与统计的最小亮度（0 ~ 1）
 * @property {Number} maxLightness - 参与统计的最大亮度（0 ~ 1）
 * @property {Number} innerCrop - 四边内裁剪比例（0 ~ 0.3）
 * @property {Boolean} excludeCornerBg - 是否过滤与四角背景色相近的像素
 * @property {Number} bgTolerance - 背景颜色容差（0 ~ 255）
 * @property {Number} alphaThreshold - 透明度过滤阈值（0 ~ 255）
 * @property {Number} zoomMin - 缩放最小倍数
 * @property {Number} zoomMax - 缩放最大倍数
 */
const props = defineProps({
  src: { type: String, default: '' },
  levels: { type: Number, default: 16 },
  minSaturation: { type: Number, default: 0.25 },
  minLightness: { type: Number, default: 0.08 },
  maxLightness: { type: Number, default: 0.92 },
  innerCrop: { type: Number, default: 0.1 },
  excludeCornerBg: { type: Boolean, default: true },
  bgTolerance: { type: Number, default: 40 },
  alphaThreshold: { type: Number, default: 0 },
  zoomMin: { type: Number, default: 0.01 },
  zoomMax: { type: Number, default: 100 },
  previewWrapStyle: {
    type: Object,
    default: () => {
      return {};
    },
  },
});

const emits = defineEmits(['colorChange', 'pick']);

const canvasRef = ref(null);
const imgRef = ref(null);
const previewRef = ref(null);

/** 当前缩放倍率 */
const currentScale = ref(1);
/** 当前横向平移量（相对图片未变换时的布局位置） */
const offsetX = ref(0);
/** 当前纵向平移量（相对图片未变换时的布局位置） */
const offsetY = ref(0);
/** 是否正在拖拽平移图片 */
const isDragging = ref(false);
/** 拖拽起点信息：指针坐标与拖拽开始时的平移量 */
let dragStartState = null;
/** 本次按压是否发生了有效拖拽位移，用于区分点击取色与拖拽 */
let hasDragged = false;

/** 图片变换样式：以图片左上角为原点平移并缩放 */
const imageTransformStyle = computed(() => {
  return {
    transform: `translate(${offsetX.value}px, ${offsetY.value}px) scale(${currentScale.value})`,
  };
});

/** 当前缩放倍率的百分比文本 */
const zoomPercentText = computed(() => {
  return `${(currentScale.value * 100).toFixed(2)}%`;
});

/**
 * 读取归一化后的缩放区间：上下限颠倒或非法值时自动纠正。
 * @returns {Array<Number>} [最小倍率, 最大倍率]
 */
const getScaleLimits = () => {
  const rawMin = Number.isFinite(props.zoomMin) ? props.zoomMin : 1;
  const rawMax = Number.isFinite(props.zoomMax) ? props.zoomMax : 1;
  const lowerLimit = Math.max(MIN_SAFE_SCALE, Math.min(rawMin, rawMax));
  const upperLimit = Math.max(lowerLimit, Math.max(rawMin, rawMax));
  return [lowerLimit, upperLimit];
};

/**
 * 将目标倍率限制在缩放区间内。
 * @param {Number} scaleValue - 目标倍率
 * @returns {Number} 限制后的倍率
 */
const clampScale = (scaleValue) => {
  const [lowerLimit, upperLimit] = getScaleLimits();
  return Math.min(upperLimit, Math.max(lowerLimit, scaleValue));
};

/**
 * 计算单轴方向上允许的平移量：未超出容器时限制图片完整显示在容器内，超出容器时限制图片边界贴住容器边界。
 * @param {Number} currentOffset - 当前平移量
 * @param {Number} imageSize - 图片未缩放时的布局尺寸
 * @param {Number} previewSize - 容器可视尺寸
 * @param {Number} scaleValue - 当前缩放倍率
 * @returns {Number} 修正后的平移量
 */
const calcAxisOffset = (currentOffset, imageSize, previewSize, scaleValue) => {
  const centeredLayoutOffset = (previewSize - imageSize) / 2;
  const scaledSize = imageSize * scaleValue;
  const firstBoundOffset = -centeredLayoutOffset;
  const secondBoundOffset = previewSize - scaledSize - centeredLayoutOffset;
  const minOffset = Math.min(firstBoundOffset, secondBoundOffset);
  const maxOffset = Math.max(firstBoundOffset, secondBoundOffset);
  return Math.min(maxOffset, Math.max(minOffset, currentOffset));
};

/** 按容器尺寸修正平移量，避免图片被拖出预览区 */
const clampOffset = () => {
  const imageElement = imgRef.value;
  const previewElement = previewRef.value;
  if (!imageElement || !previewElement) {
    return;
  }
  // 用布局尺寸而非 getBoundingClientRect：后者受未同步的 transform 影响，缩放瞬间会读到旧值
  const imageWidth = imageElement.offsetWidth;
  const imageHeight = imageElement.offsetHeight;
  const previewWidth = previewElement.clientWidth;
  const previewHeight = previewElement.clientHeight;
  if (!imageWidth || !imageHeight || !previewWidth || !previewHeight) {
    return;
  }
  offsetX.value = calcAxisOffset(offsetX.value, imageWidth, previewWidth, currentScale.value);
  offsetY.value = calcAxisOffset(offsetY.value, imageHeight, previewHeight, currentScale.value);
};

/**
 * 以指定视口坐标为中心缩放图片，保证该坐标下的像素位置保持不动。
 * @param {Number} nextScale - 目标缩放倍率
 * @param {Number} clientX - 缩放中心横坐标（视口坐标）
 * @param {Number} clientY - 缩放中心纵坐标（视口坐标）
 */
const zoomAtPoint = (nextScale, clientX, clientY) => {
  const imageElement = imgRef.value;
  if (!imageElement) {
    return;
  }
  const imageRect = imageElement.getBoundingClientRect();
  // 缩放中心在图片未变换布局坐标系中的位置
  const anchorX = (clientX - imageRect.left) / currentScale.value;
  const anchorY = (clientY - imageRect.top) / currentScale.value;
  const layoutLeft = imageRect.left - offsetX.value;
  const layoutTop = imageRect.top - offsetY.value;

  currentScale.value = nextScale;
  offsetX.value = clientX - layoutLeft - anchorX * nextScale;
  offsetY.value = clientY - layoutTop - anchorY * nextScale;
  clampOffset();
};

/**
 * 滚轮缩放：向上放大、向下缩小，始终以鼠标位置为缩放中心。
 * @param {WheelEvent} event - 滚轮事件
 */
const onWheel = (event) => {
  if (!imgRef.value) {
    return;
  }
  const wheelBase = event.deltaY > 0 ? currentScale.value / ZOOM_WHEEL_STEP : currentScale.value * ZOOM_WHEEL_STEP;
  const nextScale = clampScale(wheelBase);
  if (nextScale === currentScale.value) {
    return;
  }
  zoomAtPoint(nextScale, event.clientX, event.clientY);
};

/** 重置缩放与平移，回到初始自适应显示 */
const resetZoom = () => {
  currentScale.value = clampScale(1);
  offsetX.value = 0;
  offsetY.value = 0;
  clampOffset();
};

/**
 * 读取图片指定像素点的颜色信息。
 * @param {Number} naturalX - 图片原始像素横坐标
 * @param {Number} naturalY - 图片原始像素纵坐标
 * @returns {{ x: Number, y: Number, hex: String, rgb: String, rgba: String } | null} 像素颜色信息（含透明通道）
 */
const readColorAt = (naturalX, naturalY) => {
  const canvas = canvasRef.value;
  if (!canvas || !canvas.width || !canvas.height) {
    return null;
  }
  const rawX = Math.floor(naturalX);
  const rawY = Math.floor(naturalY);
  if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) {
    return null;
  }
  const pixelX = Math.min(canvas.width - 1, Math.max(0, rawX));
  const pixelY = Math.min(canvas.height - 1, Math.max(0, rawY));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const pixel = context.getImageData(pixelX, pixelY, 1, 1).data;
  const rgbaText = createRgba(pixel[0], pixel[1], pixel[2], (pixel[3] / 255).toFixed(2));
  return {
    x: pixelX,
    y: pixelY,
    hex: rgbaToHex(rgbaText),
    rgb: `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`,
    rgba: rgbaText,
  };
};

/**
 * 拖拽起点记录：拖拽事件绑定在包裹层上，避免缩小后图片过小难以点中。
 * @param {PointerEvent} event - 指针按下事件
 */
const onPointerDown = (event) => {
  if (!imgRef.value || event.button !== 0) {
    return;
  }
  isDragging.value = true;
  hasDragged = false;
  dragStartState = {
    pointerX: event.clientX,
    pointerY: event.clientY,
    offsetX: offsetX.value,
    offsetY: offsetY.value,
  };
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
};

/**
 * 拖拽平移：按指针相对起点的位移更新图片平移量，指针移出包裹层后依然生效。
 * @param {PointerEvent} event - 指针移动事件
 */
const onPointerMove = (event) => {
  if (!isDragging.value || !dragStartState) {
    return;
  }
  const deltaX = event.clientX - dragStartState.pointerX;
  const deltaY = event.clientY - dragStartState.pointerY;
  if (Math.abs(deltaX) >= DRAG_START_DISTANCE || Math.abs(deltaY) >= DRAG_START_DISTANCE) {
    hasDragged = true;
  }
  offsetX.value = dragStartState.offsetX + deltaX;
  offsetY.value = dragStartState.offsetY + deltaY;
  clampOffset();
};

/** 拖拽结束（抬起或取消）：清理状态并移除全局监听 */
const onPointerUp = () => {
  if (!isDragging.value) {
    return;
  }
  isDragging.value = false;
  dragStartState = null;
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerUp);
};

/**
 * 点击包裹层时按当前缩放比例换算到原图像素坐标并拾取颜色，拖拽结束后的点击不计入取色。
 * @param {MouseEvent} event - 点击事件
 */
const onPreviewClick = (event) => {
  if (hasDragged) {
    hasDragged = false;
    return;
  }
  const imageElement = imgRef.value;
  const canvas = canvasRef.value;
  if (!imageElement || !canvas || !canvas.width) {
    return;
  }
  const imageRect = imageElement.getBoundingClientRect();
  if (!imageRect.width || !imageRect.height) {
    return;
  }
  const isInsideImage = event.clientX >= imageRect.left && event.clientX <= imageRect.right
    && event.clientY >= imageRect.top && event.clientY <= imageRect.bottom;
  if (!isInsideImage) {
    return;
  }
  const naturalX = (event.clientX - imageRect.left) * (canvas.width / imageRect.width);
  const naturalY = (event.clientY - imageRect.top) * (canvas.height / imageRect.height);
  const pickedColor = readColorAt(naturalX, naturalY);
  if (!pickedColor) {
    return;
  }
  emits('pick', pickedColor);
};

/** 图片加载完成（含替换图片）后重新提取主色 */
const onImageLoad = () => {
  clampOffset();
  extractDominantColors();
};

/** 图片加载失败时清空调色板 */
const onImageError = () => {
  emits('colorChange', []);
};

/** 图片被清空时同步清空调色板，切换图片时重置缩放 */
watch(() => {
  return props.src;
}, (nextSrc) => {
  resetZoom();
  if (!nextSrc) {
    emits('colorChange', []);
  }
});

/** 缩放极值变化时把当前倍率收敛回合法区间 */
watch(() => {
  return [props.zoomMin, props.zoomMax];
}, () => {
  const limitedScale = clampScale(currentScale.value);
  if (limitedScale === currentScale.value) {
    return;
  }
  currentScale.value = limitedScale;
  offsetX.value = 0;
  offsetY.value = 0;
  clampOffset();
});

/** 任一取色参数变化时重新提取主色 */
watch(() => {
  return [
    props.levels,
    props.minSaturation,
    props.minLightness,
    props.maxLightness,
    props.innerCrop,
    props.excludeCornerBg,
    props.bgTolerance,
    props.alphaThreshold,
  ];
}, (nextValues, previousValues) => {
  if (nextValues.some((value, valueIndex) => {
    return value !== previousValues[valueIndex];
  })) {
    extractDominantColors();
  }
});

onMounted(() => {
  window.addEventListener('resize', clampOffset);
});

onUnmounted(() => {
  window.removeEventListener('resize', clampOffset);
  onPointerUp();
});

defineExpose({
  getColorAt: readColorAt,
  resetZoom,
});

/**
 * 统计图片四角采样区域的平均颜色，用于过滤背景色。
 * @param {Uint8ClampedArray} imageData - 画布像素数据
 * @param {Number} imageWidth - 图片宽度
 * @param {Number} imageHeight - 图片高度
 * @returns {Array<Number>} 四角区域的平均 RGB 颜色
 */
const calcCornerMeanColor = (imageData, imageWidth, imageHeight) => {
  const sampleSize = Math.max(2, Math.floor(Math.min(imageWidth, imageHeight) * 0.02));
  const cornerOrigins = [
    [0, 0],
    [Math.max(0, imageWidth - sampleSize), 0],
    [0, Math.max(0, imageHeight - sampleSize)],
    [Math.max(0, imageWidth - sampleSize), Math.max(0, imageHeight - sampleSize)],
  ];

  let sumRed = 0;
  let sumGreen = 0;
  let sumBlue = 0;
  let sampleCount = 0;

  cornerOrigins.forEach(([startX, startY]) => {
    const endX = Math.min(startX + sampleSize, imageWidth);
    const endY = Math.min(startY + sampleSize, imageHeight);
    for (let pixelY = startY; pixelY < endY; pixelY++) {
      for (let pixelX = startX; pixelX < endX; pixelX++) {
        const pixelOffset = (pixelY * imageWidth + pixelX) * 4;
        sumRed += imageData[pixelOffset];
        sumGreen += imageData[pixelOffset + 1];
        sumBlue += imageData[pixelOffset + 2];
        sampleCount++;
      }
    }
  });

  if (!sampleCount) {
    return [0, 0, 0];
  }
  return [
    Math.round(sumRed / sampleCount),
    Math.round(sumGreen / sampleCount),
    Math.round(sumBlue / sampleCount),
  ];
};

/**
 * 将图片绘制到隐藏画布，按颜色量化分桶统计并输出主色列表。
 */
const extractDominantColors = () => {
  const imageElement = imgRef.value;
  const canvas = canvasRef.value;
  if (!imageElement || !canvas || !imageElement.naturalWidth) {
    return;
  }

  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    return;
  }

  const imageWidth = imageElement.naturalWidth;
  const imageHeight = imageElement.naturalHeight;
  canvas.width = imageWidth;
  canvas.height = imageHeight;
  context.drawImage(imageElement, 0, 0, imageWidth, imageHeight);
  const { data } = context.getImageData(0, 0, imageWidth, imageHeight);

  const levelCount = Math.max(4, Math.min(64, props.levels || 16));
  const levelStep = 256 / levelCount;

  const cropMargin = Math.floor(
    Math.min(imageWidth, imageHeight) * Math.max(0, Math.min(0.3, props.innerCrop || 0))
  );
  const cropStartX = cropMargin;
  const cropStartY = cropMargin;
  const cropEndX = imageWidth - cropMargin;
  const cropEndY = imageHeight - cropMargin;

  const backgroundColorMean = props.excludeCornerBg
    ? calcCornerMeanColor(data, imageWidth, imageHeight)
    : [0, 0, 0];
  const bgTolerance = Math.max(0, Math.min(255, props.bgTolerance || 0));
  const alphaThreshold = Math.max(0, Math.min(255, props.alphaThreshold || 0));

  const bucketCountMap = new Map();
  const bucketSumMap = new Map();

  for (let pixelOffset = 0; pixelOffset < data.length; pixelOffset += 4) {
    const red = data[pixelOffset];
    const green = data[pixelOffset + 1];
    const blue = data[pixelOffset + 2];
    const alpha = data[pixelOffset + 3];

    if (alpha <= alphaThreshold) {
      continue;
    }

    const pixelIndex = pixelOffset / 4;
    const pixelX = pixelIndex % imageWidth;
    const pixelY = Math.floor(pixelIndex / imageWidth);
    if (pixelX < cropStartX || pixelX >= cropEndX || pixelY < cropStartY || pixelY >= cropEndY) {
      continue;
    }

    if (props.excludeCornerBg && colorDistance([red, green, blue], backgroundColorMean) <= bgTolerance) {
      continue;
    }

    const { saturation, lightness } = rgbToHsl(red, green, blue);
    if (saturation < props.minSaturation) {
      continue;
    }
    if (lightness > props.maxLightness || lightness < props.minLightness) {
      continue;
    }

    const redLevel = Math.min(levelCount - 1, Math.floor(red / levelStep));
    const greenLevel = Math.min(levelCount - 1, Math.floor(green / levelStep));
    const blueLevel = Math.min(levelCount - 1, Math.floor(blue / levelStep));
    const bucketKey = (redLevel * levelCount + greenLevel) * levelCount + blueLevel;

    bucketCountMap.set(bucketKey, (bucketCountMap.get(bucketKey) || 0) + 1);
    const bucketSum = bucketSumMap.get(bucketKey) || [0, 0, 0, 0];
    bucketSum[0] += red;
    bucketSum[1] += green;
    bucketSum[2] += blue;
    bucketSum[3] += alpha;
    bucketSumMap.set(bucketKey, bucketSum);
  }

  if (!bucketCountMap.size) {
    emits('colorChange', []);
    return;
  }

  const sortedBuckets = [...bucketCountMap.entries()]
    .sort((firstBucket, secondBucket) => {
      return secondBucket[1] - firstBucket[1];
    });
  const nextPalette = sortedBuckets.map(([bucketKey, bucketCount]) => {
    const averageColor = bucketSumMap.get(bucketKey)
      .map((sumValue) => {
        return Math.round(sumValue / bucketCount);
      });
    const rgbaText = createRgba(
      averageColor[0],
      averageColor[1],
      averageColor[2],
      (averageColor[3] / 255).toFixed(2)
    );
    return {
      hex: rgbaToHex(rgbaText, 8),
      rgba: rgbaText,
    };
  });

  emits('colorChange', nextPalette);
};

/**
 * 将 RGB 颜色转换为 HSL 分量。
 * @param {Number} red - 红通道（0 ~ 255）
 * @param {Number} green - 绿通道（0 ~ 255）
 * @param {Number} blue - 蓝通道（0 ~ 255）
 * @returns {{ hue: Number, saturation: Number, lightness: Number }} 各分量范围均为 0 ~ 1
 */
const rgbToHsl = (red, green, blue) => {
  const normalizedRed = red / 255;
  const normalizedGreen = green / 255;
  const normalizedBlue = blue / 255;
  const maxChannel = Math.max(normalizedRed, normalizedGreen, normalizedBlue);
  const minChannel = Math.min(normalizedRed, normalizedGreen, normalizedBlue);
  const lightness = (maxChannel + minChannel) / 2;
  const channelDelta = maxChannel - minChannel;

  if (!channelDelta) {
    return { hue: 0, saturation: 0, lightness };
  }

  const saturation = lightness > 0.5
    ? channelDelta / (2 - maxChannel - minChannel)
    : channelDelta / (maxChannel + minChannel);

  let hue = 0;
  if (maxChannel === normalizedRed) {
    hue = (normalizedGreen - normalizedBlue) / channelDelta + (normalizedGreen < normalizedBlue ? 6 : 0);
  } else if (maxChannel === normalizedGreen) {
    hue = (normalizedBlue - normalizedRed) / channelDelta + 2;
  } else {
    hue = (normalizedRed - normalizedGreen) / channelDelta + 4;
  }
  hue /= 6;

  return { hue, saturation, lightness };
};

/**
 * 计算两个 RGB 颜色之间的欧氏距离。
 * @param {Array<Number>} firstColor - 第一个颜色 [r, g, b]
 * @param {Array<Number>} secondColor - 第二个颜色 [r, g, b]
 * @returns {Number} 颜色距离
 */
const colorDistance = (firstColor, secondColor) => {
  const deltaRed = firstColor[0] - secondColor[0];
  const deltaGreen = firstColor[1] - secondColor[1];
  const deltaBlue = firstColor[2] - secondColor[2];
  return Math.sqrt(deltaRed * deltaRed + deltaGreen * deltaGreen + deltaBlue * deltaBlue);
};
</script>

<style scoped lang="scss">
@use './async-demo/static/scss/theme.scss';

.gic-preview {
  @include control-shared;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 360px;
  background: #ffffff;
  border: 1px solid $medium-gray;
  border-radius: $border-radius;
  overflow: hidden;
  cursor: grab;
  user-select: none;

  &.is-dragging {
    cursor: grabbing;

    .gic-image {
      cursor: grabbing;
    }
  }

  .gic-image {
    max-width: 100%;
    max-height: 100%;
    transform-origin: 0 0;
    will-change: transform;
    cursor: crosshair;
    user-select: none;
    -webkit-user-drag: none;
  }

  .gic-empty {
    color: $secondary-color;
    font-size: 14px;
  }

  .gic-zoom-badge {
    position: absolute;
    right: $spacing-sm;
    bottom: $spacing-sm;
    padding: 2px $spacing-sm;
    border-radius: $border-radius;
    background-color: rgba(0, 0, 0, 0.55);
    color: #ffffff;
    font-size: 12px;
    pointer-events: none;
  }
}

.gic-hidden-canvas {
  position: absolute;
  left: -9999px;
  top: -9999px;
  width: 0;
  height: 0;
}
</style>
