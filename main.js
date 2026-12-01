(() => {
  "use strict";

  // Copy buttons (discord handle, install command).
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

  // Status bar: current section.
  const sectionEl = document.getElementById("status-section");
  const sections = [...document.querySelectorAll("section[data-name]")];
  const updateSection = () => {
    const mid = window.innerHeight * 0.4;
    let current = sections[0];
    for (const s of sections) if (s.getBoundingClientRect().top <= mid) current = s;
    if (sectionEl && current) sectionEl.textContent = current.dataset.name;
  };
  window.addEventListener("scroll", updateSection, { passive: true });
  updateSection();

  // Status bar: local time in Slovakia.
  const timeEl = document.getElementById("status-time");
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava" });
  const tick = () => { if (timeEl) timeEl.textContent = `sk ${fmt.format(new Date())}`; };
  tick();
  setInterval(tick, 15000);
})();
