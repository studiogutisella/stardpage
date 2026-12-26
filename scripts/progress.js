(() => {
  "use strict";
  const { store, showToast, copyText, playChime, escapeHtml } = window.BentoApp;

/* ========================================================================
   2. PROGRESO DEL DÍA (INDEPENDIENTE DEL RELOJ, 12H Y DESCUENTO DE SUEÑO)
   ======================================================================== */
let sleepConfig = store.get("sleep_cfg_v2", {
  enabled: true,
  excludeFromRemaining: true,
  start: "23:00",
  end: "07:00"
});

const sleepBarEl = document.getElementById("sleep-config-bar");
const sleepEnabledEl = document.getElementById("sleep-enabled");
const sleepExcludeRemEl = document.getElementById("sleep-exclude-rem");
const sleepStartHEl = document.getElementById("sleep-start-h");
const sleepStartMEl = document.getElementById("sleep-start-m");
const sleepStartPEl = document.getElementById("sleep-start-p");
const sleepEndHEl = document.getElementById("sleep-end-h");
const sleepEndMEl = document.getElementById("sleep-end-m");
const sleepEndPEl = document.getElementById("sleep-end-p");
const sleepSummaryTag = document.getElementById("sleep-summary-tag");
const daySleepArc = document.getElementById("day-sleep-arc");
const dayDonutArc = document.getElementById("day-donut-arc");
const dayPercentEl = document.getElementById("day-percent");
const daySubEl = document.getElementById("day-sub");
const yearBarGrid = document.getElementById("year-bar-grid");
const yearPercentEl = document.getElementById("year-percent");

// Poblar selectores en formato de 12 horas (1..12 sin cero inicial y 00..59)
function populate12hSelects() {
  [sleepStartHEl, sleepEndHEl].forEach(sel => {
    sel.innerHTML = "";
    for (let h = 1; h <= 12; h++) {
      const opt = document.createElement("option");
      opt.value = String(h);
      opt.textContent = String(h);
      sel.appendChild(opt);
    }
  });
  [sleepStartMEl, sleepEndMEl].forEach(sel => {
    sel.innerHTML = "";
    for (let m = 0; m < 60; m++) {
      const val = String(m).padStart(2, "0");
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = val;
      sel.appendChild(opt);
    }
  });
}
populate12hSelects();

function apply24ToSelects(time24, hEl, mEl, pEl) {
  const [rawH, rawM] = (time24 || "23:00").split(":").map(Number);
  const h24 = Number.isFinite(rawH) ? rawH : 23;
  const m = Number.isFinite(rawM) ? rawM : 0;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  hEl.value = String(h12);
  mEl.value = String(m).padStart(2, "0");
  pEl.value = period;
}

function readSelectsTo24(hEl, mEl, pEl) {
  let h12 = parseInt(hEl.value, 10) || 12;
  const m = parseInt(mEl.value, 10) || 0;
  const period = pEl.value;
  if (period === "AM") {
    h12 = h12 === 12 ? 0 : h12;
  } else {
    h12 = h12 === 12 ? 12 : h12 + 12;
  }
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function format24To12Label(time24) {
  const [rawH, rawM] = (time24 || "00:00").split(":").map(Number);
  const period = rawH >= 12 ? "PM" : "AM";
  const h12 = rawH % 12 || 12;
  return `${h12}:${String(rawM).padStart(2, "0")} ${period}`;
}

sleepEnabledEl.checked = sleepConfig.enabled;
sleepExcludeRemEl.checked = sleepConfig.excludeFromRemaining !== false;
apply24ToSelects(sleepConfig.start, sleepStartHEl, sleepStartMEl, sleepStartPEl);
apply24ToSelects(sleepConfig.end, sleepEndHEl, sleepEndMEl, sleepEndPEl);

document.getElementById("btn-sleep-toggle").addEventListener("click", () => {
  sleepBarEl.classList.toggle("open");
});

function parseTimeHours(str) {
  const [h, m] = (str || "00:00").split(":").map(Number);
  return (h || 0) + (m || 0) / 60;
}

const DONUT_CIRC = 2 * Math.PI * 50; // 314.16

function renderSleepOverlay() {
  sleepConfig = {
    enabled: sleepEnabledEl.checked,
    excludeFromRemaining: sleepExcludeRemEl.checked,
    start: readSelectsTo24(sleepStartHEl, sleepStartMEl, sleepStartPEl),
    end: readSelectsTo24(sleepEndHEl, sleepEndMEl, sleepEndPEl)
  };
  store.set("sleep_cfg_v2", sleepConfig);

  const start12 = format24To12Label(sleepConfig.start);
  const end12 = format24To12Label(sleepConfig.end);

  if (!sleepConfig.enabled) {
    daySleepArc.style.display = "none";
    sleepSummaryTag.textContent = sleepConfig.excludeFromRemaining
      ? `${start12}–${end12}`
      : "Sin franja de sueño";
    return;
  }

  daySleepArc.style.display = "block";
  const startH = parseTimeHours(sleepConfig.start);
  const endH = parseTimeHours(sleepConfig.end);
  const durH = endH >= startH ? (endH - startH) : (24 - startH + endH);

  const sleepLen = (durH / 24) * DONUT_CIRC;
  const startAngle = (startH / 24) * 360;

  daySleepArc.style.transform = `rotate(${startAngle.toFixed(2)}deg)`;
  daySleepArc.setAttribute("stroke-dasharray", `${sleepLen.toFixed(2)} ${DONUT_CIRC.toFixed(2)}`);
  sleepSummaryTag.textContent = `Sueño ${start12}–${end12}`;
}

[
  sleepEnabledEl,
  sleepExcludeRemEl,
  sleepStartHEl,
  sleepStartMEl,
  sleepStartPEl,
  sleepEndHEl,
  sleepEndMEl,
  sleepEndPEl
].forEach(el => {
  el.addEventListener("change", () => {
    renderSleepOverlay();
    updateProgress();
  });
});
renderSleepOverlay();

const Q_COLORS = ["#8b5cf6", "#3b82f6", "#2dd4bf", "#38bdf8"];
for (let m = 0; m < 12; m++) {
  const seg = document.createElement("div");
  seg.className = "month-seg";
  const fill = document.createElement("div");
  fill.className = "month-seg-fill";
  fill.style.background = Q_COLORS[Math.floor(m / 3)];
  seg.appendChild(fill);
  yearBarGrid.appendChild(seg);
}
const monthFills = yearBarGrid.querySelectorAll(".month-seg-fill");

const DAYS_ES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MONTHS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function getRemainingDayMinutes(nowMins) {
  const rawRem = Math.max(0, 1440 - nowMins);
  if (!sleepConfig.excludeFromRemaining) return rawRem;

  const sStart = Math.round(parseTimeHours(sleepConfig.start) * 60);
  const sEnd = Math.round(parseTimeHours(sleepConfig.end) * 60);
  if (sStart === sEnd) return rawRem;

  let sleepRem = 0;
  if (sEnd > sStart) {
    sleepRem = Math.max(0, Math.min(1440, sEnd) - Math.max(nowMins, sStart));
  } else {
    sleepRem += Math.max(0, sEnd - nowMins);
    sleepRem += Math.max(0, 1440 - Math.max(nowMins, sStart));
  }
  return Math.max(0, rawRem - sleepRem);
}

function updateProgress() {
  // Siempre usa la hora local del sistema, totalmente independiente de la zona del reloj
  const localNow = new Date();
  const hrs = localNow.getHours();
  const mins = localNow.getMinutes();
  const secs = localNow.getSeconds();

  // Progreso del día
  const totalSecsDay = 86400;
  const elapsedSecs = hrs * 3600 + mins * 60 + secs;
  const dayRatio = elapsedSecs / totalSecsDay;
  const dayPct = (dayRatio * 100).toFixed(1);

  dayPercentEl.textContent = `${dayPct}%`;
  dayDonutArc.style.strokeDashoffset = (DONUT_CIRC * (1 - dayRatio)).toFixed(2);

  const remMinsTotal = getRemainingDayMinutes(hrs * 60 + mins);
  const remH = Math.floor(remMinsTotal / 60);
  const remM = remMinsTotal % 60;
  const remSuffix = sleepConfig.excludeFromRemaining ? " restantes (sin sueño)" : " restantes";
  daySubEl.textContent = `${hrs}h ${String(mins).padStart(2, "0")}m transcurridos • ${remH}h ${String(remM).padStart(2, "0")}m${remSuffix}`;

  // Progreso del año
  const year = localNow.getFullYear();
  const startOfYear = new Date(year, 0, 1);
  const endOfYear = new Date(year + 1, 0, 1);
  const yearRatio = Math.min(1, Math.max(0, (localNow - startOfYear) / (endOfYear - startOfYear)));
  const msRemaining = Math.max(0, endOfYear - localNow);
  const totalDaysRemaining = Math.floor(msRemaining / (1000 * 60 * 60 * 24));
  const weeksRemaining = Math.floor(totalDaysRemaining / 7);
  const daysRemaining = totalDaysRemaining % 7;
  const weeksLabel = weeksRemaining === 1 ? "semana" : "semanas";
  const daysLabel = daysRemaining === 1 ? "día" : "días";
  yearPercentEl.textContent = `${(yearRatio * 100).toFixed(1)}% transcurrido • ${weeksRemaining} ${weeksLabel} y ${daysRemaining} ${daysLabel} restantes`;

  monthFills.forEach((fill, idx) => {
    const mStart = new Date(year, idx, 1);
    const mEnd = new Date(year, idx + 1, 1);
    let pct = 0;
    if (localNow >= mEnd) pct = 100;
    else if (localNow > mStart) pct = ((localNow - mStart) / (mEnd - mStart)) * 100;
    fill.style.width = `${pct.toFixed(1)}%`;
  });
}

updateProgress();
setInterval(updateProgress, 1000);

})();
