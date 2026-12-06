import { createApp, type App } from 'vue'
import CropOverlay from './CropOverlay.vue'
import { captureCroppedArea } from '@/core/crop'
import type { CaptureConfirmPayload } from '@/core/types'
import './content.scss'

const OVERLAY_HOST_ID = '__screenshot-overlay-host'

/** 注册监听器并暴露区域截图的启动入口 */
const setupContentScript = (): void => {
  let overlayApp: App | null = null
  let overlayHost: HTMLElement | null = null

  /** 卸载遮罩应用并移除挂载点 */
  const unmountOverlay = (): void => {
    if (overlayApp) {
      overlayApp.unmount()
      overlayApp = null
    }
    if (overlayHost) {
      overlayHost.remove()
      overlayHost = null
    }
  }

  /** 启动区域截图遮罩，重复调用不会创建第二个实例 */
  const startCropMode = (): void => {
    if (overlayHost) {
      return
    }
    overlayHost = document.createElement('div')
    overlayHost.id = OVERLAY_HOST_ID
    document.body.appendChild(overlayHost)
    overlayApp = createApp(CropOverlay, {
      onCancel: unmountOverlay,
      onConfirm: (payload: CaptureConfirmPayload) => {
        unmountOverlay()
        // 等一帧让遮罩彻底移除，避免半透明层被截进图片
        window.requestAnimationFrame(() => {
          captureCroppedArea(payload.cropRect, payload.pixelRatio).catch((error: unknown) => {
            console.error('区域截图失败:', error)
          })
        })
      },
    })
    overlayApp.mount(overlayHost)
  }

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.cropPending && changes.cropPending.newValue === true) {
      chrome.storage.local.remove('cropPending')
      startCropMode()
    }
  })

  window.__startScreenshotCrop = startCropMode

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === 'startCrop') {
      startCropMode()
      sendResponse({ ok: true })
    }
    return true
  })
}

/** 防止扩展重载 / 重复注入时叠加多套监听器 */
const setup = (): void => {
  if (window.__screenshotContentLoaded) {
    return
  }
  window.__screenshotContentLoaded = true
  setupContentScript()
}

setup()
