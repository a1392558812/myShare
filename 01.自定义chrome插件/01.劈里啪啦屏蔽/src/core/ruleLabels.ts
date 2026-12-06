import type { ClassRule, DurationRule, RuleLabelMap, RuleType } from '@/core/types'

/** 规则内容联合类型，覆盖五类规则。 */
export type RuleValue = string | DurationRule | ClassRule

/**
 * 根据规则类型与内容生成稳定签名，作为标题映射的键。
 * 签名只依赖规则内容，不依赖数组索引，增删规则不会导致标题错位。
 * @param type 规则类型
 * @param rule 规则内容
 * @returns 规则签名
 */
export const buildRuleLabelKey = (type: RuleType, rule: RuleValue): string => {
  if (typeof rule === 'string') {
    return `${type}::${rule}`
  }
  if (type === 'duration') {
    const durationRule = rule as DurationRule
    return `duration::${durationRule.type}:${durationRule.value ?? ''}:${durationRule.min ?? ''}:${durationRule.max ?? ''}`
  }
  const classRule = rule as ClassRule
  return `classrule::${classRule.selector}||${classRule.ancestorSelector}`
}

/**
 * 规范化存储中的标题映射，丢弃非法值与空白标题。
 * @param value 存储或导入文件中的原始值
 * @returns 合法的标题映射
 */
export const normalizeRuleLabels = (value: unknown): RuleLabelMap => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }
  const labels: RuleLabelMap = {}
  Object.entries(value as Record<string, unknown>).forEach(([key, label]) => {
    if (typeof label === 'string' && label.trim()) {
      labels[key] = label.trim()
    }
  })
  return labels
}

/**
 * 读取一条规则的标题。
 * @param labels 标题映射
 * @param type 规则类型
 * @param rule 规则内容
 * @returns 标题文本，未设置时为空字符串
 */
export const getRuleLabel = (labels: RuleLabelMap, type: RuleType, rule: RuleValue): string => {
  return labels[buildRuleLabelKey(type, rule)] || ''
}

/**
 * 写入或清除一条规则的标题。
 * @param labels 原标题映射
 * @param type 规则类型
 * @param rule 规则内容
 * @param label 标题文本，空白表示清除
 * @returns 新的标题映射
 */
export const withRuleLabel = (
  labels: RuleLabelMap,
  type: RuleType,
  rule: RuleValue,
  label: string
): RuleLabelMap => {
  const next: RuleLabelMap = { ...labels }
  const key = buildRuleLabelKey(type, rule)
  const trimmed = label.trim()
  if (trimmed) {
    next[key] = trimmed
  } else {
    delete next[key]
  }
  return next
}

/**
 * 删除一条规则对应的标题。
 * @param labels 原标题映射
 * @param type 规则类型
 * @param rule 规则内容
 * @returns 新的标题映射
 */
export const withoutRuleLabel = (labels: RuleLabelMap, type: RuleType, rule: RuleValue): RuleLabelMap => {
  const next: RuleLabelMap = { ...labels }
  delete next[buildRuleLabelKey(type, rule)]
  return next
}

/**
 * 规则内容变更后迁移标题：删除旧签名，再按新签名写入当前标题。
 * @param labels 原标题映射
 * @param type 规则类型
 * @param oldRule 变更前的规则内容
 * @param newRule 变更后的规则内容
 * @param label 当前标题文本
 * @returns 新的标题映射
 */
export const moveRuleLabel = (
  labels: RuleLabelMap,
  type: RuleType,
  oldRule: RuleValue,
  newRule: RuleValue,
  label: string
): RuleLabelMap => {
  const cleared = withoutRuleLabel(labels, type, oldRule)
  return withRuleLabel(cleared, type, newRule, label)
}

/**
 * 删除某一类型下所有规则对应的标题，用于清空该类规则。
 * @param labels 原标题映射
 * @param type 规则类型
 * @returns 新的标题映射
 */
export const withoutRuleTypeLabels = (labels: RuleLabelMap, type: RuleType): RuleLabelMap => {
  const prefix = `${type}::`
  const next: RuleLabelMap = {}
  Object.entries(labels).forEach(([key, label]) => {
    if (!key.startsWith(prefix)) {
      next[key] = label
    }
  })
  return next
}
