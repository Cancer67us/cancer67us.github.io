(() => {
  "use strict";

  // ---- The night sky: the ASCII tower, with its sky continued across the whole page ----
  // Everything is drawn on one canvas behind the page (greyscale anti-aliasing, so
  // tiny shade characters don't get ClearType's coloured fringes). The art sits in
  // #art-slot; to its left and right each row's sky carries on in the art's own
  // edge colour with extra stars, the tower's lattice continues below the art, and
  // the whole canvas fades into the page background on the way down.
  const art = window.ART;
  const sky = document.getElementById("sky");
  const slot = document.getElementById("art-slot");
  const hero = document.querySelector(".hero");
  if (art && sky && slot && hero) {
    const ctx = sky.getContext("2d");
    const rows = art.rows.length, cols = art.cols;
    const LINE = 1.2, ADV = 0.6;          // line height and glyph advance, in em
    const RED = "#ff4a3d";
    const LOOP = 28;                      // bottom rows of the art repeated to extend the tower
    const FEATHER_X = 40, FEATHER_Y = 30; // columns / rows over which the art blends into the sky
    const smooth = (v) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
    let colours = null;                   // one RGBA per character, from art-colors.png
    let leftEdge = [], rightEdge = [];    // average sky colour at each row's left/right edge

    const hash = (x, y) => {
      let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };

    const edgeColours = () => {
      const avg = (y, x0, x1, fallback) => {
        let r = 0, g = 0, b = 0, n = 0;
        for (let x = x0; x < x1; x++) {
          if (art.rows[y][x] !== "█") continue;
          const i = (y * cols + x) * 4;
          r += colours[i]; g += colours[i + 1]; b += colours[i + 2]; n++;
        }
        return n ? [r / n, g / n, b / n] : fallback;
      };
      let l = [8, 12, 24], r = [8, 12, 24];
      for (let y = 0; y < rows; y++) {
        l = avg(y, 0, 12, l);
        r = avg(y, cols - 12, cols, r);
        leftEdge.push(l);
        rightEdge.push(r);
      }
    };
    const css = (c, k = 1) => `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;

    const draw = () => {
      if (!colours) return;
      const mobile = window.innerWidth <= 820;
      const maxH = window.innerHeight * (mobile ? 0.55 : 0.94);
      const maxW = window.innerWidth * (mobile ? 0.92 : 0.55);
      const fs = Math.max(2, Math.min(maxH / (rows * LINE), maxW / (cols * ADV)));
      const cw = fs * ADV, lh = fs * LINE;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);

      // Reserve the art's space in the layout, then find where it landed.
      slot.style.width = `${cols * cw}px`;
      slot.style.height = `${rows * lh}px`;
      const sr = slot.getBoundingClientRect();
      const heroBottom = hero.getBoundingClientRect().bottom + window.scrollY;
      const W = document.documentElement.clientWidth;
      const artBottom = sr.bottom + window.scrollY;
      // Phones: the text sits under the art, so the sky fades out right below it.
      const H = Math.ceil(mobile ? artBottom + window.innerHeight * 0.3 : heroBottom + window.innerHeight * 0.55);
      const ox = Math.round((sr.left + window.scrollX) / cw);
      const oy = Math.round((sr.top + window.scrollY) / lh);
      const GW = Math.ceil(W / cw), GH = Math.ceil(H / lh);

      sky.style.width = `${W}px`;
      sky.style.height = `${H}px`;
      sky.width = Math.round(W * dpr);
      sky.height = Math.round(H * dpr);
      const fadeFrom = Math.max(0, mobile ? artBottom - window.innerHeight * 0.08 : heroBottom - window.innerHeight * 0.3);
      const mask = `linear-gradient(to bottom, #000 ${fadeFrom}px, transparent ${H}px)`;
      sky.style.webkitMaskImage = mask;
      sky.style.maskImage = mask;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.font = `${fs}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = "middle";



      const artL = ox * cw, artR = (ox + cols) * cw;
      const lights = [];

      for (let gy = 0; gy < GH; gy++) {
        const ay = gy - oy;                                    // row inside the art
        const src = ay < 0 ? 0 : ay < rows ? ay : rows - LOOP + ((ay - rows) % LOOP);
        const cy = gy * lh + lh / 2;
        const top = gy * lh, hgt = lh + 0.5;            // full cell, no gaps between rows
        const inArt = ay >= 0 && ay < rows;

        // Sky on either side of the art (or across the full width above/below it),
        // a touch darker towards the edges of the screen.
        // Below the art the sky keeps the colour of the art's last row (no jump).
        const er = ay < 0 ? 0 : Math.min(ay, rows - 1);
        const lc = leftEdge[er], rc = rightEdge[er];
        // Darken gently with distance from the art, measured in pixels, so a narrow
        // strip at the screen edge doesn't turn into a dark band.
        const kl = 1 - 0.3 * Math.min(1, artL / 700), kr = 1 - 0.3 * Math.min(1, (W - artR) / 700);
        const gl = ctx.createLinearGradient(0, 0, Math.max(1, artL), 0);
        gl.addColorStop(0, css(lc, kl)); gl.addColorStop(1, css(lc));
        const gr = ctx.createLinearGradient(artR, 0, W, 0);
        gr.addColorStop(0, css(rc)); gr.addColorStop(1, css(rc, kr));
        if (inArt) {
          ctx.fillStyle = gl; ctx.fillRect(0, top, artL, hgt);
          ctx.fillStyle = gr; ctx.fillRect(artR, top, W - artR, hgt);
        } else {
          const full = ctx.createLinearGradient(0, 0, W, 0);
          full.addColorStop(0, css(lc, kl)); full.addColorStop(Math.max(0, artL / W), css(lc));
          full.addColorStop(Math.min(1, artR / W), css(rc)); full.addColorStop(1, css(rc, kr));
          ctx.fillStyle = full; ctx.fillRect(0, top, W, hgt);
        }

        // A few extra stars in the extended sky, mostly faint.
        for (let gx = 0; gx < GW; gx++) {
          if (inArt && gx >= ox && gx < ox + cols) continue;
          if (hash(gx, gy) > 0.0032) continue;
          const tw = hash(gy, gx);
          const glyph = tw < 0.7 ? "░" : tw < 0.93 ? "▒" : "▓";
          const k = 0.5 + hash(gx + 7, gy) * 0.5;
          ctx.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(185 * k)},${Math.round(235 * k)})`;
          ctx.fillText(glyph, gx * cw, cy);
        }

        // The art itself (inside the slot), or the tower carrying on below it.
        if (ay < 0) continue;
        const row = art.rows[src];
        // How much of the art's own colour to keep: fades out towards its left, right
        // and bottom edges so it blends into the surrounding sky instead of ending.
        const vKeep = inArt ? smooth((rows - 1 - ay) / FEATHER_Y) : 0;
        for (let x = 0; x < cols; x++) {
          const ch = row[x];
          if (!inArt && ch === "█") continue;                     // below the art: only the tower
          if (!inArt && Math.abs(x - cols * 0.5) > cols * 0.2) continue; // and not stray stars
          const i = (src * cols + x) * 4;
          const t = x / (cols - 1);
          const base = [lc[0] + (rc[0] - lc[0]) * t, lc[1] + (rc[1] - lc[1]) * t, lc[2] + (rc[2] - lc[2]) * t];
          const hKeep = smooth(Math.min(x, cols - 1 - x) / FEATHER_X);
          // Plain sky blends horizontally and at the bottom; the tower only at the sides.
          const keep = ch === "█" ? hKeep * vKeep : hKeep;
          const c = [0, 1, 2].map((j) => Math.round(base[j] + (colours[i + j] - base[j]) * keep));
          const rgb = `rgb(${c[0]},${c[1]},${c[2]})`;
          if (ch === " ") { if (inArt) lights.push([ox + x, gy, rgb]); continue; }
          // Plain sky is filled as a solid cell so it matches the extended sky exactly.
          // Dark shaded cells (the soft halo in the file) get the same treatment at a
          // slightly lower brightness, so the halo stays but without a jagged edge.
          const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
          if (ch === "█") {
            ctx.fillStyle = rgb;
            ctx.fillRect((ox + x) * cw, top, cw + 0.5, hgt);
          } else if (ch === "▓" && lum < 70) {
            ctx.fillStyle = `rgb(${Math.round(c[0] * 0.9)},${Math.round(c[1] * 0.9)},${Math.round(c[2] * 0.9)})`;
            ctx.fillRect((ox + x) * cw, top, cw + 0.5, hgt);
          } else {
            ctx.fillStyle = rgb;
            ctx.fillText(ch, (ox + x) * cw, cy);
          }
        }
      }

      // Blank cells are the brightest spots in the photo: the aviation lights.
      ctx.shadowColor = RED;
      ctx.shadowBlur = fs * 2.5;
      for (const [x, y, rgb] of lights) {
        ctx.fillStyle = rgb;
        ctx.fillText("█", x * cw, y * lh + lh / 2);
      }
      ctx.shadowBlur = 0;
    };

    const img = new Image();
    const fontReady = document.fonts && document.fonts.load
      ? document.fonts.load('12px "JetBrains Mono"', "░▒▓█").catch(() => {})
      : Promise.resolve();
    const imgReady = new Promise((res) => { img.onload = res; img.onerror = res; });
    img.src = "art-colors.png?v=1";
    Promise.all([fontReady, imgReady]).then(() => {
      if (!img.naturalWidth) return;
      const off = document.createElement("canvas");
      off.width = cols; off.height = rows;
      const octx = off.getContext("2d");
      octx.drawImage(img, 0, 0);
      colours = octx.getImageData(0, 0, cols, rows).data;
      edgeColours();
      draw();
    });
    let t = 0;
    window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(draw, 100); });
  }

  // ---- copy buttons ----
  for (const button of document.querySelectorAll("[data-copy]")) {
    let timer = 0;
    button.addEventListener("click", async () => {
      const text = button.dataset.copy || "";
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.append(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      button.classList.add("is-copied");
      clearTimeout(timer);
      timer = setTimeout(() => button.classList.remove("is-copied"), 1400);
    });
  }

  // ---- local time in the footer ----
  const timeEl = document.getElementById("local-time");
  if (timeEl) {
    const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava" });
    const tick = () => { timeEl.textContent = `${fmt.format(new Date())} local time`; };
    tick();
    setInterval(tick, 30000);
  }

  // ---- "pushed 3d ago" on project cards, from the public GitHub API (cached 10 min) ----
  const live = document.querySelectorAll(".live[data-repo]");
  if (live.length) {
    const KEY = "gh-repos-v1";
    const ago = (iso) => {
      const s = (Date.now() - new Date(iso).getTime()) / 1000;
      if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
      if (s < 86400) return `${Math.round(s / 3600)}h ago`;
      if (s < 86400 * 60) return `${Math.round(s / 86400)}d ago`;
      return `${Math.round(s / (86400 * 30))}mo ago`;
    };
    const load = async () => {
      try {
        const c = JSON.parse(sessionStorage.getItem(KEY) || "null");
        if (c && Date.now() - c.at < 600000) return c.data;
      } catch { /* ignore */ }
      const r = await fetch("https://api.github.com/users/axel0n/repos?per_page=100");
      if (!r.ok) throw new Error(String(r.status));
      const data = Object.fromEntries((await r.json()).map((x) => [x.name.toLowerCase(), { pushed: x.pushed_at, stars: x.stargazers_count }]));
      try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data })); } catch { /* ignore */ }
      return data;
    };
    load().then((repos) => {
      for (const el of live) {
        const r = repos[el.dataset.repo.toLowerCase()];
        if (r) el.textContent = `pushed ${ago(r.pushed)}${r.stars ? ` · ★${r.stars}` : ""}`;
      }
    }).catch(() => { /* labels just stay empty */ });
  }
})();
