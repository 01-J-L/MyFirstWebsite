// Mochi's Fact Café
// Facts come out of a shuffled "deck" so you never get a repeat
// until you've heard everything Mochi knows.

const $ = id => document.getElementById(id);

const ui = {
  bubble: $("bubble"), tag: $("tag"), fact: $("fact"), note: $("note"),
  mochi: $("mochi"), mochiBtn: $("mochiBtn"),
  newBtn: $("newBtn"), copyBtn: $("copyBtn"),
  menuBtn: $("menuBtn"), menu: $("menu"),
  seen: $("seenCount"), total: $("totalCount"), jar: $("jarFill"),
  playBtn: $("playBtn"), prevBtn: $("prevBtn"), nextTrackBtn: $("nextTrackBtn"),
  trackName: $("trackName"), eq: $("eq"),
  breakBtn: $("breakBtn"), breakScreen: $("breakScreen"), closeBreak: $("closeBreak"),
  breathCircle: $("breathCircle"), breathWord: $("breathWord"),
  toast: $("toast"),
};

let category = "all";
let deck = [];
let current = null;
const seen = new Set();

/* ---------- facts ---------- */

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
    .filter(f => category === "all" || f.cat === category);
  deck = shuffle(pool);
  // avoid the same fact twice in a row when the deck restarts
  if (current && deck.length > 1 && deck[deck.length - 1].id === current.id) {
    deck.unshift(deck.pop());
  }
}

function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function nextFact() {
  if (deck.length === 0) refillDeck();
  current = deck.pop();
  seen.add(current.id);

  ui.tag.textContent = current.cat;
  ui.fact.textContent = current.text;
  ui.note.textContent = current.note;

  replay(ui.bubble, "pop");
  replay(ui.mochi, "hop");
  updateJar();
}

function updateJar() {
  ui.seen.textContent = seen.size;
  ui.total.textContent = FACTS.length;
  ui.jar.style.width = (seen.size / FACTS.length) * 100 + "%";
  if (seen.size === FACTS.length) toast("you collected every fact! ♡");
}

/* ---------- menu ---------- */

function buildMenu() {
  const cats = ["all", ...new Set(FACTS.map(f => f.cat))];
  cats.forEach(cat => {
    const count = cat === "all" ? FACTS.length : FACTS.filter(f => f.cat === cat).length;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.innerHTML = `<span>${cat}</span><span>${count}</span>`;
    btn.setAttribute("aria-pressed", cat === category);
    btn.addEventListener("click", () => {
      category = cat;
      ui.menu.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === btn));
      deck = [];
      closeMenu();
      nextFact();
    });
    ui.menu.appendChild(btn);
  });
}

function openMenu() {
  ui.menu.hidden = false;
  ui.menuBtn.setAttribute("aria-expanded", "true");
}
function closeMenu() {
  ui.menu.hidden = true;
  ui.menuBtn.setAttribute("aria-expanded", "false");
}

ui.menuBtn.addEventListener("click", () => (ui.menu.hidden ? openMenu() : closeMenu()));
document.addEventListener("click", e => {
  if (!e.target.closest(".menu-wrap")) closeMenu();
});

/* ---------- copy + toast ---------- */

let toastTimer;
function toast(msg) {
  ui.toast.textContent = msg;
  ui.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove("show"), 2000);
}

ui.copyBtn.addEventListener("click", async () => {
  if (!current) return;
  try {
    await navigator.clipboard.writeText(`Mochi says: ${current.text} #MyFirstWebsite`);
    toast("copied! go share it ♡");
  } catch {
    toast("couldn't copy, sorry!");
  }
});

/* ---------- radio ---------- */

ui.playBtn.addEventListener("click", () => {
  const on = Radio.toggle();
  ui.playBtn.innerHTML = on ? "&#10074;&#10074;" : "&#9654;";
  ui.playBtn.setAttribute("aria-label", on ? "Pause music" : "Play music");
  ui.eq.classList.toggle("on", on);
});
ui.nextTrackBtn.addEventListener("click", () => (ui.trackName.textContent = Radio.next()));
ui.prevBtn.addEventListener("click", () => (ui.trackName.textContent = Radio.prev()));

/* ---------- break mode ---------- */

let breathTimer;
function startBreathing() {
  const steps = [["in", true], ["hold", true], ["out", false]];
  let i = 0;
  const tick = () => {
    const [word, big] = steps[i % steps.length];
    ui.breathWord.textContent = word;
    ui.breathCircle.classList.toggle("big", big);
    i++;
  };
  tick();
  breathTimer = setInterval(tick, 4000);
}

function openBreak() {
  ui.breakScreen.hidden = false;
  ui.closeBreak.focus();
  startBreathing();
}
function closeBreak() {
  ui.breakScreen.hidden = true;
  clearInterval(breathTimer);
  ui.breathCircle.classList.remove("big");
  ui.breakBtn.focus();
}

ui.breakBtn.addEventListener("click", openBreak);
ui.closeBreak.addEventListener("click", closeBreak);

/* ---------- inputs ---------- */

ui.mochiBtn.addEventListener("click", nextFact);
ui.newBtn.addEventListener("click", nextFact);

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    if (!ui.breakScreen.hidden) closeBreak();
    closeMenu();
  }
  const typing = ["BUTTON", "INPUT", "TEXTAREA"].includes(e.target.tagName);
  if (e.code === "Space" && !typing && ui.breakScreen.hidden) {
    e.preventDefault();
    nextFact();
  }
});

buildMenu();
updateJar();
