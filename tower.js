/*
 * tower.js: renders the ASCII cell tower (tower-art.js) scaled to the left
 * column, with a tiny climber that goes up the left leg as you scroll.
 */
(() => {
  "use strict";

  const art = window.TOWER_ART;
  const pre = document.getElementById("tower");
  if (!pre || !art) return;
  const col = pre.parentElement;
  const altEl = document.getElementById("status-alt");
  const TOWER_M = 186; // pretend height of the tower in metres

  const ROWS = art.rows.length;
  const COLS = art.cols;
  const LINE = 1.2;     // line-height in em, matches the CSS
  const CHAR_W = 0.6;   // JetBrains Mono advance width in em

  // Fit the art to the column height (and cap the width so it stays a sidebar).
  function fit() {
    const h = col.clientHeight;
    const maxW = Math.min(window.innerWidth * 0.3, 360);
    const byH = h / (ROWS * LINE);
    const byW = maxW / (COLS * CHAR_W);
    const size = Math.max(3, Math.min(byH, byW));
    pre.style.fontSize = `${size}px`;
  }

  // Climber frames, 3x3, drawn in place of art cells (right column sits on the leg).
  const FRAMES = [
    [" o/", "/█ ", "/ \\"],
    ["\\o ", " █\\", "/ \\"],
  ];

  function progress() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  }

  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let lastIndex = -1;

  function render() {
    const p = progress();
    if (altEl) altEl.textContent = `alt ${Math.round(p * TOWER_M)}m`;

    // path is listed top to bottom; the climber starts at the bottom.
    const path = art.path;
    const i = Math.round((1 - p) * (path.length - 1));
    if (i === lastIndex) return;
    lastIndex = i;

    const chars = art.rows.map((r) => [...r.padEnd(COLS)]);
    const cls = art.cls.map((r) => [...r.padEnd(COLS, ".")]);
    const [py, px] = path[i];
    const frame = FRAMES[i % 2];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const ch = frame[r][c];
        const x = px - 3 + c, y = py - 2 + r;
        if (ch === " " || x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        chars[y][x] = ch;
        cls[y][x] = "c";
      }
    }

    let html = "";
    for (let y = 0; y < ROWS; y++) {
      let run = "", k = cls[y][0];
      const flush = () => { html += k !== "." ? `<span class="${k}">${esc(run)}</span>` : esc(run); };
      for (let x = 0; x < COLS; x++) {
        if (cls[y][x] !== k) { flush(); run = ""; k = cls[y][x]; }
        run += chars[y][x];
      }
      flush();
      html += "\n";
    }
    pre.innerHTML = html;
  }

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; render(); });
  }, { passive: true });
  window.addEventListener("resize", fit);

  fit();
  render();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
