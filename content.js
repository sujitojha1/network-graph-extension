// Content script: extracts page structure as a graph

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'EXTRACT_GRAPH') {
    sendResponse(extractGraph());
    return true;
  }
});

function extractGraph() {
  const nodes = [];
  const edges = [];
  const seen = new Set();

  // Root node = current page
  const rootId = 0;
  nodes.push({
    id: rootId,
    label: (document.title || window.location.hostname).slice(0, 50),
    type: 'page',
    url: window.location.href,
    group: 0,
  });
  seen.add('root');

  // Heading nodes — preserve hierarchy
  const headingEls = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6'));
  const headingStack = [{ id: rootId, level: 0 }];

  headingEls.slice(0, 30).forEach(el => {
    const text = el.textContent.trim().slice(0, 50);
    if (!text) return;
    const key = `h-${text}-${el.tagName}`;
    if (seen.has(key)) return;
    seen.add(key);

    const level = parseInt(el.tagName[1], 10);
    const id = nodes.length;
    nodes.push({ id, label: text, type: el.tagName.toLowerCase(), url: null, group: 1 });

    // Connect to nearest ancestor heading of lower level
    while (headingStack.length > 1 && headingStack[headingStack.length - 1].level >= level) {
      headingStack.pop();
    }
    edges.push({ source: headingStack[headingStack.length - 1].id, target: id });
    headingStack.push({ id, level });
  });

  // Link nodes
  const linkEls = Array.from(document.querySelectorAll('a[href]'));
  let linkCount = 0;
  linkEls.forEach(link => {
    if (linkCount >= 60) return;
    const href = link.href;
    if (!href || href.startsWith('javascript:') || href.startsWith('mailto:') || href === window.location.href) return;
    if (seen.has(href)) return;
    seen.add(href);

    const id = nodes.length;
    const label = (link.textContent.trim() || new URL(href).hostname).slice(0, 50);
    const isExternal = new URL(href).hostname !== window.location.hostname;
    nodes.push({ id, label, type: isExternal ? 'external' : 'link', url: href, group: isExternal ? 3 : 2 });
    edges.push({ source: rootId, target: id });
    linkCount++;
  });

  // Image nodes (up to 15)
  Array.from(document.querySelectorAll('img[src]')).slice(0, 15).forEach(img => {
    const src = img.src;
    if (!src || seen.has(src)) return;
    seen.add(src);
    const id = nodes.length;
    const label = (img.alt || img.src.split('/').pop() || 'image').slice(0, 40);
    nodes.push({ id, label, type: 'image', url: src, group: 4 });
    edges.push({ source: rootId, target: id });
  });

  return {
    nodes,
    edges,
    meta: {
      title: document.title,
      url: window.location.href,
      nodeCount: nodes.length,
      edgeCount: edges.length,
    },
  };
}
