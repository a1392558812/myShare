chrome.runtime.onInstalled.addListener(details => {
  if (details.reason === 'install') {
    chrome.storage.local.set({ domains: [], enabled: true }).catch(error => {
      console.error('初始化解除复制配置失败', error)
    })
  }
})

chrome.runtime.onMessage.addListener((message: { type?: string }, sender, sendResponse) => {
  if (message.type === 'UNBLOCK_ACTIVATED') {
    if (sender.tab && sender.tab.id) {
      const tabId = sender.tab.id
      chrome.action.setBadgeText({ tabId, text: 'ON' }).catch(() => {
        // 标签页可能在消息到达前已经关闭。
      })
      chrome.action.setBadgeBackgroundColor({ tabId, color: '#52c41a' }).catch(() => {
        // 标签页可能在消息到达前已经关闭。
      })
    }
    sendResponse({ ok: true })
  }
  return true
})

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {
      // 标签页关闭或导航结束时无需继续清理角标。
    })
  }
})
