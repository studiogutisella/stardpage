(() => {
  "use strict";
  const { store, showToast, copyText, playChime, escapeHtml } = window.BentoApp;

/* ========================================================================
   8. NOTAS DE AUDIO (BOTÓN CON INDICADOR ACTIVO Y LISTA COMPACTA)
   ======================================================================== */
const DEFAULT_AUDIOS = [];

let audioNotes = store.get("audios_v2", DEFAULT_AUDIOS);
let isRecording = false;
let recSeconds = 0;
let recTimer = null;
let mediaRecorder = null;
let audioChunks = [];
const blobUrls = new Map();

function openAudioDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("IndexedDB no disponible"));
    const req = indexedDB.open("bento_audio_db", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("audios")) {
        db.createObjectStore("audios", { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveAudioBlob(id, blob) {
  try {
    const db = await openAudioDB();
    const tx = db.transaction("audios", "readwrite");
    tx.objectStore("audios").put({ id, blob });
  } catch { /* Ignorar si IndexedDB está restringido */ }
}

async function deleteAudioBlob(id) {
  try {
    const db = await openAudioDB();
    const tx = db.transaction("audios", "readwrite");
    tx.objectStore("audios").delete(id);
  } catch { /* Ignorar si IndexedDB está restringido */ }
}

async function loadAllAudioBlobs() {
  try {
    const db = await openAudioDB();
    const tx = db.transaction("audios", "readonly");
    const req = tx.objectStore("audios").getAll();
    req.onsuccess = () => {
      const rows = req.result || [];
      rows.forEach(row => {
        if (row && row.id != null && row.blob) {
          blobUrls.set(row.id, URL.createObjectURL(row.blob));
        }
      });
    };
  } catch { /* Ignorar si IndexedDB está restringido */ }
}

loadAllAudioBlobs();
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
        saveAudioBlob(id, blob);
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

})();
