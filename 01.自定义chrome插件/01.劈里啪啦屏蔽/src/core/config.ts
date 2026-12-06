import { normalizeRuleLabels } from '@/core/ruleLabels'
import { normalizeDisabledRuleKeys } from '@/core/ruleState'
import type { ClassRule, DurationRule, PluginConfig } from '@/core/types'

/**
 * 把任意值规范化为数组，避免存储中的异常数据导致 some / forEach 报错。
 * @param value 待检查的值
 * @returns 原数组或空数组
 */
export const asArray = <ItemType>(value: unknown): ItemType[] => {
  return Array.isArray(value) ? value as ItemType[] : []
}

const CONFIG_KEYS: Array<keyof PluginConfig> = [
  'titleList',
  'userName',
  'className',
  'durationRules',
  'filterClassRules',
  'ruleLabels',
  'disabledRuleKeys',
  'enabled'
]

/**
 * 生成一份全新的默认配置。
 * @returns 默认配置对象
 */
export const createDefaultConfig = (): PluginConfig => {
  return {
    titleList: [],
    userName: [],
    className: [],
    durationRules: [],
    filterClassRules: [],
    ruleLabels: {},
    disabledRuleKeys: [],
    enabled: true
  }
}

/**
 * 校验并规范化条件隐藏规则，只接受 selector + ancestorSelector 的新结构。
 * 旧版 targetClass / ancestorClass 规则不再兼容，会被直接丢弃。
 * @param rules 存储或导入文件中的原始规则
 * @returns 有效规则数组
 */
export const normalizeClassRules = (rules: unknown): ClassRule[] => {
  if (!Array.isArray(rules)) {
    return []
  }
  const normalized: ClassRule[] = []
  rules.forEach((item) => {
    if (!item || typeof item !== 'object') {
      return
    }
    const raw = item as Record<string, unknown>
    const selector = typeof raw.selector === 'string' ? raw.selector.trim() : ''
    const ancestorSelector = typeof raw.ancestorSelector === 'string' ? raw.ancestorSelector.trim() : ''
    if (!selector || !ancestorSelector) {
      return
    }
    normalized.push({ selector, ancestorSelector })
  })
  return normalized
}

/**
 * 从 chrome.storage.sync 读取配置，缺失字段回退到默认值。
 * @returns 解析后的完整配置
 */
export const loadConfig = (): Promise<PluginConfig> => {
  return new Promise((resolve) => {
    chrome.storage.sync.get(CONFIG_KEYS, (stored) => {
      const result = stored as Partial<PluginConfig>
      resolve({
        titleList: asArray<string>(result.titleList),
        userName: asArray<string>(result.userName),
        className: asArray<string>(result.className),
        durationRules: asArray<DurationRule>(result.durationRules),
        filterClassRules: normalizeClassRules(result.filterClassRules),
        ruleLabels: normalizeRuleLabels(result.ruleLabels),
        disabledRuleKeys: normalizeDisabledRuleKeys(result.disabledRuleKeys),
        enabled: typeof result.enabled === 'boolean' ? result.enabled : true
      })
    })
  })
}

/**
 * 将完整配置写入 chrome.storage.sync。
 * @param config 待保存的配置
 * @returns 写入完成后 resolve
 */
export const saveConfig = (config: PluginConfig): Promise<void> => {
  return new Promise((resolve) => {
    chrome.storage.sync.set({
      titleList: [...asArray<string>(config.titleList)],
      userName: [...asArray<string>(config.userName)],
      className: [...asArray<string>(config.className)],
      durationRules: asArray<DurationRule>(config.durationRules).map((rule) => ({ ...rule })),
      filterClassRules: normalizeClassRules(config.filterClassRules),
      ruleLabels: normalizeRuleLabels(config.ruleLabels),
      disabledRuleKeys: normalizeDisabledRuleKeys(config.disabledRuleKeys),
      enabled: config.enabled
    }, () => {
      const storageError = chrome.runtime.lastError
      if (storageError) {
        console.error('[劈里啪啦] 配置保存失败:', storageError.message)
      }
      resolve()
    })
  })
}
