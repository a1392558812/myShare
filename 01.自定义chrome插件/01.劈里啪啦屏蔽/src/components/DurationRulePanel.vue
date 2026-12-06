<template>
  <div class="duration-rule-panel">
    <div class="duration-form">
      <select v-model="durationType">
        <option value="lt">小于</option>
        <option value="between">在...之间</option>
        <option value="gt">大于</option>
      </select>

      <div class="duration-inputs">
        <div v-show="durationType === 'lt'" class="duration-input-row">
          <input v-model="ltValue" type="text" placeholder="如：5:00 或 300">
          <span class="duration-unit">秒</span>
        </div>
        <div v-show="durationType === 'between'" class="duration-input-row">
          <input v-model="betweenMin" type="text" placeholder="如：5:00">
          <span>~</span>
          <input v-model="betweenMax" type="text" placeholder="如：10:00">
        </div>
        <div v-show="durationType === 'gt'" class="duration-input-row">
          <input v-model="gtValue" type="text" placeholder="如：10:00 或 600">
          <span class="duration-unit">秒</span>
        </div>
      </div>

      <div class="input-row label-row">
        <input v-model="labelValue" type="text" placeholder="标题（可选）：例如 屏蔽短视频">
      </div>

      <div class="form-actions">
        <button class="btn-primary" type="button" @click="handleAdd">{{ editingIndex !== null ? '保存修改' : '添加规则' }}</button>
        <button v-if="editingIndex !== null" class="btn-cancel" type="button" @click="handleCancel">取消</button>
      </div>
    </div>

    <div class="stats">已添加 {{ rules.length }} 条</div>

    <ul class="list list--duration">
      <li
        v-for="(rule, index) in rules"
        :key="`${rule.type}-${index}`"
        :class="{ 'is-editing': editingIndex === index, 'is-disabled': states[index] === false }"
      >
        <label class="rule-switch" :title="states[index] === false ? '已停用，点击启用' : '已启用，点击停用'">
          <input type="checkbox" :checked="states[index] !== false" @change="handleToggle(index, $event)">
          <span class="rule-switch-slider"></span>
        </label>
        <span class="rule-text">
          <span v-if="labels[index]" class="rule-label">{{ labels[index] }}</span>
          <span class="rule-value">
            <span class="rule-type" :class="`type-${rule.type}`">{{ rule.type === 'lt' ? '小于' : rule.type === 'between' ? '区间' : '大于' }}</span>
            <span>{{ describeDurationRule(rule) }}</span>
          </span>
        </span>
        <span v-if="editable" class="rule-actions">
          <button class="btn-edit" type="button" title="编辑" @click="handleEdit(index, rule, labels[index] || '')">✎</button>
          <button class="btn-delete" type="button" title="删除" @click="emit('remove', index)">×</button>
        </span>
        <button v-else class="btn-delete" type="button" title="删除" @click="emit('remove', index)">×</button>
      </li>
    </ul>

    <button class="btn-clear" type="button" @click="emit('clear')">清空全部</button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { describeDurationRule, parseDurationInput } from '@/core/duration'
import type { DurationRule } from '@/core/types'

defineProps<{
  rules: DurationRule[]
  labels: string[]
  states: boolean[]
  editable?: boolean
}>()

const emit = defineEmits<{
  add: [rule: DurationRule, label: string]
  remove: [index: number]
  update: [index: number, rule: DurationRule, label: string]
  toggle: [index: number, enabled: boolean]
  clear: []
}>()

const durationType = ref<'lt' | 'between' | 'gt'>('lt')
const ltValue = ref('')
const betweenMin = ref('')
const betweenMax = ref('')
const gtValue = ref('')
const labelValue = ref('')
const editingIndex = ref<number | null>(null)

const resetInputs = (): void => {
  ltValue.value = ''
  betweenMin.value = ''
  betweenMax.value = ''
  gtValue.value = ''
  labelValue.value = ''
  editingIndex.value = null
}

const commit = (rule: DurationRule): void => {
  const label = labelValue.value.trim()
  if (editingIndex.value !== null) {
    emit('update', editingIndex.value, rule, label)
  } else {
    emit('add', rule, label)
  }
  resetInputs()
}

const handleAdd = (): void => {
  if (durationType.value === 'lt') {
    const value = parseDurationInput(ltValue.value)
    if (value === null || value <= 0) {
      window.alert('请输入有效的时长（如：5:00 或 300）')
      return
    }
    commit({ type: 'lt', value })
  } else if (durationType.value === 'gt') {
    const value = parseDurationInput(gtValue.value)
    if (value === null || value <= 0) {
      window.alert('请输入有效的时长（如：10:00 或 600）')
      return
    }
    commit({ type: 'gt', value })
  } else {
    const min = parseDurationInput(betweenMin.value)
    const max = parseDurationInput(betweenMax.value)
    if (min === null || max === null || min <= 0 || max <= 0) {
      window.alert('请输入有效的时长范围（如：5:00 和 10:00）')
      return
    }
    if (min >= max) {
      window.alert('开始时长必须小于结束时长')
      return
    }
    commit({ type: 'between', min, max })
  }
}

const handleEdit = (index: number, rule: DurationRule, label: string): void => {
  editingIndex.value = index
  durationType.value = rule.type
  ltValue.value = ''
  betweenMin.value = ''
  betweenMax.value = ''
  gtValue.value = ''
  labelValue.value = label
  if (rule.type === 'lt' && rule.value !== undefined) {
    ltValue.value = String(rule.value)
  } else if (rule.type === 'gt' && rule.value !== undefined) {
    gtValue.value = String(rule.value)
  } else if (rule.type === 'between') {
    betweenMin.value = String(rule.min ?? '')
    betweenMax.value = String(rule.max ?? '')
  }
}

const handleToggle = (index: number, event: Event): void => {
  const target = event.target as HTMLInputElement
  emit('toggle', index, target.checked)
}

const handleCancel = (): void => {
  resetInputs()
}
</script>
