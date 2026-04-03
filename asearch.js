// A Search
// Usage: <script src="asearch.js"></script>
// Then: await asearch.search('google', 'query', 10)

(function () {
  "use strict";

  const VERSION = "1.0.0";

  // Check if extension is loaded
  async function waitForBridge(maxRetries = 3) {
    return new Promise((resolve) => {
      let resolved = false;
      let attempts = 0;
      let timeoutId = null;

      const handler = (e) => {
        if (
          e.data?.type === "ASEARCH_PONG" &&
          e.data?.source === "asearch-extension"
        ) {
          if (!resolved) {
            resolved = true;
            window.removeEventListener("message", handler);
            clearTimeout(timeoutId);
            console.log(
              "[A Search] Received PONG after",
              attempts,
              "attempt(s)",
            );
            resolve(true);
          }
        }
      };

      window.addEventListener("message", handler);

      const tryPing = () => {
        attempts++;
        window.postMessage(
          {
            type: "ASEARCH_PING",
            source: "asearch",
            requestId: Date.now().toString(),
          },
          "*",
        );
        console.log("[A Search] Sent PING attempt", attempts);

        timeoutId = setTimeout(() => {
          if (!resolved && attempts < maxRetries) {
            tryPing();
          } else if (!resolved) {
            resolved = true;
            window.removeEventListener("message", handler);
            console.log("[A Search] No response after", maxRetries, "attempts");
            resolve(false);
          }
        }, 1000);
      };

      tryPing();
    });
  }

  // Main object
  window.asearch = {
    version: VERSION,
    _ready: false,

    // Check if extension is ready
    isReady: function () {
      return this._ready;
    },

    // Initialize and check extension
    init: async function () {
      this._ready = await waitForBridge();
      return this._ready;
    },

    // Search a single engine
    search: function (engine, query, limit = 10) {
      if (!this._ready) {
        return Promise.reject(
          new Error("A Search not initialized. Call init() first."),
        );
      }

      return new Promise((resolve, reject) => {
        const requestId = Date.now().toString();

        const handler = (e) => {
          if (
            e.data?.type === "ASEARCH_SEARCH_RESULT" &&
            e.data?.requestId === requestId
          ) {
            window.removeEventListener("message", handler);
            if (e.data.error) {
              reject(new Error(e.data.error));
            } else {
              resolve(e.data.result);
            }
          }
        };

        window.addEventListener("message", handler);
        window.postMessage(
          {
            type: "ASEARCH_SEARCH",
            source: "asearch",
            requestId,
            data: { engine, query, limit },
          },
          "*",
        );

        setTimeout(() => {
          window.removeEventListener("message", handler);
          reject(new Error("Search timeout (60s)"));
        }, 60000);
      });
    },

    // Search all engines
    searchAll: function (query, limit = 10) {
      if (!this._ready) {
        return Promise.reject(
          new Error("A Search not initialized. Call init() first."),
        );
      }

      return new Promise((resolve, reject) => {
        const requestId = Date.now().toString();

        const handler = (e) => {
          if (
            e.data?.type === "ASEARCH_SEARCH_ALL_RESULT" &&
            e.data?.requestId === requestId
          ) {
            window.removeEventListener("message", handler);
            if (e.data.error) {
              reject(new Error(e.data.error));
            } else {
              resolve(e.data.result);
            }
          }
        };

        window.addEventListener("message", handler);
        window.postMessage(
          {
            type: "ASEARCH_SEARCH_ALL",
            source: "asearch",
            requestId,
            data: { query, limit },
          },
          "*",
        );

        setTimeout(() => {
          window.removeEventListener("message", handler);
          reject(new Error("Search timeout (120s)"));
        }, 120000);
      });
    },

    // Fetch page content
    fetch: function (url) {
      if (!this._ready) {
        return Promise.reject(
          new Error("A Search not initialized. Call init() first."),
        );
      }

      return new Promise((resolve, reject) => {
        const requestId = Date.now().toString();

        const handler = (e) => {
          if (
            e.data?.type === "ASEARCH_FETCH_RESULT" &&
            e.data?.requestId === requestId
          ) {
            window.removeEventListener("message", handler);
            if (e.data.error) {
              reject(new Error(e.data.error));
            } else {
              const result = e.data.result;
              if (result.success && result.data) {
                console.log(result.data);
              }
              resolve(result);
            }
          }
        };

        window.addEventListener("message", handler);
        window.postMessage(
          {
            type: "ASEARCH_FETCH",
            source: "asearch",
            requestId,
            data: { url },
          },
          "*",
        );

        setTimeout(() => {
          window.removeEventListener("message", handler);
          reject(new Error("Fetch timeout (30s)"));
        }, 30000);
      });
    },
  };

  // Auto-initialize
  window.asearch.init().then((ready) => {
    if (ready) {
      console.log("[A Search] Initialized and ready");
    } else {
      console.warn(
        "[A Search] Extension not detected. Please install A Search extension.",
      );
    }
  });

  // Dispatch a global event
  window.dispatchEvent(
    new CustomEvent("asearch:loaded", {
      detail: { version: VERSION },
    }),
  );
})();
