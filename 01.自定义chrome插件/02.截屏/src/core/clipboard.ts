/**
 * 把 PNG 图片写入系统剪贴板
 * @param blob 待写入的图片数据
 * @returns 写入完成的 Promise
 */
export const copyImageToClipboard = (blob: Blob): Promise<void> => {
  const item = new ClipboardItem({ 'image/png': blob })
  return navigator.clipboard.write([item])
}
