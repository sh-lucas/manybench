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
    api_mem_anon_mb: { label: "RAM API anon (MB)", fmt: (v) => fmtNum(v, 1) + " MB" },
    api_mem_cur_mb: { label: "RAM API total (MB)", fmt: (v) => fmtNum(v, 1) + " MB" },
    api_mem_peak_mb: { label: "RAM API pico", fmt: (v) => fmtNum(v, 1) + " MB" },
    db_mem_cur_mb: { label: "RAM DB (MB)", fmt: (v) => fmtNum(v, 0) + " MB" },
    mb_per_sec: { label: "MB/s", fmt: (v) => fmtNum(v, 2) + " MB/s" },
    pod_throttled_pct: { label: "Throttling Pod (%)", fmt: (v) => fmtNum(v, 1) + "%" },
    api_throttled_pct: { label: "Throttling API (%)", fmt: (v) => fmtNum(v, 1) + "%" },
    vm_cpu_pct: { label: "VM CPU (%)", fmt: (v) => fmtNum(v, 1) + "%" },
  };

  const FLAG_LABELS = {
    timeout_zero_reqs: { text: "timeout", danger: true, desc: "0 requisições concluídas em 20s (4 erros)." },
    jvm_cold: { text: "JVM fria", danger: false, desc: "Medido antes do C2 JIT aquecer." },
    async_commit: { text: "async", danger: false, desc: "Group commit relaxado (PG synchronous_commit=off / MySQL flush=2 + sync_binlog=0)." },
    sqlite_batch_tx: { text: "batch TX", danger: false, desc: "Escritas agrupadas em BEGIN IMMEDIATE com SAVEPOINT por request." },
    tls_enabled: { text: "TLS", danger: false, desc: "PostgreSQL com sslmode=require (AES-GCM)." },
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
    const db = (DB_MAP[r.db]?.name || r.db)
      .replace(" (WAL + mmap 1GB)", "")
      .replace(" (RS ACID)", "");
    const tags = [];
    if (r.db_mode === "async") tags.push("async");
    if (r.db_mode === "batch") tags.push("batch");
    if (r.db_mode === "tls" || r.net === "loopback-tls") tags.push("TLS");
    if (r.cpu_limit === "500m") tags.push("500m");
    if (r.net === "wan-cf") tags.push("WAN-CI");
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
      ["RAM API (anon)", `${fmtNum(r.api_mem_anon_mb, 1)} MB`],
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
      ["Pico de leitura (1.0 vCPU)", "10.997 RPS", "Rust + SQLite (mmap 1GB) · 64 µs/req"],
      ["Escrita async (PG vs SQLite)", "2.482 RPS", "Rust + PG async vs 2.021 SQLite Batch TX"],
      ["PG vs SQLite (I/O em TX)", "22,5×", "800 PG async / 574 durável vs 35,6 SQLite"],
      ["Menor RAM API (anon RSS)", "3,0 MB", "Rust + Postgres (Go: 8 MB, Java: 470 MB)"],
    ];
    document.getElementById("stat-strip").innerHTML = stats
      .map(([l, v, s]) => `<div class="stat-cell"><div class="stat-label">${escHtml(l)}</div><div class="stat-val">${escHtml(v)}</div><div class="stat-sub">${escHtml(s)}</div></div>`)
      .join("");

    const takeaways = [
      `<strong>Pod compartilhado de 1.0 vCPU + banco limpo eliminou vieses de cota e deriva.</strong> Com API + DB dividindo o mesmo 1.0 vCPU via <code>PodLevelResources</code> e reseed automático por stack, <code>go-stdlib</code> e <code>go-gin</code> empataram em <code>0,05%</code> no FTS (392,3 vs 392,1 RPS) e todas as stacks em Postgres convergiram para o teto real do índice GIN (286–340 RPS).`,
      `<strong>Leitura e join: SQLite embarcado (<code>mmap=1GB</code>) ainda domina; escrita concorrente: Postgres 17 vira o jogo.</strong> Em 1.0 vCPU igual, Rust + SQLite faz 2,5× mais em leitura (10.997 vs 4.402 RPS) e Express + SQLite faz 3,3× mais em join 4x (893 vs 272 RPS). Já em escrita e transações curtas, Postgres durável (1.489 / 1.082 RPS) supera SQLite padrão (1.168 / 824 RPS) e em modo <code>async</code> (<code>synchronous_commit=off</code>) chega a <strong>2.482 RPS</strong> em <code>crud_write</code> e <strong>800 RPS</strong> em <code>io_in_tx</code> (22,5× SQLite).`,
      `<strong>SQLite Batch TX (<code>SAVEPOINT</code> por request) dobra transações sem hacks.</strong> Agrupando escritas concorrentes numa janela de 1 ms em um único <code>BEGIN IMMEDIATE</code> com rollback individual por <code>SAVEPOINT</code>, Rust saltou de 802 para <strong>1.728 RPS</strong> em <code>tx_orders</code> (+115%) e de 1.101 para <strong>2.021 RPS</strong> em <code>crud_write</code> (+84%).`,
      `<strong>MySQL 8.4: o penhasco de escrita era o duplo <code>fsync</code> padrão.</strong> Em modo durável (redo + binlog), <code>crud_write</code> ficou em 213–277 RPS. Com <code>flush=2</code> + <code>sync_binlog=0</code> (<code>mysql-async</code>), saltou <strong>5,74×</strong> em Rust (243 → 1.392 RPS) e <strong>4,85×</strong> em Go (257 → 1.245 RPS), embora ainda abaixo do Postgres <code>async</code> (2.482 RPS) e usando 2–3× mais RAM (~600 MB).`,
      `<strong>MongoDB 8 com Replica Set (<code>rs0</code>) e transações ACID reais caiu para o último lugar.</strong> Trocando updates avulsos por <code>session.withTransaction()</code>, <code>tx_orders</code> foi para 252 RPS (2,5× abaixo do Express+PG) e <code>io_in_tx</code> para 183 RPS (2,2× abaixo do PG). O join de 4 coleções ficou em 35,2 RPS e o CSV 50k deu timeout em 20s (4 erros).`,
      `<strong>WAN via Cloudflare (GitHub Actions) com <code>Cache-Control: private, no-store</code> provou <code>cf-cache-status: BYPASS</code>.</strong> Com ~200 ms de RTT, leitura simples nivela em ~140 RPS, mas CSV (2,2 vs 0,9 RPS) e <code>io_in_tx</code> (107,8 vs 33,8 RPS) continuam mostrando a vantagem do Postgres sobre SQLite.`,
    ];
    document.getElementById("headline-findings").innerHTML = takeaways.map((t) => `<li>${t}</li>`).join("");

    const h = DATA.meta.host;
    const lim = DATA.meta.limits;
    const envRows = [
      ["Host", `${h.arch}, ${h.cpu}, ${h.ram}`],
      ["Sistema", h.os],
      ["Disco", h.disk],
      ["Orçamento CPU", lim.pod_shared],
      ["Variantes SQLite", lim.sqlite_scale],
      ["Durabilidade", lim.db_modes],
      ["Pool & Pragma", lim.db_pool],
      ["Ordem & Reseed", "Reseed automático por stack; read-only primeiro, escritas depois, upload por último"],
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
          if (r.net === "loopback" && r.db_mode === "durable") tags.add(r.warm ? "1k warm" : r.cpu_limit === "500m" ? "500m" : "1000m");
          if (r.db_mode === "batch") tags.add("batch");
          if (r.db_mode === "async") tags.add("async");
          if (r.db_mode === "tls" || r.net === "loopback-tls") tags.add("TLS");
          if (r.net === "wan-cf") tags.add("WAN-CI");
        });
        return `<td class="mono">${escHtml([...tags].join(", "))}</td>`;
      }).join("");
      return `<tr><td><strong>${escHtml(st.short)}</strong></td>${cells}</tr>`;
    }).join("");

    // Winners table (Loopback 1000m)
    const lb1000 = RUNS.filter(
      (r) => r.net === "loopback" && r.cpu_limit === "1000m" &&
        !(r.stack === "java-spring" && !r.warm && RUNS.some((w) => w.stack === "java-spring" && w.db === r.db && w.warm && w.scenario === r.scenario))
    );
    const shortTag = (r) => `${STACK_MAP[r.stack]?.short || r.stack} (${r.db}${r.db_mode !== "durable" ? "-" + r.db_mode : ""})`;
    document.querySelector("#summary-winners-table tbody").innerHTML = SCENARIOS.map((sc) => {
      const list = lb1000.filter((r) => r.scenario === sc.id);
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

    // Flat DB & Stack pros/cons rows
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
      const sample = RUNS.find((r) => r.stack === s.id && r.net === "loopback" && r.cpu_limit === "1000m" && r.db_mode === "durable" && r.scenario === "crud_read" && (s.id !== "java-spring" || r.warm));
      const ram = sample ? `RAM anon ${fmtNum(sample.api_mem_anon_mb, 1)} MB (${sample.db})` : "";
      return `<div class="compare-row">
        <div>
          <div class="compare-name"><span class="dot" style="background:${s.color}"></span>${escHtml(s.name)}</div>
          <div class="compare-sub">${escHtml(s.runtime)}${ram ? " · " + escHtml(ram) : ""}</div>
        </div>
        <div class="compare-col pros"><ul>${s.pros.map((p) => `<li>${escHtml(p)}</li>`).join("")}</ul></div>
        <div class="compare-col cons"><ul>${s.cons.map((c) => `<li>${escHtml(c)}</li>`).join("")}</ul></div>
      </div>`;
    }).join("");

    // Flat caveat rows
    document.getElementById("caveats-list").innerHTML = DATA.caveats
      .map(
        (c) => `<div class="caveat-row">
          <span class="sev sev-${escHtml(c.severity)}">${escHtml(c.severity)}</span>
          <div class="caveat-body">
            <span class="caveat-title">${escHtml(c.title)}</span>
            <span class="caveat-scope">${escHtml(c.affected)}</span>
            <p class="caveat-text">${escHtml(c.detail)} <span class="caveat-fix">Nota: ${escHtml(c.fix)}</span></p>
          </div>
        </div>`
      )
      .join("");
  }

  // ---------- Presentation Interactive Charts ----------
  const st = {
    c1Scenario: "crud_read",
    c2Scenario: "crud_write",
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
    crud_read: "Em 1.0 vCPU igual, Rust + SQLite (mmap 1GB) lidera com 10.997 RPS (64 µs/req, 4,6 MB anon), seguido por Go + SQLite (7.514). Entre bancos externos, Rust + PG (4.402) e Go + PG (4.287) lideram.",
    fts_search: "Com banco limpo (read-only first), better-sqlite3 em C nativo domina: NestJS (910 RPS) e Express (904 RPS). Postgres (286–340 RPS) e MySQL (292–319 RPS) empatam de perto sob 1000m compartilhado.",
    join_report: "Express + SQLite (893 RPS) e NestJS + SQLite (820 RPS) lideram por 3,3× sobre Postgres 1000m (272 RPS em Rust, 255 em Java warm). MySQL fica em 153–165 RPS e MongoDB ($lookup) cai para 35,2 RPS.",
    csv_export: "Rust + Postgres (4,7 RPS, p50 840 ms) lidera streaming 50k linhas, seguido de Java warm (3,1) e Go (3,0). No SQLite, Express com stmt.iterate() subiu para 2,8 RPS. <span class='warn-line'>MongoDB deu timeout (>20s, 4 erros).</span>",
    crud_write: "Em modo async (equivalente ao SQLite NORMAL), Postgres dispara para 2.482 RPS (Rust) e 2.443 (Go), superando até SQLite Batch TX (2.021 RPS). MySQL async salta 5,74× (243 → 1.392 RPS) ao remover o duplo fsync.",
    tx_orders: "SQLite Batch TX (SAVEPOINT) lidera com 1.728 RPS em Rust (2,15× SQLite normal), seguido por PG async (1.326), Go Batch TX (1.321) e PG durável (1.082). MongoDB com ACID real (Replica Set) ficou em 252 RPS.",
    io_in_tx: "Qualquer SQLite (mesmo 1000m ou Batch TX) trava em ~35–37 RPS sob HTTP 25 ms dentro da transação. Postgres async chega a 800 RPS (22,5×), MySQL async a 709 RPS e PG durável a 574 RPS. MongoDB RS ACID faz 183 RPS.",
    image_upload: "Go + Postgres (316 RPS) e Rust + PG async (309 RPS) lideram gravação de 256 KB + SHA-256 em ARM64; com async/sem fsync por metadado, p99 cai de ~480 ms para ~30–42 ms.",
  };

  function renderChart1() {
    const sc = st.c1Scenario;
    const axis2 = document.getElementById("c1-axis2").value;
    const incAsync = document.getElementById("c1-include-async").checked;
    const inc500 = document.getElementById("c1-include-500m").checked;
    const incCold = document.getElementById("c1-include-cold").checked;

    let rows = RUNS.filter((r) => r.net === "loopback" && r.scenario === sc);
    if (!inc500) rows = rows.filter((r) => r.cpu_limit === "1000m");
    if (!incAsync) rows = rows.filter((r) => r.db_mode === "durable");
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
        flagText: "",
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
    crud_read: "Em 1.0 vCPU igual, SQLite (mmap 1GB) entrega 2,5× mais RPS no Rust (10.997 vs 4.402) e 1,75× no Go (7.514 vs 4.287), com 43–71% menos CPU/req.",
    crud_write: "Comparando durabilidades equivalentes: Postgres async (2.482 RPS) bate tanto SQLite padrão (1.101) quanto SQLite Batch TX (2.021). Mesmo Postgres durável (1.403–1.489) supera SQLite padrão em 1000m.",
    join_report: "SQLite 1000m domina com 893 RPS no Express (3,8× Express+PG) e 673 RPS no Rust (2,5× Rust+PG), sem serialização TCP.",
    fts_search: "Express + SQLite (904 RPS) supera Postgres 1000m (293 RPS) por 3,1×. Em Go (modernc), SQLite (392) ainda vence Postgres (286) por 1,37×.",
    tx_orders: "Com 1000m compartilhado, Postgres durável (1.082 RPS Rust) passa SQLite padrão (802 RPS), mas SQLite Batch TX (SAVEPOINT) vira o jogo com 1.728 RPS (contra 1.326 do PG async).",
    csv_export: "Em Rust, Postgres (4,7 RPS) bate SQLite (0,8 RPS) por quase 6× (canal async do sqlx-sqlite). Em Express, SQLite com stmt.iterate() (2,8 RPS) vence Postgres (1,8 RPS).",
    io_in_tx: "Nem 1000m nem Batch TX salvam o SQLite de I/O na transação (~36 RPS). Postgres durável faz 574 RPS (16×) e Postgres async chega a 800 RPS (22,5×).",
  };

  function renderChart2() {
    const sc = st.c2Scenario;
    const axis2 = document.getElementById("c2-axis2").value;
    const stacks = ["rust-poem", "go-stdlib", "node-express"];
    const hasWriteVariants = ["crud_write", "tx_orders", "io_in_tx"].includes(sc);
    const series = hasWriteVariants
      ? [
          { name: "SQLite 1000m", color: "#5b9cf6", suffix: "_sqlite_loopback_1000m" },
          { name: "SQLite Batch TX", color: "#2563eb", suffix: "_sqlite-batch_loopback_1000m" },
          { name: "PG 1000m durável", color: "#34c78e", suffix: "_postgres_loopback_1000m" },
          { name: "PG 1000m async", color: "#059669", suffix: "_postgres-async_loopback_1000m" },
        ]
      : [
          { name: "SQLite 500m", color: "#7db3fa", suffix: "_sqlite_loopback_500m" },
          { name: "SQLite 1000m", color: "#2d6cdf", suffix: "_sqlite_loopback_1000m" },
          { name: "PG 1000m shared", color: "#34c78e", suffix: "_postgres_loopback_1000m" },
        ];
    const m2 = axis2 ? METRIC_META[axis2] : null;
    const groups = stacks.map((s) => {
      const bars = series.map((sr) => {
        const r = findRun(`${s}${sr.suffix}`, sc);
        if (!r) return null;
        return { series: sr.name, value: r.rps, display: METRIC_META.rps.fmt(r.rps), v2: axis2 ? r[axis2] : null, color: sr.color, ttHtml: runTooltipHtml(r) };
      }).filter(Boolean);
      const rSq = findRun(`${s}_sqlite_loopback_1000m`, sc);
      const rPg = findRun(`${s}_postgres_loopback_1000m`, sc);
      const sub = rSq && rPg && rPg.rps > 0 ? `SQLite/PG: ${fmtNum(rSq.rps / rPg.rps, 2)}×` : "";
      return { label: STACK_MAP[s].short, sublabel: sub, bars };
    });
    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups, seriesLegend: series, y1Label: `RPS (${SCENARIO_MAP[sc].short})`, y1Fmt: METRIC_META.rps.fmt,
      y2Label: m2 ? m2.label : null, y2Fmt: m2 ? m2.fmt : null, width: 940, height: 285,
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
      const isWrite = ["crud_write", "tx_orders", "io_in_tx", "image_upload"].includes(sc);
      const dbs = isWrite
        ? [
            { suffix: "_sqlite_loopback_1000m", name: "SQLite 1k", color: "#5b9cf6" },
            { suffix: "_sqlite-batch_loopback_1000m", name: "SQLite Batch", color: "#2563eb" },
            { suffix: "_postgres_loopback_1000m", name: "PG durável", color: "#34c78e" },
            { suffix: "_postgres-async_loopback_1000m", name: "PG async", color: "#059669" },
            { suffix: "_mysql_loopback_1000m", name: "MySQL durável", color: "#e5a03b" },
            { suffix: "_mysql-async_loopback_1000m", name: "MySQL async", color: "#b45309" },
          ]
        : [
            { suffix: "_sqlite_loopback_1000m", name: "SQLite 1k", color: DB_MAP.sqlite.color },
            { suffix: "_postgres_loopback_1000m", name: "PostgreSQL 17", color: DB_MAP.postgres.color },
            { suffix: "_mysql_loopback_1000m", name: "MySQL 8.4", color: DB_MAP.mysql.color },
          ];
      const groups = ["rust-poem", "go-stdlib"].map((s) => ({
        label: STACK_MAP[s].name,
        sublabel: "",
        bars: dbs.map((db) => {
          const r = findRun(`${s}${db.suffix}`, sc);
          if (!r) return null;
          return { series: db.name, value: r.rps, display: METRIC_META.rps.fmt(r.rps), v2: axis2 ? r[axis2] : null, color: db.color, ttHtml: runTooltipHtml(r) };
        }).filter(Boolean),
      }));
      const usedLegend = dbs.filter((db) => groups.some((g) => g.bars.some((b) => b.series === db.name)));
      const { svg, tooltips } = buildGroupedDualAxisSVG({
        groups, seriesLegend: usedLegend, y1Label: `RPS (${SCENARIO_MAP[sc].short})`, y1Fmt: METRIC_META.rps.fmt,
        y2Label: m2 ? m2.label : null, y2Fmt: m2 ? m2.fmt : null, width: 940, height: 280,
      });
      frame.innerHTML = svg;
      bindTooltips(frame.querySelector("svg"), tooltips);
      cap.innerHTML = isWrite
        ? `Desligando o <code>fsync</code> por commit (equivalente ao SQLite <code>NORMAL</code>), MySQL salta <strong>5,74×</strong> em escrita (243 → 1.392 RPS) e Postgres sobe para <strong>2.482 RPS</strong>. Em <code>tx_orders</code>, SQLite Batch TX (<code>SAVEPOINT</code>) lidera em Rust com 1.728 RPS.`
        : `Em 1.0 vCPU compartilhado, Postgres 17 vence MySQL 8.4 em todos os cenários usando 2–3× menos RAM (~150–250 MB vs ~600–680 MB), enquanto SQLite embarcado domina leitura e join.`;
    } else {
      const runs = [
        findRun("node-express_sqlite_loopback_1000m", sc),
        findRun("node-express_postgres_loopback_1000m", sc),
        findRun("node-express_mysql_loopback_1000m", sc),
        findRun("node-express-mongo_mongodb_loopback_1000m", sc),
      ].filter(Boolean);
      const { svg, tooltips } = buildHorizontalDualAxisSVG({
        items: runs.map((r) => ({
          label: `${DB_MAP[r.db].name} (Express)`,
          v1: r.rps,
          v1Display: r.total_reqs === 0 ? "0 (timeout)" : METRIC_META.rps.fmt(r.rps),
          v2: axis2 ? r[axis2] : null,
          color: DB_MAP[r.db].color,
          flagText: "",
          ttHtml: runTooltipHtml(r),
        })),
        m1Label: `${SCENARIO_MAP[sc].short} (RPS)`,
        m1Fmt: METRIC_META.rps.fmt,
        m2Label: m2 ? m2.label : null,
        m2Fmt: m2 ? m2.fmt : null,
        width: 940,
        rowHeight: 38,
      });
      frame.innerHTML = svg;
      bindTooltips(frame.querySelector("svg"), tooltips);
      cap.innerHTML = `Agora com todos os 4 bancos no <strong>mesmo Express 5 + 1.0 vCPU compartilhado</strong> e MongoDB em Replica Set ACID real: Postgres lidera escrita/TX/I/O-in-TX, SQLite domina leituras/joins/CSV, MySQL surpreende em <code>crud_read</code> (2.770 RPS) e MongoDB fica atrás em todos os cenários relacionais e transacionais.`;
    }
  }

  function renderChart4() {
    const scs = ["crud_read", "fts_search", "join_report", "crud_write", "tx_orders", "io_in_tx"];
    const cfg = {
      "node-sqlite": ["node-express_sqlite_loopback_1000m", "node-nestjs_sqlite_loopback_1000m", "Express (47 MB)", "NestJS (144 MB)", "#84cc46", "#e066a6", "No SQLite 1000m, NestJS + TypeORM custa -39% em crud_read e -33% em crud_write (3× mais RAM), mas empata em FTS (910 vs 904) e tx_orders (818 vs 830)."],
      "node-pg": ["node-express_postgres_loopback_1000m", "node-nestjs_postgres_loopback_1000m", "Express (79 MB)", "NestJS (162 MB)", "#84cc46", "#e066a6", "No Postgres 1000m, o custo do NestJS aparece forte no CRUD simples (-34% read, -57% write), mas desaparece em FTS, join, tx_orders e io_in_tx."],
      "go-sqlite": ["go-stdlib_sqlite_loopback_1000m", "go-gin_sqlite_loopback_1000m", "Go net/http", "Go Gin", "#45b3e8", "#26c0d3", "Em banco limpo, empate absoluto em FTS (392,3 vs 392,1 RPS = 0,05%) e dentro de 1–7% nos demais cenários — a anomalia antiga de -34,7% era estado sujo pós crud_write."],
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
      y1Label: "RPS (1000m)", y1Fmt: METRIC_META.rps.fmt, width: 540, height: 265,
    });
    const frame = document.getElementById("chart-frameworks");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);
    document.getElementById("c4-analysis").innerHTML = cfg[6];
  }

  function renderChart5() {
    const mode = st.c5Db;
    const frame = document.getElementById("chart-java-warm");
    if (mode === "postgres") {
      const scs = ["crud_read", "fts_search", "join_report", "crud_write", "tx_orders", "io_in_tx"];
      const groups = scs.map((sc) => {
        const rc = findRun("java-spring_postgres_loopback_1000m", sc);
        const rw = findRun("java-spring_postgres_loopback_1000m_warm", sc);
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
        y1Label: "RPS (Java PG 1000m)", y1Fmt: METRIC_META.rps.fmt, width: 540, height: 265,
      });
      frame.innerHTML = svg;
      bindTooltips(frame.querySelector("svg"), tooltips);
      document.getElementById("c5-analysis").innerHTML = "Mesmo em 1000m, o C2 JIT salta 2,38× em <code>crud_read</code> (430 → 1.021 RPS) e 1,54× em <code>join_report</code> (166 → 255 RPS via JdbcTemplate, superando Go e Express).";
    } else {
      const scs = ["crud_read", "fts_search", "join_report", "crud_write", "tx_orders", "io_in_tx"];
      const groups = scs.map((sc) => {
        const r5 = findRun("rust-poem_sqlite_loopback_500m", sc);
        const r1 = findRun("rust-poem_sqlite_loopback_1000m", sc);
        return {
          label: SCENARIO_MAP[sc].short,
          sublabel: r5 && r1 ? `${fmtNum(r1.rps / r5.rps, 2)}×` : "",
          bars: [
            { series: "500m", value: r5?.rps || 0, display: fmtNum(r5?.rps || 0, r5?.rps >= 100 ? 0 : 1), color: "#7db3fa", ttHtml: r5 ? runTooltipHtml(r5) : "" },
            { series: "1000m", value: r1?.rps || 0, display: fmtNum(r1?.rps || 0, r1?.rps >= 100 ? 0 : 1), color: "#2d6cdf", ttHtml: r1 ? runTooltipHtml(r1) : "" },
          ],
        };
      });
      const { svg, tooltips } = buildGroupedDualAxisSVG({
        groups, seriesLegend: [{ name: "SQLite 500m", color: "#7db3fa" }, { name: "SQLite 1000m", color: "#2d6cdf" }],
        y1Label: "RPS (Rust SQLite)", y1Fmt: METRIC_META.rps.fmt, width: 540, height: 265,
      });
      frame.innerHTML = svg;
      bindTooltips(frame.querySelector("svg"), tooltips);
      document.getElementById("c5-analysis").innerHTML = "Dobrar CPU de 500m para 1000m quase dobra leituras/joins/FTS (1,53–1,95×), mas dá <strong>ganho zero</strong> em escrita WAL (1.090 → 1.101), TX (790 → 802) e <code>io_in_tx</code> (35,2 → 35,6).";
    }
  }

  function renderChart6() {
    const sc = document.getElementById("c6-scenario").value;
    const show2 = document.getElementById("c6-axis2").checked;
    const targets = [
      ["rust-poem_sqlite", "Rust SQLite (1k)"],
      ["go-stdlib_postgres", "Go PG (1k)"],
    ];
    const nets = [
      { id: "loopback", name: "Loopback (<1ms)", color: "#5b9cf6" },
      { id: "wan-cf", name: "WAN Cloudflare (GitHub CI ~200ms)", color: "#e5a03b" },
    ];
    const groups = targets.map(([k, name]) => ({
      label: name,
      sublabel: "",
      bars: nets.map((n) => {
        const r = findRun(`${k}_${n.id}_1000m`, sc);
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
      crud_read: "Rodando loadgen no GitHub Actions via Cloudflare (~200 ms RTT), a concorrência 32 limita ambas as stacks em ~137–144 RPS (usando apenas 0,04–0,06 cores na origem).",
      csv_export: "Com <code>Cache-Control: private, no-store</code> (<code>cf-cache-status: BYPASS</code>), o CSV bate de verdade na origem: Go + PG entrega <strong>2,2 RPS</strong> vs 0,9 RPS do Rust + SQLite.",
      io_in_tx: "Mesmo com ~200 ms de RTT na WAN, SQLite segue travado no lock global em <strong>33,8 RPS</strong> (p50 644 ms) enquanto Go + Postgres entrega <strong>107,8 RPS</strong> (3,2× mais).",
      image_upload: "Upload de 256 KB pela WAN estabiliza em 16–23 RPS (~4–6 MB/s) limitado pelo RTT + TLS da Cloudflare.",
    };
    document.getElementById("c6-analysis").innerHTML = notes[sc] || "Sobre ~200 ms de RTT via Cloudflare, o gargalo migra do servidor para a latência de rede, exceto em <code>csv_export</code> e <code>io_in_tx</code>.";
  }

  function renderChart7() {
    const show2 = document.getElementById("c7-axis2").checked;
    const scs = ["crud_read", "fts_search", "join_report", "csv_export", "crud_write", "tx_orders"];
    const groups = scs.map((sc) => {
      const rp = findRun("go-stdlib_postgres_loopback_1000m", sc);
      const rt = findRun("go-stdlib_postgres-tls_loopback_1000m", sc);
      const dr = ((rt.rps - rp.rps) / rp.rps) * 100;
      const dc = ((rt.total_cpu_us_per_req - rp.total_cpu_us_per_req) / rp.total_cpu_us_per_req) * 100;
      return {
        label: SCENARIO_MAP[sc].short,
        sublabel: `${fmtNum(dr, 1)}%`,
        bars: [
          { series: "Plain", value: rp.rps, display: fmtNum(rp.rps, rp.rps >= 100 ? 0 : 1), color: "#34c78e", ttHtml: runTooltipHtml(rp) },
          { series: "TLS", value: rt.rps, display: fmtNum(rt.rps, rt.rps >= 100 ? 0 : 1), color: "#45b3e8", v2: show2 ? dc : null, ttHtml: runTooltipHtml(rt, [["Delta RPS", `${fmtNum(dr, 1)}%`], ["Delta CPU", `${dc >= 0 ? "+" : ""}${fmtNum(dc, 1)}%`]]) },
        ],
      };
    });
    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups, seriesLegend: [{ name: "Plain (disable)", color: "#34c78e" }, { name: "TLS (require)", color: "#45b3e8" }],
      y1Label: "RPS (Go + PG 1000m)", y1Fmt: METRIC_META.rps.fmt,
      y2Label: show2 ? "Delta CPU (%)" : null, y2Fmt: show2 ? (v) => `${v >= 0 ? "+" : ""}${fmtNum(v, 0)}%` : null, width: 540, height: 265,
    });
    const frame = document.getElementById("chart-tls");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);
    document.getElementById("c7-analysis").innerHTML = "Em 1000m ARM64 com pool persistente, AES-GCM custou -18,4% em leitura (+22,9% CPU/req) e -15,5% em transações (+23,4% CPU/req), com impacto pequeno em join (-3,6%) e escrita (-8,1%).";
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
    ["exp-scenario", "exp-net", "exp-cpu", "exp-metric1", "exp-metric2", "exp-sort", "exp-hide-cold", "exp-hide-async", "exp-scatter-x", "exp-scatter-y", "exp-scatter-log"]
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
    const hideAsync = document.getElementById("exp-hide-async").checked;

    let rows = RUNS.filter((r) => r.scenario === sc && expDbs.has(r.db));
    if (net !== "all") rows = rows.filter((r) => r.net === net);
    if (cpu !== "all") rows = rows.filter((r) => r.cpu_limit === cpu);
    if (hideCold) rows = rows.filter((r) => !r.flags.includes("jvm_cold"));
    if (hideAsync) rows = rows.filter((r) => r.db_mode !== "async" && r.db_mode !== "batch");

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

  // ---------- Tabs, Print & Boot ----------
  function initTabs() {
    const btns = Array.from(document.querySelectorAll(".tab-btn"));
    const ind = document.querySelector(".tab-indicator");
    let currentTab = "apresentacao";
    const place = (b) => { if (!ind || !b) return; ind.style.width = b.offsetWidth + "px"; ind.style.transform = `translateX(${b.offsetLeft}px)`; };
    const activate = (id) => {
      currentTab = id;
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
    return { activate, getActive: () => currentTab };
  }

  function renderPresentationCharts() {
    renderChart1();
    renderChart2();
    renderChart3();
    renderChart4();
    renderChart5();
    renderChart6();
    renderChart7();
  }

  function printPresentation(tabs) {
    hideTooltip();
    const prevTab = tabs.getActive();
    if (prevTab !== "apresentacao") {
      tabs.activate("apresentacao");
      window.addEventListener("afterprint", () => tabs.activate(prevTab), { once: true });
    }
    renderPresentationCharts();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  }

  function init() {
    const tabs = initTabs();
    renderStaticSections();

    makePills("c1-scenarios", SCENARIOS.map((s) => ({ id: s.id, label: s.short })), st.c1Scenario, (id) => { st.c1Scenario = id; renderChart1(); });
    ["c1-axis2", "c1-include-async", "c1-include-500m", "c1-include-cold"].forEach((id) => document.getElementById(id).addEventListener("change", renderChart1));

    makePills("c2-scenarios", [
      { id: "crud_read", label: "CRUD Read" }, { id: "crud_write", label: "CRUD Write" }, { id: "join_report", label: "Join 4x" },
      { id: "fts_search", label: "FTS Search" }, { id: "tx_orders", label: "TX Orders" }, { id: "csv_export", label: "CSV 50k" }, { id: "io_in_tx", label: "I/O in TX" },
    ], st.c2Scenario, (id) => { st.c2Scenario = id; renderChart2(); });
    document.getElementById("c2-axis2").addEventListener("change", renderChart2);

    document.querySelectorAll("#c3-mode .seg-btn").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll("#c3-mode .seg-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      st.c3Mode = b.getAttribute("data-mode");
      renderChart3();
    }));
    makePills("c3-scenarios", SCENARIOS.map((s) => ({ id: s.id, label: s.short })), st.c3Scenario, (id) => { st.c3Scenario = id; renderChart3(); });
    document.getElementById("c3-axis2").addEventListener("change", renderChart3);

    document.querySelectorAll("#c4-pair .seg-btn").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll("#c4-pair .seg-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      st.c4Pair = b.getAttribute("data-pair");
      renderChart4();
    }));

    document.querySelectorAll("#c5-db .seg-btn").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll("#c5-db .seg-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      st.c5Db = b.getAttribute("data-db");
      renderChart5();
    }));

    document.getElementById("c6-scenario").addEventListener("change", renderChart6);
    document.getElementById("c6-axis2").addEventListener("change", renderChart6);
    document.getElementById("c7-axis2").addEventListener("change", renderChart7);

    renderPresentationCharts();

    initExplorer();
    initDataTab();
    document.getElementById("tab-data-count").textContent = String(RUNS.length);

    document.getElementById("btn-download-data").addEventListener("click", () => downloadBlob(JSON.stringify(DATA, null, 2), "manybench-dados.json", "application/json;charset=utf-8"));
    document.getElementById("btn-download-presentation").addEventListener("click", () => printPresentation(tabs));
  }

  document.addEventListener("DOMContentLoaded", init);
})();
