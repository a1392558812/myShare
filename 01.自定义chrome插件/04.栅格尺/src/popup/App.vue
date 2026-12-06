<template>
  <div class="popup">
    <header class="header">
      <h1>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" class="logo">
          <rect x="1" y="1" width="7" height="7" rx="1" fill="#4A90D9" opacity="0.8" />
          <rect x="11" y="1" width="7" height="7" rx="1" fill="#4A90D9" opacity="0.5" />
          <rect x="1" y="11" width="7" height="7" rx="1" fill="#4A90D9" opacity="0.5" />
          <rect x="11" y="11" width="7" height="7" rx="1" fill="#4A90D9" opacity="0.3" />
        </svg>
        栅格尺
      </h1>
      <label class="toggle-main">
        <input v-model="settings.enabled" type="checkbox" />
        <span class="toggle-slider"></span>
      </label>
    </header>

    <div class="body">
      <section class="card">
        <div class="card-header">
          <span class="card-icon">🎯</span>
          <span>挂载目标</span>
        </div>
        <input
          v-model.trim="settings.mountTarget"
          class="input"
          type="text"
          placeholder="CSS选择器, 如 body / .container / #app"
          @blur="normalizeMountTarget"
        />
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-icon">📐</span>
          <span>网格间距</span>
        </div>
        <div class="field-row">
          <NumberInput
            label="X轴间距"
            unit="px"
            :model-value="settings.xGap"
            :min="1"
            :max="2000"
            :step="1"
            @update:model-value="settings.xGap = $event"
          />
          <NumberInput
            label="Y轴间距"
            unit="px"
            :model-value="settings.yGap"
            :min="1"
            :max="2000"
            :step="1"
            @update:model-value="settings.yGap = $event"
          />
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-icon">📏</span>
          <span>背景内边距</span>
        </div>
        <div class="field-row">
          <NumberInput
            label="上"
            unit="px"
            :model-value="settings.paddingTop"
            :min="0"
            :max="500"
            :step="1"
            @update:model-value="settings.paddingTop = $event"
          />
          <NumberInput
            label="右"
            unit="px"
            :model-value="settings.paddingRight"
            :min="0"
            :max="500"
            :step="1"
            @update:model-value="settings.paddingRight = $event"
          />
          <NumberInput
            label="下"
            unit="px"
            :model-value="settings.paddingBottom"
            :min="0"
            :max="500"
            :step="1"
            @update:model-value="settings.paddingBottom = $event"
          />
          <NumberInput
            label="左"
            unit="px"
            :model-value="settings.paddingLeft"
            :min="0"
            :max="500"
            :step="1"
            @update:model-value="settings.paddingLeft = $event"
          />
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-icon">🎨</span>
          <span>网格样式</span>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="label">颜色</label>
            <RgbaPicker v-model="settings.gridColor" />
          </div>
          <NumberInput
            label="粗细"
            unit="px"
            :model-value="settings.gridThickness"
            :min="0.5"
            :max="10"
            :step="0.5"
            @update:model-value="settings.gridThickness = $event"
          />
        </div>
        <div class="field-row card-row-spacing">
          <label class="toggle-row">
            <input v-model="settings.showXGrid" type="checkbox" />
            <span class="toggle-slider small"></span>
            <span class="toggle-label">X轴栅格线</span>
          </label>
          <label class="toggle-row">
            <input v-model="settings.showYGrid" type="checkbox" />
            <span class="toggle-slider small"></span>
            <span class="toggle-label">Y轴栅格线</span>
          </label>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-icon">📍</span>
          <span>参考线</span>
          <button class="button-add" type="button" title="添加参考线" @click="addReferenceLine">+</button>
        </div>
        <div class="reference-line-list">
          <p v-if="referenceLineCount === 0" class="empty-hint">暂无参考线，点击 + 添加</p>
          <ReferenceLineCard
            v-for="(line, index) in settings.referenceLines"
            :key="index"
            :line="line"
            :index="index"
            @remove="removeReferenceLine(index)"
            @update="updateReferenceLine(index, $event)"
          />
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-icon">🖱️</span>
          <span>鼠标指示器</span>
        </div>
        <label class="toggle-row">
          <input v-model="settings.showMouseIndicator" type="checkbox" />
          <span class="toggle-slider small"></span>
          <span class="toggle-label">显示十字线与坐标</span>
        </label>
        <div class="field-row card-row-spacing">
          <div class="field">
            <label class="label">线条颜色</label>
            <RgbaPicker v-model="settings.indicatorColor" />
          </div>
          <NumberInput
            label="线条粗细"
            unit="px"
            :model-value="settings.indicatorThickness"
            :min="0.5"
            :max="10"
            :step="0.5"
            @update:model-value="settings.indicatorThickness = $event"
          />
        </div>
        <div class="field-row card-row-spacing">
          <div class="field">
            <label class="label">字体颜色</label>
            <RgbaPicker v-model="settings.indicatorFontColor" />
          </div>
          <NumberInput
            label="字体大小"
            unit="px"
            :model-value="settings.indicatorFontSize"
            :min="8"
            :max="24"
            :step="1"
            @update:model-value="settings.indicatorFontSize = $event"
          />
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <span class="card-icon">⚙️</span>
          <span>高级</span>
        </div>
        <NumberInput
          label="层级 (z-index)"
          :model-value="settings.overlayZIndex"
          :min="0"
          :max="2147483647"
          :step="1"
          @update:model-value="settings.overlayZIndex = $event"
        />
      </section>
    </div>

    <footer class="footer">
      <span class="hint">所有修改实时生效</span>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, watch } from 'vue'
