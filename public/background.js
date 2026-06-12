// MV3 service worker: open the editor in a full browser tab when the
// toolbar icon is clicked. No default_popup is set, so onClicked fires.
chrome.action.onClicked.addListener(() => {
  const url = chrome.runtime.getURL('index.html')
  // Reuse an already-open editor tab if there is one, otherwise open a new tab.
  chrome.tabs.query({ url }, (tabs) => {
    if (tabs && tabs.length > 0) {
      chrome.tabs.update(tabs[0].id, { active: true })
      if (tabs[0].windowId != null) chrome.windows.update(tabs[0].windowId, { focused: true })
    } else {
      chrome.tabs.create({ url })
    }
  })
})
