/* bpe-explore.js: the tier-2 explorers for the BPE experiment figures.

   An explorer is a <div class="bpe-x" data-explorer="NAME" data-src="URL">
   whose title and one-line description are already in the HTML. This
   script fetches the JSON named by data-src, adds the controls, and draws
   an SVG at the width the page gives it. It redraws on every resize, so
   text stays at its real size instead of being scaled.

   It needs bpe-figs.js loaded first: the tooltip and the number formats
   live there. No library. On load it mounts every explorer in the page;
   after inserting more, call window.bpeExplore.mount(element).

   Explorers: scaling (1X), phases (2X), curves (3X, 6X), memray (4X),
   workers (5X), vocab (7X), icicle (8X), runs (RX). */
{
  const NS = "http://www.w3.org/2000/svg";
  const F = window.bpeFigs;
  const FMT = F.FMT;
  let uid = 0;

  // ---- small DOM helpers ---------------------------------------------------
  const rd = (v) => Math.round(v * 10) / 10;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function S(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.append(e);
    return e;
  }
  function H(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === "class") e.className = v;
        else if (k === "text") e.textContent = v;
        else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? "" : v);
      }
    }
    for (const c of kids) if (c != null) e.append(c);
    return e;
  }
  function T(parent, x, y, s, cls, anchor) {
    const t = S("text", { x: rd(x), y: rd(y), class: cls || null, "text-anchor": anchor && anchor !== "start" ? anchor : null }, parent);
    t.textContent = s;
    return t;
  }
  // rough text width, enough to keep labels apart
  const tw = (s, px = 11, mono = true) => String(s).length * px * (mono ? 0.6 : 0.5);
  const tipLines = (s) => s.split("|").map((t, i) => ({ text: t, cls: i === 0 ? "h" : i === 1 ? "s" : "" }));

  // ---- scales and ticks ----------------------------------------------------
  function lin(d0, d1, a, b) {
    const f = (v) => a + ((v - d0) / (d1 - d0 || 1)) * (b - a);
    f.inv = (p) => d0 + ((p - a) / (b - a || 1)) * (d1 - d0);
    f.log = false;
    return f;
  }
  function logS(d0, d1, a, b) {
    const l0 = Math.log10(d0), l1 = Math.log10(d1);
    const f = (v) => a + ((Math.log10(Math.max(v, 1e-12)) - l0) / (l1 - l0 || 1)) * (b - a);
    f.inv = (p) => 10 ** (l0 + ((p - a) / (b - a || 1)) * (l1 - l0));
    f.log = true;
    return f;
  }
  function niceStep(span, n) {
    const raw = span / Math.max(1, n), p = 10 ** Math.floor(Math.log10(raw || 1)), m = raw / p;
    return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
  }
  function linTicks(lo, hi, n = 5) {
    const st = niceStep(hi - lo, n), out = [];
    for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + st * 1e-9; v += st) out.push(+(Math.round(v / st) * st).toPrecision(12));
    return out;
  }
  const num = (v) => String(+v.toPrecision(6));
  const DUR = [[0.001, "1 ms"], [0.01, "10 ms"], [0.1, "100 ms"], [1, "1 s"], [10, "10 s"], [60, "1 min"], [600, "10 min"], [3600, "1 h"], [36000, "10 h"], [86400, "1 day"]];
  const DUR_FILL = [[0.003, "3 ms"], [0.03, "30 ms"], [0.3, "300 ms"], [3, "3 s"], [30, "30 s"], [180, "3 min"], [1800, "30 min"], [10800, "3 h"]];
  function inRange(list, lo, hi) { return list.filter(([v]) => v >= lo * 0.999 && v <= hi * 1.001); }
  function durLog(lo, hi) {
    const t = inRange(DUR, lo, hi);
    return t.length >= 3 ? t : inRange([...DUR, ...DUR_FILL].sort((a, b) => a[0] - b[0]), lo, hi);
  }
  function durLin(hi) {
    const [u, name] = hi >= 7200 ? [3600, "h"] : hi >= 120 ? [60, "min"] : hi >= 2 ? [1, "s"] : [0.001, "ms"];
    return linTicks(0, hi / u, 5).map((v) => [v * u, v === 0 ? "0" : `${num(v)} ${name}`]);
  }
  const GIB_LOG = [[1 / 64, "16 MiB"], [1 / 16, "64 MiB"], [0.25, "256 MiB"], [1, "1 GiB"], [4, "4 GiB"], [16, "16 GiB"], [64, "64 GiB"], [256, "256 GiB"]];
  const X_LOG = [[0.1, "0.1×"], [0.3, "0.3×"], [1, "1×"], [3, "3×"], [10, "10×"], [30, "30×"], [100, "100×"], [300, "300×"], [1000, "1000×"]];
  function decadeTicks(lo, hi, fmt) {
    const out = [];
    for (let k = Math.floor(Math.log10(lo)); 10 ** k <= hi * 1.001; k++) for (const m of [1, 2, 5]) {
      const v = m * 10 ** k;
      if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v);
    }
    const dec = out.filter((v) => Math.abs(Math.log10(v) % 1) < 1e-9);
    return (dec.length >= 3 ? dec : out).map((v) => [v, fmt(v)]);
  }
  const mbs = (v) => (v == null ? "–" : `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)} MB/s`);
  const mib = (v) => (v == null ? "–" : `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} MiB`);

  // A unit = how to format a value and pick log or linear ticks for it.
  const UNIT = {
    dur: { fmt: FMT.dur, log: durLog, lin: durLin },
    gib: { fmt: FMT.gib, log: (lo, hi) => inRange(GIB_LOG, lo, hi), lin: (hi) => linTicks(0, hi, 5).map((v) => [v, v === 0 ? "0" : v < 1 ? FMT.gib(v) : `${num(v)} GiB`]) },
    mbs: { fmt: mbs, log: (lo, hi) => decadeTicks(lo, hi, (v) => `${num(v)} MB/s`), lin: (hi) => linTicks(0, hi, 5).map((v) => [v, v === 0 ? "0" : mbs(v)]) },
    x: { fmt: FMT.x, log: (lo, hi) => inRange(X_LOG, lo, hi), lin: (hi) => linTicks(0, hi, 5).map((v) => [v, `${num(v)}×`]) },
    pct: { fmt: FMT.pct, log: null, lin: () => [0, 0.25, 0.5, 0.75, 1].map((v) => [v, `${v * 100}%`]) },
    mib: { fmt: mib, log: null, lin: (hi) => linTicks(0, hi, 5).map((v) => [v, v === 0 ? "0" : `${num(v)} MiB`]) },
  };

  // ---- axes --------------------------------------------------------------------
  function yAxis(g, fr, ys, ticks) {
    for (const [v, lab] of ticks) {
      const y = ys(v);
      if (y < fr.y0 - 0.5 || y > fr.y1 + 0.5) continue;
      S("line", { class: "grid", x1: fr.x0, x2: fr.x1, y1: rd(y), y2: rd(y) }, g);
      T(g, fr.x0 - 6, y + 3.5, lab, "tk", "end");
    }
  }
  function xAxis(g, fr, xs, ticks, label, grid = true) {
    S("line", { class: "base", x1: fr.x0, x2: fr.x1, y1: fr.y1, y2: fr.y1 }, g);
    let lastEnd = -1e9;
    for (const [v, lab, anchor] of ticks) {
      const x = xs(v);
      if (x < fr.x0 - 0.5 || x > fr.x1 + 0.5) continue;
      if (grid) S("line", { class: "grid", x1: rd(x), x2: rd(x), y1: fr.y0, y2: fr.y1 }, g);
      const w = tw(lab), a = anchor || "middle";
      const left = a === "middle" ? x - w / 2 : a === "end" ? x - w : x;
      if (left < lastEnd + 4) continue; // skip a label that would touch the previous one
      T(g, x, fr.y1 + 15, lab, "tk", a);
      lastEnd = left + w;
    }
    if (label) T(g, (fr.x0 + fr.x1) / 2, fr.y1 + 33, label, "ax", "middle");
  }
  function newSvg(box, W, Hh, label) {
    const svg = S("svg", { viewBox: `0 0 ${W} ${Hh}`, width: W, height: Hh, class: "bpe", role: "img", "aria-label": label });
    box.replaceChildren(svg);
    return svg;
  }
  // a horizontal bar with a rounded data end (right side only)
  function barH(g, x0, x1, y, h, round, attrs = {}) {
    const w = Math.max(0, x1 - x0), r = round ? Math.min(3, w / 2, h / 2) : 0;
    const d = r
      ? `M${rd(x0)},${rd(y)}H${rd(x1 - r)}A${r},${r} 0 0 1 ${rd(x1)},${rd(y + r)}V${rd(y + h - r)}A${r},${r} 0 0 1 ${rd(x1 - r)},${rd(y + h)}H${rd(x0)}Z`
      : `M${rd(x0)},${rd(y)}H${rd(x1)}V${rd(y + h)}H${rd(x0)}Z`;
    return S("path", { d, ...attrs }, g);
  }
  function hatch(svg, cls) {
    let defs = svg.querySelector("defs") || S("defs", null, svg);
    const id = `bx-h${++uid}`;
    const p = S("pattern", { id, class: cls, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    S("rect", { width: 6, height: 6, class: "hatch-bg" }, p);
    S("line", { x1: 0, y1: 0, x2: 0, y2: 6, stroke: "currentColor", "stroke-width": 2.2 }, p);
    return `url(#${id})`;
  }

  // ---- hover -------------------------------------------------------------------
  // per-mark tooltips from data-tip="head|sub|line"
  function tips(svg) {
    let cur = null;
    svg.addEventListener("pointermove", (e) => {
      const g = e.target.closest ? e.target.closest("[data-tip]") : null;
      if (!g || !svg.contains(g)) { if (cur) { cur.classList.remove("on"); cur = null; F.hide(); } return; }
      if (g !== cur) { if (cur) cur.classList.remove("on"); cur = g; g.classList.add("on"); F.show(tipLines(g.dataset.tip), e.clientX, e.clientY); }
      else F.place(e.clientX, e.clientY);
    });
    svg.addEventListener("pointerleave", () => { if (cur) cur.classList.remove("on"); cur = null; F.hide(); });
  }
  // A crosshair that snaps to the nearest of xs (pixel positions, sorted).
  // read(i) -> {x, dots: [{y, cls}], lines: [...tooltip lines]}
  function crosshair(svg, fr, xs, read, onPick) {
    const g = S("g", { class: "xh", "pointer-events": "none", visibility: "hidden" }, svg);
    const line = S("line", { class: "xh-line", y1: fr.y0, y2: fr.y1 }, g);
    const dots = S("g", null, g);
    const zone = S("rect", { x: fr.x0 - 8, y: fr.y0 - 4, width: fr.x1 - fr.x0 + 16, height: fr.y1 - fr.y0 + 8, fill: "transparent", class: "xz" }, svg);
    let idx = -1;
    function nearest(px) {
      let lo = 0, hi = xs.length - 1;
      if (hi < 0) return -1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] < px) lo = mid; else hi = mid; }
      return Math.abs(xs[lo] - px) <= Math.abs(xs[hi] - px) ? lo : hi;
    }
    function draw(i, cx, cy) {
      if (i < 0) return;
      idx = i;
      const r = read(i);
      line.setAttribute("x1", rd(r.x));
      line.setAttribute("x2", rd(r.x));
      dots.replaceChildren();
      for (const d of r.dots) if (d.y != null && isFinite(d.y)) S("circle", { cx: rd(r.x), cy: rd(d.y), r: 4.5, class: `xh-dot ${d.cls}`, fill: "currentColor" }, dots);
      g.setAttribute("visibility", "visible");
      if (cx == null) { const b = svg.getBoundingClientRect(); cx = b.left + r.x; cy = b.top + fr.y0; }
      F.show(r.lines, cx, cy);
      if (onPick) onPick(i);
    }
    function off() { g.setAttribute("visibility", "hidden"); F.hide(); }
    zone.addEventListener("pointermove", (e) => { const b = svg.getBoundingClientRect(); draw(nearest(e.clientX - b.left), e.clientX, e.clientY); });
    zone.addEventListener("pointerleave", off);
    svg.setAttribute("tabindex", "0");
    svg.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const step = e.shiftKey ? Math.max(1, Math.round(xs.length / 20)) : 1;
      draw(idx < 0 ? 0 : clamp(idx + (e.key === "ArrowRight" ? step : -step), 0, xs.length - 1));
    });
    svg.addEventListener("blur", off);
    return { zone, draw, off, nearest };
  }

  // ---- controls --------------------------------------------------------------------
  function seg(label, opts, value, onChange) {
    const wrap = H("span", { class: "grp" });
    if (label) wrap.append(H("span", { class: "lab", text: label }));
    const box = H("span", { class: "seg", role: "group", "aria-label": label || null });
    const btns = opts.map(([v, t]) => {
      const b = H("button", { type: "button", "aria-pressed": String(v === value), text: t });
      b.addEventListener("click", () => { set(v); onChange(v); });
      box.append(b);
      return [v, b];
    });
    function set(v) { for (const [k, b] of btns) b.setAttribute("aria-pressed", String(k === v)); }
    wrap.append(box);
    wrap.set = set;
    return wrap;
  }
  // multi-select series buttons; doubles as the legend (swatch + name)
  function toggles(series, on, onChange) {
    const box = H("span", { class: "seg tog", role: "group", "aria-label": "Series shown" });
    for (const s of series) {
      const b = H("button", { type: "button", "aria-pressed": String(on.has(s.id)) }, H("i", { class: `swatch c-${s.id}` }), H("span", { text: s.label }));
      b.addEventListener("click", () => {
        if (on.has(s.id)) { if (on.size > 1) on.delete(s.id); } else on.add(s.id);
        b.setAttribute("aria-pressed", String(on.has(s.id)));
        onChange();
      });
      box.append(b);
    }
    return box;
  }
  function selectBox(label, opts, value, onChange) {
    const id = `bx-s${++uid}`;
    const sel = H("select", { id });
    for (const [v, t] of opts) sel.append(H("option", { value: v, selected: v === value, text: t }));
    sel.addEventListener("change", () => onChange(sel.value));
    const wrap = H("span", { class: "grp" }, H("label", { class: "lab", for: id, text: label }), sel);
    wrap.sel = sel;
    return wrap;
  }
  function check(label, value, onChange) {
    const id = `bx-c${++uid}`;
    const inp = H("input", { type: "checkbox", id, checked: value });
    inp.addEventListener("change", () => onChange(inp.checked));
    return H("span", { class: "grp chk" }, inp, H("label", { for: id, text: label }));
  }
  // draw(width) now and whenever the box changes width. The draw waits for the next
  // frame: drawing inside the observer can resize the page and re-trigger it.
  function responsive(box, draw) {
    let w0 = 0, queued = false;
    const ro = new ResizeObserver(() => {
      const w = Math.floor(box.clientWidth);
      if (w > 0 && w !== w0 && !queued) {
        queued = true;
        requestAnimationFrame(() => { queued = false; w0 = Math.floor(box.clientWidth); if (w0 > 0) draw(w0); });
      }
    });
    ro.observe(box);
    return () => { if (w0) draw(w0); };
  }
  // the standard body of an explorer: controls row, optional legend, plot, note
  function shell(root) {
    const ctl = H("div", { class: "ctl" });
    const legend = H("div", { class: "xlegend" });
    const plot = H("div", { class: "plot" });
    const note = H("p", { class: "note" });
    root.append(ctl, legend, plot, note);
    return { ctl, legend, plot, note };
  }
  function legendItem(cls, label, kind = "sq") {
    const sw = H("i", { class: `lsw ${kind} ${cls}` });
    return H("span", { class: "li" }, sw, H("span", { text: label }));
  }

  const EX = {};

  // =============================================================================
  // 1X scaling: one metric against corpus size, every implementation
  // =============================================================================
  EX.scaling = (root, data) => {
    const sizes = [];
    const series = [];
    for (const r of data) {
      if (!sizes.some((s) => s.id === r.size)) sizes.push({ id: r.size, bytes: r.bytes, name: r.name });
      let s = series.find((x) => x.id === r.series);
      if (!s) series.push((s = { id: r.series, label: r.label, pts: {} }));
      s.pts[r.size] = r;
    }
    const M = {
      wall: { b: "Wall clock", f: (p) => p.wall, u: "dur", est: true, sub: "end-to-end wall clock" },
      pretok: { b: "Pretokenise", f: (p) => p.pretok, u: "dur", est: false, sub: "time before the first merge: reading, splitting and counting" },
      merge: { b: "Merges", f: (p) => p.merge, u: "dur", est: true, sub: "merge phase, from merge 1 to the last merge" },
      tput: { b: "Throughput", f: (p, sz) => (p.wall ? sz.bytes / p.wall / 1e6 : null), u: "mbs", est: true, sub: "megabytes of text per second of wall clock" },
      rel: { b: "× incrementalbpe", f: (p, sz, base) => (p.wall && base && base.wall ? p.wall / base.wall : null), u: "x", est: true, sub: "wall clock divided by incrementalbpe's at the same size" },
      peak: { b: "Peak memory", f: (p) => p.peak, u: "gib", est: false, sub: "peak resident memory of the whole process tree" },
    };
    const st = { m: M[root.dataset.metric] ? root.dataset.metric : "wall", log: true, on: new Set(series.map((s) => s.id)) };
    const { ctl, plot, note } = shell(root);
    ctl.append(
      seg("Show", Object.entries(M).map(([k, v]) => [k, v.b]), st.m, (v) => { st.m = v; redraw(); }),
      seg("Axis", [[true, "Log"], [false, "Linear"]], st.log, (v) => { st.log = v; redraw(); }),
      toggles(series, st.on, () => redraw()),
    );
    const sizeBy = Object.fromEntries(sizes.map((s) => [s.id, s]));
    const ANCHOR = { "8G": "end", full: "start" };

    function value(s, sz) {
      const p = s.pts[sz.id];
      if (!p || !["measured", "near", "estimate"].includes(p.kind)) return null;
      const base = series.find((x) => x.id === "incr")?.pts[sz.id];
      const v = M[st.m].f(p, sz, base);
      if (v == null || !(v > 0)) return null;
      const est = M[st.m].est && p.kind === "estimate";
      return { v, est, p };
    }

    const redraw = responsive(plot, (W) => {
      const m = M[st.m], U = UNIT[m.u];
      const Hh = clamp(Math.round(W * 0.6), 280, 420);
      const fr = { x0: W < 480 ? 56 : 64, x1: W - 18, y0: 14, y1: Hh - 42 };
      const svg = newSvg(plot, W, Hh, `${m.b} against corpus size`);
      const vis = series.filter((s) => st.on.has(s.id));
      const vals = [];
      for (const s of vis) for (const sz of sizes) { const r = value(s, sz); if (r) vals.push(r.v); }
      if (st.m === "rel") vals.push(1);
      let lo = Math.min(...vals), hi = Math.max(...vals);
      if (!vals.length) { lo = 1; hi = 10; }
      const log = st.log && U.log;
      const ys = log ? logS(lo / 1.6, hi * 1.6, fr.y1, fr.y0) : lin(0, hi * 1.08, fr.y1, fr.y0);
      const xs = logS(1.55e6, 1.62e10, fr.x0, fr.x1);
      const g = S("g", null, svg);
      yAxis(g, fr, ys, log ? U.log(lo / 1.6, hi * 1.6) : U.lin(hi * 1.08));
      xAxis(g, fr, xs, sizes.map((s) => [s.bytes, s.id, ANCHOR[s.id]]), "OpenWebText prefix size (log scale)");
      if (st.m === "rel") S("line", { class: "ref", x1: fr.x0, x2: fr.x1, y1: rd(ys(1)), y2: rd(ys(1)) }, g);
      for (const s of vis) {
        const sg = S("g", { class: `c-${s.id}`, "data-series": s.id }, svg);
        let prev = null;
        for (const sz of sizes) {
          const r = value(s, sz);
          if (!r) { prev = null; continue; }
          const x = xs(sz.bytes), y = ys(r.v);
          if (prev) S("line", { x1: rd(prev.x), y1: rd(prev.y), x2: rd(x), y2: rd(y), stroke: "currentColor", "stroke-width": 2, "stroke-dasharray": prev.est || r.est ? "4 3" : null }, sg);
          prev = { x, y, est: r.est };
        }
        for (const sz of sizes) {
          const r = value(s, sz);
          const p = s.pts[sz.id];
          if (r) {
            const x = xs(sz.bytes), y = ys(r.v);
            const lohi = st.m === "wall" ? [p.wall_lo, p.wall_hi] : st.m === "merge" ? [p.merge_lo, p.merge_hi] : null;
            if (lohi && lohi[0] && p.reps > 1 && Math.abs(ys(lohi[0]) - ys(lohi[1])) > 3) S("line", { x1: rd(x), x2: rd(x), y1: rd(ys(lohi[0])), y2: rd(ys(lohi[1])), stroke: "currentColor", "stroke-width": 1.5 }, sg);
            if (p.kind === "near") S("path", { d: `M${rd(x)},${rd(y - 6)}L${rd(x + 6)},${rd(y)}L${rd(x)},${rd(y + 6)}L${rd(x - 6)},${rd(y)}Z`, fill: "currentColor", stroke: "var(--surface)", "stroke-width": 2 }, sg);
            else S("circle", { cx: rd(x), cy: rd(y), r: 4.5, class: r.est ? "hollow" : null, fill: r.est ? null : "currentColor", stroke: r.est ? "currentColor" : "var(--surface)", "stroke-width": 2 }, sg);
          } else if (p && p.kind === "failed") {
            const x = xs(sz.bytes), y = fr.y1 - 9;
            S("path", { d: `M${rd(x - 4)},${rd(y - 4)}L${rd(x + 4)},${rd(y + 4)}M${rd(x - 4)},${rd(y + 4)}L${rd(x + 4)},${rd(y - 4)}`, stroke: "currentColor", "stroke-width": 2 }, sg);
          }
        }
      }
      const xsPx = sizes.map((s) => xs(s.bytes));
      crosshair(svg, fr, xsPx, (i) => {
        const sz = sizes[i];
        const rows = [];
        for (const s of vis) {
          const r = value(s, sz), p = s.pts[sz.id];
          if (r) rows.push({ v: r.v, swatch: `c-${s.id}`, label: s.label, value: U.fmt(r.v) + (r.est ? " (est.)" : "") + (p.kind === "near" ? " *" : "") });
          else if (p && p.kind === "failed") rows.push({ v: -1, swatch: `c-${s.id}`, label: s.label, value: "run failed" });
        }
        rows.sort((a, b) => b.v - a.v);
        const lines = [{ text: sizeBy[sz.id].name, cls: "h" }, { text: `vocab 1,000 · ${m.sub}`, cls: "s" }, ...rows];
        if (vis.some((s) => s.pts[sz.id]?.kind === "near")) lines.push({ text: "* stopped at 740 of 743 merges", cls: "s" });
        return { x: xsPx[i], dots: vis.map((s) => { const r = value(s, sz); return { y: r ? ys(r.v) : null, cls: `c-${s.id}` }; }), lines };
      });
      const anyEst = vis.some((s) => sizes.some((sz) => value(s, sz)?.est));
      const anyFail = vis.some((s) => sizes.some((sz) => s.pts[sz.id]?.kind === "failed"));
      const where = (kind, test) => vis.flatMap((s) => sizes.filter((sz) => s.pts[sz.id]?.kind === kind && test(value(s, sz))).map((sz) => `${s.label} at ${sz.id}`));
      const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0]);
      const near = where("near", (r) => r);
      const short = where("estimate", (r) => r && !r.est);  // a measured value (memory, pretokenising) from a 20-merge run
      // peak memory: say when lines hide under each other, from the data (within 1% from some size up)
      let overlap = "";
      const trio = vis.filter((s) => ["par", "incr", "old", "fixed"].includes(s.id));
      if (st.m === "peak" && trio.length > 1) {
        const same = sizes.map((sz) => { const v = trio.map((s) => value(s, sz)?.v); return v.every((x) => x != null) && Math.max(...v) / Math.min(...v) < 1.01; });
        const from = same.lastIndexOf(false) + 1;
        if (from < sizes.length - 1) overlap = `From ${sizes[from].id} up, ${list(trio.map((s) => s.label))} peak within 1% of each other, so their lines lie on top of one another. `;
      }
      note.textContent = `${m.b}: ${m.sub}. ` +
        (anyEst ? "Hollow points and dashed lines are estimates from a 20-merge run (figure 1A explains how). " : "") +
        (short.length ? `${list(short)} come${short.length > 1 ? "" : "s"} from ${short.length > 1 ? "their 20-merge runs" : "its 20-merge run"}. ` : "") +
        (near.length ? `A diamond marks a run that stopped at 740 of 743 merges (${list(near)}). ` : "") +
        overlap + (anyFail ? "× marks a run that failed. " : "") + "Points are the mean of the repeats; a vertical tick shows their range where it is visible. " +
        (log ? "" : "Linear axis: the small corpora sit on the floor.");
    });
  };

  // =============================================================================
  // 2X phases: where the wall clock goes, at one corpus size
  // =============================================================================
  EX.phases = (root, data) => {
    const sizes = [];
    const rows = {};
    for (const r of data) {
      if (!sizes.some((s) => s.id === r.size)) sizes.push({ id: r.size, name: r.name });
      (rows[r.size] = rows[r.size] || []).push(r);
    }
    const st = { size: root.dataset.size || "2G", share: false };
    const { ctl, legend, plot, note } = shell(root);
    ctl.append(
      seg("Corpus", sizes.map((s) => [s.id, s.id]), st.size, (v) => { st.size = v; redraw(); }),
      seg("Scale", [[false, "Time"], [true, "Share"]], st.share, (v) => { st.share = v; redraw(); }),
    );

    const PH = [["ph-pre", "pretok", "pretokenise"], ["ph-mrg", "merge", "merges"], ["ph-oth", "other", "start-up and finish"]];

    const redraw = responsive(plot, (W) => {
      const list = (rows[st.size] || []).filter((r) => r.kind !== "none");
      legend.replaceChildren(legendItem("ph-pre", "pretokenise"), legendItem("ph-mrg", "merges"), legendItem("ph-oth", "start-up and finish"),
        ...(list.some((r) => r.kind === "estimate") ? [legendItem("ph-mrg", "estimated", "hatch")] : []));
      const lab = W < 480 ? 108 : 150;
      const rh = 34;
      const Hh = 24 + list.length * rh + 40;
      const fr = { x0: lab, x1: W - (st.share ? 16 : 74), y0: 12, y1: Hh - 40 };
      const svg = newSvg(plot, W, Hh, `Phases at ${st.size}`);
      const sz = sizes.find((s) => s.id === st.size);
      const ok = list.filter((r) => r.kind !== "failed");
      const tmax = Math.max(1, ...ok.map((r) => r.wall || 0));
      const unit = tmax >= 7200 ? [3600, "hours"] : tmax >= 120 ? [60, "minutes"] : [1, "seconds"];
      const xs = st.share ? lin(0, 1, fr.x0, fr.x1) : lin(0, tmax * 1.02, fr.x0, fr.x1);
      const g = S("g", null, svg);
      const ticks = st.share ? [0, 0.25, 0.5, 0.75, 1].map((v) => [v, `${v * 100}%`]) : linTicks(0, tmax / unit[0], 5).map((v) => [v * unit[0], num(v)]);
      xAxis(g, fr, xs, ticks, st.share ? "share of the wall clock" : `wall clock (${unit[1]})`);
      const hpat = hatch(svg, "ph-mrg");
      list.forEach((r, i) => {
        const y = fr.y0 + i * rh + 6;
        const name = r.label + (r.kind === "estimate" ? " (est.)" : "");
        T(svg, fr.x0 - 10, y + 15, W < 480 ? shortName(name) : name, "rl", "end");
        if (r.kind === "failed") { T(svg, fr.x0 + 6, y + 15, "run failed", "nm"); return; }
        const tot = (r.pretok || 0) + (r.merge || 0) + (r.other || 0);
        const segs = PH.map(([cls, key, nm]) => [cls, r[key] || 0, nm]).filter((s) => s[1] > 0);
        let x = xs(0);
        segs.forEach(([cls, v, nm], k) => {
          const last = k === segs.length - 1;
          const w = st.share ? (v / tot) * (fr.x1 - fr.x0) : xs(v) - xs(0);
          const est = r.kind === "estimate" && cls === "ph-mrg";
          const sg = S("g", { class: cls, "data-tip": `${r.label} · ${sz.name}|${nm}: ${FMT.dur(v)}${est ? " (estimated)" : ""}|${((100 * v) / tot).toFixed(0)}% of the run` }, svg);
          barH(sg, x, x + w - (last ? 0 : 2), y, 22, last, { fill: est ? hpat : "currentColor" });
          if (st.share && w > 36) {
            if (est) S("rect", { x: rd(x + w / 2 - 19), y: y + 4, width: 38, height: 14, rx: 3, class: "hatch-bg" }, sg);
            T(sg, x + w / 2, y + 15, `${((100 * v) / tot).toFixed(0)}%`, est || cls === "ph-oth" ? "vl" : "vl-in", "middle");
          }
          x += w;
        });
        if (!st.share) T(svg, x + 7, y + 15, FMT.dur(r.wall) + (r.kind === "estimate" ? " (est.)" : r.kind === "near" ? " *" : ""), "vl");
      });
      tips(svg);
      const near = list.some((r) => r.kind === "near");
      note.textContent = "Split at the timestamp of merge 1: before it is pretokenisation (including the first pair count), after it the merge loop. " +
        (list.some((r) => r.kind === "estimate") ? "Hatched: estimated from a 20-merge run. " : "") +
        (near ? "* stopped at 740 of 743 merges. " : "") + "Hover a segment for its time.";
    });
  };

  // =============================================================================
  // 3X / 6X curves: per-merge timelines of one dataset
  // =============================================================================
  const curveCache = {};
  function loadCurve(base, id) {
    if (!curveCache[id]) {
      curveCache[id] = fetch(`${base}curve-${id}.json`).then((r) => { if (!r.ok) throw new Error(`curve ${id}: ${r.status}`); return r.json(); }).then((recs) => {
        // records -> columns
        const k = recs.map((r) => r.k), a = recs.map((r) => r.a), b = recs.map((r) => r.b), occ = recs.map((r) => r.occ);
        return { k, a, b, occ, col: (sid) => recs.map((r) => (r[sid] == null ? null : r[sid])) };
      });
    }
    return curveCache[id];
  }
  const vis = (s) => (s == null ? "" : s);
  function mergeNote(c, i) {
    if (c.a[i] == null) return "";
    return `${vis(c.a[i])} + ${vis(c.b[i])} → ${vis(c.a[i])}${vis(c.b[i])} · ${FMT.int(c.occ[i])} occurrences`;
  }

  EX.curves = (root, index) => {
    const base = (root.dataset.src || "").replace(/[^/]*$/, "");
    const allow = root.dataset.datasets ? root.dataset.datasets.split(",") : index.map((d) => d.id);
    const sets = index.filter((d) => allow.includes(d.id));
    const st = {
      ds: sets.some((d) => d.id === root.dataset.dataset) ? root.dataset.dataset : sets[0].id,
      view: root.dataset.view || "cum", ylog: root.dataset.y !== "lin", xlog: root.dataset.x === "log",
      smooth: +(root.dataset.smooth || 15), zoom: null, on: null,
    };
    const want = root.dataset.series ? root.dataset.series.split(",") : null;
    const { ctl, legend, plot, note } = shell(root);
    const togBox = H("div", { class: "ctl" });
    const smoothSeg = seg("Smooth", [[1, "1"], [15, "15"], [101, "101"]], st.smooth, (v) => { st.smooth = v; redraw(); });
    const yseg = seg("y", [[true, "Log"], [false, "Linear"]], st.ylog, (v) => { st.ylog = v; redraw(); });
    const zoomBtn = H("button", { type: "button", class: "plain", hidden: true, text: "Reset zoom" });
    zoomBtn.addEventListener("click", () => { st.zoom = null; redraw(); });
    ctl.append(
      selectBox("Dataset", sets.map((d) => [d.id, d.title]), st.ds, (v) => { st.ds = v; st.zoom = null; st.on = null; load(); }),
      seg("View", [["cum", "Cumulative"], ["per", "Per merge"], ["share", "Share of total"]], st.view, (v) => { st.view = v; redraw(); }),
      yseg, seg("x", [[false, "Linear"], [true, "Log"]], st.xlog, (v) => { st.xlog = v; st.zoom = null; redraw(); }), smoothSeg, zoomBtn,
    );
    ctl.after(togBox);
    let meta = null, cur = null, redraw = () => {};
    // meta and cur change together when the data lands, so the chart on screen (and its hover) always
    // has a matching pair; until then a redraw waits (st.on is null), and a load that lands late is ignored
    function load() {
      const ds = st.ds;
      loadCurve(base, ds).then((c) => {
        if (st.ds !== ds) return;
        meta = sets.find((d) => d.id === ds);
        cur = c;
        if (!st.on) st.on = new Set(meta.series.filter((s) => !want || want.includes(s.id)).map((s) => s.id));
        togBox.replaceChildren(toggles(meta.series, st.on, () => redraw()));
        redraw();
      }).catch((e) => { note.textContent = `Could not load the data (${e.message}).`; });
    }
    // per-merge mean over at least w merges, at the midpoint of each window
    function perMerge(k, c, w) {
      const xs = [], ys = [];
      let j = 0;
      for (let i = 1; i < k.length; i++) {
        if (c[i] == null) break;
        while (j < i - 1 && k[j + 1] <= k[i] - w) j++;
        if (k[i] - k[j] < w && w > 1 && i < w) continue;
        xs.push((k[i] + k[j]) / 2 + 0.5);
        ys.push((c[i] - c[j]) / (k[i] - k[j]));
      }
      return { xs, ys };
    }

    redraw = responsive(plot, (W) => {
      if (!cur || !meta || !st.on) return;
      smoothSeg.hidden = st.view !== "per";
      yseg.hidden = st.view === "share";
      zoomBtn.hidden = !st.zoom;
      const Hh = clamp(Math.round(W * 0.58), 280, 420);
      const fr = { x0: W < 480 ? 58 : 66, x1: W - 16, y0: 16, y1: Hh - 42 };
      const svg = newSvg(plot, W, Hh, `${meta.title}: merge timeline`);
      const k = cur.k, n = k.length, kmax = k[n - 1];
      const shown = meta.series.filter((s) => st.on.has(s.id));
      // the lines in data units
      const lines = shown.map((s) => {
        const c = cur.col(s.id);
        if (st.view === "per") { const p = perMerge(k, c, st.smooth); return { s, xs: p.xs, ys: p.ys }; }
        const last = c.filter((v) => v != null).at(-1) || 1;
        const xs = [], ys = [];
        const dropZero = st.view === "cum" && st.ylog;
        for (let i = 0; i < n; i++) if (c[i] != null && !(dropZero && c[i] <= 0)) { xs.push(k[i]); ys.push(st.view === "share" ? c[i] / last : c[i]); }
        return { s, xs, ys };
      });
      const [z0, z1] = st.zoom || [st.xlog ? 1 : 0, kmax];
      const xsc = st.xlog ? logS(Math.max(1, z0), z1, fr.x0, fr.x1) : lin(z0, z1, fr.x0, fr.x1);
      const inZoom = (x) => x >= z0 && x <= z1;
      const ylog = st.ylog && st.view !== "share";
      const FLOOR = st.view === "per" ? 0.0005 : 0.001;
      let vals = [];
      for (const L of lines) L.ys.forEach((v, i) => { if (inZoom(L.xs[i]) && v != null) vals.push(ylog ? Math.max(v, FLOOR) : v); });
      if (!vals.length) vals = [FLOOR, 1];
      const lo = Math.min(...vals), hi = Math.max(...vals);
      const ysc = st.view === "share" ? lin(0, 1, fr.y1, fr.y0) : ylog ? logS(Math.max(FLOOR, lo / 1.5), hi * 1.5, fr.y1, fr.y0) : lin(0, hi * 1.06, fr.y1, fr.y0);
      const g = S("g", null, svg);
      const U = st.view === "share" ? UNIT.pct : UNIT.dur;
      yAxis(g, fr, ysc, st.view === "share" ? U.lin() : ylog ? durLog(Math.max(FLOOR, lo / 1.5), hi * 1.5) : durLin(hi * 1.06));
      const xt = st.xlog ? decadeTicks(Math.max(1, z0), z1, (v) => FMT.int(v)) : linTicks(z0, z1, W < 480 ? 4 : 6).map((v) => [v, FMT.int(v)]);
      xAxis(g, fr, xsc, xt, `merge number${st.xlog ? " (log scale)" : ""} · vocab = merges + 257`);
      // clip lines to the plot
      const cid = `bx-c${++uid}`;
      S("rect", { x: fr.x0, y: fr.y0 - 6, width: fr.x1 - fr.x0, height: fr.y1 - fr.y0 + 6 }, S("clipPath", { id: cid }, S("defs", null, svg)));
      const pg = S("g", { "clip-path": `url(#${cid})` }, svg);
      for (const L of lines) {
        const pts = [];
        L.xs.forEach((x, i) => { if (x >= z0 - (z1 - z0) * 0.02 && x <= z1 + (z1 - z0) * 0.02) pts.push(`${rd(xsc(x))},${rd(ysc(ylog ? Math.max(L.ys[i], FLOOR) : L.ys[i]))}`); });
        if (pts.length > 1) S("path", { d: `M${pts.join("L")}`, class: `c-${L.s.id}`, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linejoin": "round", "data-series": L.s.id }, pg);
      }
      // heap rebuilds (of whichever series logged them), as ticks along the top
      const rbS = shown.find((s) => s.rb && s.rb.length);
      if (rbS && st.view !== "share") {
        const tg = S("g", { class: `c-${rbS.id}` }, pg);
        for (const r of rbS.rb) if (inZoom(r)) S("line", { x1: rd(xsc(r)), x2: rd(xsc(r)), y1: fr.y0, y2: fr.y0 + 7, stroke: "currentColor", "stroke-width": 1, opacity: 0.6 }, tg);
        T(svg, fr.x1, fr.y0 - 4, `ticks: the ${FMT.int(rbS.rb.length)} merges that paid for a heap rebuild`, "nm", "end");
      }
      // crosshair on the sampled merges
      const idx = [];
      for (let i = 0; i < n; i++) if (inZoom(k[i]) && (!st.xlog || k[i] >= 1)) idx.push(i);
      const xsPx = idx.map((i) => xsc(k[i]));
      const lookup = lines.map((L) => { const m = new Map(); L.xs.forEach((x, i) => m.set(Math.round(x - (st.view === "per" ? 0.5 : 0)), L.ys[i])); return m; });
      const ch = crosshair(svg, fr, xsPx, (j) => {
        const i = idx[j], kk = k[i];
        const rows = [];
        const dots = [];
        lines.forEach((L, li) => {
          let v;
          if (st.view === "per") {
            // nearest window midpoint
            let best = null, bd = 1e18;
            for (let q = 0; q < L.xs.length; q++) { const d = Math.abs(L.xs[q] - kk); if (d < bd) { bd = d; best = q; } if (L.xs[q] > kk + 1) break; }
            v = best == null ? null : L.ys[best];
          } else v = lookup[li].get(kk);
          if (v == null) return;
          dots.push({ y: ysc(ylog ? Math.max(v, FLOOR) : v), cls: `c-${L.s.id}` });
          rows.push({ v, swatch: `c-${L.s.id}`, label: L.s.label, value: st.view === "share" ? FMT.pct(v) : st.view === "per" ? `${FMT.dur(v)} per merge` : FMT.dur(v) });
        });
        rows.sort((a, b) => b.v - a.v);
        const rb = rbS && rbS.rb.includes(kk) ? [{ text: `this merge paid for a heap rebuild (${shortName(rbS.label)})`, cls: "s" }] : [];
        return { x: xsc(kk), dots, lines: [{ text: `merge ${FMT.int(kk)} · vocab ${FMT.int(kk + 257)}`, cls: "h" }, { text: mergeNote(cur, i), cls: "s" }, ...rb, ...rows] };
      });
      // drag across the plot to zoom in on those merges
      let drag = null;
      const band = S("rect", { class: "zoomband", y: fr.y0, height: fr.y1 - fr.y0, width: 0, visibility: "hidden" }, svg);
      ch.zone.addEventListener("pointerdown", (e) => {
        const b = svg.getBoundingClientRect();
        drag = { x: e.clientX - b.left };
        ch.zone.setPointerCapture(e.pointerId);
      });
      ch.zone.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const b = svg.getBoundingClientRect(), x = clamp(e.clientX - b.left, fr.x0, fr.x1);
        band.setAttribute("x", Math.min(drag.x, x));
        band.setAttribute("width", Math.abs(x - drag.x));
        band.setAttribute("visibility", "visible");
      });
      ch.zone.addEventListener("pointerup", (e) => {
        if (!drag) return;
        const b = svg.getBoundingClientRect(), x = clamp(e.clientX - b.left, fr.x0, fr.x1);
        const a = Math.min(drag.x, x), c = Math.max(drag.x, x);
        drag = null;
        band.setAttribute("visibility", "hidden");
        if (c - a > 12) {
          const k0 = Math.max(1, Math.floor(xsc.inv(a))), k1 = Math.ceil(xsc.inv(c));
          if (k1 - k0 >= 8) { st.zoom = [k0, k1]; redraw(); }
        }
      });
      svg.addEventListener("dblclick", () => { if (st.zoom) { st.zoom = null; redraw(); } });
      const what = { cum: "Cumulative merge time since merge 1.", per: `Time per merge: the mean over ${st.smooth === 1 ? "each merge" : `${st.smooth} merges`}${n < kmax ? " (or the gap between sampled merges, if wider)" : ""}.`, share: "Each line's share of its own total merge time: a straight diagonal would mean every merge costs the same." }[st.view];
      note.textContent = `${what} ${meta.note || ""} Timestamps have 1 ms resolution${st.view === "per" && ylog ? "; a 0 ms merge is drawn at the floor" : ""}. Drag across the plot to zoom; double-click to zoom out. Hover for the merged pair.`;
    });
    load();
  };

  // =============================================================================
  // 4X memray: memory over time, main process and workers
  // =============================================================================
  EX.memray = (root, data) => {
    const by = {};
    for (const r of data) {
      const e = (by[r.series] = by[r.series] || { id: r.series, label: r.label, corpus: r.corpus, vocab: r.vocab, n: r.workers_n, timed: r.timed_s, main: null, workers: [] });
      if (r.proc === "main") e.main = r.pts; else e.workers.push(r.pts);
    }
    const list = Object.values(by);
    const st = { id: by[root.dataset.series] ? root.dataset.series : list[0].id, heap: false, workers: true };
    const { ctl, legend, plot, note } = shell(root);
    const tiles = H("div", { class: "tiles" });
    plot.before(tiles);
    ctl.append(
      seg("Implementation", list.map((e) => [e.id, shortName(e.label)]), st.id, (v) => { st.id = v; redraw(); }),
      seg("Measure", [[false, "Resident memory"], [true, "Python heap"]], st.heap, (v) => { st.heap = v; redraw(); }),
      check("workers", st.workers, (v) => { st.workers = v; redraw(); }),
    );
    const wBox = ctl.querySelector(".chk input");
    function tile(k, v, d) { return H("div", { class: "tile" }, H("div", { class: "k", text: k }), H("div", { class: "v", text: v }), d ? H("div", { class: "d", text: d }) : null); }
    const redraw = responsive(plot, (W) => {
      const e = by[st.id];
      const col = st.heap ? 2 : 1;
      const main = e.main || [];
      const ws = st.workers ? e.workers : [];
      wBox.disabled = !e.workers.length;  // minbpe and frequencybpe have no workers to show
      const tEnd = Math.max(main.at(-1)?.[0] || 1, ...e.workers.map((w) => w.at(-1)?.[0] || 0));
      const peakMain = Math.max(...main.map((p) => p[col]));
      const peakW = e.workers.length ? Math.max(...e.workers.map((w) => Math.max(...w.map((p) => p[col])))) : 0;
      tiles.replaceChildren(
        tile("main process peak", mib(peakMain), st.heap ? "Python heap" : "resident memory"),
        e.workers.length ? tile("largest worker peak", mib(peakW), `${e.workers.length} workers`) : tile("workers", "none", "one process does everything"),
        tile("run under memray", FMT.dur(tEnd), e.timed ? `${FMT.dur(e.timed)} timed without it` : `${e.corpus}, vocab ${FMT.int(e.vocab)}`),
      );
      legend.replaceChildren(legendItem(`c-${e.id}`, "main process", "line"), ...(e.workers.length && st.workers ? [legendItem(`c-${e.id}`, "one line per worker", "thin")] : []));
      const Hh = clamp(Math.round(W * 0.52), 250, 380);
      const fr = { x0: W < 480 ? 62 : 70, x1: W - 16, y0: 12, y1: Hh - 42 };
      const svg = newSvg(plot, W, Hh, `${e.label}: memory over time`);
      const hi = Math.max(peakMain, ...ws.map((w) => Math.max(...w.map((p) => p[col]))), 1);
      const xs = lin(0, tEnd, fr.x0, fr.x1), ys = lin(0, hi * 1.08, fr.y1, fr.y0);
      const g = S("g", null, svg);
      yAxis(g, fr, ys, UNIT.mib.lin(hi * 1.08));
      xAxis(g, fr, xs, durLin(tEnd).map(([v, l]) => [v, l]), "time since the run started");
      const sg = S("g", { class: `c-${e.id}` }, svg);
      const path = (pts, wdt, parent) => { if (pts.length > 1) S("path", { d: `M${pts.map((p) => `${rd(xs(p[0]))},${rd(ys(p[col]))}`).join("L")}`, fill: "none", stroke: "currentColor", "stroke-width": wdt, "stroke-linejoin": "round" }, parent); };
      const wg = S("g", { opacity: 0.45 }, sg);
      for (const w of ws) path(w, 1, wg);
      path(main, 2, sg);
      // crosshair on the main process samples
      const xsPx = main.map((p) => xs(p[0]));
      crosshair(svg, fr, xsPx, (i) => {
        const t = main[i][0];
        const lines = [{ text: `${FMT.dur(t)} into the run`, cls: "h" }, { text: st.heap ? "Python heap" : "resident memory", cls: "s" }, { swatch: `c-${e.id}`, label: "main process", value: mib(main[i][col]) }];
        if (ws.length) {
          const at = ws.map((w) => { let best = null; for (const p of w) { if (p[0] <= t + 0.05) best = p; else break; } return best && t - best[0] < 1 ? best[col] : null; }).filter((v) => v != null);
          if (at.length) {
            lines.push({ swatch: `c-${e.id}`, label: `largest of ${at.length} workers`, value: mib(Math.max(...at)) });
            lines.push({ swatch: `c-${e.id}`, label: "all workers together", value: mib(at.reduce((a, b) => a + b, 0)) });
          }
        }
        return { x: xsPx[i], dots: [{ y: ys(main[i][col]), cls: `c-${e.id}` }], lines };
      });
      note.textContent = `From memray's temporal report of a small profiling run: ${e.corpus}, vocab ${FMT.int(e.vocab)}, ` +
        `${e.workers.length ? `${e.workers.length} workers` : "one process"}. ` +
        (e.corpus.startsWith("OWT") ? "The other implementations were profiled on TinyStories-valid, so compare minbpe's numbers with care. " : "") +
        "Resident memory is what the operating system has given the process; the Python heap is what Python has allocated. " +
        (e.workers.length
          ? "Each worker counts its own chunk of the file and sends back only the counts, so the main process stays small until the workers finish. It grows once it starts merging, by an amount that depends on what the merge loop keeps."
          : "One process reads and pretokenises the whole file itself, then runs the merges.");
    });
  };

  // =============================================================================
  // 5X workers: the rounds-of-chunks model, with the measured times
  // =============================================================================
  EX.workers = (root, data) => {
    const chunks = +(root.dataset.chunks || 36), cores = +(root.dataset.cores || 18), maxW = +(root.dataset.max || 36);
    const rows = data.slice().sort((a, b) => a.w - b.w);
    const t1 = rows.find((r) => r.w === 1).pretok;
    const c = t1 / chunks; // the model: every chunk takes the same time
    const st = { w: +(root.dataset.w || 16) };
    const sid = root.dataset.series || "old", heap = root.dataset.heap || "old heap";
    const { ctl, legend, plot, note } = shell(root);
    const tiles = H("div", { class: "tiles" });
    const lanes = H("div", { class: "plot lanes" });
    plot.before(tiles, lanes);
    const id = `bx-r${++uid}`;
    const out = H("output", { for: id, class: "big-out" });
    const range = H("input", { type: "range", id, min: 1, max: maxW, step: 1, value: st.w, "aria-label": "workers" });
    range.addEventListener("input", () => { st.w = +range.value; redraw(); redrawLanes(); });
    ctl.append(H("span", { class: "grp" }, H("label", { class: "lab", for: id, text: "Workers" }), range, out));
    legend.append(legendItem(`c-${sid}`, `measured (${heap} runs)`, "dot"), legendItem("c-muted", "model: rounds of chunks", "line"), legendItem("c-muted", "ideal: n workers, n times faster", "dash"));
    const rounds = (w) => Math.ceil(chunks / w);
    function tile(k, v, d) { return H("div", { class: "tile" }, H("div", { class: "k", text: k }), H("div", { class: "v", text: v }), d ? H("div", { class: "d", text: d }) : null); }

    const redrawLanes = responsive(lanes, (W) => {
      const w = st.w, R = rounds(w);
      const meas = rows.find((r) => r.w === w);
      out.textContent = `${w}`;
      tiles.replaceChildren(
        tile("rounds of chunks", `${R}`, `${chunks} chunks ÷ ${w} worker${w > 1 ? "s" : ""}, rounded up`),
        tile("model", FMT.dur(R * c), `${R} round${R > 1 ? "s" : ""} × ${FMT.dur(c)} per chunk`),
        tile("measured", meas ? FMT.dur(meas.pretok) : "not run", meas ? `${((100 * (meas.pretok - R * c)) / (R * c)).toFixed(0)}% above the model` : "measured: 1, 2, 4, 8, 16, 18, 32"),
      );
      const laneH = clamp(Math.floor(210 / w), 4, 16), gap = laneH >= 8 ? 2 : 1;
      const Hh = 22 + w * laneH + 30;
      const fr = { x0: 64, x1: W - 12, y0: 18, y1: 18 + w * laneH };
      const svg = newSvg(lanes, W, Hh, `${w} workers over ${R} rounds`);
      T(svg, 0, 12, `${w} worker${w > 1 ? "s" : ""}, ${R} round${R > 1 ? "s" : ""}: busy ${((100 * chunks) / (R * w)).toFixed(0)}% of the time`, "pn");
      const xs = lin(0, R, fr.x0, fr.x1);
      for (let r = 0; r < R; r++) {
        for (let l = 0; l < w; l++) {
          const k = r * w + l;
          const x = xs(r) + 1, y = fr.y0 + l * laneH, ww = xs(r + 1) - xs(r) - 2, hh = laneH - gap;
          if (k < chunks) S("rect", { x: rd(x), y: rd(y), width: rd(ww), height: hh, rx: laneH >= 8 ? 2 : 0, class: `c-${sid}`, fill: "currentColor", "data-tip": `chunk ${k + 1} of ${chunks}|worker ${l + 1}, round ${r + 1}|${FMT.dur(c)} in the model` }, svg);
          else S("rect", { x: rd(x + 0.5), y: rd(y + 0.5), width: rd(ww - 1), height: Math.max(1, hh - 1), rx: laneH >= 8 ? 2 : 0, class: "idle", "data-tip": `worker ${l + 1}, round ${r + 1}|idle: no chunks left` }, svg);
        }
      }
      T(svg, fr.x0 - 8, fr.y0 + laneH * 0.8, "worker 1", "nm", "end");
      if (w > 1) T(svg, fr.x0 - 8, fr.y1 - laneH * 0.2, `worker ${w}`, "nm", "end");
      // a few rounds: label every round boundary, which shows the chunk time; many rounds: plain time ticks
      const tx = lin(0, R * c, fr.x0, fr.x1);
      const ticks = R <= 6 ? Array.from({ length: R + 1 }, (_, r) => [r * c, r === 0 ? "0" : FMT.dur(r * c).replace(/\.0(?= )/, "")]) : durLin(R * c).filter(([v]) => v <= R * c);
      ticks.forEach(([v, l], i) => T(svg, tx(v), fr.y1 + 14, l, "tk", i === 0 ? "start" : tx(v) > fr.x1 - 24 ? "end" : "middle"));
      T(svg, (fr.x0 + fr.x1) / 2, fr.y1 + 28, "time in the model (each block is one chunk)", "ax", "middle");
      tips(svg);
    });

    const redraw = responsive(plot, (W) => {
      const Hh = clamp(Math.round(W * 0.5), 240, 340);
      const fr = { x0: 52, x1: W - 16, y0: 30, y1: Hh - 42 };
      const svg = newSvg(plot, W, Hh, "Speed-up against workers");
      T(svg, 0, 12, "Pretokenisation speed-up over one worker", "pn");
      const xs = lin(0, maxW + 1, fr.x0, fr.x1), ys = lin(0, maxW + 1, fr.y1, fr.y0);
      const g = S("g", null, svg);
      yAxis(g, fr, ys, linTicks(0, maxW, 4).map((v) => [v, `${v}×`]));
      xAxis(g, fr, xs, [1, 4, 8, 12, 16, 18, 24, 32, 36].filter((v) => v <= maxW).map((v) => [v, String(v)]), "workers");
      S("line", { class: "ref", x1: rd(xs(0)), y1: rd(ys(0)), x2: rd(xs(maxW)), y2: rd(ys(maxW)) }, g);
      S("line", { class: "ref", x1: rd(xs(cores)), x2: rd(xs(cores)), y1: fr.y0, y2: fr.y1 }, g);
      T(g, xs(cores) + 5, fr.y0 + 10, `${cores} physical cores`, "nm halo");
      // model staircase
      let d = "";
      for (let w = 1; w <= maxW; w++) { const y = ys(chunks / rounds(w)); d += `${w === 1 ? "M" : "L"}${rd(xs(w - 0.5))},${rd(y)}L${rd(xs(w + 0.5))},${rd(y)}`; }
      S("path", { d, class: "c-muted", fill: "none", stroke: "currentColor", "stroke-width": 1.5 }, svg);
      const sg = S("g", { class: `c-${sid}` }, svg);
      S("path", { d: `M${rows.map((r) => `${rd(xs(r.w))},${rd(ys(t1 / r.pretok))}`).join("L")}`, fill: "none", stroke: "currentColor", "stroke-width": 2 }, sg);
      for (const r of rows) S("circle", { cx: rd(xs(r.w)), cy: rd(ys(t1 / r.pretok)), r: 4.5, fill: "currentColor", stroke: "var(--surface)", "stroke-width": 2, "data-tip": `${r.w} worker${r.w > 1 ? "s" : ""}|pretokenise ${FMT.dur(r.pretok)}|${(t1 / r.pretok).toFixed(1)}× faster · model ${(chunks / rounds(r.w)).toFixed(1)}×` }, sg);
      S("line", { class: "xh-line", x1: rd(xs(st.w)), x2: rd(xs(st.w)), y1: fr.y0, y2: fr.y1 }, svg);
      S("circle", { cx: rd(xs(st.w)), cy: rd(ys(chunks / rounds(st.w))), r: 4, class: "c-muted hollow", stroke: "currentColor", "stroke-width": 2 }, svg);
      tips(svg);
      const gap = (r) => `${((100 * (r.pretok - rounds(r.w) * c)) / (rounds(r.w) * c)).toFixed(0)}% at ${r.w}`;
      const many = rows.filter((r) => r.w > 1);
      note.textContent = `A model, not a measurement: every chunk is assumed to take the same time, ${FMT.dur(c)} (the 1-worker time ÷ ${chunks}), and the phase ends when the last round does. ` +
        `The measured runs are slower than the model, and the gap grows with the number of workers: ${many.slice(0, -1).map(gap).join(", ")} and ${gap(many.at(-1))} workers. ` +
        (st.w > cores ? `Past ${cores} workers two workers share a physical core, which the model does not know about.` : "Drag the slider to see the idle workers in the last round.");
    });
  };

  // =============================================================================
  // 7X vocab: time to reach a vocab size, with the speed-up
  // =============================================================================
  EX.vocab = (root, index) => {
    const base = (root.dataset.src || "").replace(/[^/]*$/, "");
    const allow = (root.dataset.datasets || "owt-train-v32000,ts-train-v10000").split(",");
    const sets = allow.map((id) => index.find((d) => d.id === id)).filter(Boolean);
    // opens at the largest vocab, where the headline number is; data-s (0..1) picks another start
    const st = { ds: sets[0].id, s: root.dataset.s != null ? +root.dataset.s : 1, ylog: true };
    const SHORT = { old: "old heap", fixed: "fixed heap", firstfix: "first fix" };
    const { ctl, legend, plot, note } = shell(root);
    const tiles = H("div", { class: "tiles" });
    plot.before(tiles);
    const id = `bx-v${++uid}`;
    const range = H("input", { type: "range", id, min: 0, max: 1000, step: 1, value: Math.round(st.s * 1000), "aria-label": "vocab size" });
    const out = H("output", { for: id, class: "big-out" });
    let cur = null, meta = null;
    range.addEventListener("input", () => { st.s = +range.value / 1000; redraw(); });
    ctl.append(
      seg("Corpus", sets.map((d) => [d.id, d.title.split(" · ")[0]]), st.ds, (v) => { st.ds = v; load(); }),
      H("span", { class: "grp" }, H("label", { class: "lab", for: id, text: "Vocab" }), range, out),
      seg("y", [[true, "Log"], [false, "Linear"]], st.ylog, (v) => { st.ylog = v; redraw(); }),
    );
    function tile(k, v, d, cls) { return H("div", { class: "tile" }, H("div", { class: "k" }, cls ? H("i", { class: `swatch ${cls}` }) : null, k), H("div", { class: "v", text: v }), d ? H("div", { class: "d", text: d }) : null); }
    function load() {
      const ds = st.ds;
      loadCurve(base, ds).then((c) => { if (st.ds !== ds) return; meta = sets.find((d) => d.id === ds); cur = c; legend.replaceChildren(...meta.series.map((s) => legendItem(`c-${s.id}`, s.label, "line"))); redraw(); })
        .catch((e) => { note.textContent = `Could not load the data (${e.message}).`; });
    }
    // slider position (0..1) -> index of a sampled merge, evenly in log(merge)
    function pick() {
      const k = cur.k, kmax = k.at(-1);
      const target = Math.exp(Math.log(2) + st.s * (Math.log(kmax) - Math.log(2)));
      let lo = 0, hi = k.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (k[m] < target) lo = m; else hi = m; }
      return Math.abs(k[lo] - target) <= Math.abs(k[hi] - target) ? lo : hi;
    }
    const redraw = responsive(plot, (W) => {
      if (!cur) return;
      const i = pick(), kk = cur.k[i], V = kk + 257;
      out.textContent = FMT.int(V);
      const vals = meta.series.map((s) => ({ s, c: cur.col(s.id) }));
      const at = vals.map((x) => ({ s: x.s, v: x.c[i] }));
      const inc = at.find((a) => a.s.id === "incr"), fix = at.find((a) => a.s.id === "fixed");
      const ratio = inc && fix && fix.v > 0 ? inc.v / fix.v : null;
      tiles.replaceChildren(
        ...at.map((a) => tile(SHORT[a.s.id] || a.s.label, FMT.dur(a.v), "merge time to here", `c-${a.s.id}`)),
        tile("speed-up", ratio ? FMT.x(ratio) : "–", ratio && ratio < 1 ? "the fixed heap is slower here" : "incrementalbpe ÷ fixed heap"),
      );
      const Hh = clamp(Math.round(W * 0.5), 250, 360);
      const fr = { x0: W < 480 ? 58 : 66, x1: W - 16, y0: 12, y1: Hh - 42 };
      const svg = newSvg(plot, W, Hh, `${meta.title}: time to reach each vocab size`);
      const k = cur.k, kmax = k.at(-1);
      const xs = logS(2 + 257, kmax + 257, fr.x0, fr.x1);
      let hi = 0, lo = 1e9;
      for (const x of vals) for (let q = 1; q < k.length; q++) if (x.c[q] != null) { hi = Math.max(hi, x.c[q]); if (x.c[q] > 0) lo = Math.min(lo, x.c[q]); }
      const ys = st.ylog ? logS(Math.max(0.001, lo / 1.5), hi * 1.5, fr.y1, fr.y0) : lin(0, hi * 1.06, fr.y1, fr.y0);
      const g = S("g", null, svg);
      yAxis(g, fr, ys, st.ylog ? durLog(Math.max(0.001, lo / 1.5), hi * 1.5) : durLin(hi * 1.06));
      const vt = [300, 500, 1000, 2000, 5000, 10000, 20000, 32000].filter((v) => v >= 259 && v <= kmax + 257).map((v) => [v, v >= 1000 ? `${v / 1000}k` : String(v)]);
      xAxis(g, fr, xs, vt, "vocab size (log scale)");
      for (const x of vals) {
        const pts = [];
        for (let q = 1; q < k.length; q++) if (x.c[q] != null && (!st.ylog || x.c[q] > 0)) pts.push(`${rd(xs(k[q] + 257))},${rd(ys(x.c[q]))}`);
        S("path", { d: `M${pts.join("L")}`, class: `c-${x.s.id}`, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linejoin": "round" }, svg);
      }
      S("line", { class: "xh-line", x1: rd(xs(V)), x2: rd(xs(V)), y1: fr.y0, y2: fr.y1 }, svg);
      for (const a of at) if (a.v != null && (!st.ylog || a.v > 0)) S("circle", { cx: rd(xs(V)), cy: rd(ys(a.v)), r: 4.5, class: `c-${a.s.id}`, fill: "currentColor", stroke: "var(--surface)", "stroke-width": 2 }, svg);
      // hover reads every line at one vocab size; a click moves the slider there
      const idx = [];
      for (let q = 1; q < k.length; q++) idx.push(q);
      const xsPx = idx.map((q) => xs(k[q] + 257));
      const ch = crosshair(svg, fr, xsPx, (j) => {
        const q = idx[j];
        return { x: xs(k[q] + 257), dots: vals.map((x) => ({ y: x.c[q] != null && (!st.ylog || x.c[q] > 0) ? ys(x.c[q]) : null, cls: `c-${x.s.id}` })),
          lines: [{ text: `vocab ${FMT.int(k[q] + 257)} (merge ${FMT.int(k[q])})`, cls: "h" }, { text: mergeNote(cur, q), cls: "s" },
            ...vals.filter((x) => x.c[q] != null).sort((a, b) => b.c[q] - a.c[q]).map((x) => ({ swatch: `c-${x.s.id}`, label: x.s.label, value: FMT.dur(x.c[q]) }))] };
      });
      ch.zone.addEventListener("click", (e) => {
        const b = svg.getBoundingClientRect();
        const q = idx[ch.nearest(e.clientX - b.left)];
        st.s = clamp((Math.log(k[q]) - Math.log(2)) / (Math.log(kmax) - Math.log(2)), 0, 1);
        range.value = Math.round(st.s * 1000);
        redraw();
      });
      note.textContent = `Merge ${FMT.int(kk)}: ${mergeNote(cur, i)}. BPE is greedy, so the first merges of a big run are the merges of a smaller one: ` +
        `one run gives the time to every vocab size. ${meta.note || ""}`;
    });
    load();
  };

  // =============================================================================
  // 8X icicle: the py-spy call tree, click to zoom
  // =============================================================================
  EX.icicle = (root, data) => {
    const by = Object.fromEntries(data.map((r) => [r.series, r]));
    const st = { id: by[root.dataset.series] ? root.dataset.series : data[0].series, path: [] };
    const { ctl, legend, plot, note } = shell(root);
    const crumbs = H("div", { class: "crumbs" });
    plot.before(crumbs);
    ctl.append(seg("Implementation", data.map((r) => [r.series, shortName(r.label)]), st.id, (v) => { st.id = v; st.path = []; redraw(); }));
    const own = (n) => /\((cs336_basics|scripts)\//.test(n);
    const fname = (n) => n.replace(/ \(.*\)$/, "");
    const fsrc = (n) => { const m = n.match(/\((.*)\)$/); return m ? m[1] : ""; };
    // A run of library calls that each make exactly one call (multiprocessing's start-up plumbing is 14 deep)
    // becomes one bar, so the tokeniser code below it fits on screen. Nothing is dropped: the bar keeps the
    // names in n[3] and the children of the last call in the run.
    function collapse(n) {
      const chain = [n];
      let cur = n;
      if (!own(n[0])) while (cur[2].length === 1 && !own(cur[2][0][0])) { cur = cur[2][0]; chain.push(cur); }
      const kids = cur[2].map(collapse);
      return chain.length > 1 ? [n[0], n[1], kids, chain.map((c) => fname(c[0]))] : [n[0], n[1], kids];
    }
    for (const r of data) r.view = [r.tree[0], r.tree[1], r.tree[2].map(collapse)];
    const runLabel = (names) => `${names[0]} … ${names.at(-1)} (${names.length} nested calls)`;
    const redraw = responsive(plot, (W) => {
      const rec = by[st.id];
      legend.replaceChildren(legendItem(`c-${st.id} tint`, "tokeniser code"), legendItem("lib tint", "Python and libraries"));
      let node = rec.view;
      for (const i of st.path) node = node[2][i];
      // breadcrumbs back up the zoom path
      crumbs.replaceChildren();
      let walk = rec.view;
      const trail = [["all samples", []]];
      st.path.forEach((i, d) => { walk = walk[2][i]; trail.push([walk[3] ? `… ${walk[3].at(-1)}` : fname(walk[0]), st.path.slice(0, d + 1)]); });
      trail.forEach(([lab, p], j) => {
        if (j) crumbs.append(H("span", { class: "sep", text: "›" }));
        crumbs.append(j === trail.length - 1 ? H("span", { class: "here", text: lab }) : H("button", { type: "button", class: "plain", text: lab, onclick: () => { st.path = p; redraw(); } }));
      });
      const rowH = 20, maxDepth = 18;
      let depth = 0;
      (function dep(n, d) { depth = Math.max(depth, d); if (d < maxDepth) n[2].forEach((c) => dep(c, d + 1)); })(node, 0);
      const Hh = (depth + 1) * rowH + 8;
      const svg = newSvg(plot, W, Hh, `${rec.label}: call tree`);
      const total = rec.tree[1];
      const xs = lin(0, node[1], 0, W);
      function draw(n, x0, d, path) {
        const w = xs(n[1]) - xs(0);
        if (w < 1) return;
        const y = d * rowH;
        const isRoot = d === 0;
        const top = isRoot && !st.path.length;
        const label = top ? "all samples" : n[3] ? runLabel(n[3]) : fname(n[0]);
        const head = top ? "all samples" : n[3] ? `${n[3].length} nested library calls` : fname(n[0]);
        const sub = top ? `${rec.processes} process${rec.processes > 1 ? "es" : ""}` : n[3] ? n[3].join(" › ") : fsrc(n[0]);
        const g = S("g", { class: `node ${top ? "lib" : own(n[0]) ? `c-${st.id}` : "lib"}`, "data-tip": `${head}|${sub}|${n[1].toFixed(2)} s · ${((100 * n[1]) / total).toFixed(1)}% of all samples` }, svg);
        S("rect", { x: rd(x0 + 0.5), y: y + 0.5, width: rd(Math.max(0.5, w - 1)), height: rowH - 1, rx: 2, fill: "currentColor", class: "tint" }, g);
        if (w > 34) {
          const max = Math.floor((w - 8) / 6.6);
          T(g, x0 + 4, y + 14, label.length > max ? `${label.slice(0, Math.max(1, max - 1))}…` : label, "tok");
        }
        if (!isRoot) g.addEventListener("click", () => { st.path = path; redraw(); });
        if (d >= maxDepth) return;
        let x = x0;
        n[2].forEach((c, i) => { draw(c, x, d + 1, [...path, i]); x += xs(c[1]) - xs(0); });
      }
      draw(node, 0, 0, st.path.slice());
      tips(svg);
      note.textContent = `${rec.label}: ${rec.corpus}, vocab ${FMT.int(rec.vocab)}, ${rec.workers > 1 ? `${rec.workers} workers` : "one process"}, ${rec.total_s.toFixed(1)} s of samples. ` +
        "Each bar is a function; the bars under it are the functions it called, as wide as their share of the samples. Click a bar to zoom in; the trail above zooms out. " +
        "A run of library calls that each make a single call is drawn as one bar; hover it for the names. Branches under 0.2% are left out.";
    });
  };

  // =============================================================================
  // RX runs: every run, sortable and filterable
  // =============================================================================
  EX.runs = (root, data) => {
    for (const r of data) r.input = r.size ? `${r.corpus} ${r.size}` : r.corpus;  // "OpenWebText 2G"
    const COLS = [
      ["implementation", "implementation"], ["input", "input"], ["vocab", "vocab", "int"], ["workers", "workers", "int"],
      ["status", "status"], ["wall_s", "wall", "clock"], ["merge_s", "merge phase", "dur"], ["pretok_s", "pretokenise", "dur"],
      ["peak_gib", "peak memory", "gib"], ["merges_done", "merges", "merges"], ["rep", "rep", "int"], ["stage", "stage"],
    ];
    const st = { stage: "all", impl: "all", key: null, dir: 1 };
    const { ctl, plot, note } = shell(root);
    const stages = [...new Set(data.map((r) => r.stage))];
    const impls = [...new Set(data.map((r) => r.implementation))];
    ctl.append(
      selectBox("Stage", [["all", "all stages"], ...stages.map((s) => [s, s])], st.stage, (v) => { st.stage = v; draw(); }),
      selectBox("Implementation", [["all", "all"], ...impls.map((s) => [s, s])], st.impl, (v) => { st.impl = v; draw(); }),
    );
    const fmt = (r, [key, , kind]) => {
      const v = r[key];
      if (kind === "merges") return `${FMT.int(r.merges_done)} / ${FMT.int(r.merges_target)}`;
      if (v == null || v === "") return "–";
      if (kind === "int") return FMT.int(v);
      if (kind === "clock") return FMT.clock(v);
      if (kind === "dur") return FMT.dur(v);
      if (kind === "gib") return FMT.gib(v);
      return String(v);
    };
    const wrap = H("div", { class: "scroll" });
    plot.replaceWith(wrap);
    function draw() {
      let rows = data.filter((r) => (st.stage === "all" || r.stage === st.stage) && (st.impl === "all" || r.implementation === st.impl));
      if (st.key) {
        const k = st.key;
        rows = rows.slice().sort((a, b) => {
          if (k === "input") return (a.corpus.localeCompare(b.corpus) || a.bytes - b.bytes) * st.dir;  // 2G after 128M
          const x = a[k], y = b[k];
          if (x == null) return 1;
          if (y == null) return -1;
          return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * st.dir;
        });
      }
      const table = H("table");
      const tr = H("tr");
      for (const col of COLS) {
        const [key, lab, kind] = col;
        const sorted = st.key === key;
        const th = H("th", { class: kind ? "num" : null, scope: "col", "aria-sort": sorted ? (st.dir > 0 ? "ascending" : "descending") : null },
          H("button", { type: "button", class: "plain", text: lab + (sorted ? (st.dir > 0 ? " ↑" : " ↓") : "") }));
        th.firstChild.addEventListener("click", () => { if (st.key === key) st.dir = -st.dir; else { st.key = key; st.dir = 1; } draw(); });
        tr.append(th);
      }
      table.append(H("thead", null, tr));
      const tb = H("tbody");
      for (const r of rows) tb.append(H("tr", null, ...COLS.map((col) => H("td", { class: col[2] ? "num" : null, text: fmt(r, col) }))));
      table.append(tb);
      wrap.replaceChildren(table);
      const wide = wrap.scrollWidth > wrap.clientWidth + 1;
      note.textContent = `${rows.length} of ${data.length} runs. Click a column heading to sort${wide ? "; scroll sideways for the rest of the columns" : ""}. ` +
        `"run failed" runs keep whatever they logged before they stopped. The input column gives the OpenWebText prefix size.`;
    }
    draw();
  };

  // "optimalbpe (old heap)" -> "old heap", "optimalbpe (fixed)" -> "fixed heap", where space is short
  function shortName(n) { return n.replace("optimalbpe (old heap)", "old heap").replace("optimalbpe (fixed)", "fixed heap"); }

  // ---- mounting --------------------------------------------------------------------
  const cache = {};
  function getJSON(url) {
    if (!cache[url]) cache[url] = fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); });
    return cache[url];
  }
  function mount(scope = document) {
    for (const el of scope.querySelectorAll(".bpe-x[data-explorer]:not([data-mounted])")) {
      el.dataset.mounted = "1";
      const fn = EX[el.dataset.explorer];
      if (!fn) continue;
      getJSON(el.dataset.src).then((data) => fn(el, data)).catch((e) => {
        el.append(H("p", { class: "note", text: `Could not load this explorer's data (${e.message}).` }));
        console.error(e);
      });
    }
  }
  window.bpeExplore = { mount, EX };
  if (!document.documentElement.dataset.bpeManual) mount();
}
