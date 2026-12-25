(() => {
  "use strict";
  const { store, showToast, copyText, playChime, escapeHtml } = window.BentoApp;

/* ========================================================================
   6. BUSCADOR SIN PREFIJOS + MOTORES CONFIGURABLES + HISTORIAL
   ======================================================================== */
const DEFAULT_ENGINES = [
  { id: "google", name: "Google", url: "https://www.google.com/search?q=%s", builtin: true },
  { id: "youtube", name: "YouTube", url: "https://www.youtube.com/results?search_query=%s", builtin: true },
  { id: "github", name: "GitHub", url: "https://github.com/search?q=%s", builtin: true },
  { id: "wikipedia", name: "Wikipedia", url: "https://es.wikipedia.org/w/index.php?search=%s", builtin: true },
  { id: "stackoverflow", name: "StackOverflow", url: "https://stackoverflow.com/search?q=%s", builtin: true }
];

const DEFAULT_RECENT = [];

let engines = store.get("engines_v2", DEFAULT_ENGINES);
let selectedEngineId = store.get("selected_engine", "google");
let recentSearches = store.get("recent_v2", DEFAULT_RECENT);

const searchForm = document.getElementById("search-form");
const searchEngineSelect = document.getElementById("search-engine-select");
const searchInput = document.getElementById("search-input");
const enginesPillsRow = document.getElementById("engines-pills-row");
const engineManagerEl = document.getElementById("engine-manager");
const customEnginesListEl = document.getElementById("custom-engines-list");
const recentListEl = document.getElementById("recent-list");

function getFaviconUrl(urlStr) {
  try {
    const hostname = new URL(urlStr).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=32`;
  } catch {
    return "";
  }
}

function renderSearchEngines() {
  if (!engines.some(e => e.id === selectedEngineId)) {
    selectedEngineId = engines[0]?.id || "google";
  }
  store.set("engines_v2", engines);
  store.set("selected_engine", selectedEngineId);

  searchEngineSelect.innerHTML = "";
  enginesPillsRow.innerHTML = "";
  customEnginesListEl.innerHTML = "";

  engines.forEach(eng => {
    const opt = document.createElement("option");
    opt.value = eng.id;
    opt.textContent = eng.name;
    opt.selected = eng.id === selectedEngineId;
    searchEngineSelect.appendChild(opt);

    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "engine-pill" + (eng.id === selectedEngineId ? " active" : "");
    const faviconUrl = getFaviconUrl(eng.url);
    if (faviconUrl) {
      const img = document.createElement("img");
      img.className = "engine-favicon";
      img.src = faviconUrl;
      img.alt = "";
      img.width = 14;
      img.height = 14;
      img.loading = "lazy";
      img.addEventListener("error", () => { img.style.display = "none"; });
      pill.appendChild(img);
    }
    const label = document.createElement("span");
    label.textContent = eng.name;
    pill.appendChild(label);
    pill.addEventListener("click", () => {
      selectedEngineId = eng.id;
      if (btnClearRecent) {
  btnClearRecent.addEventListener("click", () => {
    if (!recentSearches.length) return;
    const prev = [...recentSearches];
    recentSearches = [];
    store.set("recent_v2", recentSearches);
    renderRecentSearches();
    showToast("Búsquedas recientes borradas", () => {
      recentSearches = prev;
      store.set("recent_v2", recentSearches);
      renderRecentSearches();
    });
  });
}

renderSearchEngines();
      searchInput.focus();
    });
    enginesPillsRow.appendChild(pill);

    if (!eng.builtin) {
      const chip = document.createElement("span");
      chip.className = "custom-engine-chip";
      chip.innerHTML = `${escapeHtml(eng.name)} <button type="button" title="Eliminar">&times;</button>`;
      chip.querySelector("button").addEventListener("click", () => {
        engines = engines.filter(e => e.id !== eng.id);
        if (btnClearRecent) {
  btnClearRecent.addEventListener("click", () => {
    if (!recentSearches.length) return;
    const prev = [...recentSearches];
    recentSearches = [];
    store.set("recent_v2", recentSearches);
    renderRecentSearches();
    showToast("Búsquedas recientes borradas", () => {
      recentSearches = prev;
      store.set("recent_v2", recentSearches);
      renderRecentSearches();
    });
  });
}

renderSearchEngines();
      });
      customEnginesListEl.appendChild(chip);
    }
  });

  const current = engines.find(e => e.id === selectedEngineId);
  searchInput.placeholder = current ? `Buscar en ${current.name}...` : "Buscar en la web...";
}

searchEngineSelect.addEventListener("change", () => {
  selectedEngineId = searchEngineSelect.value;
  if (btnClearRecent) {
  btnClearRecent.addEventListener("click", () => {
    if (!recentSearches.length) return;
    const prev = [...recentSearches];
    recentSearches = [];
    store.set("recent_v2", recentSearches);
    renderRecentSearches();
    showToast("Búsquedas recientes borradas", () => {
      recentSearches = prev;
      store.set("recent_v2", recentSearches);
      renderRecentSearches();
    });
  });
}

renderSearchEngines();
  searchInput.focus();
});

document.getElementById("btn-toggle-engines").addEventListener("click", () => {
  engineManagerEl.classList.toggle("open");
});

document.getElementById("btn-add-engine").addEventListener("click", () => {
  const nameInput = document.getElementById("new-engine-name");
  const urlInput = document.getElementById("new-engine-url");
  const name = nameInput.value.trim();
  let url = urlInput.value.trim();

  if (!name || !url) {
    showToast("Completa nombre y URL del buscador");
    return;
  }
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  if (!url.includes("%s")) url += (url.includes("?") ? "&q=%s" : "?q=%s");

  const id = "custom_" + Date.now();
  engines.push({ id, name, url, builtin: false });
  selectedEngineId = id;
  nameInput.value = "";
  urlInput.value = "";
  if (btnClearRecent) {
  btnClearRecent.addEventListener("click", () => {
    if (!recentSearches.length) return;
    const prev = [...recentSearches];
    recentSearches = [];
    store.set("recent_v2", recentSearches);
    renderRecentSearches();
    showToast("Búsquedas recientes borradas", () => {
      recentSearches = prev;
      store.set("recent_v2", recentSearches);
      renderRecentSearches();
    });
  });
}

renderSearchEngines();
  showToast(`Buscador "${name}" añadido`);
});

function executeSearch(queryText, engineIdOverride = null) {
  const q = queryText.trim();
  if (!q) return;
  const eng = engines.find(e => e.id === (engineIdOverride || selectedEngineId)) || engines[0];
  if (!eng) return;

  recentSearches = [
    { query: q, engineId: eng.id, engineName: eng.name },
    ...recentSearches.filter(r => !(r.query.toLowerCase() === q.toLowerCase() && r.engineId === eng.id))
  ].slice(0, 10);
  store.set("recent_v2", recentSearches);
  renderRecentSearches();

  const targetUrl = eng.url.replace("%s", encodeURIComponent(q));
  window.open(targetUrl, "_blank", "noopener,noreferrer");
}

const btnClearRecent = document.getElementById("btn-clear-recent");

function renderRecentSearches() {
  recentListEl.innerHTML = "";
  if (btnClearRecent) {
    btnClearRecent.style.display = recentSearches.length ? "inline-block" : "none";
  }
  recentSearches.forEach(item => {
    const li = document.createElement("li");
    li.className = "recent-item";
    li.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(item.query)}</span>
      <span class="engine-tag">(${escapeHtml(item.engineName)})</span>
    `;
    li.addEventListener("click", () => {
      executeSearch(item.query, item.engineId);
    });
    recentListEl.appendChild(li);
  });
}

searchForm.addEventListener("submit", e => {
  e.preventDefault();
  executeSearch(searchInput.value);
  searchInput.value = "";
});

if (btnClearRecent) {
  btnClearRecent.addEventListener("click", () => {
    if (!recentSearches.length) return;
    const prev = [...recentSearches];
    recentSearches = [];
    store.set("recent_v2", recentSearches);
    renderRecentSearches();
    showToast("Búsquedas recientes borradas", () => {
      recentSearches = prev;
      store.set("recent_v2", recentSearches);
      renderRecentSearches();
    });
  });
}

renderSearchEngines();
renderRecentSearches();

})();
