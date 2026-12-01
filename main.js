(() => {
  "use strict";

  // ---- ASCII art: draw the characters onto a canvas ----
  // A canvas uses greyscale anti-aliasing, so tiny shade characters don't get the
  // coloured fringes that ClearType adds to normal page text.
  const art = window.ART;
  const canvas = document.getElementById("art");
  if (art && canvas) {
    const ctx = canvas.getContext("2d");
    const rows = art.rows.length, cols = art.cols;
    const LINE = 1.2, ADV = 0.6;          // line height and glyph advance, in em
    const RED = "#ff4a3d";
    let colours = null;                   // one RGB triple per character, from art-colors.png

    const draw = () => {
      if (!colours) return;
      const mobile = window.innerWidth <= 820;
      const maxH = window.innerHeight * (mobile ? 0.55 : 0.94);
      const maxW = window.innerWidth * (mobile ? 0.92 : 0.55);
      const fs = Math.max(2, Math.min(maxH / (rows * LINE), maxW / (cols * ADV)));
      const cw = fs * ADV, lh = fs * LINE;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);

      canvas.style.width = `${cols * cw}px`;
      canvas.style.height = `${rows * lh}px`;
      canvas.width = Math.round(cols * cw * dpr);
      canvas.height = Math.round(rows * lh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cols * cw, rows * lh);
      ctx.font = `${fs}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = "middle";

      const lights = [];
      for (let y = 0; y < rows; y++) {
        const row = art.rows[y];
        const cy = y * lh + lh / 2;
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const rgb = `rgb(${colours[i]},${colours[i + 1]},${colours[i + 2]})`;
          if (row[x] === " ") { lights.push([x, y, rgb]); continue; }
          ctx.fillStyle = rgb;
          ctx.fillText(row[x], x * cw, cy);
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
