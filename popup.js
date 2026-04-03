// A Search - Popup Script

let selectedEngines = new Set(["google", "bing"]);
let currentResults = [];

document.addEventListener("DOMContentLoaded", () => {
  const queryInput = document.getElementById("query");
  const searchBtn = document.getElementById("searchBtn");
  const engineBtns = document.querySelectorAll(".engine-btn");
  const statusDiv = document.getElementById("status");
  const resultsDiv = document.getElementById("results");
  const actionsDiv = document.getElementById("actions");
  const copyBtn = document.getElementById("copyBtn");
  const clearBtn = document.getElementById("clearBtn");

  // Load saved query
  chrome.storage.local.get(["lastQuery"], (result) => {
    if (result.lastQuery) {
      queryInput.value = result.lastQuery;
    }
  });

  // Engine selection toggle
  engineBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const engine = btn.dataset.engine;
      if (selectedEngines.has(engine)) {
        selectedEngines.delete(engine);
        btn.classList.remove("active");
      } else {
        selectedEngines.add(engine);
        btn.classList.add("active");
      }
    });
  });

  // Search button
  searchBtn.addEventListener("click", async () => {
    const query = queryInput.value.trim();
    if (!query) {
      showStatus("Please enter a search query", "error");
      return;
    }

    if (selectedEngines.size === 0) {
      showStatus("Please select at least one search engine", "error");
      return;
    }

    // Save query
    chrome.storage.local.set({ lastQuery: query });

    // Clear previous results
    currentResults = [];
    resultsDiv.innerHTML = "";
    actionsDiv.style.display = "none";

    // Show searching state
    searchBtn.disabled = true;
    searchBtn.textContent = "Searching...";

    // Search each engine
    const promises = Array.from(selectedEngines).map((engine) =>
      searchEngine(engine, query),
    );

    const results = await Promise.all(promises);

    // Process results
    let totalResults = 0;
    results.forEach((result, index) => {
      const engine = Array.from(selectedEngines)[index];
      if (result.success && result.results) {
        currentResults.push(...result.results);
        totalResults += result.results.length;
      }
    });

    // Display results
    if (currentResults.length > 0) {
      displayResults(currentResults);
      showStatus(
        `Found ${totalResults} results from ${selectedEngines.size} engines`,
        "success",
      );
      actionsDiv.style.display = "flex";
    } else {
      showStatus("No results found", "error");
    }

    // Reset button
    searchBtn.disabled = false;
    searchBtn.textContent = "Search All Selected";
  });

  // Copy results
  copyBtn.addEventListener("click", () => {
    const text = formatResultsForCopy(currentResults);
    navigator.clipboard.writeText(text).then(() => {
      showStatus("Results copied to clipboard!", "success");
    });
  });

  // Clear results
  clearBtn.addEventListener("click", () => {
    currentResults = [];
    resultsDiv.innerHTML = "";
    actionsDiv.style.display = "none";
    statusDiv.innerHTML = "";
  });

  // Enter key to search
  queryInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      searchBtn.click();
    }
  });

  async function searchEngine(engine, query) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        {
          type: "SEARCH",
          data: { engine, query, limit: 10 },
        },
        resolve,
      );
    });
  }

  function displayResults(results) {
    resultsDiv.innerHTML = results
      .map(
        (result) => `
      <div class="result-item">
        <h4><a href="${result.url}" target="_blank">${escapeHtml(result.title)}</a></h4>
        <p>${escapeHtml(result.snippet)}</p>
        <span class="engine-tag">${result.engine}</span>
      </div>
    `,
      )
      .join("");
  }

  function showStatus(message, type) {
    statusDiv.innerHTML = `<div class="${type}">${message}</div>`;
  }

  function formatResultsForCopy(results) {
    return results
      .map(
        (r) =>
          `[${r.engine.toUpperCase()}] ${r.title}\n${r.url}\n${r.snippet}\n`,
      )
      .join("\n---\n\n");
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }
});
