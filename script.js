// Fact-O-Matic
// Turn the crank -> the globe shakes -> a capsule drops -> the slip opens.
// Facts come out of a shuffled deck, so no repeats until you've seen them all.

const $ = id => document.getElementById(id);

const ui = {
  globe: $("globe"), capsules: $("capsules"), crank: $("crank"), drop: $("drop"),
  slip: $("slip"), slipCat: $("slipCat"), slipNo: $("slipNo"),
  slipFact: $("slipFact"), slipNote: $("slipNote"),
  copyBtn: $("copyBtn"), flavors: $("flavors"), shelf: $("shelf"),
  seen: $("seenCount"), total: $("totalCount"), toast: $("toast"),
};

const colorOf = cat => `var(--${cat})`;
const CATS = [...new Set(FACTS.map(f => f.cat))];

let flavor = "all";
let deck = [];
let current = null;
let turns = 0;
let busy = false;
const seen = new Set();

/* ---------- the pile of capsules in the globe ---------- */

// rows of [y, how many], from the bottom of the globe up
const PILE = [[196, 4], [164, 5], [132, 5], [100, 4], [70, 2]];

function fillGlobe() {
  ui.capsules.innerHTML = "";
  PILE.forEach(([y, n]) => {
    const rowWidth = n * 44;
    const start = (250 - rowWidth) / 2;
    for (let i = 0; i < n; i++) {
      const cap = document.createElement("span");
      cap.className = "cap";
      cap.style.setProperty("--c", colorOf(CATS[Math.floor(Math.random() * CATS.length)]));
      cap.style.left = start + i * 44 + "px";
      cap.style.top = y + "px";
      cap.style.transform = `rotate(${Math.random() * 360}deg)`;
      ui.capsules.appendChild(cap);
    }
  });
}

function jumbleGlobe() {
  ui.capsules.querySelectorAll(".cap").forEach(cap => {
    const dx = (Math.random() - 0.5) * 10;
    const dy = (Math.random() - 0.5) * 8;
    cap.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.random() * 360}deg)`;
  });
}

/* ---------- deck ---------- */

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function refillDeck() {
  const pool = FACTS
    .map((f, id) => ({ ...f, id }))
    .filter(f => flavor === "all" || f.cat === flavor);
  deck = shuffle(pool);
  if (current && deck.length > 1 && deck[deck.length - 1].id === current.id) {
    deck.unshift(deck.pop());
  }
}

/* ---------- a tiny mechanical "clack" ---------- */

let audio;
function clack() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime;
    [0, 0.12, 0.24].forEach((offset, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "square";
      osc.frequency.value = 180 - i * 30;
      gain.gain.setValueAtTime(0.05, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.06);
      osc.connect(gain).connect(audio.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.07);
    });
  } catch {
    // no sound? no problem
  }
}

/* ---------- turning the crank ---------- */

function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function turnCrank() {
  if (busy) return;
  busy = true;
  ui.crank.disabled = true;

  if (deck.length === 0) refillDeck();
  current = deck.pop();

  turns++;
  ui.crank.style.transform = `rotate(${turns * 360}deg)`;
  replay(ui.globe, "shake");
  jumbleGlobe();
  clack();

  // capsule falls once the crank is most of the way round
  setTimeout(() => {
    ui.drop.style.setProperty("--c", colorOf(current.cat));
    replay(ui.drop, "fall");
  }, 450);

  // then the slip pops open
  setTimeout(() => {
    openSlip(current);
    busy = false;
    ui.crank.disabled = false;
    ui.crank.focus();
  }, 900);
}

function openSlip(fact) {
  ui.slip.style.setProperty("--slip", colorOf(fact.cat));
  ui.slipCat.textContent = fact.cat;
  ui.slipNo.textContent = String(fact.id + 1).padStart(2, "0");
  ui.slipFact.textContent = fact.text;
  ui.slipNote.textContent = fact.note;
  replay(ui.slip, "open");

  if (!seen.has(fact.id)) {
    seen.add(fact.id);
    const slot = ui.shelf.children[fact.id];
    slot.classList.add("got");
    slot.style.setProperty("--c", colorOf(fact.cat));
    slot.title = fact.text;
    updateCount();
    if (seen.size === FACTS.length) toast("full collection! you emptied the machine ♡");
  }
}

/* ---------- flavors + shelf ---------- */

function buildFlavors() {
  ["all", ...CATS].forEach(cat => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "flavor";
    btn.setAttribute("aria-pressed", cat === flavor);
    const dot = cat === "all"
      ? "conic-gradient(var(--animals), var(--space), var(--history), var(--food), var(--science), var(--words), var(--animals))"
      : colorOf(cat);
    btn.innerHTML = `<span class="dot" style="--c:${dot}"></span>${cat}`;
    btn.addEventListener("click", () => {
      flavor = cat;
      ui.flavors.querySelectorAll(".flavor").forEach(b => b.setAttribute("aria-pressed", b === btn));
      deck = [];
      toast(cat === "all" ? "mixed flavors loaded" : `${cat} capsules loaded`);
    });
    ui.flavors.appendChild(btn);
  });
}

function buildShelf() {
  FACTS.forEach(() => {
    const slot = document.createElement("span");
    slot.className = "slot";
    ui.shelf.appendChild(slot);
  });
  updateCount();
}

function updateCount() {
  ui.seen.textContent = seen.size;
  ui.total.textContent = FACTS.length;
}

/* ---------- copy + toast ---------- */

let toastTimer;
function toast(msg) {
  ui.toast.textContent = msg;
  ui.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove("show"), 1800);
}

ui.copyBtn.addEventListener("click", async () => {
  if (!current) return toast("turn the heart first ♡");
  try {
    await navigator.clipboard.writeText(`Fact-O-Matic says: ${current.text} #MyFirstWebsite`);
    toast("copied! ♡");
  } catch {
    toast("couldn't copy, sorry");
  }
});

/* ---------- go ---------- */

ui.crank.addEventListener("click", turnCrank);

document.addEventListener("keydown", e => {
  const onButton = ["BUTTON", "INPUT", "TEXTAREA"].includes(e.target.tagName) && e.target !== ui.crank;
  if (e.code === "Space" && !onButton) {
    e.preventDefault();
    turnCrank();
  }
});

fillGlobe();
buildFlavors();
buildShelf();
