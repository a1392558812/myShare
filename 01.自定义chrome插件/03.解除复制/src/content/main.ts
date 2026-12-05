import { isDomainMatched } from '@/shared/domain'
import { createDefaultGuards, normalizeDomainList, resolveDomainGuards } from '@/shared/guards'
import type { DomainGuards } from '@/shared/types'

const BLOCK_EVENTS = [
  'copy', 'cut', 'paste',
  'contextmenu', 'selectstart', 'dragstart',
  'beforecopy', 'beforecut', 'beforepaste',
  'select', 'selectionchange',
]

const INLINE_HANDLERS = [
  'oncopy', 'oncut', 'onpaste',
  'oncontextmenu', 'onselectstart', 'ondragstart',
  'onmousedown', 'onmouseup', 'onkeydown', 'onkeypress', 'onkeyup',
  'onbeforecopy', 'onbeforecut', 'onbeforepaste',
]

const BODY_ATTRIBUTES = [
  'oncontextmenu', 'onselectstart', 'oncopy', 'ondragstart', 'onmousedown',
]

const SHORTCUT_KEYS = ['c', 'x', 'a', 's']
const MAX_CLEANUPS = 150
const CLEANUP_INTERVAL = 2000

// 可选拦截的鼠标类事件：按域名开关生效，默认全部关闭。
const GUARD_EVENTS: Array<{
  eventName: string
  guardKey: keyof DomainGuards
  requireSelection: boolean
}> = [
  { eventName: 'mousedown', guardKey: 'mouseDown', requireSelection: false },
  { eventName: 'mouseup', guardKey: 'mouseUp', requireSelection: true },
  { eventName: 'pointerdown', guardKey: 'pointerDown', requireSelection: false },
  { eventName: 'pointerup', guardKey: 'pointerUp', requireSelection: true },
  { eventName: 'click', guardKey: 'click', requireSelection: true },
]

// 暴力模式额外阻断的事件：页面可能借此监测选区或触发防复制弹窗。
const BRUTE_EXTRA_EVENTS = [
  'auxclick', 'drag', 'dragend', 'drop',
  'mouseover', 'mouseenter', 'mousemove',
  'pointerover', 'pointerenter', 'pointermove', 'pointercancel',
]

const OVERRIDE_CSS = [
  '*, *::before, *::after {',
  '  -webkit-user-select: text !important;',
  '  -moz-user-select: text !important;',
  '  -ms-user-select: text !important;',
  '  user-select: text !important;',
  '  -webkit-touch-callout: default !important;',
  '  -webkit-user-drag: auto !important;',
  '}',
  '::selection {',
  '  background-color: #3297fd !important;',
  '  color: #fff !important;',
  '}',
  'input, textarea {',
  '  -webkit-user-select: text !important;',
  '  user-select: text !important;',
  '}',
].join('\n')

const clearInlineHandlers = (target: object): void => {
  const handlerTarget = target as Record<string, unknown>
  INLINE_HANDLERS.forEach(name => {
    try {
      if (handlerTarget[name]) {
        handlerTarget[name] = null
      }
    } catch {
      // 页面可能定义只读访问器，忽略单个无法清理的属性。
    }
  })
}

const cleanElement = (element: Element): void => {
  clearInlineHandlers(element)
  try {
    if (element.getAttribute('unselectable')) {
      element.removeAttribute('unselectable')
    }
  } catch {
    // 忽略页面自定义元素上的异常。
  }

  try {
    const attributes = element.attributes
    for (let attributeIndex = attributes.length - 1; attributeIndex >= 0; attributeIndex -= 1) {
      const attribute = attributes[attributeIndex]
      if (INLINE_HANDLERS.includes(attribute.name.toLowerCase())) {
        element.removeAttributeNode(attribute)
      }
    }
  } catch {
    // 属性集合可能在清理期间被页面脚本修改。
  }
}

const cleanAll = (): void => {
  try {
    clearInlineHandlers(document)
    if (document.body) {
      clearInlineHandlers(document.body)
      BODY_ATTRIBUTES.forEach(attributeName => {
        if (document.body.hasAttribute(attributeName)) {
          document.body.removeAttribute(attributeName)
        }
      })
    }
    if (document.documentElement) {
      clearInlineHandlers(document.documentElement)
    }
    document.querySelectorAll('*').forEach(element => {
      cleanElement(element)
    })
  } catch {
    // 页面仍在初始化时，后续生命周期与观察器会再次清理。
  }
}

const injectCSS = (): void => {
  if (document.getElementById('__unblock_copy_style__')) {
    return
  }
  const style = document.createElement('style')
  style.id = '__unblock_copy_style__'
  style.textContent = OVERRIDE_CSS
  ;(document.head || document.documentElement).appendChild(style)
}

let isActivated = false
let activeGuards = createDefaultGuards()

const blockPageEvent = (event: Event): void => {
  if (!isActivated) {
    return
  }
  // 只阻止页面监听器，不调用 preventDefault，保留浏览器默认的选中、复制与右键菜单。
  event.stopImmediatePropagation()
}

const blockPageShortcut = (event: KeyboardEvent): void => {
  if (!isActivated || !(event.ctrlKey || event.metaKey)) {
    return
  }
  const key = (event.key || '').toLowerCase()
  if (SHORTCUT_KEYS.includes(key)) {
    event.stopImmediatePropagation()
  }
}

const hasTextSelection = (): boolean => {
  const selection = window.getSelection()
  if (!selection) {
    return false
  }
  return selection.toString().trim().length > 0
}

