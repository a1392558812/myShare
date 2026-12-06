chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action !== 'captureVisibleTab') {
    return false
  }
  chrome.tabs
    .captureVisibleTab({ format: 'png' })
    .then((dataUrl) => {
      sendResponse({ dataUrl })
    })
    .catch((error: Error) => {
      console.error('截图失败:', error)
      sendResponse({ error: error.message })
    })
  return true
})
