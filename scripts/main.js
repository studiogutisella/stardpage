(() => {
  "use strict";

/* ========================================================================
   UTILIDADES GENERALES: STORAGE, CLIPBOARD, TOAST Y SINTETIZADOR DE AUDIO
   ======================================================================== */
const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem("bento_" + key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, val) {
    try {
      localStorage.setItem("bento_" + key, JSON.stringify(val));
    } catch { /* Ignorar si el almacenamiento está lleno o restringido */ }
  }
};

let toastTimer = null;
let undoCallback = null;
const toastEl = document.getElementById("toast");
const toastMsgEl = document.getElementById("toast-msg");
const toastUndoBtn = document.getElementById("toast-undo");

function showToast(msg, onUndo = null) {
  clearTimeout(toastTimer);
  toastMsgEl.textContent = msg;
  undoCallback = onUndo;
  toastUndoBtn.style.display = onUndo ? "inline-block" : "none";
  toastEl.classList.add("show");
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
    undoCallback = null;
  }, 3800);
}

toastUndoBtn.addEventListener("click", () => {
  if (typeof undoCallback === "function") undoCallback();
  toastEl.classList.remove("show");
  undoCallback = null;
});

function copyText(text) {
  if (!text) return;
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showToast("Copiado al portapapeles");
  } catch {
    showToast("No se pudo copiar");
  }
  document.body.removeChild(ta);
}

let audioCtx = null;
function playChime(freq = 660, duration = 0.35) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, audioCtx.currentTime + duration);
    gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch { /* Audio bloqueado hasta interacción */ }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}


  window.BentoApp = { store, showToast, copyText, playChime, escapeHtml };
})();
