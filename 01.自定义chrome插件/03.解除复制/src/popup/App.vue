<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import { mergeImportedConfig, toPlainConfig } from '@/shared/config'
import { isDomainMatched, validateDomainAddition } from '@/shared/domain'
import { createDefaultGuards, normalizeDomainList, normalizeDomainSetting } from '@/shared/guards'
import type { DomainGuards, NormalizedDomainSetting } from '@/shared/types'

const domains = ref<NormalizedDomainSetting[]>([])
const enabled = shallowRef(true)
const currentDomain = shallowRef('')
const currentDomainDisplay = shallowRef('读取中...')
const domainInput = shallowRef('')
const toastMessage = shallowRef('')
const initializing = shallowRef(true)
const expandedDomain = shallowRef('')
const importFileInput = useTemplateRef<HTMLInputElement>('importFileInput')
let toastTimer: number | null = null

const guardOptions: Array<{ key: keyof DomainGuards; label: string; hint: string }> = [
  { key: 'mouseDown', label: '鼠标按下', hint: '阻断页面 mousedown 监听，可能影响页面菜单或拖拽' },
  { key: 'mouseUp', label: '鼠标抬起', hint: '仅在有文本选区时阻断页面 mouseup 监听' },
  { key: 'pointerDown', label: '指针按下', hint: '阻断页面 pointerdown 监听，可能影响页面菜单或拖拽' },
  { key: 'pointerUp', label: '指针抬起', hint: '仅在有文本选区时阻断页面 pointerup 监听' },
  { key: 'click', label: '点击', hint: '仅在有文本选区时阻断页面 click 监听' },
  { key: 'timer', label: '定时器轮询', hint: '屏蔽页面 setInterval 回调，可能影响依赖轮询的页面功能' },
]

const toggleDomainGuards = (domainName: string): void => {
  expandedDomain.value = expandedDomain.value === domainName ? '' : domainName
}

const currentDomainMatched = computed(() => {
  return isDomainMatched(currentDomain.value, domains.value)
})

const statusClass = computed(() => {
  if (initializing.value) {
    return 'status-dot'
  }
  if (!enabled.value) {
    return 'status-dot disabled'
  }
  if (currentDomainMatched.value) {
    return 'status-dot active'
  }
  return 'status-dot inactive'
})

const statusText = computed(() => {
  if (initializing.value) {
    return '检测中...'
  }
  if (!enabled.value) {
    return '插件已禁用'
  }
  if (currentDomainMatched.value) {
    return '已解除限制'
  }
  return currentDomain.value ? '当前域名未配置' : '无法获取域名'
})

const showToast = (message: string): void => {
  toastMessage.value = message
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer)
  }
  toastTimer = window.setTimeout(() => {
    toastMessage.value = ''
    toastTimer = null
  }, 2000)
}

const reportStorageError = (error: unknown): void => {
  console.error('保存解除复制配置失败', error)
  showToast('保存失败，请重试')
}

const saveDomains = (): void => {
  // 必须传纯 JSON：Vue 响应式代理会被扩展 API 序列化成空对象，导致域名丢失。
  chrome.storage.local.set({ domains: toPlainConfig(domains.value) }).catch(reportStorageError)
}

const openManagePage = (): void => {
  try {
    chrome.runtime.openOptionsPage().catch(() => {
      showToast('无法打开管理页')
    })
  } catch {
    showToast('无法打开管理页')
  }
}

const addDomain = (domainValue: string): boolean => {
  const validation = validateDomainAddition(domainValue, domains.value)
  if (validation.errorMessage) {
    showToast(validation.errorMessage)
    return false
  }

  domains.value.push({
    domain: validation.domain,
    enabled: true,
    guards: createDefaultGuards(),
  })
  saveDomains()
  showToast(`已添加: ${validation.domain}`)
  return true
}

const addCurrentDomain = (): void => {
  if (currentDomain.value) {
    addDomain(currentDomain.value)
  }
}

const addInputDomain = (): void => {
  if (addDomain(domainInput.value)) {
    domainInput.value = ''
  }
}

const deleteDomain = (domainSetting: NormalizedDomainSetting): void => {
  domains.value = domains.value.filter(item => {
    return item.domain !== domainSetting.domain
  })
  saveDomains()
  showToast(`已删除: ${domainSetting.domain}`)
}

