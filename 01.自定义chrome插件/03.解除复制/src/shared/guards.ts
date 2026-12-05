import { matchesDomainPattern } from './domain'
import type { DomainGuards, DomainSetting, NormalizedDomainSetting } from './types'

const GUARD_KEYS: Array<keyof DomainGuards> = [
  'mouseDown', 'mouseUp', 'pointerDown', 'pointerUp', 'click', 'timer', 'bruteForce',
]

/** 创建全部关闭的拦截开关。 */
export const createDefaultGuards = (): DomainGuards => {
  return {
    mouseDown: false,
    mouseUp: false,
    pointerDown: false,
    pointerUp: false,
    click: false,
    timer: false,
    bruteForce: false,
  }
}

/** 把 storage 或导入数据中的未知值规范化为严格布尔开关。 */
export const normalizeGuards = (input: unknown): DomainGuards => {
  const guards = createDefaultGuards()
  if (typeof input !== 'object' || input === null) {
    return guards
  }

  const source = input as Partial<Record<keyof DomainGuards, unknown>>
  GUARD_KEYS.forEach(key => {
    guards[key] = source[key] === true
  })
  return guards
}

/**
 * 安全读取 storage 中的域名列表：非数组直接回落为空，非法条目丢弃。
 * 兼容旧版本或外部写入的异常数据结构，避免调用方 .map 报错。
 */
export const normalizeDomainList = (input: unknown): NormalizedDomainSetting[] => {
  if (!Array.isArray(input)) {
    return []
  }

  return input.map(item => {
    if (typeof item !== 'object' || item === null) {
      return null
    }
    const setting = item as Partial<DomainSetting>
    const domain = typeof setting.domain === 'string' ? setting.domain.trim().toLowerCase() : ''
    if (!domain) {
      return null
    }
    return {
      domain,
      enabled: setting.enabled !== false,
      guards: normalizeGuards(setting.guards),
    }
  }).filter((item): item is NormalizedDomainSetting => {
    return item !== null
  })
}

/** 补齐单个域名配置的 guards，供 Popup 直接双向绑定。 */
export const normalizeDomainSetting = (setting: DomainSetting): NormalizedDomainSetting => {
  return {
    domain: setting.domain,
    enabled: setting.enabled,
    guards: normalizeGuards(setting.guards),
  }
}

/** 汇总当前域名命中的全部拦截开关，多条规则取并集。 */
export const resolveDomainGuards = (
  domain: string,
  domainSettings: DomainSetting[],
): DomainGuards => {
  const guards = createDefaultGuards()
  if (!domain) {
    return guards
  }

  domainSettings.forEach(setting => {
    if (!setting.enabled || !matchesDomainPattern(domain, setting.domain)) {
      return
    }
    const settingGuards = normalizeGuards(setting.guards)
    GUARD_KEYS.forEach(key => {
      guards[key] = guards[key] || settingGuards[key]
    })
  })
  return guards
}
