(() => {
  "use strict";
  const { store, showToast, copyText, playChime, escapeHtml } = window.BentoApp;

/* ========================================================================
   1. RELOJ EN VIVO (12H POR DEFECTO SIN CERO INICIAL, LOCAL/GMT)
   ======================================================================== */
let currentTz = store.get("tz_v2", "local");
if (currentTz !== "GMT" && currentTz !== "local") currentTz = "local";
let is24Hour = store.get("is24h_v2", false);
let hourlyChime = store.get("chime", false);
let lastChimeHour = -1;

const clockDisplay = document.getElementById("clock-display");
const dateDisplay = document.getElementById("date-display");
const btnChime = document.getElementById("btn-chime");
const btnClockFmt = document.getElementById("btn-clock-format");
const tzPills = document.querySelectorAll(".tz-pill");

const DAYS_ES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MONTHS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

if (hourlyChime) btnChime.classList.add("active");
btnChime.setAttribute("aria-pressed", String(hourlyChime));
btnClockFmt.setAttribute("aria-pressed", String(is24Hour));

function updateTzUI() {
  tzPills.forEach(p => {
    const active = p.dataset.tz === currentTz;
    p.classList.toggle("active", active);
    p.setAttribute("aria-pressed", String(active));
  });
}
updateTzUI();

tzPills.forEach(pill => {
  pill.addEventListener("click", () => {
    currentTz = pill.dataset.tz;
    store.set("tz_v2", currentTz);
    updateTzUI();
    updateClock();
  });
});

btnChime.addEventListener("click", () => {
  hourlyChime = !hourlyChime;
  store.set("chime", hourlyChime);
  btnChime.classList.toggle("active", hourlyChime);
  btnChime.setAttribute("aria-pressed", String(hourlyChime));
  if (hourlyChime) playChime(587.33, 0.25);
  showToast(hourlyChime ? "Campanada horaria activada" : "Campanada horaria desactivada");
});

btnClockFmt.addEventListener("click", () => {
  is24Hour = !is24Hour;
  store.set("is24h_v2", is24Hour);
  btnClockFmt.setAttribute("aria-pressed", String(is24Hour));
  updateClock();
});

function getDateInZone(date, tz) {
  if (tz === "GMT") {
    return new Date(date.getTime() + date.getTimezoneOffset() * 60000);
  }
  return date;
}

function updateClock() {
  const now = new Date();
  const d = getDateInZone(now, currentTz);

  const hrs = d.getHours();
  const mins = d.getMinutes();
  const secs = d.getSeconds();

  if (hourlyChime && mins === 0 && secs === 0 && lastChimeHour !== hrs) {
    lastChimeHour = hrs;
    playChime(784, 0.5);
  }

  let ampmHtml = "";
  let displayHrs = hrs;
  if (!is24Hour) {
    const period = hrs >= 12 ? "PM" : "AM";
    ampmHtml = `<span class="clock-ampm">${period}</span>`;
    displayHrs = hrs % 12 || 12;
  }

  const hh = is24Hour ? String(displayHrs).padStart(2, "0") : String(displayHrs);
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");

  clockDisplay.innerHTML = `${hh}:${mm}<span class="clock-seconds">:${ss}</span>${ampmHtml}`;
  dateDisplay.textContent = `${DAYS_ES[d.getDay()]}, ${d.getDate()} de ${MONTHS_ES[d.getMonth()]}`;
}

updateClock();
setInterval(updateClock, 1000);

})();