const handleEnabledChange = (): void => {
  chrome.storage.local.set({ enabled: enabled.value }).catch(reportStorageError)
  showToast(enabled.value ? '已启用' : '已禁用')
}

const exportConfig = (): void => {
  const config = {
    version: '1.0.0',
    exportDate: new Date().toISOString(),
    domains: domains.value,
    enabled: enabled.value,
  }
  const blob = new Blob([JSON.stringify(config)], { type: 'application/json' })
  const downloadUrl = URL.createObjectURL(blob)
  const downloadLink = document.createElement('a')
  downloadLink.href = downloadUrl
  downloadLink.download = 'unblock-copy-config.json'
  document.body.appendChild(downloadLink)
  downloadLink.click()
  document.body.removeChild(downloadLink)
  URL.revokeObjectURL(downloadUrl)
  showToast('配置已导出')
}

const openImportFile = (): void => {
  importFileInput.value?.click()
}

const importConfig = (file: File): void => {
  const reader = new FileReader()
  reader.onload = () => {
    try {
      if (typeof reader.result !== 'string') {
        throw new Error('文件内容格式错误')
      }
      const importedConfig = JSON.parse(reader.result) as unknown
      const mergedConfig = mergeImportedConfig({
        domains: domains.value,
        enabled: enabled.value,
      }, importedConfig)
      domains.value = mergedConfig.domains.map(normalizeDomainSetting)
      enabled.value = mergedConfig.enabled
      chrome.storage.local.set({
        domains: toPlainConfig(mergedConfig.domains),
        enabled: mergedConfig.enabled,
      }).catch(reportStorageError)
      showToast('导入成功')
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      showToast(errorMessage === '配置文件格式错误'
        ? errorMessage
        : `解析失败: ${errorMessage}`)
    }
  }
  reader.onerror = () => {
    showToast('文件读取失败')
  }
  reader.readAsText(file)
}

const handleImportChange = (event: Event): void => {
  const input = event.currentTarget as HTMLInputElement
  const selectedFile = input.files?.[0]
  if (selectedFile) {
    importConfig(selectedFile)
  }
  input.value = ''
}

const loadCurrentTab = (): Promise<void> => {
  return chrome.tabs.query({ active: true, currentWindow: true }).then(tabs => {
    const activeTab = tabs[0]
    if (!activeTab) {
      currentDomainDisplay.value = '无法获取'
      return
    }
    if (!activeTab.url) {
      currentDomainDisplay.value = '无法获取'
      return
    }

    try {
      const parsedUrl = new URL(activeTab.url)
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        currentDomainDisplay.value = '不支持此页面'
        return
      }
      currentDomain.value = parsedUrl.hostname
      currentDomainDisplay.value = currentDomain.value
    } catch {
      currentDomainDisplay.value = '无法解析'
    }
  })
}

const initializePopup = (): void => {
  chrome.storage.local.get(['domains', 'enabled']).then(data => {
    domains.value = normalizeDomainList(data.domains)
    enabled.value = data.enabled !== false
    return loadCurrentTab()
  }).catch(error => {
    console.error('读取解除复制配置失败', error)
    currentDomainDisplay.value = '无法获取'
  }).finally(() => {
    initializing.value = false
  })
}

const handleStorageChange = (
  changes: Record<string, chrome.storage.StorageChange>,
  areaName: string,
): void => {
  if (areaName !== 'local') {
    return
  }
  if (!changes.domains && !changes.enabled) {
    return
  }
  // 管理页或其它窗口修改配置时，弹窗保持同步。
  if (changes.domains) {
    domains.value = normalizeDomainList(changes.domains.newValue)
  }
  if (changes.enabled) {
    enabled.value = changes.enabled.newValue !== false
  }
}

onMounted(() => {
  initializePopup()
  chrome.storage.onChanged.addListener(handleStorageChange)
})

onBeforeUnmount(() => {
  chrome.storage.onChanged.removeListener(handleStorageChange)
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer)
  }
})
</script>

