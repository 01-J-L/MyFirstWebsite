// Abot-Kamay
// For kids and families with a parent working abroad:
// what time is it there, is it a good time to call, leave a message,
// and count the days until they come home.
// Everything is saved in localStorage, nothing leaves the device.

const $ = id => document.getElementById(id);
const HOME_TZ = "Asia/Manila";

const CITIES = [
  ["Dubai, UAE", "Asia/Dubai", "AE"],
  ["Abu Dhabi, UAE", "Asia/Dubai", "AE"],
  ["Riyadh, Saudi Arabia", "Asia/Riyadh", "SA"],
  ["Jeddah, Saudi Arabia", "Asia/Riyadh", "SA"],
  ["Doha, Qatar", "Asia/Qatar", "QA"],
  ["Kuwait City, Kuwait", "Asia/Kuwait", "KW"],
  ["Hong Kong", "Asia/Hong_Kong", "HK"],
  ["Singapore", "Asia/Singapore", "SG"],
  ["Taipei, Taiwan", "Asia/Taipei", "TW"],
  ["Tokyo, Japan", "Asia/Tokyo", "JP"],
  ["Seoul, South Korea", "Asia/Seoul", "KR"],
  ["Sydney, Australia", "Australia/Sydney", "AU"],
  ["London, UK", "Europe/London", "UK"],
  ["Rome, Italy", "Europe/Rome", "IT"],
  ["Toronto, Canada", "America/Toronto", "CA"],
  ["Los Angeles, USA", "America/Los_Angeles", "US"],
  ["New York, USA", "America/New_York", "US"],
];

const QUICK = ["Kumain ka na ba?", "Miss na kita!", "Mahal kita ♡", "Ingat ka palagi", "Pumasa ako sa quiz!", "Good night po", "Kailan ka uuwi?"];

const store = {
  get: (k, fallback) => {
    try { return JSON.parse(localStorage.getItem("abot:" + k)) ?? fallback; }
    catch { return fallback; }
  },
  set: (k, v) => {
    try { localStorage.setItem("abot:" + k, JSON.stringify(v)); return true; }
    catch { toast("Puno na ang storage. Burahin muna ang ilang voice note."); return false; }
  },
};

/* ---------- time helpers ---------- */

// minutes ahead of UTC for a time zone at a given moment
function offsetMinutes(tz, date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(date).map(p => [p.type, p.value])
  );
  const asUTC = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return Math.round((asUTC - date.getTime()) / 60000);
}

function hourIn(tz, date = new Date()) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(date).split(":").map(Number);
  return h + m / 60;
}

