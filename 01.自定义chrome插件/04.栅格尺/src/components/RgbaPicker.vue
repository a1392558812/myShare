<template>
  <div class="rgba-picker">
    <div class="rgba-preview" :style="{ background: modelValue }"></div>
    <input class="rgba-rgb" type="color" :value="rgbHex" @input="handleRgbInput" />
    <div class="rgba-alpha-wrap">
      <input class="rgba-alpha" type="range" min="0" max="100" :value="alpha" @input="handleAlphaInput" />
      <span class="rgba-alpha-label">{{ alpha }}%</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { mergeRgba, parseRgba } from '@/core/rgba'

const props = defineProps<{
  modelValue: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const parsedColor = computed(() => {
  return parseRgba(props.modelValue)
})

const rgbHex = computed(() => {
  return parsedColor.value.hex
})

const alpha = computed(() => {
  return parsedColor.value.alpha
})

/**
 * 颜色选择器变化时合并当前透明度
 * @param event 颜色输入事件
 */
const handleRgbInput = (event: Event): void => {
  const inputElement = event.target as HTMLInputElement
  emit('update:modelValue', mergeRgba(inputElement.value, alpha.value))
}

/**
 * 透明度滑块变化时合并当前颜色
 * @param event 滑块输入事件
 */
const handleAlphaInput = (event: Event): void => {
  const inputElement = event.target as HTMLInputElement
  emit('update:modelValue', mergeRgba(rgbHex.value, Number(inputElement.value)))
}
</script>
