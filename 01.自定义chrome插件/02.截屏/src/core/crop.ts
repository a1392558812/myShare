import { copyImageToClipboard } from '@/core/clipboard'
import { generateFilename } from '@/core/filename'
import type { CaptureResponse, CropRect } from '@/core/types'

/**
 * 请求 background 截取当前可视区
 * @returns 原始截图的 data URL
 */
const requestVisibleTabCapture = (): Promise<string> => {
  return chrome.runtime
    .sendMessage<{ action: string }, CaptureResponse>({ action: 'captureVisibleTab' })
    .then((response) => {
      if (!response || !response.dataUrl) {
        return Promise.reject(
          new Error(response?.error ?? '截图失败：未收到 background 返回的图片数据'),
        )
      }
      return response.dataUrl
    })
}

/**
 * 按设备像素比裁剪截图
 * @param dataUrl 原始截图 data URL
 * @param cropRect 选区（CSS 像素）
 * @param pixelRatio 设备像素比
 * @returns 裁剪后的 PNG 数据
 */
const cropToBlob = (dataUrl: string, cropRect: CropRect, pixelRatio: number): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(cropRect.width * pixelRatio)
      canvas.height = Math.round(cropRect.height * pixelRatio)
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('无法创建 canvas 2d 上下文'))
        return
      }
      context.drawImage(
        image,
        Math.round(cropRect.x * pixelRatio),
        Math.round(cropRect.y * pixelRatio),
        Math.round(cropRect.width * pixelRatio),
        Math.round(cropRect.height * pixelRatio),
        0,
        0,
        canvas.width,
        canvas.height,
      )
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob)
          return
        }
        reject(new Error('图片裁剪失败'))
      }, 'image/png')
    }
    image.onerror = () => {
      reject(new Error('图片加载失败，无法裁剪'))
    }
    image.src = dataUrl
  })
}

/**
 * 通过临时链接下载 PNG
 * @param blob 图片数据
 * @param filename 下载文件名
 */
const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  window.setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 3000)
}

/**
 * 截取可视区并按选区裁剪，写入剪贴板并下载
 * @param cropRect 选区（CSS 像素）
 * @param pixelRatio 设备像素比
 * @returns 处理完成的 Promise
 */
export const captureCroppedArea = (cropRect: CropRect, pixelRatio: number): Promise<void> => {
  return requestVisibleTabCapture()
    .then((dataUrl) => cropToBlob(dataUrl, cropRect, pixelRatio))
    .then((blob) => {
      return copyImageToClipboard(blob).then(() => {
        window.alert('图片已复制到剪贴板，可粘贴到工具')
        downloadBlob(blob, generateFilename('crop'))
      })
    })
}
