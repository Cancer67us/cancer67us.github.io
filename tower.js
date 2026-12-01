/*
 * tower.js: an ASCII cell tower at night, sized to the left column.
 * Narrow X-braced lattice painted in red/white bands, a crown of antenna whips
 * with a red beacon, panel antennas, side lights and a dish. It rises from the
 * bottom edge into a starry sky. A climber goes up the left leg as you scroll.
 */
(() => {
  "use strict";

  const pre = document.getElementById("tower");
  if (!pre) return;
  const col = pre.parentElement;
  const altEl = document.getElementById("status-alt");
  const TOWER_M = 186; // pretend height of the tower in metres

  let W = 0, H = 0;
  let baseChars = [], baseCls = [];
  let path = [];
  let lastKey = "";

  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function measureChar() {
    const probe = document.createElement("span");
    probe.textContent = "M".repeat(20);
    probe.style.visibility = "hidden";
    pre.appendChild(probe);
    const r = probe.getBoundingClientRect();
    probe.remove();
    const lh = parseFloat(getComputedStyle(pre).lineHeight) || 14;
    return { cw: r.width / 20 || 7.2, ch: lh };
  }

  function build() {
    const rect = col.getBoundingClientRect();
    const { cw, ch } = measureChar();
        W = Math.max(24, Math.floor((rect.width - 4) / cw));
    H = Math.max(24, Math.ceil(rect.height / ch) + 1); // overflow is clipped, so the tower runs off the bottom

    const chars = Array.from({ length: H }, () => Array(W).fill(" "));
    const cls = Array.from({ length: H }, () => Array(W).fill(""));
    const put = (x, y, c, k = "") => {
      x = Math.round(x);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      chars[y][x] = c;
      cls[y][x] = k;
    };

    const cx = Math.floor(W / 2);
    const crownY = Math.max(9, Math.round(H * 0.3));   // antenna platform row
    const top = crownY + 1;                             // first lattice row
    const bottom = H - 1;                               // runs off the bottom edge
    const ht = 3;                                       // half width at the top
    const hb = Math.max(4, Math.min(6, Math.round(W * 0.07))); // half width at the bottom edge
    const halfWidth = (y) => ht + (hb - ht) * ((y - top) / Math.max(1, bottom - top));
    const L = (y) => cx - Math.round(halfWidth(y));
    const R = (y) => cx + Math.round(halfWidth(y));

    // Paint bands, red at the top like the real thing.
    const bandH = Math.max(6, Math.round((bottom - top) / 6));
    const paint = (y) => (Math.floor((y - top) / bandH) % 2 === 0 ? "tr" : "tw");

    // --- lattice: legs + X-bracing, one X per section
    for (let y = top; y <= bottom; y++) {
      const l = L(y), r = R(y);
      const pl = y > top ? L(y - 1) : l, pr = y > top ? R(y - 1) : r;
      const k = paint(y);
      put(l, y, l < pl ? "/" : "|", k + " leg");
      put(r, y, r > pr ? "\\" : "|", k + " leg");
    }
    let y0 = top;
    while (y0 < bottom) {
      const inner = R(y0) - L(y0) - 1;
      const h = inner + 1;
      for (let x = L(y0) + 1; x < R(y0); x++) put(x, y0, "-", paint(y0));
      for (let k = 1; k < h && y0 + k <= bottom; k++) {
        const y = y0 + k, l = L(y), r = R(y);
        const a = l + k, b = r - k;
        if (a === b) put(a, y, "X", paint(y));
        else {
          if (a > l && a < r) put(a, y, "\\", paint(y));
          if (b > l && b < r) put(b, y, "/", paint(y));
        }
      }
      y0 += h;
    }

    // --- crown: platform, railing, whip antennas, beacon
    const pL = L(top) - 2, pR = R(top) + 2;
    for (let x = pL; x <= pR; x++) put(x, crownY, "=", "tr");
    put(pL, crownY - 1, "|", "tr"); put(pR, crownY - 1, "|", "tr");
    for (let x = pL + 1; x < pR; x++) put(x, crownY - 1, "_", "tr");
    // a few thin whips of different heights, like the photo
    const whips = [[pL, 3], [pL + 3, 5], [cx + 1, 4], [pR - 2, 6], [pR, 2]];
    for (const [x, h] of whips) {
      for (let y = crownY - 2; y >= crownY - 1 - h; y--) put(x, y, "|", "whip");
    }
    put(cx, crownY - 1, "*", "r");

    // panel antennas just under the crown, both sides
    for (let y = top + 1; y <= top + 3; y++) { put(L(y) - 1, y, "[", "tw"); put(R(y) + 1, y, "]", "tw"); }
    // a second cluster on the left with a long thin antenna hanging below it
    const p2 = top + 7;
    for (let y = p2; y <= p2 + 2; y++) put(L(y) - 1, y, "[", "tw");
    for (let y = p2 + 3; y <= p2 + 9 && y < H; y++) put(L(y) - 2, y, "|", "whip");
    for (let y = p2 + 1; y <= p2 + 4; y++) put(R(y) + 1, y, "]", "tw");

    // side lights about halfway down
    const midY = Math.min(H - 6, top + Math.round((bottom - top) * 0.5));
    put(L(midY) - 2, midY, "o", "r2");
    put(R(midY) + 2, midY - 1, "o", "r");

    // equipment box and a dish low on the right
    const lowY = Math.min(H - 3, top + Math.round((bottom - top) * 0.8));
    "[=]".split("").forEach((c, i) => put(R(lowY) + 1 + i, lowY, c, "tr"));
    "(o".split("").forEach((c, i) => put(R(lowY) + 1 + i, lowY + 2, c, "tw"));

    // --- stars, denser up high, never on or right next to the tower
    const srand = rng(42);
    for (let y = 0; y < H; y++) {
      const density = 0.028 * (1 - (y / H) * 0.6);
      for (let x = 0; x < W; x++) {
        if (chars[y][x] !== " ") continue;
        const nearTower = y >= crownY - 10 && x >= pL - 3 && x <= pR + 4;
        if (nearTower) continue;
        const r = srand();
        if (r < density * 0.08) put(x, y, "+", "s2");
        else if (r < density * 0.25) put(x, y, "*", "s");
        else if (r < density) put(x, y, srand() < 0.5 ? "." : "·", "s");
      }
    }

    // --- climber path: up the outside of the left leg, then onto the platform
    path = [];
    for (let y = bottom + 1; y >= top + 1; y--) path.push({ x: L(Math.min(y, bottom)) - 1, y });
    path.push({ x: pL + 2, y: crownY - 1, stand: true });

    baseChars = chars;
    baseCls = cls;
    lastKey = "";
  }

  const FRAMES = [
    [" o/", "/| ", "/ \\"],
    ["\\o ", " |\\", "/ \\"],
  ];
  const STAND = [" o ", "/|\\", "/ \\"];

  function progress() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  }

  function render() {
    if (!path.length) return;
    const p = progress();
    const i = Math.round(p * (path.length - 1));
    const key = `${W}x${H}:${i}`;
    if (altEl) altEl.textContent = `alt ${Math.round(p * TOWER_M)}m`;
    if (key === lastKey) return;
    lastKey = key;

    const chars = baseChars.map((r) => r.slice());
    const cls = baseCls.map((r) => r.slice());
    const pos = path[i];
    const frame = pos.stand ? STAND : FRAMES[i % 2];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const ch = frame[r][c];
        const x = pos.x - 2 + c, y = pos.y - 2 + r;
        if (ch === " " || x < 0 || y < 0 || x >= W || y >= H) continue;
        chars[y][x] = ch;
        cls[y][x] = "c";
      }
    }

    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    let html = "";
    for (let y = 0; y < H; y++) {
      let run = "", k = cls[y][0];
      const flush = () => { html += k ? `<span class="${k}">${esc(run)}</span>` : esc(run); };
      for (let x = 0; x < W; x++) {
        if (cls[y][x] !== k) { flush(); run = ""; k = cls[y][x]; }
        run += chars[y][x];
      }
      flush();
      html += "\n";
    }
    pre.innerHTML = html;
  }

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; render(); });
  };

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { build(); render(); }, 100);
  });
  window.addEventListener("scroll", onScroll, { passive: true });

  const start = () => { build(); render(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
  else start();
})();
