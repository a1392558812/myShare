/** 时长过滤规则：小于 / 区间 / 大于 */
export interface DurationRule {
  type: 'lt' | 'between' | 'gt'
  value?: number
  min?: number
  max?: number
}

/** 条件隐藏规则：selector 命中元素后，逐层向上找到匹配 ancestorSelector 的祖先并隐藏 */
export interface ClassRule {
  selector: string
  ancestorSelector: string
}

/** 规则标题映射：规则签名 -> 标题文本 */
export type RuleLabelMap = Record<string, string>

/** 插件完整配置，与 chrome.storage.sync 中的键一一对应 */
export interface PluginConfig {
  titleList: string[]
  userName: string[]
  className: string[]
  durationRules: DurationRule[]
  filterClassRules: ClassRule[]
  ruleLabels: RuleLabelMap
  disabledRuleKeys: string[]
  enabled: boolean
}

/** 面板中五种规则的类型标识 */
export type RuleType = 'title' | 'user' | 'selector' | 'duration' | 'classrule'

/** 关键词类规则（标题 / UP主 / 选择器）的类型标识 */
export type KeywordRuleType = Extract<RuleType, 'title' | 'user' | 'selector'>

/** 规则类型到存储键的映射 */
export const RULE_STORAGE_KEY: Record<RuleType, keyof PluginConfig> = {
  title: 'titleList',
  user: 'userName',
  selector: 'className',
  duration: 'durationRules',
  classrule: 'filterClassRules'
}
