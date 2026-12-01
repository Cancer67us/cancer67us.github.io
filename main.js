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
  const fetchTimeEl = document.getElementById("fetch-time");
  const tick = () => {
    const t = fmt.format(new Date());
    if (timeEl) timeEl.textContent = `sk ${t}`;
    if (fetchTimeEl) fetchTimeEl.textContent = t;
  };
  tick();
  setInterval(tick, 15000);

  // ---- Live GitHub data: recent commits, repo count, last push per project ----

  const USER = "axel0n";
  const CACHE_KEY = "gh-cache-v2";
  const CACHE_MS = 10 * 60 * 1000;

  const ago = (iso) => {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
    if (s < 86400) return `${Math.round(s / 3600)}h ago`;
    if (s < 86400 * 60) return `${Math.round(s / 86400)}d ago`;
    return `${Math.round(s / (86400 * 30))}mo ago`;
  };

  const getJSON = async (url) => {
    const r = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
    if (!r.ok) throw new Error(`${r.status}`);
    return r.json();
  };

  async function loadGitHub() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
      if (cached && Date.now() - cached.at < CACHE_MS) return cached.data;
    } catch { /* ignore */ }

    const repos = await getJSON(`https://api.github.com/users/${USER}/repos?sort=pushed&per_page=30`);
    const own = repos.filter((r) => !r.fork);
    // the site itself is noise in the log; show project work
    const recent = own.filter((r) => r.name.toLowerCase() !== `${USER}.github.io`).slice(0, 4);
    const lists = await Promise.all(recent.map((r) =>
      getJSON(`https://api.github.com/repos/${USER}/${r.name}/commits?per_page=4`)
        .then((cs) => cs.map((c) => ({
          repo: r.name,
          sha: c.sha.slice(0, 7),
          url: c.html_url,
          msg: (c.commit.message || "").split("\n")[0],
          date: c.commit.author?.date || c.commit.committer?.date,
        })))
        .catch(() => []),
    ));
    const commits = lists.flat().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 7);
    const data = {
      count: own.length,
      repos: Object.fromEntries(own.map((r) => [r.name.toLowerCase(), { pushed: r.pushed_at, stars: r.stargazers_count }])),
      commits,
    };
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data })); } catch { /* ignore */ }
    return data;
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  loadGitHub().then((data) => {
    const reposEl = document.getElementById("fetch-repos");
    if (reposEl) reposEl.textContent = `${data.count} public`;

    const log = document.getElementById("gitlog");
    if (log) {
      log.innerHTML = data.commits.length
        ? data.commits.map((c) => `<li><a class="sha" href="${esc(c.url)}" target="_blank" rel="noreferrer">${esc(c.sha)}</a><span class="msg" title="${esc(c.msg)}">${esc(c.msg)}</span><span class="where"><b>${esc(c.repo)}</b> · ${ago(c.date)}</span></li>`).join("")
        : `<li class="dim">no public commits yet</li>`;
    }

    for (const el of document.querySelectorAll(".live[data-repo]")) {
      const r = data.repos[el.dataset.repo.toLowerCase()];
      if (!r) continue;
      el.textContent = `pushed ${ago(r.pushed)}${r.stars ? ` · ★${r.stars}` : ""}`;
    }
  }).catch(() => {
    const log = document.getElementById("gitlog");
    if (log) log.innerHTML = `<li class="dim">github is rate-limiting this ip, try later</li>`;
    const reposEl = document.getElementById("fetch-repos");
    if (reposEl) reposEl.textContent = "github.com/axel0n";
  });
})();
