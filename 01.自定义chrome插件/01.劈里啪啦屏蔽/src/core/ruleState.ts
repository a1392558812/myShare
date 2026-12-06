import { buildRuleLabelKey } from '@/core/ruleLabels'
import type { RuleValue } from '@/core/ruleLabels'
import type { RuleType } from '@/core/types'

/**
 * 规范化存储中的停用签名数组，去重并丢弃非法值。
 * @param value 存储或导入文件中的原始值
 * @returns 合法的停用签名数组
 */
export const normalizeDisabledRuleKeys = (value: unknown): string[] => {
  if (!Array.isArray(value)) {
    return []
  }
  const unique = new Set<string>()
  value.forEach((item) => {
    if (typeof item === 'string') {
      const key = item.trim()
      if (key) {
        unique.add(key)
      }
    }
  })
  return Array.from(unique)
}

/**
 * 判断某条规则是否被停用。
 * @param disabledKeys 停用签名数组
 * @param type 规则类型
 * @param rule 规则内容
 * @returns 是否停用
 */
export const isRuleDisabled = (disabledKeys: string[], type: RuleType, rule: RuleValue): boolean => {
  return disabledKeys.includes(buildRuleLabelKey(type, rule))
}

/**
 * 设置某条规则的启用状态，返回新的停用签名数组。
 * @param disabledKeys 原数组
 * @param type 规则类型
 * @param rule 规则内容
 * @param disabled 为 true 表示停用，false 表示启用
 * @returns 新的停用签名数组
 */
export const withRuleDisabled = (
  disabledKeys: string[],
  type: RuleType,
  rule: RuleValue,
  disabled: boolean
): string[] => {
  const key = buildRuleLabelKey(type, rule)
  const next = disabledKeys.filter((item) => item !== key)
  if (disabled) {
    next.push(key)
  }
  return next
}

/**
 * 删除规则时移除其停用状态。
 * @param disabledKeys 原数组
 * @param type 规则类型
 * @param rule 规则内容
 * @returns 新的停用签名数组
 */
export const withoutRuleDisabled = (disabledKeys: string[], type: RuleType, rule: RuleValue): string[] => {
  const key = buildRuleLabelKey(type, rule)
  return disabledKeys.filter((item) => item !== key)
}

/**
 * 规则内容变更后把停用状态迁移到新签名，避免编辑后状态丢失。
 * @param disabledKeys 原数组
 * @param type 规则类型
 * @param oldRule 变更前的规则内容
 * @param newRule 变更后的规则内容
 * @returns 新的停用签名数组
 */
export const moveRuleDisabled = (
  disabledKeys: string[],
  type: RuleType,
  oldRule: RuleValue,
  newRule: RuleValue
): string[] => {
  const wasDisabled = isRuleDisabled(disabledKeys, type, oldRule)
  const cleared = withoutRuleDisabled(disabledKeys, type, oldRule)
  return withRuleDisabled(cleared, type, newRule, wasDisabled)
}

/**
 * 清空某类规则时移除该类全部停用状态。
 * @param disabledKeys 原数组
 * @param type 规则类型
 * @returns 新的停用签名数组
 */
export const withoutRuleTypeDisabled = (disabledKeys: string[], type: RuleType): string[] => {
  const prefix = `${type}::`
  return disabledKeys.filter((item) => !item.startsWith(prefix))
}
