import { asArray, loadConfig, normalizeClassRules } from '@/core/config'
import { matchDurationRule, parseDurationInput } from '@/core/duration'
import { buildRuleLabelKey } from '@/core/ruleLabels'
import type { DurationRule, PluginConfig, RuleType } from '@/core/types'
import type { RuleValue } from '@/core/ruleLabels'

/** 配置变动后，下一次过滤输出一次条件隐藏诊断日志。 */
let diagnoseClassRules = false

/** 当前被停用的规则签名集合，每次过滤前从配置重建。 */
let disabledRuleKeys = new Set<string>()

let config: PluginConfig = {
  titleList: [],
  userName: [],
  className: [],
  durationRules: [],
  filterClassRules: [],
  ruleLabels: {},
  disabledRuleKeys: [],
  enabled: true
}

/**
 * 判断某条规则当前是否生效。
 * @param type 规则类型
 * @param rule 规则内容
 * @returns 未被停用时返回 true
 */
const isRuleEnabled = (type: RuleType, rule: RuleValue): boolean => {
  return !disabledRuleKeys.has(buildRuleLabelKey(type, rule))
}

/**
 * 按文本关键词隐藏命中的视频卡片，跳过被停用的关键词。
 * @param selectors 待检索的元素选择器
 * @param keywordList 关键词列表
 * @param ruleType 关键词所属规则类型
 * @returns 隐藏数量
 */
const hideCardsByText = (selectors: string[], keywordList: string[], ruleType: RuleType): number => {
  const activeKeywords = asArray<string>(keywordList).filter((keyword) => {
    return typeof keyword === 'string' && keyword.length > 0 && isRuleEnabled(ruleType, keyword)
  })
  if (activeKeywords.length === 0) {
    return 0
  }

  let count = 0
  const elements = document.querySelectorAll(selectors.join(','))

  elements.forEach((element) => {
    const card = element.closest('.feed-card') || element.closest('.bili-feed-card')
    if (!card || card.hasAttribute('data-plpl-card')) {
      return
    }

    const text = (element.textContent || element.getAttribute('title') || '').trim()
    const matched = activeKeywords.some((keyword) => text.includes(keyword))
    if (!matched) {
      return
    }

    const cardElement = card as HTMLElement
    card.setAttribute('data-plpl-card', '1')
    cardElement.style.display = 'none'
    count += 1
  })

  return count
}

/** 按标题关键词过滤。 */
const filterByTitle = (): number => {
  return hideCardsByText([
    '.feed-card .bili-feed-card .bili-video-card__info a',
    '.bili-video-card__info a',
    '.bili-video-card a[title]',
    '.video-card__info a'
  ], config.titleList, 'title')
}

/** 按 UP 主关键词过滤。 */
const filterByUser = (): number => {
  return hideCardsByText([
    '.feed-card .bili-feed-card .bili-video-card__info--bottom a',
    '.bili-video-card__info--bottom a',
    '.up-name',
    '.video-card__info--bottom a'
  ], config.userName, 'user')
}

/** 按自定义 CSS 选择器直接隐藏元素。 */
const filterByClassName = (): number => {
  let count = 0
  asArray<string>(config.className).forEach((selector) => {
    if (!selector || typeof selector !== 'string' || !isRuleEnabled('selector', selector)) {
      return
    }
    try {
      document.querySelectorAll(selector).forEach((element) => {
        if (element.hasAttribute('data-plpl-cls')) {
          return
        }
        const target = element as HTMLElement
        element.setAttribute('data-plpl-cls', target.style.display || '')
        target.style.display = 'none'
        count += 1
      })
    } catch (error) {
      console.warn('[劈里啪啦] 无效选择器:', selector, error)
    }
  })
  return count
}

/** 按视频时长过滤。 */
const filterByDuration = (): number => {
  let count = 0
  const activeRules = asArray<DurationRule>(config.durationRules).filter((rule) => {
    return isRuleEnabled('duration', rule)
  })
  if (activeRules.length === 0) {
    return 0
  }

  const selectors = [
    '.feed-card .bili-feed-card .bili-video-card__stats__duration',
    '.bili-video-card__stats__duration',
    '.video-card__stats__duration',
    '.duration'
  ]

  document.querySelectorAll(selectors.join(',')).forEach((element) => {
    const card = element.closest('.feed-card') || element.closest('.bili-feed-card')
    if (!card || card.hasAttribute('data-plpl-duration')) {
      return
    }

    const durationText = (element.textContent || '').trim()
    const seconds = parseDurationInput(durationText)
    if (seconds === null) {
      return
    }

    const matched = activeRules.some((rule) => matchDurationRule(seconds, rule))
    if (!matched) {
      return
    }

    const cardElement = card as HTMLElement
    card.setAttribute('data-plpl-duration', '1')
    cardElement.style.display = 'none'
    count += 1
  })

  return count
}

