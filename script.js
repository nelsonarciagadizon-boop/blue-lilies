const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TAU = Math.PI * 2;

const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch {}
  }
};

const rnd = (a, b) => a + Math.random() * (b - a);

// --- Day / Night Theme ---
const root = document.documentElement;
const themeBtn = $("#theme");

function applyTheme(mode) {
  if (mode === "light" || mode === "dark") {
    root.dataset.theme = mode;
    store.set("theme", mode);
  } else {
    delete root.dataset.theme;
    store.del("theme");
  }
  const isDark =
    root.dataset.theme === "dark" ||
    (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  themeBtn.textContent = isDark ? "☀" : "☾";
  themeBtn.setAttribute("aria-label", isDark ? "Switch to day" : "Switch to night");
}

applyTheme(store.get("theme"));
themeBtn?.addEventListener("click", () => {
  const isDark =
    root.dataset.theme === "dark" ||
    (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  applyTheme(isDark ? "light" : "dark");
});

// --- Soft Web Audio Chimes & Ambient Melody ---
const soundBtn = $("#sound");
let audioCtx = null;
let chimesEnabled = false;
let melodyTimer = null;
let noteIndex = 0;

function getAudioContext() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

function playChime(freq = 523.25, duration = 1.1, volume = 0.14) {
  if (!chimesEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    harmonic.type = "triangle";
    harmonic.frequency.setValueAtTime(freq * 2, now);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    harmonic.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + duration + 0.05);
    harmonic.stop(now + duration + 0.05);
  } catch {}
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const MELODY = [659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 587.33];
const playRandomChime = () =>
  playChime(SCALE[Math.floor(Math.random() * SCALE.length)], rnd(0.85, 1.4), 0.13);

function startAmbientMelody() {
  stopAmbientMelody();
  melodyTimer = setInterval(() => {
    if (!chimesEnabled) return;
    const freq = MELODY[noteIndex % MELODY.length];
    noteIndex++;
    playChime(freq, 1.4, 0.07);
  }, 1600);
}

function stopAmbientMelody() {
  if (melodyTimer) {
    clearInterval(melodyTimer);
    melodyTimer = null;
  }
}

soundBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  chimesEnabled = !chimesEnabled;
  soundBtn.setAttribute("aria-pressed", String(chimesEnabled));
  if (chimesEnabled) {
    getAudioContext();
    playChime(659.25, 1.0, 0.15);
    setTimeout(() => playChime(783.99, 1.1, 0.15), 180);
    setTimeout(() => playChime(1046.5, 1.3, 0.15), 360);
    startAmbientMelody();
  } else {
    stopAmbientMelody();
  }
});

// --- Sky Canvas (Fireflies / Twinkles) ---
const canvas = $("#sky");
const ctx = canvas?.getContext("2d");
const stars = [];

function resizeCanvas() {
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function initStars(count = 48) {
  stars.length = 0;
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rnd(0, innerWidth),
      y: rnd(0, innerHeight * 0.85),
      r: rnd(1, 2.4),
      phase: rnd(0, TAU),
      speed: rnd(0.008, 0.022),
      vx: rnd(-0.15, 0.15),
      vy: rnd(-0.12, 0.08)
    });
  }
}

resizeCanvas();
initStars();
addEventListener("resize", () => {
  resizeCanvas();
  initStars();
});

// --- Butterflies ---
const fliesLayer = $("#flies");
const butterflies = [];

class Butterfly {
  constructor(x, y, targetX = null, targetY = null) {
    this.x = x ?? rnd(innerWidth * 0.15, innerWidth * 0.85);
    this.y = y ?? rnd(innerHeight * 0.15, innerHeight * 0.75);
    this.vx = rnd(-1.4, 1.4);
    this.vy = rnd(-1.1, 1.1);
    this.tx = targetX;
    this.ty = targetY;
    this.angle = rnd(0, TAU);
    this.hue = Math.round(rnd(-18, 22));
    this.flapDur = rnd(0.22, 0.36).toFixed(2) + "s";

    this.el = document.createElement("div");
    this.el.className = "butterfly";
    this.el.style.setProperty("--hue", `${this.hue}deg`);
    this.el.style.setProperty("--flap", this.flapDur);
    this.el.innerHTML = `
      <svg viewBox="0 0 100 84" aria-hidden="true">
        <g class="wings">
          <use href="#wing" />
          <use href="#wing" transform="translate(100 0) scale(-1 1)" />
        </g>
        <ellipse cx="50" cy="43" rx="2.2" ry="13" fill="#2b4c6f" />
        <path d="M49 30Q44 21 39 19M51 30Q56 21 61 19" fill="none" stroke="#2b4c6f" stroke-width="1.2" stroke-linecap="round" />
      </svg>
    `;
    fliesLayer?.appendChild(this.el);
    this.render();
  }

