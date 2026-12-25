(() => {
  "use strict";
  const { store, copyText, escapeHtml } = window.BentoApp;

/* ========================================================================
   8. CONVERSOR DE UNIDADES BIDIRECCIONAL
   ======================================================================== */
const OZ_TO_G = 28.349523125;
const YD2_TO_M2 = 0.83612736;

const CATEGORIES = {
  storage: {
    label: "Almacenamiento (Datos)",
    defaultA: "GB",
    defaultB: "GiB",
    units: [
      { id: "b", label: "b (Bits)", factor: 1 },
      { id: "B", label: "B (Bytes)", factor: 8 },
      { id: "KB", label: "KB", factor: 8e3 },
      { id: "MB", label: "MB", factor: 8e6 },
      { id: "GB", label: "GB", factor: 8e9 },
      { id: "TB", label: "TB", factor: 8e12 },
      { id: "KiB", label: "KiB", factor: 8 * 1024 },
      { id: "MiB", label: "MiB", factor: 8 * 1024 ** 2 },
      { id: "GiB", label: "GiB", factor: 8 * 1024 ** 3 },
      { id: "TiB", label: "TiB", factor: 8 * 1024 ** 4 }
    ]
  },
  network: {
    label: "Velocidad de Red",
    defaultA: "Mbps",
    defaultB: "MB/s",
    units: [
      { id: "bps", label: "bps", factor: 1 },
      { id: "Kbps", label: "Kbps", factor: 1e3 },
      { id: "Mbps", label: "Mbps", factor: 1e6 },
      { id: "Gbps", label: "Gbps", factor: 1e9 },
      { id: "B/s", label: "B/s", factor: 8 },
      { id: "KB/s", label: "KB/s", factor: 8e3 },
      { id: "MB/s", label: "MB/s", factor: 8e6 },
      { id: "GB/s", label: "GB/s", factor: 8e9 }
    ]
  },
  length: {
    label: "Longitud y Medidas",
    defaultA: "cm",
    defaultB: "in",
    units: [
      { id: "mm", label: "mm", factor: 0.001 },
      { id: "cm", label: "cm", factor: 0.01 },
      { id: "m", label: "m", factor: 1 },
      { id: "km", label: "km", factor: 1000 },
      { id: "in", label: "in (pulg)", factor: 0.0254 },
      { id: "ft", label: "ft (pies)", factor: 0.3048 },
      { id: "yd", label: "yd (yd)", factor: 0.9144 }
    ]
  },
  design: {
    label: "Diseño e Impresión",
    defaultA: "px",
    defaultB: "rem",
    units: [
      { id: "px", label: "px", getFactor: () => 1 },
      { id: "rem", label: "rem", getFactor: s => s.basePx },
      { id: "em", label: "em", getFactor: s => s.basePx },
      { id: "pt", label: "pt", getFactor: s => s.dpi / 72 },
      { id: "cm", label: "cm", getFactor: s => s.dpi / 2.54 },
      { id: "in", label: "in (pulg)", getFactor: s => s.dpi }
    ]
  },
  mass: {
    label: "Masa y Peso",
    defaultA: "kg",
    defaultB: "lb",
    units: [
      { id: "mg", label: "mg", factor: 0.001 },
      { id: "g", label: "g", factor: 1 },
      { id: "kg", label: "kg", factor: 1000 },
      { id: "oz", label: "oz", factor: OZ_TO_G },
      { id: "lb", label: "lb", factor: 453.59237 }
    ]
  },
  gsm: {
    label: "Gramaje (Papel/Telas)",
    defaultA: "gsm",
    defaultB: "oz/yd2",
    units: [
      { id: "gsm", label: "g/m² (GSM)", factor: 1 },
      { id: "oz/yd2", label: "oz/yd²", factor: OZ_TO_G / YD2_TO_M2 }
    ]
  },
  volume: {
    label: "Volumen y Capacidad",
    defaultA: "ml",
    defaultB: "fl oz",
    units: [
      { id: "ml", label: "ml", factor: 1 },
      { id: "L", label: "L", factor: 1000 },
      { id: "fl oz", label: "fl oz", factor: 29.5735295625 },
      { id: "cup", label: "taza (cup)", factor: 236.5882365 },
      { id: "gal", label: "galón (gal)", factor: 3785.411784 }
    ]
  },
  time: {
    label: "Tiempo y Fotogramas",
    defaultA: "s",
    defaultB: "frames",
    units: [
      { id: "ms", label: "ms", getFactor: () => 0.001 },
      { id: "s", label: "s", getFactor: () => 1 },
      { id: "min", label: "min", getFactor: () => 60 },
      { id: "h", label: "h", getFactor: () => 3600 },
      { id: "frames", label: "frames", getFactor: s => 1 / s.fps }
    ]
  },
  fps: {
    label: "Rendimiento (FPS ↔ ms)",
    defaultA: "fps",
    defaultB: "ms_frame",
    units: [
      { id: "fps", label: "FPS" },
      { id: "ms_frame", label: "ms/frame" }
    ],
    convert(val, fromId, toId) {
      if (fromId === toId) return val;
      if (val === 0) return null;
      return 1000 / val;
    }
  },
  temp: {
    label: "Temperatura",
    defaultA: "C",
    defaultB: "F",
    units: [
      { id: "C", label: "°C" },
      { id: "F", label: "°F" },
      { id: "K", label: "K" }
    ],
    convert(val, fromId, toId) {
      if (fromId === toId) return val;
      let celsius = val;
      if (fromId === "F") celsius = (val - 32) * (5 / 9);
      else if (fromId === "K") celsius = val - 273.15;

      if (toId === "C") return celsius;
      if (toId === "F") return celsius * (9 / 5) + 32;
      if (toId === "K") return celsius + 273.15;
      return val;
    }
  },
  custom: {
    label: "Factor Personalizado",
    defaultA: "A",
    defaultB: "B",
    units: [
      { id: "A", label: "Unidad A", getFactor: s => s.customFactor },
      { id: "B", label: "Unidad B", getFactor: () => 1 }
    ]
  }
};

const DEFAULT_STATE = {
  category: "storage",
  unitA: "GB",
  unitB: "GiB",
  valueA: "1",
  basePx: 16,
  dpi: 96,
  fps: 60,
  customFactor: 1.08
};

const state = Object.assign({}, DEFAULT_STATE, store.get("converter_v1", {}));
if (!CATEGORIES[state.category]) state.category = DEFAULT_STATE.category;

let lastEdited = "a";

const categoryEl = document.getElementById("conv-category");
const paramsEl = document.getElementById("conv-params");
const inputAEl = document.getElementById("conv-input-a");
const inputBEl = document.getElementById("conv-input-b");
const unitAEl = document.getElementById("conv-unit-a");
const unitBEl = document.getElementById("conv-unit-b");
const swapBtn = document.getElementById("conv-swap");
const copyBtn = document.getElementById("conv-copy");
const hintEl = document.getElementById("conv-hint");

function saveState() {
  store.set("converter_v1", state);
}

function formatResult(num) {
  if (num === null || !Number.isFinite(num)) return "";
  if (Math.abs(num) < 1e-12) return "0";
  const rounded = Number(num.toPrecision(8));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function convertValue(val, fromId, toId) {
  const cat = CATEGORIES[state.category];
  if (typeof cat.convert === "function") {
    return cat.convert(val, fromId, toId, state);
  }
  const uFrom = cat.units.find(u => u.id === fromId);
  const uTo = cat.units.find(u => u.id === toId);
  if (!uFrom || !uTo) return null;
  const fFrom = typeof uFrom.getFactor === "function" ? uFrom.getFactor(state) : uFrom.factor;
  const fTo = typeof uTo.getFactor === "function" ? uTo.getFactor(state) : uTo.factor;
  if (!fFrom || !fTo) return null;
  return (val * fFrom) / fTo;
}

function updateHint() {
  const uA = unitAEl.value;
  const uB = unitBEl.value;
  const cat = CATEGORIES[state.category];
  const labelA = (cat.units.find(u => u.id === uA) || {}).label || uA;
  const labelB = (cat.units.find(u => u.id === uB) || {}).label || uB;

  if (state.category === "fps") {
    hintEl.textContent = "60 FPS = 16.67 ms/frame";
    return;
  }
  if (state.category === "temp") {
    const sample = convertValue(0, uA, uB);
    hintEl.textContent = sample !== null ? `0 ${labelA} = ${formatResult(sample)} ${labelB}` : "";
    return;
  }
  const one = convertValue(1, uA, uB);
  hintEl.textContent = one !== null ? `1 ${labelA} = ${formatResult(one)} ${labelB}` : "";
}

function recalculate() {
  const sourceEl = lastEdited === "b" ? inputBEl : inputAEl;
  const targetEl = lastEdited === "b" ? inputAEl : inputBEl;
  const fromId = lastEdited === "b" ? unitBEl.value : unitAEl.value;
  const toId = lastEdited === "b" ? unitAEl.value : unitBEl.value;

  const raw = sourceEl.value.trim();
  if (raw === "") {
    targetEl.value = "";
    state.valueA = "";
    saveState();
    updateHint();
    return;
  }

  const num = Number(raw);
  if (!Number.isFinite(num)) {
    targetEl.value = "";
    return;
  }

  const res = convertValue(num, fromId, toId);
  targetEl.value = formatResult(res);
  state.valueA = inputAEl.value;
  saveState();
  updateHint();
}

function renderParams() {
  paramsEl.innerHTML = "";
  if (state.category === "design") {
    paramsEl.style.display = "flex";
    paramsEl.innerHTML = `
      <div class="conv-param-group">
        <label for="conv-base-px">Base (px)</label>
        <input type="number" min="1" step="any" class="conv-param-input" id="conv-base-px" value="${escapeHtml(state.basePx)}" />
      </div>
      <div class="conv-param-group">
        <label for="conv-dpi">DPI</label>
        <select class="conv-param-select" id="conv-dpi">
          <option value="72" ${state.dpi === 72 ? "selected" : ""}>72</option>
          <option value="96" ${state.dpi === 96 ? "selected" : ""}>96</option>
          <option value="150" ${state.dpi === 150 ? "selected" : ""}>150</option>
          <option value="300" ${state.dpi === 300 ? "selected" : ""}>300</option>
        </select>
      </div>
    `;
    document.getElementById("conv-base-px").addEventListener("input", e => {
      const v = Number(e.target.value);
      if (v > 0 && Number.isFinite(v)) {
        state.basePx = v;
        recalculate();
      }
    });
    document.getElementById("conv-dpi").addEventListener("change", e => {
      state.dpi = Number(e.target.value) || 96;
      recalculate();
    });
  } else if (state.category === "time") {
    paramsEl.style.display = "flex";
    paramsEl.innerHTML = `
      <div class="conv-param-group">
        <label for="conv-fps">Tasa (FPS)</label>
        <input type="number" min="1" step="any" class="conv-param-input" id="conv-fps" value="${escapeHtml(state.fps)}" />
      </div>
    `;
    document.getElementById("conv-fps").addEventListener("input", e => {
      const v = Number(e.target.value);
      if (v > 0 && Number.isFinite(v)) {
        state.fps = v;
        recalculate();
      }
    });
  } else if (state.category === "custom") {
    paramsEl.style.display = "flex";
    paramsEl.innerHTML = `
      <div class="conv-param-group">
        <label for="conv-custom-factor">1 A =</label>
        <input type="number" step="any" class="conv-param-input" id="conv-custom-factor" value="${escapeHtml(state.customFactor)}" />
        <label for="conv-custom-factor">B</label>
      </div>
    `;
    document.getElementById("conv-custom-factor").addEventListener("input", e => {
      const v = Number(e.target.value);
      if (v !== 0 && Number.isFinite(v)) {
        state.customFactor = v;
        recalculate();
      }
    });
  } else {
    paramsEl.style.display = "none";
  }
}

function populateUnits(resetDefaults = false) {
  const cat = CATEGORIES[state.category];
  const optsHtml = cat.units
    .map(u => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.label)}</option>`)
    .join("");
  unitAEl.innerHTML = optsHtml;
  unitBEl.innerHTML = optsHtml;

  const validIds = new Set(cat.units.map(u => u.id));
  if (resetDefaults || !validIds.has(state.unitA) || !validIds.has(state.unitB)) {
    state.unitA = cat.defaultA;
    state.unitB = cat.defaultB;
  }

  unitAEl.value = state.unitA;
  unitBEl.value = state.unitB;
}

function populateCategories() {
  categoryEl.innerHTML = Object.entries(CATEGORIES)
    .map(([key, cat]) => `<option value="${escapeHtml(key)}">${escapeHtml(cat.label)}</option>`)
    .join("");
  categoryEl.value = state.category;
}

categoryEl.addEventListener("change", () => {
  state.category = categoryEl.value;
  lastEdited = "a";
  populateUnits(true);
  renderParams();
  recalculate();
});

unitAEl.addEventListener("change", () => {
  state.unitA = unitAEl.value;
  recalculate();
});

unitBEl.addEventListener("change", () => {
  state.unitB = unitBEl.value;
  recalculate();
});

inputAEl.addEventListener("input", () => {
  lastEdited = "a";
  recalculate();
});

inputBEl.addEventListener("input", () => {
  lastEdited = "b";
  recalculate();
});

swapBtn.addEventListener("click", () => {
  const prevA = unitAEl.value;
  unitAEl.value = unitBEl.value;
  unitBEl.value = prevA;
  state.unitA = unitAEl.value;
  state.unitB = unitBEl.value;
  lastEdited = "a";
  recalculate();
});

copyBtn.addEventListener("click", () => {
  const text = lastEdited === "b" ? inputAEl.value : inputBEl.value;
  if (text) copyText(text);
});

populateCategories();
populateUnits(false);
renderParams();
inputAEl.value = state.valueA;
recalculate();

})();
