import { copyImageToClipboard } from '@/core/clipboard'
import { generateFilename } from '@/core/filename'

/**
 * 截取当前可视区，写入剪贴板并下载 PNG
 * @returns chrome.downloads 下载任务 id
 */
export const captureFullScreen = (): Promise<number> => {
  return chrome.tabs.captureVisibleTab({ format: 'png' }).then((dataUrl) => {
    return fetch(dataUrl)
      .then((response) => response.blob())
      .then((blob) => {
        return copyImageToClipboard(blob).then(() => {
          window.alert('图片已复制到剪贴板，可粘贴到工具')
          return chrome.downloads.download({
            url: dataUrl,
            filename: generateFilename('full'),
            saveAs: false,
          })
        })
      })
  })
}

/**
 * 注入脚本直接调用 content script 暴露的启动函数
 * @param tabId 目标标签页 id
 */
const tryExecuteScript = (tabId: number): Promise<void> => {
  return chrome.scripting
    .executeScript({
      target: { tabId },
      func: () => {
        if (typeof window.__startScreenshotCrop === 'function') {
          window.__startScreenshotCrop()
          return true
        }
        return false
      },
    })
    .then((results) => {
      if (!results[0]?.result) {
        return Promise.reject(new Error('content script 未就绪'))
      }
      return undefined
    })
}

/**
 * 通过 tabs.sendMessage 通知 content script 启动裁切
 * @param tabId 目标标签页 id
 */
const trySendMessage = (tabId: number): Promise<void> => {
  return chrome.tabs.sendMessage(tabId, { action: 'startCrop' }).then(() => {
    return undefined
  })
}

/**
 * 兜底：写入 storage 标记，由 content script 的 onChanged 监听启动裁切
 */
const setCropPending = (): Promise<void> => {
  return chrome.storage.local.set({ cropPending: true })
}

/**
 * 在当前活动标签页启动区域截图，依次尝试脚本注入 / 消息通知 / storage 标记
 * @returns 启动流程完成的 Promise
 */
export const startCropMode = (): Promise<void> => {
  return chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
    const tabId = tabs[0]?.id
    if (tabId === undefined) {
      return Promise.reject(new Error('未找到活动标签页'))
    }
    return tryExecuteScript(tabId)
      .catch(() => trySendMessage(tabId))
      .catch(() => setCropPending())
  })
}
