<template>
  <div class="class-rule-panel">
    <div class="class-rule-form">
      <div class="class-rule-row">
        <label>复合选择器（selectorStr）</label>
        <input v-model="selectorValue" type="text" placeholder="如：.feed-card .title">
      </div>
      <div class="class-rule-row">
        <label>祖先选择器（selectorStrAncestorStr）</label>
        <input v-model="ancestorSelectorValue" type="text" placeholder="如：.card-wrap 或 .feed-card">
      </div>
      <div class="class-rule-row">
        <label>标题（可选，方便辨认这条规则屏蔽什么）</label>
        <input v-model="labelValue" type="text" placeholder="例如：屏蔽小火箭推广">
      </div>
      <div class="form-actions">
        <button class="btn-primary" type="button" @click="handleAdd">{{ editingIndex !== null ? '保存修改' : '添加规则' }}</button>
        <button v-if="editingIndex !== null" class="btn-cancel" type="button" @click="handleCancel">取消</button>
      </div>
    </div>

    <div class="stats">已添加 {{ rules.length }} 条</div>

    <ul class="list list--classrule">
      <li
        v-for="(rule, index) in rules"
        :key="`${rule.selector}-${rule.ancestorSelector}-${index}`"
        :class="{ 'is-editing': editingIndex === index, 'is-disabled': states[index] === false }"
      >
        <label class="rule-switch" :title="states[index] === false ? '已停用，点击启用' : '已启用，点击停用'">
          <input type="checkbox" :checked="states[index] !== false" @change="handleToggle(index, $event)">
          <span class="rule-switch-slider"></span>
        </label>
        <span class="rule-text">
          <span v-if="labels[index]" class="rule-label">{{ labels[index] }}</span>
          <span class="rule-value">
            <span class="class-rule-selector">{{ rule.selector }}</span>
            <span>祖先：<span class="class-rule-ancestor">{{ rule.ancestorSelector }}</span></span>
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
import type { ClassRule } from '@/core/types'

defineProps<{
  rules: ClassRule[]
  labels: string[]
  states: boolean[]
  editable?: boolean
}>()

const emit = defineEmits<{
  add: [rule: ClassRule, label: string]
  remove: [index: number]
  update: [index: number, rule: ClassRule, label: string]
  toggle: [index: number, enabled: boolean]
  clear: []
}>()

const selectorValue = ref('')
const ancestorSelectorValue = ref('')
const labelValue = ref('')
const editingIndex = ref<number | null>(null)

const resetInputs = (): void => {
  selectorValue.value = ''
  ancestorSelectorValue.value = ''
  labelValue.value = ''
  editingIndex.value = null
}

const handleAdd = (): void => {
  const selector = selectorValue.value.trim()
  const ancestorSelector = ancestorSelectorValue.value.trim()

  if (!selector) {
    window.alert('请输入复合选择器')
    return
  }
  if (!ancestorSelector) {
    window.alert('请输入祖先选择器')
    return
  }

  const label = labelValue.value.trim()
  if (editingIndex.value !== null) {
    emit('update', editingIndex.value, { selector, ancestorSelector }, label)
  } else {
    emit('add', { selector, ancestorSelector }, label)
  }
  resetInputs()
}

const handleEdit = (index: number, rule: ClassRule, label: string): void => {
  editingIndex.value = index
  selectorValue.value = rule.selector
  ancestorSelectorValue.value = rule.ancestorSelector
  labelValue.value = label
}

const handleToggle = (index: number, event: Event): void => {
  const target = event.target as HTMLInputElement
  emit('toggle', index, target.checked)
}

const handleCancel = (): void => {
  resetInputs()
}
</script>
