const btn = document.getElementById('analyzeBtn');
const status = document.getElementById('status');
const statsEl = document.getElementById('stats');
const urlDisplay = document.getElementById('urlDisplay');

// Show current tab URL
chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  if (tab?.url) {
    urlDisplay.textContent = tab.url;
  }
});

btn.addEventListener('click', async () => {
  btn.disabled = true;
  setStatus('Analyzing page...', 'loading');
  statsEl.classList.remove('visible');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab found');

    // Inject content script if not already injected
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    }).catch(() => {}); // ignore if already injected

    const data = await new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_GRAPH' }, (response) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve(response);
      });
    });

    if (!data) throw new Error('No data returned from page');

    // Show stats
    const { nodes, edges, meta } = data;
    document.getElementById('nodeCount').textContent = nodes.length;
    document.getElementById('edgeCount').textContent = edges.length;
    document.getElementById('headingCount').textContent = nodes.filter(n => /^h[1-6]$/.test(n.type)).length;
    document.getElementById('linkCount').textContent = nodes.filter(n => n.type === 'link' || n.type === 'external').length;
    document.getElementById('imageCount').textContent = nodes.filter(n => n.type === 'image').length;
    statsEl.classList.add('visible');

    // Send to background and open graph page
    chrome.runtime.sendMessage({ type: 'OPEN_GRAPH', data }, () => {
      setStatus('Graph opened in new tab', 'success');
      btn.disabled = false;
    });
  } catch (err) {
    setStatus(`Error: ${err.message}`, 'error');
    btn.disabled = false;
  }
});

function setStatus(msg, type) {
  status.textContent = msg;
  status.className = `status ${type}`;
}
