import type { DurationRule } from '@/core/types'

/**
 * 解析时长输入：支持纯秒数、mm:ss 与 hh:mm:ss。
 * @param input 用户输入的时长文本
 * @returns 秒数；格式非法时返回 null
 */
export const parseDurationInput = (input: string): number | null => {
  if (!input || typeof input !== 'string') {
    return null
  }
  const trimmed = input.trim()
  if (/^\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10)
  }
  const parts = trimmed.split(':').map((part) => parseInt(part, 10))
  if (parts.some((part) => Number.isNaN(part))) {
    return null
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2]
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1]
  }
  return null
}

/**
 * 将秒数格式化为便于阅读的时长文本。
 * @param seconds 秒数
 * @returns mm:ss / hh:mm:ss / N秒
 */
export const formatDuration = (seconds: number): string => {
  if (seconds >= 3600) {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const remainingSeconds = seconds % 60
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
  }
  if (seconds >= 60) {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
  }
  return `${seconds}秒`
}

/**
 * 检查新时长规则是否与已有规则冲突。
 * @param newRule 待添加的规则
 * @param existingRules 已有规则列表
 * @returns 冲突说明；无冲突返回 null
 */
export const checkDurationRuleConflict = (
  newRule: DurationRule,
  existingRules: DurationRule[]
): string | null => {
  for (const rule of existingRules) {
    if (newRule.type === 'between' && (rule.type === 'lt' || rule.type === 'gt')) {
      return '「区间规则」与「小于/大于规则」不能同时存在，请先删除已有规则'
    }
    if ((newRule.type === 'lt' || newRule.type === 'gt') && rule.type === 'between') {
      return '「小于/大于规则」与「区间规则」不能同时存在，请先删除已有规则'
    }
    if (newRule.type === 'lt' && rule.type === 'gt') {
      if ((newRule.value ?? 0) >= (rule.value ?? 0)) {
        return `「小于 ${formatDuration(newRule.value ?? 0)}」与「大于 ${formatDuration(rule.value ?? 0)}」冲突，请调整`
      }
    }
    if (newRule.type === 'gt' && rule.type === 'lt') {
      if ((newRule.value ?? 0) <= (rule.value ?? 0)) {
        return `「大于 ${formatDuration(newRule.value ?? 0)}」与「小于 ${formatDuration(rule.value ?? 0)}」冲突，请调整`
      }
    }
  }
  return null
}

/**
 * 生成时长规则的可读描述。
 * @param rule 时长规则
 * @returns 规则描述文本
 */
export const describeDurationRule = (rule: DurationRule): string => {
  switch (rule.type) {
    case 'lt':
      return `小于 ${formatDuration(rule.value ?? 0)}`
    case 'between':
      return `${formatDuration(rule.min ?? 0)} ~ ${formatDuration(rule.max ?? 0)}`
    case 'gt':
      return `大于 ${formatDuration(rule.value ?? 0)}`
    default:
      return '未知规则'
  }
}

/**
 * 判断视频时长是否命中规则。
 * @param seconds 视频秒数
 * @param rule 时长规则
 * @returns 是否命中
 */
export const matchDurationRule = (seconds: number, rule: DurationRule): boolean => {
  switch (rule.type) {
    case 'lt':
      return seconds < (rule.value ?? 0)
    case 'between':
      return seconds >= (rule.min ?? 0) && seconds <= (rule.max ?? 0)
    case 'gt':
      return seconds > (rule.value ?? 0)
    default:
      return false
  }
}
