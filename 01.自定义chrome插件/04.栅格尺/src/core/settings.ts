/** 单条参考线的状态 */
export interface ReferenceLine {
  /** 横坐标（相对内容区原点，单位 px） */
  x: number
  /** 纵坐标（相对内容区原点，单位 px） */
  y: number
  /** 旋转角度（0-360，单位度） */
  angle: number
  /** 线条颜色（rgba 字符串） */
  color: string
  /** 线条粗细（px） */
  thickness: number
}

/** 栅格尺全部可持久化设置 */
export interface RulerSettings {
  enabled: boolean
  mountTarget: string
  xGap: number
  yGap: number
  gridColor: string
  gridThickness: number
  showXGrid: boolean
  showYGrid: boolean
  overlayZIndex: number
  paddingTop: number
  paddingRight: number
  paddingBottom: number
  paddingLeft: number
  referenceLines: ReferenceLine[]
  showMouseIndicator: boolean
  indicatorColor: string
  indicatorThickness: number
  indicatorFontColor: string
  indicatorFontSize: number
}

/** chrome.storage.local 中保存设置的键名 */
export const SETTINGS_STORAGE_KEY = 'wbGridRulerSettings'

/** 设置默认值 */
export const DEFAULT_SETTINGS: RulerSettings = {
  enabled: true,
  mountTarget: 'body',
  xGap: 100,
  yGap: 100,
  gridColor: 'rgba(200,204,208,1)',
  gridThickness: 1,
  showXGrid: true,
  showYGrid: true,
  overlayZIndex: 2147483647,
  paddingTop: 40,
  paddingRight: 40,
  paddingBottom: 40,
  paddingLeft: 40,
  referenceLines: [],
  showMouseIndicator: false,
  indicatorColor: 'rgba(0,188,212,0.7)',
  indicatorThickness: 1,
  indicatorFontColor: 'rgba(255,255,255,1)',
  indicatorFontSize: 11,
}

/**
 * 深拷贝设置，避免默认值与当前状态互相污染
 * @param source 源设置
 * @returns 拷贝后的设置
 */
export const cloneSettings = (source: RulerSettings): RulerSettings => {
  return JSON.parse(JSON.stringify(source)) as RulerSettings
}

/**
 * 将存储中的部分设置合并到默认值上，兼容旧版本缺失字段
 * @param stored 可能缺失字段的设置快照
 * @returns 补全后的完整设置
 */
export const mergeSettings = (stored: Partial<RulerSettings>): RulerSettings => {
  return Object.assign(cloneSettings(DEFAULT_SETTINGS), stored)
}
