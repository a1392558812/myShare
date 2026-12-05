<template>
  <div class="field">
    <label v-if="label" class="label">{{ label }}</label>
    <div class="input-with-unit">
      <input
        class="input input--number"
        type="number"
        :value="modelValue"
        :min="min"
        :max="max"
        :step="step"
        @input="handleInput"
        @blur="handleBlur"
      />
      <span v-if="unit" class="unit">{{ unit }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: number
    label?: string
    unit?: string
    min?: number
    max?: number
    step?: number
  }>(),
  {
    label: '',
    unit: '',
    step: 1,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: number]
}>()

/**
 * 数字输入时解析并夹取到最小值，非法输入保留原值
 * @param event 输入事件
 */
const handleInput = (event: Event): void => {
  const inputElement = event.target as HTMLInputElement
  const parsedValue = Number.parseFloat(inputElement.value)
  if (!Number.isFinite(parsedValue)) {
    return
  }
  const minimum = props.min ?? Number.NEGATIVE_INFINITY
  emit('update:modelValue', Math.max(minimum, parsedValue))
}

/**
 * 失焦时若输入为空或非法，恢复为当前模型值
 * @param event 失焦事件
 */
const handleBlur = (event: Event): void => {
  const inputElement = event.target as HTMLInputElement
  if (inputElement.value === '' || Number.isNaN(Number.parseFloat(inputElement.value))) {
    inputElement.value = String(props.modelValue)
  }
}
</script>
