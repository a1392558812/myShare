<template>
  <div class="app">
    <header class="header">
      <h1>🐾 劈里啪啦屏蔽<span v-if="!compact"> · {{ manage ? '管理' : '设置' }}</span></h1>
      <label class="switch" title="启用 / 停用过滤">
        <input type="checkbox" :checked="config.enabled" :disabled="!ready" @change="handleToggle">
        <span class="slider"></span>
      </label>
    </header>

    <nav class="tabs">
      <button
        v-for="tab in tabDescriptors"
        :key="tab.type"
        class="tab"
        :class="{ active: activeTab === tab.type }"
        type="button"
        @click="activeTab = tab.type"
      >
        {{ tab.label }}
      </button>
    </nav>

    <main class="panel">
      <h2>{{ currentDescriptor.heading }}</h2>
      <p class="desc">{{ currentDescriptor.description }}</p>

      <KeywordRulePanel
        v-if="isKeywordTab"
        :key="activeTab"
        :placeholder="currentDescriptor.placeholder"
        :rules="keywordRules"
        :labels="currentLabels"
        :states="currentStates"
        :editable="manage === true"
        @add="handleAddKeyword"
        @remove="handleRemoveKeyword"
        @update="handleUpdateKeyword"
        @toggle="handleToggleRule"
        @clear="handleClearKeyword"
      />

      <DurationRulePanel
        v-else-if="activeTab === 'duration'"
        :rules="config.durationRules"
        :labels="currentLabels"
        :states="currentStates"
        :editable="manage === true"
        @add="handleAddDuration"
        @remove="(index) => removeRule('duration', index)"
        @update="handleUpdateDuration"
        @toggle="handleToggleRule"
        @clear="handleClear('duration')"
      />

      <ClassRulePanel
        v-else
        :rules="config.filterClassRules"
        :labels="currentLabels"
        :states="currentStates"
        :editable="manage === true"
        @add="handleAddClassRule"
        @remove="(index) => removeRule('classrule', index)"
        @update="handleUpdateClassRule"
        @toggle="handleToggleRule"
        @clear="handleClear('classrule')"
      />
    </main>

    <footer class="footer">
      <div class="footer-actions">
        <button class="btn-action" type="button" @click="handleExport">📤 导出配置</button>
        <button class="btn-action" type="button" @click="handleImportClick">📥 导入配置</button>
        <button v-if="compact" class="btn-action" type="button" @click="handleOpenManage">📋 管理规则</button>
        <input ref="fileInput" type="file" accept=".json" hidden @change="handleFileChange">
      </div>
      <small>{{ compact ? '修改后自动生效，刷新B站页面立即生效' : '配置通过 Chrome 同步，修改后刷新B站页面立即生效' }}</small>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ClassRulePanel from '@/components/ClassRulePanel.vue'
import DurationRulePanel from '@/components/DurationRulePanel.vue'
import KeywordRulePanel from '@/components/KeywordRulePanel.vue'
import { useConfig } from '@/composables/useConfig'
import { asArray } from '@/core/config'
import { checkDurationRuleConflict } from '@/core/duration'
import type { ClassRule, DurationRule, RuleType } from '@/core/types'
import { countRules, mergeConfigs, parseConfigText, serializeConfig } from '@/utils/configTransfer'

defineProps<{
  compact?: boolean
  manage?: boolean
}>()

interface TabDescriptor {
  type: RuleType
  label: string
  heading: string
  description: string
  placeholder: string
}

const tabDescriptors: TabDescriptor[] = [
  {
    type: 'title',
    label: '🎬 标题',
    heading: '标题屏蔽',
    description: '视频标题含以下关键词时，隐藏整个视频卡片。支持任意子串匹配。',
    placeholder: '输入关键词，回车或点击添加'
  },
  {
    type: 'user',
    label: '👤 UP主',
    heading: 'UP主屏蔽',
    description: 'UP主名称含以下关键词时，隐藏整个视频卡片。支持任意子串匹配。',
    placeholder: '输入UP主名称，回车或点击添加'
  },
  {
    type: 'selector',
    label: '🎯 选择器',
    heading: '选择器屏蔽',
    description: '输入 CSS 选择器（支持复合选择器，如 .ad-card 或 .x .xx .xxx），匹配到的元素将被直接隐藏。',
    placeholder: '例如：.ad-card 或 .x .xx .xxx'
  },
  {
    type: 'duration',
    label: '⏱ 时长',
    heading: '时长过滤',
    description: '根据视频时长过滤，匹配的视频卡片将被隐藏。输入支持 mm:ss 或 hh:mm:ss 格式，也支持直接输入秒数。',
    placeholder: ''
  },
  {
    type: 'classrule',
    label: '🎯 条件隐藏',
    heading: '条件祖先隐藏',
    description: '先查找复合选择器命中的元素，再逐层向上寻找匹配祖先选择器的元素；找到后停止向上查找，并隐藏该祖先元素。例如 .feed-card .title + .card-wrap。',
    placeholder: ''
  }
]