<template>
  <div class="container">
    <header>
      <div class="header-left">
        <img src="/icons/icon48.png" alt="logo" class="logo">
        <span class="title">解除复制限制</span>
      </div>
      <label class="switch" title="总开关">
        <input v-model="enabled" type="checkbox" @change="handleEnabledChange">
        <span class="slider"></span>
      </label>
    </header>

    <div class="current-domain-card">
      <div class="domain-info">
        <span class="domain-label">当前域名</span>
        <span class="domain-value">{{ currentDomainDisplay }}</span>
      </div>
      <button
        class="btn btn-primary"
        type="button"
        :disabled="!currentDomain || currentDomainMatched"
        @click="addCurrentDomain"
      >
        {{ currentDomainMatched ? '已添加' : '添加' }}
      </button>
    </div>

    <div class="status-bar">
      <span :class="statusClass"></span>
      <span class="status-text">{{ statusText }}</span>
    </div>

    <div class="refresh-hint">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M1 4v6h6" />
        <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
      </svg>
      <span>配置变更会实时同步到已打开的页面；但插件清理过的页面内联事件无法还原，页面若出现交互异常请刷新。</span>
    </div>

    <div class="domain-list-section">
      <div class="section-header">
        <span class="section-title">已配置域名</span>
        <div class="section-actions">
          <span class="domain-count">{{ domains.length }}</span>
          <button class="manage-btn" type="button" title="打开域名管理页" @click="openManagePage">
            管理
          </button>
        </div>
      </div>
      <div class="domain-list">
        <div v-if="domains.length === 0" class="empty-state">暂无配置域名</div>
        <template v-else>
          <div
            v-for="domainSetting in domains"
            :key="domainSetting.domain"
            class="domain-item-wrap"
          >
            <div class="domain-item">
              <span class="domain-name" :title="domainSetting.domain">{{ domainSetting.domain }}</span>
              <div class="domain-controls">
                <button
                  class="guard-btn"
                  type="button"
                  :class="{ 'is-open': expandedDomain === domainSetting.domain }"
                  :title="'高级拦截开关（默认全部关闭）'"
                  @click="toggleDomainGuards(domainSetting.domain)"
                >
                  {{ expandedDomain === domainSetting.domain ? '收起' : '高级' }}
                </button>
                <label class="mini-switch" :title="domainSetting.enabled ? '已启用' : '已禁用'">
                  <input v-model="domainSetting.enabled" type="checkbox" @change="saveDomains">
                  <span class="mini-slider"></span>
                </label>
                <button
                  class="delete-btn"
                  type="button"
                  title="删除"
                  @click="deleteDomain(domainSetting)"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
            <div v-if="expandedDomain === domainSetting.domain" class="guard-panel">
              <label
                class="brute-option"
                title="不判断选区，阻断所有可能影响复制的鼠标、指针与拖拽事件；页面交互可能被破坏"
              >
                <input
                  v-model="domainSetting.guards.bruteForce"
                  type="checkbox"
                  @change="saveDomains"
                >
                <span>暴力模式（不判断选区，阻断全部鼠标、指针与拖拽事件）</span>
              </label>
              <label
                v-for="guardOption in guardOptions"
                :key="guardOption.key"
                class="guard-option"
                :title="guardOption.hint"
              >
                <input
                  v-model="domainSetting.guards[guardOption.key]"
                  type="checkbox"
                  @change="saveDomains"
                >
                <span>{{ guardOption.label }}</span>
              </label>
              <p class="guard-hint">
                鼠标/指针/点击类只在有文本选区时生效，暴力模式开启后不再判断选区；定时器开关会屏蔽页面 setInterval 轮询。修改后需刷新页面。
              </p>
            </div>
          </div>
        </template>
      </div>
    </div>

    <div class="actions">
      <button class="btn btn-secondary" type="button" :disabled="domains.length === 0" @click="exportConfig">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        导出配置
      </button>
      <button class="btn btn-secondary" type="button" @click="openImportFile">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        导入配置
      </button>
      <input
        ref="importFileInput"
        hidden
        type="file"
        accept=".json"
        @change="handleImportChange"
      >
    </div>

    <div class="add-domain-section">
      <input
        v-model="domainInput"
        type="text"
        class="domain-input"
        placeholder="输入域名，如 example.com 或 *.example.com"
        @keydown.enter="addInputDomain"
      >
      <button class="btn btn-primary btn-sm" type="button" @click="addInputDomain">添加</button>
    </div>

    <div class="toast" :class="{ show: toastMessage }">{{ toastMessage }}</div>
  </div>
</template>