import NumberInput from '@/components/NumberInput.vue'
import ReferenceLineCard from '@/components/ReferenceLineCard.vue'
import RgbaPicker from '@/components/RgbaPicker.vue'
import { REFERENCE_LINE_COLORS } from '@/core/rgba'
import {
  cloneSettings,
  DEFAULT_SETTINGS,
  mergeSettings,
  SETTINGS_STORAGE_KEY,
  type ReferenceLine,
  type RulerSettings,
} from '@/core/settings'

const settings = reactive<RulerSettings>(cloneSettings(DEFAULT_SETTINGS))

const saveDelay = 250
let persistTimer: number | null = null
let isApplyingExternalSettings = false

/** 将当前设置写入 chrome.storage.local */
const persistSettings = (): void => {
  const snapshot = cloneSettings(settings)
  snapshot.mountTarget = snapshot.mountTarget.trim() || 'body'
  chrome.storage.local.set({ [SETTINGS_STORAGE_KEY]: snapshot }).catch((error) => {
    console.warn('[栅格尺] 保存设置失败', error)
  })
}

/** 挂载目标失焦时，空值回退到 body */
const normalizeMountTarget = (): void => {
  settings.mountTarget = settings.mountTarget.trim() || 'body'
}

/** 清空待执行的防抖保存 */
const clearPendingPersist = (): void => {
  if (persistTimer !== null) {
    window.clearTimeout(persistTimer)
    persistTimer = null
  }
}

/** 把外部设置合并进表单，期间不触发回写 */
const applyStoredSettings = (storedSettings: Partial<RulerSettings>): void => {
  clearPendingPersist()
  isApplyingExternalSettings = true
  Object.assign(settings, mergeSettings(storedSettings))
  isApplyingExternalSettings = false
}

watch(
  settings,
  () => {
    if (isApplyingExternalSettings) {
      return
    }
    clearPendingPersist()
    persistTimer = window.setTimeout(() => {
      persistTimer = null
      persistSettings()
    }, saveDelay)
  },
  { deep: true, flush: 'sync' },
)

/**
 * 响应其他上下文写入的设置变更
 * @param changes 本次变更的键值集合
 * @param areaName 存储区域名称
 */
const handleStorageChanged = (
  changes: Record<string, chrome.storage.StorageChange>,
  areaName: string,
): void => {
  if (areaName !== 'local' || !changes[SETTINGS_STORAGE_KEY]) {
    return
  }
  const nextSettings = changes[SETTINGS_STORAGE_KEY].newValue as Partial<RulerSettings> | undefined
  if (!nextSettings) {
    return
  }
  if (JSON.stringify(mergeSettings(nextSettings)) === JSON.stringify(settings)) {
    return
  }
  applyStoredSettings(nextSettings)
}

const addReferenceLine = (): void => {
  const lineIndex = settings.referenceLines.length
  settings.referenceLines.push({
    x: 100,
    y: 100,
    angle: 0,
    color: REFERENCE_LINE_COLORS[lineIndex % REFERENCE_LINE_COLORS.length],
    thickness: 2,
  })
}

const removeReferenceLine = (index: number): void => {
  settings.referenceLines.splice(index, 1)
}

const updateReferenceLine = (index: number, patch: Partial<ReferenceLine>): void => {
  const line = settings.referenceLines[index]
  if (!line) {
    return
  }
  Object.assign(line, patch)
}

const referenceLineCount = computed(() => {
  return settings.referenceLines.length
})

onMounted(() => {
  chrome.storage.local
    .get(SETTINGS_STORAGE_KEY)
    .then((result) => {
      const storedSettings = result[SETTINGS_STORAGE_KEY] as Partial<RulerSettings> | undefined
      if (storedSettings) {
        applyStoredSettings(storedSettings)
      }
      chrome.storage.onChanged.addListener(handleStorageChanged)
    })
    .catch((error) => {
      console.error('[栅格尺] 读取设置失败', error)
      chrome.storage.onChanged.addListener(handleStorageChanged)
    })
})

onBeforeUnmount(() => {
  clearPendingPersist()
  chrome.storage.onChanged.removeListener(handleStorageChanged)
})
</script>
