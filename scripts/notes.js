(() => {
  "use strict";
  const { store, showToast, copyText, playChime, escapeHtml } = window.BentoApp;

/* ========================================================================
   4. NOTAS RÁPIDAS (SIN CONTADOR DE PALABRAS, AUTOGUARDADO Y DESHACER)
   ======================================================================== */
const DEFAULT_NOTES = "";

const notesTextarea = document.getElementById("notes-textarea");
const autosaveStatus = document.getElementById("autosave-status");

notesTextarea.value = store.get("notes", DEFAULT_NOTES);

let saveTimeout = null;
notesTextarea.addEventListener("input", () => {
  autosaveStatus.style.opacity = "0.65";
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    store.set("notes", notesTextarea.value);
    autosaveStatus.style.opacity = "1";
  }, 250);
});

document.getElementById("notes-copy").addEventListener("click", () => {
  copyText(notesTextarea.value);
});

document.getElementById("notes-clear").addEventListener("click", () => {
  const backup = notesTextarea.value;
  if (!backup) return;
  notesTextarea.value = "";
  store.set("notes", "");
  showToast("Notas limpiadas", () => {
    notesTextarea.value = backup;
    store.set("notes", backup);
  });
});

})();
