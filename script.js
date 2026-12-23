// The Fact Drawer
// Shuffles the facts like a deck so you never see a repeat
// until you've gone through the whole pile.

const el = {
  card: document.getElementById("card"),
  stamp: document.getElementById("stamp"),
  factNo: document.getElementById("factNo"),
  fact: document.getElementById("fact"),
  source: document.getElementById("source"),
  next: document.getElementById("nextBtn"),
  copy: document.getElementById("copyBtn"),
  filters: document.getElementById("filters"),
  seen: document.getElementById("seenCount"),
  total: document.getElementById("totalCount"),
  bar: document.getElementById("barFill"),
  issue: document.getElementById("issue"),
  toast: document.getElementById("toast"),
};

let category = "all";
let deck = [];
let current = null;
const seen = new Set();

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pool() {
  return FACTS
    .map((f, i) => ({ ...f, id: i }))
    .filter(f => category === "all" || f.cat === category);
}

function refillDeck() {
  deck = shuffle(pool());
  // don't start a fresh deck with the card we just showed
  if (current && deck.length > 1 && deck[deck.length - 1].id === current.id) {
    deck.unshift(deck.pop());
  }
}

function showNext() {
  if (deck.length === 0) refillDeck();
  current = deck.pop();
  seen.add(current.id);

  el.stamp.textContent = current.cat;
  el.factNo.textContent = String(current.id + 1).padStart(2, "0");
  el.fact.textContent = current.text;
  el.source.textContent = current.note;

  // restart the little "pull" animation
  el.card.classList.remove("swap");
  void el.card.offsetWidth;
  el.card.classList.add("swap");

  updateTally();
}

function updateTally() {
  el.seen.textContent = seen.size;
  el.total.textContent = FACTS.length;
  el.bar.style.width = (seen.size / FACTS.length) * 100 + "%";
}

function buildFilters() {
  const cats = ["all", ...new Set(FACTS.map(f => f.cat))];
  cats.forEach(cat => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.textContent = cat;
    btn.setAttribute("aria-pressed", cat === category);
    btn.addEventListener("click", () => {
      category = cat;
      el.filters.querySelectorAll(".chip").forEach(c =>
        c.setAttribute("aria-pressed", c === btn)
      );
      deck = [];
      showNext();
    });
    el.filters.appendChild(btn);
  });
}

let toastTimer;
function toast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove("show"), 1800);
}

async function copyFact() {
  if (!current) return;
  const text = `Did you know? ${current.text} #MyFirstWebsite`;
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied to clipboard");
  } catch {
    toast("Couldn't copy — try selecting the text");
  }
}

el.next.addEventListener("click", showNext);
el.copy.addEventListener("click", copyFact);

document.addEventListener("keydown", e => {
  // space = next card, but leave buttons/inputs alone
  if (e.code === "Space" && !["BUTTON", "INPUT", "TEXTAREA"].includes(e.target.tagName)) {
    e.preventDefault();
    showNext();
  }
});

// a new "issue number" each day, just for fun
el.issue.textContent = Math.floor(Date.now() / 86400000) % 1000;

buildFilters();
showNext();
