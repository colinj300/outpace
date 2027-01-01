// Server-rendered charts. The lines live in a stretched SVG; every word, dot
// and tick is HTML placed by percentage, so text keeps its size at any width
// and the page reads the same with JS off.

import { esc, compact, num } from "./html.js";

const f = (n) => Number(n).toFixed(2);

// 1, 2, 5 steps. Returns ticks from 0 up to and including the last one <= max.
function niceTicks(max, count) {
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
  const out = [];
  for (let v = 0; v <= max * 1.0001; v += step) out.push(v);
  return out;
}

const tick = (v) => compact(v).replace(/\.0+(?=[KMBT]$)/, "").replace(/(\.\d)0(?=[KMBT]$)/, "$1");

function frame({ height, yTicks, xTicks, svg, over = "", label, caption = "", attrs = "" }) {
  const grid = yTicks
    .map((t) => `<line class="plot__grid" x1="0" x2="100" y1="${f(t.at)}" y2="${f(t.at)}"/>`)
    .concat(xTicks.map((t) => `<line class="plot__grid" y1="0" y2="100" x1="${f(t.at)}" x2="${f(t.at)}"/>`))
    .join("");
  return `<figure class="plot" style="--plot-h:${height}px">
  <div class="plot__body">
    <div class="plot__y" aria-hidden="true">${yTicks
      .map((t) => `<span style="top:${f(t.at)}%">${esc(t.label)}</span>`)
      .join("")}</div>
    <div class="plot__area"${attrs}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">${grid}${svg}</svg>
      ${over}
    </div>
    <div class="plot__x" aria-hidden="true">${xTicks
      .map((t) => {
        const edge = t.at < 4 ? " data-edge=\"start\"" : t.at > 94 ? " data-edge=\"end\"" : "";
        return `<span style="left:${f(t.at)}%"${edge}>${esc(t.label)}</span>`;
      })
      .join("")}</div>
  </div>
  ${caption ? `<figcaption class="plot__cap">${caption}</figcaption>` : ""}
</figure>`;
}

const poly = (points) => points.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");

// A run: score against distance, optionally over the line it was racing.
export function curvePlot(points, { height = 280, label = "Score against distance" } = {}) {
  const clean = (points || []).filter((p) => p && Number.isFinite(p.d) && Number.isFinite(p.s));
  if (clean.length < 2) return "";
  const maxD = Math.max(...clean.map((p) => p.d), 1);
  const best = clean.reduce((a, b) => (b.s > a.s ? b : a));
  const maxS = Math.max(best.s, 1) * 1.12;
  const x = (d) => (d / maxD) * 100;
  const y = (s) => 100 - (s / maxS) * 100;
  const line = poly(clean.map((p) => [x(p.d), y(p.s)]));
  const km = maxD / 1000;
  const xTicks = niceTicks(km, 4).map((v) => ({ at: x(v * 1000), label: `${Number(v.toFixed(2))} km` }));
  const yTicks = niceTicks(maxS, 4).map((v) => ({ at: y(v), label: tick(v) }));
  const px = x(best.d);
  return frame({
    height,
    yTicks,
    xTicks,
    label: `${label}. Peak ${num(best.s)} at ${(best.d / 1000).toFixed(2)} kilometres.`,
    attrs: ` data-plot="${clean.map((p) => `${Math.round(p.d)}:${Math.round(p.s)}`).join(",")}" data-xmax="${Math.round(maxD)}" data-ymax="${Math.round(maxS)}"`,
    svg: `<g class="plot__live"><polygon class="plot__fill" points="0,100 ${line} ${f(x(clean[clean.length - 1].d))},100"/>
      <polyline class="plot__line" points="${line}"/></g>`,
    over: `<span class="plot__dot" style="left:${f(px)}%;top:${f(y(best.s))}%"></span>
      <span class="plot__tag" style="left:${f(px)}%;top:${f(y(best.s))}%"${px > 50 ? ' data-side="left"' : ""}>${esc(compact(best.s))} peak</span>`,
  });
}


// The home page example. Shape and numbers come from two formulas, so the
// delta, the splits and the picture always agree with each other.
export function exampleRun() {
  const END = 6200;
  const AT = 4350;
  const ref = (d) => 1_840_000 * (d / END) ** 2.15 * (1 + 0.05 * Math.sin(d / 520));
  const live = (d) => ref(d) * (1 + 0.16 * Math.sin((d - 900) / 1500) * Math.min(1, d / 1200) + 0.018 * Math.sin(d / 170));
  const range = (to) => Array.from({ length: 90 }, (_, i) => (to * i) / 89);
  const top = ref(END) * 1.08;
  const pt = (fn) => (d) => [(d / END) * 100, 100 - (fn(d) / top) * 100];
  const splits = [];
  for (let d = 250; d <= AT; d += 250) splits.push({ d, delta: Math.round(live(d) - ref(d)) });
  return {
    score: Math.round(live(AT)),
    delta: Math.round(live(AT) - ref(AT)),
    distance: AT,
    total: Math.floor(END / 250),
    splits,
    ref: poly(range(END).map(pt(ref))),
    live: poly(range(AT).map(pt(live))),
    head: pt(live)(AT),
    ghost: pt(ref)(AT),
  };
}
