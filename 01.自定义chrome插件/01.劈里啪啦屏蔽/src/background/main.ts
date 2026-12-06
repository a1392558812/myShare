import { createDefaultConfig } from '@/core/config'

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason !== 'install' && details.reason !== 'update') {
    return
  }
  chrome.storage.sync.get(Object.keys(createDefaultConfig()), (stored) => {
    const defaults = createDefaultConfig()
    const missing: Record<string, unknown> = {}
    Object.keys(defaults).forEach((key) => {
      if (stored[key] === undefined) {
        missing[key] = defaults[key as keyof typeof defaults]
      }
    })
    if (Object.keys(missing).length === 0) {
      return
    }
    chrome.storage.sync.set(missing, () => {
      console.log('[劈里啪啦] 缺失配置已补默认值')
    })
  })
})
