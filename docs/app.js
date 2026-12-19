(() => {
  "use strict";

  const DATA = window.MANYBENCH_DATA;
  if (!DATA) {
    console.error("MANYBENCH_DATA não encontrado.");
    return;
  }

  const RUNS = DATA.runs;
  const SCENARIOS = DATA.scenarios;
  const DBS = DATA.databases;
  const STACKS = DATA.stacks;
  const NETWORKS = DATA.networks;

  const SCENARIO_MAP = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));
  const DB_MAP = Object.fromEntries(DBS.map((d) => [d.id, d]));
  const STACK_MAP = Object.fromEntries(STACKS.map((s) => [s.id, s]));
  const NET_MAP = Object.fromEntries(NETWORKS.map((n) => [n.id, n]));

  const METRIC_META = {
    rps: { label: "Vazão (RPS)", unit: "RPS", fmt: (v) => fmtNum(v, v >= 100 ? 0 : v >= 10 ? 1 : 2) },
    p50_ms: { label: "Latência p50 (ms)", unit: "ms", fmt: (v) => fmtNum(v, v >= 100 ? 0 : 1) + " ms" },
    p95_ms: { label: "Latência p95 (ms)", unit: "ms", fmt: (v) => fmtNum(v, v >= 100 ? 0 : 1) + " ms" },
    p99_ms: { label: "Latência p99 (ms)", unit: "ms", fmt: (v) => fmtNum(v, v >= 100 ? 0 : 1) + " ms" },
    total_cpu_us_per_req: { label: "CPU total (µs/req)", unit: "µs", fmt: (v) => fmtCpuUs(v) },
    api_cores: { label: "CPU API (cores)", unit: "cores", fmt: (v) => fmtNum(v, 3) },
    db_cores: { label: "CPU DB (cores)", unit: "cores", fmt: (v) => fmtNum(v, 3) },
    api_mem_cur_mb: { label: "RAM API atual (MB)", unit: "MB", fmt: (v) => fmtNum(v, 1) + " MB" },
    api_mem_peak_mb: { label: "RAM API pico (MB)", unit: "MB", fmt: (v) => fmtNum(v, 1) + " MB" },
    db_mem_cur_mb: { label: "RAM DB atual (MB)", unit: "MB", fmt: (v) => fmtNum(v, 0) + " MB" },
    mb_per_sec: { label: "Transferência (MB/s)", unit: "MB/s", fmt: (v) => fmtNum(v, 2) + " MB/s" },
    api_throttled_pct: { label: "Throttling API (%)", unit: "%", fmt: (v) => fmtNum(v, 1) + "%" },
    vm_cpu_pct: { label: "CPU da VM (%)", unit: "%", fmt: (v) => fmtNum(v, 1) + "%" },
  };

  const FLAG_LABELS = {
    timeout_zero_reqs: { text: "timeout (>20s)", danger: true, desc: "Nenhuma requisição concluiu na janela de 20s; loadgen registrou 0 erros por cancelamento de contexto." },
    cdn_cached: { text: "cache CDN", danger: false, desc: "Cloudflare Edge fez cache automático da rota .csv (sem Cache-Control: no-store); não mede a origem." },
    jvm_cold: { text: "JVM fria", danger: false, desc: "Medição antes do compilador C2 JIT aquecer sob 0.5 vCPU (vazão 3×–5,4× menor que em regime quente)." },
    no_acid_tx: { text: "sem ACID", danger: true, desc: "MongoDB rodou em modo standalone (sem Replica Set): usou compensação manual em vez de transação ACID multi-documento." },
    window_diluted: { text: "janela +25%", danger: false, desc: "Janela cgroup (window_sec) ficou >25% maior que duration_sec devido ao overhead SSH, diluindo avg_cores e vm_cpu_pct." },
    page_cache_mem_peak: { text: "peak=page cache", danger: false, desc: "memory.peak acumulou page cache de uploads até o limite do container; use mem_current_mb para RAM real." },
    fts_state_drift: { text: "drift FTS", danger: false, desc: "crud_write anterior sobrescreveu produtos na mesma instância do Postgres, reduzindo matches e acelerando FTS artificialmente." },
    fts_anomaly: { text: "anomalia FTS", danger: false, desc: "Queda de -34,7% vs go-stdlib com SQL e driver idênticos; marcado para reteste em banco limpo." },
  };

  // ---------- Helpers ----------
  function fmtNum(v, dec = 1) {
    if (v === null || v === undefined || Number.isNaN(v)) return "N/A";
    return Number(v).toLocaleString("pt-BR", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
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
    const db = DB_MAP[r.db]?.name.replace(" (WAL)", "").replace(" (Bônus)", "") || r.db;
    const extras = [];
    if (r.cpu_limit === "1000m") extras.push("1000m");
    if (r.net === "loopback-tls") extras.push("TLS");
    if (r.net === "tailscale") extras.push("Tailscale");
    if (r.net === "wan-cf") extras.push("WAN-CF");
    if (r.stack === "java-spring") extras.push(r.warm ? "warm" : "frio");
    return `${st} · ${db}${extras.length ? " (" + extras.join(", ") + ")" : ""}`;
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

  // ---------- Tooltip ----------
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

  function bindTooltips(svgEl, itemsByKey) {
    svgEl.querySelectorAll("[data-tt]").forEach((el) => {
      const key = el.getAttribute("data-tt");
      const html = itemsByKey[key];
      if (!html) return;
      el.addEventListener("mouseenter", (e) => showTooltip(e, html));
      el.addEventListener("mousemove", (e) => showTooltip(e, html));
      el.addEventListener("mouseleave", hideTooltip);
    });
  }

  // ---------- SVG Chart Primitives ----------
  // 1. Horizontal bar chart with optional animated 2nd axis on top
  function buildHorizontalDualAxisSVG({
    items, // [{ id, label, sublabel, v1, v2, color, flagText, ttHtml }]
    m1Label,
    m1Fmt,
    m2Label = null,
    m2Fmt = null,
    width = 920,
    rowHeight = 32,
  }) {
    if (!items.length) {
      return { svg: `<p class="muted" style="padding:18px 0">Nenhum dado para os filtros selecionados.</p>`, tooltips: {} };
    }
    const has2 = Boolean(m2Label && items.some((it) => it.v2 !== null && it.v2 !== undefined && !Number.isNaN(it.v2)));
    const padL = 225;
    const padR = 96;
    const padT = has2 ? 48 : 22;
    const padB = 34;
    const chartW = width - padL - padR;
    const chartH = items.length * rowHeight;
    const height = padT + chartH + padB;

    const max1 = niceMax(Math.max(...items.map((d) => Math.max(0, d.v1 || 0)), 0.1));
    const max2 = has2 ? niceMax(Math.max(...items.map((d) => (d.v2 != null ? Math.max(0, d.v2) : 0)), 0.1)) : 1;

    const x1 = (v) => padL + (Math.max(0, v || 0) / max1) * chartW;
    const x2 = (v) => padL + (Math.max(0, v || 0) / max2) * chartW;

    const ticks = 4;
    let gridLines = "";
    let bottomTicks = "";
    let topAxis = "";

    for (let i = 0; i <= ticks; i++) {
      const ratio = i / ticks;
      const gx = padL + ratio * chartW;
      gridLines += `<line class="svg-grid" x1="${gx}" y1="${padT}" x2="${gx}" y2="${padT + chartH}" />`;
      bottomTicks += `<text class="svg-tick" x="${gx}" y="${padT + chartH + 17}" text-anchor="middle">${escHtml(m1Fmt(max1 * ratio))}</text>`;
      if (has2) {
        topAxis += `<text class="svg-tick" x="${gx}" y="${padT - 10}" text-anchor="middle" style="fill:var(--axis2)">${escHtml(m2Fmt(max2 * ratio))}</text>`;
      }
    }

    if (has2) {
      topAxis = `<g class="svg-axis2-group">
        <line x1="${padL}" y1="${padT - 1}" x2="${padL + chartW}" y2="${padT - 1}" stroke="var(--axis2)" stroke-opacity="0.55" stroke-width="1" />
        <text x="${padL + chartW}" y="14" text-anchor="end" style="fill:var(--axis2);font-size:11px;font-weight:600">Eixo 2: ${escHtml(m2Label)}</text>
        ${topAxis}
      </g>`;
    }

    let bars = "";
    const linePts = [];
    const tooltips = {};

    items.forEach((it, idx) => {
      const cy = padT + idx * rowHeight + rowHeight / 2;
      const barH = Math.max(14, rowHeight - 13);
      const by = cy - barH / 2;
      const bw = Math.max(it.v1 > 0 ? 2 : 0, x1(it.v1) - padL);
      const ttKey = `h_${idx}`;
      tooltips[ttKey] = it.ttHtml;

      bars += `<g data-tt="${ttKey}">
        <rect x="${padL}" y="${by}" width="${chartW}" height="${barH}" fill="transparent" />
        <text class="svg-label" x="${padL - 10}" y="${cy + 4}" text-anchor="end">${escHtml(it.label)}</text>
        <rect class="svg-bar" x="${padL}" y="${by}" width="${bw.toFixed(1)}" height="${barH}" rx="3" fill="${it.color}" fill-opacity="0.88" />
        <text class="svg-tick" x="${(padL + bw + 7).toFixed(1)}" y="${cy + 4}" style="fill:var(--text)">${escHtml(it.v1Display ?? m1Fmt(it.v1))}${it.flagText ? " " + escHtml(it.flagText) : ""}</text>
      </g>`;

      if (has2 && it.v2 !== null && it.v2 !== undefined && !Number.isNaN(it.v2)) {
        const px = x2(it.v2);
        linePts.push({ x: px, y: cy, ttKey, val: it.v2 });
      }
    });

    let axis2Overlay = "";
    if (has2 && linePts.length) {
      const dPath = linePts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      const dots = linePts
        .map(
          (p) =>
            `<circle class="svg-dot" data-tt="${p.ttKey}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="var(--axis2)" stroke="var(--surface)" stroke-width="1.8" />`
        )
        .join("");
      axis2Overlay = `<g class="svg-axis2-group">
        <path d="${dPath}" fill="none" stroke="var(--axis2)" stroke-width="1.6" stroke-opacity="0.7" />
        ${dots}
      </g>`;
    }

    const svg = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escHtml(m1Label)}">
      ${gridLines}
      <line class="svg-axis-line" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" />
      <line class="svg-axis-line" x1="${padL}" y1="${padT + chartH}" x2="${padL + chartW}" y2="${padT + chartH}" />
      ${topAxis}
      ${bars}
      ${axis2Overlay}
      ${bottomTicks}
      <text class="svg-sublabel" x="${padL + chartW}" y="${height - 3}" text-anchor="end">${escHtml(m1Label)}</text>
    </svg>`;

    return { svg, tooltips };
  }

  // 2. Vertical grouped bar chart with optional animated right Y-axis
  function buildGroupedDualAxisSVG({
    groups, // [{ label, sublabel, bars: [{ series, value, color, display, v2, ttHtml }] }]
    seriesLegend, // [{ name, color }]
    y1Label,
    y1Fmt,
    y2Label = null,
    y2Fmt = null,
    width = 680,
    height = 300,
  }) {
    if (!groups.length) {
      return { svg: `<p class="muted" style="padding:18px 0">Sem dados.</p>`, tooltips: {} };
    }
    const allBars = groups.flatMap((g) => g.bars);
    const has2 = Boolean(y2Label && allBars.some((b) => b.v2 !== null && b.v2 !== undefined && !Number.isNaN(b.v2)));
    const padL = 62;
    const padR = has2 ? 72 : 20;
    const padT = 56;
    const padB = 54;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;

    const max1 = niceMax(Math.max(...allBars.map((b) => Math.max(0, b.value || 0)), 0.1));
    const vals2 = allBars.filter((b) => b.v2 != null && !Number.isNaN(b.v2)).map((b) => b.v2);
    const min2 = vals2.length ? Math.min(0, ...vals2) : 0;
    const max2 = vals2.length ? niceMax(Math.max(...vals2.map((v) => Math.abs(v)), 0.1)) : 1;

    const y1 = (v) => padT + chartH - (Math.max(0, v || 0) / max1) * chartH;
    const y2 = (v) => {
      const span = max2 - min2 || 1;
      return padT + chartH - ((v - min2) / span) * chartH;
    };

    const ticks = 4;
    let grid = "";
    let leftTicks = "";
    let rightAxis = "";

    for (let i = 0; i <= ticks; i++) {
      const r = i / ticks;
      const gy = padT + chartH - r * chartH;
      grid += `<line class="svg-grid" x1="${padL}" y1="${gy}" x2="${padL + chartW}" y2="${gy}" />`;
      leftTicks += `<text class="svg-tick" x="${padL - 8}" y="${gy + 4}" text-anchor="end">${escHtml(y1Fmt(max1 * r))}</text>`;
      if (has2) {
        const v2Tick = min2 + (max2 - min2) * r;
        rightAxis += `<text class="svg-tick" x="${padL + chartW + 8}" y="${gy + 4}" text-anchor="start" style="fill:var(--axis2)">${escHtml(y2Fmt(v2Tick))}</text>`;
      }
    }

    if (has2) {
      rightAxis = `<g class="svg-axis2-group">
        <line x1="${padL + chartW}" y1="${padT}" x2="${padL + chartW}" y2="${padT + chartH}" stroke="var(--axis2)" stroke-opacity="0.55" />
        <text x="${padL + chartW}" y="${padT - 12}" text-anchor="end" style="fill:var(--axis2);font-size:11px;font-weight:600">${escHtml(y2Label)}</text>
        ${rightAxis}
      </g>`;
    }

    let legendSvg = "";
    let lx = padL;
    seriesLegend.forEach((s) => {
      legendSvg += `<rect x="${lx}" y="6" width="10" height="10" rx="2" fill="${s.color}" />
        <text x="${lx + 14}" y="15" class="svg-sublabel" style="fill:var(--text-muted)">${escHtml(s.name)}</text>`;
      lx += 14 + s.name.length * 6.4 + 14;
    });

    const groupSlot = chartW / groups.length;
    const groupInnerW = Math.min(groupSlot * 0.76, 150);
    let barsSvg = "";
    let dotsSvg = "";
    const tooltips = {};
    let idxCounter = 0;

    groups.forEach((g, gi) => {
      const gxCenter = padL + gi * groupSlot + groupSlot / 2;
      const gxStart = gxCenter - groupInnerW / 2;
      const bw = Math.max(10, (groupInnerW - (g.bars.length - 1) * 5) / Math.max(1, g.bars.length));

      barsSvg += `<text class="svg-label" x="${gxCenter.toFixed(1)}" y="${padT + chartH + 20}" text-anchor="middle">${escHtml(g.label)}</text>`;
      if (g.sublabel) {
        barsSvg += `<text class="svg-sublabel" x="${gxCenter.toFixed(1)}" y="${padT + chartH + 35}" text-anchor="middle">${escHtml(g.sublabel)}</text>`;
      }

      g.bars.forEach((b, bi) => {
        const bx = gxStart + bi * (bw + 5);
        const by = y1(b.value);
        const bh = Math.max(b.value > 0 ? 2 : 0, padT + chartH - by);
        const ttKey = `g_${idxCounter++}`;
        tooltips[ttKey] = b.ttHtml;

        barsSvg += `<g data-tt="${ttKey}">
          <rect class="svg-bar" x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${b.color}" fill-opacity="0.88" />
          <text class="svg-sublabel" x="${(bx + bw / 2).toFixed(1)}" y="${Math.max(padT + 10, by - 5).toFixed(1)}" text-anchor="middle" style="fill:var(--text)">${escHtml(b.display ?? y1Fmt(b.value))}</text>
        </g>`;

        if (has2 && b.v2 !== null && b.v2 !== undefined && !Number.isNaN(b.v2)) {
          const cx = bx + bw / 2;
          const cy = y2(b.v2);
          dotsSvg += `<circle class="svg-dot" data-tt="${ttKey}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="var(--axis2)" stroke="var(--surface)" stroke-width="1.8" />`;
        }
      });
    });

    const axis2Overlay = has2 && dotsSvg ? `<g class="svg-axis2-group">${dotsSvg}</g>` : "";

    const svg = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escHtml(y1Label)}">
      ${legendSvg}
      ${grid}
      <line class="svg-axis-line" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" />
      <line class="svg-axis-line" x1="${padL}" y1="${padT + chartH}" x2="${padL + chartW}" y2="${padT + chartH}" />
      ${leftTicks}
      ${rightAxis}
      ${barsSvg}
      ${axis2Overlay}
      <text class="svg-sublabel" x="6" y="${padT - 12}" style="fill:var(--text-faint)">${escHtml(y1Label)}</text>
    </svg>`;

    return { svg, tooltips };
  }

  // 3. Scatter plot (Trade-off X vs Y)
  function buildScatterSVG({ points, xLabel, yLabel, xFmt, yFmt, logX = false, width = 920, height = 340 }) {
    const valid = points.filter((p) => p.x != null && p.y != null && !Number.isNaN(p.x) && !Number.isNaN(p.y) && (!logX || p.x > 0));
    if (!valid.length) {
      return { svg: `<p class="muted" style="padding:18px 0">Nenhum ponto válido para este cruzamento.</p>`, tooltips: {} };
    }
    const padL = 72;
    const padR = 28;
    const padT = 24;
    const padB = 46;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;

    const maxX = niceMax(Math.max(...valid.map((p) => p.x), 0.1));
    const minX = logX ? Math.max(0.1, Math.min(...valid.map((p) => p.x)) * 0.7) : 0;
    const maxY = niceMax(Math.max(...valid.map((p) => p.y), 0.1));

    const sx = (v) => {
      if (logX) {
        const a = Math.log10(minX);
        const b = Math.log10(maxX);
        return padL + ((Math.log10(v) - a) / Math.max(0.01, b - a)) * chartW;
      }
      return padL + (v / maxX) * chartW;
    };
    const sy = (v) => padT + chartH - (v / maxY) * chartH;

    let grid = "";
    let xTicks = "";
    let yTicks = "";
    const steps = 4;

    for (let i = 0; i <= steps; i++) {
      const r = i / steps;
      const gy = padT + chartH - r * chartH;
      grid += `<line class="svg-grid" x1="${padL}" y1="${gy}" x2="${padL + chartW}" y2="${gy}" />`;
      yTicks += `<text class="svg-tick" x="${padL - 8}" y="${gy + 4}" text-anchor="end">${escHtml(yFmt(maxY * r))}</text>`;

      const gx = padL + r * chartW;
      grid += `<line class="svg-grid" x1="${gx}" y1="${padT}" x2="${gx}" y2="${padT + chartH}" />`;
      const xv = logX ? Math.pow(10, Math.log10(minX) + r * (Math.log10(maxX) - Math.log10(minX))) : maxX * r;
      xTicks += `<text class="svg-tick" x="${gx}" y="${padT + chartH + 18}" text-anchor="middle">${escHtml(xFmt(xv))}</text>`;
    }

    let dots = "";
    const tooltips = {};
    const placedBoxes = [];
    // Prioritize labeling top-Y and extreme-X points first so key outliers always get clean labels
    const indexed = valid.map((p, idx) => ({ p, idx, cx: sx(p.x), cy: sy(p.y) }));
    const labelOrder = [...indexed].sort((a, b) => a.cy - b.cy);
    const labelPlacements = new Map();

    labelOrder.forEach(({ p, idx, cx, cy }) => {
      const estW = Math.min(150, p.shortLabel.length * 6.2 + 6);
      const estH = 13;
      const flipLeft = cx + 9 + estW > padL + chartW;
      const candidates = flipLeft
        ? [
            { x: cx - 9, y: cy + 3.5, anchor: "end", bx: cx - 9 - estW, by: cy - 8 },
            { x: cx - 9, y: cy - 8, anchor: "end", bx: cx - 9 - estW, by: cy - 19 },
            { x: cx - 9, y: cy + 16, anchor: "end", bx: cx - 9 - estW, by: cy + 5 },
          ]
        : [
            { x: cx + 9, y: cy + 3.5, anchor: "start", bx: cx + 9, by: cy - 8 },
            { x: cx + 9, y: cy - 8, anchor: "start", bx: cx + 9, by: cy - 19 },
            { x: cx + 9, y: cy + 16, anchor: "start", bx: cx + 9, by: cy + 5 },
          ];
      for (const c of candidates) {
        if (c.by < padT - 4 || c.by + estH > padT + chartH + 4) continue;
        const collides = placedBoxes.some(
          (b) => !(c.bx + estW + 4 < b.x || c.bx > b.x + b.w + 4 || c.by + estH < b.y || c.by > b.y + b.h)
        );
        if (!collides) {
          placedBoxes.push({ x: c.bx, y: c.by, w: estW, h: estH });
          labelPlacements.set(idx, c);
          break;
        }
      }
    });

    indexed.forEach(({ p, idx, cx, cy }) => {
      const ttKey = `sc_${idx}`;
      tooltips[ttKey] = p.ttHtml;
      const lp = labelPlacements.get(idx);
      const lbl = lp
        ? `<text class="svg-sublabel" x="${lp.x.toFixed(1)}" y="${lp.y.toFixed(1)}" text-anchor="${lp.anchor}" style="fill:var(--text-muted)">${escHtml(p.shortLabel)}</text>`
        : "";
      dots += `<g data-tt="${ttKey}">
        <circle class="svg-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.5" fill="${p.color}" fill-opacity="0.88" stroke="var(--surface)" stroke-width="1.5" />
        ${lbl}
      </g>`;
    });

    const svg = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escHtml(xLabel)} vs ${escHtml(yLabel)}">
      ${grid}
      <line class="svg-axis-line" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" />
      <line class="svg-axis-line" x1="${padL}" y1="${padT + chartH}" x2="${padL + chartW}" y2="${padT + chartH}" />
      ${xTicks}
      ${yTicks}
      ${dots}
      <text class="svg-sublabel" x="${padL + chartW}" y="${height - 4}" text-anchor="end">${escHtml(xLabel)}${logX ? " (escala log)" : ""}</text>
      <text class="svg-sublabel" x="6" y="14">${escHtml(yLabel)}</text>
    </svg>`;

    return { svg, tooltips };
  }

  function runTooltipHtml(r, extraLines = []) {
    const flagNote = r.flags.length
      ? `<div style="margin-top:5px;color:var(--warn);font-size:11.5px">Nota: ${r.flags.map((f) => FLAG_LABELS[f]?.text || f).join(", ")}</div>`
      : "";
    const rows = [
      ["RPS", r.total_reqs === 0 ? "0 (timeout)" : fmtNum(r.rps, r.rps >= 100 ? 1 : 2)],
      ["p50 / p99", r.total_reqs === 0 ? "timeout" : `${fmtNum(r.p50_ms, 1)} / ${fmtNum(r.p99_ms, 1)} ms`],
      ["CPU total/req", r.total_cpu_us_per_req == null ? "N/A" : fmtCpuUs(r.total_cpu_us_per_req)],
      ["API / DB cores", `${fmtNum(r.api_cores, 3)} / ${fmtNum(r.db_cores, 3)}`],
      ["RAM API atual", `${fmtNum(r.api_mem_cur_mb, 1)} MB`],
      ...(r.db_mem_cur_mb > 0 ? [["RAM DB atual", `${fmtNum(r.db_mem_cur_mb, 0)} MB`]] : []),
      ...extraLines,
    ];
    return `<div class="tt-title">${escHtml(shortConfigName(r))}</div>
      ${rows.map(([k, v]) => `<div class="tt-row"><span>${escHtml(k)}</span><strong>${escHtml(v)}</strong></div>`).join("")}
      ${flagNote}`;
  }

  // ---------- Populate Static Presentation Sections ----------
  function renderStaticSections() {
    // Footer meta
    document.getElementById("footer-meta").textContent =
      `${DATA.meta.total_configs} configs · ${DATA.meta.total_runs} runs · ${DATA.meta.host.arch}`;

    // KPI strip
    const kpis = [
      { label: "Maior vazão (CRUD Read)", val: "11.053 RPS", sub: "Rust + SQLite (1000m) · 64,4 µs/req" },
      { label: "Menor RAM da API", val: "4,2 MB", sub: "Rust + Postgres (atual) vs 397 MB Java warm" },
      { label: "Vantagem Postgres vs SQLite (I/O em TX)", val: "14,7×", sub: "541 RPS vs teto de 36,8 RPS do SQLite" },
      { label: "PostgreSQL 17 vs MySQL 8.4", val: "8 de 8", sub: "Postgres venceu todos os cenários com metade da RAM" },
    ];
    document.getElementById("kpi-strip").innerHTML = kpis
      .map(
        (k) => `<div class="kpi-item">
          <div class="kpi-label">${escHtml(k.label)}</div>
          <div class="kpi-val">${escHtml(k.val)}</div>
          <div class="kpi-sub">${escHtml(k.sub)}</div>
        </div>`
      )
      .join("");

    // Headline findings
    const findings = [
      {
        title: "SQLite vence no simples e nos joins — mas trava em I/O dentro de transação",
        body: "Com a mesma CPU total (1.0 vCPU), <strong>SQLite embarcado</strong> entrega até <strong>3,5× mais RPS</strong> em leituras simples (11.053 vs 3.173 no Rust) e <strong>7,1× mais</strong> no join de 4 tabelas (894 vs 126 no Node). Porém, ao segurar uma chamada HTTP de 25 ms dentro da transação (<code>io_in_tx</code>), todas as linguagens travam em <strong>~36,8 RPS</strong> por causa do escritor único global — enquanto Postgres escala para <strong>541 RPS</strong>.",
      },
      {
        title: "No SQLite pesado, o driver importa mais que a linguagem",
        body: "Em leituras simples, Rust (7.092 RPS) e Go (3.654 RPS) lideram com folga. Mas em <code>join_report</code> e <code>fts_search</code> no SQLite, o <strong>Node Express (better-sqlite3 em C nativo síncrono)</strong> bate Rust (<code>sqlx-sqlite</code> via canal async) e Go (<code>modernc.org/sqlite</code> transpilado em Go puro): <strong>894 vs 500 vs 402 RPS</strong> em 1000m.",
      },
      {
        title: "PostgreSQL 17 superou MySQL 8.4 em 100% dos testes em 0.5 vCPU",
        body: "Em escrita com busca textual, Postgres foi <strong>5,2× mais rápido</strong> (1.164 vs 207–223 RPS). Em FTS, <strong>2,6×</strong>. Em CSV 50k, <strong>2,4×</strong>. Em transações, <strong>1,65×</strong>. Tudo isso usando <strong>202–451 MB de RAM</strong> contra <strong>581–849 MB</strong> do MySQL 8.4.",
      },
      {
        title: "MongoDB 8 vai bem em documento simples, mas desaba em modelo relacional",
        body: "No Express, MongoDB venceu Postgres em escrita simples (<strong>590 vs 574 RPS</strong>) e atualização de estoque (457 vs 410 RPS — <em>sem transação ACID real</em>). Mas no join de 4 coleções (<code>$lookup</code>) caiu para <strong>16,1 RPS</strong> (p50 = 944 ms) e não conseguiu concluir nenhum CSV de 50k linhas em 20s.",
      },
      {
        title: "Frameworks e JVM: custo visível no simples, abismo no arranque frio do Java",
        body: "<strong>Go stdlib vs Gin</strong> empatam (~1–6%). <strong>NestJS + TypeORM</strong> custa <strong>~45–52% menos RPS e 2× RAM</strong> no CRUD simples vs Express, mas empata quando o banco vira gargalo. <strong>Java 25 + Spring Boot 4</strong> sofre <strong>3×–5,4×</strong> frio sob 0.5 vCPU (174 → 931 RPS), mas depois de quente lidera o <code>join_report</code> no Postgres (<strong>139,4 RPS</strong>).",
      },
      {
        title: "Rede real nivela o RPS, mas não elimina a economia de CPU — e CDN faz surpresa",
        body: "No Tailscale (~23 ms RTT), a vantagem de 3,25× do Rust sobre Express em <code>crud_read</code> cai para 12% em RPS (1.343 vs 1.191), porém Rust gasta <strong>40% menos CPU</strong> (0,253 vs 0,421 cores). Na Cloudflare (WAN), a borda fez cache automático do <code>.csv</code> (5,75 RPS com ~0% de CPU na origem). E o TLS interno do Postgres custou <strong>13–20%</strong> em rotas chatty.",
      },
    ];
    document.getElementById("headline-findings").innerHTML = findings
      .map((f) => `<div class="finding-item"><h4>${escHtml(f.title)}</h4><p>${f.body}</p></div>`)
      .join("");

    // Env specs
    const h = DATA.meta.host;
    const lim = DATA.meta.limits;
    const envRows = [
      ["Servidor", `${h.arch} · ${h.cpu} · ${h.ram}`],
      ["Sistema / Orquestrador", h.os],
      ["Disco", h.disk],
      ["Limite da API", lim.api_default],
      ["Escala SQLite", lim.api_sqlite_scale],
      ["Limite DB externo", lim.db_external],
      ["Pool de conexões", lim.db_pool],
      ["Isolamento da VM", "Serviços não essenciais desligados; CPU do host nunca passou de 79,4% em 500m (86% em 1000m)."],
    ];
    document.getElementById("env-specs").innerHTML = envRows
      .map(([k, v]) => `<div class="spec-row"><dt>${escHtml(k)}</dt><dd>${escHtml(v)}</dd></div>`)
      .join("");

    // Dataset table
    document.querySelector("#dataset-table tbody").innerHTML = DATA.meta.dataset.tables
      .map(
        (t) => `<tr>
          <td><code>${escHtml(t.name)}</code></td>
          <td class="num">${t.rows ? fmtInt(t.rows) : "dinâmica"}</td>
          <td class="muted">${escHtml(t.desc)}</td>
        </tr>`
      )
      .join("");

    // Scenarios table
    document.querySelector("#scenarios-table tbody").innerHTML = SCENARIOS.map(
      (s) => `<tr>
        <td><strong>${escHtml(s.name)}</strong><br /><span class="muted"><code>${escHtml(s.id)}</code></span></td>
        <td><span class="badge-muted">${escHtml(s.group)}</span></td>
        <td><code>${escHtml(s.endpoint)}</code></td>
        <td class="num">${s.concurrency}</td>
        <td>${escHtml(s.duration)}</td>
        <td class="muted">${escHtml(s.desc)}</td>
      </tr>`
    ).join("");

    // Networks list
    document.getElementById("networks-list").innerHTML = NETWORKS.map(
      (n) => `<div class="net-row">
        <div class="net-row-head"><strong>${escHtml(n.name)}</strong><span class="net-rtt">RTT ${escHtml(n.rtt)}</span></div>
        <p>${escHtml(n.desc)}</p>
      </div>`
    ).join("");

    // Coverage matrix
    const dbIds = ["sqlite", "postgres", "mysql", "mongodb"];
    document.querySelector("#coverage-table tbody").innerHTML = STACKS.map((st) => {
      const cells = dbIds
        .map((dbId) => {
          const matching = RUNS.filter((r) => r.stack === st.id && r.db === dbId);
          if (!matching.length) return `<td class="matrix-empty">—</td>`;
          const tags = new Set();
          matching.forEach((r) => {
            if (r.net === "loopback" && r.cpu_limit === "500m") tags.add(r.warm ? "500m warm" : "500m");
            if (r.net === "loopback" && r.cpu_limit === "1000m") tags.add("1000m");
            if (r.net === "loopback-tls") tags.add("TLS");
            if (r.net === "tailscale") tags.add("Tailscale");
            if (r.net === "wan-cf") tags.add("WAN-CF");
          });
          return `<td class="matrix-cell">${escHtml([...tags].join(" · "))}</td>`;
        })
        .join("");
      return `<tr><td><strong>${escHtml(st.short)}</strong></td>${cells}</tr>`;
    }).join("");

    // Summary winners table (Loopback 500m, using warm Java where available)
    const lb500 = RUNS.filter(
      (r) =>
        r.net === "loopback" &&
        r.cpu_limit === "500m" &&
        !(r.stack === "java-spring" && !r.warm && RUNS.some((w) => w.stack === "java-spring" && w.db === r.db && w.warm && w.scenario === r.scenario))
    );
    document.querySelector("#summary-winners-table tbody").innerHTML = SCENARIOS.map((sc) => {
      const scRuns = lb500.filter((r) => r.scenario === sc.id);
      const valid = scRuns.filter((r) => r.total_reqs > 0);
      const topRps = [...valid].sort((a, b) => b.rps - a.rps)[0];
      const topEff = [...valid].sort((a, b) => a.total_cpu_us_per_req - b.total_cpu_us_per_req)[0];
      const topExt = [...valid.filter((r) => r.db !== "sqlite")].sort((a, b) => b.rps - a.rps)[0];
      const worst = scRuns.find((r) => r.total_reqs === 0) || [...valid].sort((a, b) => b.total_cpu_us_per_req - a.total_cpu_us_per_req)[0];

      return `<tr>
        <td><strong>${escHtml(sc.short)}</strong></td>
        <td><strong>${escHtml(fmtNum(topRps.rps, topRps.rps >= 100 ? 0 : 1))} RPS</strong><br /><span class="muted">${escHtml(shortConfigName(topRps))}</span></td>
        <td><strong>${escHtml(fmtCpuUs(topEff.total_cpu_us_per_req))}</strong><br /><span class="muted">${escHtml(shortConfigName(topEff))}</span></td>
        <td><strong>${escHtml(fmtNum(topExt.rps, topExt.rps >= 100 ? 0 : 1))} RPS</strong><br /><span class="muted">${escHtml(shortConfigName(topExt))}</span></td>
        <td>${worst.total_reqs === 0 ? "<strong>Timeout (&gt;20s)</strong>" : `<strong>${escHtml(fmtCpuUs(worst.total_cpu_us_per_req))}</strong>`}<br /><span class="muted">${escHtml(shortConfigName(worst))}</span></td>
      </tr>`;
    }).join("");

    // DB Pros & Cons cards
    document.getElementById("db-cards").innerHTML = DBS.map(
      (d) => `<div class="tech-card">
        <div class="tech-card-head">
          <div class="tech-title"><span class="color-dot" style="background:${d.color}"></span><h4>${escHtml(d.name)}</h4></div>
        </div>
        <div class="tech-meta">${escHtml(d.config)}</div>
        <div class="pc-cols">
          <div>
            <p class="pc-list-title pro">Pontos fortes</p>
            <ul class="pc-list">${d.pros.map((p) => `<li>${escHtml(p)}</li>`).join("")}</ul>
          </div>
          <div>
            <p class="pc-list-title con">Pontos fracos</p>
            <ul class="pc-list">${d.cons.map((c) => `<li>${escHtml(c)}</li>`).join("")}</ul>
          </div>
        </div>
        <div class="tech-foot"><strong>Quando faz sentido:</strong> ${escHtml(d.best_for)}</div>
      </div>`
    ).join("");

    // Stack Pros & Cons cards
    document.getElementById("stack-cards").innerHTML = STACKS.map((s) => {
      // Actual baseline RAM on crud_read loopback 500m
      const sample = RUNS.find((r) => r.stack === s.id && r.net === "loopback" && r.cpu_limit === "500m" && r.scenario === "crud_read" && (s.id !== "java-spring" || r.warm));
      const ramTxt = sample ? `RAM atual: ~${fmtNum(sample.api_mem_cur_mb, 1)} MB (${sample.db})` : "";
      return `<div class="tech-card">
        <div class="tech-card-head">
          <div class="tech-title"><span class="color-dot" style="background:${s.color}"></span><h4>${escHtml(s.name)}</h4></div>
          <span class="tech-meta">${escHtml(ramTxt)}</span>
        </div>
        <div class="tech-meta">${escHtml(s.runtime)} · ${escHtml(s.drivers)}</div>
        <div class="pc-cols">
          <div>
            <p class="pc-list-title pro">Pontos fortes</p>
            <ul class="pc-list">${s.pros.map((p) => `<li>${escHtml(p)}</li>`).join("")}</ul>
          </div>
          <div>
            <p class="pc-list-title con">Pontos fracos</p>
            <ul class="pc-list">${s.cons.map((c) => `<li>${escHtml(c)}</li>`).join("")}</ul>
          </div>
        </div>
      </div>`;
    }).join("");

    // Caveats
    document.getElementById("caveats-list").innerHTML = DATA.caveats
      .map(
        (c, i) => `<article class="caveat-card">
          <div class="caveat-head">
            <span class="sev-badge sev-${escHtml(c.severity)}">Impacto ${escHtml(c.severity)}</span>
            <h4>${i + 1}. ${escHtml(c.title)}</h4>
          </div>
          <div class="caveat-affected">Afeta: ${escHtml(c.affected)}</div>
          <p>${escHtml(c.detail)}</p>
          <div class="caveat-fix"><strong>Para a próxima rodada:</strong> ${escHtml(c.fix)}</div>
        </article>`
      )
      .join("");
  }

  // ---------- Presentation Interactive Charts ----------
  const presState = {
    c1Scenario: "crud_read",
    c2Scenario: "crud_read",
    c3Mode: "compiled",
    c3Scenario: "crud_write",
    c4Pair: "node-sqlite",
    c5Db: "postgres",
    c6Scenario: "crud_read",
  };

  function makePills(containerId, items, activeId, onClick) {
    const el = document.getElementById(containerId);
    el.innerHTML = items
      .map((it) => `<button type="button" class="pill-btn ${it.id === activeId ? "active" : ""}" data-id="${escHtml(it.id)}">${escHtml(it.label)}</button>`)
      .join("");
    el.querySelectorAll(".pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        el.querySelectorAll(".pill-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        onClick(btn.getAttribute("data-id"));
      });
    });
  }

  // Chart 1: Overview loopback ranking
  const C1_NOTES = {
    crud_read: "Em leituras simples por PK, <strong>Rust + SQLite</strong> domina (7.092 RPS em 500m e 11.053 em 1000m, gastando só 64–70 µs/req). Entre bancos externos, <strong>Go + Postgres (3.703 RPS)</strong> supera Rust + Postgres (3.173 RPS) por menor latência do driver pgx vs SQLx em consultas curtas.",
    crud_write: "Escrita simples (POST + PUT com índice FTS): <strong>Rust + Postgres (1.164 RPS)</strong> e <strong>Go + Postgres (1.097 RPS)</strong> lideram ligeiramente acima do teto WAL do SQLite (~1.051 RPS). Já o <strong>MySQL 8.4</strong> cai para 192–223 RPS devido a <code>innodb_flush_log_at_trx_commit=1</code> + sincronização de índice <code>FULLTEXT</code>.",
    fts_search: "Na busca textual, <strong>Node Express + SQLite (better-sqlite3 em C nativo)</strong> vence todos em 500m (376 RPS) e dispara para 834 RPS em 1000m. <div class='inline-warn'><strong>Ressalva:</strong> Os 304,6 RPS de <code>go-stdlib + Postgres</code> refletem deriva de estado após <code>crud_write</code> no mesmo pod (em pod limpo no Tailscale fez 117 RPS). E a queda do <code>go-gin</code> (108,7 RPS) está marcada para reteste.</div>",
    tx_orders: "Em transações curtas (~1 ms), <strong>SQLite WAL</strong> (794–840 RPS) supera Postgres 500m (410–701 RPS) porque evita 5 idas e vindas TCP por transação. <div class='inline-warn'><strong>Ressalva:</strong> MongoDB 8 (457 RPS) rodou sem Replica Set — usou atualização atômica + compensação manual, não transação ACID multi-documento.</div>",
    join_report: "O JOIN de 4 tabelas com filtro e ordenação evidencia o gargalo de 0.5 vCPU no banco externo: todos no Postgres ficam presos entre <strong>105 e 139 RPS</strong> (com <strong>Java warm em 1º lugar</strong> via JdbcTemplate). Enquanto isso, <strong>Express + SQLite</strong> entrega <strong>470 RPS em 500m</strong> e <strong>894 RPS em 1000m</strong>. MongoDB (<code>$lookup</code>) desaba para <strong>16,1 RPS</strong>.",
    csv_export: "Streaming de 50.000 linhas (~6,2 MB): <strong>Rust + Postgres (3,4 RPS / 20,5 MB/s)</strong> vence porque o Postgres processa o JOIN em seu próprio 0.5 vCPU enquanto a API formata o CSV em paralelo. No SQLite, <code>sqlx-sqlite</code> do Rust cai para 0,4 RPS pelo custo de canal assíncrono por linha. <div class='inline-warn'><strong>Falha:</strong> MongoDB 8 sofreu <strong>timeout total (&gt;20s, 0 concluídas)</strong> com 98% de throttling no DB.</div>",
    image_upload: "Upload de 256 KB + SHA-256 + gravação em disco real: <strong>Go + Postgres (301 RPS)</strong> e <strong>Go + SQLite (255 RPS)</strong> lideram graças ao SHA-256 acelerado por hardware ARM64 na stdlib do Go. Note que o p99 sobe em todas as stacks devido a flushes do Btrfs.",
    io_in_tx: "O divisor de águas arquitetural: segurar uma chamada HTTP de 25 ms dentro da transação trava <strong>TODAS</strong> as stacks com SQLite em <strong>~36,8 RPS</strong> (limite teórico 1000/27 ms), mesmo em 1000m. <strong>Postgres</strong> escala 14,7× mais (<strong>541 RPS</strong>) e <strong>MySQL</strong> chega a 329 RPS via lock por linha. <div class='inline-warn'><strong>Ressalva:</strong> MongoDB (295 RPS) não segura transação ACID aberta durante o HTTP — o estoque já foi debitado antes da chamada externa.</div>",
  };

  function renderChart1() {
    const sc = presState.c1Scenario;
    const axis2 = document.getElementById("c1-axis2").value;
    const inc1000 = document.getElementById("c1-include-1000m").checked;
    const incCold = document.getElementById("c1-include-cold").checked;

    let rows = RUNS.filter((r) => r.net === "loopback" && r.scenario === sc);
    if (!inc1000) rows = rows.filter((r) => r.cpu_limit === "500m");
    if (!incCold) {
      rows = rows.filter((r) => {
        if (r.stack !== "java-spring" || r.warm) return true;
        // Hide cold if warm exists for same db+scenario, or hide cold anyway if user unchecked
        return !RUNS.some((w) => w.stack === "java-spring" && w.db === r.db && w.warm && w.scenario === sc);
      });
    }
    rows.sort((a, b) => b.rps - a.rps);

    const m1 = METRIC_META.rps;
    const m2 = axis2 ? METRIC_META[axis2] : null;

    const items = rows.map((r) => ({
      id: r.label,
      label: shortConfigName(r),
      v1: r.rps,
      v1Display: r.total_reqs === 0 ? "0 (timeout)" : m1.fmt(r.rps),
      v2: axis2 ? r[axis2] : null,
      color: DB_MAP[r.db]?.color || "#60a5fa",
      flagText: r.flags.includes("no_acid_tx")
        ? "⚠ sem ACID"
        : r.flags.includes("fts_state_drift")
        ? "⚠ drift"
        : r.flags.includes("jvm_cold")
        ? "(frio)"
        : "",
      ttHtml: runTooltipHtml(r),
    }));

    const { svg, tooltips } = buildHorizontalDualAxisSVG({
      items,
      m1Label: `Vazão em ${SCENARIO_MAP[sc].name} (RPS)`,
      m1Fmt: m1.fmt,
      m2Label: m2 ? m2.label : null,
      m2Fmt: m2 ? m2.fmt : null,
    });

    const stage = document.getElementById("chart-overview");
    stage.innerHTML = svg;
    bindTooltips(stage.querySelector("svg"), tooltips);
    document.getElementById("c1-analysis").innerHTML = C1_NOTES[sc] || "";
  }

  // Chart 2: SQLite 500m vs 1000m vs Postgres 500m+500m
  const C2_NOTES = {
    crud_read: "<strong>Leitura simples:</strong> SQLite em <code>500m</code> (metade da CPU total) já vence Postgres no Rust (2,2×) e Express (1,4×). Em <code>1000m</code> (mesma CPU total de 1.0 vCPU), SQLite dispara para <strong>3,5×</strong> no Rust (11.053 vs 3.173 RPS) e quase 2× no Go e Node, cortando 45–74% do custo de CPU/req.",
    crud_write: "<strong>Escrita simples:</strong> Ao dobrar de 500m para 1000m, Rust + SQLite fica parado (1.051 → 1.056 RPS) — bateu no teto de escritor único WAL. No Node Express, porém, SQLite ainda supera Postgres (980 vs 574 RPS) porque evitar a rede poupa mais CPU do event loop do que o lock WAL custa.",
    join_report: "<strong>JOIN de 4 tabelas:</strong> Dobrar o SQLite para 1000m entrega escalabilidade quase linear (~1,95× em todas as stacks!), chegando a <strong>894 RPS no Node Express</strong> — <strong>7,1× acima do Postgres 500m</strong>, que satura seu 0.5 vCPU ao redor de 105–126 RPS.",
    fts_search: "<strong>Busca textual (FTS):</strong> SQLite 1000m escala 1,5×–2,2× sobre 500m, com Node Express atingindo <strong>834 RPS</strong>. No Postgres, a marca de 305 RPS do Go loopback tem ressalva de deriva de estado da base.",
    tx_orders: "<strong>Transações curtas:</strong> Mesmo sob 24 conexões simultâneas, SQLite WAL com <code>BEGIN IMMEDIATE</code> (818–840 RPS) supera Postgres (410–701 RPS) porque transações curtas de ~1 ms pagam menos em fila local do que em 5 round-trips TCP no Postgres (lembrando a diferença de <code>synchronous=NORMAL</code> vs <code>synchronous_commit=on</code>).",
    csv_export: "<strong>Exportação CSV 50k:</strong> Aqui o Postgres separado compensa em stacks compiladas: <strong>3,4 vs 1,0 RPS no Rust</strong> e <strong>2,5 vs 2,0 RPS no Go</strong>, pois executa o JOIN em processo próprio enquanto a API faz streaming. No Node Express, SQLite 1000m (2,3 RPS) vira sobre Postgres (1,0 RPS).",
    io_in_tx: "<strong>Gargalo decisivo do SQLite:</strong> Dobrar de 500m para 1000m produz ganho <strong>ZERO</strong> (36,8 → 36,6 RPS), usando só 0,03–0,09 cores. O banco inteiro fica esperando a resposta HTTP de 25 ms. PostgreSQL libera outras linhas via MVCC e entrega <strong>299–541 RPS (até 14,7× mais)</strong>.",
  };

  function renderChart2() {
    const sc = presState.c2Scenario;
    const axis2 = document.getElementById("c2-axis2").value;
    const stacks = ["rust-poem", "go-stdlib", "node-express"];
    const series = [
      { key: "sq500", name: "SQLite 500m (0.5 vCPU)", color: "#60a5fa", suffix: "_sqlite_loopback_500m" },
      { key: "sq1000", name: "SQLite 1000m (1.0 vCPU)", color: "#2563eb", suffix: "_sqlite_loopback_1000m" },
      { key: "pg500", name: "Postgres 500m+500m (1.0 vCPU)", color: "#34d399", suffix: "_postgres_loopback_500m" },
    ];

    const m1 = METRIC_META.rps;
    const m2 = axis2 ? METRIC_META[axis2] : null;

    const groups = stacks.map((st) => {
      const r500 = findRun(`${st}_sqlite_loopback_500m`, sc);
      const r1000 = findRun(`${st}_sqlite_loopback_1000m`, sc);
      const scaleTxt = r500 && r1000 && r500.rps > 0 ? `500m→1000m: ${fmtNum(r1000.rps / r500.rps, 2)}×` : "";
      return {
        label: STACK_MAP[st].short,
        sublabel: scaleTxt,
        bars: series.map((s) => {
          const r = findRun(`${st}${s.suffix}`, sc);
          return {
            series: s.name,
            value: r ? r.rps : 0,
            display: r ? m1.fmt(r.rps) : "—",
            v2: r && axis2 ? r[axis2] : null,
            color: s.color,
            ttHtml: r ? runTooltipHtml(r) : "",
          };
        }),
      };
    });

    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups,
      seriesLegend: series,
      y1Label: `RPS (${SCENARIO_MAP[sc].short})`,
      y1Fmt: m1.fmt,
      y2Label: m2 ? m2.label : null,
      y2Fmt: m2 ? m2.fmt : null,
      width: 920,
      height: 310,
    });
    const stage = document.getElementById("chart-sqlite-pg");
    stage.innerHTML = svg;
    bindTooltips(stage.querySelector("svg"), tooltips);
    document.getElementById("c2-analysis").innerHTML = C2_NOTES[sc] || "";
  }

  // Chart 3: 4 Databases comparison
  function renderChart3() {
    const mode = presState.c3Mode;
    const sc = presState.c3Scenario;
    const axis2 = document.getElementById("c3-axis2").value;
    const m1 = METRIC_META.rps;
    const m2 = axis2 ? METRIC_META[axis2] : null;
    const stage = document.getElementById("chart-dbs");
    const noteEl = document.getElementById("c3-analysis");

    if (mode === "compiled") {
      const stacks = ["rust-poem", "go-stdlib"];
      const dbs = [
        { id: "sqlite", name: "SQLite (500m)", color: DB_MAP.sqlite.color },
        { id: "postgres", name: "PostgreSQL 17", color: DB_MAP.postgres.color },
        { id: "mysql", name: "MySQL 8.4", color: DB_MAP.mysql.color },
      ];
      const groups = stacks.map((st) => ({
        label: STACK_MAP[st].name,
        sublabel: "Loopback · 500m",
        bars: dbs.map((db) => {
          const r = findRun(`${st}_${db.id}_loopback_500m`, sc);
          return {
            series: db.name,
            value: r ? r.rps : 0,
            display: r ? m1.fmt(r.rps) : "—",
            v2: r && axis2 ? r[axis2] : null,
            color: db.color,
            ttHtml: r ? runTooltipHtml(r) : "",
          };
        }),
      }));

      const { svg, tooltips } = buildGroupedDualAxisSVG({
        groups,
        seriesLegend: dbs,
        y1Label: `RPS (${SCENARIO_MAP[sc].short})`,
        y1Fmt: m1.fmt,
        y2Label: m2 ? m2.label : null,
        y2Fmt: m2 ? m2.fmt : null,
        width: 920,
        height: 300,
      });
      stage.innerHTML = svg;
      bindTooltips(stage.querySelector("svg"), tooltips);
      noteEl.innerHTML =
        `Entre os bancos cliente-servidor, <strong>PostgreSQL 17 venceu MySQL 8.4 em todos os 8 cenários</strong> sob 0.5 vCPU — chegando a <strong>5,2×</strong> em <code>crud_write</code> (1.164 vs 207 RPS no Rust) e <strong>2,4×</strong> em <code>csv_export</code> (3,4 vs 1,4 RPS), consumindo <strong>menos da metade da RAM</strong> (202–350 MB vs 581–728 MB). Ative o 2º eixo <em>RAM DB atual</em> para ver essa diferença de memória.`;
    } else {
      // Express across SQLite, Postgres, MongoDB (all scenarios or selected scenario? Show selected scenario as clean horizontal bars OR all key scenarios!)
      // Let's show all 3 DBs tested with Node Express for the selected scenario, PLUS note MySQL wasn't run on Express (run on NestJS/Go/Rust/Java).
      const runs = [
        findRun("node-express_sqlite_loopback_500m", sc),
        findRun("node-express_postgres_loopback_500m", sc),
        findRun("node-express-mongo_mongodb_loopback_500m", sc),
        findRun("node-nestjs_mysql_loopback_500m", sc),
      ].filter(Boolean);

      const items = runs.map((r) => ({
        id: r.label,
        label: r.stack === "node-nestjs" ? "MySQL 8.4 (ref. NestJS)" : `${DB_MAP[r.db].name} (Express)`,
        v1: r.rps,
        v1Display: r.total_reqs === 0 ? "0 (timeout >20s)" : m1.fmt(r.rps),
        v2: axis2 ? r[axis2] : null,
        color: DB_MAP[r.db].color,
        flagText: r.flags.includes("no_acid_tx") ? "⚠ sem ACID" : r.total_reqs === 0 ? "⚠ timeout" : "",
        ttHtml: runTooltipHtml(r),
      }));

      const { svg, tooltips } = buildHorizontalDualAxisSVG({
        items,
        m1Label: `Vazão Node.js em ${SCENARIO_MAP[sc].name} (RPS)`,
        m1Fmt: m1.fmt,
        m2Label: m2 ? m2.label : null,
        m2Fmt: m2 ? m2.fmt : null,
        width: 920,
        rowHeight: 40,
      });
      stage.innerHTML = svg;
      bindTooltips(stage.querySelector("svg"), tooltips);
      noteEl.innerHTML =
        `No <strong>Node Express</strong>, <strong>MongoDB 8</strong> supera Postgres em <code>crud_write</code> (590 vs 574 RPS) e <code>tx_orders</code> (457 vs 410 RPS), mas cai <strong>7,8×</strong> abaixo do Postgres e <strong>29×</strong> abaixo do SQLite em <code>join_report</code> (16,1 RPS), <strong>4,8×</strong> abaixo em FTS (38,8 RPS) e dá <strong>timeout em csv_export</strong>. <em>(MySQL 8.4 exibido com NestJS como referência porque Express não foi testado contra MySQL.)</em>` +
        (sc === "tx_orders" || sc === "io_in_tx"
          ? `<div class="inline-warn"><strong>Ressalva:</strong> MongoDB 8 rodou em modo standalone (sem Replica Set) usando compensação manual em vez de transação ACID multi-documento.</div>`
          : "");
    }
  }

  // Chart 4: Framework Tax (Go stdlib vs Gin, Node Express vs NestJS)
  function renderChart4() {
    const pair = presState.c4Pair;
    const keyScenarios = ["crud_read", "crud_write", "fts_search", "tx_orders", "join_report", "io_in_tx"];
    let aLabel, bLabel, aName, bName, aCol, bCol, note;

    if (pair === "node-sqlite") {
      aLabel = "node-express_sqlite_loopback_500m";
      bLabel = "node-nestjs_sqlite_loopback_500m";
      aName = "Express 5 (~52 MB)";
      bName = "NestJS + TypeORM (~143 MB)";
      aCol = "#84cc16";
      bCol = "#ec4899";
      note = "No SQLite, <strong>NestJS + TypeORM</strong> custa <strong>-49% em crud_read</strong> e <strong>-46% em crud_write</strong> com ~2,7× mais RAM, caindo para ~7–15% de diferença em queries mais pesadas.";
    } else if (pair === "node-pg") {
      aLabel = "node-express_postgres_loopback_500m";
      bLabel = "node-nestjs_postgres_loopback_500m";
      aName = "Express 5 (~53 MB)";
      bName = "NestJS + TypeORM (~113 MB)";
      aCol = "#84cc16";
      bCol = "#ec4899";
      note = "No Postgres, a penalidade do <strong>NestJS</strong> é pesada no CRUD simples (-43% a -53%), mas <strong>desaparece quando o banco vira o gargalo</strong> (chegou a superar ligeiramente Express em <code>tx_orders</code> e <code>join_report</code>).";
    } else {
      aLabel = "go-stdlib_sqlite_loopback_500m";
      bLabel = "go-gin_sqlite_loopback_500m";
      aName = "Go net/http (~45 MB)";
      bName = "Go Gin (~48 MB)";
      aCol = "#38bdf8";
      bCol = "#06b6d4";
      note = "<strong>Empate técnico</strong> (~1–6%) entre <code>net/http</code> e <code>Gin</code> em quase tudo. <div class='inline-warn'><strong>Ressalva:</strong> A queda de -34,7% do Gin em <code>fts_search</code> (109 vs 166 RPS) não vem da query SQL (código e driver são idênticos) e está marcada para reteste.</div>";
    }

    const groups = keyScenarios.map((sc) => {
      const ra = findRun(aLabel, sc);
      const rb = findRun(bLabel, sc);
      const delta = ra && rb && ra.rps > 0 ? ((rb.rps - ra.rps) / ra.rps) * 100 : 0;
      return {
        label: SCENARIO_MAP[sc].short,
        sublabel: `${delta >= 0 ? "+" : ""}${fmtNum(delta, 0)}%`,
        bars: [
          { series: aName, value: ra?.rps || 0, display: fmtNum(ra?.rps || 0, ra?.rps >= 100 ? 0 : 1), color: aCol, ttHtml: ra ? runTooltipHtml(ra) : "" },
          { series: bName, value: rb?.rps || 0, display: fmtNum(rb?.rps || 0, rb?.rps >= 100 ? 0 : 1), color: bCol, ttHtml: rb ? runTooltipHtml(rb) : "" },
        ],
      };
    });

    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups,
      seriesLegend: [{ name: aName, color: aCol }, { name: bName, color: bCol }],
      y1Label: "RPS (Loopback 500m)",
      y1Fmt: METRIC_META.rps.fmt,
      width: 560,
      height: 290,
    });
    const stage = document.getElementById("chart-frameworks");
    stage.innerHTML = svg;
    bindTooltips(stage.querySelector("svg"), tooltips);
    document.getElementById("c4-analysis").innerHTML = note;
  }

  // Chart 5: Java Cold vs Warm
  function renderChart5() {
    const db = presState.c5Db;
    const scs = db === "postgres"
      ? ["crud_read", "crud_write", "tx_orders", "io_in_tx", "fts_search", "join_report"]
      : ["crud_read", "crud_write", "tx_orders", "io_in_tx"];

    const coldLbl = `java-spring_${db}_loopback_500m`;
    const warmLbl = `java-spring_${db}_loopback_500m_warm`;

    const groups = scs.map((sc) => {
      const rc = findRun(coldLbl, sc);
      const rw = findRun(warmLbl, sc);
      const gain = rc && rw && rc.rps > 0 ? rw.rps / rc.rps : 0;
      return {
        label: SCENARIO_MAP[sc].short,
        sublabel: gain ? `${fmtNum(gain, 2)}×` : "",
        bars: [
          { series: "JVM Fria", value: rc?.rps || 0, display: fmtNum(rc?.rps || 0, 0), color: "#94a3b8", ttHtml: rc ? runTooltipHtml(rc) : "" },
          { series: "JVM Aquecida (warm)", value: rw?.rps || 0, display: fmtNum(rw?.rps || 0, 0), color: "#eab308", ttHtml: rw ? runTooltipHtml(rw) : "" },
        ],
      };
    });

    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups,
      seriesLegend: [{ name: "JVM Fria (5–15s)", color: "#94a3b8" }, { name: "JVM Aquecida (steady-state)", color: "#eab308" }],
      y1Label: `RPS (${db === "postgres" ? "PostgreSQL 17" : "MySQL 8.4"})`,
      y1Fmt: METRIC_META.rps.fmt,
      width: 560,
      height: 290,
    });
    const stage = document.getElementById("chart-java-warm");
    stage.innerHTML = svg;
    bindTooltips(stage.querySelector("svg"), tooltips);
    document.getElementById("c5-analysis").innerHTML =
      db === "postgres"
        ? "Sob <code>500m</code>, o C2 JIT leva 20–40s de tráfego ativo para otimizar o código — gerando salto de <strong>5,36× em crud_read</strong> (174 → 931 RPS) e <strong>4,31× em crud_write</strong>. Depois de aquecido, Java empata com Express em escrita e lidera o <code>join_report</code> no Postgres (139,4 RPS), usando ~397 MB de RAM."
        : "No MySQL 8.4, o salto chega a <strong>4,96× em crud_read</strong> (110 → 547 RPS) e <strong>2,04× em tx_orders</strong> (146 → 299 RPS). <em>Nota: em MySQL warm foram re-medidos apenas os 4 cenários mais sensíveis ao JIT.</em>";
  }

  // Chart 6: Real Network
  function renderChart6() {
    const sc = document.getElementById("c6-scenario").value;
    const showAxis2 = document.getElementById("c6-axis2").checked;
    const targets = [
      { key: "rust-poem_sqlite", name: "Rust · SQLite" },
      { key: "go-stdlib_sqlite", name: "Go · SQLite" },
      { key: "node-express_sqlite", name: "Express · SQLite" },
      { key: "go-stdlib_postgres", name: "Go · Postgres" },
      { key: "java-spring_postgres", name: "Java · PG (frio TS)" },
    ];
    const nets = [
      { id: "loopback", name: "Loopback (<1ms)", color: "#60a5fa" },
      { id: "tailscale", name: "Tailscale (~23ms)", color: "#34d399" },
      { id: "wan-cf", name: "WAN + CF (~166ms)", color: "#f59e0b" },
    ];

    const groups = targets
      .map((t) => {
        const bars = nets
          .map((n) => {
            // For Java loopback, prefer warm if exists so comparison shows true impact
            let r = findRun(`${t.key}_${n.id}_500m`, sc);
            if (t.key === "java-spring_postgres" && n.id === "loopback") {
              r = findRun(`java-spring_postgres_loopback_500m_warm`, sc) || r;
            }
            if (!r) return null;
            return {
              series: n.name,
              value: r.rps,
              display: fmtNum(r.rps, r.rps >= 100 ? 0 : 1),
              v2: showAxis2 ? r.api_cores : null,
              color: n.color,
              ttHtml: runTooltipHtml(r),
            };
          })
          .filter(Boolean);
        return { label: t.name, sublabel: "", bars };
      })
      .filter((g) => g.bars.length > 0);

    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups,
      seriesLegend: nets,
      y1Label: `RPS (${SCENARIO_MAP[sc].short})`,
      y1Fmt: METRIC_META.rps.fmt,
      y2Label: showAxis2 ? "CPU API (cores)" : null,
      y2Fmt: showAxis2 ? (v) => fmtNum(v, 2) : null,
      width: 560,
      height: 290,
    });
    const stage = document.getElementById("chart-network");
    stage.innerHTML = svg;
    bindTooltips(stage.querySelector("svg"), tooltips);

    let note = "";
    if (sc === "crud_read") {
      note = "No Tailscale (~23 ms RTT), a Lei de Little (<code>32 / 0,023s ≈ 1.390 RPS</code>) nivela Rust (1.343), Go (1.328) e Express (1.191). Mas olhe os pontos rosa do 2º eixo: <strong>Rust usa 0,253 cores vs 0,421 do Express (-40% CPU)</strong>! Em Java no Tailscale (185 RPS), o RTT alto reduziu o volume de warmup e manteve a JVM fria.";
    } else if (sc === "csv_export") {
      note = "<div class='inline-warn'><strong>Achado de segurança/cache:</strong> Em <code>wan-cf</code>, a Cloudflare fez <strong>cache automático do .csv</strong> na borda, entregando 5,6–5,8 RPS (34 MB/s) com ~0% de CPU na origem! Em produção, sempre envie <code>Cache-Control: private, no-store</code> em exports dinâmicos.</div>";
    } else if (sc === "image_upload") {
      note = "Em uploads de 256 KB pelo Tailscale, todas as stacks convergem para <strong>44–45 RPS</strong> (~11,5 MB/s ≈ teto de ~92 Mbps do link de upload), independentemente da linguagem.";
    } else if (sc === "io_in_tx") {
      note = "Mesmo sob 166 ms de latência WAN, o gargalo de lock global do SQLite mantém Rust travado em <strong>35,4 RPS</strong> (p50 = 645 ms), enquanto Go + Postgres chega a <strong>112 RPS</strong> (p50 = 200 ms).";
    } else {
      note = "Quando a consulta fica pesada no servidor (<code>join_report</code>, <code>fts_search</code>), o Tailscale quase não reduz o RPS do SQLite — o limite continua sendo a CPU do servidor, não a rede.";
    }
    document.getElementById("c6-analysis").innerHTML = note;
  }

  // Chart 7: Postgres Plain vs TLS
  function renderChart7() {
    const showAxis2 = document.getElementById("c7-axis2").checked;
    const scs = ["crud_read", "crud_write", "tx_orders", "join_report", "csv_export"];

    const groups = scs.map((sc) => {
      const rp = findRun("go-stdlib_postgres_loopback_500m", sc);
      const rt = findRun("go-stdlib_postgres-tls_loopback_500m", sc);
      const rpsDelta = rp && rt ? ((rt.rps - rp.rps) / rp.rps) * 100 : 0;
      const cpuDelta = rp && rt ? ((rt.total_cpu_us_per_req - rp.total_cpu_us_per_req) / rp.total_cpu_us_per_req) * 100 : 0;
      return {
        label: SCENARIO_MAP[sc].short,
        sublabel: `${fmtNum(rpsDelta, 1)}% RPS`,
        bars: [
          { series: "Plain (disable)", value: rp.rps, display: fmtNum(rp.rps, rp.rps >= 100 ? 0 : 1), color: "#34d399", v2: null, ttHtml: runTooltipHtml(rp) },
          {
            series: "TLS (require)",
            value: rt.rps,
            display: fmtNum(rt.rps, rt.rps >= 100 ? 0 : 1),
            color: "#38bdf8",
            v2: showAxis2 ? cpuDelta : null,
            ttHtml: runTooltipHtml(rt, [["Delta RPS", `${fmtNum(rpsDelta, 1)}%`], ["Delta CPU/req", `+${fmtNum(cpuDelta, 1)}%`]]),
          },
        ],
      };
    });

    const { svg, tooltips } = buildGroupedDualAxisSVG({
      groups,
      seriesLegend: [{ name: "Plain (sslmode=disable)", color: "#34d399" }, { name: "TLS (sslmode=require)", color: "#38bdf8" }],
      y1Label: "RPS (Go + Postgres 17)",
      y1Fmt: METRIC_META.rps.fmt,
      y2Label: showAxis2 ? "Aumento CPU/req (%)" : null,
      y2Fmt: showAxis2 ? (v) => `+${fmtNum(v, 0)}%` : null,
      width: 560,
      height: 290,
    });
    const stage = document.getElementById("chart-tls");
    stage.innerHTML = svg;
    bindTooltips(stage.querySelector("svg"), tooltips);
    document.getElementById("c7-analysis").innerHTML =
      "Mesmo com conexões persistentes no pool (sem novo handshake TLS por requisição), a criptografia AES-GCM custou <strong>-12,8% em crud_read (+23,3% CPU/req)</strong> e <strong>-20,0% em tx_orders (+20,1% CPU/req)</strong>, onde há múltiplos round-trips por transação. Em queries pesadas ou streaming (<code>join_report</code>, <code>csv_export</code>), o impacto caiu para apenas <strong>-4% a -5%</strong>.";
  }

  // ---------- Tab 2: Interactive Explorer ----------
  const expState = {
    dbs: new Set(DBS.map((d) => d.id)),
  };

  function initExplorer() {
    const scSel = document.getElementById("exp-scenario");
    scSel.innerHTML = SCENARIOS.map((s) => `<option value="${s.id}">${escHtml(s.name)} (${s.id})</option>`).join("");

    const dbChips = document.getElementById("exp-db-chips");
    dbChips.innerHTML = DBS.map(
      (d) => `<label class="toggle-chip">
        <input type="checkbox" value="${d.id}" checked />
        <span class="color-dot" style="background:${d.color}"></span>
        <span>${escHtml(d.name.replace(" (WAL)", "").replace(" (Bônus)", ""))}</span>
      </label>`
    ).join("");
    dbChips.querySelectorAll("input").forEach((inp) => {
      inp.addEventListener("change", () => {
        if (inp.checked) expState.dbs.add(inp.value);
        else expState.dbs.delete(inp.value);
        renderExplorer();
      });
    });

    [
      "exp-scenario", "exp-net", "exp-cpu", "exp-metric1", "exp-metric2",
      "exp-sort", "exp-hide-cold", "exp-hide-cdn",
      "exp-scatter-x", "exp-scatter-y", "exp-scatter-log",
    ].forEach((id) => {
      document.getElementById(id).addEventListener("change", renderExplorer);
    });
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

    let rows = RUNS.filter((r) => r.scenario === sc && expState.dbs.has(r.db));
    if (net !== "all") rows = rows.filter((r) => r.net === net);
    if (cpu !== "all") rows = rows.filter((r) => r.cpu_limit === cpu);
    if (hideCold) rows = rows.filter((r) => !r.flags.includes("jvm_cold"));
    if (hideCdn) rows = rows.filter((r) => !r.flags.includes("cdn_cached"));

    rows.sort((a, b) => {
      if (sortDir === "name") return shortConfigName(a).localeCompare(shortConfigName(b));
      const va = a[m1Key] ?? -1;
      const vb = b[m1Key] ?? -1;
      return sortDir === "desc" ? vb - va : va - vb;
    });

    const m1 = METRIC_META[m1Key];
    const m2 = m2Key ? METRIC_META[m2Key] : null;

    document.getElementById("exp-bar-title").textContent = `${SCENARIO_MAP[sc].name} — ${m1.label}${m2 ? " × " + m2.label : ""}`;
    document.getElementById("exp-bar-sub").textContent = `${rows.length} configurações exibidas · clique ou passe o mouse sobre qualquer barra ou marcador para ver telemetria completa.`;
    document.getElementById("exp-bar-legend").innerHTML =
      DBS.filter((d) => expState.dbs.has(d.id))
        .map((d) => `<span class="legend-item"><span class="legend-swatch" style="background:${d.color}"></span>${escHtml(d.name.replace(" (WAL)", "").replace(" (Bônus)", ""))}</span>`)
        .join("") +
      (m2 ? `<span class="legend-item"><span class="legend-dot" style="background:var(--axis2)"></span>${escHtml(m2.label)}</span>` : "");

    const items = rows.map((r) => ({
      id: r.label,
      label: shortConfigName(r),
      v1: r[m1Key] ?? 0,
      v1Display: r[m1Key] == null ? "N/A" : m1.fmt(r[m1Key]),
      v2: m2Key ? r[m2Key] : null,
      color: DB_MAP[r.db]?.color || "#60a5fa",
      flagText: r.total_reqs === 0 ? "⚠ timeout" : r.flags.includes("cdn_cached") ? "⚠ CDN" : "",
      ttHtml: runTooltipHtml(r),
    }));

    const barRes = buildHorizontalDualAxisSVG({
      items,
      m1Label: m1.label,
      m1Fmt: m1.fmt,
      m2Label: m2 ? m2.label : null,
      m2Fmt: m2 ? m2.fmt : null,
      width: 960,
      rowHeight: 31,
    });
    const barStage = document.getElementById("chart-explorer-bar");
    barStage.innerHTML = barRes.svg;
    if (barStage.querySelector("svg")) bindTooltips(barStage.querySelector("svg"), barRes.tooltips);

    // Scatter plot
    const sxKey = document.getElementById("exp-scatter-x").value;
    const syKey = document.getElementById("exp-scatter-y").value;
    const logX = document.getElementById("exp-scatter-log").checked;
    const mx = METRIC_META[sxKey];
    const my = METRIC_META[syKey];

    const scatterRes = buildScatterSVG({
      points: rows.map((r) => ({
        x: r[sxKey],
        y: r[syKey],
        color: DB_MAP[r.db]?.color || "#60a5fa",
        shortLabel: `${STACK_MAP[r.stack]?.short || r.stack} (${r.db}${r.cpu_limit === "1000m" ? " 1k" : ""})`,
        ttHtml: runTooltipHtml(r),
      })),
      xLabel: mx.label,
      yLabel: my.label,
      xFmt: mx.fmt,
      yFmt: my.fmt,
      logX,
      width: 960,
      height: 350,
    });
    const scStage = document.getElementById("chart-explorer-scatter");
    scStage.innerHTML = scatterRes.svg;
    if (scStage.querySelector("svg")) bindTooltips(scStage.querySelector("svg"), scatterRes.tooltips);
  }

  // ---------- Tab 3: All 213 Data Table ----------
  const tableState = {
    sortCol: "rps",
    sortDir: "desc",
    expandedKey: null,
  };

  function initDataTab() {
    const fillSelect = (id, opts) => {
      const sel = document.getElementById(id);
      opts.forEach(([val, txt]) => {
        const o = document.createElement("option");
        o.value = val;
        o.textContent = txt;
        sel.appendChild(o);
      });
    };
    fillSelect("data-scenario", SCENARIOS.map((s) => [s.id, `${s.short} (${s.id})`]));
    fillSelect("data-db", DBS.map((d) => [d.id, d.name]));
    fillSelect("data-stack", STACKS.map((s) => [s.id, s.short]));
    fillSelect("data-net", NETWORKS.map((n) => [n.id, n.name]));

    ["data-search", "data-scenario", "data-db", "data-stack", "data-net", "data-cpu", "data-only-flagged"].forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener(id === "data-search" ? "input" : "change", renderDataTable);
    });

    document.getElementById("btn-reset-filters").addEventListener("click", () => {
      document.getElementById("data-search").value = "";
      document.getElementById("data-scenario").value = "";
      document.getElementById("data-db").value = "";
      document.getElementById("data-stack").value = "";
      document.getElementById("data-net").value = "";
      document.getElementById("data-cpu").value = "";
      document.getElementById("data-only-flagged").checked = false;
      renderDataTable();
    });

    document.getElementById("btn-export-csv").addEventListener("click", () => {
      const rows = getFilteredRows();
      const cols = [
        "label", "stack", "db", "net", "cpu_limit", "warm", "scenario", "concurrency",
        "duration_sec", "window_sec", "total_reqs", "success_reqs", "error_reqs",
        "rps", "mb_per_sec", "mean_ms", "p50_ms", "p90_ms", "p95_ms", "p99_ms", "max_ms",
        "api_cores", "api_throttled_pct", "api_cpu_us_per_req", "api_mem_cur_mb", "api_mem_peak_mb",
        "db_cores", "db_throttled_pct", "db_cpu_us_per_req", "db_mem_cur_mb", "db_mem_peak_mb",
        "total_cpu_us_per_req", "vm_cpu_pct",
      ];
      const csv = [
        cols.join(","),
        ...rows.map((r) => cols.map((c) => (r[c] === null || r[c] === undefined ? "" : String(r[c]))).join(",")),
      ].join("\n");
      downloadBlob(csv, "manybench-dados-filtrados.csv", "text/csv;charset=utf-8");
    });

    document.querySelectorAll("#all-data-table thead th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const col = th.getAttribute("data-sort");
        if (tableState.sortCol === col) {
          tableState.sortDir = tableState.sortDir === "desc" ? "asc" : "desc";
        } else {
          tableState.sortCol = col;
          tableState.sortDir = ["label", "scenario", "db", "net", "cpu_limit"].includes(col) ? "asc" : "desc";
        }
        renderDataTable();
      });
    });
  }

  function getFilteredRows() {
    const q = document.getElementById("data-search").value.trim().toLowerCase();
    const sc = document.getElementById("data-scenario").value;
    const db = document.getElementById("data-db").value;
    const st = document.getElementById("data-stack").value;
    const net = document.getElementById("data-net").value;
    const cpu = document.getElementById("data-cpu").value;
    const flagged = document.getElementById("data-only-flagged").checked;

    return RUNS.filter((r) => {
      if (sc && r.scenario !== sc) return false;
      if (db && r.db !== db) return false;
      if (st && r.stack !== st) return false;
      if (net && r.net !== net) return false;
      if (cpu && r.cpu_limit !== cpu) return false;
      if (flagged && r.flags.length === 0) return false;
      if (q) {
        const hay = `${r.label} ${r.stack} ${r.db} ${r.net} ${r.scenario} ${SCENARIO_MAP[r.scenario]?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderDataTable() {
    const rows = getFilteredRows();
    const { sortCol, sortDir } = tableState;
    rows.sort((a, b) => {
      const va = a[sortCol];
      const vb = b[sortCol];
      if (typeof va === "string" || typeof vb === "string") {
        const cmp = String(va || "").localeCompare(String(vb || ""));
        return sortDir === "asc" ? cmp : -cmp;
      }
      const na = va == null ? -1 : va;
      const nb = vb == null ? -1 : vb;
      return sortDir === "asc" ? na - nb : nb - na;
    });

    document.getElementById("data-count-label").textContent = `Exibindo ${rows.length} de ${RUNS.length} execuções`;

    document.querySelectorAll("#all-data-table thead th[data-sort]").forEach((th) => {
      th.classList.remove("sorted-asc", "sorted-desc");
      if (th.getAttribute("data-sort") === sortCol) {
        th.classList.add(sortDir === "asc" ? "sorted-asc" : "sorted-desc");
      }
    });

    const tbody = document.querySelector("#all-data-table tbody");
    const html = [];
    rows.forEach((r) => {
      const key = `${r.label}::${r.scenario}`;
      const isExp = tableState.expandedKey === key;
      const dbColor = DB_MAP[r.db]?.color || "#60a5fa";
      const flagsHtml = r.flags
        .map((f) => {
          const fl = FLAG_LABELS[f] || { text: f, danger: false };
          return `<span class="flag-tag ${fl.danger ? "danger" : ""}" title="${escHtml(fl.desc || "")}">${escHtml(fl.text)}</span>`;
        })
        .join("");

      html.push(`<tr class="data-row ${isExp ? "expanded" : ""}" data-row-key="${escHtml(key)}">
        <td><strong>${escHtml(r.label)}</strong></td>
        <td><code>${escHtml(r.scenario)}</code></td>
        <td><span class="db-pill"><span class="color-dot" style="background:${dbColor}"></span>${escHtml(r.db)}</span></td>
        <td>${escHtml(r.net)}</td>
        <td><code>${escHtml(r.cpu_limit)}</code></td>
        <td class="num"><strong>${r.total_reqs === 0 ? "0" : fmtNum(r.rps, r.rps >= 100 ? 1 : 2)}</strong></td>
        <td class="num">${r.total_reqs === 0 ? "—" : fmtNum(r.p50_ms, 2)}</td>
        <td class="num">${r.total_reqs === 0 ? "—" : fmtNum(r.p99_ms, 2)}</td>
        <td class="num">${r.total_cpu_us_per_req == null ? "N/A" : fmtCpuUs(r.total_cpu_us_per_req)}</td>
        <td class="num">${fmtNum(r.api_cores, 3)}</td>
        <td class="num">${r.db_cores > 0 ? fmtNum(r.db_cores, 3) : "—"}</td>
        <td class="num">${fmtNum(r.api_mem_cur_mb, 1)} MB</td>
        <td class="num">${r.db_mem_cur_mb > 0 ? fmtNum(r.db_mem_cur_mb, 0) + " MB" : "—"}</td>
        <td class="num">${fmtNum(r.vm_cpu_pct, 1)}%</td>
        <td>${flagsHtml || '<span class="muted">—</span>'}</td>
      </tr>`);

      if (isExp) {
        const statuses = Object.entries(r.status_counts || {})
          .map(([k, v]) => `HTTP ${k}: ${fmtInt(v)}`)
          .join(", ") || "nenhuma concluída";
        const flagNotes = r.flags.length
          ? `<div class="inline-warn" style="margin-top:10px">${r.flags.map((f) => `<div><strong>${escHtml(FLAG_LABELS[f]?.text || f)}:</strong> ${escHtml(FLAG_LABELS[f]?.desc || "")}</div>`).join("")}</div>`
          : "";
        html.push(`<tr class="detail-row">
          <td colspan="15">
            <div class="detail-grid">
              <div class="detail-box">
                <h5>Carga e Latência</h5>
                <div class="detail-kv"><span>Requisições (ok / err)</span><span>${fmtInt(r.success_reqs)} / ${fmtInt(r.error_reqs)}</span></div>
                <div class="detail-kv"><span>Concorrência · Duração</span><span>${r.concurrency} · ${fmtNum(r.duration_sec, 2)}s</span></div>
                <div class="detail-kv"><span>Média / p50</span><span>${fmtNum(r.mean_ms, 2)} / ${fmtNum(r.p50_ms, 2)} ms</span></div>
                <div class="detail-kv"><span>p90 / p95</span><span>${fmtNum(r.p90_ms, 2)} / ${fmtNum(r.p95_ms, 2)} ms</span></div>
                <div class="detail-kv"><span>p99 / máx</span><span>${fmtNum(r.p99_ms, 2)} / ${fmtNum(r.max_ms, 2)} ms</span></div>
                <div class="detail-kv"><span>Transferência</span><span>${fmtNum(r.mb_per_sec, 2)} MB/s</span></div>
              </div>
              <div class="detail-box">
                <h5>Telemetria API (cgroup v2)</h5>
                <div class="detail-kv"><span>CPU média (cores)</span><span>${fmtNum(r.api_cores, 4)}</span></div>
                <div class="detail-kv"><span>CPU / req</span><span>${r.api_cpu_us_per_req == null ? "N/A" : fmtCpuUs(r.api_cpu_us_per_req)}</span></div>
                <div class="detail-kv"><span>User / System CPU</span><span>${fmtNum(r.api_user_us / 1e6, 2)}s / ${fmtNum(r.api_sys_us / 1e6, 2)}s</span></div>
                <div class="detail-kv"><span>Throttling CFS</span><span>${fmtNum(r.api_throttled_pct, 1)}%</span></div>
                <div class="detail-kv"><span>RAM atual / pico</span><span>${fmtNum(r.api_mem_cur_mb, 1)} / ${fmtNum(r.api_mem_peak_mb, 1)} MB</span></div>
              </div>
              <div class="detail-box">
                <h5>Telemetria Banco (cgroup v2)</h5>
                ${
                  r.db === "sqlite"
                    ? `<div class="muted">SQLite embarcado no processo da API (telemetria unificada no container da API).</div>`
                    : `<div class="detail-kv"><span>CPU média (cores)</span><span>${fmtNum(r.db_cores, 4)}</span></div>
                       <div class="detail-kv"><span>CPU / req</span><span>${r.db_cpu_us_per_req == null ? "N/A" : fmtCpuUs(r.db_cpu_us_per_req)}</span></div>
                       <div class="detail-kv"><span>User / System CPU</span><span>${fmtNum(r.db_user_us / 1e6, 2)}s / ${fmtNum(r.db_sys_us / 1e6, 2)}s</span></div>
                       <div class="detail-kv"><span>Throttling CFS</span><span>${fmtNum(r.db_throttled_pct, 1)}%</span></div>
                       <div class="detail-kv"><span>RAM atual / pico</span><span>${fmtNum(r.db_mem_cur_mb, 1)} / ${fmtNum(r.db_mem_peak_mb, 1)} MB</span></div>`
                }
              </div>
              <div class="detail-box">
                <h5>Janela &amp; Host</h5>
                <div class="detail-kv"><span>Janela cgroup (window_sec)</span><span>${fmtNum(r.window_sec, 3)}s</span></div>
                <div class="detail-kv"><span>Razão window/duration</span><span>${fmtNum(r.window_sec / Math.max(0.1, r.duration_sec), 2)}×</span></div>
                <div class="detail-kv"><span>CPU da VM (2 vCPU)</span><span>${fmtNum(r.vm_cpu_pct, 2)}%</span></div>
                <div class="detail-kv"><span>Bytes lidos</span><span>${fmtInt(r.bytes_read)} B</span></div>
                <div class="detail-kv"><span>Status HTTP</span><span>${escHtml(statuses)}</span></div>
              </div>
            </div>
            ${flagNotes}
          </td>
        </tr>`);
      }
    });

    tbody.innerHTML = html.join("") || `<tr><td colspan="15" class="muted" style="text-align:center;padding:24px">Nenhuma execução corresponde aos filtros.</td></tr>`;

    tbody.querySelectorAll("tr.data-row").forEach((tr) => {
      tr.addEventListener("click", () => {
        const k = tr.getAttribute("data-row-key");
        tableState.expandedKey = tableState.expandedKey === k ? null : k;
        renderDataTable();
      });
    });
  }

  // ---------- Downloads (Data JSON + Standalone HTML Presentation) ----------
  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildStaticChartBlock(title, subtitle, svgHtml, analysisHtml) {
    return `<div class="p-chart">
      <h3>${escHtml(title)}</h3>
      <p class="p-sub">${escHtml(subtitle)}</p>
      <div class="p-svg">${svgHtml}</div>
      <div class="p-note">${analysisHtml}</div>
    </div>`;
  }

  function generatePresentationHTML() {
    // Build static high-res SVG charts directly from DATA
    const mkRank = (sc, include1000 = false) => {
      let rows = RUNS.filter((r) => r.net === "loopback" && r.scenario === sc);
      if (!include1000) rows = rows.filter((r) => r.cpu_limit === "500m");
      rows = rows.filter((r) => !(r.stack === "java-spring" && !r.warm && RUNS.some((w) => w.stack === "java-spring" && w.db === r.db && w.warm && w.scenario === sc)));
      rows.sort((a, b) => b.rps - a.rps);
      return buildHorizontalDualAxisSVG({
        items: rows.map((r) => ({
          id: r.label,
          label: shortConfigName(r),
          v1: r.rps,
          v1Display: r.total_reqs === 0 ? "0 (timeout)" : METRIC_META.rps.fmt(r.rps),
          v2: r.total_cpu_us_per_req,
          color: DB_MAP[r.db]?.color || "#60a5fa",
          flagText: r.flags.includes("no_acid_tx") ? "⚠ sem ACID" : r.flags.includes("fts_state_drift") ? "⚠ drift" : "",
          ttHtml: "",
        })),
        m1Label: `Vazão em ${SCENARIO_MAP[sc].name} (RPS)`,
        m1Fmt: METRIC_META.rps.fmt,
        m2Label: "CPU total (µs/req)",
        m2Fmt: fmtCpuUs,
        width: 880,
        rowHeight: 28,
      }).svg;
    };

    const mkSqlitePg = (sc) => {
      const stacks = ["rust-poem", "go-stdlib", "node-express"];
      const series = [
        { name: "SQLite 500m", color: "#60a5fa", suffix: "_sqlite_loopback_500m" },
        { name: "SQLite 1000m", color: "#2563eb", suffix: "_sqlite_loopback_1000m" },
        { name: "Postgres 500m+500m", color: "#34d399", suffix: "_postgres_loopback_500m" },
      ];
      return buildGroupedDualAxisSVG({
        groups: stacks.map((st) => ({
          label: STACK_MAP[st].short,
          sublabel: "",
          bars: series.map((s) => {
            const r = findRun(`${st}${s.suffix}`, sc);
            return { series: s.name, value: r?.rps || 0, display: METRIC_META.rps.fmt(r?.rps || 0), color: s.color, v2: r?.total_cpu_us_per_req ?? null, ttHtml: "" };
          }),
        })),
        seriesLegend: series,
        y1Label: `RPS (${SCENARIO_MAP[sc].short})`,
        y1Fmt: METRIC_META.rps.fmt,
        y2Label: "CPU total (µs/req)",
        y2Fmt: fmtCpuUs,
        width: 860,
        height: 270,
      }).svg;
    };

    // Java cold vs warm Postgres
    const javaSvg = buildGroupedDualAxisSVG({
      groups: ["crud_read", "crud_write", "tx_orders", "io_in_tx", "fts_search", "join_report"].map((sc) => {
        const rc = findRun("java-spring_postgres_loopback_500m", sc);
        const rw = findRun("java-spring_postgres_loopback_500m_warm", sc);
        return {
          label: SCENARIO_MAP[sc].short,
          sublabel: rc && rw ? `${fmtNum(rw.rps / rc.rps, 2)}×` : "",
          bars: [
            { series: "JVM Fria", value: rc?.rps || 0, display: fmtNum(rc?.rps || 0, 0), color: "#94a3b8", ttHtml: "" },
            { series: "JVM Aquecida", value: rw?.rps || 0, display: fmtNum(rw?.rps || 0, 0), color: "#eab308", ttHtml: "" },
          ],
        };
      }),
      seriesLegend: [{ name: "JVM Fria", color: "#94a3b8" }, { name: "JVM Aquecida (warm)", color: "#eab308" }],
      y1Label: "RPS (Java 25 + PostgreSQL 17)",
      y1Fmt: METRIC_META.rps.fmt,
      width: 860,
      height: 260,
    }).svg;

    // Network crud_read
    const netSvg = buildGroupedDualAxisSVG({
      groups: [
        { key: "rust-poem_sqlite", name: "Rust · SQLite" },
        { key: "go-stdlib_sqlite", name: "Go · SQLite" },
        { key: "node-express_sqlite", name: "Express · SQLite" },
        { key: "go-stdlib_postgres", name: "Go · Postgres" },
      ].map((t) => ({
        label: t.name,
        sublabel: "",
        bars: [
          { id: "loopback", name: "Loopback (<1ms)", color: "#60a5fa" },
          { id: "tailscale", name: "Tailscale (~23ms)", color: "#34d399" },
          { id: "wan-cf", name: "WAN+CF (~166ms)", color: "#f59e0b" },
        ]
          .map((n) => {
            const r = findRun(`${t.key}_${n.id}_500m`, "crud_read");
            return r ? { series: n.name, value: r.rps, display: fmtNum(r.rps, 0), color: n.color, v2: r.api_cores, ttHtml: "" } : null;
          })
          .filter(Boolean),
      })),
      seriesLegend: [
        { name: "Loopback (<1ms)", color: "#60a5fa" },
        { name: "Tailscale (~23ms)", color: "#34d399" },
        { name: "WAN+CF (~166ms)", color: "#f59e0b" },
      ],
      y1Label: "RPS (crud_read)",
      y1Fmt: METRIC_META.rps.fmt,
      y2Label: "CPU API (cores)",
      y2Fmt: (v) => fmtNum(v, 2),
      width: 860,
      height: 270,
    }).svg;

    // TLS
    const tlsSvg = buildGroupedDualAxisSVG({
      groups: ["crud_read", "crud_write", "tx_orders", "join_report", "csv_export"].map((sc) => {
        const rp = findRun("go-stdlib_postgres_loopback_500m", sc);
        const rt = findRun("go-stdlib_postgres-tls_loopback_500m", sc);
        const d = ((rt.rps - rp.rps) / rp.rps) * 100;
        const c = ((rt.total_cpu_us_per_req - rp.total_cpu_us_per_req) / rp.total_cpu_us_per_req) * 100;
        return {
          label: SCENARIO_MAP[sc].short,
          sublabel: `${fmtNum(d, 1)}% RPS`,
          bars: [
            { series: "Plain", value: rp.rps, display: fmtNum(rp.rps, rp.rps >= 100 ? 0 : 1), color: "#34d399", ttHtml: "" },
            { series: "TLS", value: rt.rps, display: fmtNum(rt.rps, rt.rps >= 100 ? 0 : 1), color: "#38bdf8", v2: c, ttHtml: "" },
          ],
        };
      }),
      seriesLegend: [{ name: "Plain (sslmode=disable)", color: "#34d399" }, { name: "TLS (sslmode=require)", color: "#38bdf8" }],
      y1Label: "RPS (Go + PostgreSQL 17)",
      y1Fmt: METRIC_META.rps.fmt,
      y2Label: "Delta CPU/req (%)",
      y2Fmt: (v) => `+${fmtNum(v, 0)}%`,
      width: 860,
      height: 260,
    }).svg;

    const envHtml = document.getElementById("env-specs").innerHTML;
    const scenariosHtml = document.getElementById("scenarios-table").outerHTML;
    const coverageHtml = document.getElementById("coverage-table").outerHTML;
    const winnersHtml = document.getElementById("summary-winners-table").outerHTML;
    const dbCardsHtml = document.getElementById("db-cards").innerHTML;
    const stackCardsHtml = document.getElementById("stack-cards").innerHTML;
    const caveatsHtml = document.getElementById("caveats-list").innerHTML;
    const findingsHtml = document.getElementById("headline-findings").innerHTML;

    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>ManyBench — Apresentação Completa de Resultados</title>
<style>
  :root {
    --bg:#0e1014; --bg-subtle:#13161c; --surface:#171b22; --border:#252b36; --border-strong:#343d4c;
    --text:#e6e9ef; --text-muted:#98a2b3; --text-faint:#6b7485; --accent:#60a5fa; --axis2:#f472b6;
    --ok:#34d399; --warn:#f59e0b; --warn-soft:rgba(245,158,11,.12); --danger:#f87171; --danger-soft:rgba(248,113,113,.12);
    --font-sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
    --font-mono:ui-monospace,SFMono-Regular,Menlo,monospace;
  }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font-family:var(--font-sans); font-size:14px; line-height:1.6; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 28px 24px 64px; }
  .topbar { display:flex; justify-content:space-between; align-items:center; gap:12px; padding-bottom:16px; border-bottom:1px solid var(--border); margin-bottom:28px; flex-wrap:wrap; }
  .topbar h1 { margin:0; font-size:24px; }
  .topbar p { margin:3px 0 0; color:var(--text-muted); font-size:13px; }
  .print-btn { background:var(--accent); color:#0b0e14; border:none; border-radius:6px; padding:8px 14px; font-weight:600; font-size:13px; cursor:pointer; }
  h2 { font-size:19px; margin:34px 0 10px; padding-bottom:6px; border-bottom:1px solid var(--border); }
  h3 { font-size:15px; margin:0 0 6px; }
  h4 { font-size:14px; margin:0 0 5px; }
  code { font-family:var(--font-mono); font-size:0.88em; background:var(--bg-subtle); border:1px solid var(--border); padding:1px 4px; border-radius:4px; }
  .muted { color:var(--text-muted); font-size:12.8px; }
  .findings-list, .pros-cons-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
  .finding-item, .tech-card, .caveat-card, .p-chart { background:var(--surface); border:1px solid var(--border); border-radius:8px; padding:14px 16px; break-inside:avoid; }
  .finding-item { border-left:3px solid var(--accent); }
  .finding-item p, .caveat-card p { margin:0; color:var(--text-muted); font-size:13px; }
  .p-chart { margin-bottom:16px; }
  .p-sub { margin:0 0 10px; color:var(--text-muted); font-size:12.5px; }
  .p-svg svg { width:100%; height:auto; display:block; }
  .p-note { margin-top:10px; padding-top:10px; border-top:1px solid var(--border); color:var(--text-muted); font-size:13px; }
  .p-note strong, .finding-item strong { color:var(--text); }
  .inline-warn { margin-top:8px; padding:8px 10px; border-radius:6px; background:var(--warn-soft); border:1px solid rgba(245,158,11,.3); color:var(--text); font-size:12.5px; }
  .spec-list { display:grid; gap:6px; background:var(--surface); border:1px solid var(--border); border-radius:8px; padding:14px 16px; }
  .spec-row { display:grid; grid-template-columns:150px 1fr; gap:8px; border-bottom:1px solid var(--border); padding-bottom:6px; font-size:13px; }
  .spec-row:last-child { border-bottom:none; padding-bottom:0; }
  .spec-row dt { color:var(--text-muted); } .spec-row dd { margin:0; }
  table { width:100%; border-collapse:collapse; font-size:12.5px; background:var(--surface); border:1px solid var(--border); border-radius:8px; overflow:hidden; margin-top:10px; }
  th, td { text-align:left; padding:7px 9px; border-bottom:1px solid var(--border); vertical-align:top; }
  th { background:var(--bg-subtle); color:var(--text-muted); font-size:11px; text-transform:uppercase; }
  .num { text-align:right; font-family:var(--font-mono); font-variant-numeric:tabular-nums; }
  .pc-cols { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:8px; }
  .pc-list { margin:4px 0 0; padding-left:16px; color:var(--text-muted); font-size:12.5px; }
  .pc-list-title { font-size:11px; text-transform:uppercase; font-weight:600; margin:0; }
  .pc-list-title.pro { color:var(--ok); } .pc-list-title.con { color:var(--warn); }
  .tech-card-head { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border); padding-bottom:6px; margin-bottom:6px; }
  .tech-title { display:flex; align-items:center; gap:8px; }
  .color-dot { width:9px; height:9px; border-radius:50%; display:inline-block; }
  .tech-meta { font-family:var(--font-mono); font-size:11px; color:var(--text-faint); }
  .tech-foot { margin-top:8px; padding-top:8px; border-top:1px solid var(--border); font-size:12.5px; color:var(--text-muted); }
  .caveats-list { display:grid; gap:10px; }
  .caveat-head { display:flex; align-items:center; gap:8px; margin-bottom:4px; }
  .caveat-affected { font-family:var(--font-mono); font-size:11.5px; color:var(--text-faint); margin-bottom:4px; }
  .caveat-fix { font-size:12.5px; margin-top:6px; }
  .sev-badge { font-family:var(--font-mono); font-size:10.5px; text-transform:uppercase; padding:2px 6px; border-radius:4px; font-weight:600; }
  .sev-alta { background:var(--danger-soft); color:var(--danger); } .sev-media { background:var(--warn-soft); color:var(--warn); } .sev-baixa { background:rgba(96,165,250,.15); color:var(--accent); }
  .svg-grid { stroke:var(--border); stroke-width:1; stroke-dasharray:2 3; }
  .svg-axis-line { stroke:var(--border-strong); stroke-width:1; }
  .svg-tick { fill:var(--text-muted); font-size:10.5px; font-family:var(--font-mono); }
  .svg-label { fill:var(--text); font-size:11.5px; }
  .svg-sublabel { fill:var(--text-faint); font-size:10px; font-family:var(--font-mono); }
  @media print {
    :root { --bg:#ffffff; --bg-subtle:#f4f6f8; --surface:#ffffff; --border:#d8dde6; --border-strong:#aeb8c8; --text:#111827; --text-muted:#4b5563; --text-faint:#6b7280; --accent:#2563eb; --axis2:#db2777; }
    .print-btn { display:none; }
    body { font-size:12px; }
    .findings-list, .pros-cons-grid { grid-template-columns:1fr; }
  }
</style>
</head>
<body>
<div class="wrap">
  <div class="topbar">
    <div>
      <h1>ManyBench — Apresentação de Resultados</h1>
      <p>28 configurações · 213 execuções · 7 stacks · 4 bancos · ARM64 K3s (0.5 vCPU) · Gerado em ${new Date().toLocaleDateString("pt-BR")}</p>
    </div>
    <button class="print-btn" onclick="window.print()">Imprimir / Salvar PDF</button>
  </div>

  <h2>1. Resumo Executivo</h2>
  <div class="findings-list">${findingsHtml}</div>

  <h2>2. Funcionalidades Testadas e Ambientes</h2>
  <dl class="spec-list">${envHtml}</dl>
  <h3 style="margin-top:18px">Os 8 cenários (base idêntica de 65.050 linhas)</h3>
  ${scenariosHtml}
  <h3 style="margin-top:18px">Matriz de cobertura</h3>
  ${coverageHtml}

  <h2>3. Gráficos e Análise Técnica</h2>
  ${buildStaticChartBlock("3.1 Leitura Simples (crud_read · Loopback 500m)", "Barras = RPS | Linha rosa = CPU total (µs/req)", mkRank("crud_read", true), C1_NOTES.crud_read)}
  ${buildStaticChartBlock("3.2 Relatório com 4 Tabelas (join_report · Loopback 500m)", "Barras = RPS | Linha rosa = CPU total (µs/req)", mkRank("join_report", true), C1_NOTES.join_report)}
  ${buildStaticChartBlock("3.3 HTTP dentro da Transação (io_in_tx · 25 ms)", "Expõe o teto de escritor único do SQLite (~36,8 RPS) vs MVCC do Postgres/MySQL", mkRank("io_in_tx", false), C1_NOTES.io_in_tx)}
  ${buildStaticChartBlock("3.4 SQLite 500m vs 1000m vs PostgreSQL 17 (crud_read)", "Comparação em metade da CPU (500m) e no mesmo orçamento total (1.0 vCPU)", mkSqlitePg("crud_read"), C2_NOTES.crud_read)}
  ${buildStaticChartBlock("3.5 SQLite 500m vs 1000m vs PostgreSQL 17 (join_report)", "Escalabilidade quase linear do SQLite em CPU-bound vs teto do Postgres em 500m", mkSqlitePg("join_report"), C2_NOTES.join_report)}
  ${buildStaticChartBlock("3.6 Java 25 + Spring Boot 4: JVM Fria vs Aquecida (PostgreSQL 17)", "Impacto do compilador C2 JIT sob teto de 0.5 vCPU", javaSvg, "Sob 500m, o JIT leva 20–40s de carga para atingir regime permanente (salto de 5,36× em crud_read e 4,31× em crud_write).")}
  ${buildStaticChartBlock("3.7 Rede Real: Loopback vs Tailscale (~23 ms) vs Cloudflare WAN (~166 ms)", "Barras = RPS em crud_read | Pontos rosa = CPU API (cores)", netSvg, "A latência de 23 ms comprime o RPS para 1.191–1.343, mas Rust consome 40% menos CPU que Node Express (0,253 vs 0,421 cores).")}
  ${buildStaticChartBlock("3.8 PostgreSQL 17 Interno: Plain vs TLS (sslmode=require)", "go-stdlib em ARM64 com pool persistente | Pontos rosa = aumento de CPU/req (%)", tlsSvg, "AES-GCM custou -12,8% em crud_read (+23,3% CPU/req) e -20,0% em tx_orders (+20,1% CPU/req), mas apenas -4% a -5% em join_report e csv_export.")}

  <h2>4. Resumo Técnico de Vencedores (Loopback 500m)</h2>
  ${winnersHtml}

  <h2>5. Pontos Fortes, Fracos e Comparações</h2>
  <h3>Bancos de dados</h3>
  <div class="pros-cons-grid">${dbCardsHtml}</div>
  <h3 style="margin-top:18px">Stacks e frameworks</h3>
  <div class="pros-cons-grid">${stackCardsHtml}</div>

  <h2>6. Problemas, Ressalvas e Inconsistências Encontradas</h2>
  <div class="caveats-list">${caveatsHtml}</div>
</div>
</body>
</html>`;
  }

  // ---------- Tabs & Theme ----------
  function initTabs() {
    const tabBtns = Array.from(document.querySelectorAll(".tab-btn"));
    const indicator = document.querySelector(".tab-indicator");

    function moveIndicator(btn) {
      if (!indicator || !btn) return;
      indicator.style.width = btn.offsetWidth + "px";
      indicator.style.transform = `translateX(${btn.offsetLeft}px)`;
    }

    function activate(tabId) {
      tabBtns.forEach((b) => {
        const active = b.getAttribute("data-tab") === tabId;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
        if (active) moveIndicator(b);
      });
      document.querySelectorAll(".tab-panel").forEach((p) => {
        const active = p.id === `panel-${tabId}`;
        p.classList.toggle("active", active);
        p.hidden = !active;
      });
      if (tabId === "explorador") renderExplorer();
      if (tabId === "dados") renderDataTable();
    }

    tabBtns.forEach((b) => b.addEventListener("click", () => activate(b.getAttribute("data-tab"))));
    window.addEventListener("resize", () => moveIndicator(document.querySelector(".tab-btn.active")));
    requestAnimationFrame(() => moveIndicator(document.querySelector(".tab-btn.active")));
  }

  function initTheme() {
    const btn = document.getElementById("btn-theme");
    const label = document.getElementById("theme-label");
    const saved = localStorage.getItem("manybench-theme");
    const apply = (theme) => {
      document.documentElement.setAttribute("data-theme", theme);
      label.textContent = theme === "dark" ? "Claro" : "Escuro";
    };
    apply(saved === "light" ? "light" : "dark");
    btn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      localStorage.setItem("manybench-theme", next);
      apply(next);
    });
  }

  // ---------- Wire Controls & Boot ----------
  function init() {
    initTheme();
    initTabs();
    renderStaticSections();

    // Chart 1 controls
    makePills("c1-scenarios", SCENARIOS.map((s) => ({ id: s.id, label: s.short })), presState.c1Scenario, (id) => {
      presState.c1Scenario = id;
      renderChart1();
    });
    ["c1-axis2", "c1-include-1000m", "c1-include-cold"].forEach((id) =>
      document.getElementById(id).addEventListener("change", renderChart1)
    );
    renderChart1();

    // Chart 2 controls
    makePills(
      "c2-scenarios",
      [
        { id: "crud_read", label: "Simples: CRUD Read" },
        { id: "crud_write", label: "Simples: CRUD Write" },
        { id: "join_report", label: "Complexo: Join 4x" },
        { id: "fts_search", label: "Complexo: FTS" },
        { id: "tx_orders", label: "Transacional: TX Orders" },
        { id: "csv_export", label: "Streaming: CSV 50k" },
        { id: "io_in_tx", label: "Gargalo: I/O in TX" },
      ],
      presState.c2Scenario,
      (id) => {
        presState.c2Scenario = id;
        renderChart2();
      }
    );
    document.getElementById("c2-axis2").addEventListener("change", renderChart2);
    renderChart2();

    // Chart 3 controls
    document.querySelectorAll("#c3-mode .seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#c3-mode .seg-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        presState.c3Mode = b.getAttribute("data-mode");
        renderChart3();
      });
    });
    makePills("c3-scenarios", SCENARIOS.map((s) => ({ id: s.id, label: s.short })), presState.c3Scenario, (id) => {
      presState.c3Scenario = id;
      renderChart3();
    });
    document.getElementById("c3-axis2").addEventListener("change", renderChart3);
    renderChart3();

    // Chart 4 controls
    document.querySelectorAll("#c4-pair .seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#c4-pair .seg-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        presState.c4Pair = b.getAttribute("data-pair");
        renderChart4();
      });
    });
    renderChart4();

    // Chart 5 controls
    document.querySelectorAll("#c5-db .seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#c5-db .seg-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        presState.c5Db = b.getAttribute("data-db");
        renderChart5();
      });
    });
    renderChart5();

    // Chart 6 & 7 controls
    document.getElementById("c6-scenario").addEventListener("change", renderChart6);
    document.getElementById("c6-axis2").addEventListener("change", renderChart6);
    renderChart6();

    document.getElementById("c7-axis2").addEventListener("change", renderChart7);
    renderChart7();

    // Tab 2 & Tab 3 init
    initExplorer();
    initDataTab();
    document.getElementById("tab-data-count").textContent = String(RUNS.length);

    // Header downloads
    document.getElementById("btn-download-data").addEventListener("click", () => {
      downloadBlob(JSON.stringify(DATA, null, 2), "manybench-dados.json", "application/json;charset=utf-8");
    });
    document.getElementById("btn-download-presentation").addEventListener("click", () => {
      downloadBlob(generatePresentationHTML(), "manybench-apresentacao.html", "text/html;charset=utf-8");
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
