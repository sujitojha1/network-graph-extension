// graph.js — force-directed network graph visualization

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const tooltip = document.getElementById('tooltip');
const nodeInfo = document.getElementById('node-info');

// ── Layout ──────────────────────────────────────────────────────────────────

const TOPBAR_H = 48;
const SIDEBAR_W = 240;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

resize();
window.addEventListener('resize', () => { resize(); resetView(); render(); });

// ── Node styling ──────────────────────────────────────────────────────────

const NODE_COLOR = {
  page:     '#ec4899',
  h1:       '#68d391', h2: '#68d391', h3: '#68d391',
  h4:       '#4fd1c5', h5: '#4fd1c5', h6: '#4fd1c5',
  link:     '#63b3ed',
  external: '#f6ad55',
  image:    '#b794f4',
};

const NODE_RADIUS = {
  page:     20,
  h1:       14, h2: 12, h3: 10,
  h4:       8,  h5: 7,  h6: 7,
  link:     7,
  external: 7,
  image:    7,
};

function nodeColor(type) { return NODE_COLOR[type] || '#718096'; }
function nodeRadius(type) { return NODE_RADIUS[type] || 7; }

// ── Force simulation ─────────────────────────────────────────────────────

class Simulation {
  constructor(nodes, edges) {
    this.nodes = nodes;
    this.edges = edges;
    this.alpha = 1.0;
    this.alphaDecay = 0.015;
    this.running = false;
    this._raf = null;
  }

  init(cx, cy) {
    this.nodes.forEach((n, i) => {
      const angle = (2 * Math.PI * i) / this.nodes.length;
      const r = Math.min(200, 40 * Math.sqrt(this.nodes.length));
      n.x = cx + r * Math.cos(angle) + (Math.random() - 0.5) * 20;
      n.y = cy + r * Math.sin(angle) + (Math.random() - 0.5) * 20;
      n.vx = 0;
      n.vy = 0;
    });
  }

  tick() {
    const { nodes, edges, alpha } = this;
    const cx = canvas.width / 2 - SIDEBAR_W / 2;
    const cy = (canvas.height + TOPBAR_H) / 2;

    // Repulsion (Barnes-Hut approximation via simple O(n²) for small graphs)
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        let dx = b.x - a.x || 0.01;
        let dy = b.y - a.y || 0.01;
        const dist2 = dx * dx + dy * dy;
        const dist = Math.sqrt(dist2) || 0.01;
        const k = -2800 / dist2;
        const fx = (dx / dist) * k * alpha;
        const fy = (dy / dist) * k * alpha;
        a.vx -= fx; a.vy -= fy;
        b.vx += fx; b.vy += fy;
      }
    }

    // Link spring attraction
    const linkDist = 100;
    edges.forEach(e => {
      const a = nodes[e.source];
      const b = nodes[e.target];
      if (!a || !b) return;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const strength = 0.12 * alpha;
      const force = (dist - linkDist) * strength;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      if (!a.fixed) { a.vx += fx; a.vy += fy; }
      if (!b.fixed) { b.vx -= fx; b.vy -= fy; }
    });

    // Weak centering gravity
    const grav = 0.012 * alpha;
    nodes.forEach(n => {
      if (!n.fixed) {
        n.vx += (cx - n.x) * grav;
        n.vy += (cy - n.y) * grav;
      }
    });

    // Integrate + dampen
    nodes.forEach(n => {
      if (n.fixed) return;
      n.vx *= 0.78;
      n.vy *= 0.78;
      n.x += n.vx;
      n.y += n.vy;
    });

    this.alpha = Math.max(0, this.alpha - this.alphaDecay);
  }

  start(onTick) {
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      if (this.alpha > 0) {
        this.tick();
        onTick();
        this._raf = requestAnimationFrame(loop);
      } else {
        onTick();
        this.running = false;
      }
    };
    this._raf = requestAnimationFrame(loop);
  }

  reheat() {
    this.alpha = 0.3;
    if (!this.running) this.start(render);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
  }
}

// ── State ─────────────────────────────────────────────────────────────────

let sim = null;
let graphData = null;
let transform = { x: 0, y: 0, scale: 1 };
let selectedNode = null;
let hoveredNode = null;

// ── Coordinate helpers ───────────────────────────────────────────────────

function toScreen(wx, wy) {
  return {
    x: wx * transform.scale + transform.x,
    y: wy * transform.scale + transform.y,
  };
}

function toWorld(sx, sy) {
  return {
    x: (sx - transform.x) / transform.scale,
    y: (sy - transform.y) / transform.scale,
  };
}

