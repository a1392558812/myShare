/**
 * 主世界定时器守卫。
 * 页面 setInterval 只能在主世界拦截，开关由隔离世界脚本通过 postMessage 同步。
 */

interface GuardBridgeMessage {
  source?: string
  type?: string
  guards?: { timer?: unknown }
}

const guardState = {
  blockIntervals: false,
}

const nativeSetInterval = window.setInterval.bind(window)

const guardSetInterval = (handler: TimerHandler, timeout?: number, ...args: any[]): number => {
  if (typeof handler !== 'function') {
    return nativeSetInterval(handler, timeout, ...args)
  }

  const guardedHandler = function (this: unknown, ...callbackArgs: unknown[]): void {
    if (guardState.blockIntervals) {
      return
    }
    handler.apply(this, callbackArgs)
  }
  return nativeSetInterval(guardedHandler, timeout, ...args)
}

// Node 类型声明给 setInterval 附加了返回 Timeout 的重载，这里按浏览器签名安装。
window.setInterval = guardSetInterval as unknown as typeof window.setInterval

window.addEventListener('message', event => {
  if (event.source !== window) {
    return
  }
  const message = event.data as GuardBridgeMessage | null
  if (!message || message.source !== 'unblock-copy' || message.type !== 'UNBLOCK_GUARDS') {
    return
  }
  guardState.blockIntervals = message.guards?.timer === true
})
