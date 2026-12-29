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

  window.outpaceToast = toast;

  /* --------------------------------------------------------------- reveal -- */

  const revealables = $$("[data-reveal]");
  if (revealables.length) {
    if (reduced || !("IntersectionObserver" in window)) {
      revealables.forEach((el) => el.setAttribute("data-in", ""));
    } else {
      const io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.setAttribute("data-in", "");
            io.unobserve(entry.target);
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
      );
      revealables.forEach((el, i) => {
        el.style.setProperty("--i", String(Math.min(i, 12)));
        io.observe(el);
      });
    }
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

    const box = svg.getBoundingClientRect();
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
    void box;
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
        chip.innerHTML = `<span>${label}: ${text}</span><span aria-hidden="true">×</span>`;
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
      const label = button.textContent;
      button.textContent = done;
      button.setAttribute("aria-live", "polite");
      toast(done);
      setTimeout(() => {
        button.textContent = label;
      }, 1600);
    });
  });

  /* ------------------------------------------------------------- stagger -- */

  $$(".runlist, .badges, .cal, .shelf, .plainlist").forEach((container) => {
    Array.from(container.children).forEach((child, i) => {
      child.style.setProperty("--i", String(Math.min(i, 14)));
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

  /* ---------------------------------------------------------- curve glow -- */

  $$(".curveblock").forEach((block) => {
    block.setAttribute("data-live", "");
    const done = () => block.removeAttribute("data-live");
    block.addEventListener("animationend", done, { once: true });
    setTimeout(done, 1800);
  });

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
