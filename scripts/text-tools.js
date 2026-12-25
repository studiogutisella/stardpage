(() => {
  "use strict";
  const { store, showToast, copyText, playChime, escapeHtml } = window.BentoApp;

/* ========================================================================
   7. HERRAMIENTAS DE TEXTO (CON SNAKE_CASE, SIN CONTADOR DE CARACTERES)
   ======================================================================== */
const toolInputEl = document.getElementById("tool-input");

function toSnakeCase(str) {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

document.querySelectorAll(".tool-pill").forEach(btn => {
  btn.addEventListener("click", () => {
    const val = toolInputEl.value;
    if (!val) return;
    const mode = btn.dataset.tool;

    switch (mode) {
      case "upper":
        toolInputEl.value = val.toUpperCase();
        break;
      case "lower":
        toolInputEl.value = val.toLowerCase();
        break;
      case "title":
        toolInputEl.value = val.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
        break;
      case "snake":
        toolInputEl.value = toSnakeCase(val);
        break;
      case "plain":
        toolInputEl.value = val
          .replace(/<[^>]*>/g, "")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        break;
      case "base64":
        try {
          toolInputEl.value = btoa(unescape(encodeURIComponent(val)));
        } catch {
          showToast("Error al codificar en Base64");
        }
        break;
      case "spaces":
        toolInputEl.value = val.replace(/\s+/g, " ").trim();
        break;
    }
  });
});

document.getElementById("tool-copy").addEventListener("click", () => {
  copyText(toolInputEl.value);
});

})();
