(() => {
  "use strict";

  const DATA = window.MANYBENCH_DATA;
  if (!DATA) return;

  const RUNS = DATA.runs;
  const SCENARIOS = DATA.scenarios;
  const DBS = DATA.databases;
  const STACKS = DATA.stacks;
  const NETWORKS = DATA.networks;

  const SCENARIO_MAP = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));
  const DB_MAP = Object.fromEntries(DBS.map((d) => [d.id, d]));
  const STACK_MAP = Object.fromEntries(STACKS.map((s) => [s.id, s]));

  const METRIC_META = {
    rps: { label: "RPS", fmt: (v) => fmtNum(v, v >= 100 ? 0 : v >= 10 ? 1 : 2) },
    p50_ms: { label: "p50 (ms)", fmt: (v) => fmtNum(v, v >= 100 ? 0 : 1) + " ms" },
    p95_ms: { label: "p95 (ms)", fmt: (v) => fmtNum(v, v >= 100 ? 0 : 1) + " ms" },
    p99_ms: { label: "p99 (ms)", fmt: (v) => fmtNum(v, v >= 100 ? 0 : 1) + " ms" },
    total_cpu_us_per_req: { label: "CPU (µs/req)", fmt: (v) => fmtCpuUs(v) },
    api_cores: { label: "API cores", fmt: (v) => fmtNum(v, 3) },
    db_cores: { label: "DB cores", fmt: (v) => fmtNum(v, 3) },
    api_mem_cur_mb: { label: "RAM API (MB)", fmt: (v) => fmtNum(v, 1) + " MB" },
    api_mem_peak_mb: { label: "RAM API pico", fmt: (v) => fmtNum(v, 1) + " MB" },
    db_mem_cur_mb: { label: "RAM DB (MB)", fmt: (v) => fmtNum(v, 0) + " MB" },
    mb_per_sec: { label: "MB/s", fmt: (v) => fmtNum(v, 2) + " MB/s" },
    api_throttled_pct: { label: "Throttling (%)", fmt: (v) => fmtNum(v, 1) + "%" },
    vm_cpu_pct: { label: "VM CPU (%)", fmt: (v) => fmtNum(v, 1) + "%" },
  };

  const FLAG_LABELS = {
    timeout_zero_reqs: { text: "timeout", danger: true, desc: "0 requisições concluídas em 20s." },
    cdn_cached: { text: "cache CDN", danger: false, desc: "Cloudflare cacheou .csv na borda." },
    jvm_cold: { text: "JVM fria", danger: false, desc: "Medido antes do C2 JIT aquecer." },
    no_acid_tx: { text: "sem ACID", danger: true, desc: "Mongo standalone sem Replica Set." },
    window_diluted: { text: "janela +25%", danger: false, desc: "window_sec inflado por SSH." },
    page_cache_mem_peak: { text: "peak=cache", danger: false, desc: "memory.peak retém page cache de upload." },
    fts_state_drift: { text: "drift FTS", danger: false, desc: "crud_write anterior alterou a tabela products." },
    fts_anomaly: { text: "retestar FTS", danger: false, desc: "Queda de 34,7% vs go-stdlib com SQL idêntico." },
  };

  function fmtNum(v, dec = 1) {
    if (v === null || v === undefined || Number.isNaN(v)) return "N/A";
    return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function fmtInt(v) {
    if (v === null || v === undefined || Number.isNaN(v)) return "N/A";
    return Math.round(Number(v)).toLocaleString("pt-BR");
  }

  function fmtCpuUs(v) {
    if (v === null || v === undefined || Number.isNaN(v)) return "N/A";
    if (v >= 100000) return fmtNum(v / 1000, 1) + " ms";
    if (v >= 10000) return fmtNum(v / 1000, 2) + " ms";
    return fmtNum(v, v >= 100 ? 0 : 1) + " µs";
  }

  function escHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function findRun(label, scenario) {
    return RUNS.find((r) => r.label === label && r.scenario === scenario) || null;
  }

  function shortConfigName(r) {
    const st = STACK_MAP[r.stack]?.short || r.stack;
    const db = DB_MAP[r.db]?.name.replace(" (WAL)", "") || r.db;
    const tags = [];
    if (r.cpu_limit === "1000m") tags.push("1000m");
    if (r.net === "loopback-tls") tags.push("TLS");
    if (r.net === "tailscale") tags.push("Tailscale");
    if (r.net === "wan-cf") tags.push("WAN-CF");
    if (r.stack === "java-spring") tags.push(r.warm ? "warm" : "frio");
    return `${st} · ${db}${tags.length ? " (" + tags.join(", ") + ")" : ""}`;
  }

  function niceMax(val) {
    if (!val || val <= 0) return 10;
    const exp = Math.floor(Math.log10(val));
    const base = Math.pow(10, exp);
    const frac = val / base;
    let nice = 10;
    if (frac <= 1.05) nice = 1;
    else if (frac <= 1.25) nice = 1.25;
    else if (frac <= 1.5) nice = 1.5;
    else if (frac <= 2) nice = 2;
    else if (frac <= 2.5) nice = 2.5;
    else if (frac <= 3) nice = 3;
    else if (frac <= 4) nice = 4;
    else if (frac <= 5) nice = 5;
    else if (frac <= 6) nice = 6;
    else if (frac <= 8) nice = 8;
    return nice * base;
  }

  // Tooltip
  const tooltipEl = document.getElementById("chart-tooltip");
  function showTooltip(evt, html) {
    if (!tooltipEl) return;
    tooltipEl.innerHTML = html;
    tooltipEl.hidden = false;
    const pad = 14;
    const rect = tooltipEl.getBoundingClientRect();
    let x = evt.clientX + pad;
    let y = evt.clientY + pad;
    if (x + rect.width > window.innerWidth - 10) x = evt.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = evt.clientY - rect.height - pad;
    tooltipEl.style.left = Math.max(8, x) + "px";
    tooltipEl.style.top = Math.max(8, y) + "px";
  }
  function hideTooltip() {
    if (tooltipEl) tooltipEl.hidden = true;
  }
  function bindTooltips(svgEl, map) {
    if (!svgEl) return;
    svgEl.querySelectorAll("[data-tt]").forEach((el) => {
      const html = map[el.getAttribute("data-tt")];
      if (!html) return;
      el.addEventListener("mouseenter", (e) => showTooltip(e, html));
      el.addEventListener("mousemove", (e) => showTooltip(e, html));
      el.addEventListener("mouseleave", hideTooltip);
    });
  }

  function runTooltipHtml(r, extra = []) {
    const rows = [
      ["RPS", r.total_reqs === 0 ? "0 (timeout)" : fmtNum(r.rps, r.rps >= 100 ? 1 : 2)],
      ["p50 / p99", r.total_reqs === 0 ? "timeout" : `${fmtNum(r.p50_ms, 1)} / ${fmtNum(r.p99_ms, 1)} ms`],
      ["CPU/req", r.total_cpu_us_per_req == null ? "N/A" : fmtCpuUs(r.total_cpu_us_per_req)],
      ["Cores API / DB", `${fmtNum(r.api_cores, 3)} / ${fmtNum(r.db_cores, 3)}`],
      ["RAM API", `${fmtNum(r.api_mem_cur_mb, 1)} MB`],
      ...(r.db_mem_cur_mb > 0 ? [["RAM DB", `${fmtNum(r.db_mem_cur_mb, 0)} MB`]] : []),
      ...extra,
    ];
    const flagStr = r.flags.length ? `<div style="margin-top:4px;color:var(--warn);font-size:11px">${r.flags.map((f) => FLAG_LABELS[f]?.text || f).join(" · ")}</div>` : "";
    return `<div class="tt-title">${escHtml(shortConfigName(r))}</div>${rows.map(([k, v]) => `<div class="tt-row"><span>${escHtml(k)}</span><strong>${escHtml(v)}</strong></div>`).join("")}${flagStr}`;
  }

  // ---------- SVG Charts ----------
  function buildHorizontalDualAxisSVG({ items, m1Label, m1Fmt, m2Label = null, m2Fmt = null, width = 940, rowHeight = 29 }) {
    if (!items.length) return { svg: `<p class="muted">Sem dados para esse filtro.</p>`, tooltips: {} };
    const has2 = Boolean(m2Label && items.some((it) => it.v2 != null && !Number.isNaN(it.v2)));
    const padL = 220;
    const padR = 96;
    const padT = has2 ? 44 : 16;
    const padB = 30;
    const chartW = width - padL - padR;
    const chartH = items.length * rowHeight;
    const height = padT + chartH + padB;

    const max1 = niceMax(Math.max(...items.map((d) => Math.max(0, d.v1 || 0)), 0.1));
    const max2 = has2 ? niceMax(Math.max(...items.map((d) => (d.v2 != null ? Math.max(0, d.v2) : 0)), 0.1)) : 1;
    const x1 = (v) => padL + (Math.max(0, v || 0) / max1) * chartW;
    const x2 = (v) => padL + (Math.max(0, v || 0) / max2) * chartW;

    let grid = "", bottomTicks = "", topAxis = "";
    for (let i = 0; i <= 4; i++) {
      const r = i / 4;
      const gx = padL + r * chartW;
      grid += `<line class="svg-grid" x1="${gx}" y1="${padT}" x2="${gx}" y2="${padT + chartH}" />`;
      bottomTicks += `<text class="svg-tick" x="${gx}" y="${padT + chartH + 15}" text-anchor="middle">${escHtml(m1Fmt(max1 * r))}</text>`;
      if (has2) {
        topAxis += `<text class="svg-tick" x="${gx}" y="${padT - 8}" text-anchor="middle" style="fill:var(--axis2)">${escHtml(m2Fmt(max2 * r))}</text>`;
      }
    }
    if (has2) {
      topAxis = `<g class="svg-axis2-group">
        <line x1="${padL}" y1="${padT - 1}" x2="${padL + chartW}" y2="${padT - 1}" stroke="var(--axis2)" stroke-opacity="0.45" />
        <text x="${padL + chartW}" y="12" text-anchor="end" style="fill:var(--axis2);font-size:10.5px;font-weight:500">${escHtml(m2Label)}</text>
        ${topAxis}
      </g>`;
    }

    let bars = "";
    const pts = [];
    const tooltips = {};
    items.forEach((it, i) => {
      const cy = padT + i * rowHeight + rowHeight / 2;
      const bh = Math.max(13, rowHeight - 12);
      const by = cy - bh / 2;
      const bw = Math.max(it.v1 > 0 ? 2 : 0, x1(it.v1) - padL);
      const key = `h_${i}`;
      tooltips[key] = it.ttHtml;

      bars += `<g data-tt="${key}">
        <rect x="${padL}" y="${by}" width="${chartW}" height="${bh}" fill="transparent" />
        <text class="svg-label" x="${padL - 10}" y="${cy + 3.5}" text-anchor="end">${escHtml(it.label)}</text>
        <rect class="svg-bar" x="${padL}" y="${by}" width="${bw.toFixed(1)}" height="${bh}" rx="2.5" fill="${it.color}" fill-opacity="0.88" />
        <text class="svg-tick" x="${(padL + bw + 7).toFixed(1)}" y="${cy + 3.5}" style="fill:var(--text)">${escHtml(it.v1Display ?? m1Fmt(it.v1))}${it.flagText ? " " + escHtml(it.flagText) : ""}</text>
      </g>`;
      if (has2 && it.v2 != null && !Number.isNaN(it.v2)) pts.push({ x: x2(it.v2), y: cy, key });
    });

    let overlay = "";
    if (has2 && pts.length) {
      const dPath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      overlay = `<g class="svg-axis2-group">
        <path d="${dPath}" fill="none" stroke="var(--axis2)" stroke-width="1.5" stroke-opacity="0.65" />
        ${pts.map((p) => `<circle class="svg-dot" data-tt="${p.key}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="var(--axis2)" stroke="var(--surface)" stroke-width="1.5" />`).join("")}
      </g>`;
    }

    const svg = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escHtml(m1Label)}">
      ${grid}
      <line class="svg-axis-line" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" />
      <line class="svg-axis-line" x1="${padL}" y1="${padT + chartH}" x2="${padL + chartW}" y2="${padT + chartH}" />
      ${topAxis}${bars}${overlay}${bottomTicks}
      <text class="svg-sublabel" x="${padL + chartW}" y="${height - 2}" text-anchor="end">${escHtml(m1Label)}</text>
    </svg>`;
    return { svg, tooltips };
  }

  function buildGroupedDualAxisSVG({ groups, seriesLegend, y1Label, y1Fmt, y2Label = null, y2Fmt = null, width = 620, height = 275 }) {
    if (!groups.length) return { svg: `<p class="muted">Sem dados.</p>`, tooltips: {} };
    const allBars = groups.flatMap((g) => g.bars);
    const has2 = Boolean(y2Label && allBars.some((b) => b.v2 != null && !Number.isNaN(b.v2)));
    const padL = 56;
    const padR = has2 ? 64 : 16;
    const padT = 50;
    const padB = 46;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;

    const max1 = niceMax(Math.max(...allBars.map((b) => Math.max(0, b.value || 0)), 0.1));
    const vals2 = allBars.filter((b) => b.v2 != null && !Number.isNaN(b.v2)).map((b) => b.v2);
    const min2 = vals2.length ? Math.min(0, ...vals2) : 0;
    const max2 = vals2.length ? niceMax(Math.max(...vals2.map((v) => Math.abs(v)), 0.1)) : 1;

    const y1 = (v) => padT + chartH - (Math.max(0, v || 0) / max1) * chartH;
    const y2 = (v) => padT + chartH - ((v - min2) / (max2 - min2 || 1)) * chartH;

    let grid = "", leftTicks = "", rightAxis = "";
    for (let i = 0; i <= 4; i++) {
      const r = i / 4;
      const gy = padT + chartH - r * chartH;
      grid += `<line class="svg-grid" x1="${padL}" y1="${gy}" x2="${padL + chartW}" y2="${gy}" />`;
      leftTicks += `<text class="svg-tick" x="${padL - 8}" y="${gy + 3.5}" text-anchor="end">${escHtml(y1Fmt(max1 * r))}</text>`;
      if (has2) {
        rightAxis += `<text class="svg-tick" x="${padL + chartW + 7}" y="${gy + 3.5}" style="fill:var(--axis2)">${escHtml(y2Fmt(min2 + (max2 - min2) * r))}</text>`;
      }
    }
    if (has2) {
      rightAxis = `<g class="svg-axis2-group">
        <line x1="${padL + chartW}" y1="${padT}" x2="${padL + chartW}" y2="${padT + chartH}" stroke="var(--axis2)" stroke-opacity="0.45" />
        <text x="${padL + chartW}" y="${padT - 10}" text-anchor="end" style="fill:var(--axis2);font-size:10.5px;font-weight:500">${escHtml(y2Label)}</text>
        ${rightAxis}
      </g>`;
    }

    let legendSvg = "";
    let lx = padL;
    seriesLegend.forEach((s) => {
      legendSvg += `<rect x="${lx}" y="5" width="9" height="9" rx="2" fill="${s.color}" />
        <text x="${lx + 13}" y="13.5" class="svg-sublabel" style="fill:var(--text-muted)">${escHtml(s.name)}</text>`;
      lx += 13 + s.name.length * 6.2 + 14;
    });

    const slot = chartW / groups.length;
    const innerW = Math.min(slot * 0.74, 140);
    let barsSvg = "", dotsSvg = "";
    const tooltips = {};
    let n = 0;

    groups.forEach((g, gi) => {
      const cx = padL + gi * slot + slot / 2;
      const sx = cx - innerW / 2;
      const bw = Math.max(10, (innerW - (g.bars.length - 1) * 5) / Math.max(1, g.bars.length));
      barsSvg += `<text class="svg-label" x="${cx.toFixed(1)}" y="${padT + chartH + 17}" text-anchor="middle">${escHtml(g.label)}</text>`;
      if (g.sublabel) {
        barsSvg += `<text class="svg-sublabel" x="${cx.toFixed(1)}" y="${padT + chartH + 31}" text-anchor="middle">${escHtml(g.sublabel)}</text>`;
      }
      g.bars.forEach((b, bi) => {
        const bx = sx + bi * (bw + 5);
        const by = y1(b.value);
        const bh = Math.max(b.value > 0 ? 2 : 0, padT + chartH - by);
        const key = `g_${n++}`;
        tooltips[key] = b.ttHtml;
        barsSvg += `<g data-tt="${key}">
          <rect class="svg-bar" x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="${b.color}" fill-opacity="0.88" />
          <text class="svg-sublabel" x="${(bx + bw / 2).toFixed(1)}" y="${Math.max(padT + 9, by - 4).toFixed(1)}" text-anchor="middle" style="fill:var(--text)">${escHtml(b.display ?? y1Fmt(b.value))}</text>
        </g>`;
        if (has2 && b.v2 != null && !Number.isNaN(b.v2)) {
          dotsSvg += `<circle class="svg-dot" data-tt="${key}" cx="${(bx + bw / 2).toFixed(1)}" cy="${y2(b.v2).toFixed(1)}" r="4" fill="var(--axis2)" stroke="var(--surface)" stroke-width="1.5" />`;
        }
      });
    });

    const svg = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escHtml(y1Label)}">
      ${legendSvg}${grid}
      <line class="svg-axis-line" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" />
      <line class="svg-axis-line" x1="${padL}" y1="${padT + chartH}" x2="${padL + chartW}" y2="${padT + chartH}" />
      ${leftTicks}${rightAxis}${barsSvg}
      ${has2 && dotsSvg ? `<g class="svg-axis2-group">${dotsSvg}</g>` : ""}
      <text class="svg-sublabel" x="4" y="${padT - 10}">${escHtml(y1Label)}</text>
    </svg>`;
    return { svg, tooltips };
  }

  function buildScatterSVG({ points, xLabel, yLabel, xFmt, yFmt, logX = false, width = 940, height = 320 }) {
    const valid = points.filter((p) => p.x != null && p.y != null && !Number.isNaN(p.x) && !Number.isNaN(p.y) && (!logX || p.x > 0));
    if (!valid.length) return { svg: `<p class="muted">Sem pontos válidos.</p>`, tooltips: {} };

    const padL = 68, padR = 24, padT = 22, padB = 42;
    const chartW = width - padL - padR, chartH = height - padT - padB;
    const maxX = niceMax(Math.max(...valid.map((p) => p.x), 0.1));
    const minX = logX ? Math.max(0.1, Math.min(...valid.map((p) => p.x)) * 0.7) : 0;
    const maxY = niceMax(Math.max(...valid.map((p) => p.y), 0.1));

    const sx = (v) => logX ? padL + ((Math.log10(v) - Math.log10(minX)) / Math.max(0.01, Math.log10(maxX) - Math.log10(minX))) * chartW : padL + (v / maxX) * chartW;
    const sy = (v) => padT + chartH - (v / maxY) * chartH;

    let grid = "", xTicks = "", yTicks = "";
    for (let i = 0; i <= 4; i++) {
      const r = i / 4;
      const gy = padT + chartH - r * chartH;
      const gx = padL + r * chartW;
      grid += `<line class="svg-grid" x1="${padL}" y1="${gy}" x2="${padL + chartW}" y2="${gy}" /><line class="svg-grid" x1="${gx}" y1="${padT}" x2="${gx}" y2="${padT + chartH}" />`;
      yTicks += `<text class="svg-tick" x="${padL - 8}" y="${gy + 3.5}" text-anchor="end">${escHtml(yFmt(maxY * r))}</text>`;
      const xv = logX ? Math.pow(10, Math.log10(minX) + r * (Math.log10(maxX) - Math.log10(minX))) : maxX * r;
      xTicks += `<text class="svg-tick" x="${gx}" y="${padT + chartH + 16}" text-anchor="middle">${escHtml(xFmt(xv))}</text>`;
    }

    const placed = [];
    const indexed = valid.map((p, idx) => ({ p, idx, cx: sx(p.x), cy: sy(p.y) }));
    const placements = new Map();
    [...indexed].sort((a, b) => a.cy - b.cy).forEach(({ p, idx, cx, cy }) => {
      const w = Math.min(145, p.shortLabel.length * 6 + 6), h = 13;
      const left = cx + 9 + w > padL + chartW;
      const cands = left
        ? [{ x: cx - 8, y: cy + 3.5, a: "end", bx: cx - 8 - w, by: cy - 8 }, { x: cx - 8, y: cy - 8, a: "end", bx: cx - 8 - w, by: cy - 19 }]
        : [{ x: cx + 8, y: cy + 3.5, a: "start", bx: cx + 8, by: cy - 8 }, { x: cx + 8, y: cy - 8, a: "start", bx: cx + 8, by: cy - 19 }, { x: cx + 8, y: cy + 15, a: "start", bx: cx + 8, by: cy + 4 }];
      for (const c of cands) {
        if (c.by < padT - 2 || c.by + h > padT + chartH + 2) continue;
        if (!placed.some((b) => !(c.bx + w + 4 < b.x || c.bx > b.x + b.w + 4 || c.by + h < b.y || c.by > b.y + b.h))) {
          placed.push({ x: c.bx, y: c.by, w, h });
          placements.set(idx, c);
          break;
        }
      }
    });

    let dots = "";
    const tooltips = {};
    indexed.forEach(({ p, idx, cx, cy }) => {
      const key = `sc_${idx}`;
      tooltips[key] = p.ttHtml;
      const lp = placements.get(idx);
      dots += `<g data-tt="${key}">
        <circle class="svg-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="${p.color}" fill-opacity="0.9" stroke="var(--surface)" stroke-width="1.5" />
        ${lp ? `<text class="svg-sublabel" x="${lp.x.toFixed(1)}" y="${lp.y.toFixed(1)}" text-anchor="${lp.a}" style="fill:var(--text-muted)">${escHtml(p.shortLabel)}</text>` : ""}
      </g>`;
    });

    const svg = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escHtml(xLabel)} vs ${escHtml(yLabel)}">
      ${grid}
      <line class="svg-axis-line" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" />
      <line class="svg-axis-line" x1="${padL}" y1="${padT + chartH}" x2="${padL + chartW}" y2="${padT + chartH}" />
      ${xTicks}${yTicks}${dots}
      <text class="svg-sublabel" x="${padL + chartW}" y="${height - 4}" text-anchor="end">${escHtml(xLabel)}${logX ? " (log)" : ""}</text>
      <text class="svg-sublabel" x="4" y="13">${escHtml(yLabel)}</text>
    </svg>`;
    return { svg, tooltips };
  }

  // ---------- Static Presentation Content ----------
  function renderStaticSections() {
    const stats = [
      ["Pico de leitura", "11.053 RPS", "Rust + SQLite (1000m) · 64 µs/req"],
      ["Menor RAM da API", "4,2 MB", "Rust + Postgres (Java warm: 397 MB)"],
      ["Postgres vs SQLite (I/O em TX)", "14,7×", "541 vs 36,8 RPS sob HTTP 25 ms"],
      ["Postgres 17 vs MySQL 8.4", "8 / 8", "Postgres venceu todos com metade da RAM"],
    ];
    document.getElementById("stat-strip").innerHTML = stats
      .map(([l, v, s]) => `<div class="stat-cell"><div class="stat-label">${escHtml(l)}</div><div class="stat-val">${escHtml(v)}</div><div class="stat-sub">${escHtml(s)}</div></div>`)
      .join("");

    const takeaways = [
      `<strong>SQLite embarcado ganha em leitura e join, mas trava em I/O na transação.</strong> Em 1.0 vCPU total, Rust + SQLite faz 3,5× mais RPS que Postgres em leitura simples (11.053 vs 3.173) e Express + SQLite faz 7,1× mais em join de 4 tabelas (894 vs 126). Mas qualquer chamada HTTP de 25 ms dentro da transação derruba todas as linguagens para 36,8 RPS.`,
      `<strong>No SQLite pesado, o driver pesa mais que a linguagem.</strong> Em <code>join_report</code> e <code>fts_search</code>, <code>better-sqlite3</code> (Node, C nativo) superou Rust (<code>sqlx-sqlite</code>, canal async) e Go (<code>modernc.org/sqlite</code>, Go puro): 894 vs 500 vs 402 RPS em 1000m.`,
      `<strong>PostgreSQL 17 bateu MySQL 8.4 em todos os cenários sob 0.5 vCPU.</strong> Fez até 5,2× mais em escrita com busca textual (1.164 vs 207 RPS) e 2,6× mais em FTS, usando 202 a 451 MB de RAM contra 581 a 849 MB do MySQL.`,
      `<strong>MongoDB 8 foi bem em escrita simples (590 RPS), mas falhou em consultas relacionais.</strong> Caiu para 16,1 RPS no join com <code>$lookup</code> e deu timeout no CSV de 50k linhas. Em <code>tx_orders</code> e <code>io_in_tx</code>, rodou standalone sem ACID multi-documento.`,
      `<strong>Go stdlib e Gin empatam; NestJS e Java cobram preço claro em 500m.</strong> NestJS custou ~50% de RPS e 2× mais RAM no CRUD simples, mas empatou quando o banco virou gargalo. Java 25 levou 20 a 40s para aquecer (queda de 3× a 5,4× frio), mas depois de quente liderou o join no Postgres (139,4 RPS).`,
      `<strong>Rede real nivela RPS, mas preserva a economia de CPU.</strong> No Tailscale (~23 ms), Rust (1.343), Go (1.328) e Express (1.191) ficam próximos em leitura, só que Rust consome 40% menos CPU (0,253 vs 0,421 cores). TLS interno no Postgres custou 13% a 20% em rotas curtas.`,
    ];
    document.getElementById("headline-findings").innerHTML = takeaways.map((t) => `<li>${t}</li>`).join("");

    const h = DATA.meta.host;
    const lim = DATA.meta.limits;
    const envRows = [
      ["Host", `${h.arch}, ${h.cpu}, ${h.ram}`],
      ["Sistema", h.os],
      ["Disco", h.disk],
      ["API padrão", lim.api_default],
      ["SQLite escala", lim.api_sqlite_scale],
      ["DB externo", lim.db_external],
      ["Pool", lim.db_pool],
      ["Dataset", "65.050 linhas (50 cat., 5k users, 10k prod., 50k orders)"],
    ];
    document.getElementById("env-specs").innerHTML = envRows
      .map(([k, v]) => `<div class="kv-row"><dt>${escHtml(k)}</dt><dd>${escHtml(v)}</dd></div>`)
      .join("");

    document.getElementById("networks-list").innerHTML = NETWORKS.map(
      (n) => `<div class="kv-row"><dt><strong>${escHtml(n.name)}</strong> (${escHtml(n.rtt)})</dt><dd>${escHtml(n.desc)}</dd></div>`
    ).join("");

    document.querySelector("#scenarios-table tbody").innerHTML = SCENARIOS.map(
      (s) => `<tr>
        <td><strong>${escHtml(s.short)}</strong> <span class="mono cell-dim">${escHtml(s.id)}</span></td>
        <td class="mono">${escHtml(s.endpoint)}</td>
        <td class="num">${s.concurrency}</td>
        <td class="mono">${escHtml(s.duration)}</td>
        <td>${escHtml(s.focus)}</td>
      </tr>`
    ).join("");

    const dbIds = ["sqlite", "postgres", "mysql", "mongodb"];
    document.querySelector("#coverage-table tbody").innerHTML = STACKS.map((st) => {
      const cells = dbIds.map((dbId) => {
        const m = RUNS.filter((r) => r.stack === st.id && r.db === dbId);
        if (!m.length) return `<td class="cell-dim">-</td>`;
        const tags = new Set();
        m.forEach((r) => {
          if (r.net === "loopback" && r.cpu_limit === "500m") tags.add(r.warm ? "warm" : "500m");
          if (r.net === "loopback" && r.cpu_limit === "1000m") tags.add("1000m");
          if (r.net === "loopback-tls") tags.add("TLS");
          if (r.net === "tailscale") tags.add("TS");
          if (r.net === "wan-cf") tags.add("WAN");
        });
        return `<td class="mono">${escHtml([...tags].join(", "))}</td>`;
      }).join("");
      return `<tr><td><strong>${escHtml(st.short)}</strong></td>${cells}</tr>`;
    }).join("");

    // Winners table (compact, no wrapping!)
    const lb500 = RUNS.filter(
      (r) => r.net === "loopback" && r.cpu_limit === "500m" &&
        !(r.stack === "java-spring" && !r.warm && RUNS.some((w) => w.stack === "java-spring" && w.db === r.db && w.warm && w.scenario === r.scenario))
    );
    const shortTag = (r) => `${STACK_MAP[r.stack]?.short || r.stack} (${r.db})`;
    document.querySelector("#summary-winners-table tbody").innerHTML = SCENARIOS.map((sc) => {
      const list = lb500.filter((r) => r.scenario === sc.id);
      const valid = list.filter((r) => r.total_reqs > 0);
      const topRps = [...valid].sort((a, b) => b.rps - a.rps)[0];
      const topEff = [...valid].sort((a, b) => a.total_cpu_us_per_req - b.total_cpu_us_per_req)[0];
      const topExt = [...valid.filter((r) => r.db !== "sqlite")].sort((a, b) => b.rps - a.rps)[0];
      const worst = list.find((r) => r.total_reqs === 0) || [...valid].sort((a, b) => b.total_cpu_us_per_req - a.total_cpu_us_per_req)[0];

      return `<tr>
        <td><strong>${escHtml(sc.short)}</strong></td>
        <td><span class="mono"><strong>${escHtml(fmtNum(topRps.rps, topRps.rps >= 100 ? 0 : 1))}</strong></span> <span class="cell-dim">${escHtml(shortTag(topRps))}</span></td>
        <td><span class="mono"><strong>${escHtml(fmtCpuUs(topEff.total_cpu_us_per_req))}</strong></span> <span class="cell-dim">${escHtml(shortTag(topEff))}</span></td>
        <td><span class="mono"><strong>${escHtml(fmtNum(topExt.rps, topExt.rps >= 100 ? 0 : 1))}</strong></span> <span class="cell-dim">${escHtml(shortTag(topExt))}</span></td>
        <td><span class="mono">${worst.total_reqs === 0 ? "timeout" : escHtml(fmtCpuUs(worst.total_cpu_us_per_req))}</span> <span class="cell-dim">${escHtml(shortTag(worst))}</span></td>
      </tr>`;
    }).join("");

    // Flat DB & Stack pros/cons rows (no cards!)
    document.getElementById("db-list").innerHTML = DBS.map(
      (d) => `<div class="compare-row">
        <div>
          <div class="compare-name"><span class="dot" style="background:${d.color}"></span>${escHtml(d.name)}</div>
          <div class="compare-sub">${escHtml(d.config)}</div>
        </div>
        <div class="compare-col pros"><ul>${d.pros.map((p) => `<li>${escHtml(p)}</li>`).join("")}</ul></div>
        <div class="compare-col cons"><ul>${d.cons.map((c) => `<li>${escHtml(c)}</li>`).join("")}</ul></div>
      </div>`
    ).join("");

    document.getElementById("stack-list").innerHTML = STACKS.map((s) => {
      const sample = RUNS.find((r) => r.stack === s.id && r.net === "loopback" && r.cpu_limit === "500m" && r.scenario === "crud_read" && (s.id !== "java-spring" || r.warm));
      const ram = sample ? `RAM ${fmtNum(sample.api_mem_cur_mb, 1)} MB (${sample.db})` : "";
      return `<div class="compare-row">
        <div>
          <div class="compare-name"><span class="dot" style="background:${s.color}"></span>${escHtml(s.name)}</div>
          <div class="compare-sub">${escHtml(s.runtime)}${ram ? " · " + escHtml(ram) : ""}</div>
        </div>
        <div class="compare-col pros"><ul>${s.pros.map((p) => `<li>${escHtml(p)}</li>`).join("")}</ul></div>
        <div class="compare-col cons"><ul>${s.cons.map((c) => `<li>${escHtml(c)}</li>`).join("")}</ul></div>
      </div>`;
    }).join("");

    // Flat caveat rows (no cards!)
    document.getElementById("caveats-list").innerHTML = DATA.caveats
      .map(
        (c) => `<div class="caveat-row">
          <span class="sev sev-${escHtml(c.severity)}">${escHtml(c.severity)}</span>
          <div class="caveat-body">
            <span class="caveat-title">${escHtml(c.title)}</span>
            <span class="caveat-scope">${escHtml(c.affected)}</span>
            <p class="caveat-text">${escHtml(c.detail)} <span class="caveat-fix">Ajuste: ${escHtml(c.fix)}</span></p>
          </div>
        </div>`
      )
      .join("");
  }

  // ---------- Presentation Interactive Charts ----------
  const st = {
    c1Scenario: "crud_read",
    c2Scenario: "crud_read",
    c3Mode: "compiled",
    c3Scenario: "crud_write",
    c4Pair: "node-sqlite",
    c5Db: "postgres",
  };

  function makePills(id, items, activeId, onPick) {
    const el = document.getElementById(id);
    el.innerHTML = items.map((it) => `<button type="button" class="pill-btn ${it.id === activeId ? "active" : ""}" data-id="${escHtml(it.id)}">${escHtml(it.label)}</button>`).join("");
    el.querySelectorAll(".pill-btn").forEach((b) => {
      b.addEventListener("click", () => {
        el.querySelectorAll(".pill-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        onPick(b.getAttribute("data-id"));
      });
    });
  }

  const C1_NOTES = {
    crud_read: "Rust + SQLite lidera em 500m (7.092 RPS, 70 µs/req) e chega a 11.053 RPS em 1000m. Entre bancos externos, Go + Postgres (3.703 RPS) passa Rust + Postgres (3.173 RPS).",
    crud_write: "Rust + Postgres (1.164 RPS) e Go + Postgres (1.097 RPS) ficam pouco acima do limite WAL do SQLite (~1.051 RPS). MySQL 8.4 cai para 192 a 223 RPS com flush por commit e índice FULLTEXT.",
    fts_search: "Express + SQLite (better-sqlite3 em C nativo) vence em 500m (376 RPS) e 1000m (834 RPS). <span class='warn-line'>Ressalva: os 304,6 RPS do Go + Postgres têm deriva de estado pós crud_write (em pod limpo no Tailscale fez 117 RPS).</span>",
    tx_orders: "Em transações curtas (~1 ms), SQLite WAL (794 a 840 RPS) supera Postgres 500m (410 a 701 RPS) por evitar 5 idas e vindas TCP. <span class='warn-line'>Ressalva: MongoDB (457 RPS) rodou standalone, sem transação ACID multi-documento.</span>",
    join_report: "Postgres 500m satura entre 105 e 139 RPS (Java warm em 1º via JdbcTemplate). Express + SQLite faz 470 RPS em 500m e 894 em 1000m. MongoDB ($lookup) cai para 16,1 RPS.",
    csv_export: "Rust + Postgres (3,4 RPS) lidera porque o banco executa o join enquanto a API faz streaming. No SQLite, sqlx-sqlite cai para 0,4 RPS. <span class='warn-line'>MongoDB deu timeout (>20s, 0 concluídas).</span>",
    image_upload: "Go + Postgres (301 RPS) e Go + SQLite (255 RPS) lideram com SHA-256 acelerado em ARM64. Picos de p99 vêm de flushes do Btrfs.",
    io_in_tx: "Com HTTP de 25 ms dentro da transação, todas as stacks em SQLite travam em 36,8 RPS mesmo em 1000m. Postgres chega a 541 RPS (14,7×) via MVCC. <span class='warn-line'>Ressalva: MongoDB (295 RPS) não mantém transação aberta durante o HTTP.</span>",
  };

  function renderChart1() {
    const sc = st.c1Scenario;
    const axis2 = document.getElementById("c1-axis2").value;
    const inc1000 = document.getElementById("c1-include-1000m").checked;
    const incCold = document.getElementById("c1-include-cold").checked;

    let rows = RUNS.filter((r) => r.net === "loopback" && r.scenario === sc);
    if (!inc1000) rows = rows.filter((r) => r.cpu_limit === "500m");
    if (!incCold) {
      rows = rows.filter((r) => r.stack !== "java-spring" || r.warm || !RUNS.some((w) => w.stack === "java-spring" && w.db === r.db && w.warm && w.scenario === sc));
    }
    rows.sort((a, b) => b.rps - a.rps);

    const m1 = METRIC_META.rps;
    const m2 = axis2 ? METRIC_META[axis2] : null;
    const { svg, tooltips } = buildHorizontalDualAxisSVG({
      items: rows.map((r) => ({
        label: shortConfigName(r),
        v1: r.rps,
        v1Display: r.total_reqs === 0 ? "0 (timeout)" : m1.fmt(r.rps),
        v2: axis2 ? r[axis2] : null,
        color: DB_MAP[r.db]?.color || "#5b9cf6",
        flagText: r.flags.includes("no_acid_tx") ? "(sem ACID)" : r.flags.includes("fts_state_drift") ? "(drift)" : "",
        ttHtml: runTooltipHtml(r),
      })),
      m1Label: `${SCENARIO_MAP[sc].short} (RPS)`,
      m1Fmt: m1.fmt,
      m2Label: m2 ? m2.label : null,
      m2Fmt: m2 ? m2.fmt : null,
    });
    const frame = document.getElementById("chart-overview");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);
    document.getElementById("c1-analysis").innerHTML = C1_NOTES[sc] || "";
  }

  const C2_NOTES = {
    crud_read: "Em 1000m (mesma CPU total que 500m API + 500m PG), SQLite entrega 3,5× mais RPS no Rust (11.053 vs 3.173) e corta 45% a 74% da CPU/req.",
    crud_write: "Dobrar SQLite para 1000m não passa de ~1.060 RPS (limite do escritor único WAL). Ainda assim, no Node Express, SQLite supera Postgres (980 vs 574 RPS).",
    join_report: "SQLite escala quase 2× de 500m para 1000m em todas as linguagens, batendo 894 RPS no Express (7,1× acima do Postgres 500m).",
    fts_search: "SQLite 1000m sobe 1,5× a 2,2× sobre 500m, chegando a 834 RPS no Express.",
    tx_orders: "Transações curtas ficam em 818 a 840 RPS no SQLite WAL contra 410 a 701 RPS no Postgres (SQLite sem fsync por commit).",
    csv_export: "Com 50k linhas, o processo separado do Postgres compensa em Rust (3,4 vs 1,0 RPS) e Go (2,5 vs 2,0 RPS).",
    io_in_tx: "Dobrar SQLite para 1000m dá ganho zero (36,8 vs 36,6 RPS), usando menos de 0,1 core. Postgres chega a 541 RPS.",
  };

  function renderChart2() {
    const sc = st.c2Scenario;
    const axis2 = document.getElementById("c2-axis2").value;
    const stacks = ["rust-poem", "go-stdlib", "node-express"];
    const series = [
      { name: "SQLite 500m", color: "#5b9cf6", suffix: "_sqlite_loopback_500m" },
      { name: "SQLite 1000m", color: "#2d6cdf", suffix: "_sqlite_loopback_1000m" },
      { name: "Postgres 500m+500m", color: "#34c78e", suffix: "_postgres_loopback_500m" },
    ];
    const m2 = axis2 ? METRIC_META[axis2] : null;
    const groups = stacks.map((s) => {
      const r5 = findRun(`${s}_sqlite_loopback_500m`, sc);
      const r1 = findRun(`${s}_sqlite_loopback_1000m`, sc);
      return {
        label: STACK_MAP[s].short,
        sublabel: r5 && r1 && r5.rps > 0 ? `500m→1k: ${fmtNum(r1.rps / r5.rps, 2)}×` : "",
        bars: series.map((sr) => {
          const r = findRun(`${s}${sr.suffix}`, sc);
          return { series: sr.name, value: r?.rps || 0, display: r ? METRIC_META.rps.fmt(r.rps) : "-", v2: r && axis2 ? r[axis2] : null, color: sr.color, ttHtml: r ? runTooltipHtml(r) : "" };
        }),
      };
    });
    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups, seriesLegend: series, y1Label: `RPS (${SCENARIO_MAP[sc].short})`, y1Fmt: METRIC_META.rps.fmt,
      y2Label: m2 ? m2.label : null, y2Fmt: m2 ? m2.fmt : null, width: 940, height: 280,
    });
    const frame = document.getElementById("chart-sqlite-pg");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);
    document.getElementById("c2-analysis").innerHTML = C2_NOTES[sc] || "";
  }

  function renderChart3() {
    const sc = st.c3Scenario;
    const axis2 = document.getElementById("c3-axis2").value;
    const m2 = axis2 ? METRIC_META[axis2] : null;
    const frame = document.getElementById("chart-dbs");
    const cap = document.getElementById("c3-analysis");

    if (st.c3Mode === "compiled") {
      const dbs = [
        { id: "sqlite", name: "SQLite 500m", color: DB_MAP.sqlite.color },
        { id: "postgres", name: "PostgreSQL 17", color: DB_MAP.postgres.color },
        { id: "mysql", name: "MySQL 8.4", color: DB_MAP.mysql.color },
      ];
      const groups = ["rust-poem", "go-stdlib"].map((s) => ({
        label: STACK_MAP[s].name,
        sublabel: "",
        bars: dbs.map((db) => {
          const r = findRun(`${s}_${db.id}_loopback_500m`, sc);
          return { series: db.name, value: r?.rps || 0, display: r ? METRIC_META.rps.fmt(r.rps) : "-", v2: r && axis2 ? r[axis2] : null, color: db.color, ttHtml: r ? runTooltipHtml(r) : "" };
        }),
      }));
      const { svg, tooltips } = buildGroupedDualAxisSVG({
        groups, seriesLegend: dbs, y1Label: `RPS (${SCENARIO_MAP[sc].short})`, y1Fmt: METRIC_META.rps.fmt,
        y2Label: m2 ? m2.label : null, y2Fmt: m2 ? m2.fmt : null, width: 940, height: 275,
      });
      frame.innerHTML = svg;
      bindTooltips(frame.querySelector("svg"), tooltips);
      cap.innerHTML = `Postgres 17 venceu MySQL 8.4 nos 8 cenários sob 0.5 vCPU (até 5,2× em escrita) consumindo metade da RAM (202 a 350 MB vs 581 a 728 MB).`;
    } else {
      const runs = [
        findRun("node-express_sqlite_loopback_500m", sc),
        findRun("node-express_postgres_loopback_500m", sc),
        findRun("node-express-mongo_mongodb_loopback_500m", sc),
        findRun("node-nestjs_mysql_loopback_500m", sc),
      ].filter(Boolean);
      const { svg, tooltips } = buildHorizontalDualAxisSVG({
        items: runs.map((r) => ({
          label: r.stack === "node-nestjs" ? "MySQL 8.4 (ref. NestJS)" : `${DB_MAP[r.db].name} (Express)`,
          v1: r.rps,
          v1Display: r.total_reqs === 0 ? "0 (timeout)" : METRIC_META.rps.fmt(r.rps),
          v2: axis2 ? r[axis2] : null,
          color: DB_MAP[r.db].color,
          flagText: r.flags.includes("no_acid_tx") ? "(sem ACID)" : "",
          ttHtml: runTooltipHtml(r),
        })),
        m1Label: `${SCENARIO_MAP[sc].short} (RPS)`,
        m1Fmt: METRIC_META.rps.fmt,
        m2Label: m2 ? m2.label : null,
        m2Fmt: m2 ? m2.fmt : null,
        width: 940,
        rowHeight: 36,
      });
      frame.innerHTML = svg;
      bindTooltips(frame.querySelector("svg"), tooltips);
      cap.innerHTML = `MongoDB 8 passou Postgres em <code>crud_write</code> (590 vs 574 RPS), mas caiu para 16,1 RPS em <code>join_report</code>, 38,8 RPS em FTS e deu timeout no CSV. MySQL aparece via NestJS como referência.` +
        (sc === "tx_orders" || sc === "io_in_tx" ? `<span class="warn-line">Ressalva: MongoDB rodou standalone, sem transação ACID multi-documento.</span>` : "");
    }
  }

  function renderChart4() {
    const scs = ["crud_read", "crud_write", "fts_search", "tx_orders", "join_report", "io_in_tx"];
    const cfg = {
      "node-sqlite": ["node-express_sqlite_loopback_500m", "node-nestjs_sqlite_loopback_500m", "Express (52 MB)", "NestJS (143 MB)", "#84cc46", "#e066a6", "NestJS + TypeORM custa 46% a 49% menos RPS e 2,7× mais RAM no CRUD simples, diminuindo para 7% a 15% em queries pesadas."],
      "node-pg": ["node-express_postgres_loopback_500m", "node-nestjs_postgres_loopback_500m", "Express (53 MB)", "NestJS (113 MB)", "#84cc46", "#e066a6", "No Postgres, o custo do NestJS aparece forte no CRUD (-43% a -53%), mas desaparece quando o banco vira gargalo."],
      "go-sqlite": ["go-stdlib_sqlite_loopback_500m", "go-gin_sqlite_loopback_500m", "Go net/http", "Go Gin", "#45b3e8", "#26c0d3", "Empate técnico (1% a 6%). <span class='warn-line'>A queda de 34,7% do Gin em fts_search está marcada para reteste (SQL e driver idênticos).</span>"],
    }[st.c4Pair];

    const groups = scs.map((sc) => {
      const ra = findRun(cfg[0], sc), rb = findRun(cfg[1], sc);
      const d = ra && rb && ra.rps > 0 ? ((rb.rps - ra.rps) / ra.rps) * 100 : 0;
      return {
        label: SCENARIO_MAP[sc].short,
        sublabel: `${d >= 0 ? "+" : ""}${fmtNum(d, 0)}%`,
        bars: [
          { series: cfg[2], value: ra?.rps || 0, display: fmtNum(ra?.rps || 0, ra?.rps >= 100 ? 0 : 1), color: cfg[4], ttHtml: ra ? runTooltipHtml(ra) : "" },
          { series: cfg[3], value: rb?.rps || 0, display: fmtNum(rb?.rps || 0, rb?.rps >= 100 ? 0 : 1), color: cfg[5], ttHtml: rb ? runTooltipHtml(rb) : "" },
        ],
      };
    });
    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups, seriesLegend: [{ name: cfg[2], color: cfg[4] }, { name: cfg[3], color: cfg[5] }],
      y1Label: "RPS (500m)", y1Fmt: METRIC_META.rps.fmt, width: 540, height: 265,
    });
    const frame = document.getElementById("chart-frameworks");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);
    document.getElementById("c4-analysis").innerHTML = cfg[6];
  }

  function renderChart5() {
    const db = st.c5Db;
    const scs = db === "postgres" ? ["crud_read", "crud_write", "tx_orders", "io_in_tx", "fts_search", "join_report"] : ["crud_read", "crud_write", "tx_orders", "io_in_tx"];
    const groups = scs.map((sc) => {
      const rc = findRun(`java-spring_${db}_loopback_500m`, sc);
      const rw = findRun(`java-spring_${db}_loopback_500m_warm`, sc);
      return {
        label: SCENARIO_MAP[sc].short,
        sublabel: rc && rw ? `${fmtNum(rw.rps / rc.rps, 2)}×` : "",
        bars: [
          { series: "Fria", value: rc?.rps || 0, display: fmtNum(rc?.rps || 0, 0), color: "#647084", ttHtml: rc ? runTooltipHtml(rc) : "" },
          { series: "Warm", value: rw?.rps || 0, display: fmtNum(rw?.rps || 0, 0), color: "#e5b83b", ttHtml: rw ? runTooltipHtml(rw) : "" },
        ],
      };
    });
    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups, seriesLegend: [{ name: "JVM fria", color: "#647084" }, { name: "JVM aquecida", color: "#e5b83b" }],
      y1Label: `RPS (${db})`, y1Fmt: METRIC_META.rps.fmt, width: 540, height: 265,
    });
    const frame = document.getElementById("chart-java-warm");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);
    document.getElementById("c5-analysis").innerHTML =
      db === "postgres"
        ? "Em 500m, o C2 JIT leva 20 a 40s para compilar as rotas quentes, causando salto de 5,36× em <code>crud_read</code> (174 para 931 RPS) e 4,31× em <code>crud_write</code>."
        : "No MySQL, o ganho após aquecimento chega a 4,96× em <code>crud_read</code> (110 para 547 RPS). Apenas os 4 cenários sensíveis ao JIT foram re-medidos.";
  }

  function renderChart6() {
    const sc = document.getElementById("c6-scenario").value;
    const show2 = document.getElementById("c6-axis2").checked;
    const targets = [
      ["rust-poem_sqlite", "Rust SQLite"],
      ["go-stdlib_sqlite", "Go SQLite"],
      ["node-express_sqlite", "Express SQLite"],
      ["go-stdlib_postgres", "Go PG"],
      ["java-spring_postgres", "Java PG"],
    ];
    const nets = [
      { id: "loopback", name: "Loopback", color: "#5b9cf6" },
      { id: "tailscale", name: "Tailscale (~23ms)", color: "#34c78e" },
      { id: "wan-cf", name: "WAN (~166ms)", color: "#e5a03b" },
    ];
    const groups = targets.map(([k, name]) => ({
      label: name,
      sublabel: "",
      bars: nets.map((n) => {
        let r = findRun(`${k}_${n.id}_500m`, sc);
        if (k === "java-spring_postgres" && n.id === "loopback") r = findRun("java-spring_postgres_loopback_500m_warm", sc) || r;
        return r ? { series: n.name, value: r.rps, display: fmtNum(r.rps, r.rps >= 100 ? 0 : 1), v2: show2 ? r.api_cores : null, color: n.color, ttHtml: runTooltipHtml(r) } : null;
      }).filter(Boolean),
    })).filter((g) => g.bars.length);

    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups, seriesLegend: nets, y1Label: `RPS (${SCENARIO_MAP[sc].short})`, y1Fmt: METRIC_META.rps.fmt,
      y2Label: show2 ? "API cores" : null, y2Fmt: show2 ? (v) => fmtNum(v, 2) : null, width: 540, height: 265,
    });
    const frame = document.getElementById("chart-network");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);

    const notes = {
      crud_read: "Em 23 ms de RTT, Rust (1.343), Go (1.328) e Express (1.191) encostam no limite de concorrência, mas Rust usa 0,253 cores contra 0,421 do Express (-40% CPU). Java no Tailscale rodou frio.",
      csv_export: "<span class='warn-line'>Cloudflare cacheou .csv automaticamente em WAN (5,6 a 5,8 RPS com ~0% CPU na origem). Sempre envie Cache-Control: no-store.</span>",
      image_upload: "No Tailscale, todas as stacks convergem para 44 a 45 RPS (~92 Mbps de uplink).",
      io_in_tx: "Mesmo com 166 ms na WAN, SQLite segue travado em 35,4 RPS enquanto Go + Postgres entrega 112 RPS.",
    };
    document.getElementById("c6-analysis").innerHTML = notes[sc] || "Em consultas pesadas (join, FTS), o gargalo continua na CPU do servidor e o Tailscale quase não reduz o RPS.";
  }

  function renderChart7() {
    const show2 = document.getElementById("c7-axis2").checked;
    const scs = ["crud_read", "crud_write", "tx_orders", "join_report", "csv_export"];
    const groups = scs.map((sc) => {
      const rp = findRun("go-stdlib_postgres_loopback_500m", sc);
      const rt = findRun("go-stdlib_postgres-tls_loopback_500m", sc);
      const dr = ((rt.rps - rp.rps) / rp.rps) * 100;
      const dc = ((rt.total_cpu_us_per_req - rp.total_cpu_us_per_req) / rp.total_cpu_us_per_req) * 100;
      return {
        label: SCENARIO_MAP[sc].short,
        sublabel: `${fmtNum(dr, 1)}%`,
        bars: [
          { series: "Plain", value: rp.rps, display: fmtNum(rp.rps, rp.rps >= 100 ? 0 : 1), color: "#34c78e", ttHtml: runTooltipHtml(rp) },
          { series: "TLS", value: rt.rps, display: fmtNum(rt.rps, rt.rps >= 100 ? 0 : 1), color: "#45b3e8", v2: show2 ? dc : null, ttHtml: runTooltipHtml(rt, [["Delta RPS", `${fmtNum(dr, 1)}%`], ["Delta CPU", `+${fmtNum(dc, 1)}%`]]) },
        ],
      };
    });
    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups, seriesLegend: [{ name: "Plain (disable)", color: "#34c78e" }, { name: "TLS (require)", color: "#45b3e8" }],
      y1Label: "RPS (Go + PG)", y1Fmt: METRIC_META.rps.fmt,
      y2Label: show2 ? "Delta CPU (%)" : null, y2Fmt: show2 ? (v) => `+${fmtNum(v, 0)}%` : null, width: 540, height: 265,
    });
    const frame = document.getElementById("chart-tls");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);
    document.getElementById("c7-analysis").innerHTML = "Com pool persistente em ARM64, AES-GCM custou -12,8% em leitura (+23,3% CPU/req) e -20,0% em transações (+20,1% CPU/req), caindo para -4% a -5% em join e CSV.";
  }

  // ---------- Explorer (Tab 2) ----------
  const expDbs = new Set(DBS.map((d) => d.id));
  function initExplorer() {
    document.getElementById("exp-scenario").innerHTML = SCENARIOS.map((s) => `<option value="${s.id}">${escHtml(s.short)} (${s.id})</option>`).join("");
    const chips = document.getElementById("exp-db-chips");
    chips.innerHTML = DBS.map((d) => `<label class="ctrl-check"><input type="checkbox" value="${d.id}" checked /><span class="dot" style="background:${d.color}"></span><span>${escHtml(d.name.replace(" (WAL)", ""))}</span></label>`).join("");
    chips.querySelectorAll("input").forEach((inp) => inp.addEventListener("change", () => {
      if (inp.checked) expDbs.add(inp.value); else expDbs.delete(inp.value);
      renderExplorer();
    }));
    ["exp-scenario", "exp-net", "exp-cpu", "exp-metric1", "exp-metric2", "exp-sort", "exp-hide-cold", "exp-hide-cdn", "exp-scatter-x", "exp-scatter-y", "exp-scatter-log"]
      .forEach((id) => document.getElementById(id).addEventListener("change", renderExplorer));
  }

  function renderExplorer() {
    const sc = document.getElementById("exp-scenario").value;
    const net = document.getElementById("exp-net").value;
    const cpu = document.getElementById("exp-cpu").value;
    const m1Key = document.getElementById("exp-metric1").value;
    const m2Key = document.getElementById("exp-metric2").value;
    const sortDir = document.getElementById("exp-sort").value;
    const hideCold = document.getElementById("exp-hide-cold").checked;
    const hideCdn = document.getElementById("exp-hide-cdn").checked;

    let rows = RUNS.filter((r) => r.scenario === sc && expDbs.has(r.db));
    if (net !== "all") rows = rows.filter((r) => r.net === net);
    if (cpu !== "all") rows = rows.filter((r) => r.cpu_limit === cpu);
    if (hideCold) rows = rows.filter((r) => !r.flags.includes("jvm_cold"));
    if (hideCdn) rows = rows.filter((r) => !r.flags.includes("cdn_cached"));

    rows.sort((a, b) => {
      if (sortDir === "name") return shortConfigName(a).localeCompare(shortConfigName(b));
      return sortDir === "desc" ? (b[m1Key] ?? -1) - (a[m1Key] ?? -1) : (a[m1Key] ?? -1) - (b[m1Key] ?? -1);
    });

    const m1 = METRIC_META[m1Key], m2 = m2Key ? METRIC_META[m2Key] : null;
    document.getElementById("exp-bar-title").textContent = `${SCENARIO_MAP[sc].short}: ${m1.label}${m2 ? " × " + m2.label : ""} (${rows.length})`;
    document.getElementById("exp-bar-legend").innerHTML =
      DBS.filter((d) => expDbs.has(d.id)).map((d) => `<span class="legend-item"><span class="swatch" style="background:${d.color}"></span>${escHtml(d.name.replace(" (WAL)", ""))}</span>`).join("") +
      (m2 ? `<span class="legend-item"><span class="dot" style="background:var(--axis2)"></span>${escHtml(m2.label)}</span>` : "");

    const bar = buildHorizontalDualAxisSVG({
      items: rows.map((r) => ({
        label: shortConfigName(r),
        v1: r[m1Key] ?? 0,
        v1Display: r[m1Key] == null ? "N/A" : m1.fmt(r[m1Key]),
        v2: m2Key ? r[m2Key] : null,
        color: DB_MAP[r.db]?.color || "#5b9cf6",
        flagText: r.total_reqs === 0 ? "(timeout)" : r.flags.includes("cdn_cached") ? "(CDN)" : "",
        ttHtml: runTooltipHtml(r),
      })),
      m1Label: m1.label, m1Fmt: m1.fmt, m2Label: m2 ? m2.label : null, m2Fmt: m2 ? m2.fmt : null,
    });
    const bFrame = document.getElementById("chart-explorer-bar");
    bFrame.innerHTML = bar.svg;
    bindTooltips(bFrame.querySelector("svg"), bar.tooltips);

    const sxKey = document.getElementById("exp-scatter-x").value;
    const syKey = document.getElementById("exp-scatter-y").value;
    const logX = document.getElementById("exp-scatter-log").checked;
    const mx = METRIC_META[sxKey], my = METRIC_META[syKey];
    const scat = buildScatterSVG({
      points: rows.map((r) => ({
        x: r[sxKey], y: r[syKey], color: DB_MAP[r.db]?.color || "#5b9cf6",
        shortLabel: `${STACK_MAP[r.stack]?.short || r.stack} (${r.db}${r.cpu_limit === "1000m" ? " 1k" : ""})`,
        ttHtml: runTooltipHtml(r),
      })),
      xLabel: mx.label, yLabel: my.label, xFmt: mx.fmt, yFmt: my.fmt, logX,
    });
    const sFrame = document.getElementById("chart-explorer-scatter");
    sFrame.innerHTML = scat.svg;
    bindTooltips(sFrame.querySelector("svg"), scat.tooltips);
  }

  // ---------- Data Table (Tab 3) ----------
  const tbl = { col: "rps", dir: "desc", expanded: null };

  function initDataTab() {
    const fill = (id, pairs) => {
      const sel = document.getElementById(id);
      pairs.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; sel.appendChild(o); });
    };
    fill("data-scenario", SCENARIOS.map((s) => [s.id, s.short]));
    fill("data-db", DBS.map((d) => [d.id, d.name]));
    fill("data-stack", STACKS.map((s) => [s.id, s.short]));
    fill("data-net", NETWORKS.map((n) => [n.id, n.name]));

    ["data-search", "data-scenario", "data-db", "data-stack", "data-net", "data-cpu", "data-only-flagged"].forEach((id) => {
      document.getElementById(id).addEventListener(id === "data-search" ? "input" : "change", renderDataTable);
    });
    document.getElementById("btn-reset-filters").addEventListener("click", () => {
      ["data-search", "data-scenario", "data-db", "data-stack", "data-net", "data-cpu"].forEach((id) => (document.getElementById(id).value = ""));
      document.getElementById("data-only-flagged").checked = false;
      renderDataTable();
    });
    document.getElementById("btn-export-csv").addEventListener("click", () => {
      const rows = getFilteredRows();
      const cols = ["label", "stack", "db", "net", "cpu_limit", "warm", "scenario", "concurrency", "duration_sec", "window_sec", "total_reqs", "success_reqs", "error_reqs", "rps", "mb_per_sec", "mean_ms", "p50_ms", "p90_ms", "p95_ms", "p99_ms", "max_ms", "api_cores", "api_throttled_pct", "api_cpu_us_per_req", "api_mem_cur_mb", "api_mem_peak_mb", "db_cores", "db_throttled_pct", "db_cpu_us_per_req", "db_mem_cur_mb", "db_mem_peak_mb", "total_cpu_us_per_req", "vm_cpu_pct"];
      const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => (r[c] == null ? "" : String(r[c]))).join(","))].join("\n");
      downloadBlob(csv, "manybench-dados.csv", "text/csv;charset=utf-8");
    });
    document.querySelectorAll("#all-data-table thead th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const col = th.getAttribute("data-sort");
        if (tbl.col === col) tbl.dir = tbl.dir === "desc" ? "asc" : "desc";
        else { tbl.col = col; tbl.dir = ["label", "scenario", "db", "net", "cpu_limit"].includes(col) ? "asc" : "desc"; }
        renderDataTable();
      });
    });
  }

  function getFilteredRows() {
    const q = document.getElementById("data-search").value.trim().toLowerCase();
    const sc = document.getElementById("data-scenario").value;
    const db = document.getElementById("data-db").value;
    const stFilter = document.getElementById("data-stack").value;
    const net = document.getElementById("data-net").value;
    const cpu = document.getElementById("data-cpu").value;
    const flagged = document.getElementById("data-only-flagged").checked;
    return RUNS.filter((r) => {
      if (sc && r.scenario !== sc) return false;
      if (db && r.db !== db) return false;
      if (stFilter && r.stack !== stFilter) return false;
      if (net && r.net !== net) return false;
      if (cpu && r.cpu_limit !== cpu) return false;
      if (flagged && !r.flags.length) return false;
      if (q && !`${r.label} ${r.stack} ${r.db} ${r.net} ${r.scenario}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderDataTable() {
    const rows = getFilteredRows();
    rows.sort((a, b) => {
      const va = a[tbl.col], vb = b[tbl.col];
      if (typeof va === "string" || typeof vb === "string") {
        const c = String(va || "").localeCompare(String(vb || ""));
        return tbl.dir === "asc" ? c : -c;
      }
      return tbl.dir === "asc" ? (va ?? -1) - (vb ?? -1) : (vb ?? -1) - (va ?? -1);
    });

    document.getElementById("data-count-label").textContent = `${rows.length} de ${RUNS.length}`;
    document.querySelectorAll("#all-data-table thead th[data-sort]").forEach((th) => {
      th.classList.remove("sorted-asc", "sorted-desc");
      if (th.getAttribute("data-sort") === tbl.col) th.classList.add(tbl.dir === "asc" ? "sorted-asc" : "sorted-desc");
    });

    const out = [];
    rows.forEach((r) => {
      const key = `${r.label}::${r.scenario}`;
      const exp = tbl.expanded === key;
      const flagsHtml = r.flags.map((f) => `<span class="flag-text ${FLAG_LABELS[f]?.danger ? "danger" : ""}" title="${escHtml(FLAG_LABELS[f]?.desc || "")}">${escHtml(FLAG_LABELS[f]?.text || f)}</span>`).join("");

      out.push(`<tr class="data-row ${exp ? "expanded" : ""}" data-key="${escHtml(key)}">
        <td><strong>${escHtml(r.label)}</strong></td>
        <td class="mono">${escHtml(r.scenario)}</td>
        <td><span class="dot" style="background:${DB_MAP[r.db]?.color || "#5b9cf6"};margin-right:6px"></span>${escHtml(r.db)}</td>
        <td>${escHtml(r.net)}</td>
        <td class="mono">${escHtml(r.cpu_limit)}</td>
        <td class="num"><strong>${r.total_reqs === 0 ? "0" : fmtNum(r.rps, r.rps >= 100 ? 1 : 2)}</strong></td>
        <td class="num">${r.total_reqs === 0 ? "-" : fmtNum(r.p50_ms, 1)}</td>
        <td class="num">${r.total_reqs === 0 ? "-" : fmtNum(r.p99_ms, 1)}</td>
        <td class="num">${r.total_cpu_us_per_req == null ? "N/A" : fmtCpuUs(r.total_cpu_us_per_req)}</td>
        <td class="num">${fmtNum(r.api_cores, 3)}</td>
        <td class="num">${r.db_cores > 0 ? fmtNum(r.db_cores, 3) : "-"}</td>
        <td class="num">${fmtNum(r.api_mem_cur_mb, 1)}</td>
        <td class="num">${r.db_mem_cur_mb > 0 ? fmtNum(r.db_mem_cur_mb, 0) : "-"}</td>
        <td class="num">${fmtNum(r.vm_cpu_pct, 1)}%</td>
        <td>${flagsHtml || '<span class="cell-dim">-</span>'}</td>
      </tr>`);

      if (exp) {
        const statuses = Object.entries(r.status_counts || {}).map(([k, v]) => `${k}: ${fmtInt(v)}`).join(", ") || "0";
        out.push(`<tr class="detail-row"><td colspan="15">
          <div class="detail-strip">
            <div class="detail-group">
              <div class="detail-group-title">Latência e carga</div>
              <div class="detail-kv"><span>Reqs (ok/err)</span><span>${fmtInt(r.success_reqs)} / ${fmtInt(r.error_reqs)}</span></div>
              <div class="detail-kv"><span>Média / p50 / p90</span><span>${fmtNum(r.mean_ms, 1)} / ${fmtNum(r.p50_ms, 1)} / ${fmtNum(r.p90_ms, 1)} ms</span></div>
              <div class="detail-kv"><span>p95 / p99 / máx</span><span>${fmtNum(r.p95_ms, 1)} / ${fmtNum(r.p99_ms, 1)} / ${fmtNum(r.max_ms, 1)} ms</span></div>
              <div class="detail-kv"><span>Throughput</span><span>${fmtNum(r.mb_per_sec, 2)} MB/s</span></div>
            </div>
            <div class="detail-group">
              <div class="detail-group-title">API cgroup v2</div>
              <div class="detail-kv"><span>Cores / CPU req</span><span>${fmtNum(r.api_cores, 3)} / ${r.api_cpu_us_per_req == null ? "N/A" : fmtCpuUs(r.api_cpu_us_per_req)}</span></div>
              <div class="detail-kv"><span>User / Sys</span><span>${fmtNum(r.api_user_us / 1e6, 2)}s / ${fmtNum(r.api_sys_us / 1e6, 2)}s</span></div>
              <div class="detail-kv"><span>Throttling CFS</span><span>${fmtNum(r.api_throttled_pct, 1)}%</span></div>
              <div class="detail-kv"><span>RAM atual / pico</span><span>${fmtNum(r.api_mem_cur_mb, 1)} / ${fmtNum(r.api_mem_peak_mb, 1)} MB</span></div>
            </div>
            <div class="detail-group">
              <div class="detail-group-title">Banco cgroup v2</div>
              ${r.db === "sqlite"
                ? `<div class="muted">Embarcado no processo da API.</div>`
                : `<div class="detail-kv"><span>Cores / CPU req</span><span>${fmtNum(r.db_cores, 3)} / ${r.db_cpu_us_per_req == null ? "N/A" : fmtCpuUs(r.db_cpu_us_per_req)}</span></div>
                   <div class="detail-kv"><span>User / Sys</span><span>${fmtNum(r.db_user_us / 1e6, 2)}s / ${fmtNum(r.db_sys_us / 1e6, 2)}s</span></div>
                   <div class="detail-kv"><span>Throttling CFS</span><span>${fmtNum(r.db_throttled_pct, 1)}%</span></div>
                   <div class="detail-kv"><span>RAM atual / pico</span><span>${fmtNum(r.db_mem_cur_mb, 1)} / ${fmtNum(r.db_mem_peak_mb, 1)} MB</span></div>`}
            </div>
            <div class="detail-group">
              <div class="detail-group-title">Execução</div>
              <div class="detail-kv"><span>Duração / Janela</span><span>${fmtNum(r.duration_sec, 2)}s / ${fmtNum(r.window_sec, 2)}s</span></div>
              <div class="detail-kv"><span>VM CPU</span><span>${fmtNum(r.vm_cpu_pct, 1)}%</span></div>
              <div class="detail-kv"><span>Status HTTP</span><span>${escHtml(statuses)}</span></div>
              ${r.flags.length ? `<div class="detail-kv"><span>Notas</span><span style="color:var(--warn)">${escHtml(r.flags.map((f) => FLAG_LABELS[f]?.text || f).join(", "))}</span></div>` : ""}
            </div>
          </div>
        </td></tr>`);
      }
    });

    const tbody = document.querySelector("#all-data-table tbody");
    tbody.innerHTML = out.join("") || `<tr><td colspan="15" class="muted" style="text-align:center;padding:20px">Nenhum resultado.</td></tr>`;
    tbody.querySelectorAll("tr.data-row").forEach((tr) => {
      tr.addEventListener("click", () => {
        const k = tr.getAttribute("data-key");
        tbl.expanded = tbl.expanded === k ? null : k;
        renderDataTable();
      });
    });
  }

  // ---------- Downloads ----------
  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function generatePresentationHTML() {
    const mkRank = (sc, inc1k = false) => {
      let rows = RUNS.filter((r) => r.net === "loopback" && r.scenario === sc);
      if (!inc1k) rows = rows.filter((r) => r.cpu_limit === "500m");
      rows = rows.filter((r) => !(r.stack === "java-spring" && !r.warm && RUNS.some((w) => w.stack === "java-spring" && w.db === r.db && w.warm && w.scenario === sc)));
      rows.sort((a, b) => b.rps - a.rps);
      return buildHorizontalDualAxisSVG({
        items: rows.map((r) => ({
          label: shortConfigName(r), v1: r.rps, v1Display: r.total_reqs === 0 ? "0 (timeout)" : METRIC_META.rps.fmt(r.rps),
          v2: r.total_cpu_us_per_req, color: DB_MAP[r.db]?.color || "#5b9cf6",
          flagText: r.flags.includes("no_acid_tx") ? "(sem ACID)" : r.flags.includes("fts_state_drift") ? "(drift)" : "", ttHtml: "",
        })),
        m1Label: `${SCENARIO_MAP[sc].short} (RPS)`, m1Fmt: METRIC_META.rps.fmt,
        m2Label: "CPU (µs/req)", m2Fmt: fmtCpuUs, width: 880, rowHeight: 26,
      }).svg;
    };

    const mkSqPg = (sc) => {
      const series = [
        { name: "SQLite 500m", color: "#5b9cf6", suffix: "_sqlite_loopback_500m" },
        { name: "SQLite 1000m", color: "#2d6cdf", suffix: "_sqlite_loopback_1000m" },
        { name: "Postgres 500m+500m", color: "#34c78e", suffix: "_postgres_loopback_500m" },
      ];
      return buildGroupedDualAxisSVG({
        groups: ["rust-poem", "go-stdlib", "node-express"].map((s) => ({
          label: STACK_MAP[s].short, sublabel: "",
          bars: series.map((sr) => {
            const r = findRun(`${s}${sr.suffix}`, sc);
            return { series: sr.name, value: r?.rps || 0, display: METRIC_META.rps.fmt(r?.rps || 0), color: sr.color, v2: r?.total_cpu_us_per_req ?? null, ttHtml: "" };
          }),
        })),
        seriesLegend: series, y1Label: `RPS (${SCENARIO_MAP[sc].short})`, y1Fmt: METRIC_META.rps.fmt,
        y2Label: "CPU (µs/req)", y2Fmt: fmtCpuUs, width: 880, height: 255,
      }).svg;
    };

    const javaSvg = buildGroupedDualAxisSVG({
      groups: ["crud_read", "crud_write", "tx_orders", "io_in_tx", "fts_search", "join_report"].map((sc) => {
        const rc = findRun("java-spring_postgres_loopback_500m", sc);
        const rw = findRun("java-spring_postgres_loopback_500m_warm", sc);
        return {
          label: SCENARIO_MAP[sc].short, sublabel: `${fmtNum(rw.rps / rc.rps, 2)}×`,
          bars: [
            { series: "Fria", value: rc.rps, display: fmtNum(rc.rps, 0), color: "#647084", ttHtml: "" },
            { series: "Warm", value: rw.rps, display: fmtNum(rw.rps, 0), color: "#e5b83b", ttHtml: "" },
          ],
        };
      }),
      seriesLegend: [{ name: "JVM fria", color: "#647084" }, { name: "JVM aquecida", color: "#e5b83b" }],
      y1Label: "RPS (Java + PG)", y1Fmt: METRIC_META.rps.fmt, width: 880, height: 250,
    }).svg;

    const netSvg = buildGroupedDualAxisSVG({
      groups: [["rust-poem_sqlite", "Rust SQLite"], ["go-stdlib_sqlite", "Go SQLite"], ["node-express_sqlite", "Express SQLite"], ["go-stdlib_postgres", "Go PG"]].map(([k, lbl]) => ({
        label: lbl, sublabel: "",
        bars: [{ id: "loopback", name: "Loopback", color: "#5b9cf6" }, { id: "tailscale", name: "Tailscale (~23ms)", color: "#34c78e" }, { id: "wan-cf", name: "WAN (~166ms)", color: "#e5a03b" }]
          .map((n) => { const r = findRun(`${k}_${n.id}_500m`, "crud_read"); return r ? { series: n.name, value: r.rps, display: fmtNum(r.rps, 0), color: n.color, v2: r.api_cores, ttHtml: "" } : null; })
          .filter(Boolean),
      })),
      seriesLegend: [{ name: "Loopback", color: "#5b9cf6" }, { name: "Tailscale (~23ms)", color: "#34c78e" }, { name: "WAN (~166ms)", color: "#e5a03b" }],
      y1Label: "RPS (crud_read)", y1Fmt: METRIC_META.rps.fmt, y2Label: "API cores", y2Fmt: (v) => fmtNum(v, 2), width: 880, height: 255,
    }).svg;

    const tlsSvg = buildGroupedDualAxisSVG({
      groups: ["crud_read", "crud_write", "tx_orders", "join_report", "csv_export"].map((sc) => {
        const rp = findRun("go-stdlib_postgres_loopback_500m", sc), rt = findRun("go-stdlib_postgres-tls_loopback_500m", sc);
        return {
          label: SCENARIO_MAP[sc].short, sublabel: `${fmtNum(((rt.rps - rp.rps) / rp.rps) * 100, 1)}%`,
          bars: [
            { series: "Plain", value: rp.rps, display: fmtNum(rp.rps, rp.rps >= 100 ? 0 : 1), color: "#34c78e", ttHtml: "" },
            { series: "TLS", value: rt.rps, display: fmtNum(rt.rps, rt.rps >= 100 ? 0 : 1), color: "#45b3e8", v2: ((rt.total_cpu_us_per_req - rp.total_cpu_us_per_req) / rp.total_cpu_us_per_req) * 100, ttHtml: "" },
          ],
        };
      }),
      seriesLegend: [{ name: "Plain", color: "#34c78e" }, { name: "TLS (require)", color: "#45b3e8" }],
      y1Label: "RPS (Go + PG)", y1Fmt: METRIC_META.rps.fmt, y2Label: "Delta CPU (%)", y2Fmt: (v) => `+${fmtNum(v, 0)}%`, width: 880, height: 250,
    }).svg;

    const block = (t, svg, note) => `<div class="p-block"><h3>${escHtml(t)}</h3><div class="p-frame">${svg}</div><p class="p-note">${note}</p></div>`;

    return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>ManyBench: Apresentação</title>
<style>
  :root{--bg:#0b0c0e;--surface:#111317;--border:#1e2128;--border-strong:#2c313c;--text:#ecedf0;--text-muted:#9096a4;--text-faint:#5c6371;--accent:#5b9cf6;--axis2:#e879a9;--ok:#34c78e;--warn:#e5a03b;--danger:#f06e6e;--font-sans:"Geist",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;--font-mono:"Geist Mono",ui-monospace,Menlo,monospace}
  *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:var(--font-sans);font-size:13.5px;line-height:1.55}
  .wrap{max-width:940px;margin:0 auto;padding:28px 24px 64px}.top{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--border);padding-bottom:14px;margin-bottom:24px;gap:12px;flex-wrap:wrap}
  .top h1{margin:0;font-size:20px}.top span{font-family:var(--font-mono);font-size:12px;color:var(--text-faint)}
  .pbtn{background:var(--text);color:var(--bg);border:none;border-radius:5px;padding:6px 12px;font-weight:500;font-size:12.5px;cursor:pointer}
  h2{font-size:17px;margin:34px 0 14px;padding-bottom:8px;border-bottom:1px solid var(--border)}h3{font-size:13.5px;margin:0 0 8px}
  code{font-family:var(--font-mono);font-size:.88em}.stat-strip{display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--border);border-bottom:1px solid var(--border);margin-bottom:20px}
  .stat-cell{padding:12px 14px 12px 0;border-right:1px solid var(--border)}.stat-cell:not(:first-child){padding-left:14px}.stat-cell:last-child{border-right:none}
  .stat-label,.stat-sub{font-size:11.5px;color:var(--text-faint)}.stat-val{font-family:var(--font-mono);font-size:18px;font-weight:500}
  .takeaways{list-style:none;margin:0;padding:0}.takeaways li{padding:8px 0;border-bottom:1px solid var(--border);color:var(--text-muted)}.takeaways strong{color:var(--text);font-weight:500}
  .kv-row{display:flex;justify-content:space-between;gap:16px;padding:6px 0;border-bottom:1px solid var(--border);font-size:12.5px}.kv-row dt{color:var(--text-faint)}.kv-row dd{margin:0;color:var(--text-muted)}
  table{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:8px}th,td{text-align:left;padding:7px 10px 7px 0;border-bottom:1px solid var(--border);white-space:nowrap}th{color:var(--text-faint);font-size:11px;font-weight:500}td{color:var(--text-muted)}td strong{color:var(--text);font-weight:500}.num{text-align:right;font-family:var(--font-mono)}.mono{font-family:var(--font-mono);font-size:11.5px}.cell-dim{color:var(--text-faint)}
  .p-block{margin-bottom:28px;break-inside:avoid}.p-frame{background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:12px}.p-frame svg{width:100%;height:auto;display:block}.p-note{margin:7px 0 0;color:var(--text-muted);font-size:12.5px}.warn-line{display:block;color:var(--warn);margin-top:3px}
  .compare-row{display:grid;grid-template-columns:190px 1fr 1fr;gap:18px;padding:12px 0;border-bottom:1px solid var(--border);break-inside:avoid}.compare-name{display:flex;align-items:center;gap:7px;font-weight:500}.compare-sub{font-family:var(--font-mono);font-size:11px;color:var(--text-faint);margin-top:3px}.dot{width:8px;height:8px;border-radius:50%;display:inline-block}
  .compare-col ul{margin:0;padding:0;list-style:none;font-size:12.5px;color:var(--text-muted);display:grid;gap:3px}.compare-col.pros li::before{content:"+ ";color:var(--ok);font-family:var(--font-mono)}.compare-col.cons li::before{content:"- ";color:var(--warn);font-family:var(--font-mono)}
  .caveat-row{display:grid;grid-template-columns:56px 1fr;gap:12px;padding:10px 0;border-bottom:1px solid var(--border);break-inside:avoid}.sev{font-family:var(--font-mono);font-size:10.5px;text-transform:uppercase}.sev-alta{color:var(--danger)}.sev-media{color:var(--warn)}.sev-baixa{color:var(--accent)}
  .caveat-title{font-weight:500;margin-right:8px}.caveat-scope{font-family:var(--font-mono);font-size:11px;color:var(--text-faint)}.caveat-text{margin:3px 0 0;font-size:12.5px;color:var(--text-muted)}.caveat-fix{color:var(--text-faint)}
  .svg-grid{stroke:var(--border);stroke-width:1}.svg-axis-line{stroke:var(--border-strong);stroke-width:1}.svg-tick{fill:var(--text-faint);font-size:10px;font-family:var(--font-mono)}.svg-label{fill:var(--text-muted);font-size:11px}.svg-sublabel{fill:var(--text-faint);font-size:9.5px;font-family:var(--font-mono)}
  @media print{:root{--bg:#fff;--surface:#f8f9fb;--border:#dde1e8;--border-strong:#b8c0ce;--text:#111318;--text-muted:#4a5160;--text-faint:#717886;--axis2:#c82d70}.pbtn{display:none}body{font-size:11.5px}}
</style></head><body><div class="wrap">
  <div class="top"><div><h1>ManyBench</h1><span>28 configs · 213 execuções · ARM64 K3s · 0.5 vCPU</span></div><button class="pbtn" onclick="window.print()">Imprimir / PDF</button></div>
  <div class="stat-strip">${document.getElementById("stat-strip").innerHTML}</div>
  <ul class="takeaways">${document.getElementById("headline-findings").innerHTML}</ul>
  <h2>Ambiente e cenários</h2>
  <dl>${document.getElementById("env-specs").innerHTML}</dl>
  ${document.getElementById("scenarios-table").outerHTML}
  ${document.getElementById("coverage-table").outerHTML}
  <h2>Resultados e gráficos</h2>
  ${block("Leitura simples (crud_read, loopback)", mkRank("crud_read", true), C1_NOTES.crud_read)}
  ${block("Relatório 4 tabelas (join_report, loopback)", mkRank("join_report", true), C1_NOTES.join_report)}
  ${block("HTTP na transação (io_in_tx, 25 ms)", mkRank("io_in_tx", false), C1_NOTES.io_in_tx)}
  ${block("SQLite 500m / 1000m vs PostgreSQL 17 (crud_read)", mkSqPg("crud_read"), C2_NOTES.crud_read)}
  ${block("SQLite 500m / 1000m vs PostgreSQL 17 (join_report)", mkSqPg("join_report"), C2_NOTES.join_report)}
  ${block("Java 25 + Spring Boot 4: JVM fria vs aquecida (Postgres)", javaSvg, "Salto de 5,36× em leitura e 4,31× em escrita após o C2 JIT aquecer.")}
  ${block("Rede real: Loopback, Tailscale (~23 ms) e WAN (~166 ms)", netSvg, "Em 23 ms de RTT, o RPS nivela entre Rust, Go e Express, mas Rust gasta 40% menos CPU.")}
  ${block("PostgreSQL 17: Plain vs TLS (sslmode=require)", tlsSvg, "AES-GCM custou -12,8% em leitura e -20% em transações; apenas -4% a -5% em join e CSV.")}
  <h2>Resumo técnico (Loopback 500m)</h2>
  ${document.getElementById("summary-winners-table").outerHTML}
  <h2>Pontos fortes e fracos</h2>
  <h3>Bancos de dados</h3>${document.getElementById("db-list").innerHTML}
  <h3 style="margin-top:20px">Stacks e frameworks</h3>${document.getElementById("stack-list").innerHTML}
  <h2>Ressalvas e pontos para retestar</h2>
  ${document.getElementById("caveats-list").innerHTML}
</div></body></html>`;
  }

  // ---------- Tabs & Boot ----------
  function initTabs() {
    const btns = Array.from(document.querySelectorAll(".tab-btn"));
    const ind = document.querySelector(".tab-indicator");
    const place = (b) => { if (!ind || !b) return; ind.style.width = b.offsetWidth + "px"; ind.style.transform = `translateX(${b.offsetLeft}px)`; };
    const activate = (id) => {
      btns.forEach((b) => {
        const on = b.getAttribute("data-tab") === id;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
        if (on) place(b);
      });
      document.querySelectorAll(".tab-panel").forEach((p) => { p.hidden = p.id !== `panel-${id}`; });
      if (id === "explorador") renderExplorer();
      if (id === "dados") renderDataTable();
    };
    btns.forEach((b) => b.addEventListener("click", () => activate(b.getAttribute("data-tab"))));
    window.addEventListener("resize", () => place(document.querySelector(".tab-btn.active")));
    requestAnimationFrame(() => place(document.querySelector(".tab-btn.active")));
  }

  function init() {
    initTabs();
    renderStaticSections();

    makePills("c1-scenarios", SCENARIOS.map((s) => ({ id: s.id, label: s.short })), st.c1Scenario, (id) => { st.c1Scenario = id; renderChart1(); });
    ["c1-axis2", "c1-include-1000m", "c1-include-cold"].forEach((id) => document.getElementById(id).addEventListener("change", renderChart1));
    renderChart1();

    makePills("c2-scenarios", [
      { id: "crud_read", label: "CRUD Read" }, { id: "crud_write", label: "CRUD Write" }, { id: "join_report", label: "Join 4x" },
      { id: "fts_search", label: "FTS Search" }, { id: "tx_orders", label: "TX Orders" }, { id: "csv_export", label: "CSV 50k" }, { id: "io_in_tx", label: "I/O in TX" },
    ], st.c2Scenario, (id) => { st.c2Scenario = id; renderChart2(); });
    document.getElementById("c2-axis2").addEventListener("change", renderChart2);
    renderChart2();

    document.querySelectorAll("#c3-mode .seg-btn").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll("#c3-mode .seg-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      st.c3Mode = b.getAttribute("data-mode");
      renderChart3();
    }));
    makePills("c3-scenarios", SCENARIOS.map((s) => ({ id: s.id, label: s.short })), st.c3Scenario, (id) => { st.c3Scenario = id; renderChart3(); });
    document.getElementById("c3-axis2").addEventListener("change", renderChart3);
    renderChart3();

    document.querySelectorAll("#c4-pair .seg-btn").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll("#c4-pair .seg-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      st.c4Pair = b.getAttribute("data-pair");
      renderChart4();
    }));
    renderChart4();

    document.querySelectorAll("#c5-db .seg-btn").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll("#c5-db .seg-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      st.c5Db = b.getAttribute("data-db");
      renderChart5();
    }));
    renderChart5();

    document.getElementById("c6-scenario").addEventListener("change", renderChart6);
    document.getElementById("c6-axis2").addEventListener("change", renderChart6);
    renderChart6();

    document.getElementById("c7-axis2").addEventListener("change", renderChart7);
    renderChart7();

    initExplorer();
    initDataTab();
    document.getElementById("tab-data-count").textContent = String(RUNS.length);

    document.getElementById("btn-download-data").addEventListener("click", () => downloadBlob(JSON.stringify(DATA, null, 2), "manybench-dados.json", "application/json;charset=utf-8"));
    document.getElementById("btn-download-presentation").addEventListener("click", () => downloadBlob(generatePresentationHTML(), "manybench-apresentacao.html", "text/html;charset=utf-8"));
  }

  document.addEventListener("DOMContentLoaded", init);
})();
