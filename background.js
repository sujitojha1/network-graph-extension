// Service worker: stores graph data and opens graph view

let pendingGraphData = null;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'OPEN_GRAPH') {
    pendingGraphData = message.data;
    chrome.tabs.create({ url: chrome.runtime.getURL('graph.html') });
    sendResponse({ ok: true });
    return true;
  }

  if (message.type === 'GET_GRAPH_DATA') {
    sendResponse(pendingGraphData);
    return true;
  }
});