function resetView() {
  transform = { x: 0, y: 0, scale: 1 };
}

// ── Rendering ────────────────────────────────────────────────────────────

function render() {
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  // Background gradient
  const bg = ctx.createRadialGradient(W/2, H/2, 0, W/2, H/2, Math.max(W, H)/1.5);
  bg.addColorStop(0, '#0f0f1e');
  bg.addColorStop(1, '#080810');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (!graphData) return;

  const { nodes, edges } = graphData;

  ctx.save();
  ctx.translate(transform.x, transform.y);
  ctx.scale(transform.scale, transform.scale);

  // Draw edges
  edges.forEach(e => {
    const a = nodes[e.source], b = nodes[e.target];
    if (!a || !b) return;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    const isHighlighted = selectedNode && (e.source === selectedNode.id || e.target === selectedNode.id);
    ctx.strokeStyle = isHighlighted ? 'rgba(144,205,244,0.5)' : 'rgba(74,85,104,0.35)';
    ctx.lineWidth = isHighlighted ? 1.5 / transform.scale : 0.8 / transform.scale;
    ctx.stroke();
  });

  // Draw nodes
  nodes.forEach(n => {
    const r = nodeRadius(n.type);
    const color = nodeColor(n.type);
    const isSelected = selectedNode && selectedNode.id === n.id;
    const isHovered = hoveredNode && hoveredNode.id === n.id;

    // Glow for selected/hovered
    if (isSelected || isHovered) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, r + 6 / transform.scale, 0, Math.PI * 2);
      const glow = ctx.createRadialGradient(n.x, n.y, r, n.x, n.y, r + 10 / transform.scale);
      glow.addColorStop(0, color + '55');
      glow.addColorStop(1, color + '00');
      ctx.fillStyle = glow;
      ctx.fill();
    }

    // Node circle
    ctx.beginPath();
    ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? '#fff' : color;
    ctx.fill();

    if (isSelected || isHovered) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5 / transform.scale;
      ctx.stroke();
    }

    // Label (only at reasonable zoom or for prominent nodes)
    const labelMinScale = n.type === 'page' ? 0.3 : n.type.startsWith('h') ? 0.5 : 0.75;
    if (transform.scale >= labelMinScale) {
      const fontSize = Math.max(9, 11 / transform.scale);
      ctx.font = `${n.type === 'page' ? 600 : 400} ${fontSize}px -apple-system,sans-serif`;
      ctx.fillStyle = isSelected ? '#fff' : 'rgba(226,232,240,0.85)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(n.label.slice(0, 28), n.x, n.y + r + 3 / transform.scale);
    }
  });

  ctx.restore();
}

// ── Interaction ──────────────────────────────────────────────────────────

function nodeAt(sx, sy) {
  if (!graphData) return null;
  const w = toWorld(sx, sy);
  for (const n of graphData.nodes) {
    const r = nodeRadius(n.type) + 4;
    const dx = n.x - w.x, dy = n.y - w.y;
    if (dx * dx + dy * dy <= r * r) return n;
  }
  return null;
}

// Pan
let panning = false;
let panStart = { x: 0, y: 0 };

canvas.addEventListener('mousedown', e => {
  const n = nodeAt(e.clientX, e.clientY);
  if (n) {
    // Start dragging node
    n.fixed = true;
    dragNode = n;
    sim?.reheat();
  } else {
    panning = true;
    panStart = { x: e.clientX - transform.x, y: e.clientY - transform.y };
  }
});

let dragNode = null;

canvas.addEventListener('mousemove', e => {
  if (dragNode) {
    const w = toWorld(e.clientX, e.clientY);
    dragNode.x = w.x;
    dragNode.y = w.y;
    sim?.reheat();
    render();
    return;
  }

  if (panning) {
    transform.x = e.clientX - panStart.x;
    transform.y = e.clientY - panStart.y;
    render();
    return;
  }

  const n = nodeAt(e.clientX, e.clientY);
  if (n !== hoveredNode) {
    hoveredNode = n;
    render();
  }

  if (n) {
    canvas.style.cursor = 'pointer';
    showTooltip(e.clientX, e.clientY, n);
  } else {
    canvas.style.cursor = panning ? 'grabbing' : 'grab';
    hideTooltip();
  }
});

canvas.addEventListener('mouseup', e => {
  if (dragNode) {
    dragNode.fixed = false;
    dragNode = null;
  }
  panning = false;
  canvas.style.cursor = 'grab';
});

