(() => {
  "use strict";

  // Copy-to-clipboard pills.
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
      timer = setTimeout(() => button.classList.remove("is-copied"), 1600);
    });
  }

  // Fade sections in as they scroll into view.
  const items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    items.forEach((el) => io.observe(el));
  } else {
    items.forEach((el) => el.classList.add("is-in"));
  }

  // Wordmark letters lean away from the cursor.
  const wordmark = document.querySelector(".wordmark");
  if (wordmark && matchMedia("(hover: hover)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const letters = [...wordmark.querySelectorAll("span")];
    // Wait for the intro animation before taking over the transforms.
    setTimeout(() => {
      letters.forEach((l) => { l.style.animation = "none"; });
      window.addEventListener("pointermove", (e) => {
        for (const l of letters) {
          const r = l.getBoundingClientRect();
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const dx = cx - e.clientX, dy = cy - e.clientY;
          const d = Math.hypot(dx, dy);
          const f = Math.max(0, 1 - d / 260);
          l.style.transform = f > 0 ? `translate(${(dx / (d || 1)) * f * 10}px, ${(dy / (d || 1)) * f * 6}px)` : "";
        }
      }, { passive: true });
    }, 1900);
  }
})();
