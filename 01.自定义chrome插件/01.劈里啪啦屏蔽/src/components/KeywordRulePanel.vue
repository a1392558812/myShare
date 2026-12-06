<template>
  <div class="keyword-rule-panel">
    <div class="input-row">
      <input v-model="inputValue" type="text" :placeholder="placeholder" @keydown.enter="handleAdd">
      <button type="button" @click="handleAdd">{{ editingIndex !== null ? '保存' : '添加' }}</button>
      <button v-if="editingIndex !== null" class="btn-cancel" type="button" @click="handleCancel">取消</button>
    </div>
    <div class="input-row label-row">
      <input v-model="labelValue" type="text" placeholder="标题（可选）：例如 屏蔽小火箭推广" @keydown.enter="handleAdd">
    </div>

    <div class="stats">已添加 {{ rules.length }} 条</div>

    <ul class="list">
      <li
        v-for="(rule, index) in rules"
        :key="`${rule}-${index}`"
        :class="{ 'is-editing': editingIndex === index, 'is-disabled': states[index] === false }"
      >
        <label class="rule-switch" :title="states[index] === false ? '已停用，点击启用' : '已启用，点击停用'">
          <input type="checkbox" :checked="states[index] !== false" @change="handleToggle(index, $event)">
          <span class="rule-switch-slider"></span>
        </label>
        <span class="rule-text">
          <span v-if="labels[index]" class="rule-label">{{ labels[index] }}</span>
          <span class="rule-value" :title="rule">{{ rule }}</span>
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

defineProps<{
  placeholder: string
  rules: string[]
  labels: string[]
  states: boolean[]
  editable?: boolean
}>()

const emit = defineEmits<{
  add: [value: string, label: string]
  remove: [index: number]
  update: [index: number, value: string, label: string]
  toggle: [index: number, enabled: boolean]
  clear: []
}>()

const inputValue = ref('')
const labelValue = ref('')
const editingIndex = ref<number | null>(null)

const resetInputs = (): void => {
  inputValue.value = ''
  labelValue.value = ''
  editingIndex.value = null
}

const handleAdd = (): void => {
  const value = inputValue.value.trim()
  if (!value) {
    window.alert('请输入内容')
    return
  }
  const label = labelValue.value.trim()
  if (editingIndex.value !== null) {
    emit('update', editingIndex.value, value, label)
  } else {
    emit('add', value, label)
  }
  resetInputs()
}

const handleEdit = (index: number, value: string, label: string): void => {
  editingIndex.value = index
  inputValue.value = value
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
