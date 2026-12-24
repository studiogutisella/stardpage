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

      if (hourlyChime) btnChime.classList.add("active");

      function updateTzUI() {
        tzPills.forEach(p => p.classList.toggle("active", p.dataset.tz === currentTz));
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
        if (hourlyChime) playChime(587.33, 0.25);
        showToast(hourlyChime ? "Campanada horaria activada" : "Campanada horaria desactivada");
      });

      btnClockFmt.addEventListener("click", () => {
        is24Hour = !is24Hour;
        store.set("is24h_v2", is24Hour);
        updateClock();
      });

      function getDateInZone(date, tz) {
        if (tz === "GMT") {
          return new Date(date.getTime() + date.getTimezoneOffset() * 60000);
        }
        return date;
      }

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
        yearPercentEl.textContent = `${(yearRatio * 100).toFixed(1)}% transcurrido`;

        monthFills.forEach((fill, idx) => {
          const mStart = new Date(year, idx, 1);
          const mEnd = new Date(year, idx + 1, 1);
          let pct = 0;
          if (localNow >= mEnd) pct = 100;
          else if (localNow > mStart) pct = ((localNow - mStart) / (mEnd - mStart)) * 100;
          fill.style.width = `${pct.toFixed(1)}%`;
        });
      }

      updateClock();
      updateProgress();
      setInterval(() => {
        updateClock();
        updateProgress();
      }, 1000);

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

      /* ========================================================================
         4. NOTAS RÁPIDAS (SIN CONTADOR DE PALABRAS, AUTOGUARDADO Y DESHACER)
         ======================================================================== */
      const DEFAULT_NOTES = [
        "• Idea: agregar atajos de teclado para cada widget",
        "• Enlazar API local para respaldos",
        "• Copiar: 192.168.1.50:8080/dashboard",
        "• Revisar paleta de colores para Bento UI"
      ].join("\n");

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

      /* ========================================================================
         5. LISTA DE TAREAS (FILTROS, PERSISTENCIA Y DESHACER)
         ======================================================================== */
      const DEFAULT_TODOS = [
        { id: 1, text: "Revisar código base del local startpage", done: true },
        { id: 2, text: "Definir widgets prioritarios (Bento Box)", done: true },
        { id: 3, text: "Exportar sketch de layout", done: true },
        { id: 4, text: "Implementar diseño responsive con CSS Grid", done: false },
        { id: 5, text: "Configurar buscadores personalizados", done: false },
        { id: 6, text: "Probar grabadora de audio local", done: false },
        { id: 7, text: "Añadir calculadora y contador de tiempo", done: false }
      ];

      let todos = store.get("todos", DEFAULT_TODOS);
      let todoFilter = "all";

      const todosStatsEl = document.getElementById("todos-stats");
      const todoInputEl = document.getElementById("todo-input");
      const todoListEl = document.getElementById("todo-list");
      const filterTabs = document.querySelectorAll(".filter-tab");

      function saveAndRenderTodos() {
        store.set("todos", todos);
        const doneCount = todos.filter(t => t.done).length;
        todosStatsEl.textContent = `${doneCount} de ${todos.length} completadas`;

        const visible = todos.filter(t => {
          if (todoFilter === "pending") return !t.done;
          if (todoFilter === "completed") return t.done;
          return true;
        });

        todoListEl.innerHTML = "";
        visible.forEach(item => {
          const li = document.createElement("li");
          li.className = "todo-item" + (item.done ? " completed" : "");
          li.innerHTML = `
            <label class="todo-label">
              <input type="checkbox" class="todo-checkbox" ${item.done ? "checked" : ""} />
              <span class="todo-text">${escapeHtml(item.text)}</span>
            </label>
            <button type="button" class="todo-del" title="Eliminar tarea" aria-label="Eliminar tarea">&times;</button>
          `;
          li.querySelector(".todo-checkbox").addEventListener("change", () => {
            item.done = !item.done;
            saveAndRenderTodos();
          });
          li.querySelector(".todo-del").addEventListener("click", () => {
            const backup = [...todos];
            todos = todos.filter(t => t.id !== item.id);
            saveAndRenderTodos();
            showToast("Tarea eliminada", () => {
              todos = backup;
              saveAndRenderTodos();
            });
          });
          todoListEl.appendChild(li);
        });
      }

      todoInputEl.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          const text = todoInputEl.value.trim();
          if (!text) return;
          todos.unshift({ id: Date.now(), text, done: false });
          todoInputEl.value = "";
          saveAndRenderTodos();
        }
      });

      filterTabs.forEach(tab => {
        tab.addEventListener("click", () => {
          filterTabs.forEach(t => t.classList.remove("active"));
          tab.classList.add("active");
          todoFilter = tab.dataset.filter;
          saveAndRenderTodos();
        });
      });

      document.getElementById("todos-clear-done").addEventListener("click", () => {
        const hasDone = todos.some(t => t.done);
        if (!hasDone) return;
        const backup = [...todos];
        todos = todos.filter(t => !t.done);
        saveAndRenderTodos();
        showToast("Tareas completadas eliminadas", () => {
          todos = backup;
          saveAndRenderTodos();
        });
      });

      saveAndRenderTodos();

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

      const DEFAULT_RECENT = [
        { query: "bento box grid layout", engineId: "google", engineName: "Google" },
        { query: "lofi coding music", engineId: "youtube", engineName: "YouTube" },
        { query: "startpage dashboard", engineId: "github", engineName: "GitHub" },
        { query: "css grid reference", engineId: "wikipedia", engineName: "Wikipedia" }
      ];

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
          pill.textContent = eng.name;
          pill.addEventListener("click", () => {
            selectedEngineId = eng.id;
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

      function renderRecentSearches() {
        recentListEl.innerHTML = "";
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

      renderSearchEngines();
      renderRecentSearches();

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

      /* ========================================================================
         8. NOTAS DE AUDIO (BOTÓN CON INDICADOR ACTIVO Y LISTA COMPACTA)
         ======================================================================== */
      const DEFAULT_AUDIOS = [
        { id: 101, name: "Nota 01", date: "Hoy, 13:45", duration: 32, freq: 440 },
        { id: 102, name: "Idea layout", date: "Hoy, 11:20", duration: 75, freq: 523.25 },
        { id: 103, name: "Audio 3", date: "Ayer", duration: 45, freq: 392 }
      ];

      let audioNotes = store.get("audios_v2", DEFAULT_AUDIOS);
      let isRecording = false;
      let recSeconds = 0;
      let recTimer = null;
      let mediaRecorder = null;
      let audioChunks = [];
      const blobUrls = new Map();
      let activeAudioPlayer = null;
      let playingNoteId = null;

      const btnRecord = document.getElementById("btn-record");
      const recordLabel = document.getElementById("record-label");
      const audioListEl = document.getElementById("audio-list");

      function formatDuration(sec) {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m}:${String(s).padStart(2, "0")}`;
      }

      function renderAudioList() {
        store.set("audios_v2", audioNotes.map(({ id, name, date, duration, freq }) => ({ id, name, date, duration, freq })));
        audioListEl.innerHTML = "";

        if (audioNotes.length === 0) {
          audioListEl.innerHTML = '<li style="color:var(--text-muted);font-size:12px;padding:6px 2px;">Sin notas de audio</li>';
          return;
        }

        audioNotes.forEach(note => {
          const isPlaying = playingNoteId === note.id;
          const li = document.createElement("li");
          li.className = "audio-item";
          li.innerHTML = `
            <button type="button" class="audio-play-btn ${isPlaying ? "playing" : ""}" aria-label="Reproducir ${escapeHtml(note.name)}">
              ${isPlaying
                ? '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>'
                : '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>'}
            </button>
            <div class="audio-meta">
              <div class="audio-name">${escapeHtml(note.name)}</div>
              <div class="audio-date">${escapeHtml(note.date)}</div>
            </div>
            <span class="audio-dur">${formatDuration(note.duration)}</span>
          `;

          li.querySelector(".audio-play-btn").addEventListener("click", () => {
            if (activeAudioPlayer) {
              activeAudioPlayer.pause();
              activeAudioPlayer = null;
            }
            if (playingNoteId === note.id) {
              playingNoteId = null;
              renderAudioList();
              return;
            }

            playingNoteId = note.id;
            renderAudioList();

            const url = blobUrls.get(note.id);
            if (url) {
              const audio = new Audio(url);
              activeAudioPlayer = audio;
              audio.onended = () => {
                playingNoteId = null;
                activeAudioPlayer = null;
                renderAudioList();
              };
              audio.play().catch(() => {
                playingNoteId = null;
                renderAudioList();
              });
            } else {
              playChime(note.freq || 480, 0.45);
              setTimeout(() => {
                if (playingNoteId === note.id) {
                  playingNoteId = null;
                  renderAudioList();
                }
              }, 1200);
            }
          });

          audioListEl.appendChild(li);
        });
      }

      async function startRecording() {
        isRecording = true;
        recSeconds = 0;
        btnRecord.classList.add("recording");
        recordLabel.textContent = "Grabando 0:00";

        recTimer = setInterval(() => {
          recSeconds++;
          recordLabel.textContent = `Grabando ${formatDuration(recSeconds)}`;
        }, 1000);

        try {
          if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioChunks = [];
            mediaRecorder = new MediaRecorder(stream);
            mediaRecorder.ondataavailable = e => {
              if (e.data.size > 0) audioChunks.push(e.data);
            };
            mediaRecorder.onstop = () => {
              stream.getTracks().forEach(t => t.stop());
              const blob = new Blob(audioChunks, { type: "audio/webm" });
              const id = Date.now();
              blobUrls.set(id, URL.createObjectURL(blob));
              finalizeNewAudioNote(id, Math.max(1, recSeconds));
            };
            mediaRecorder.start();
          }
        } catch {
          mediaRecorder = null;
        }
      }

      function finalizeNewAudioNote(id, dur) {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, "0");
        const mm = String(now.getMinutes()).padStart(2, "0");
        const idx = audioNotes.length + 1;
        audioNotes.unshift({
          id,
          name: `Nota ${String(idx).padStart(2, "0")}`,
          date: `Hoy, ${hh}:${mm}`,
          duration: dur,
          freq: 523.25
        });
        renderAudioList();
        showToast("Nota de audio guardada");
      }

      function stopRecording() {
        isRecording = false;
        clearInterval(recTimer);
        btnRecord.classList.remove("recording");
        recordLabel.textContent = "Grabar";

        if (mediaRecorder && mediaRecorder.state !== "inactive") {
          mediaRecorder.stop();
        } else {
          finalizeNewAudioNote(Date.now(), Math.max(1, recSeconds));
        }
      }

      btnRecord.addEventListener("click", () => {
        if (!isRecording) startRecording();
        else stopRecording();
      });

      document.getElementById("audio-clear-all").addEventListener("click", () => {
        if (audioNotes.length === 0) return;
        const backup = [...audioNotes];
        audioNotes = [];
        renderAudioList();
        showToast("Notas de audio eliminadas", () => {
          audioNotes = backup;
          renderAudioList();
        });
      });

      renderAudioList();

      /* ========================================================================
         9. CALCULADORA (CON PARÉNTESIS Y POTENCIAS, SIN PORCENTAJE)
         ======================================================================== */
      const calcExprEl = document.getElementById("calc-expr");
      const calcScreenEl = document.getElementById("calc-screen");
      let calcInput = "";
      let justEvaluated = false;

      function evaluateMathExpression(expr) {
        const clean = expr.replace(/\s+/g, "");
        if (!clean || !/^[0-9+\-*/.^()]+$/.test(clean)) {
          throw new Error("Expresión inválida");
        }
        let pos = 0;

        function parseExpression() {
          let left = parseTerm();
          while (pos < clean.length && (clean[pos] === "+" || clean[pos] === "-")) {
            const op = clean[pos++];
            const right = parseTerm();
            left = op === "+" ? left + right : left - right;
          }
          return left;
        }

        function parseTerm() {
          let left = parsePower();
          while (pos < clean.length && (clean[pos] === "*" || clean[pos] === "/")) {
            const op = clean[pos++];
            const right = parsePower();
            if (op === "/") {
              if (right === 0) throw new Error("División por cero");
              left = left / right;
            } else {
              left = left * right;
            }
          }
          return left;
        }

        function parsePower() {
          let base = parseUnary();
          if (pos < clean.length && clean[pos] === "^") {
            pos++;
            const exp = parsePower();
            base = Math.pow(base, exp);
          }
          return base;
        }

        function parseUnary() {
          if (clean[pos] === "+") {
            pos++;
            return parseUnary();
          }
          if (clean[pos] === "-") {
            pos++;
            return -parseUnary();
          }
          return parsePrimary();
        }

        function parsePrimary() {
          if (clean[pos] === "(") {
            pos++;
            const val = parseExpression();
            if (clean[pos] !== ")") throw new Error("Paréntesis sin cerrar");
            pos++;
            return val;
          }
          const start = pos;
          while (pos < clean.length && /[0-9.]/.test(clean[pos])) {
            pos++;
          }
          if (start === pos) throw new Error("Token inesperado");
          const numStr = clean.slice(start, pos);
          if ((numStr.match(/\./g) || []).length > 1) throw new Error("Número inválido");
          return parseFloat(numStr);
        }

        const result = parseExpression();
        if (pos !== clean.length || !Number.isFinite(result)) {
          throw new Error("Error de sintaxis");
        }
        return Math.round(result * 1e10) / 1e10;
      }

      function updateCalcScreen() {
        calcScreenEl.textContent = calcInput || "0";
      }

      function appendCalcToken(token) {
        const isOperator = /^[+\-*/^]$/.test(token);
        if (justEvaluated) {
          if (isOperator) {
            justEvaluated = false;
          } else {
            calcInput = "";
            calcExprEl.textContent = "";
            justEvaluated = false;
          }
        }
        calcInput += token;
        updateCalcScreen();
      }

      function evaluateCalc() {
        if (!calcInput) return;
        try {
          const result = evaluateMathExpression(calcInput);
          calcExprEl.textContent = calcInput + " =";
          calcInput = String(result);
          calcScreenEl.textContent = result.toLocaleString("en-US", { maximumFractionDigits: 8 });
          justEvaluated = true;
        } catch {
          calcExprEl.textContent = calcInput;
          calcScreenEl.textContent = "Error";
          calcInput = "";
          justEvaluated = true;
        }
      }

      document.getElementById("calc-grid").addEventListener("click", e => {
        const btn = e.target.closest(".calc-btn");
        if (!btn) return;
        const action = btn.dataset.action;
        const token = btn.dataset.token;

        if (action === "clear") {
          calcInput = "";
          calcExprEl.textContent = "";
          justEvaluated = false;
          updateCalcScreen();
        } else if (action === "equals") {
          evaluateCalc();
        } else if (token) {
          appendCalcToken(token);
        }
      });

      document.addEventListener("keydown", e => {
        const tag = document.activeElement?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

        if (/^[0-9+\-*/.^()]$/.test(e.key)) {
          e.preventDefault();
          appendCalcToken(e.key);
        } else if (e.key === "Enter" || e.key === "=") {
          if (calcInput) {
            e.preventDefault();
            evaluateCalc();
          }
        } else if (e.key === "Backspace") {
          if (calcInput) {
            e.preventDefault();
            calcInput = calcInput.slice(0, -1);
            updateCalcScreen();
          }
        } else if (e.key === "Escape") {
          calcInput = "";
          calcExprEl.textContent = "";
          updateCalcScreen();
        }
      });
    })();