canvas.addEventListener('click', e => {
  const n = nodeAt(e.clientX, e.clientY);
  if (n) {
    selectedNode = selectedNode?.id === n.id ? null : n;
    updateSidebarNode(selectedNode);
    render();
  }
});

canvas.addEventListener('dblclick', e => {
  const n = nodeAt(e.clientX, e.clientY);
  if (n?.url) window.open(n.url, '_blank');
});

// Scroll to zoom
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.1 : 0.9;
  const cx = e.clientX, cy = e.clientY;
  transform.x = cx - (cx - transform.x) * factor;
  transform.y = cy - (cy - transform.y) * factor;
  transform.scale *= factor;
  transform.scale = Math.max(0.1, Math.min(transform.scale, 8));
  render();
}, { passive: false });

// Keyboard
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') { selectedNode = null; updateSidebarNode(null); render(); }
  if (e.key === 'r' || e.key === 'R') { resetView(); render(); }
});

// ── Tooltip ───────────────────────────────────────────────────────────────

function showTooltip(sx, sy, n) {
  tooltip.style.display = 'block';
  tooltip.innerHTML = `<strong>${escHtml(n.label)}</strong><div class="tt-type">${n.type}${n.url ? ' · ' + escHtml(truncate(n.url, 50)) : ''}</div>`;
  const x = sx + 14, y = sy - 10;
  tooltip.style.left = Math.min(x, window.innerWidth - 240) + 'px';
  tooltip.style.top = y + 'px';
}

function hideTooltip() {
  tooltip.style.display = 'none';
}

// ── Sidebar node info ─────────────────────────────────────────────────────

function updateSidebarNode(n) {
  if (!n) {
    nodeInfo.innerHTML = '<h2>Selected Node</h2><p style="font-size:11px;color:#4a5568">Click a node to see details</p>';
    return;
  }
  const connectedEdges = graphData.edges.filter(e => e.source === n.id || e.target === n.id);
  nodeInfo.innerHTML = `
    <h2>Selected Node</h2>
    <div class="info-row">
      <span class="info-label">Label</span>
      <span class="info-value">${escHtml(n.label)}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Type</span>
      <span class="info-value">${escHtml(n.type)}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Connections</span>
      <span class="info-value">${connectedEdges.length}</span>
    </div>
    ${n.url ? `
    <div class="info-row">
      <span class="info-label">URL</span>
      <span class="info-value">${escHtml(truncate(n.url, 60))}</span>
    </div>
    <a class="open-link" href="${escHtml(n.url)}" target="_blank" rel="noopener">Open URL ↗</a>
    ` : ''}
  `;
}

// ── Controls ──────────────────────────────────────────────────────────────

document.getElementById('btn-reset').addEventListener('click', () => {
  transform = { x: 0, y: 0, scale: 1 };
  render();
});

document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('hidden');
});

// ── Load data ─────────────────────────────────────────────────────────────

function loadGraph(data) {
  if (!data || !data.nodes || data.nodes.length === 0) {
    document.getElementById('empty-state').style.display = 'flex';
    return;
  }
  document.getElementById('empty-state').style.display = 'none';
  graphData = data;

  // Update topbar
  document.getElementById('page-title').textContent = data.meta?.title || data.meta?.url || '';
  document.getElementById('badge-nodes').textContent = `${data.nodes.length} nodes`;
  document.getElementById('badge-edges').textContent = `${data.edges.length} edges`;

  // Update legend counts
  const count = type => data.nodes.filter(n => n.type === type || (type === 'heading' && /^h[1-6]$/.test(n.type))).length;
  document.getElementById('cnt-page').textContent    = count('page');
  document.getElementById('cnt-heading').textContent = count('heading');
  document.getElementById('cnt-link').textContent    = count('link');
  document.getElementById('cnt-external').textContent = count('external');
  document.getElementById('cnt-image').textContent   = count('image');

  // Initialize simulation
  const cx = (canvas.width - SIDEBAR_W) / 2;
  const cy = (canvas.height + TOPBAR_H) / 2;

  sim = new Simulation(data.nodes, data.edges);
  sim.init(cx, cy);
  sim.start(render);
}

// Fetch data from background service worker
chrome.runtime.sendMessage({ type: 'GET_GRAPH_DATA' }, (data) => {
  if (chrome.runtime.lastError || !data) {
    document.getElementById('empty-state').style.display = 'flex';
    return;
  }
  loadGraph(data);
});

// ── Utilities ─────────────────────────────────────────────────────────────

function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function truncate(s, n) {
  return s.length <= n ? s : s.slice(0, n - 1) + '…';
}
