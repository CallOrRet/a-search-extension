# A Search 扩展

Chrome 多引擎搜索扩展（Google、Bing、Baidu、DuckDuckGo），为任意网页提供 JavaScript API。

## 功能

- 同时搜索多个搜索引擎
- 提取并格式化搜索结果
- 抓取网页内容并转换为 Markdown
- 现代深色主题 UI
- 无外部依赖（使用用户已安装的 Chrome 浏览器）

## 安装

1. 打开 Chrome，访问 `chrome://extensions/`
2. 开启右上角的「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择 `a-search-extension` 文件夹
5. 扩展图标将出现在工具栏中

## 使用方法

### 通过弹出窗口 UI

1. 点击 Chrome 工具栏中的扩展图标
2. 输入搜索关键词
3. 选择搜索引擎
4. 点击「Search All Selected」
5. 结果将显示在弹出窗口中

### 通过 JavaScript API (`asearch.js`)

在任意网页中引入客户端库：

```html
<script src="asearch.js"></script>
```

这会暴露一个 `window.asearch` 对象，通过 `postMessage` 与扩展通信：

**网页 → `asearch.js` → `postMessage` → `bridge.js`（内容脚本）→ `chrome.runtime` → `background.js`**

页面加载时，库会自动初始化，通过 PING/PONG 握手检测扩展是否已安装（最多重试 3 次），并在就绪后派发 `asearch:loaded` 自定义事件。

```javascript
// 检查扩展是否就绪
asearch.isReady();

// 手动初始化（加载时自动调用）
await asearch.init();

// 搜索单个引擎（google、bing、baidu、duckduckgo）
const results = await asearch.search("google", "搜索关键词", 10);

// 并行搜索所有引擎
const allResults = await asearch.searchAll("搜索关键词", 10);

// 抓取网页内容并转为 Markdown
const page = await asearch.fetch("https://example.com");
```

每个方法会发送带有唯一 `requestId` 的消息，并监听对应的返回结果。超时时间：search 60秒，searchAll 120秒，fetch 30秒。

## 文件结构

```
a-search-extension/
├── manifest.json    # 扩展配置
├── background.js    # Service Worker - 处理搜索和抓取逻辑
├── bridge.js        # 内容脚本 - 在网页和后台之间转发消息
├── asearch.js       # 客户端库 - 为网页暴露 window.asearch API
├── turndown.js      # Turndown 库 - 将 HTML 转换为 Markdown
├── popup.html       # 弹出窗口 UI
├── popup.js         # 弹出窗口逻辑
├── icon.svg         # 源图标
└── README.md        # 英文说明文档
```

## 优势

1. **无需下载 Chromium** - 使用用户已有的 Chrome 浏览器
2. **无系统依赖** - Chrome 处理所有页面渲染
3. **跨平台** - Chrome 可用的地方即可使用
4. **始终最新** - Chrome 自动更新
5. **通用 API** - 适用于任何网页或 Web 应用
