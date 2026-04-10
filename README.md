# Network Graph Visualizer

A Chrome extension that builds and visualizes a NetworkX-style graph of any web page — nodes represent elements and links, edges represent relationships between them.

## Features

- Analyzes any web page and extracts its structure as a graph
- Nodes represent page elements (links, headings, sections, etc.)
- Edges represent relationships between elements
- Interactive graph visualization via a dedicated graph view

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer mode** (toggle in the top-right corner)
4. Click **Load unpacked** and select this project's directory
5. The extension icon will appear in your Chrome toolbar

## Usage

1. Navigate to any web page
2. Click the **Network Graph Visualizer** icon in the toolbar
3. The popup will open — use it to trigger graph generation
4. A graph view will open showing the page's network structure

## Project Structure

```
network-graph-extension/
├── manifest.json          # Extension manifest (Manifest V3)
├── popup.html             # Toolbar popup UI
├── graph.html             # Graph visualization page
├── content.js             # Content script — runs on every page
├── background.js          # Service worker — handles background logic
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## Permissions

| Permission | Reason |
|---|---|
| `activeTab` | Access the currently active tab to analyze its content |
| `scripting` | Inject the content script to extract page structure |
| `host_permissions: <all_urls>` | Allow analysis on any website |

## Tech Stack

- **Manifest V3** Chrome Extensions API
- Content scripts for DOM traversal and graph data extraction
- Service worker for background message handling
- Graph visualization rendered in `graph.html`
