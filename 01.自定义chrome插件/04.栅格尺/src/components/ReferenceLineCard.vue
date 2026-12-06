<template>
  <div class="reference-line-card">
    <div class="reference-line-card__header">
      <span class="reference-line-card__label">参考线 {{ index + 1 }}</span>
      <button class="button-remove" type="button" title="删除" @click="emit('remove')">×</button>
    </div>
    <div class="field-row field-row--three">
      <NumberInput
        label="X坐标"
        unit="px"
        :model-value="line.x"
        :min="0"
        :step="1"
        @update:model-value="handleNumberUpdate({ x: $event })"
      />
      <NumberInput
        label="Y坐标"
        unit="px"
        :model-value="line.y"
        :min="0"
        :step="1"
        @update:model-value="handleNumberUpdate({ y: $event })"
      />
      <NumberInput
        label="角度"
        unit="°"
        :model-value="line.angle"
        :min="0"
        :max="360"
        :step="1"
        @update:model-value="handleNumberUpdate({ angle: $event })"
      />
    </div>
    <div class="field-row">
      <div class="field">
        <label class="label">颜色</label>
        <RgbaPicker :model-value="line.color" @update:model-value="handleColorUpdate" />
      </div>
      <NumberInput
        label="粗细"
        unit="px"
        :model-value="line.thickness"
        :min="0.5"
        :max="20"
        :step="0.5"
        @update:model-value="handleNumberUpdate({ thickness: $event })"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import NumberInput from './NumberInput.vue'
import RgbaPicker from './RgbaPicker.vue'
import type { ReferenceLine } from '@/core/settings'

defineProps<{
  line: ReferenceLine
  index: number
}>()

const emit = defineEmits<{
  remove: []
  update: [patch: Partial<ReferenceLine>]
}>()

/**
 * 透传数值字段变更
 * @param patch 需要更新的字段
 */
const handleNumberUpdate = (patch: Partial<ReferenceLine>): void => {
  emit('update', patch)
}

/**
 * 透传颜色变更
 * @param color 新的 rgba 颜色
 */
const handleColorUpdate = (color: string): void => {
  emit('update', { color })
}
</script>