/** 按复合选择器与祖先选择器逐层向上查找，命中后隐藏该祖先元素。 */
const filterByClassRule = (): number => {
  let count = 0
  const shouldDiagnose = diagnoseClassRules
  diagnoseClassRules = false
  const rules = normalizeClassRules(config.filterClassRules).filter((rule) => {
    return isRuleEnabled('classrule', rule)
  })
  if (rules.length === 0) {
    return 0
  }

  const diagnostics: Array<{ selector: string; ancestorSelector: string; matched: number }> = []

  rules.forEach((rule) => {
    if (!rule || !rule.selector || !rule.ancestorSelector) {
      return
    }

    let matched = 0
    try {
      document.querySelectorAll(rule.selector).forEach((element) => {
        matched += 1
        let ancestor = element.parentElement
        while (ancestor) {
          if (ancestor.matches(rule.ancestorSelector)) {
            const ancestorElement = ancestor as HTMLElement
            const isHidden = ancestorElement.style.display === 'none'
            if (!isHidden) {
              ancestorElement.setAttribute('data-plpl-ancestor', `${rule.selector}||${rule.ancestorSelector}`)
              ancestorElement.setAttribute('data-plpl-ancestor-display', ancestorElement.style.display || '')
              ancestorElement.style.display = 'none'
              count += 1
            }
            break
          }
          ancestor = ancestor.parentElement
        }
      })
    } catch (error) {
      console.warn('[劈里啪啦] 条件隐藏无效选择器:', rule.selector, rule.ancestorSelector, error)
    }
    if (shouldDiagnose) {
      diagnostics.push({ selector: rule.selector, ancestorSelector: rule.ancestorSelector, matched })
    }
  })

  if (shouldDiagnose) {
    console.log('[劈里啪啦] 条件隐藏诊断:', diagnostics, '本次隐藏:', count)
  }

  return count
}

/** 撤销所有由本插件施加的隐藏样式。 */
const restoreAll = (): void => {
  document.querySelectorAll('[data-plpl-card]').forEach((card) => {
    const cardElement = card as HTMLElement
    cardElement.style.display = ''
    card.removeAttribute('data-plpl-card')
  })

  document.querySelectorAll('[data-plpl-cls]').forEach((element) => {
    const target = element as HTMLElement
    target.style.display = element.getAttribute('data-plpl-cls') || ''
    element.removeAttribute('data-plpl-cls')
  })

  document.querySelectorAll('[data-plpl-duration]').forEach((card) => {
    const cardElement = card as HTMLElement
    cardElement.style.display = ''
    card.removeAttribute('data-plpl-duration')
  })

  document.querySelectorAll('[data-plpl-ancestor]').forEach((element) => {
    const target = element as HTMLElement
    target.style.display = element.getAttribute('data-plpl-ancestor-display') || ''
    element.removeAttribute('data-plpl-ancestor')
    element.removeAttribute('data-plpl-ancestor-display')
  })
}

/** 执行全部五类过滤。 */
const runAllFilters = (): void => {
  if (!config.enabled) {
    return
  }
  disabledRuleKeys = new Set(asArray<string>(config.disabledRuleKeys))
  const titleCount = filterByTitle()
  const userCount = filterByUser()
  const selectorCount = filterByClassName()
  const durationCount = filterByDuration()
  const classRuleCount = filterByClassRule()
  const total = titleCount + userCount + selectorCount + durationCount + classRuleCount
  if (total > 0) {
    console.log(`[劈里啪啦] 屏蔽 ${total} 个元素`)
  }
}

let observer: MutationObserver | null = null
let filterTimer: number | null = null

/** 监听页面 DOM 变化，节流后重新过滤。 */
const startObserver = (): void => {
  if (observer) {
    observer.disconnect()
  }
  observer = new MutationObserver((mutations) => {
    const needsRun = mutations.some((mutation) => {
      if (mutation.type === 'childList') {
        return true
      }
      const target = mutation.target as Element
      return target.hasAttribute && target.hasAttribute('data-plpl-ancestor')
    })
    if (!needsRun) {
      return
    }
    if (filterTimer !== null) {
      window.clearTimeout(filterTimer)
    }
    filterTimer = window.setTimeout(runAllFilters, 300)
  })
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style']
  })
}

/** 监听配置变更，先恢复再按新配置重新过滤。 */
const watchConfigChanges = (): void => {
  chrome.storage.onChanged.addListener((changes) => {
    let needRestore = false
    if (changes.titleList) {
      config.titleList = asArray<string>(changes.titleList.newValue)
      needRestore = true
    }
    if (changes.userName) {
      config.userName = asArray<string>(changes.userName.newValue)
      needRestore = true
    }
    if (changes.className) {
      config.className = asArray<string>(changes.className.newValue)
      needRestore = true
    }
    if (changes.durationRules) {
      config.durationRules = asArray<DurationRule>(changes.durationRules.newValue)
      needRestore = true
    }
    if (changes.filterClassRules) {
      config.filterClassRules = normalizeClassRules(changes.filterClassRules.newValue)
      diagnoseClassRules = true
      needRestore = true
    }
    if (changes.disabledRuleKeys) {
      config.disabledRuleKeys = asArray<string>(changes.disabledRuleKeys.newValue)
      needRestore = true
    }
    if (changes.enabled) {
      config.enabled = changes.enabled.newValue as boolean
      needRestore = true
    }

    if (needRestore) {
      restoreAll()
      if (config.enabled) {
        runAllFilters()
      }
    }
  })
}

/**
 * 启动内容过滤：读取配置、首次过滤，并监听页面与配置变化。
 */
export const startContentFilter = (): void => {
  const init = (): void => {
    watchConfigChanges()
    loadConfig().then((loaded) => {
      config = loaded
      diagnoseClassRules = true
      if (config.enabled) {
        runAllFilters()
      }
      startObserver()
      console.log('[劈里啪啦屏蔽] 已启动', config)
    })
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }
}
