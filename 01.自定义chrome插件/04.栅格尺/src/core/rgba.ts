/** 拆解后的 RGBA 颜色 */
export interface RgbaParts {
  /** 十六进制 RGB 值，如 #c8ccd0 */
  hex: string
  /** 不透明度百分比（0-100） */
  alpha: number
}

/** 参考线默认配色循环表 */
export const REFERENCE_LINE_COLORS: string[] = [
  'rgba(231,76,60,1)',
  'rgba(230,126,34,1)',
  'rgba(46,204,113,1)',
  'rgba(52,152,219,1)',
  'rgba(155,89,182,1)',
  'rgba(26,188,156,1)',
  'rgba(243,156,18,1)',
  'rgba(233,30,99,1)',
]

/**
 * 解析 rgba/rgb 字符串为颜色选择器需要的十六进制值与透明度
 * @param colorText 原始颜色字符串
 * @returns 解析结果，格式不符时回退为黑色不透明
 */
export const parseRgba = (colorText: string): RgbaParts => {
  const matched = colorText.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/)
  if (!matched) {
    return { hex: '#000000', alpha: 100 }
  }
  const hexChannels = [matched[1], matched[2], matched[3]].map((channel) => {
    return Number(channel).toString(16).padStart(2, '0')
  })
  return {
    hex: '#' + hexChannels.join(''),
    alpha: matched[4] !== undefined ? Math.round(Number(matched[4]) * 100) : 100,
  }
}

/**
 * 将十六进制 RGB 与透明度百分比合并为 rgba 字符串
 * @param hex 十六进制颜色，如 #c8ccd0
 * @param alpha 不透明度百分比（0-100）
 * @returns 合并后的 rgba 字符串
 */
export const mergeRgba = (hex: string, alpha: number): string => {
  const red = Number.parseInt(hex.slice(1, 3), 16)
  const green = Number.parseInt(hex.slice(3, 5), 16)
  const blue = Number.parseInt(hex.slice(5, 7), 16)
  return `rgba(${red},${green},${blue},${alpha / 100})`
}