const fmtTime = (tz, date = new Date()) =>
  new Intl.DateTimeFormat("en-PH", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(date);

const fmtDay = (tz, date = new Date()) =>
  new Intl.DateTimeFormat("fil-PH", { timeZone: tz, weekday: "long", month: "long", day: "numeric" }).format(date);

const toHours = hhmm => { const [h, m] = hhmm.split(":").map(Number); return h + m / 60; };

function hourLabel(h) {
  h = ((h % 24) + 24) % 24;
  const hr = Math.floor(h), min = Math.round((h - hr) * 60);
  const suffix = hr < 12 ? "AM" : "PM";
  return `${hr % 12 || 12}:${String(min).padStart(2, "0")} ${suffix}`;
}

// is hour h inside [start, end)? works for night shifts that cross midnight too
const between = (h, start, end) => start <= end ? h >= start && h < end : h >= start || h < end;

/* ---------- state ---------- */

const ui = {
  who: $("who"), city: $("city"), workStart: $("workStart"), workEnd: $("workEnd"),
  homeCard: $("homeCard"), homeTime: $("homeTime"), homeDay: $("homeDay"),
  awayCard: $("awayCard"), awayTime: $("awayTime"), awayDay: $("awayDay"),
  awayPlace: $("awayPlace"), awayStamp: $("awayStamp"), diff: $("diff"),
  status: $("status"), statusMark: $("statusMark"), statusTitle: $("statusTitle"),
  statusText: $("statusText"), bestTime: $("bestTime"),
  quick: $("quick"), msg: $("msg"), recBtn: $("recBtn"), recInfo: $("recInfo"),
  saveBtn: $("saveBtn"), preview: $("preview"), notes: $("notes"), empty: $("empty"),
  noteCount: $("noteCount"), homeDate: $("homeDate"), days: $("days"),
  daysLabel: $("daysLabel"), sleeps: $("sleeps"), toast: $("toast"),
};

const settings = Object.assign(
  { who: "Mama", city: 0, workStart: "08:00", workEnd: "17:00", homeDate: "" },
  store.get("settings", {})
);
let notes = store.get("notes", []);

function saveSettings() { store.set("settings", settings); }

/* ---------- clocks + "can I call?" ---------- */

function render() {
  const now = new Date();
  const [cityName, tz, code] = CITIES[settings.city] || CITIES[0];
  const who = settings.who.trim() || "Mama";

  document.querySelectorAll(".who-name").forEach(el => (el.textContent = who));
  ui.homeTime.textContent = fmtTime(HOME_TZ, now);
  ui.homeDay.textContent = fmtDay(HOME_TZ, now);
  ui.awayTime.textContent = fmtTime(tz, now);
  ui.awayDay.textContent = fmtDay(tz, now);
  ui.awayPlace.textContent = `Kay ${who} sa ${cityName.split(",")[0]}`;
  ui.awayStamp.textContent = code;

  const homeH = hourIn(HOME_TZ, now), awayH = hourIn(tz, now);
  ui.homeCard.classList.toggle("night", homeH >= 18 || homeH < 6);
  ui.awayCard.classList.toggle("night", awayH >= 18 || awayH < 6);

  const gap = (offsetMinutes(HOME_TZ, now) - offsetMinutes(tz, now)) / 60;
  ui.diff.textContent = gap === 0
    ? "parehong oras!"
    : `${Math.abs(gap)} oras na ${gap > 0 ? "mas maaga" : "mas late"} sa kanila`;

  // what is the parent doing right now?
  const ws = toHours(settings.workStart), we = toHours(settings.workEnd);
  let state, mark, title, text;
  if (between(awayH, 22, 6)) {
    state = "sleep"; mark = "tulog<br>na";
    title = `Tulog na si ${who} 🌙`;
    text = "Hayaan muna siyang magpahinga. Mag-iwan ng liham, mababasa niya paggising.";
  } else if (between(awayH, ws, we)) {
    state = "work"; mark = "nasa<br>trabaho";
    title = `Nasa trabaho pa si ${who}`;
    text = `Matatapos siya ng ${hourLabel(we)} oras doon. Pwede ka munang mag-record ng voice note.`;
  } else {
    state = "free"; mark = "pwede<br>na!";
    title = `Pwede nang tumawag kay ${who}! 📞`;
    text = "Malamang free siya ngayon. Tawag na, o mag-chat!";
  }
  ui.status.className = "status " + state;
  ui.statusMark.innerHTML = mark;
  ui.statusTitle.textContent = title;
  ui.statusText.textContent = text;

  // best window: after work until 10 PM their time, shown in Philippine time
  const freeStart = we, freeEnd = 22;
  if (between(freeStart, 6, 22)) {
    ui.bestTime.textContent = `Pinakamagandang oras tumawag: ${hourLabel(freeStart + gap)} – ${hourLabel(freeEnd + gap)} (oras dito sa Pinas)`;
  } else {
    ui.bestTime.textContent = "";
  }
}

/* ---------- setup ---------- */

CITIES.forEach(([name], i) => ui.city.add(new Option(name, i)));
ui.who.value = settings.who;
ui.city.value = settings.city;
ui.workStart.value = settings.workStart;
ui.workEnd.value = settings.workEnd;
ui.homeDate.value = settings.homeDate;

ui.who.addEventListener("input", () => { settings.who = ui.who.value; saveSettings(); render(); });
ui.city.addEventListener("change", () => { settings.city = Number(ui.city.value); saveSettings(); render(); });
[ui.workStart, ui.workEnd].forEach(el => el.addEventListener("change", () => {
  settings.workStart = ui.workStart.value || "08:00";
  settings.workEnd = ui.workEnd.value || "17:00";
  saveSettings(); render();
}));

/* ---------- quick words ---------- */

QUICK.forEach(text => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "chip";
  b.textContent = text;
  b.addEventListener("click", () => {
    const cur = ui.msg.value.trim();
    ui.msg.value = cur ? `${cur} ${text}` : text;
    ui.msg.focus();
  });
  ui.quick.appendChild(b);
});

/* ---------- voice notes ---------- */

let recorder = null, chunks = [], voiceData = null, recTimer = null;
const MAX_SECONDS = 30;

ui.recBtn.addEventListener("click", async () => {
  if (recorder && recorder.state === "recording") return recorder.stop();
  if (!navigator.mediaDevices || !window.MediaRecorder) return toast("Hindi supported ng browser na ito ang voice note.");

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream);
    chunks = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      clearInterval(recTimer);
      ui.recBtn.classList.remove("recording");
      ui.recBtn.textContent = "● Voice note";
      const blob = new Blob(chunks, { type: recorder.mimeType });
      const reader = new FileReader();
      reader.onload = () => {
        voiceData = reader.result;
        ui.preview.src = voiceData;
        ui.preview.hidden = false;
        ui.recInfo.textContent = "May voice note na ✓";
      };
      reader.readAsDataURL(blob);
    };
    recorder.start();
    let secs = 0;
    ui.recBtn.classList.add("recording");
    ui.recBtn.textContent = "■ Stop";
    ui.recInfo.textContent = `Nagre-record... 0/${MAX_SECONDS}s`;
    recTimer = setInterval(() => {
      secs++;
      ui.recInfo.textContent = `Nagre-record... ${secs}/${MAX_SECONDS}s`;
      if (secs >= MAX_SECONDS) recorder.stop();
    }, 1000);
  } catch {
    toast("Kailangan ng permiso sa mic para mag-record.");
  }
});

