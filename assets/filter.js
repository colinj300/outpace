/* Runs page filters. Client-side only, everything is already in the document. */

(function () {
  "use strict";

  const form = document.getElementById("filters");
  const list = document.getElementById("list");
  const count = document.getElementById("count");
  const none = document.getElementById("none");
  if (!form || !list) return;

  const rows = Array.from(list.querySelectorAll(".runrow"));
  const params = new URLSearchParams(location.search);

  function value(name) {
    const field = form.elements[name];
    return field ? field.value.trim() : "";
  }

  function matches(row) {
    const needle = value("q").toLowerCase();
    if (needle && !(row.dataset.text || "").includes(needle)) return false;
    for (const key of ["car", "track", "session"]) {
      const wanted = value(key);
      if (wanted && row.dataset[key] !== wanted) return false;
    }
    const tag = value("tag");
    if (tag && !(row.dataset.tags || "").split(" ").includes(tag)) return false;
    return true;
  }

  function sorter() {
    const mode = value("sort") || "new";
    return function (a, b) {
      if (mode === "peak") return Number(b.dataset.peak) - Number(a.dataset.peak);
      if (mode === "pct") return Number(b.dataset.pct) - Number(a.dataset.pct);
      return String(b.dataset.ts).localeCompare(String(a.dataset.ts));
    };
  }

  function apply() {
    let shown = 0;
    for (const row of rows) {
      const ok = matches(row);
      row.hidden = !ok;
      if (ok) shown += 1;
    }
    list.hidden = shown === 0;
    none.hidden = shown !== 0;
    count.textContent = shown === rows.length
      ? `${shown} runs`
      : `${shown} of ${rows.length} runs`;
  }

  function reset() {
    for (const field of Array.from(form.elements)) {
      if (field.tagName === "SELECT" || field.type === "search") field.value = "";
    }
  }

  for (const name of Object.keys(form.elements)) {
    const field = form.elements[name];
    if (!field || !field.addEventListener) continue;
    field.addEventListener("input", apply);
    field.addEventListener("change", apply);
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
  });

  // honour ?car= / ?track= / ?session= / ?tag= links from elsewhere
  for (const key of ["car", "track", "session", "tag", "q", "sort"]) {
    if (params.has(key) && form.elements[key]) form.elements[key].value = params.get(key);
  }

  const sortButton = document.getElementById("f-sort");
  if (sortButton) {
    sortButton.addEventListener("change", function () {
      list.append(...rows.sort(sorter()));
    });
  }

  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "btn btn--ghost";
  clear.textContent = "Clear filters";
  clear.addEventListener("click", function () {
    reset();
    apply();
  });
  const actions = document.createElement("div");
  actions.className = "filters__actions";
  actions.append(clear);
  form.after(actions);

  apply();
})();
