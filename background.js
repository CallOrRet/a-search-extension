// A Search - Background Service Worker

const SEARCH_ENGINES = {
  google: {
    url: "https://www.google.com/search?q=",
    name: "Google",
  },
  bing: {
    url: "https://www.bing.com/search?q=",
    name: "Bing",
  },
  baidu: {
    url: "https://www.baidu.com/s?wd=",
    name: "Baidu",
  },
  duckduckgo: {
    url: "https://html.duckduckgo.com/html/?q=",
    name: "DuckDuckGo",
  },
};

// Listen for messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("Background received message:", request);

  if (request.type === "SEARCH") {
    handleSearch(request.data).then(sendResponse);
    return true; // Keep channel open for async
  }

  if (request.type === "SEARCH_ALL") {
    handleSearchAll(request.data).then(sendResponse);
    return true;
  }

  if (request.type === "FETCH") {
    handleFetch(request.data).then(sendResponse);
    return true;
  }
});

// Handle single search
async function handleSearch({ engine, query, limit = 10 }) {
  const config = SEARCH_ENGINES[engine];
  if (!config) {
    return { error: `Unknown engine: ${engine}` };
  }

  try {
    const searchUrl = config.url + encodeURIComponent(query);

    // Create a new tab for search
    const tab = await chrome.tabs.create({
      url: searchUrl,
      active: false,
    });

    // Wait for tab to fully load
    await waitForTabLoad(tab.id);

    // Wait a bit for dynamic content
    // await new Promise((resolve) => setTimeout(resolve, 2000));

    // Execute script to extract search results
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractSearchResults,
      args: [engine, limit],
    });

    // Close the tab after getting results
    await chrome.tabs.remove(tab.id);

    if (results && results[0]) {
      return { success: true, engine, results: results[0].result };
    }

    return { error: "Failed to extract results", engine };
  } catch (error) {
    console.error("Search error:", error);
    return { error: error.message, engine };
  }
}

// Extract search results function to run in page context
function extractSearchResults(engine, limit) {
  const results = [];
  const seen = new Set();

  if (engine === "google") {
    const containers = document.querySelectorAll("#rso [data-snc]");
    for (const container of containers) {
      if (results.length >= limit) break;
      const h3 = container.querySelector("h3");
      if (!h3) continue;
      const linkEl = h3.closest("a");
      if (!linkEl) continue;

      const title = h3.textContent?.trim() || "No title";
      const url = linkEl.getAttribute("href");
      if (!url || url.includes("google.") || seen.has(url)) continue;

      // Snippet is in a separate [data-snf] block that doesn't contain the h3
      let snippet = "";
      const blocks = container.querySelectorAll("[data-snf]");
      for (const block of blocks) {
        if (!block.querySelector("h3")) {
          snippet = block.textContent?.trim() || "";
          break;
        }
      }
      if (!snippet) continue;

      seen.add(url);
      results.push({ title, url, snippet: snippet.substring(0, 300), engine });
    }
  } else if (engine === "bing") {
    const containers = document.querySelectorAll("li.b_algo");
    for (const container of containers) {
      if (results.length >= limit) break;
      const linkEl = container.querySelector("h2 a");
      if (!linkEl) continue;

      const title = linkEl.textContent?.trim() || "No title";

      // Decode real URL from Bing redirect (u param = "a1" + base64)
      let url = linkEl.getAttribute("href") || "";
      try {
        const parsed = new URL(url);
        const uParam = parsed.searchParams.get("u");
        if (uParam && uParam.startsWith("a1")) {
          url = atob(uParam.slice(2));
        }
      } catch (e) {}

      if (!url || seen.has(url)) continue;

      const snippetEl = container.querySelector("p.b_lineclamp2, .b_caption p");
      const snippet = snippetEl?.textContent?.trim() || "";
      if (!snippet) continue;

      seen.add(url);
      results.push({ title, url, snippet, engine });
    }
  } else if (engine === "baidu") {
    const containers = document.querySelectorAll(".result.c-container");
    for (const container of containers) {
      if (results.length >= limit) break;
      const linkEl = container.querySelector("h3.t a");
      if (!linkEl) continue;

      const title = linkEl.textContent?.trim() || "No title";
      const url = container.getAttribute("mu") || linkEl.getAttribute("href");
      if (!url || seen.has(url)) continue;

      const snippetEl = container.querySelector('div[data-module="abstract"]');
      const snippet = snippetEl?.textContent?.trim() || "";
      if (!snippet) continue;

      seen.add(url);
      results.push({ title, url, snippet, engine });
    }
  } else if (engine === "duckduckgo") {
    const containers = document.querySelectorAll(
      ".result.results_links.web-result",
    );
    for (const container of containers) {
      if (results.length >= limit) break;
      const linkEl = container.querySelector("h2.result__title a.result__a");
      if (!linkEl) continue;

      const title = linkEl.textContent?.trim() || "No title";
      const urlEl = container.querySelector("a.result__url");
      const rawUrl = urlEl?.getAttribute("href") || "";
      let url = rawUrl;
      try {
        const parsed = new URL(rawUrl, location.origin);
        if (parsed.searchParams.has("uddg")) {
          url = decodeURIComponent(parsed.searchParams.get("uddg"));
        }
      } catch (e) {}
      const snippetEl = container.querySelector("a.result__snippet");
      const snippet = snippetEl?.textContent?.trim() || "";
      if (!snippet) continue;

      if (url && !seen.has(url)) {
        seen.add(url);
        results.push({ title, url, snippet, engine });
      }
    }
  }

  return results;
}

// Wait for tab to complete loading
function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    const listener = (updatedTabId, changeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

// Handle search on all engines
async function handleSearchAll({ query, limit = 10 }) {
  const engines = Object.keys(SEARCH_ENGINES);
  const results = {};

  // Search all engines in parallel
  const promises = engines.map(async (engine) => {
    const result = await handleSearch({ engine, query, limit });
    results[engine] = result;
  });

  await Promise.all(promises);

  return { success: true, query, results };
}

// Fetch page content - HTML only
async function handleFetch({ url }) {
  try {
    let contentType = "";
    const head = await fetch(url, { method: "HEAD" }).catch(() => null);
    if (head && head.ok) {
      contentType = head.headers.get("content-type") || "";
    } else {
      const controller = new AbortController();
      const res = await fetch(url, { signal: controller.signal });
      contentType = res.headers.get("content-type") || "";
      controller.abort();
    }
    const isHtml =
      contentType.includes("text/html") || contentType.includes("application/xhtml");

    if (!isHtml) {
      return { error: `Unsupported content type: ${contentType}` };
    }

    const tab = await chrome.tabs.create({ url, active: false });
    try {
      await waitForTabLoad(tab.id);

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["turndown.js"],
      });

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractContentWithTurndown,
      });

      if (results && results[0]) {
        return { success: true, data: results[0].result };
      }
      return { error: "Failed to fetch HTML content" };
    } finally {
      await chrome.tabs.remove(tab.id);
    }
  } catch (error) {
    console.error("Fetch error:", error);
    return { error: error.message };
  }
}

// Convert page content to Markdown using Turndown (runs in page context)
function extractContentWithTurndown() {
  const turndownService = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
  });

  const markdown = turndownService.turndown(document.body);

  return {
    title: document.title,
    url: window.location.href,
    content: markdown,
  };
}

console.log("A Search extension loaded");
