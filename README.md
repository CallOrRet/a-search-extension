# A Search Extension

Chrome extension for multi-engine search (Google, Bing, Baidu, DuckDuckGo) that provides a JavaScript API for any web page.

## Features

- Search multiple engines simultaneously
- Extract and format search results
- Fetch webpage content as markdown
- Modern, dark-themed UI
- No external dependencies (uses user's existing Chrome browser)

## Installation

1. Open Chrome and go to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `a-search-extension` folder
5. Extension icon will appear in toolbar

## Usage

### Via Popup UI

1. Click the extension icon in Chrome toolbar
2. Enter search query
3. Select search engines
4. Click "Search All Selected"
5. Results will display in popup

### Via JavaScript API (`asearch.js`)

Include the client library on any web page:

```html
<script src="asearch.js"></script>
```

This exposes a `window.asearch` object that communicates with the extension through `postMessage`:

**Web page → `asearch.js` → `postMessage` → `bridge.js` (content script) → `chrome.runtime` → `background.js`**

On load, the library auto-initializes by sending a PING/PONG handshake to the bridge (up to 3 retries) and dispatches an `asearch:loaded` custom event when ready.

```javascript
// Check if extension is ready
asearch.isReady();

// Manually initialize (auto-called on load)
await asearch.init();

// Search a single engine (google, bing, baidu, duckduckgo)
const results = await asearch.search("google", "your query", 10);

// Search all engines in parallel
const allResults = await asearch.searchAll("your query", 10);

// Fetch webpage content as markdown
const page = await asearch.fetch("https://example.com");
```

Each method posts a message with a unique `requestId` and listens for the corresponding result. Timeouts: search 60s, searchAll 120s, fetch 30s.

## File Structure

```
a-search-extension/
├── manifest.json    # Extension configuration
├── background.js    # Service worker - handles search and fetch orchestration
├── bridge.js        # Content script - forwards messages between page and background
├── asearch.js       # Client library - exposes window.asearch API for web pages
├── turndown.js      # Turndown library - converts HTML to Markdown
├── popup.html       # Popup UI
├── popup.js         # Popup logic
├── icon.svg         # Source icon
└── README.md        # This file
```

## Advantages

1. **No Chromium download** - Uses user's existing Chrome
2. **No system dependencies** - Chrome handles all rendering
3. **Cross-platform** - Works wherever Chrome works
4. **Always up-to-date** - Chrome auto-updates
5. **Universal API** - Works with any web page or web app
