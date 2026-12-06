import { createDefaultConfig, normalizeClassRules } from '@/core/config'
import { normalizeRuleLabels } from '@/core/ruleLabels'
import { normalizeDisabledRuleKeys } from '@/core/ruleState'
import type { ClassRule, DurationRule, PluginConfig } from '@/core/types'

/**
 * 将配置序列化为带版本信息的 JSON 文本，用于导出。
 * @param config 当前配置
 * @returns 格式化后的 JSON 字符串
 */
export const serializeConfig = (config: PluginConfig): string => {
  const payload = {
    version: 3,
    exportedAt: new Date().toISOString(),
    titleList: config.titleList,
    userName: config.userName,
    className: config.className,
    durationRules: config.durationRules,
    filterClassRules: config.filterClassRules,
    ruleLabels: config.ruleLabels,
    disabledRuleKeys: config.disabledRuleKeys,
    enabled: config.enabled
  }
  return JSON.stringify(payload, null, 2)
}

/**
 * 解析并校验导入的配置文件文本。
 * @param text 文件内容
 * @returns 规范化后的配置
 * @throws 文件格式不合法时抛出错误
 */
export const parseConfigText = (text: string): PluginConfig => {
  const parsed: unknown = JSON.parse(text)
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('无效的文件格式')
  }
  const data = parsed as Partial<PluginConfig>
  if (!Array.isArray(data.titleList) || !Array.isArray(data.userName) || !Array.isArray(data.className)) {
    throw new Error('文件缺少必要的规则字段')
  }
  const config = createDefaultConfig()
  config.titleList = data.titleList
  config.userName = data.userName
  config.className = data.className
  config.durationRules = Array.isArray(data.durationRules) ? data.durationRules : []
  config.filterClassRules = normalizeClassRules(data.filterClassRules)
  config.ruleLabels = normalizeRuleLabels(data.ruleLabels)
  config.disabledRuleKeys = normalizeDisabledRuleKeys(data.disabledRuleKeys)
  if (typeof data.enabled === 'boolean') {
    config.enabled = data.enabled
  }
  return config
}

/**
 * 按 JSON 签名对对象数组去重合并。
 * @param currentRules 当前规则
 * @param incomingRules 导入规则
 * @returns 合并后的规则数组
 */
const mergeRulesBySignature = <RuleType>(currentRules: RuleType[], incomingRules: RuleType[]): RuleType[] => {
  const signatures = new Set(currentRules.map((rule) => JSON.stringify(rule)))
  const result = currentRules.slice()
  incomingRules.forEach((rule) => {
    const signature = JSON.stringify(rule)
    if (!signatures.has(signature)) {
      signatures.add(signature)
      result.push(rule)
    }
  })
  return result
}

/**
 * 合并字符串数组并去重。
 * @param currentItems 当前数组
 * @param incomingItems 导入数组
 * @returns 合并后的数组
 */
const mergeUniqueItems = (currentItems: string[], incomingItems: string[]): string[] => {
  const result = new Set(currentItems)
  incomingItems.forEach((item) => {
    if (item) {
      result.add(item)
    }
  })
  return Array.from(result)
}

/**
 * 合并当前配置与导入配置（导入规则去重追加，启用状态以导入为准）。
 * @param current 当前配置
 * @param incoming 导入配置
 * @returns 合并后的配置
 */
export const mergeConfigs = (current: PluginConfig, incoming: PluginConfig): PluginConfig => {
  return {
    titleList: mergeUniqueItems(current.titleList, incoming.titleList),
    userName: mergeUniqueItems(current.userName, incoming.userName),
    className: mergeUniqueItems(current.className, incoming.className),
    durationRules: mergeRulesBySignature<DurationRule>(current.durationRules, incoming.durationRules),
    filterClassRules: mergeRulesBySignature<ClassRule>(current.filterClassRules, incoming.filterClassRules),
    ruleLabels: { ...current.ruleLabels, ...incoming.ruleLabels },
    disabledRuleKeys: mergeUniqueItems(current.disabledRuleKeys, incoming.disabledRuleKeys),
    enabled: incoming.enabled
  }
}

/**
 * 统计配置中的规则总条数。
 * @param config 配置对象
 * @returns 规则总数
 */
export const countRules = (config: PluginConfig): number => {
  return config.titleList.length
    + config.userName.length
    + config.className.length
    + config.durationRules.length
    + config.filterClassRules.length
}
