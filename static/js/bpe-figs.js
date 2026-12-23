/* bpe-figs.js: the hover layer for the static BPE figures (tier 1).

   Every figure works without this file: the SVG is complete and each
   mark carries a <title> that the browser shows on hover. This script
   only adds a nicer layer on top:

   - a tooltip that follows the pointer (built from data-tip="a|b|c"),
   - legend entries that hide/show a series on click and highlight it
     on hover,
   - a crosshair on line charts that reads every series at the nearest
     x (spec in <script type="application/json" class="bpe-xh">),
   - arrow keys move the crosshair when a chart has focus.

   No library. Call window.bpeFigs.enhance(element) after inserting
   figures into the page; on load it enhances the whole document. */
{
  const NS = "http://www.w3.org/2000/svg";

  // ---- formatting: mirrors scripts/bpe_plots/svg.py ---------------
  const FMT = {
    dur(s) {
      if (s == null) return "–";
      if (s < 1) return `${(s * 1000).toFixed(0)} ms`;
      if (s < 10) return `${s.toFixed(2)} s`;
      if (s < 100) return `${s.toFixed(1)} s`;
      if (s < 3600) { const m = s / 60; return m < 10 ? `${m.toFixed(1)} min` : `${m.toFixed(0)} min`; }
      const h = s / 3600;
      return h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} days`;
    },
    clock(s) {
      if (s == null) return "–";
      if (s >= 3600) {
        const t = Math.round(s), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60;
        return `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
      }
      const m = Math.floor(s / 60), x = s - m * 60;
      return `${m}:${x.toFixed(2).padStart(5, "0")}`;
    },
    gib: (g) => (g == null ? "–" : g < 1 ? `${(g * 1024).toFixed(0)} MiB` : g < 100 ? `${g.toFixed(1)} GiB` : `${g.toFixed(0)} GiB`),
    x: (r) => (r >= 100 ? `${Math.round(r).toLocaleString("en")}×` : r >= 10 ? `${r.toFixed(0)}×` : `${r.toFixed(1)}×`),
    int: (v) => Math.round(v).toLocaleString("en"),
    pct: (v) => `${(v * 100).toFixed(0)}%`,
    num: (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toPrecision(3)),
  };

  // ---- one tooltip for the whole page ------------------------------
  const tip = document.createElement("div");
  tip.className = "bpe-tip";
  tip.hidden = true;
  tip.setAttribute("role", "status");
  document.body.append(tip);

  function place(cx, cy) {
    const r = tip.getBoundingClientRect();
    let x = cx + 14, y = cy + 16;
    if (x + r.width > innerWidth - 8) x = cx - r.width - 14;
    if (y + r.height > innerHeight - 8) y = cy - r.height - 12;
    tip.style.left = `${Math.max(8, x)}px`;
    tip.style.top = `${Math.max(8, y)}px`;
  }

  // lines: [{text, cls}] or [{swatch: "c-incr", label, value}]
  function show(lines, cx, cy) {
    tip.replaceChildren();
    for (const ln of lines) {
      const d = document.createElement("div");
      if (ln.label != null) {
        d.className = "r";
        const a = document.createElement("span");
        if (ln.swatch) {
          const sw = document.createElement("i");
          sw.className = `sw ${ln.swatch}`;
          a.append(sw);
        }
        const lab = document.createElement("span");
        lab.className = "lab";
        lab.textContent = ln.label;
        a.append(lab);
        const v = document.createElement("span");
        v.className = "v";
        v.textContent = ln.value;
        d.append(a, v);
      } else {
        d.className = ln.cls || "";
        d.textContent = ln.text;
      }
      tip.append(d);
    }
    tip.hidden = false;
    place(cx, cy);
  }
  const hide = () => { tip.hidden = true; };

  function linesFromAttr(s) {
    return s.split("|").map((t, i) => ({ text: t, cls: i === 0 ? "h" : i === 1 ? "s" : "" }));
  }

  function scale(spec) {
    const [d0, d1] = spec.d, [r0, r1] = spec.r;
    if (spec.t === "log") {
      const l0 = Math.log10(d0), l1 = Math.log10(d1);
      const f = (v) => r0 + ((Math.log10(Math.max(v, 1e-12)) - l0) / (l1 - l0)) * (r1 - r0);
      f.inv = (p) => 10 ** (l0 + ((p - r0) / (r1 - r0)) * (l1 - l0));
      return f;
    }
    const f = (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
    f.inv = (p) => d0 + ((p - r0) / (r1 - r0)) * (d1 - d0);
    return f;
  }

  function svgPoint(svg, e) {
    const m = svg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  }

  function mk(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.append(el);
    return el;
  }

  // ---- legend: click to hide/show, hover to highlight ---------------
  function legend(svg, state) {
    for (const li of svg.querySelectorAll(".lgi[data-series]")) {
      const sid = li.dataset.series;
      if (sid.startsWith("_")) continue;
      const targets = () => svg.querySelectorAll(`[data-series="${CSS.escape(sid)}"]:not(.lgi)`);
      const toggle = () => {
        const off = !li.classList.contains("off");
        li.classList.toggle("off", off);
        li.setAttribute("aria-pressed", String(!off));
        targets().forEach((t) => t.classList.toggle("off", off));
        if (off) state.hidden.add(sid); else state.hidden.delete(sid);
        state.redraw?.();
      };
      li.addEventListener("click", toggle);
      li.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      });
      li.addEventListener("pointerenter", () => {
        svg.classList.add("hl");
        targets().forEach((t) => t.classList.add("hl-on"));
      });
      li.addEventListener("pointerleave", () => {
        svg.classList.remove("hl");
        svg.querySelectorAll(".hl-on").forEach((t) => t.classList.remove("hl-on"));
      });
    }
  }

  // ---- per-mark tooltips --------------------------------------------
  function marks(svg) {
    let cur = null;
    svg.addEventListener("pointermove", (e) => {
      if (svg.dataset.xhActive === "1") return;
      const g = e.target.closest?.("[data-tip]");
      if (!g || !svg.contains(g)) {
        if (cur) { cur.classList.remove("on"); cur = null; hide(); }
        return;
      }
      if (g !== cur) {
        cur?.classList.remove("on");
        cur = g;
        g.classList.add("on");
        show(linesFromAttr(g.dataset.tip), e.clientX, e.clientY);
      } else place(e.clientX, e.clientY);
    });
    svg.addEventListener("pointerleave", () => { cur?.classList.remove("on"); cur = null; hide(); });
  }

  // ---- crosshair for line charts ------------------------------------
  function crosshair(svg, spec, state) {
    const X = scale(spec.x), Y = scale(spec.y);
    const [bx0, by0, bx1, by1] = spec.box;
    const g = mk("g", { class: "xh", "pointer-events": "none", visibility: "hidden" }, svg);
    const line = mk("line", { class: "xh-line", y1: by0, y2: by1 }, g);
    const dots = spec.rows.map((r) => mk("circle", { r: 4.5, class: `xh-dot c-${r.id}`, fill: "currentColor" }, g));
    const fmt = FMT[spec.fmt] || FMT.num;
    const xsPx = spec.xs.map((v) => X(v));
    let idx = -1;

    function nearest(px) {
      let lo = 0, hi = xsPx.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if ((xsPx[mid] - px) * (xsPx[hi] - xsPx[lo]) < 0) lo = mid; else hi = mid;
      }
      return Math.abs(xsPx[lo] - px) <= Math.abs(xsPx[hi] - px) ? lo : hi;
    }

    function draw(i, cx, cy) {
      idx = i;
      const x = xsPx[i];
      line.setAttribute("x1", x);
      line.setAttribute("x2", x);
      const rows = [];
      spec.rows.forEach((r, k) => {
        const v = r.v[i];
        const hidden = state.hidden.has(r.id);
        if (v == null || hidden) dots[k].setAttribute("visibility", "hidden");
        else {
          dots[k].setAttribute("visibility", "visible");
          dots[k].setAttribute("cx", x);
          dots[k].setAttribute("cy", Y(v));
        }
        if (!hidden && (v != null || r.t?.[i])) rows.push({ r, v });
      });
      rows.sort((a, b) => (b.v ?? -Infinity) - (a.v ?? -Infinity));
      const lines = [{ text: spec.xl[i], cls: "h" }];
      if (spec.xn?.[i]) lines.push({ text: spec.xn[i], cls: "s" });
      for (const { r, v } of rows) lines.push({ swatch: `c-${r.id}`, label: r.label, value: r.t?.[i] ?? fmt(v) });
      g.setAttribute("visibility", "visible");
      svg.dataset.xhActive = "1";
      if (cx != null) show(lines, cx, cy);
      else {
        const b = svg.getBoundingClientRect(), m = svg.getScreenCTM();
        show(lines, b.left + x * m.a, b.top + by0 * m.d);
      }
    }
    function off() {
      g.setAttribute("visibility", "hidden");
      svg.dataset.xhActive = "0";
      hide();
    }
    svg.addEventListener("pointermove", (e) => {
      const p = svgPoint(svg, e);
      if (p.x < bx0 - 6 || p.x > bx1 + 6 || p.y < by0 - 6 || p.y > by1 + 6) {
        if (svg.dataset.xhActive === "1") off();
        return;
      }
      draw(nearest(p.x), e.clientX, e.clientY);
    });
    svg.addEventListener("pointerleave", off);
    svg.setAttribute("tabindex", "0");
    svg.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const step = e.shiftKey ? Math.max(1, Math.round(xsPx.length / 20)) : 1;
      const i = idx < 0 ? 0 : Math.min(xsPx.length - 1, Math.max(0, idx + (e.key === "ArrowRight" ? step : -step)));
      draw(i);
    });
    svg.addEventListener("blur", off);
    state.redraw = () => { if (idx >= 0 && svg.dataset.xhActive === "1") draw(idx); };
  }

  function enhance(root = document) {
    document.documentElement.classList.add("t1");
    for (const fig of root.querySelectorAll(".bpe-fig")) {
      const svg = fig.querySelector("svg.bpe");
      if (!svg || svg.dataset.enhanced) continue;
      svg.dataset.enhanced = "1";
      // the custom tooltip replaces the browser's; keep the text for screen readers in data-tip
      svg.querySelectorAll("title").forEach((t) => t.remove());
      const state = { hidden: new Set() };
      legend(svg, state);
      marks(svg);
      const spec = fig.querySelector("script.bpe-xh");
      if (spec) crosshair(svg, JSON.parse(spec.textContent), state);
    }
  }

  window.bpeFigs = { enhance, FMT, show, hide, place, scale };
  if (!document.documentElement.dataset.bpeManual) enhance();
}