const blockGuardEvent = (event: Event): void => {
  if (!isActivated) {
    return
  }
  // 暴力模式不再判断选区，鼠标与点击类事件一律阻断页面监听。
  if (activeGuards.bruteForce) {
    event.stopImmediatePropagation()
    return
  }
  const guardEvent = GUARD_EVENTS.find(item => {
    return item.eventName === event.type
  })
  if (!guardEvent || !activeGuards[guardEvent.guardKey]) {
    return
  }
  if (guardEvent.requireSelection && !hasTextSelection()) {
    return
  }
  // 只阻断页面监听，不阻止默认行为，页面选中与正常点击仍然可用。
  event.stopImmediatePropagation()
}

const blockBruteEvent = (event: Event): void => {
  if (!isActivated || !activeGuards.bruteForce) {
    return
  }
  // 只阻断页面监听，不阻止默认行为。
  event.stopImmediatePropagation()
}

// 必须在 document_start 阶段同步注册：配置读取是异步的，若等激活后再注册，
// 页面脚本会先占据 capture 阶段，页面监听会始终先于本脚本执行而无法被阻止。
BLOCK_EVENTS.forEach(eventName => {
  window.addEventListener(eventName, blockPageEvent, true)
  document.addEventListener(eventName, blockPageEvent, true)
})
window.addEventListener('keydown', blockPageShortcut, true)
window.addEventListener('keyup', blockPageShortcut, true)
window.addEventListener('keypress', blockPageShortcut, true)
GUARD_EVENTS.forEach(guardEvent => {
  window.addEventListener(guardEvent.eventName, blockGuardEvent, true)
  document.addEventListener(guardEvent.eventName, blockGuardEvent, true)
})
BRUTE_EXTRA_EVENTS.forEach(eventName => {
  window.addEventListener(eventName, blockBruteEvent, true)
  document.addEventListener(eventName, blockBruteEvent, true)
})

let pageHooksInstalled = false

const postGuards = (guards: DomainGuards): void => {
  // 主世界脚本无法读取 storage，这里把开关同步过去，用于屏蔽页面 setInterval 轮询。
  window.postMessage({
    source: 'unblock-copy',
    type: 'UNBLOCK_GUARDS',
    guards,
  }, '*')
}

const removeInjectedStyle = (): void => {
  const styleElement = document.getElementById('__unblock_copy_style__')
  if (styleElement) {
    styleElement.remove()
  }
}

const activate = (guards: DomainGuards): void => {
  isActivated = true
  activeGuards = guards
  postGuards(guards)
  injectCSS()
  cleanAll()

  if (pageHooksInstalled) {
    return
  }
  pageHooksInstalled = true

  const onDOMReady = (): void => {
    injectCSS()
    cleanAll()
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onDOMReady, true)
  } else {
    onDOMReady()
  }
  window.addEventListener('load', onDOMReady, true)

  const observer = new MutationObserver(mutations => {
    mutations.forEach(mutation => {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach(node => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            cleanElement(node as Element)
            if (node instanceof Element) {
              node.querySelectorAll('*').forEach(child => {
                cleanElement(child)
              })
            }
          }
        })
      }
      if (mutation.type === 'attributes' && mutation.target instanceof Element) {
        cleanElement(mutation.target)
      }
    })
  })

  observer.observe(document.documentElement || document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: INLINE_HANDLERS.concat(['unselectable', 'style']),
  })

  let cleanupCount = 0
  const cleanupTimer = window.setInterval(() => {
    injectCSS()
    clearInlineHandlers(document)
    if (document.body) {
      clearInlineHandlers(document.body)
    }
    if (document.documentElement) {
      clearInlineHandlers(document.documentElement)
    }
    cleanupCount += 1
    if (cleanupCount >= MAX_CLEANUPS) {
      window.clearInterval(cleanupTimer)
    }
  }, CLEANUP_INTERVAL)

  try {
    chrome.runtime.sendMessage({
      type: 'UNBLOCK_ACTIVATED',
      domain: window.location.hostname,
    }).catch(() => {
      // 扩展上下文失效或页面即将销毁时无需继续处理。
    })
  } catch {
    // 保留原脚本在扩展上下文失效时的静默退出行为。
  }
}

const deactivate = (): void => {
  if (!isActivated) {
    return
  }
  isActivated = false
  activeGuards = createDefaultGuards()
  postGuards(activeGuards)
  removeInjectedStyle()
}

const applyConfig = (data: { domains?: unknown; enabled?: unknown }): void => {
  const domainSettings = normalizeDomainList(data.domains)
  const enabled = data.enabled !== false
  const currentDomain = window.location.hostname
  if (!enabled || !currentDomain || !isDomainMatched(currentDomain, domainSettings)) {
    deactivate()
    return
  }
  activate(resolveDomainGuards(currentDomain, domainSettings))
}

const syncConfig = (): void => {
  try {
    chrome.storage.local.get(['domains', 'enabled']).then(data => {
      applyConfig(data)
    }).catch(() => {
      // storage 不可用时保持页面当前状态。
    })
  } catch {
    // 扩展上下文失效时保持页面当前状态。
  }
}

const init = (): void => {
  syncConfig()
  try {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') {
        return
      }
      if (!changes.domains && !changes.enabled) {
        return
      }
      // 配置变更后重新读取全量配置，实时应用域名与开关变化，无需刷新页面。
      syncConfig()
    })
  } catch {
    // 扩展上下文失效时不做实时同步。
  }
}

init()