  step(t) {
    this.angle += rnd(-0.14, 0.14);

    if (this.tx !== null && this.ty !== null) {
      const dx = this.tx - this.x;
      const dy = this.ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 28) {
        this.tx = null;
        this.ty = null;
      } else {
        this.vx += (dx / dist) * 0.14;
        this.vy += (dy / dist) * 0.14;
      }
    } else {
      this.vx += Math.cos(this.angle) * 0.05;
      this.vy += Math.sin(this.angle * 1.3 + t * 0.001) * 0.05;
    }

    const pad = 40;
    if (this.x < pad) this.vx += 0.18;
    if (this.x > innerWidth - pad) this.vx -= 0.18;
    if (this.y < pad) this.vy += 0.18;
    if (this.y > innerHeight - pad) this.vy -= 0.18;

    const speed = Math.hypot(this.vx, this.vy);
    const maxSpeed = this.tx !== null ? 4.2 : 2.3;
    if (speed > maxSpeed) {
      this.vx = (this.vx / speed) * maxSpeed;
      this.vy = (this.vy / speed) * maxSpeed;
    }

    this.x += this.vx;
    this.y += this.vy;
    this.render();
  }

  render() {
    const tilt = Math.max(-28, Math.min(28, this.vx * 8));
    this.el.style.transform = `translate3d(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg)`;
  }

  destroy() {
    this.el.remove();
  }
}

function spawnButterflyBurst(x, y, count = 4) {
  for (let i = 0; i < count; i++) {
    if (butterflies.length >= 24) {
      const oldest = butterflies.shift();
      oldest?.destroy();
    }
    const angle = (TAU / count) * i + rnd(-0.3, 0.3);
    const dist = rnd(70, 170);
    butterflies.push(
      new Butterfly(
        x + rnd(-16, 16),
        y + rnd(-16, 16),
        x + Math.cos(angle) * dist,
        y + Math.sin(angle) * dist
      )
    );
  }
  playRandomChime();
}

// Initial butterflies
for (let i = 0; i < 5; i++) {
  butterflies.push(new Butterfly());
}

// --- Petals & Hearts ---
function spawnPetal(x = rnd(0, innerWidth)) {
  if (RM) return;
  const p = document.createElement("span");
  p.className = "petal";
  p.style.setProperty("--x", `${x}px`);
  p.style.setProperty("--dx", `${rnd(-90, 90)}px`);
  p.style.setProperty("--s", `${rnd(8, 15)}px`);
  p.style.setProperty("--r", `${rnd(-260, 260)}deg`);
  p.style.setProperty("--d", `${rnd(5.5, 9.5)}s`);
  document.body.appendChild(p);
  p.addEventListener("animationend", () => p.remove(), { once: true });
}

function spawnHeart(x, y, dx = rnd(-45, 45), dy = rnd(-90, -45), size = `${rnd(14, 24)}px`) {
  if (RM) return;
  const h = document.createElement("span");
  h.className = "heart";
  h.textContent = "♡";
  h.style.setProperty("--x", `${x}px`);
  h.style.setProperty("--y", `${y}px`);
  h.style.setProperty("--dx", `${dx}px`);
  h.style.setProperty("--dy", `${dy}px`);
  h.style.setProperty("--s", size);
  document.body.appendChild(h);
  h.addEventListener("animationend", () => h.remove(), { once: true });
}

setInterval(() => spawnPetal(), 1400);

