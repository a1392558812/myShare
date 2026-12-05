/**
 * 生成 PNG 截图文件名
 * @param suffix 截图类型后缀（full / crop）
 * @returns 形如 screenshot_crop_20261205_084900.png 的文件名
 */
export const generateFilename = (suffix = 'full'): string => {
  const now = new Date()
  const pad = (value: number): string => String(value).padStart(2, '0')
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `screenshot_${suffix}_${timestamp}.png`
}
