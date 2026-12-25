(() => {
  "use strict";
  const { store, showToast, copyText, playChime, escapeHtml } = window.BentoApp;

/* ========================================================================
   3. TEMPORIZADOR (PRESETS + TIEMPO PERSONALIZADO)
   Basado en marcas de tiempo (Date.now) para que no se desincronice
   cuando el navegador pausa los intervalos (pestaña inactiva).
   ======================================================================== */
const TIMER_CIRC = 2 * Math.PI * 9; // 56.55

const timerDisplay = document.getElementById("timer-display");
const timerRing = document.getElementById("timer-ring");
const timerToggleBtn = document.getElementById("timer-toggle");
const timerResetBtn = document.getElementById("timer-reset");
const timerPlayIcon = document.getElementById("timer-play-icon");
const presetPills = document.querySelectorAll(".preset-pill");
const customMinsEl = document.getElementById("custom-mins");
const customSecsEl = document.getElementById("custom-secs");
const btnSetCustomTimer = document.getElementById("btn-set-custom-timer");

let timerTotalSecs = store.get("timer_total", 25 * 60);
let timerLeftSecs = timerTotalSecs;   // restante en segundos (mientras está pausado)
let timerEndTs = null;                // timestamp en ms en que termina (mientras corre)
let timerInterval = null;
let timerFinished = false;

function formatTimer(totalSecs) {
  const s = Math.max(0, Math.round(totalSecs));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const mmStr = String(mm).padStart(2, "0");
  const ssStr = String(ss).padStart(2, "0");
  return hh > 0 ? `${hh}:${mmStr}:${ssStr}` : `${mmStr}:${ssStr}`;
}

function getRemainingSecs() {
  if (timerEndTs !== null) {
    return Math.max(0, (timerEndTs - Date.now()) / 1000);
  }
  return timerLeftSecs;
}

function renderTimer() {
  const left = getRemainingSecs();
  timerDisplay.textContent = formatTimer(left);
  const progress = timerTotalSecs > 0 ? Math.min(1, left / timerTotalSecs) : 0;
  timerRing.style.strokeDashoffset = (TIMER_CIRC * (1 - progress)).toFixed(2);
}

function setPlayIcon(isRunning) {
  timerPlayIcon.innerHTML = isRunning
    ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
    : '<polygon points="6 4 20 12 6 20 6 4"/>';
  timerToggleBtn.title = isRunning ? "Pausar" : "Iniciar";
}

function stopTimer({ persist = true } = {}) {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  if (timerEndTs !== null) {
    timerLeftSecs = Math.max(0, (timerEndTs - Date.now()) / 1000);
    timerEndTs = null;
  }
  if (persist) store.set("timer_left", timerLeftSecs);
  setPlayIcon(false);
}

function onTimerFinished() {
  stopTimer({ persist: false });
  timerLeftSecs = 0;
  timerFinished = true;
  store.set("timer_left", 0);
  renderTimer();
  playChime(880, 0.65);
  showToast("¡Temporizador finalizado!");
}

function startTimer() {
  // Si ya había un intervalo activo, eliminarlo para no duplicar ticks
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  if (timerLeftSecs <= 0 || timerFinished) {
    timerLeftSecs = timerTotalSecs;
    timerFinished = false;
  }
  timerEndTs = Date.now() + timerLeftSecs * 1000;
  setPlayIcon(true);
  renderTimer();
  timerInterval = setInterval(() => {
    const left = (timerEndTs - Date.now()) / 1000;
    if (left <= 0) {
      onTimerFinished();
      return;
    }
    renderTimer();
  }, 250);
}

function configureTimer(totalSecs) {
  stopTimer({ persist: false });
  timerTotalSecs = totalSecs;
  timerLeftSecs = totalSecs;
  timerFinished = false;
  store.set("timer_total", totalSecs);
  store.set("timer_left", totalSecs);
  renderTimer();
}

presetPills.forEach(pill => {
  pill.addEventListener("click", () => {
    presetPills.forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    const mins = parseInt(pill.dataset.mins, 10) || 25;
    configureTimer(mins * 60);
  });
});

function applyCustomTimer() {
  const m = Math.max(0, parseInt(customMinsEl.value, 10) || 0);
  const s = Math.min(59, Math.max(0, parseInt(customSecsEl.value, 10) || 0));
  const total = m * 60 + s;
  if (total <= 0) {
    showToast("Ingresa un tiempo válido mayor a 0");
    return;
  }
  presetPills.forEach(p => p.classList.remove("active"));
  configureTimer(total);
  showToast(`Temporizador fijado en ${formatTimer(total)}`);
}

btnSetCustomTimer.addEventListener("click", applyCustomTimer);
[customMinsEl, customSecsEl].forEach(inp => {
  inp.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyCustomTimer();
    }
  });
});

timerToggleBtn.addEventListener("click", () => {
  if (timerInterval) stopTimer();
  else startTimer();
});

timerResetBtn.addEventListener("click", () => {
  stopTimer({ persist: false });
  timerLeftSecs = timerTotalSecs;
  timerFinished = false;
  store.set("timer_left", timerTotalSecs);
  renderTimer();
});

// Al volver a la pestaña, refrescar el display y detectar finalización
// (los navegadores pueden congelar setInterval en segundo plano)
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && timerInterval) {
    const left = (timerEndTs - Date.now()) / 1000;
    if (left <= 0) onTimerFinished();
    else renderTimer();
  }
});

// Recuperar estado del temporizador tras recargar la página
(function restoreTimerState() {
  const savedTotal = store.get("timer_total", null);
  if (typeof savedTotal === "number" && savedTotal > 0) {
    timerTotalSecs = savedTotal;
    const pills = Array.from(presetPills);
    pills.forEach(p => p.classList.toggle("active", parseInt(p.dataset.mins, 10) * 60 === timerTotalSecs));
  }
  const savedLeft = store.get("timer_left", null);
  if (typeof savedLeft === "number" && savedLeft >= 0 && savedLeft <= timerTotalSecs) {
    timerLeftSecs = savedLeft;
  } else {
    timerLeftSecs = timerTotalSecs;
  }
  timerFinished = timerLeftSecs <= 0;
  setPlayIcon(false);
  renderTimer();
})();

})();