// --- Heart Swirl Button ---
$("#swirl")?.addEventListener("click", (e) => {
  e.stopPropagation();
  const cx = innerWidth * 0.5;
  const cy = innerHeight * 0.42;
  const scale = Math.min(innerWidth, innerHeight) * 0.14;
  const points = 24;

  for (let i = 0; i < points; i++) {
    const a = (TAU * i) / points;
    const hx = 16 * Math.pow(Math.sin(a), 3);
    const hy = -(
      13 * Math.cos(a) -
      5 * Math.cos(2 * a) -
      2 * Math.cos(3 * a) -
      Math.cos(4 * a)
    );
    const px = cx + (hx / 16) * scale;
    const py = cy + (hy / 16) * scale;
    setTimeout(() => {
      spawnHeart(px, py, rnd(-20, 20), rnd(-55, -20), "18px");
    }, i * 35);
  }

  butterflies.forEach((b, idx) => {
    const a = (TAU * idx) / Math.max(1, butterflies.length);
    const hx = 16 * Math.pow(Math.sin(a), 3);
    const hy = -(
      13 * Math.cos(a) -
      5 * Math.cos(2 * a) -
      2 * Math.cos(3 * a) -
      Math.cos(4 * a)
    );
    b.tx = cx + (hx / 16) * scale * 1.25;
    b.ty = cy + (hy / 16) * scale * 1.25;
  });

  playChime(783.99, 1.2, 0.15);
});

// --- Side Note ---
$("#sideNote")?.addEventListener("click", (e) => {
  e.stopPropagation();
  const rect = e.currentTarget.getBoundingClientRect();
  spawnButterflyBurst(rect.right, rect.top + rect.height / 2, 5);
  spawnHeart(rect.left + rect.width / 2, rect.top, 0, -60, "20px");
});

// --- Bouquet Subtle Parallax ---
const bouquet = $("#bouquet");
addEventListener("pointermove", (e) => {
  if (RM || !bouquet) return;
  const nx = (e.clientX / innerWidth - 0.5) * -14;
  const ny = (e.clientY / innerHeight - 0.5) * -8;
  bouquet.style.setProperty("--px", `${nx.toFixed(1)}px`);
  bouquet.style.setProperty("--py", `${ny.toFixed(1)}px`);
});

// --- Tap Anywhere for Butterflies & Tip Dismiss ---
const tip = $("#tip");
document.addEventListener("click", (e) => {
  if (e.target.closest("button, dialog, .envelope, .side-note")) return;
  tip?.classList.add("gone");
  spawnButterflyBurst(e.clientX, e.clientY, 3);
  spawnPetal(e.clientX);
});

// --- Letter Dialog, Date & Reply Box ---
const envelope = $("#envelope");
const dialog = $("#letter");
const dateEl = $("#date");
const replyInput = $("#replyInput");
const replyStatus = $("#replyStatus");
const copyReplyBtn = $("#copyReplyBtn");

if (dateEl) {
  dateEl.textContent = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

const savedReply = store.get("rozzie_reply_text");
if (savedReply && replyInput) {
  replyInput.value = savedReply;
}

replyInput?.addEventListener("input", () => {
  store.set("rozzie_reply_text", replyInput.value);
  if (replyStatus) replyStatus.textContent = "Saved in browser ✓";
});

copyReplyBtn?.addEventListener("click", async () => {
  const text = replyInput?.value.trim();
  if (!text) {
    if (replyStatus) replyStatus.textContent = "Write a message first ✦";
    replyInput?.focus();
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    if (replyStatus) replyStatus.textContent = "Copied! Paste it in chat to send ♡";
    playChime(880.0, 0.9, 0.14);
  } catch {
    replyInput?.select();
    document.execCommand("copy");
    if (replyStatus) replyStatus.textContent = "Copied! Paste it in chat to send ♡";
  }
});

envelope?.addEventListener("click", (e) => {
  e.stopPropagation();
  envelope.classList.add("open");
  playChime(587.33, 0.95, 0.14);
  setTimeout(() => {
    if (dialog && !dialog.open) dialog.showModal();
  }, 360);
});

dialog?.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});

dialog?.addEventListener("close", () => {
  envelope?.classList.remove("open");
});

// --- Animation Loop ---
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(40, now - lastTime);
  lastTime = now;

  if (ctx) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const s of stars) {
      s.phase += s.speed * dt * 0.06;
      s.x = (s.x + s.vx * dt * 0.06 + innerWidth) % innerWidth;
      s.y = (s.y + s.vy * dt * 0.06 + innerHeight) % innerHeight;
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fillStyle = `rgba(180, 220, 255, ${alpha.toFixed(3)})`;
      ctx.fill();
    }
  }

  if (!RM) {
    for (const b of butterflies) b.step(now);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);