/* ---------- letters ---------- */

function renderNotes(newId) {
  ui.notes.innerHTML = "";
  notes.forEach(n => {
    const li = document.createElement("li");
    li.className = "envelope" + (n.id === newId ? " new" : "");

    const when = new Date(n.at).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    li.innerHTML = `<p class="env-meta">Para kay ${escapeHTML(n.to)} · ${when}</p>`;
    if (n.text) {
      const p = document.createElement("p");
      p.className = "env-text";
      p.textContent = n.text;
      li.appendChild(p);
    }
    if (n.voice) {
      const a = document.createElement("audio");
      a.controls = true;
      a.src = n.voice;
      li.appendChild(a);
    }
    const actions = document.createElement("div");
    actions.className = "env-actions";
    if (n.text) actions.appendChild(action("Ipadala", () => send(n)));
    if (n.voice) actions.appendChild(action("I-download", () => download(n)));
    const del = action("Burahin", () => remove(n.id));
    del.classList.add("del");
    actions.appendChild(del);
    li.appendChild(actions);
    ui.notes.appendChild(li);
  });
  ui.noteCount.textContent = notes.length;
  ui.empty.hidden = notes.length > 0;
}

function action(label, fn) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.addEventListener("click", fn);
  return b;
}

const escapeHTML = s => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

ui.saveBtn.addEventListener("click", () => {
  const text = ui.msg.value.trim();
  if (!text && !voiceData) return toast("Sumulat o mag-record muna ✎");

  const note = { id: Date.now(), to: settings.who.trim() || "Mama", text, voice: voiceData, at: Date.now() };
  notes.unshift(note);
  if (!store.set("notes", notes)) { notes.shift(); return; }

  ui.msg.value = "";
  voiceData = null;
  ui.preview.hidden = true;
  ui.preview.removeAttribute("src");
  ui.recInfo.textContent = "";
  renderNotes(note.id);
  toast("Naipon na sa sobre ✉");
});

async function send(n) {
  const text = `${n.text}\n\n— galing sa Abot-Kamay ♡`;
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch { /* cancelled */ return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast("Na-copy! I-paste sa Messenger o Viber.");
  } catch {
    toast("Hindi ma-copy, pasensya na.");
  }
}

function download(n) {
  const a = document.createElement("a");
  a.href = n.voice;
  a.download = `voice-note-para-kay-${n.to}.webm`;
  a.click();
}

function remove(id) {
  if (!confirm("Burahin ang liham na ito?")) return;
  notes = notes.filter(n => n.id !== id);
  store.set("notes", notes);
  renderNotes();
}

/* ---------- homecoming countdown ---------- */

function renderCountdown() {
  if (!settings.homeDate) {
    ui.days.textContent = "—";
    ui.daysLabel.textContent = "pumili ng petsa";
    ui.sleeps.textContent = "";
    return;
  }
  // count calendar days in Philippine time
  const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: HOME_TZ }));
  const target = new Date(settings.homeDate);
  const days = Math.round((target - today) / 86400000);
  const who = settings.who.trim() || "Mama";

  if (days > 0) {
    ui.days.textContent = days;
    ui.daysLabel.textContent = "araw na lang!";
    ui.sleeps.textContent = `${days} tulog pa bago makauwi si ${who}.`;
  } else if (days === 0) {
    ui.days.textContent = "🎉";
    ui.daysLabel.textContent = "Ngayon na ang uwi!";
    ui.sleeps.textContent = `Welcome home, ${who}!`;
  } else {
    ui.days.textContent = "♡";
    ui.daysLabel.textContent = "nakauwi na!";
    ui.sleeps.textContent = "Pumili ng bagong petsa para sa susunod na uwi.";
  }
}

ui.homeDate.addEventListener("change", () => {
  settings.homeDate = ui.homeDate.value;
  saveSettings();
  renderCountdown();
});

/* ---------- toast ---------- */

let toastTimer;
function toast(msg) {
  ui.toast.textContent = msg;
  ui.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove("show"), 2200);
}

/* ---------- go ---------- */

render();
renderNotes();
renderCountdown();
setInterval(render, 15000);
