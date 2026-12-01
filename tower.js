/*
 * tower.js: renders the ASCII cell tower (tower-art.js) scaled to fit the left column.
 */
(() => {
  "use strict";

  const art = window.TOWER_ART;
  const pre = document.getElementById("tower");
  if (!pre || !art) return;
  const col = pre.parentElement;

  const ROWS = art.rows.length;
  const COLS = art.cols;
  const LINE = 1.2;     // line-height in em, matches the CSS
  const CHAR_W = 0.6;   // JetBrains Mono advance width in em

  // Fit the art to the column height, capping the width so it stays a sidebar.
  function fit() {
    const byH = col.clientHeight / (ROWS * LINE);
    const byW = Math.min(window.innerWidth * 0.3, 360) / (COLS * CHAR_W);
    pre.style.fontSize = `${Math.max(3, Math.min(byH, byW))}px`;
  }

  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let html = "";
  for (let y = 0; y < ROWS; y++) {
    const chars = art.rows[y].padEnd(COLS);
    const cls = art.cls[y].padEnd(COLS, ".");
    let run = "", k = cls[0];
    const flush = () => { html += k !== "." ? `<span class="${k}">${esc(run)}</span>` : esc(run); };
    for (let x = 0; x < COLS; x++) {
      if (cls[x] !== k) { flush(); run = ""; k = cls[x]; }
      run += chars[x];
    }
    flush();
    html += "\n";
  }
  pre.innerHTML = html;

  window.addEventListener("resize", fit);
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
