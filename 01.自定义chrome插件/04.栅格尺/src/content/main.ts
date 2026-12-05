import {
  cloneSettings,
  DEFAULT_SETTINGS,
  mergeSettings,
  SETTINGS_STORAGE_KEY,
  type RulerSettings,
} from '@/core/settings'
import { RulerOverlay } from './overlay'
import './content.scss'

declare global {
  interface Window {
    __wbGridRulerInjected?: boolean
  }
}

const settings: RulerSettings = cloneSettings(DEFAULT_SETTINGS)

/** 把当前设置写回 chrome.storage.local */
const persistSettings = (): void => {
  chrome.storage.local.set({ [SETTINGS_STORAGE_KEY]: cloneSettings(settings) }).catch((error) => {
    console.warn('[栅格尺] 保存设置失败', error)
  })
}

const overlay = new RulerOverlay(settings, persistSettings)

/**
 * 响应设置面板或其他标签页写入的设置变更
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

  const previousMountTarget = settings.mountTarget
  const previousLineCount = settings.referenceLines.length
  const previousZIndex = settings.overlayZIndex
  const previousShowMouseIndicator = settings.showMouseIndicator
  Object.assign(settings, mergeSettings(nextSettings))

  if (!settings.enabled) {
    overlay.destroy()
    return
  }
  if (
    previousMountTarget !== settings.mountTarget ||
    previousLineCount !== settings.referenceLines.length ||
    !overlay.isMounted
  ) {
    overlay.mount()
    return
  }
  if (previousZIndex !== settings.overlayZIndex) {
    overlay.applyZIndex()
  }
  if (previousShowMouseIndicator !== settings.showMouseIndicator) {
    overlay.setMouseIndicatorEnabled(settings.showMouseIndicator)
  }
  overlay.render()
}

/** 读取已保存设置，注册监听并按需挂载覆盖层 */
const initialize = (): void => {
  chrome.storage.local
    .get(SETTINGS_STORAGE_KEY)
    .then((result) => {
      const storedSettings = result[SETTINGS_STORAGE_KEY] as Partial<RulerSettings> | undefined
      if (storedSettings) {
        Object.assign(settings, mergeSettings(storedSettings))
      }
      chrome.storage.onChanged.addListener(handleStorageChanged)
      if (settings.enabled) {
        overlay.mount()
      }
    })
    .catch((error) => {
      console.error('[栅格尺] 读取设置失败', error)
      chrome.storage.onChanged.addListener(handleStorageChanged)
      if (settings.enabled) {
        overlay.mount()
      }
    })
}

/** content script 可能在 DOM 未就绪时注入，等待后再初始化 */
const bootstrap = (): void => {
  if (window.__wbGridRulerInjected) {
    return
  }
  window.__wbGridRulerInjected = true

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true })
    return
  }
  initialize()
}

bootstrap()
