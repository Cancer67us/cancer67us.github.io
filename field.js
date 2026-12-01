/*
 * field.js: dotted flow lanes with teal runners.
 * Lanes drift down the screen and get squeezed toward the centre as you scroll
 * (the page "compresses"). The canvas runs at half resolution so each dot is a
 * crisp 2 px square.
 */
(() => {
  "use strict";

  const canvas = document.getElementById("field");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PX = 2;
  const DOT_GAP = 3; // buffer px between dots along a lane

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const rand = (a, b) => a + Math.random() * (b - a);
  const smooth = (t) => t * t * (3 - 2 * t);

  function hash(x, y) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = smooth(x - xi), yf = smooth(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return (a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf) * 2 - 1;
  }

  function rgbVar(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).split(",").map(Number);
    return v.length === 3 && v.every(Number.isFinite) ? v : fallback;
  }
  const bg = rgbVar("--rgb-bg", [8, 10, 14]);
  const fg = rgbVar("--rgb-fg", [226, 238, 235]);
  const accent = rgbVar("--rgb-accent", [76, 224, 197]);

  const s = {
    w: 1, h: 1, image: null, pixels: null, background: null,
    lanes: [], runners: [], t: rand(0, 100), last: 0, raf: 0,
    squeeze: 0, squeezeTarget: 0, visible: !document.hidden,
  };
  const pointer = { x: -1e4, y: -1e4, strength: 0, target: 0 };

  function build() {
    s.w = Math.ceil(window.innerWidth / PX);
    s.h = Math.ceil(window.innerHeight / PX);
    canvas.width = s.w;
    canvas.height = s.h;
    s.image = ctx.createImageData(s.w, s.h);
    s.pixels = new Uint32Array(s.image.data.buffer);

    // Static grain baked into the background.
    s.background = new Uint32Array(s.w * s.h);
    let seed = 0x9e3779b9;
    for (let i = 0; i < s.background.length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const g = (seed & 3) - 2;
      s.background[i] = (255 << 24) | (clamp(bg[2] + g, 0, 255) << 16) | (clamp(bg[1] + g, 0, 255) << 8) | clamp(bg[0] + g, 0, 255);
    }

    const count = Math.max(10, Math.round(window.innerWidth / 30));
    s.lanes = Array.from({ length: count }, (_, i) => ({
      u: (i + 0.5 + rand(-0.3, 0.3)) / count,
      weight: rand(0.35, 1),
      phase: rand(0, 1000),
      speed: rand(0.6, 1.25),
    }));
    s.runners = [];
  }

  function laneX(lane, y) {
    const base = lane.u * s.w;
    const bend = noise(lane.phase + y * 0.012 - s.t * 0.08, lane.u * 3) * Math.min(26, s.w * 0.04);
    let x = base + bend;

    // Squeeze toward the centre as the page scrolls.
    const c = s.w / 2;
    const k = s.squeeze;
    const band = Math.max(18, s.w * 0.07);
    x = x + ((c + (lane.u - 0.5) * band * 2) - x) * k;

    // Lanes bend away from the cursor.
    if (pointer.strength > 0.01) {
      const dx = x - pointer.x, dy = y - pointer.y;
      const r = 70;
      const d2 = dx * dx + dy * dy;
      if (d2 < r * r * 4) {
        const f = Math.exp(-d2 / (r * r)) * pointer.strength;
        x += Math.sign(dx || 1) * f * 26;
      }
    }
    return x;
  }

  function plot(x, y, rgb, a) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= s.w || y >= s.h || a <= 0) return;
    const i = y * s.w + x;
    const p = s.pixels[i];
    const r0 = p & 255, g0 = (p >>> 8) & 255, b0 = (p >>> 16) & 255;
    const r = r0 + (rgb[0] - r0) * a, g = g0 + (rgb[1] - g0) * a, b = b0 + (rgb[2] - b0) * a;
    s.pixels[i] = (255 << 24) | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0);
  }

  function spawnRunner() {
    const lane = s.lanes[(Math.random() * s.lanes.length) | 0];
    s.runners.push({ lane, y: rand(-40, s.h * 0.3), v: rand(55, 120) * lane.speed, len: rand(14, 30) | 0, life: 1 });
  }

  function frame(now) {
    const dt = s.last ? Math.min(0.05, (now - s.last) / 1000) : 0.016;
    s.last = now;
    s.t += dt;

    s.squeeze += (s.squeezeTarget - s.squeeze) * Math.min(1, dt * 4);
    pointer.strength += (pointer.target - pointer.strength) * Math.min(1, dt * 5);

    s.pixels.set(s.background);

    // Dotted lanes, drifting downward.
    const drift = (s.t * 9) % DOT_GAP;
    const fade = 1 - s.squeeze * 0.35;
    for (const lane of s.lanes) {
      const a = (0.07 + lane.weight * 0.11) * fade;
      for (let y = drift - DOT_GAP; y < s.h; y += DOT_GAP) {
        // Soft vignette at the top and bottom edges.
        const edge = clamp(Math.min(y, s.h - y) / (s.h * 0.18), 0, 1);
        plot(laneX(lane, y), y, fg, a * (0.35 + 0.65 * edge));
      }
    }

    // Runners: bright accent streaks travelling down a lane.
    if (s.runners.length < Math.max(8, s.lanes.length * 0.6) && Math.random() < dt * 9) spawnRunner();
    for (let i = s.runners.length - 1; i >= 0; i--) {
      const r = s.runners[i];
      r.y += r.v * dt;
      if (r.y - r.len * DOT_GAP > s.h) { s.runners.splice(i, 1); continue; }
      for (let k = 0; k < r.len; k++) {
        const y = r.y - k * DOT_GAP;
        if (y < 0 || y >= s.h) continue;
        const t = 1 - k / r.len;
        const near = pointer.strength > 0.01 ? Math.exp(-((laneX(r.lane, y) - pointer.x) ** 2 + (y - pointer.y) ** 2) / 4000) * pointer.strength : 0;
        plot(laneX(r.lane, y), y, k === 0 ? fg : accent, clamp(t * t * (0.75 + near), 0, 1));
      }
    }

    ctx.putImageData(s.image, 0, 0);
    if (!reduceMotion && s.visible) s.raf = requestAnimationFrame(frame);
  }

  function onScroll() {
    const p = clamp(window.scrollY / window.innerHeight, 0, 1);
    s.squeezeTarget = smooth(p) * 0.85;
    canvas.style.opacity = String(1 - smooth(clamp((window.scrollY - window.innerHeight * 0.6) / window.innerHeight, 0, 1)) * 0.55);
    if (reduceMotion) { s.squeeze = s.squeezeTarget; requestAnimationFrame(frame); }
  }

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { build(); if (reduceMotion) requestAnimationFrame(frame); }, 120);
  });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX / PX;
    pointer.y = e.clientY / PX;
    pointer.target = e.pointerType === "mouse" ? 1 : 0;
  }, { passive: true });
  document.addEventListener("pointerleave", () => { pointer.target = 0; });
  document.addEventListener("visibilitychange", () => {
    s.visible = !document.hidden;
    if (s.visible && !reduceMotion) { s.last = 0; cancelAnimationFrame(s.raf); s.raf = requestAnimationFrame(frame); }
  });

  build();
  onScroll();
  requestAnimationFrame(frame);
})();
