import { ref } from 'vue'
import { asArray, createDefaultConfig, loadConfig, saveConfig } from '@/core/config'
import {
  getRuleLabel,
  moveRuleLabel,
  withRuleLabel,
  withoutRuleLabel,
  withoutRuleTypeLabels
} from '@/core/ruleLabels'
import {
  isRuleDisabled,
  moveRuleDisabled,
  withRuleDisabled,
  withoutRuleDisabled,
  withoutRuleTypeDisabled
} from '@/core/ruleState'
import { RULE_STORAGE_KEY } from '@/core/types'
import type { ClassRule, DurationRule, KeywordRuleType, PluginConfig, RuleType } from '@/core/types'
import type { RuleValue } from '@/core/ruleLabels'

/**
 * 管理面板的配置状态：读取、保存以及五类规则与标题的增删改。
 * @returns 配置响应式对象与操作方法
 */
export const useConfig = () => {
  const config = ref<PluginConfig>(createDefaultConfig())
  const ready = ref(false)

  /** 从存储加载配置。 */
  const initialize = (): void => {
    loadConfig().then((loaded) => {
      config.value = loaded
      ready.value = true
    })
  }

  /** 将当前配置写入存储。 */
  const persist = (): void => {
    saveConfig(config.value).then(() => {
      console.log('[劈里啪啦] 配置已保存')
    })
  }

  /**
   * 按类型读取规则列表。
   * @param type 规则类型
   * @returns 该类型的规则数组
   */
  const getRules = (type: RuleType): RuleValue[] => {
    return asArray<RuleValue>(config.value[RULE_STORAGE_KEY[type]])
  }

  /**
   * 按类型读取与规则列表等长的标题数组，供列表渲染。
   * @param type 规则类型
   * @returns 标题数组，未设置标题的位置为空字符串
   */
  const getRuleLabels = (type: RuleType): string[] => {
    return getRules(type).map((rule) => getRuleLabel(config.value.ruleLabels, type, rule))
  }

  /**
   * 按类型读取与规则列表等长的启用状态数组，供开关渲染。
   * @param type 规则类型
   * @returns 启用状态数组，未停用为 true
   */
  const getRuleStates = (type: RuleType): boolean[] => {
    return getRules(type).map((rule) => !isRuleDisabled(config.value.disabledRuleKeys, type, rule))
  }

  /**
   * 切换某条规则的启用状态，停用后内容过滤会跳过该规则。
   * @param type 规则类型
   * @param index 规则索引
   * @param enabled 是否启用
   */
  const setRuleEnabledAt = (type: RuleType, index: number, enabled: boolean): void => {
    const rule = getRules(type)[index]
    if (rule === undefined) {
      return
    }
    config.value = {
      ...config.value,
      disabledRuleKeys: withRuleDisabled(config.value.disabledRuleKeys, type, rule, !enabled)
    }
    persist()
  }

  /**
   * 切换插件启用状态。
   * @param enabled 是否启用
   */
  const setEnabled = (enabled: boolean): void => {
    config.value = { ...config.value, enabled }
    persist()
  }

  /**
   * 添加关键词类规则（标题 / UP主 / 选择器）。
   * @param type 规则类型
   * @param rawValue 原始输入
   * @param label 规则标题
   * @returns 是否成功添加
   */
  const addKeywordRule = (type: KeywordRuleType, rawValue: string, label = ''): boolean => {
    const value = rawValue.trim()
    if (!value) {
      return false
    }
    const storageKey = RULE_STORAGE_KEY[type] as 'titleList' | 'userName' | 'className'
    const currentList = asArray<string>(config.value[storageKey])
    if (currentList.includes(value)) {
      return false
    }
    config.value = {
      ...config.value,
      [storageKey]: [...currentList, value],
      ruleLabels: withRuleLabel(config.value.ruleLabels, type, value, label),
      disabledRuleKeys: withRuleDisabled(config.value.disabledRuleKeys, type, value, false)
    }
    persist()
    return true
  }

  /**
   * 添加时长规则。
   * @param rule 时长规则
   * @param label 规则标题
   */
  const addDurationRule = (rule: DurationRule, label = ''): void => {
    config.value = {
      ...config.value,
      durationRules: [...asArray<DurationRule>(config.value.durationRules), rule],
      ruleLabels: withRuleLabel(config.value.ruleLabels, 'duration', rule, label),
      disabledRuleKeys: withRuleDisabled(config.value.disabledRuleKeys, 'duration', rule, false)
    }
    persist()
  }

  /**
   * 添加条件隐藏规则。
   * @param rule 条件隐藏规则
   * @param label 规则标题
   */
  const addClassRule = (rule: ClassRule, label = ''): void => {
    config.value = {
      ...config.value,
      filterClassRules: [...asArray<ClassRule>(config.value.filterClassRules), rule],
      ruleLabels: withRuleLabel(config.value.ruleLabels, 'classrule', rule, label),
      disabledRuleKeys: withRuleDisabled(config.value.disabledRuleKeys, 'classrule', rule, false)
    }
    persist()
  }

  /**
   * 按索引删除一条规则，同时移除其标题。
   * @param type 规则类型
   * @param index 规则索引
   */
  const removeRule = (type: RuleType, index: number): void => {
    const storageKey = RULE_STORAGE_KEY[type]
    const currentList = getRules(type)
    if (index < 0 || index >= currentList.length) {
      return
    }
    const removedRule = currentList[index]
    const nextList = currentList.slice()
    nextList.splice(index, 1)
    config.value = {
      ...config.value,
      [storageKey]: nextList,
      ruleLabels: withoutRuleLabel(config.value.ruleLabels, type, removedRule),
      disabledRuleKeys: withoutRuleDisabled(config.value.disabledRuleKeys, type, removedRule)
    } as PluginConfig
    persist()
  }

  /**
   * 清空某类规则，同时移除该类全部标题。
   * @param type 规则类型
   */
  const clearRules = (type: RuleType): void => {
    const storageKey = RULE_STORAGE_KEY[type]
    config.value = {
      ...config.value,
      [storageKey]: [],
      ruleLabels: withoutRuleTypeLabels(config.value.ruleLabels, type),
      disabledRuleKeys: withoutRuleTypeDisabled(config.value.disabledRuleKeys, type)
    } as PluginConfig
    persist()
  }

  /**
   * 按索引更新一条已有规则，并把标题迁移到新签名。
   * @param type 规则类型
   * @param index 规则索引
   * @param rule 新规则值
   * @param label 新标题
   */
  const updateRule = (type: RuleType, index: number, rule: RuleValue, label = ''): void => {
    const storageKey = RULE_STORAGE_KEY[type]
    const currentList = getRules(type)
    if (index < 0 || index >= currentList.length) {
      return
    }
    const oldRule = currentList[index]
    const nextList = currentList.slice()
    nextList[index] = rule
    config.value = {
      ...config.value,
      [storageKey]: nextList,
      ruleLabels: moveRuleLabel(config.value.ruleLabels, type, oldRule, rule, label),
      disabledRuleKeys: moveRuleDisabled(config.value.disabledRuleKeys, type, oldRule, rule)
    } as PluginConfig
    persist()
  }

  /**
   * 整体替换配置（用于导入）。
   * @param nextConfig 新配置
   */
  const replaceConfig = (nextConfig: PluginConfig): void => {
    config.value = nextConfig
    persist()
  }

  return {
    config,
    ready,
    initialize,
    setEnabled,
    getRuleLabels,
    getRuleStates,
    setRuleEnabledAt,
    addKeywordRule,
    addDurationRule,
    addClassRule,
    removeRule,
    clearRules,
    updateRule,
    replaceConfig
  }
}
