// A Search Bridge - Content script that listens for page messages and forwards to background

(function () {
  "use strict";

  const BRIDGE_VERSION = "1.0.0";

  // Listen for messages from the page and forward to background
  window.addEventListener("message", async (event) => {
    if (event.source !== window) return;

    const { type, source, requestId, data } = event.data || {};
    if (source !== "asearch") return;

    console.log("[A Search Bridge] Received from page:", type);

    // Handle PING
    if (type === "ASEARCH_PING") {
      window.postMessage(
        {
          type: "ASEARCH_PONG",
          source: "asearch-extension",
          requestId,
        },
        "*",
      );
      return;
    }

    // Map message types to background types
    const typeMap = {
      ASEARCH_SEARCH: "SEARCH",
      ASEARCH_SEARCH_ALL: "SEARCH_ALL",
      ASEARCH_FETCH: "FETCH",
    };

    const backgroundType = typeMap[type];
    if (!backgroundType) return;

    try {
      const result = await sendToBackground(backgroundType, data);

      window.postMessage(
        {
          type: `${type}_RESULT`,
          source: "asearch-extension",
          requestId,
          result,
        },
        "*",
      );
    } catch (error) {
      window.postMessage(
        {
          type: `${type}_RESULT`,
          source: "asearch-extension",
          requestId,
          error: error.message,
        },
        "*",
      );
    }
  });

  function sendToBackground(type, data) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage({ type, data }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(response);
          }
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  // Notify page that bridge is ready
  window.postMessage(
    {
      type: "ASEARCH_BRIDGE_READY",
      source: "asearch-extension",
      version: BRIDGE_VERSION,
    },
    "*",
  );

  console.log("[A Search Bridge] Loaded and ready");
})();
