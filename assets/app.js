/* Outpace — interaction layer.
   Everything here is optional: the site reads fine with JS off. */

(function () {
  "use strict";

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---------------------------------------------------------------- toast -- */

  let toastEl = null;
  let toastTimer = null;

  function toast(message) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      toastEl.innerHTML = '<span class="toast__mark" aria-hidden="true">✓</span><span></span>';
      document.body.append(toastEl);
    }
    toastEl.lastElementChild.textContent = message;
    toastEl.setAttribute("data-show", "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.removeAttribute("data-show"), 2200);
  }

  /* --------------------------------------------------------------- counts -- */

  function countUp(el) {
    const target = Number(el.getAttribute("data-count"));
    if (!Number.isFinite(target)) return;
    const suffix = el.getAttribute("data-suffix") || "";
    const prefix = el.getAttribute("data-prefix") || "";

    const format = (n) => Math.round(n).toLocaleString("en-GB");
    if (reduced || target === 0) {
      el.textContent = prefix + format(target) + suffix;
      return;
    }
    const start = performance.now();
    const duration = 900;
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + format(target * eased) + suffix;
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  $$("[data-count]").forEach(countUp);

  /* --------------------------------------------------------------- curves -- */

  $$("[data-curve]").forEach((holder) => {
    let points;
    try {
      points = JSON.parse(holder.getAttribute("data-curve") || "[]");
    } catch (error) {
      return;
    }
    if (!points.length) return;

    const svg = $("svg", holder);
    const tip = $(".curve__tip", holder);
    const dot = $(".curve__dot", holder);
    const rule = $(".curve__rule", holder);
    if (!svg || !tip) return;

    const peak = Math.max(...points.map((p) => p.s || 0), 1);
    const span = Math.max(...points.map((p) => p.d || 0), 1);

    function at(clientX) {
      const rect = svg.getBoundingClientRect();
      const f = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const index = Math.min(points.length - 1, Math.round(f * (points.length - 1)));
      const point = points[index];
      const x = (point.d / span) * rect.width;
      const y = rect.height - (point.s / peak) * rect.height;
      tip.style.transform = `translate(${Math.min(rect.width - 80, Math.max(0, x))}px, ${Math.max(4, y - 14)}px)`;
      tip.textContent = `${Math.round(point.s).toLocaleString("en-GB")} · ${(point.d / 1000).toFixed(2)} km`;
      tip.setAttribute("data-show", "");
      if (dot) {
        dot.setAttribute("cx", (point.d / span) * 100);
        dot.setAttribute("cy", 40 - (point.s / peak) * 40);
      }
      if (rule) rule.setAttribute("x1", (point.d / span) * 100), rule.setAttribute("x2", (point.d / span) * 100);
    }

    holder.addEventListener("pointermove", (event) => at(event.clientX));
    holder.addEventListener("pointerleave", () => {
      tip.removeAttribute("data-show");
      if (dot) dot.setAttribute("opacity", "0");
      if (rule) rule.setAttribute("opacity", "0");
    });
    holder.addEventListener("pointerenter", () => {
      if (dot) dot.setAttribute("opacity", "1");
      if (rule) rule.setAttribute("opacity", "1");
    });
  });

  /* ------------------------------------------- run and pace charts: probe -- */

  $$("[data-plot]").forEach((area) => {
    const points = area.getAttribute("data-plot").split(",").map((pair) => pair.split(":").map(Number));
    const span = Number(area.getAttribute("data-xmax")) || 1;
    if (points.length < 2) return;
    const probe = document.createElement("div");
    probe.className = "plot__probe";
    probe.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    probe.append(text);
    area.append(probe);

    area.addEventListener("pointermove", (event) => {
      const rect = area.getBoundingClientRect();
      const share = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const d = share * span;
      let i = points.findIndex((p) => p[0] >= d);
      if (i < 0) i = points.length - 1;
      const [x1, y1] = points[i];
      const [x0, y0] = points[Math.max(0, i - 1)];
      const score = x1 > x0 ? y0 + ((d - x0) / (x1 - x0)) * (y1 - y0) : y1;
      probe.style.left = `${share * 100}%`;
      probe.setAttribute("data-side", share > 0.6 ? "left" : "right");
      probe.setAttribute("data-show", "");
      text.textContent = `${Math.round(score).toLocaleString("en-GB")} at ${(d / 1000).toFixed(2)} km`;
    });
    area.addEventListener("pointerleave", () => probe.removeAttribute("data-show"));
  });

  /* ----------------------------------------------- numbers that ride the line -- */

  // The score climbs with its own curve: read how far the line has been drawn
  // and show the score at that point. The true number is in the page already,
  // so if this starts late or stops early nothing is lost.
  $$("[data-drive]").forEach((out) => {
    const live = $(".hud__live, .plot__live");
    const line = live && $(".plot__line", live);
    const anim = live && live.getAnimations && live.getAnimations()[0];
    if (reduced || !line || !anim || Number(anim.currentTime) > 150) return;
    const points = line.getAttribute("points").trim().split(" ").map((pair) => pair.split(",").map(Number));
    const final = out.textContent;
    const total = Number(final.replace(/\D/g, ""));
    const end = points[points.length - 1][0];
    const top = Math.max(...points.map((p) => 100 - p[1]));
    if (!total || !end || !top) return;
    const box = out.getBoundingClientRect(); // hold its place, wrapped or not
    out.style.minWidth = `${box.width}px`;
    out.style.height = `${box.height}px`;
    if (box.height < 1.6 * parseFloat(getComputedStyle(out).fontSize)) out.style.whiteSpace = "nowrap";
    let best = 0;
    function step() {
      const cut = /inset\(\S+ (-?[\d.]+)%/.exec(getComputedStyle(live).clipPath);
      if (!cut || anim.playState !== "running" || Number(cut[1]) <= 0) {
        out.textContent = final;
        out.style.minWidth = out.style.height = out.style.whiteSpace = "";
        return;
      }
      const reach = (1 - Number(cut[1]) / 100) * end;
      for (const p of points) if (p[0] <= reach) best = Math.max(best, 100 - p[1]);
      out.textContent = Math.round((best / top) * total).toLocaleString("en-GB");
      requestAnimationFrame(step);
    }
    step();
  });

  /* ------------------------------------------------- a driver's picture moves -- */

  // Picking a driver carries their picture over to the profile. One element may
  // hold the name at a time, or the browser drops the whole transition.
  document.addEventListener("click", (event) => {
    const link = event.target.closest && event.target.closest(".lbrow__name, .leader li a");
    const face = link && $(".avatar", link.closest("li"));
    if (!face) return;
    $$(".avatar").forEach((el) => (el.style.viewTransitionName = ""));
    face.style.viewTransitionName = "driver";
  });

  /* ---------------------------------------------------------- share a pace -- */

  $$("[data-pace-name], [data-pace-run]").forEach((button) => {
    button.addEventListener("click", async () => {
      const out = $(".share__out", button.closest(".share"));
      const run = button.getAttribute("data-pace-run");
      const ask = run
        ? { runId: run }
        : { name: button.getAttribute("data-pace-name"), map: button.getAttribute("data-pace-map") };
      button.disabled = true;
      out.textContent = "Making a code.";
      try {
        const res = await fetch("/api/pace", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(ask),
        });
        const data = await res.json().catch(() => ({}));
        if (!data.code) throw new Error(data.error || "No code came back. Try again in a minute.");
        const code = document.createElement("b");
        code.textContent = data.code;
        const link = document.createElement("a");
        link.href = `/p/${encodeURIComponent(data.code)}`;
        link.textContent = "open the page to send";
        out.replaceChildren("Pace code ", code, `${data.map ? ` for ${data.map}` : ""}, `, link);
      } catch (error) {
        out.textContent = error instanceof TypeError ? "The site could not be reached. Try again." : error.message;
      }
      button.disabled = false;
    });
  });

  /* -------------------------------------------------------------- filters -- */

  const form = $("#filters");
  if (form) {
    const list = $("#list");
    const rows = $$(".runrow", list);
    const count = $("#f-count");
    const none = $("#none");
    const chipbar = $("#f-chips");
    const empty = $("#none button");
    const statsEl = $("#f-stats");

    const labels = {
      q: "search",
      car: "car",
      track: "road",
      session: "session",
      tag: "tag",
    };

    function read(name) {
      const field = form.elements[name];
      return field ? field.value.trim() : "";
    }

    function write(name, value) {
      const field = form.elements[name];
      if (field && field.value !== value) field.value = value;
    }

    function matches(row) {
      const needle = read("q").toLowerCase();
      if (needle && !(row.dataset.text || "").includes(needle)) return false;
      for (const key of ["car", "track", "session"]) {
        const wanted = read(key);
        if (wanted && row.dataset[key] !== wanted) return false;
      }
      const tag = read("tag");
      if (tag && !(row.dataset.tags || "").split(" ").includes(tag)) return false;
      return true;
    }

    function sort() {
      const mode = read("sort") || "new";
      const order = rows.slice().sort((a, b) => {
        if (mode === "peak") return Number(b.dataset.peak) - Number(a.dataset.peak);
        if (mode === "pct") return Number(b.dataset.pct) - Number(a.dataset.pct);
        return String(b.dataset.ts).localeCompare(String(a.dataset.ts));
      });
      list.append(...order);
    }

    function renderChips() {
      if (!chipbar) return;
      chipbar.innerHTML = "";
      for (const [name, label] of Object.entries(labels)) {
        const value = read(name);
        if (!value) continue;
        const shown = form.elements[name];
        const text = shown && shown.selectedOptions && shown.selectedOptions[0]
          ? shown.selectedOptions[0].textContent
          : value;
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip chip--info";
        // the value can come from the query string: text, never markup
        const caption = document.createElement("span");
        caption.textContent = `${label}: ${text}`;
        const cross = document.createElement("span");
        cross.setAttribute("aria-hidden", "true");
        cross.textContent = "×";
        chip.append(caption, cross);
        chip.setAttribute("aria-label", `Remove ${label} filter`);
        chip.addEventListener("click", () => {
          write(name, "");
          apply();
        });
        chipbar.append(chip);
      }
      const any = chipbar.children.length > 0;
      chipbar.hidden = !any;
    }

    function summarize() {
      if (!statsEl) return;
      const shown = rows.filter((row) => !row.hidden);
      if (!shown.length) {
        statsEl.hidden = true;
        statsEl.textContent = "";
        return;
      }
      const peaks = shown.map((row) => Number(row.dataset.peak) || 0);
      const dist = shown.reduce((total, row) => total + (Number(row.dataset.dist) || 0), 0);
      const best = Math.max(...peaks);
      const mean = peaks.reduce((a, b) => a + b, 0) / peaks.length;
      const f = (n) => Math.round(n).toLocaleString("en-GB");
      statsEl.innerHTML =
        `<span><b>${f(best)}</b> best</span><span><b>${f(mean)}</b> average</span>` +
        `<span><b>${(dist / 1000).toFixed(1)}</b> km</span>`;
      statsEl.hidden = false;
    }

    function apply() {
      let shown = 0;
      for (const row of rows) {
        const ok = matches(row);
        row.hidden = !ok;
        if (ok) shown += 1;
      }
      list.hidden = shown === 0;
      if (none) none.hidden = shown !== 0;
      if (count) {
        count.innerHTML =
          shown === rows.length
            ? `<b>${shown}</b> runs`
            : `<b>${shown}</b> of ${rows.length} runs`;
      }
      sort();
      renderChips();
      summarize();
      const params = new URLSearchParams();
      for (const name of Object.keys(labels)) {
        const value = read(name);
        if (value) params.set(name, value);
      }
      const sortValue = read("sort");
      if (sortValue && sortValue !== "new") params.set("sort", sortValue);
      const query = params.toString();
      history.replaceState(null, "", query ? `?${query}` : location.pathname);
    }

    const params = new URLSearchParams(location.search);
    for (const name of Object.keys(labels)) {
      if (params.get(name)) write(name, params.get(name));
    }
    if (params.get("sort")) write("sort", params.get("sort"));

    form.addEventListener("input", apply);
    form.addEventListener("change", apply);
    form.addEventListener("submit", (event) => event.preventDefault());
    if (empty) {
      empty.addEventListener("click", () => {
        for (const name of Object.keys(labels)) write(name, "");
        apply();
      });
    }
    apply();
  }

  /* ---------------------------------------------------------- copy buttons -- */

  $$("[data-copy]").forEach((button) => {
    button.addEventListener("click", async () => {
      const value = button.getAttribute("data-copy") || "";
      const done = button.getAttribute("data-copy-done") || "Copied";
      try {
        await navigator.clipboard.writeText(value);
      } catch (error) {
        const area = document.createElement("textarea");
        area.value = value;
        document.body.append(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      const label = button.dataset.label || button.textContent;
      button.dataset.label = label;
      button.textContent = done;
      toast(done);
      setTimeout(() => {
        button.textContent = label;
      }, 1600);
    });
  });

  /* ------------------------------------------------------------ parallax -- */

  const wide = window.matchMedia("(min-width: 781px)");
  const heroFigure = $(".hero__figure");
  if (heroFigure && wide.matches && !reduced) {
    let queued = false;
    const drift = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        const value = Math.min(16, window.scrollY * 0.06);
        document.documentElement.style.setProperty("--py", value.toFixed(2));
        queued = false;
      });
    };
    window.addEventListener("scroll", drift, { passive: true });
  }

  /* --------------------------------------------------------------- bursts -- */

  function burst() {
    const host = $("[data-pb]");
    if (!host || reduced) return;
    const field = document.createElement("div");
    field.className = "burst";
    field.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 18; i += 1) {
      const fleck = document.createElement("i");
      const angle = Math.random() * Math.PI * 2;
      const reach = 60 + Math.random() * 220;
      fleck.style.setProperty("--dx", `${Math.cos(angle) * reach}px`);
      fleck.style.setProperty("--dy", `${Math.sin(angle) * reach * 0.7}px`);
      fleck.style.setProperty("--rot", `${Math.random() * 540 - 270}deg`);
      fleck.style.setProperty("--sc", String(0.4 + Math.random()));
      fleck.style.setProperty("--delay", `${i * 12}ms`);
      fleck.style.opacity = String(0.5 + Math.random() * 0.5);
      if (i % 3 === 0) fleck.style.background = "var(--accent-2)";
      field.append(fleck);
    }
    host.append(field);
    setTimeout(() => field.remove(), 2000);
  }

  /* ------------------------------------------------------- progress, top -- */

  const progressBar = $(".progress span");
  const toTop = $(".totop");
  let scrollQueued = false;

  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progressBar) progressBar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
      if (toTop) toTop.hidden = window.scrollY < 500;
      scrollQueued = false;
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (document.querySelector("[data-pb]")) setTimeout(burst, 320);

  /* --------------------------------------------------------------- scales -- */

  $$("[data-scroll]").forEach((link) => {
    link.addEventListener("click", (event) => {
      const target = $(link.getAttribute("data-scroll"));
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    });
  });
})();