const {
  config,
  ready,
  initialize,
  setEnabled,
  getRuleLabels,
  getRuleStates,
  setRuleEnabledAt,
  addKeywordRule,
  addDurationRule,
  addClassRule,
  removeRule,
  clearRules,
  updateRule,
  replaceConfig
} = useConfig()

const activeTab = ref<RuleType>('title')
const fileInput = ref<HTMLInputElement | null>(null)

const currentDescriptor = computed<TabDescriptor>(() => {
  return tabDescriptors.find((tab) => tab.type === activeTab.value) || tabDescriptors[0]
})

const isKeywordTab = computed<boolean>(() => {
  return activeTab.value === 'title' || activeTab.value === 'user' || activeTab.value === 'selector'
})

const keywordRules = computed<string[]>(() => {
  if (activeTab.value === 'title') {
    return config.value.titleList
  }
  if (activeTab.value === 'user') {
    return config.value.userName
  }
  return config.value.className
})

const currentLabels = computed<string[]>(() => {
  return getRuleLabels(activeTab.value)
})

const currentStates = computed<boolean[]>(() => {
  return getRuleStates(activeTab.value)
})

const handleToggle = (event: Event): void => {
  const target = event.target as HTMLInputElement
  setEnabled(target.checked)
}

const handleToggleRule = (index: number, enabled: boolean): void => {
  setRuleEnabledAt(activeTab.value, index, enabled)
}

const handleAddKeyword = (value: string, label: string): void => {
  const currentTab = activeTab.value
  if (currentTab === 'title' || currentTab === 'user' || currentTab === 'selector') {
    addKeywordRule(currentTab, value, label)
  }
}

const handleRemoveKeyword = (index: number): void => {
  const currentTab = activeTab.value
  if (currentTab === 'title' || currentTab === 'user' || currentTab === 'selector') {
    removeRule(currentTab, index)
  }
}

const handleClear = (type: RuleType): void => {
  if (window.confirm('确定清空全部？')) {
    clearRules(type)
  }
}

const handleClearKeyword = (): void => {
  handleClear(activeTab.value)
}

const handleAddDuration = (rule: DurationRule, label: string): void => {
  const conflict = checkDurationRuleConflict(rule, config.value.durationRules)
  if (conflict) {
    window.alert(`❌ ${conflict}`)
    return
  }
  addDurationRule(rule, label)
}

const handleAddClassRule = (rule: ClassRule, label: string): void => {
  const exists = asArray<ClassRule>(config.value.filterClassRules).some((item) => {
    return item.selector === rule.selector
      && item.ancestorSelector === rule.ancestorSelector
  })
  if (exists) {
    window.alert('该规则已存在')
    return
  }
  addClassRule(rule, label)
}

const handleUpdateKeyword = (index: number, value: string, label: string): void => {
  const currentTab = activeTab.value
  if (currentTab === 'title' || currentTab === 'user' || currentTab === 'selector') {
    updateRule(currentTab, index, value, label)
  }
}

const handleUpdateDuration = (index: number, rule: DurationRule, label: string): void => {
  updateRule('duration', index, rule, label)
}

const handleUpdateClassRule = (index: number, rule: ClassRule, label: string): void => {
  updateRule('classrule', index, rule, label)
}

const handleOpenManage = (): void => {
  chrome.tabs.create({ url: chrome.runtime.getURL('manage.html') })
}

const handleExport = (): void => {
  const json = serializeConfig(config.value)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'plpl-block-config.json'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
  window.alert('✅ 配置已导出为 plpl-block-config.json')
}

const handleImportClick = (): void => {
  if (fileInput.value) {
    fileInput.value.click()
  }
}

const handleFileChange = (event: Event): void => {
  const input = event.target as HTMLInputElement
  const file = input.files && input.files[0] ? input.files[0] : null
  input.value = ''
  if (!file) {
    return
  }

  const reader = new FileReader()
  reader.onload = () => {
    try {
      const incoming = parseConfigText(String(reader.result))
      const shouldMerge = window.confirm(
        '导入模式：\n\n点击「确定」→ 合并模式（保留原有规则，追加新规则）\n点击「取消」→ 覆盖模式（清空原有规则，完全替换）'
      )
      replaceConfig(shouldMerge ? mergeConfigs(config.value, incoming) : incoming)
      window.alert(`✅ 导入成功！当前共 ${countRules(config.value)} 条规则`)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      window.alert(`❌ 导入失败：${message}`)
    }
  }
  reader.readAsText(file)
}

onMounted(() => {
  initialize()
})
</script>
