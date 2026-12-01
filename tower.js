/*
 * tower.js: an ASCII lattice communications tower, sized to the left column.
 * A climber goes up the left leg as you scroll; the status bar shows altitude.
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
  let path = [];       // climber positions from the ground to the top
  let lastKey = "";

  // Small deterministic RNG so the skyline and stars don't change between renders.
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
    const sticky = getComputedStyle(col).position === "sticky";
    W = Math.max(26, Math.floor((rect.width - 4) / cw));
    H = Math.max(22, Math.floor((rect.height - 12 - (sticky ? 30 : 0)) / ch));

    const chars = Array.from({ length: H }, () => Array(W).fill(" "));
    const cls = Array.from({ length: H }, () => Array(W).fill(""));
    const put = (x, y, c, k = "") => {
      x = Math.round(x);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      chars[y][x] = c;
      cls[y][x] = k;
    };
    const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && chars[y][x] === " ";

    const cx = Math.floor(W / 2);
    const gy = H - 3;                                   // ground row
    const lightY = 1;
    const mastTop = lightY + 1;
    const mastBottom = mastTop + Math.max(4, Math.round(H * 0.13));
    const top = mastBottom + 1;                         // first lattice row
    const bottom = gy - 1;                              // last lattice row
    const hb = Math.max(6, Math.min(Math.floor(W / 2) - 6, Math.round(W * 0.2)));
    const ht = 2;
    const halfWidth = (y) => ht + (hb - ht) * Math.pow((y - top) / Math.max(1, bottom - top), 1.05);
    const L = (y) => cx - Math.round(halfWidth(y));
    const R = (y) => cx + Math.round(halfWidth(y));

    // --- mast with panel antennas and the aviation light
    put(cx, lightY, "*", "r");
    for (let y = mastTop; y <= mastBottom; y++) {
      put(cx, y, "|", "l");
      if ((y - mastTop) % 4 === 3) { put(cx - 1, y, "-"); put(cx + 1, y, "-"); }
    }
    for (let y = mastBottom - 2; y <= mastBottom; y++) { put(cx - 1, y, "["); put(cx + 1, y, "]"); }

    // --- lattice: legs, diamond bracing, platforms
    for (let y = top; y <= bottom; y++) {
      const l = L(y), r = R(y);
      const pl = y > top ? L(y - 1) : l, pr = y > top ? R(y - 1) : r;
      put(l, y, l < pl ? "/" : "|", "l");
      put(r, y, r > pr ? "\\" : "|", "l");
    }

    const span = bottom - top;
    const platformRows = new Set();
    let y0 = top, flip = false, section = 0;
    while (y0 < bottom) {
      const h = Math.max(2, Math.round(halfWidth(y0)));
      const y1 = Math.min(bottom, y0 + h);
      const isPlatform = section === 1 || (y0 - top > span * 0.45 && platformRows.size === 1);
      // horizontal member at the top of each section
      for (let x = L(y0) + 1; x < R(y0); x++) put(x, y0, isPlatform ? "=" : "-");
      if (isPlatform) {
        platformRows.add(y0);
        put(L(y0) - 1, y0, "="); put(R(y0) + 1, y0, "=");
      }
      for (let y = y0 + 1; y < y1; y++) {
        const k = (y - y0) / (y1 - y0);
        const l = L(y), r = R(y);
        const xl = flip ? cx - (cx - l) * k : l + (cx - l) * k;
        const xr = flip ? cx + (r - cx) * k : r - (r - cx) * k;
        const a = Math.round(xl), b = Math.round(xr);
        if (a > l && a < r) put(a, y, a === b ? "X" : flip ? "/" : "\\");
        if (b > l && b < r && b !== a) put(b, y, flip ? "\\" : "/");
      }
      flip = !flip;
      y0 = y1;
      section++;
    }

    // dishes and side lights on the platforms
    let pi = 0;
    for (const py of platformRows) {
      const l = L(py), r = R(py);
      if (pi === 0) {
        put(l - 2, py, "o", "r2"); put(r + 2, py, "o", "r2");
        "(]".split("").forEach((c, i) => put(r + 2 + i, py - 1, c));
      } else {
        "[)".split("").forEach((c, i) => put(l - 3 + i, py - 1, c));
        "(]".split("").forEach((c, i) => put(r + 2 + i, py - 1, c));
      }
      pi++;
    }

    // --- ground and a small skyline either side of the base
    for (let x = 0; x < W; x++) put(x, gy, "_", "g");
    put(L(bottom), gy, "#", "l"); put(R(bottom), gy, "#", "l");
    for (let y = gy + 1; y < H; y++) {
      for (let x = 0; x < W; x++) if ((x * 7 + y * 3) % 11 === 0) put(x, y, ".", "g");
    }
    const rand = rng(1337);
    const skyline = (from, to) => {
      let x = from;
      while (x < to - 3) {
        const w = 3 + Math.floor(rand() * 4);
        const h = 2 + Math.floor(rand() * 6);
        if (x + w > to) break;
        for (let y = gy - h; y < gy; y++) {
          for (let i = 0; i <= w; i++) {
            if (!free(x + i, y) && chars[y][x + i] !== " ") continue;
            const edge = i === 0 || i === w;
            put(x + i, y, edge ? "|" : (rand() < 0.3 ? ":" : " "), "g");
          }
        }
        for (let i = 0; i <= w; i++) put(x + i, gy - h - 1, "_", "g");
        if (rand() < 0.3) put(x + Math.floor(w / 2), gy - h - 2, "|", "g");
        x += w + 1 + Math.floor(rand() * 3);
      }
    };
    skyline(0, L(bottom) - 2);
    skyline(R(bottom) + 3, W);

    // --- a few stars, never inside the tower
    const srand = rng(42);
    for (let y = 0; y < gy - 9; y++) {
      for (let x = 0; x < W; x++) {
        const inside = y >= top ? x >= L(y) - 2 && x <= R(y) + 3 : y >= mastTop && Math.abs(x - cx) <= 2;
        if (inside || !free(x, y)) continue;
        const r = srand();
        if (r < 0.012) put(x, y, ".", "s");
        else if (r < 0.014) put(x, y, "+", "s");
      }
    }

    // --- climber path: up the outside of the left leg, then the mast
    path = [];
    for (let y = bottom; y >= top; y--) path.push({ x: L(y) - 1, y });
    for (let y = mastBottom; y >= mastTop + 2; y--) path.push({ x: cx - 1, y });

    baseChars = chars;
    baseCls = cls;
    lastKey = "";
  }

  // Two-frame climber, 3x3, right column against the leg.
  const FRAMES = [
    [" o/", "/| ", "/ \\"],
    ["\\o ", " |\\", "/ \\"],
  ];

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
    const frame = FRAMES[i % 2];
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
