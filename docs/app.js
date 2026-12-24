(() => {
  "use strict";

  const DATA = window.MANYBENCH_DATA;
  if (!DATA) return;

  const RUNS = DATA.runs;
  const SCENARIOS = DATA.scenarios;
  const TOPOLOGIES = DATA.topologies;
  const DBS = DATA.databases;
  const STACKS = DATA.stacks;
  const NETWORKS = DATA.networks;

  const SCENARIO_MAP = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));
  const TOPO_MAP = Object.fromEntries(TOPOLOGIES.map((t) => [t.id, t]));
  const DB_MAP = Object.fromEntries(DBS.map((d) => [d.id, d]));
  const STACK_MAP = Object.fromEntries(STACKS.map((s) => [s.id, s]));

  // Below this gap we do not call a winner. From 3 repeated runs: reads mostly vary under 6%,
  // anything that writes can reach ~20% (SQLite tx_orders far more).
  const tiePct = (scenario) => (WRITE_SCENARIOS.has(scenario) ? 20 : 10);

  const METRIC_META = {
    rps: { label: "RPS", fmt: (v) => fmtRps(v) },
    p50_ms: { label: "p50 (ms)", fmt: (v) => fmtMs(v) },
    p95_ms: { label: "p95 (ms)", fmt: (v) => fmtMs(v) },
    p99_ms: { label: "p99 (ms)", fmt: (v) => fmtMs(v) },
    total_cpu_us_per_req: { label: "CPU (µs/req)", fmt: (v) => fmtCpuUs(v) },
    api_cores: { label: "API cores", fmt: (v) => fmtNum(v, 2) },
    db_cores: { label: "DB cores", fmt: (v) => fmtNum(v, 2) },
    api_mem_anon_mb: { label: "RAM API anon", fmt: (v) => fmtNum(v, 1) + " MB" },
    db_mem_cur_mb: { label: "RAM DB", fmt: (v) => fmtNum(v, 0) + " MB" },
    mb_per_sec: { label: "MB/s", fmt: (v) => fmtNum(v, 2) + " MB/s" },
  };

  const FLAG_META = {
    all_errors: { text: "erro/timeout", cls: "danger", desc: "0 requisições concluídas com sucesso." },
    partial_errors: { text: "erros", cls: "danger", desc: "Parte das requisições retornou erro." },
    async_commit: { text: "async", cls: "", desc: "Commit assíncrono (PG off / MySQL flush=2)." },
    sqlite_full: { text: "FULL", cls: "", desc: "SQLite synchronous=FULL (fsync por commit)." },
    sqlite_batch: { text: "batch", cls: "", desc: "SQLite NORMAL + agrupamento SAVEPOINT." },
    sqlite_batch_full: { text: "batch-FULL", cls: "", desc: "SQLite FULL + agrupamento SAVEPOINT (group commit)." },
    tls_enabled: { text: "TLS", cls: "", desc: "Conexão criptografada com o banco." },
  };

  // ---------- Formatters ----------
  function fmtNum(v, dec = 1) {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function fmtInt(v) {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    return Math.round(Number(v)).toLocaleString("pt-BR");
  }

  function fmtRps(v) {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    if (v === 0) return "0";
    if (v >= 1000) return fmtInt(v);
    if (v >= 100) return fmtNum(v, 0);
    return fmtNum(v, 1);
  }

  function fmtMs(v) {
    if (v === null || v === undefined || Number.isNaN(v) || v <= 0) return "—";
    if (v >= 10000) return fmtNum(v / 1000, 1) + "s";
    if (v >= 1000) return fmtNum(v / 1000, 2) + "s";
    if (v >= 100) return fmtNum(v, 0) + "ms";
    return fmtNum(v, 1) + "ms";
  }

  function fmtCpuUs(v) {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    if (v >= 100000) return fmtNum(v / 1000, 1) + " ms";
    if (v >= 10000) return fmtNum(v / 1000, 2) + " ms";
    return fmtNum(v, v >= 100 ? 0 : 1) + " µs";
  }

  function fmtPct(delta) {
    if (delta === null || delta === undefined || Number.isNaN(delta)) return "—";
    const sign = delta > 0.4 ? "+" : "";
    return `${sign}${fmtNum(delta, 0)}%`;
  }

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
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

  function findRun(filterFn) {
    return RUNS.find(filterFn) || null;
  }

  function getRun(stack, db, arch, scenario, dbMode = "durable") {
    return RUNS.find(
      (r) => r.stack === stack && r.db === db && r.arch === arch && r.scenario === scenario && r.db_mode === dbMode
    ) || null;
  }

  // Commit durability only matters where the scenario writes. Reads were measured once
  // per config (in the default mode), so they are shared by both tiers.
  const WRITE_SCENARIOS = new Set(["mixed_workload", "crud_write", "tx_orders", "io_in_tx", "image_upload"]);
  // "typical" is how each DB is normally deployed: SQLite WAL + NORMAL, PG/MySQL/Mongo with their
  // durable defaults (db_mode "durable"). "strict"/"async" compare equal durability instead.
  const TIER_LABEL = { typical: "no uso típico", strict: "com fsync por commit", async: "sem fsync por commit" };
  const inTier = (r, tier) => (tier === "typical" ? r.db_mode === "durable" : r.durability_tier === tier);

  /** Representative (unbatched) run of a config within one durability tier; null when not measured. */
  function getTierRun(stack, db, arch, scenario, tier) {
    if (!WRITE_SCENARIOS.has(scenario)) return getRun(stack, db, arch, scenario);
    return RUNS.filter(
      (r) =>
        r.stack === stack &&
        r.db === db &&
        r.arch === arch &&
        r.scenario === scenario &&
        inTier(r, tier) &&
        r.db_mode !== "tls" &&
        !r.is_batch
    ).sort((a, b) => b.rps - a.rps)[0] || null;
  }

  const PERF_SORT_KEYS = new Set([
    "rps",
    "p50_ms",
    "p90_ms",
    "p95_ms",
    "p99_ms",
    "mean_ms",
    "max_ms",
    "total_cpu_us_per_req",
    "api_cpu_us_per_req",
    "db_cpu_us_per_req",
    "mb_per_sec",
  ]);
  const LATENCY_SORT_KEYS = new Set(["p50_ms", "p90_ms", "p95_ms", "p99_ms", "mean_ms", "max_ms"]);

  function isMissingMetric(r, key) {
    const v = r[key];
    if (v === null || v === undefined || Number.isNaN(v)) return true;
    if (PERF_SORT_KEYS.has(key) && (r.success_reqs === 0 || r.rps === 0)) return true;
    if (LATENCY_SORT_KEYS.has(key) && v <= 0) return true;
    return false;
  }

  function compareMetric(a, b, key, dir) {
    const aMiss = isMissingMetric(a, key);
    const bMiss = isMissingMetric(b, key);
    if (aMiss && bMiss) return 0;
    if (aMiss) return 1;
    if (bMiss) return -1;
    return dir === "desc" ? b[key] - a[key] : a[key] - b[key];
  }

  const SHORT_STACK = {
    "rust-poem-rusqlite": "Rust (rusqlite)",
    "go-stdlib-cgo": "Go (CGO)",
    "rust-poem": "Rust (sqlx)",
    "go-stdlib": "Go",
    "go-gin": "Go Gin",
    "node-express": "Express",
    "node-nestjs": "NestJS",
    "java-spring": "Java",
    "node-express-mongo": "Express",
  };
  const SHORT_DB = {
    sqlite: "SQLite",
    postgres: "PG",
    mysql: "MySQL",
    mongodb: "MongoDB",
  };

  function shortConfigName(r) {
    const st = SHORT_STACK[r.stack] || STACK_MAP[r.stack]?.short || r.stack;
    const db = SHORT_DB[r.db] || DB_MAP[r.db]?.name || r.db;
    const tags = [];
    if (r.arch === "in-process-500m") tags.push("500m");
    else if (r.arch === "k8s-pod") tags.push("2-Pod K8s");
    else if (r.arch === "k8s-gke-sim") tags.push("2-Pod GKE");
    if (r.db_mode === "async") tags.push("async");
    if (r.db_mode === "full") tags.push("FULL");
    if (r.db_mode === "batch") tags.push("batch");
    if (r.db_mode === "batch-full") tags.push("batch-FULL");
    if (r.db_mode === "tls") tags.push("TLS");
    if (r.db === "sqlite" && r.db_mode === "durable" && WRITE_SCENARIOS.has(r.scenario)) tags.push("NORMAL");
    return `${st} · ${db}${tags.length ? " (" + tags.join(", ") + ")" : ""}`;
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
    const topo = TOPO_MAP[r.arch]?.name || r.arch;
    const rows = [
      ["RPS", r.success_reqs === 0 ? `0 (${r.error_reqs} err)` : fmtRps(r.rps)],
      ["Rodadas", r.repeats > 1 ? `${r.repeats} (${fmtRps(r.rps_min)} a ${fmtRps(r.rps_max)} RPS)` : "1"],
      ["p50 / p99", r.success_reqs === 0 ? "erro/timeout" : `${fmtMs(r.p50_ms)} / ${fmtMs(r.p99_ms)}`],
      ["CPU/req", fmtCpuUs(r.total_cpu_us_per_req)],
      ["Cores API / DB", `${fmtNum(r.api_cores, 2)} / ${fmtNum(r.db_cores, 2)}`],
      ["RAM API anon", `${fmtNum(r.api_mem_anon_mb, 1)} MB`],
      ...(r.db_mem_cur_mb > 0 ? [["RAM DB", `${fmtNum(r.db_mem_cur_mb, 0)} MB`]] : []),
      ...extra,
    ];
    return `<div class="tt-title">${esc(shortConfigName(r))}</div>
      <div class="tt-sub">${esc(topo)} · ${esc(r.cpu_limit)} · ${esc(r.db_mode)}</div>
      ${rows.map(([k, v]) => `<div class="tt-row"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join("")}`;
  }

  // ---------- SVG Chart Primitives ----------
  /**
   * Clean editorial horizontal bar chart with aligned monospace metric columns on the right.
   * items: [{ type: 'divider', label } | { label, sub, value, valueDisplay, color, deltaText, deltaCls, col3, cpuBar: {api, db, cap}, col4, ttHtml }]
   */
  function buildTabularBarSVG({ items, colHeaders, maxVal = null, width = 960 }) {
    const dataRows = items.filter((it) => it.type !== "divider");
    if (!dataRows.length) return { svg: `<p class="muted">Sem dados para esta combinação.</p>`, tooltips: {} };

    const padT = 26;
    const padB = 22;
    const barX = 228;
    const barW = 356;
    const colRpsX = 650;
    const colDeltaX = 720;
    const colP99X = 796;
    const colExtraX = 824; // width 136 -> right edge 960

    const max = niceMax(maxVal || Math.max(...dataRows.map((d) => Math.max(0, d.value || 0)), 0.1));
    const scaleX = (v) => barX + (Math.max(0, v || 0) / max) * barW;

    let y = padT;
    const rowY = [];
    items.forEach((it) => {
      if (it.type === "divider") {
        rowY.push({ y, h: 24, it });
        y += 24;
      } else {
        const h = 28;
        rowY.push({ y, h, it });
        y += h;
      }
    });
    const height = y + padB;

    let grid = "";
    let ticks = "";
    for (let i = 0; i <= 4; i++) {
      const r = i / 4;
      const gx = barX + r * barW;
      grid += `<line class="svg-grid" x1="${gx.toFixed(1)}" y1="${padT}" x2="${gx.toFixed(1)}" y2="${y}" />`;
      ticks += `<text class="svg-tick" x="${gx.toFixed(1)}" y="${y + 15}" text-anchor="middle">${esc(fmtRps(max * r))}</text>`;
    }

    const head = `
      <text class="svg-col-head" x="0" y="14">${esc(colHeaders[0] || "")}</text>
      <text class="svg-col-head" x="${colRpsX}" y="14" text-anchor="end">${esc(colHeaders[1] || "RPS")}</text>
      <text class="svg-col-head" x="${colDeltaX}" y="14" text-anchor="end">${esc(colHeaders[2] || "Δ")}</text>
      <text class="svg-col-head" x="${colP99X}" y="14" text-anchor="end">${esc(colHeaders[3] || "p99")}</text>
      <text class="svg-col-head" x="${width}" y="14" text-anchor="end">${esc(colHeaders[4] || "")}</text>
      <line class="svg-axis-line" x1="0" y1="${padT - 1}" x2="${width}" y2="${padT - 1}" />
    `;

    let body = "";
    const tooltips = {};
    let idx = 0;

    rowY.forEach(({ y: ry, h, it }) => {
      if (it.type === "divider") {
        body += `<line class="svg-grid" x1="0" y1="${ry + 6}" x2="${width}" y2="${ry + 6}" stroke-dasharray="2 3" />
          <text class="svg-col-head" x="0" y="${ry + 20}">${esc(it.label)}</text>`;
        return;
      }
      const cy = ry + h / 2;
      const bh = 14;
      const by = cy - bh / 2;
      const bw = Math.max(it.value > 0 ? 2 : 0, scaleX(it.value) - barX);
      const key = `tb_${idx++}`;
      tooltips[key] = it.ttHtml;

      const deltaFill = it.deltaCls === "pos" ? "var(--ok)" : it.deltaCls === "neg" ? "var(--danger)" : "var(--text-faint)";

      let extraSvg = "";
      if (it.cpuBar) {
        const cap = 1.0;
        const mw = 62;
        const apiW = Math.min(mw, (it.cpuBar.api / cap) * mw);
        const dbW = Math.min(mw - apiW, (it.cpuBar.db / cap) * mw);
        const tot = it.cpuBar.api + it.cpuBar.db;
        const bx = colExtraX;
        extraSvg = `
          <rect x="${bx}" y="${(cy - 4).toFixed(1)}" width="${mw}" height="8" rx="1.5" fill="var(--border)" />
          ${apiW > 0 ? `<rect x="${bx}" y="${(cy - 4).toFixed(1)}" width="${apiW.toFixed(1)}" height="8" rx="1.5" fill="#7b9ec7" />` : ""}
          ${dbW > 0 ? `<rect x="${(bx + apiW).toFixed(1)}" y="${(cy - 4).toFixed(1)}" width="${dbW.toFixed(1)}" height="8" rx="1.5" fill="#c98b3c" />` : ""}
          <text class="svg-sublabel" x="${width}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end">${esc(fmtNum(tot, 2))}c</text>
        `;
      } else if (it.col4 != null) {
        extraSvg = `<text class="svg-sublabel" x="${width}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" style="fill:var(--text-muted)">${esc(it.col4)}</text>`;
      }

      const labelSvg = `<text class="svg-label" x="0" y="${(cy + 4).toFixed(1)}">${esc(it.label)}</text>`;

      body += `<g class="svg-row-hover" data-tt="${key}">
        <rect class="row-hit" x="0" y="${ry}" width="${width}" height="${h}" rx="3" />
        ${labelSvg}
        <rect class="svg-bar" x="${barX}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" rx="2" fill="${it.color}" fill-opacity="0.9" />
        <text class="svg-val" x="${colRpsX}" y="${(cy + 4).toFixed(1)}" text-anchor="end" ${it.isError ? 'style="fill:var(--danger)"' : ""}>${esc(it.valueDisplay ?? fmtRps(it.value))}</text>
        <text class="svg-sublabel" x="${colDeltaX}" y="${(cy + 4).toFixed(1)}" text-anchor="end" style="fill:${deltaFill}">${esc(it.deltaText || "—")}</text>
        <text class="svg-sublabel" x="${colP99X}" y="${(cy + 4).toFixed(1)}" text-anchor="end" style="fill:var(--text-muted)">${esc(it.col3 || "—")}</text>
        ${extraSvg}
      </g>`;
    });

    const svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
      ${grid}${head}${body}
      <line class="svg-axis-line" x1="${barX}" y1="${padT}" x2="${barX}" y2="${y}" />
      ${ticks}
    </svg>`;
    return { svg, tooltips };
  }

  /**
   * Symmetric log2 diverging ratio chart: Left = Side A faster, Right = Side B faster.
   * rows: [{ type:'divider', label } | { label, aVal, bVal, aDisplay, bDisplay, ttHtml }]
   */
  function buildDivergingH2HSVG({ rows, leftName, rightName, leftColor, rightColor, width = 960 }) {
    const data = rows.filter((r) => r.type !== "divider");
    if (!data.length) return { svg: `<p class="muted">Sem cenários em comum para esta combinação.</p>`, tooltips: {} };

    const padT = 34;
    const padB = 22;
    const barL = 175;
    const barR = 710;
    const center = (barL + barR) / 2;
    const halfW = (barR - barL) / 2 - 44; // room for ratio text next to bar

    // Compute symmetric max log2 ratio (at least 1 = 2x)
    const maxLog = Math.max(
      1.0,
      ...data.map((d) => {
        if (d.aVal > 0 && d.bVal > 0) return Math.abs(Math.log2(d.bVal / d.aVal));
        return 0;
      })
    );
    const scaleCap = maxLog <= 1.1 ? 1.2 : maxLog <= 2.1 ? 2.2 : Math.ceil(maxLog * 1.08 * 2) / 2;

    let y = padT;
    const layout = [];
    rows.forEach((r) => {
      if (r.type === "divider") {
        layout.push({ y, h: 24, r });
        y += 24;
      } else {
        layout.push({ y, h: 30, r });
        y += 30;
      }
    });
    const height = y + padB;

    const head = `
      <text class="svg-col-head" x="0" y="14">Cenário</text>
      <text class="svg-col-head" x="${(center - 10).toFixed(1)}" y="14" text-anchor="end" style="fill:${leftColor}">← ${esc(leftName)} vence</text>
      <text class="svg-col-head" x="${(center + 10).toFixed(1)}" y="14" text-anchor="start" style="fill:${rightColor}">${esc(rightName)} vence →</text>
      <text class="svg-col-head" x="${width}" y="14" text-anchor="end">${esc(leftName)} / ${esc(rightName)} (RPS)</text>
      <line class="svg-axis-line" x1="0" y1="${padT - 4}" x2="${width}" y2="${padT - 4}" />
    `;

    // Reference ticks at 1x, 2x, 4x
    let grid = `<line class="svg-axis-line" x1="${center.toFixed(1)}" y1="${padT - 4}" x2="${center.toFixed(1)}" y2="${y}" />`;
    let ticks = `<text class="svg-tick" x="${center.toFixed(1)}" y="${y + 15}" text-anchor="middle">1×</text>`;
    [1, 2, 3].forEach((p) => {
      if (p <= scaleCap) {
        const dx = (p / scaleCap) * halfW;
        const mult = Math.pow(2, p) + "×";
        grid += `<line class="svg-grid" x1="${(center - dx).toFixed(1)}" y1="${padT}" x2="${(center - dx).toFixed(1)}" y2="${y}" />`;
        grid += `<line class="svg-grid" x1="${(center + dx).toFixed(1)}" y1="${padT}" x2="${(center + dx).toFixed(1)}" y2="${y}" />`;
        ticks += `<text class="svg-tick" x="${(center - dx).toFixed(1)}" y="${y + 15}" text-anchor="middle">${mult}</text>`;
        ticks += `<text class="svg-tick" x="${(center + dx).toFixed(1)}" y="${y + 15}" text-anchor="middle">${mult}</text>`;
      }
    });

    let body = "";
    const tooltips = {};
    let idx = 0;

    layout.forEach(({ y: ry, h, r }) => {
      if (r.type === "divider") {
        body += `<line class="svg-grid" x1="0" y1="${ry + 6}" x2="${width}" y2="${ry + 6}" stroke-dasharray="2 3" />
          <text class="svg-col-head" x="0" y="${ry + 20}">${esc(r.label)}</text>`;
        return;
      }
      const cy = ry + h / 2;
      const bh = 13;
      const by = cy - bh / 2;
      const key = `dv_${idx++}`;
      tooltips[key] = r.ttHtml;

      let barSvg = "";
      if (r.aVal > 0 && r.bVal > 0) {
        const ratio = r.bVal / r.aVal;
        const logR = Math.log2(ratio);
        const absPct = Math.abs((Math.max(r.aVal, r.bVal) / Math.min(r.aVal, r.bVal) - 1) * 100);
        const tie = absPct < tiePct(r.scenario);
        const bw = Math.max(2, (Math.abs(logR) / scaleCap) * halfW);
        const multText = Math.max(ratio, 1 / ratio) >= 1.5
          ? `${fmtNum(Math.max(ratio, 1 / ratio), 1)}×`
          : `+${fmtNum(absPct, 0)}%`;

        if (logR >= 0) {
          barSvg = `<rect class="svg-bar" x="${center.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" rx="2" fill="${tie ? "var(--text-faint)" : rightColor}" fill-opacity="0.88" />
            <text class="svg-sublabel" x="${(center + bw + 6).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" style="fill:${tie ? "var(--text-faint)" : "var(--text)"}">${tie ? "empate" : esc(multText)}</text>`;
        } else {
          barSvg = `<rect class="svg-bar" x="${(center - bw).toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" rx="2" fill="${tie ? "var(--text-faint)" : leftColor}" fill-opacity="0.88" />
            <text class="svg-sublabel" x="${(center - bw - 6).toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" style="fill:${tie ? "var(--text-faint)" : "var(--text)"}">${tie ? "empate" : esc(multText)}</text>`;
        }
      }

      body += `<g class="svg-row-hover" data-tt="${key}">
        <rect class="row-hit" x="0" y="${ry}" width="${width}" height="${h}" rx="3" />
        <text class="svg-label" x="0" y="${(cy + 4).toFixed(1)}">${esc(r.label)}</text>
        ${barSvg}
        <text class="svg-sublabel" x="${width}" y="${(cy + 4).toFixed(1)}" text-anchor="end" style="fill:var(--text-muted)">
          <tspan style="fill:${r.aVal >= r.bVal ? "var(--text)" : "var(--text-muted)"}">${esc(r.aDisplay)}</tspan>
          <tspan style="fill:var(--text-faint)">  /  </tspan>
          <tspan style="fill:${r.bVal >= r.aVal ? "var(--text)" : "var(--text-muted)"}">${esc(r.bDisplay)}</tspan>
        </text>
      </g>`;
    });

    const svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
      ${grid}${head}${body}${ticks}
    </svg>`;
    return { svg, tooltips };
  }

  /**
   * Compact horizontal delta strip (% change centered at 0) — used for TLS isolated cost.
   */
  function buildDeltaStripSVG({ rows, width = 960 }) {
    if (!rows.length) return { svg: `<p class="muted">Sem dados.</p>`, tooltips: {} };
    const padT = 24;
    const padB = 18;
    const barL = 170;
    const barR = 640;
    const maxAbs = Math.max(20, Math.ceil(Math.max(...rows.map((r) => Math.abs(r.deltaPct))) / 10) * 10);
    // Negative mostly, place 0 near right side (82% of bar span)
    const zeroX = barL + (barR - barL) * 0.82;
    const negSpan = zeroX - barL - 44;
    const posSpan = barR - zeroX - 36;

    const rowH = 26;
    const height = padT + rows.length * rowH + padB;

    let body = `
      <text class="svg-col-head" x="0" y="13">Cenário</text>
      <text class="svg-col-head" x="${zeroX.toFixed(1)}" y="13" text-anchor="middle">Δ RPS com TLS</text>
      <text class="svg-col-head" x="805" y="13" text-anchor="end">Plain → TLS (RPS)</text>
      <text class="svg-col-head" x="${width}" y="13" text-anchor="end">Δ CPU/req</text>
      <line class="svg-axis-line" x1="0" y1="${padT - 2}" x2="${width}" y2="${padT - 2}" />
      <line class="svg-axis-line" x1="${zeroX.toFixed(1)}" y1="${padT - 2}" x2="${zeroX.toFixed(1)}" y2="${padT + rows.length * rowH}" />
    `;
    const tooltips = {};
    rows.forEach((r, i) => {
      const ry = padT + i * rowH;
      const cy = ry + rowH / 2;
      const key = `tls_${i}`;
      tooltips[key] = r.ttHtml;
      const isNeg = r.deltaPct < 0;
      const span = isNeg ? negSpan : posSpan;
      const bw = Math.max(2, (Math.min(maxAbs, Math.abs(r.deltaPct)) / maxAbs) * span);
      const bx = isNeg ? zeroX - bw : zeroX;
      const color = Math.abs(r.deltaPct) < 5 ? "var(--text-faint)" : isNeg ? "var(--danger)" : "var(--ok)";
      const lx = isNeg ? bx - 6 : bx + bw + 6;
      const anchor = isNeg ? "end" : "start";

      body += `<g class="svg-row-hover" data-tt="${key}">
        <rect class="row-hit" x="0" y="${ry}" width="${width}" height="${rowH}" rx="3" />
        <text class="svg-label-muted" x="0" y="${(cy + 3.5).toFixed(1)}">${esc(r.label)}</text>
        <rect class="svg-bar" x="${bx.toFixed(1)}" y="${(cy - 5.5).toFixed(1)}" width="${bw.toFixed(1)}" height="11" rx="2" fill="${color}" fill-opacity="0.88" />
        <text class="svg-sublabel" x="${lx.toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="${anchor}" style="fill:${color}">${esc(fmtPct(r.deltaPct))}</text>
        <text class="svg-sublabel" x="805" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" style="fill:var(--text-muted)">${esc(r.pairDisplay)}</text>
        <text class="svg-sublabel" x="${width}" y="${(cy + 3.5).toFixed(1)}" text-anchor="end" style="fill:${r.deltaCpu > 5 ? "var(--warn)" : "var(--text-faint)"}">${esc(fmtPct(r.deltaCpu))}</text>
      </g>`;
    });

    const svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">${body}</svg>`;
    return { svg, tooltips };
  }

  /**
   * Explorer horizontal dual-axis SVG
   */
  function buildHorizontalDualAxisSVG({ items, m1Label, m1Fmt, m2Label = null, m2Fmt = null, width = 960, rowHeight = 28 }) {
    if (!items.length) return { svg: `<p class="muted">Sem dados para esse filtro.</p>`, tooltips: {} };
    const has2 = Boolean(m2Label && items.some((it) => it.v2 != null && !Number.isNaN(it.v2)));
    const padL = 210;
    const padR = 92;
    const padT = has2 ? 40 : 14;
    const padB = 26;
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
      bottomTicks += `<text class="svg-tick" x="${gx}" y="${padT + chartH + 15}" text-anchor="middle">${esc(m1Fmt(max1 * r))}</text>`;
      if (has2) {
        topAxis += `<text class="svg-tick" x="${gx}" y="${padT - 8}" text-anchor="middle" style="fill:var(--axis2)">${esc(m2Fmt(max2 * r))}</text>`;
      }
    }
    if (has2) {
      topAxis = `<g>
        <line x1="${padL}" y1="${padT - 1}" x2="${padL + chartW}" y2="${padT - 1}" stroke="var(--axis2)" stroke-opacity="0.45" />
        <text x="${padL + chartW}" y="11" text-anchor="end" style="fill:var(--axis2);font-size:10px;font-family:var(--font-mono)">${esc(m2Label)}</text>
        ${topAxis}
      </g>`;
    }

    let bars = "";
    const pts = [];
    const tooltips = {};
    items.forEach((it, i) => {
      const cy = padT + i * rowHeight + rowHeight / 2;
      const bh = 13;
      const by = cy - bh / 2;
      const bw = Math.max(it.v1 > 0 ? 2 : 0, x1(it.v1) - padL);
      const key = `h_${i}`;
      tooltips[key] = it.ttHtml;

      bars += `<g class="svg-row-hover" data-tt="${key}">
        <rect class="row-hit" x="0" y="${padT + i * rowHeight}" width="${width}" height="${rowHeight}" rx="2" />
        <text class="svg-label-muted" x="${padL - 10}" y="${cy + 3.5}" text-anchor="end">${esc(it.label)}</text>
        <rect class="svg-bar" x="${padL}" y="${by}" width="${bw.toFixed(1)}" height="${bh}" rx="2" fill="${it.color}" fill-opacity="0.88" />
        <text class="svg-tick" x="${(padL + bw + 7).toFixed(1)}" y="${cy + 3.5}" style="fill:var(--text)">${esc(it.v1Display ?? m1Fmt(it.v1))}</text>
      </g>`;
      if (has2 && it.v2 != null && !Number.isNaN(it.v2)) pts.push({ x: x2(it.v2), y: cy, key });
    });

    let overlay = "";
    if (has2 && pts.length) {
      const dPath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      overlay = `<g>
        <path d="${dPath}" fill="none" stroke="var(--axis2)" stroke-width="1.35" stroke-opacity="0.6" />
        ${pts.map((p) => `<circle class="svg-dot" data-tt="${p.key}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.6" fill="var(--axis2)" stroke="var(--surface)" stroke-width="1.4" />`).join("")}
      </g>`;
    }

    const svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
      ${grid}
      <line class="svg-axis-line" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" />
      <line class="svg-axis-line" x1="${padL}" y1="${padT + chartH}" x2="${padL + chartW}" y2="${padT + chartH}" />
      ${topAxis}${bars}${overlay}${bottomTicks}
      <text class="svg-sublabel" x="${padL + chartW}" y="${height - 2}" text-anchor="end">${esc(m1Label)}</text>
    </svg>`;
    return { svg, tooltips };
  }

  function buildScatterSVG({ points, xLabel, yLabel, xFmt, yFmt, logX = false, width = 960, height = 310 }) {
    const valid = points.filter((p) => p.x != null && p.y != null && !Number.isNaN(p.x) && !Number.isNaN(p.y) && (!logX || p.x > 0));
    if (!valid.length) return { svg: `<p class="muted">Sem pontos válidos.</p>`, tooltips: {} };

    const padL = 68, padR = 24, padT = 20, padB = 40;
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
      yTicks += `<text class="svg-tick" x="${padL - 8}" y="${gy + 3.5}" text-anchor="end">${esc(yFmt(maxY * r))}</text>`;
      const xv = logX ? Math.pow(10, Math.log10(minX) + r * (Math.log10(maxX) - Math.log10(minX))) : maxX * r;
      xTicks += `<text class="svg-tick" x="${gx}" y="${padT + chartH + 15}" text-anchor="middle">${esc(xFmt(xv))}</text>`;
    }

    const placed = [];
    const indexed = valid.map((p, idx) => ({ p, idx, cx: sx(p.x), cy: sy(p.y) }));
    const placements = new Map();
    [...indexed].sort((a, b) => a.cy - b.cy).forEach(({ p, idx, cx, cy }) => {
      const w = Math.min(150, p.shortLabel.length * 5.8 + 6), h = 13;
      const left = cx + 9 + w > padL + chartW;
      const cands = left
        ? [{ x: cx - 8, y: cy + 3.5, a: "end", bx: cx - 8 - w, by: cy - 8 }, { x: cx - 8, y: cy - 8, a: "end", bx: cx - 8 - w, by: cy - 19 }]
        : [{ x: cx + 8, y: cy + 3.5, a: "start", bx: cx + 8, by: cy - 8 }, { x: cx + 8, y: cy - 8, a: "start", bx: cx + 8, by: cy - 19 }];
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
        <circle class="svg-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.8" fill="${p.color}" fill-opacity="0.9" stroke="var(--surface)" stroke-width="1.4" />
        ${lp ? `<text class="svg-sublabel" x="${lp.x.toFixed(1)}" y="${lp.y.toFixed(1)}" text-anchor="${lp.a}" style="fill:var(--text-muted)">${esc(p.shortLabel)}</text>` : ""}
      </g>`;
    });

    const svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
      ${grid}
      <line class="svg-axis-line" x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" />
      <line class="svg-axis-line" x1="${padL}" y1="${padT + chartH}" x2="${padL + chartW}" y2="${padT + chartH}" />
      ${xTicks}${yTicks}${dots}
      <text class="svg-sublabel" x="${padL + chartW}" y="${height - 4}" text-anchor="end">${esc(xLabel)}${logX ? " (log)" : ""}</text>
      <text class="svg-sublabel" x="4" y="12">${esc(yLabel)}</text>
    </svg>`;
    return { svg, tooltips };
  }

  // ---------- Static Summary & Methodology ----------
  function renderStatic() {
    const m = DATA.meta;
    document.getElementById("header-meta").textContent =
      `${m.version} · ${m.total_configs} configs · ${m.total_runs} runs · ARM64 K3s · 0 erros SQL`;
    document.getElementById("print-footer").innerHTML =
      `<span>ManyBench ${esc(m.version)} · ${m.total_configs} configs · ${m.total_runs} execuções · ARM64 K3s</span><span>Gerado em ${esc(m.generated_at.slice(0, 10))}</span>`;

    // Dynamically derived headline KPIs
    const topMixed = [...RUNS.filter((r) => r.scenario === "mixed_workload" && inTier(r, "typical"))].sort((a, b) => b.rps - a.rps)[0];
    const rustPgSidecarMixed = getRun("rust-poem", "postgres", "sidecar-1000m", "mixed_workload");
    const rustPgGkeMixed = getRun("rust-poem", "postgres", "k8s-gke-sim", "mixed_workload");
    const gkeDrop = rustPgSidecarMixed && rustPgGkeMixed ? ((rustPgGkeMixed.rps - rustPgSidecarMixed.rps) / rustPgSidecarMixed.rps) * 100 : 0;

    const rustMyRead = getRun("rust-poem", "mysql", "sidecar-1000m", "crud_read");
    const rustPgRead = getRun("rust-poem", "postgres", "sidecar-1000m", "crud_read");
    const rustMyMixed = getRun("rust-poem", "mysql", "sidecar-1000m", "mixed_workload");
    const myLeadRead = rustMyRead && rustPgRead ? ((rustMyRead.rps / rustPgRead.rps) - 1) * 100 : 0;
    const pgLeadMixed = rustPgSidecarMixed && rustMyMixed ? rustPgSidecarMixed.rps / rustMyMixed.rps : 0;

    const minRamRun = [...RUNS.filter((r) => r.scenario === "crud_read" && r.api_mem_anon_mb > 0)].sort((a, b) => a.api_mem_anon_mb - b.api_mem_anon_mb)[0];

    const stats = [
      ["#1 Carga mista (75/15/10)", `${fmtRps(topMixed.rps)} RPS`, `${shortConfigName(topMixed)} · p99 ${fmtMs(topMixed.p99_ms)}`],
      ["Sidecar → 2-Pod GKE (PG)", fmtPct(gkeDrop), `${fmtRps(rustPgSidecarMixed.rps)} → ${fmtRps(rustPgGkeMixed.rps)} RPS no mixed (500m+500m + TLS)`],
      ["PG vs MySQL (Misto)", `${fmtNum(pgLeadMixed, 1)}×`, `PG vence mixed e analíticas · crud_read: ${Math.abs(myLeadRead) < tiePct("crud_read") ? "empate" : "MySQL à frente"} (MySQL ${fmtPct(myLeadRead)})`],
      ["Menor RAM da API (anon)", `${fmtNum(minRamRun.api_mem_anon_mb, 1)} MB`, `Rust 3–4 MB · Go ~8 MB · Express ~45–75 MB · Java ~449 MB`],
    ];
    document.getElementById("stat-strip").innerHTML = stats
      .map(([l, v, s]) => `<div class="stat-cell"><div class="stat-label">${esc(l)}</div><div class="stat-val">${esc(v)}</div><div class="stat-sub">${esc(s)}</div></div>`)
      .join("");

    // Methodology (inside collapsible <details>)
    const h = m.host;
    const lim = m.limits;
    document.getElementById("env-specs").innerHTML = [
      ["Host", `${h.arch} · ${h.cpu} · ${h.ram}`],
      ["Sistema", h.os],
      ["Disco", h.disk],
      ["Sidecar", lim.pod_shared],
      ["2-Pod rede", lim.two_pod],
      ["Paridade WAL", lim.wal_parity],
      ["Durabilidade", lim.durability],
      ["Conexões", lim.pool],
    ].map(([k, v]) => `<div class="kv-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");

    document.getElementById("networks-list").innerHTML = NETWORKS.map(
      (n) => `<div class="kv-row"><dt><strong>${esc(n.name)}</strong> (${esc(n.rtt)})</dt><dd>${esc(n.desc)}</dd></div>`
    ).join("");

    document.querySelector("#scenarios-table tbody").innerHTML = SCENARIOS.map(
      (s) => `<tr>
        <td><strong>${esc(s.short)}</strong> <span class="mono cell-dim">${esc(s.id)}</span></td>
        <td class="mono">${esc(s.endpoint)}</td>
        <td class="num">${s.concurrency}</td>
        <td class="mono">${esc(s.duration)}</td>
        <td>${esc(s.focus)}</td>
      </tr>`
    ).join("");

    const dbIds = ["sqlite", "postgres", "mysql", "mongodb"];
    document.querySelector("#coverage-table tbody").innerHTML = STACKS.map((st) => {
      const cells = dbIds.map((dbId) => {
        const list = RUNS.filter((r) => r.stack === st.id && r.db === dbId);
        if (!list.length) return `<td class="cell-dim">—</td>`;
        const tags = new Set();
        list.forEach((r) => {
          if (r.arch === "in-process-500m") tags.add("500m");
          if (r.arch === "in-process-1000m" && r.db_mode === "durable") tags.add("1000m");
          if (r.arch === "sidecar-1000m" && r.db_mode === "durable") tags.add("sidecar");
          if (r.arch === "k8s-pod") tags.add("2-Pod");
          if (r.arch === "k8s-gke-sim") tags.add("GKE-sim");
          if (r.db_mode === "async") tags.add("async");
          if (r.db_mode === "full") tags.add("FULL");
          if (r.db_mode === "batch") tags.add("batch");
          if (r.db_mode === "batch-full") tags.add("batch-FULL");
          if (r.db_mode === "tls") tags.add("TLS");
        });
        return `<td class="mono">${esc([...tags].join(", "))}</td>`;
      }).join("");
      return `<tr><td><strong>${esc(st.short)}</strong></td>${cells}</tr>`;
    }).join("");

    document.getElementById("db-list").innerHTML = DBS.map(
      (d) => `<div class="compare-row">
        <div>
          <div class="compare-name"><span class="dot" style="background:${d.color}"></span>${esc(d.name)}</div>
          <div class="compare-sub">${esc(d.config)}</div>
        </div>
        <div class="compare-col pros"><ul>${d.pros.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>
        <div class="compare-col cons"><ul>${d.cons.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>
      </div>`
    ).join("");

    document.getElementById("stack-list").innerHTML = STACKS.map((s) => {
      const sample = RUNS.find((r) => r.stack === s.id && r.arch === "sidecar-1000m" && r.db_mode === "durable" && r.scenario === "crud_read")
        || RUNS.find((r) => r.stack === s.id && r.scenario === "crud_read");
      const ram = sample ? `RAM anon ${fmtNum(sample.api_mem_anon_mb, 1)} MB` : "";
      return `<div class="compare-row">
        <div>
          <div class="compare-name"><span class="dot" style="background:${s.color}"></span>${esc(s.name)}</div>
          <div class="compare-sub">${esc(s.runtime)}${ram ? " · " + esc(ram) : ""}</div>
        </div>
        <div class="compare-col pros"><ul>${s.pros.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>
        <div class="compare-col cons"><ul>${s.cons.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>
      </div>`;
    }).join("");

    document.getElementById("caveats-list").innerHTML = DATA.caveats
      .map(
        (c) => `<div class="caveat-row">
          <span class="sev sev-${esc(c.severity)}">${esc(c.severity)}</span>
          <div class="caveat-body">
            <span class="caveat-title">${esc(c.title)}</span>
            <span class="caveat-scope">${esc(c.affected)}</span>
            <p class="caveat-text">${esc(c.detail)} <span class="caveat-fix">${esc(c.fix)}</span></p>
          </div>
        </div>`
      )
      .join("");
  }

  // ---------- Interactive Presentation State ----------
  const st = {
    mixedTier: "typical",
    mixedScope: "1000m",
    mixedColor: "db",
    archStack: "rust-poem",
    archDb: "postgres",
    archTier: "typical",
    archScenario: "mixed_workload",
    langEnv: "sqlite|in-process-1000m",
    langScenario: "mixed_workload",
    pairKey: "rust-poem-rusqlite|rust-poem",
    pairEnv: "sqlite|in-process-1000m",
    dbH2h: "rust-poem|sidecar-1000m",
    dbAllStack: "rust-poem",
    dbAllTier: "typical",
    dbAllScenario: "mixed_workload",
    durStack: "rust-poem-rusqlite",
    durScenario: "tx_orders",
  };

  function bindSeg(id, onPick) {
    const el = document.getElementById(id);
    if (!el) return;
    el.querySelectorAll(".seg-btn").forEach((b) => {
      b.addEventListener("click", () => {
        el.querySelectorAll(".seg-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        onPick(b.getAttribute("data-val"));
      });
    });
  }

  function makePills(id, items, activeId, onPick) {
    const el = document.getElementById(id);
    el.innerHTML = items.map((it) =>
      it.sep
        ? `<span class="pill-sep" aria-hidden="true"></span>`
        : `<button type="button" class="pill-btn ${it.id === activeId ? "active" : ""}" data-id="${esc(it.id)}">${esc(it.label)}</button>`
    ).join("");
    el.querySelectorAll(".pill-btn").forEach((b) => {
      b.addEventListener("click", () => {
        el.querySelectorAll(".pill-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        onPick(b.getAttribute("data-id"));
      });
    });
  }

  // ---------- Section 01: Mixed Workload Overview ----------
  function renderMixedOverview() {
    const scope = st.mixedScope;
    const colorBy = st.mixedColor;

    let rows = RUNS.filter((r) => r.scenario === "mixed_workload" && inTier(r, st.mixedTier));
    if (scope === "1000m") {
      rows = rows.filter((r) => (r.arch === "in-process-1000m" || r.arch === "sidecar-1000m") && r.db_mode !== "tls");
    }
    rows.sort((a, b) => b.rps - a.rps);

    const legendEl = document.getElementById("mixed-legend");
    if (legendEl) {
      const legendItems = colorBy === "arch"
        ? TOPOLOGIES.map((t) => `<span class="legend-item"><span class="swatch" style="background:${t.color}"></span>${esc(t.short)}</span>`)
        : DBS.map((d) => `<span class="legend-item"><span class="swatch" style="background:${d.color}"></span>${esc(d.name)}</span>`);
      legendEl.innerHTML = legendItems.join("");
    }

    const items = rows.map((r) => {
      const color = colorBy === "arch"
        ? (TOPO_MAP[r.arch]?.color || "#4f83cc")
        : (DB_MAP[r.db]?.color || "#4f83cc");
      const bd = r.breakdown || {};
      const extraTt = [
        ...(bd.read_small ? [["read_small p50", fmtMs(bd.read_small.latency_ms_p50)]] : []),
        ...(bd.read_complex ? [["read_complex p50", fmtMs(bd.read_complex.latency_ms_p50)]] : []),
        ...(bd.write ? [["write p50", fmtMs(bd.write.latency_ms_p50)]] : []),
        ...(bd.update ? [["update p50", fmtMs(bd.update.latency_ms_p50)]] : []),
      ];
      return {
        label: shortConfigName(r),
        value: r.rps,
        color,
        deltaText: fmtMs(r.p50_ms),
        deltaCls: "",
        col3: fmtMs(r.p99_ms),
        cpuBar: { api: r.api_cores, db: r.db_cores },
        ttHtml: runTooltipHtml(r, extraTt),
      };
    });

    const { svg, tooltips } = buildTabularBarSVG({
      items,
      colHeaders: ["Configuração", "RPS", "p50", "p99", "CPU (API · DB)"],
    });
    const frame = document.getElementById("chart-mixed-overview");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);

    const top = rows[0];
    const topPg = rows.find((r) => r.db === "postgres" && r.arch === "sidecar-1000m");
    const topMy = rows.find((r) => r.db === "mysql" && r.arch === "sidecar-1000m");
    const mongo = rows.find((r) => r.db === "mongodb");
    const cap = document.getElementById("mixed-caption");
    if (cap && top) {
      const parts = [
        `<strong>Líder ${TIER_LABEL[st.mixedTier]}:</strong> ${shortConfigName(top)} com <strong>${fmtRps(top.rps)} RPS</strong> (p50 ${fmtMs(top.p50_ms)}, p99 ${fmtMs(top.p99_ms)}).`,
      ];
      if (topPg) parts.push(`Melhor PostgreSQL 17: <strong>${fmtRps(topPg.rps)} RPS</strong> (p99 ${fmtMs(topPg.p99_ms)}).`);
      if (topMy) parts.push(`Melhor MySQL 8.4: <strong>${fmtRps(topMy.rps)} RPS</strong> (p99 ${fmtMs(topMy.p99_ms)}).`);
      if (mongo) parts.push(`MongoDB 8 RS ACID: <strong>${fmtRps(mongo.rps)} RPS</strong>.`);
      cap.innerHTML = parts.join(" ");
    }
  }

  // ---------- Section 02: Architecture Ladder + Matrix + TLS ----------
  function renderArchSection() {
    const stack = st.archStack;
    const db = st.archDb;
    const sc = st.archScenario;
    const dbLabel = db === "postgres" ? "PG" : "MySQL";

    const sqliteStackFor = (s) => (s === "rust-poem" ? "rust-poem-rusqlite" : s === "go-stdlib" ? "go-stdlib-cgo" : s);
    const sqStack = sqliteStackFor(stack);

    const tier = st.archTier;
    const rSq500 = getTierRun(sqStack, "sqlite", "in-process-500m", sc, tier);
    const rSq1k = getTierRun(sqStack, "sqlite", "in-process-1000m", sc, tier);
    const rSide = getTierRun(stack, db, "sidecar-1000m", sc, tier);
    const rPod = getTierRun(stack, db, "k8s-pod", sc, tier);
    const rGke = getTierRun(stack, db, "k8s-gke-sim", sc, tier);

    const baseRps = rSide?.rps || 0;
    const deltaOf = (r) => {
      if (!r || !baseRps || r === rSide) return { text: r === rSide ? "base" : "—", cls: "" };
      const d = ((r.rps - baseRps) / baseRps) * 100;
      return { text: fmtPct(d), cls: d > 4 ? "pos" : d < -4 ? "neg" : "" };
    };

    const sqTag = sqStack === "rust-poem-rusqlite" ? "SQLite C (rusqlite)" : sqStack === "go-stdlib-cgo" ? "SQLite C (CGO)" : "SQLite";
    const sqMode = (r) => (r && WRITE_SCENARIOS.has(sc) ? { durable: " NORMAL", full: " FULL", batch: " batch", "batch-full": " batch-FULL" }[r.db_mode] : "");
    const items = rSq500 || rSq1k ? [{ type: "divider", label: "EMBARCADO" }] : [];
    [
      [rSq500, `${sqTag} 500m${sqMode(rSq500)}`, TOPO_MAP["in-process-500m"].color],
      [rSq1k, `${sqTag} 1000m${sqMode(rSq1k)}`, TOPO_MAP["in-process-1000m"].color],
    ].forEach(([r, label, color]) => {
      if (!r) return;
      const d = deltaOf(r);
      items.push({
        label, value: r.rps, color,
        deltaText: d.text, deltaCls: d.cls,
        col3: fmtMs(r.p99_ms),
        cpuBar: { api: r.api_cores, db: r.db_cores },
        ttHtml: runTooltipHtml(r),
      });
    });

    if (rSide || rPod || rGke) items.push({ type: "divider", label: DB_MAP[db].name.toUpperCase() });
    [
      [rSide, `${dbLabel} Sidecar 1000m`, TOPO_MAP["sidecar-1000m"].color],
      [rPod, `${dbLabel} 2-Pod K8s`, TOPO_MAP["k8s-pod"].color],
      [rGke, `${dbLabel} 2-Pod GKE-sim`, TOPO_MAP["k8s-gke-sim"].color],
    ].forEach(([r, label, color]) => {
      if (!r) return;
      const d = deltaOf(r);
      items.push({
        label, value: r.rps, color,
        deltaText: d.text, deltaCls: d.cls,
        col3: fmtMs(r.p99_ms),
        cpuBar: { api: r.api_cores, db: r.db_cores },
        ttHtml: runTooltipHtml(r),
      });
    });

    const { svg, tooltips } = buildTabularBarSVG({
      items,
      colHeaders: ["Arquitetura", "RPS", "Δ", "p99", "CPU (API · DB)"],
    });
    const frame = document.getElementById("chart-arch-ladder");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);

    // Concise empirical caption
    const cap = document.getElementById("arch-ladder-caption");
    const parts = [];
    const missing = [
      [rSq500, "SQLite 500m"], [rSq1k, "SQLite 1000m"], [rSide, `${dbLabel} Sidecar`], [rPod, `${dbLabel} 2-Pod K8s`], [rGke, `${dbLabel} 2-Pod GKE`],
    ].filter(([r]) => !r).map(([, l]) => l);
    if (rSide && rGke) {
      const dropTotal = ((rGke.rps - rSide.rps) / rSide.rps) * 100;
      const dropNet = rPod ? ((rGke.rps - rPod.rps) / rPod.rps) * 100 : null;
      parts.push(`<strong>${STACK_MAP[stack].short} · ${SCENARIO_MAP[sc].short}:</strong> sair de ${dbLabel} Sidecar para 2-Pod GKE muda <strong>${fmtPct(dropTotal)}</strong> (${fmtRps(rSide.rps)} → ${fmtRps(rGke.rps)} RPS).`);
      if (rPod && rSide.db_cores > 0.65 && rPod.db_cores >= 0.45) {
        parts.push(`O DB já satura os 0,50 cores no 2-Pod K8s (${fmtRps(rPod.rps)} RPS); TLS + 0,6ms somam ${fmtPct(dropNet)}.`);
      } else if (dropNet !== null) {
        parts.push(`Entre 2-Pod K8s e GKE-sim (efeito puro de TLS + 0,6ms): <strong>${fmtPct(dropNet)}</strong>.`);
      }
    }
    if (missing.length) {
      parts.push(`Não medido${WRITE_SCENARIOS.has(sc) ? " " + TIER_LABEL[tier] : ""}: ${missing.join(", ")}.`);
    }
    if (sc === "io_in_tx" && rSq1k && rSide) {
      parts.push(`Com HTTP 25ms na transação, SQLite trava no escritor único (${fmtRps(rSq1k.rps)} RPS) enquanto ${dbLabel} entrega ${fmtRps(rSide.rps)} RPS.`);
    }
    cap.innerHTML = parts.join(" ");

    // Architecture Matrix across all 11 scenarios
    document.getElementById("mat-h-sidecar").textContent = `${dbLabel} Sidecar 1k`;
    document.getElementById("mat-h-pod").textContent = `${dbLabel} 2-Pod K8s`;
    document.getElementById("mat-h-gke").textContent = `${dbLabel} 2-Pod GKE`;

    const order = ["mixed_workload", "crud_read", "crud_write", "tx_orders", "fts_search", "join_report", "analytics_report", "top_products", "csv_export", "io_in_tx", "image_upload"];
    const tbody = document.querySelector("#arch-matrix-table tbody");
    tbody.innerHTML = order.map((scId, idx) => {
      const cells = [
        getTierRun(sqStack, "sqlite", "in-process-500m", scId, tier),
        getTierRun(sqStack, "sqlite", "in-process-1000m", scId, tier),
        getTierRun(stack, db, "sidecar-1000m", scId, tier),
        getTierRun(stack, db, "k8s-pod", scId, tier),
        getTierRun(stack, db, "k8s-gke-sim", scId, tier),
      ];
      const maxRps = Math.max(...cells.map((c) => c?.rps || 0));
      const dGke = cells[2] && cells[4] && cells[2].rps > 0 ? ((cells[4].rps - cells[2].rps) / cells[2].rps) * 100 : null;
      const dCls = dGke == null ? "delta-flat" : dGke < -4 ? "delta-neg" : dGke > 4 ? "delta-pos" : "delta-flat";
      const sep = idx === 1 || idx === 4 || idx === 9 ? "row-sep" : "";

      return `<tr class="${sep}">
        <td><strong>${esc(SCENARIO_MAP[scId].short)}</strong></td>
        ${cells.map((c) => {
          if (!c) return `<td class="num cell-dim">—</td>`;
          const win = maxRps > 0 && c.rps >= maxRps * 0.995;
          return `<td class="num ${win ? "cell-win" : ""}">${esc(fmtRps(c.rps))}</td>`;
        }).join("")}
        <td class="num ${dCls}">${dGke == null ? "—" : esc(fmtPct(dGke))}</td>
      </tr>`;
    }).join("");
  }

  function renderTlsStrip() {
    const scs = ["mixed_workload", "crud_read", "crud_write", "tx_orders", "fts_search", "join_report", "analytics_report", "top_products"];
    const rows = scs.map((sc) => {
      const rp = getRun("go-stdlib", "postgres", "sidecar-1000m", sc, "durable");
      const rt = getRun("go-stdlib", "postgres", "sidecar-1000m", sc, "tls");
      if (!rp || !rt || rp.rps <= 0) return null;
      const deltaPct = ((rt.rps - rp.rps) / rp.rps) * 100;
      const deltaCpu = rp.total_cpu_us_per_req && rt.total_cpu_us_per_req
        ? ((rt.total_cpu_us_per_req - rp.total_cpu_us_per_req) / rp.total_cpu_us_per_req) * 100
        : 0;
      return {
        scenario: sc,
        label: SCENARIO_MAP[sc].short,
        deltaPct,
        deltaCpu,
        pairDisplay: `${fmtRps(rp.rps)} → ${fmtRps(rt.rps)}`,
        ttHtml: runTooltipHtml(rt, [["Plain RPS", fmtRps(rp.rps)], ["Δ RPS", fmtPct(deltaPct)], ["Δ CPU/req", fmtPct(deltaCpu)]]),
      };
    }).filter(Boolean);

    const { svg, tooltips } = buildDeltaStripSVG({ rows });
    const frame = document.getElementById("chart-tls-delta");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);
    const byId = Object.fromEntries(rows.map((r) => [r.scenario, r]));
    const dRead = byId.crud_read ? fmtPct(byId.crud_read.deltaPct) : "—";
    const dTx = byId.tx_orders ? fmtPct(byId.tx_orders.deltaPct) : "—";
    const dFts = byId.fts_search ? fmtPct(byId.fts_search.deltaPct) : "—";
    const dMix = byId.mixed_workload ? fmtPct(byId.mixed_workload.deltaPct) : "—";
    document.getElementById("tls-caption").innerHTML =
      `No mesmo Pod (sem salto de rede), <code>sslmode=require</code> custou <strong>${dRead}</strong> em <code>crud_read</code>, <strong>${dTx}</strong> em <code>tx_orders</code>, <strong>${dFts}</strong> em <code>fts_search</code> e <strong>${dMix}</strong> em <code>mixed_workload</code>, com impacto mínimo em queries puramente analíticas.`;
  }

  // ---------- Section 02: Languages & Frameworks ----------
  function renderLangRank() {
    const [db, arch] = st.langEnv.split("|");
    const sc = st.langScenario;

    const list = RUNS.filter(
      (r) => r.db === db && r.arch === arch && r.scenario === sc && r.db_mode === "durable"
    ).sort((a, b) => b.rps - a.rps);

    const leader = list[0]?.rps || 0;
    const items = list.map((r, i) => {
      const d = leader > 0 && i > 0 ? ((r.rps - leader) / leader) * 100 : null;
      const stMeta = STACK_MAP[r.stack];
      return {
        label: stMeta?.name || r.stack,
        value: r.rps,
        color: stMeta?.color || "#4f83cc",
        deltaText: i === 0 ? "líder" : fmtPct(d),
        deltaCls: i === 0 ? "pos" : d < -15 ? "neg" : "",
        col3: fmtMs(r.p99_ms),
        col4: `${fmtNum(r.api_mem_anon_mb, 1)} MB`,
        ttHtml: runTooltipHtml(r),
      };
    });

    const { svg, tooltips } = buildTabularBarSVG({
      items,
      colHeaders: ["Stack", "RPS", "Δ", "p99", "RAM API"],
    });
    const frame = document.getElementById("chart-lang-rank");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);

    const top = list[0];
    const bot = list[list.length - 1];
    document.getElementById("lang-rank-caption").innerHTML = top && bot
      ? `Em <strong>${DB_MAP[db].name} (${TOPO_MAP[arch].short}) · ${SCENARIO_MAP[sc].short}</strong>: <strong>${STACK_MAP[top.stack].short}</strong> lidera (${fmtRps(top.rps)} RPS, ${fmtNum(top.api_mem_anon_mb, 1)} MB RAM) vs <strong>${STACK_MAP[bot.stack].short}</strong> (${fmtRps(bot.rps)} RPS, ${fmtNum(bot.api_mem_anon_mb, 1)} MB RAM).`
      : "";
  }

  function renderLangPair() {
    const [stA, stB] = st.pairKey.split("|");
    const [db, arch] = st.pairEnv.split("|");
    const scs = ["mixed_workload", "crud_read", "crud_write", "tx_orders", "fts_search", "join_report", "analytics_report", "top_products", "csv_export", "io_in_tx"];

    const rows = scs.map((sc) => {
      const ra = getRun(stA, db, arch, sc, "durable");
      const rb = getRun(stB, db, arch, sc, "durable");
      if (!ra || !rb) return null;
      const ratio = rb.rps > 0 && ra.rps > 0 ? rb.rps / ra.rps : 1;
      const winStr = Math.max(ratio, 1 / ratio) - 1 < tiePct(sc) / 100
        ? "Empate técnico"
        : ratio > 1
          ? `${STACK_MAP[stB].short} ${fmtNum(ratio, 2)}×`
          : `${STACK_MAP[stA].short} ${fmtNum(1 / ratio, 2)}×`;
      return {
        label: SCENARIO_MAP[sc].short,
        scenario: sc,
        aVal: ra.rps,
        bVal: rb.rps,
        aDisplay: fmtRps(ra.rps),
        bDisplay: fmtRps(rb.rps),
        ttHtml: `<div class="tt-title">${esc(SCENARIO_MAP[sc].short)} · ${esc(DB_MAP[db].name)}</div>
          <div class="tt-sub">${esc(winStr)}</div>
          <div class="tt-row"><span>${esc(STACK_MAP[stA].short)}</span><strong>${fmtRps(ra.rps)} RPS · p99 ${fmtMs(ra.p99_ms)} · ${fmtNum(ra.api_mem_anon_mb, 0)} MB</strong></div>
          <div class="tt-row"><span>${esc(STACK_MAP[stB].short)}</span><strong>${fmtRps(rb.rps)} RPS · p99 ${fmtMs(rb.p99_ms)} · ${fmtNum(rb.api_mem_anon_mb, 0)} MB</strong></div>`,
      };
    }).filter(Boolean);

    const frame = document.getElementById("chart-lang-pair");
    if (!rows.length) {
      frame.innerHTML = `<p class="muted">Combinação não medida em ${esc(DB_MAP[db].name)} (${esc(TOPO_MAP[arch].short)}). Selecione <strong>PG Sidecar 1k</strong> ou <strong>MySQL Sidecar 1k</strong>.</p>`;
      document.getElementById("lang-pair-caption").textContent = "";
      return;
    }

    const { svg, tooltips } = buildDivergingH2HSVG({
      rows,
      leftName: STACK_MAP[stA].short,
      rightName: STACK_MAP[stB].short,
      leftColor: STACK_MAP[stA].color,
      rightColor: STACK_MAP[stB].color,
    });
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);

    let winsA = 0, winsB = 0, ties = 0;
    rows.forEach((r) => {
      if (r.aVal <= 0 || r.bVal <= 0) return;
      const d = Math.max(r.bVal / r.aVal, r.aVal / r.bVal) - 1;
      if (d < tiePct(r.scenario) / 100) ties++;
      else if (r.aVal > r.bVal) winsA++;
      else winsB++;
    });
    document.getElementById("lang-pair-caption").innerHTML =
      `Em <strong>${DB_MAP[db].name} (${TOPO_MAP[arch].short})</strong>: <strong>${STACK_MAP[stA].short}</strong> vence em ${winsA}, <strong>${STACK_MAP[stB].short}</strong> em ${winsB}, empate (&lt;10% em leitura, &lt;20% em escrita) em ${ties}. Escala log₂ simétrica: 2× para cada lado tem o mesmo comprimento visual.`;
  }

  // ---------- Section 03: Databases ----------
  function renderPgVsMysql() {
    const [stack, arch] = st.dbH2h.split("|");
    const oltp = ["crud_read", "crud_write", "tx_orders", "io_in_tx"];
    const analytical = ["mixed_workload", "fts_search", "join_report", "analytics_report", "top_products", "csv_export"];

    const buildRow = (sc) => {
      const rMy = getRun(stack, "mysql", arch, sc, "durable");
      const rPg = getRun(stack, "postgres", arch, sc, "durable");
      if (!rMy || !rPg) return null;
      const hasBothPos = rMy.rps > 0 && rPg.rps > 0;
      const ratio = hasBothPos ? rPg.rps / rMy.rps : 1;
      const winStr = !hasBothPos
        ? (rPg.rps > 0 ? "PostgreSQL (MySQL falhou)" : rMy.rps > 0 ? "MySQL (PostgreSQL falhou)" : "Sem dados válidos")
        : Math.max(ratio, 1 / ratio) - 1 < tiePct(sc) / 100
          ? "Empate técnico"
          : ratio > 1 ? `PostgreSQL ${fmtNum(ratio, 2)}×` : `MySQL ${fmtNum(1 / ratio, 2)}×`;
      return {
        label: SCENARIO_MAP[sc].short,
        scenario: sc,
        aVal: rMy.rps,
        bVal: rPg.rps,
        aDisplay: fmtRps(rMy.rps),
        bDisplay: fmtRps(rPg.rps),
        ttHtml: `<div class="tt-title">${esc(SCENARIO_MAP[sc].short)} · ${esc(STACK_MAP[stack].short)}</div>
          <div class="tt-sub">${esc(winStr)}</div>
          <div class="tt-row"><span>MySQL 8.4</span><strong>${fmtRps(rMy.rps)} RPS · p99 ${fmtMs(rMy.p99_ms)} · ${fmtNum(rMy.db_mem_cur_mb, 0)} MB</strong></div>
          <div class="tt-row"><span>PostgreSQL 17</span><strong>${fmtRps(rPg.rps)} RPS · p99 ${fmtMs(rPg.p99_ms)} · ${fmtNum(rPg.db_mem_cur_mb, 0)} MB</strong></div>`,
      };
    };

    const rows = [
      { type: "divider", label: "OLTP SIMPLES" },
      ...oltp.map(buildRow).filter(Boolean),
      { type: "divider", label: "MISTO & ANALÍTICO" },
      ...analytical.map(buildRow).filter(Boolean),
    ];

    const { svg, tooltips } = buildDivergingH2HSVG({
      rows,
      leftName: "MySQL",
      rightName: "PostgreSQL",
      leftColor: DB_MAP.mysql.color,
      rightColor: DB_MAP.postgres.color,
    });
    const frame = document.getElementById("chart-pg-mysql");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);

    const rMyRead = getRun(stack, "mysql", arch, "crud_read", "durable");
    const rPgRead = getRun(stack, "postgres", arch, "crud_read", "durable");
    const rMyMix = getRun(stack, "mysql", arch, "mixed_workload", "durable");
    const rPgMix = getRun(stack, "postgres", arch, "mixed_workload", "durable");
    document.getElementById("pg-mysql-caption").innerHTML = rMyRead && rPgRead && rMyMix && rPgMix && rMyMix.rps > 0
      ? `Divisão nítida em <strong>${STACK_MAP[stack].short} (${TOPO_MAP[arch].short})</strong>: MySQL bate ou empata em OLTP simples (<code>crud_read</code> ${fmtRps(rMyRead.rps)} vs ${fmtRps(rPgRead.rps)}), mas PostgreSQL abre <strong>${fmtNum(rPgMix.rps / rMyMix.rps, 1)}×</strong> no <code>mixed_workload</code> usando ~100 MB menos RAM (~220 vs ~330 MB).`
      : "";
  }

  function renderAllDbs() {
    const stack = st.dbAllStack;
    const sc = st.dbAllScenario;

    const runs = [
      ...(stack === "rust-poem" ? [getTierRun("rust-poem-rusqlite", "sqlite", "in-process-1000m", sc, st.dbAllTier)] : []),
      ...(stack === "go-stdlib" ? [getTierRun("go-stdlib-cgo", "sqlite", "in-process-1000m", sc, st.dbAllTier)] : []),
      getTierRun(stack, "sqlite", "in-process-1000m", sc, st.dbAllTier),
      getTierRun(stack, "postgres", "sidecar-1000m", sc, st.dbAllTier),
      getTierRun(stack, "mysql", "sidecar-1000m", sc, st.dbAllTier),
      ...(stack === "node-express" ? [getTierRun("node-express-mongo", "mongodb", "sidecar-1000m", sc, st.dbAllTier)] : []),
    ].filter(Boolean).sort((a, b) => b.rps - a.rps);

    const leader = runs[0]?.rps || 0;
    const items = runs.map((r, i) => {
      const dbMeta = DB_MAP[r.db];
      const d = leader > 0 && i > 0 && r.rps > 0 ? ((r.rps - leader) / leader) * 100 : null;
      let label = dbMeta.name;
      if (r.db === "sqlite" && stack === "rust-poem") {
        label = r.stack === "rust-poem-rusqlite" ? "SQLite (rusqlite C)" : "SQLite (sqlx)";
      } else if (r.db === "sqlite" && stack === "go-stdlib") {
        label = r.stack === "go-stdlib-cgo" ? "SQLite (CGO C)" : "SQLite (modernc)";
      }
      if (r.db === "sqlite" && WRITE_SCENARIOS.has(sc)) {
        label += { durable: " NORMAL", full: " FULL", batch: " batch", "batch-full": " batch-FULL" }[r.db_mode] || "";
      }
      return {
        label,
        value: r.rps,
        valueDisplay: r.success_reqs === 0 ? `0 (${r.error_reqs} err)` : fmtRps(r.rps),
        isError: r.success_reqs === 0,
        color: dbMeta.color,
        deltaText: i === 0 ? "líder" : r.success_reqs === 0 ? "falha" : fmtPct(d),
        deltaCls: i === 0 ? "pos" : r.success_reqs === 0 ? "neg" : "",
        col3: r.success_reqs === 0 ? "timeout" : fmtMs(r.p99_ms),
        col4: r.db === "sqlite" ? "0 MB" : `${fmtNum(r.db_mem_cur_mb, 0)} MB`,
        ttHtml: runTooltipHtml(r),
      };
    });

    const { svg, tooltips } = buildTabularBarSVG({
      items,
      colHeaders: ["Banco", "RPS", "Δ", "p99", "RAM DB"],
    });
    const frame = document.getElementById("chart-db-all");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);

    const top = runs[0];
    document.getElementById("db-all-caption").innerHTML = top
      ? `Em <strong>${STACK_MAP[stack].short} (1000m) · ${SCENARIO_MAP[sc].short}</strong>${WRITE_SCENARIOS.has(sc) ? ", " + TIER_LABEL[st.dbAllTier] : ""}: <strong>${DB_MAP[top.db].name}</strong> lidera com ${fmtRps(top.rps)} RPS (p99 ${fmtMs(top.p99_ms)}).${WRITE_SCENARIOS.has(sc) && !runs.some((r) => r.db === "sqlite") ? " SQLite não foi medido neste modo com esta stack." : ""}${stack === "node-express" && runs.some((r) => r.db === "mongodb" && r.error_reqs > 0) ? ` <span class="warn-line">MongoDB registrou erros neste cenário.</span>` : ""}`
      : "";
  }

  // ---------- Section 04: Honest Durability ----------
  function renderDurability() {
    const stack = st.durStack;
    const serverStack = stack === "rust-poem-rusqlite" ? "rust-poem" : stack === "go-stdlib-cgo" ? "go-stdlib" : stack;
    const sc = st.durScenario;

    const strictList = [
      [getRun(stack, "sqlite", "in-process-1000m", sc, "full"), "SQLite FULL"],
      [getRun(stack, "sqlite", "in-process-1000m", sc, "batch-full"), "SQLite Batch-FULL"],
      [getRun(serverStack, "postgres", "sidecar-1000m", sc, "durable"), "PostgreSQL (on)"],
      [getRun(serverStack, "mysql", "sidecar-1000m", sc, "durable"), "MySQL (flush=1)"],
    ].filter(([r]) => Boolean(r));

    const asyncList = [
      [getRun(stack, "sqlite", "in-process-1000m", sc, "durable"), "SQLite NORMAL"],
      [getRun(stack, "sqlite", "in-process-1000m", sc, "batch"), "SQLite Batch"],
      [getRun(serverStack, "postgres", "sidecar-1000m", sc, "async"), "PostgreSQL (off)"],
      [getRun(serverStack, "mysql", "sidecar-1000m", sc, "async"), "MySQL (flush=2)"],
    ].filter(([r]) => Boolean(r));

    const pgStrict = getRun(serverStack, "postgres", "sidecar-1000m", sc, "durable")?.rps || 0;
    const pgAsync = getRun(serverStack, "postgres", "sidecar-1000m", sc, "async")?.rps || 0;

    const toRow = ([r, label], base) => {
      const isBase = base > 0 && Math.abs(r.rps - base) < 0.01 && r.db === "postgres";
      const d = !isBase && base > 0 ? ((r.rps - base) / base) * 100 : null;
      return {
        label, value: r.rps, color: DB_MAP[r.db].color,
        deltaText: isBase ? "base" : fmtPct(d),
        deltaCls: d != null && d > 5 ? "pos" : d != null && d < -5 ? "neg" : "",
        col3: fmtMs(r.p99_ms),
        cpuBar: { api: r.api_cores, db: r.db_cores },
        ttHtml: runTooltipHtml(r),
      };
    };

    const items = [
      { type: "divider", label: "ESTRITO (FSYNC)" },
      ...strictList.map((e) => toRow(e, pgStrict)),
      { type: "divider", label: "ASYNC / WAL" },
      ...asyncList.map((e) => toRow(e, pgAsync)),
    ];

    const { svg, tooltips } = buildTabularBarSVG({
      items,
      colHeaders: ["Modo", "RPS", "vs PG", "p99", "CPU (API · DB)"],
    });
    const frame = document.getElementById("chart-durability");
    frame.innerHTML = svg;
    bindTooltips(frame.querySelector("svg"), tooltips);

    const cap = document.getElementById("durability-caption");
    const rFull = getRun(stack, "sqlite", "in-process-1000m", sc, "full");
    const rBatchFull = getRun(stack, "sqlite", "in-process-1000m", sc, "batch-full");
    if (sc === "io_in_tx") {
      cap.innerHTML = `Em <code>io_in_tx</code> (HTTP 25ms dentro da transação), nenhum modo destrava o SQLite (~30–36 RPS) por causa do lock único de escrita, enquanto PG e MySQL passam de <strong>520 RPS</strong> (estrito) e <strong>710–789 RPS</strong> (async).`;
    } else if (rFull && rBatchFull && pgStrict) {
      const gain = rBatchFull.rps / rFull.rps;
      cap.innerHTML = `Em <strong>${STACK_MAP[stack].short} · ${SCENARIO_MAP[sc].short}</strong>: <code>SQLite FULL</code> sem batch sofre com 1 fsync por vez (${fmtRps(rFull.rps)} RPS), mas <code>Batch-FULL</code> salta <strong>${fmtNum(gain, 1)}×</strong> para <strong>${fmtRps(rBatchFull.rps)} RPS</strong> (p99 ${fmtMs(rBatchFull.p99_ms)}), superando PG durável (${fmtRps(pgStrict)} RPS) com a mesma garantia de fsync.`;
    } else {
      cap.innerHTML = `Comparação lado a lado respeitando o nível de durabilidade: <code>SQLite NORMAL</code> é comparável a <code>PG off</code> e <code>MySQL flush=2</code>.`;
    }
  }

  // ---------- Tab 2: Explorer ----------
  const expDbs = new Set(DBS.map((d) => d.id));
  function initExplorer() {
    document.getElementById("exp-scenario").innerHTML = SCENARIOS.map(
      (s) => `<option value="${s.id}">${esc(s.short)} (${s.id})</option>`
    ).join("");
    const chips = document.getElementById("exp-db-chips");
    chips.innerHTML = DBS.map(
      (d) => `<label class="ctrl-check"><input type="checkbox" value="${d.id}" checked /><span class="dot" style="background:${d.color}"></span><span>${esc(d.name)}</span></label>`
    ).join("");
    chips.querySelectorAll("input").forEach((inp) => inp.addEventListener("change", () => {
      if (inp.checked) expDbs.add(inp.value); else expDbs.delete(inp.value);
      renderExplorer();
    }));
    ["exp-scenario", "exp-arch", "exp-tier", "exp-metric1", "exp-metric2", "exp-sort", "exp-hide-batch", "exp-color-arch", "exp-scatter-x", "exp-scatter-y", "exp-scatter-log"]
      .forEach((id) => document.getElementById(id).addEventListener("change", renderExplorer));
  }

  function renderExplorer() {
    const sc = document.getElementById("exp-scenario").value;
    const arch = document.getElementById("exp-arch").value;
    const tier = document.getElementById("exp-tier").value;
    const m1Key = document.getElementById("exp-metric1").value;
    const m2Key = document.getElementById("exp-metric2").value;
    const sortDir = document.getElementById("exp-sort").value;
    const hideBatch = document.getElementById("exp-hide-batch").checked;
    const colorByArch = document.getElementById("exp-color-arch").checked;

    let rows = RUNS.filter((r) => r.scenario === sc && expDbs.has(r.db));
    if (arch !== "all") rows = rows.filter((r) => r.arch === arch);
    if (tier !== "all") rows = rows.filter((r) => r.durability_tier === tier);
    if (hideBatch) rows = rows.filter((r) => !r.is_batch);

    rows.sort((a, b) => {
      if (sortDir === "name") return shortConfigName(a).localeCompare(shortConfigName(b));
      return compareMetric(a, b, m1Key, sortDir);
    });

    const m1 = METRIC_META[m1Key], m2 = m2Key ? METRIC_META[m2Key] : null;
    document.getElementById("exp-bar-title").textContent = `${SCENARIO_MAP[sc].short}: ${m1.label}${m2 ? " × " + m2.label : ""} (${rows.length})`;

    const legendItems = colorByArch
      ? TOPOLOGIES.map((t) => `<span class="legend-item"><span class="swatch" style="background:${t.color}"></span>${esc(t.short)}</span>`)
      : DBS.filter((d) => expDbs.has(d.id)).map((d) => `<span class="legend-item"><span class="swatch" style="background:${d.color}"></span>${esc(d.name)}</span>`);
    document.getElementById("exp-bar-legend").innerHTML = legendItems.join("") +
      (m2 ? `<span class="legend-item"><span class="dot" style="background:var(--axis2)"></span>${esc(m2.label)}</span>` : "");

    const colorOf = (r) => colorByArch ? (TOPO_MAP[r.arch]?.color || "#4f83cc") : (DB_MAP[r.db]?.color || "#4f83cc");

    const bar = buildHorizontalDualAxisSVG({
      items: rows.map((r) => ({
        label: shortConfigName(r),
        v1: r[m1Key] ?? 0,
        v1Display: r.success_reqs === 0 && m1Key === "rps" ? "0 (err)" : r[m1Key] == null ? "—" : m1.fmt(r[m1Key]),
        v2: m2Key ? r[m2Key] : null,
        color: colorOf(r),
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
        x: r[sxKey], y: r[syKey], color: colorOf(r),
        shortLabel: shortConfigName(r),
        ttHtml: runTooltipHtml(r),
      })),
      xLabel: mx.label, yLabel: my.label, xFmt: mx.fmt, yFmt: my.fmt, logX,
    });
    const sFrame = document.getElementById("chart-explorer-scatter");
    sFrame.innerHTML = scat.svg;
    bindTooltips(sFrame.querySelector("svg"), scat.tooltips);
  }

  // ---------- Tab 3: Data Table ----------
  const tbl = { col: "rps", dir: "desc", expanded: null };

  function initDataTab() {
    const fill = (id, pairs) => {
      const sel = document.getElementById(id);
      pairs.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; sel.appendChild(o); });
    };
    fill("data-scenario", SCENARIOS.map((s) => [s.id, s.short]));
    fill("data-db", DBS.map((d) => [d.id, d.name]));
    fill("data-stack", STACKS.map((s) => [s.id, s.short]));
    fill("data-arch", TOPOLOGIES.map((t) => [t.id, t.short]));

    ["data-search", "data-scenario", "data-db", "data-stack", "data-arch", "data-tier", "data-only-errors"].forEach((id) => {
      document.getElementById(id).addEventListener(id === "data-search" ? "input" : "change", renderDataTable);
    });
    document.getElementById("btn-reset-filters").addEventListener("click", () => {
      ["data-search", "data-scenario", "data-db", "data-stack", "data-arch", "data-tier"].forEach((id) => (document.getElementById(id).value = ""));
      document.getElementById("data-only-errors").checked = false;
      renderDataTable();
    });
    document.getElementById("btn-export-csv").addEventListener("click", () => {
      const rows = getFilteredRows();
      const cols = ["label", "stack", "db", "db_mode", "durability_tier", "arch", "net", "cpu_limit", "scenario", "concurrency", "duration_sec", "total_reqs", "success_reqs", "error_reqs", "rps", "mb_per_sec", "p50_ms", "p95_ms", "p99_ms", "api_cores", "db_cores", "api_mem_anon_mb", "db_mem_cur_mb", "total_cpu_us_per_req", "vm_cpu_pct"];
      const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => (r[c] == null ? "" : String(r[c]))).join(","))].join("\n");
      downloadBlob(csv, "manybench-v4.csv", "text/csv;charset=utf-8");
    });
    document.querySelectorAll("#all-data-table thead th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const col = th.getAttribute("data-sort");
        if (tbl.col === col) tbl.dir = tbl.dir === "desc" ? "asc" : "desc";
        else { tbl.col = col; tbl.dir = ["label", "scenario", "db", "arch", "db_mode"].includes(col) ? "asc" : "desc"; }
        renderDataTable();
      });
    });
  }

  function getFilteredRows() {
    const q = document.getElementById("data-search").value.trim().toLowerCase();
    const sc = document.getElementById("data-scenario").value;
    const db = document.getElementById("data-db").value;
    const stF = document.getElementById("data-stack").value;
    const arch = document.getElementById("data-arch").value;
    const tier = document.getElementById("data-tier").value;
    const onlyErr = document.getElementById("data-only-errors").checked;
    return RUNS.filter((r) => {
      if (sc && r.scenario !== sc) return false;
      if (db && r.db !== db) return false;
      if (stF && r.stack !== stF) return false;
      if (arch && r.arch !== arch) return false;
      if (tier && r.durability_tier !== tier) return false;
      if (onlyErr && r.error_reqs === 0) return false;
      if (q && !`${r.label} ${r.stack} ${r.db} ${r.arch} ${r.db_mode} ${r.scenario}`.toLowerCase().includes(q)) return false;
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
      return compareMetric(a, b, tbl.col, tbl.dir);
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
      const flagsHtml = r.flags.map((f) => {
        const fm = FLAG_META[f];
        return `<span class="flag-text ${fm?.cls || ""}" title="${esc(fm?.desc || "")}">${esc(fm?.text || f)}</span>`;
      }).join("");

      out.push(`<tr class="data-row ${exp ? "expanded" : ""}" data-key="${esc(key)}">
        <td><strong>${esc(r.label)}</strong></td>
        <td class="mono">${esc(r.scenario)}</td>
        <td><span class="dot" style="background:${DB_MAP[r.db]?.color || "#4f83cc"};margin-right:6px"></span>${esc(r.db)}</td>
        <td class="mono">${esc(TOPO_MAP[r.arch]?.short || r.arch)}</td>
        <td class="mono">${esc(r.db_mode)}</td>
        <td class="num"><strong>${r.success_reqs === 0 ? "0" : fmtRps(r.rps)}</strong></td>
        <td class="num">${r.success_reqs === 0 ? "—" : fmtMs(r.p50_ms)}</td>
        <td class="num">${r.success_reqs === 0 ? "—" : fmtMs(r.p99_ms)}</td>
        <td class="num">${fmtCpuUs(r.total_cpu_us_per_req)}</td>
        <td class="num">${fmtNum(r.api_cores, 2)}</td>
        <td class="num">${r.db_cores > 0 ? fmtNum(r.db_cores, 2) : "—"}</td>
        <td class="num">${fmtNum(r.api_mem_anon_mb, 1)}</td>
        <td class="num">${r.db_mem_cur_mb > 0 ? fmtNum(r.db_mem_cur_mb, 0) : "—"}</td>
        <td>${flagsHtml || '<span class="cell-dim">—</span>'}</td>
      </tr>`);

      if (exp) {
        const statuses = Object.entries(r.status_counts || {}).map(([k, v]) => `${k}: ${fmtInt(v)}`).join(", ") || "0";
        const bdEntries = Object.entries(r.breakdown || {});
        const bdHtml = bdEntries.length
          ? `<div class="detail-group">
              <div class="detail-group-title">Breakdown Mixed</div>
              ${bdEntries.map(([k, v]) => `<div class="detail-kv"><span>${esc(k)}</span><span>${fmtRps(v.success_rps)} RPS · p50 ${fmtMs(v.latency_ms_p50)}</span></div>`).join("")}
            </div>`
          : "";
        out.push(`<tr class="detail-row"><td colspan="14">
          <div class="detail-strip">
            <div class="detail-group">
              <div class="detail-group-title">Latência e carga</div>
              <div class="detail-kv"><span>Reqs (ok / err)</span><span>${fmtInt(r.success_reqs)} / ${fmtInt(r.error_reqs)}</span></div>
              <div class="detail-kv"><span>p50 / p95 / p99</span><span>${fmtMs(r.p50_ms)} / ${fmtMs(r.p95_ms)} / ${fmtMs(r.p99_ms)}</span></div>
              <div class="detail-kv"><span>Throughput</span><span>${fmtNum(r.mb_per_sec, 2)} MB/s</span></div>
              <div class="detail-kv"><span>HTTP status</span><span>${esc(statuses)}</span></div>
            </div>
            <div class="detail-group">
              <div class="detail-group-title">API cgroup v2</div>
              <div class="detail-kv"><span>Cores / CPU req</span><span>${fmtNum(r.api_cores, 3)} / ${fmtCpuUs(r.api_cpu_us_per_req)}</span></div>
              <div class="detail-kv"><span>RAM anon / atual</span><span>${fmtNum(r.api_mem_anon_mb, 1)} / ${fmtNum(r.api_mem_cur_mb, 1)} MB</span></div>
              <div class="detail-kv"><span>Throttling API / Pod</span><span>${fmtNum(r.api_throttled_pct, 1)}% / ${fmtNum(r.pod_throttled_pct, 1)}%</span></div>
            </div>
            <div class="detail-group">
              <div class="detail-group-title">Banco cgroup v2</div>
              ${r.db === "sqlite"
                ? `<div class="muted">Embarcado no processo da API (${esc(r.cpu_limit)}).</div>`
                : `<div class="detail-kv"><span>Cores / CPU req</span><span>${fmtNum(r.db_cores, 3)} / ${fmtCpuUs(r.db_cpu_us_per_req)}</span></div>
                   <div class="detail-kv"><span>RAM atual / pico</span><span>${fmtNum(r.db_mem_cur_mb, 0)} / ${fmtNum(r.db_mem_peak_mb, 0)} MB</span></div>
                   <div class="detail-kv"><span>Throttling DB</span><span>${fmtNum(r.db_throttled_pct, 1)}%</span></div>`}
              <div class="detail-kv"><span>VM CPU</span><span>${fmtNum(r.vm_cpu_pct, 1)}%</span></div>
            </div>
            ${bdHtml}
          </div>
        </td></tr>`);
      }
    });

    const tbody = document.querySelector("#all-data-table tbody");
    tbody.innerHTML = out.join("") || `<tr><td colspan="14" class="muted" style="text-align:center;padding:20px">Nenhum resultado.</td></tr>`;
    tbody.querySelectorAll("tr.data-row").forEach((tr) => {
      tr.addEventListener("click", () => {
        const k = tr.getAttribute("data-key");
        tbl.expanded = tbl.expanded === k ? null : k;
        renderDataTable();
      });
    });
  }

  // ---------- Downloads & Tabs ----------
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

  function setupPrint(tabs) {
    let saved = null;
    const prepareForPrint = () => {
      if (saved) return;
      hideTooltip();
      const details = document.getElementById("method-details");
      saved = {
        prevTab: tabs.getActive(),
        wasOpen: Boolean(details && details.open),
      };
      if (details) details.open = true;
      if (saved.prevTab !== "apresentacao") tabs.activate("apresentacao");
      // Force synchronous layout so Firefox/Zen snapshots the expanded presentation before printing.
      void document.body.offsetHeight;
    };
    const restoreAfterPrint = () => {
      if (!saved) return;
      const details = document.getElementById("method-details");
      if (details) details.open = saved.wasOpen;
      if (saved.prevTab !== "apresentacao") tabs.activate(saved.prevTab);
      saved = null;
    };
    window.addEventListener("beforeprint", prepareForPrint);
    window.addEventListener("afterprint", restoreAfterPrint);
    return () => {
      prepareForPrint();
      window.print();
    };
  }

  function initSideToc() {
    const nav = document.getElementById("side-toc-nav");
    if (!nav) return;
    const links = Array.from(nav.querySelectorAll("a[href^='#']"));
    const pairs = links
      .map((a) => ({ a, el: document.getElementById(a.getAttribute("href").slice(1)) }))
      .filter((p) => p.el);
    if (!pairs.length) return;

    const setActive = (id) => {
      pairs.forEach(({ a, el }) => a.classList.toggle("active", el.id === id));
    };

    links.forEach((a) => {
      a.addEventListener("click", () => setActive(a.getAttribute("href").slice(1)));
    });

    const onScroll = () => {
      const offset = 140;
      let current = pairs[0].el.id;
      for (const { el } of pairs) {
        if (el.getBoundingClientRect().top <= offset) current = el.id;
      }
      setActive(current);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function init() {
    const tabs = initTabs();
    const triggerPrint = setupPrint(tabs);
    renderStatic();
    initSideToc();

    // 01. Mixed workload overview
    bindSeg("mixed-tier", (v) => { st.mixedTier = v; renderMixedOverview(); });
    bindSeg("mixed-scope", (v) => { st.mixedScope = v; renderMixedOverview(); });
    bindSeg("mixed-color", (v) => { st.mixedColor = v; renderMixedOverview(); });
    renderMixedOverview();

    // Scenario pills with quiet visual grouping
    const allPills = [
      { id: "mixed_workload", label: "Mixed 75/15/10" },
      { sep: true },
      { id: "crud_read", label: "CRUD Read" },
      { id: "crud_write", label: "CRUD Write" },
      { id: "tx_orders", label: "TX Orders" },
      { sep: true },
      { id: "fts_search", label: "FTS Search" },
      { id: "join_report", label: "Join 4x" },
      { id: "analytics_report", label: "Analytics" },
      { id: "top_products", label: "Top Products" },
      { id: "csv_export", label: "CSV 50k" },
      { sep: true },
      { id: "io_in_tx", label: "I/O in TX" },
    ];

    // 01. Architectures
    bindSeg("arch-stack", (v) => { st.archStack = v; renderArchSection(); });
    bindSeg("arch-tier", (v) => { st.archTier = v; renderArchSection(); });
    bindSeg("arch-db", (v) => { st.archDb = v; renderArchSection(); });
    makePills("arch-scenarios", allPills, st.archScenario, (id) => { st.archScenario = id; renderArchSection(); });
    renderArchSection();
    renderTlsStrip();

    // 02. Languages
    bindSeg("lang-env", (v) => { st.langEnv = v; renderLangRank(); });
    makePills("lang-scenarios", allPills, st.langScenario, (id) => { st.langScenario = id; renderLangRank(); });
    renderLangRank();

    const pairDbEl = document.getElementById("pair-db");
    bindSeg("pair-select", (v) => {
      st.pairKey = v;
      // Auto-switch DB if selected pair has no overlap on current env
      const [a, b] = v.split("|");
      const [db, arch] = st.pairEnv.split("|");
      if (!getRun(a, db, arch, "crud_read") || !getRun(b, db, arch, "crud_read")) {
        if (getRun(a, "sqlite", "in-process-1000m", "crud_read") && getRun(b, "sqlite", "in-process-1000m", "crud_read")) {
          st.pairEnv = "sqlite|in-process-1000m";
        } else {
          st.pairEnv = "postgres|sidecar-1000m";
        }
        pairDbEl.value = st.pairEnv;
      }
      renderLangPair();
    });
    pairDbEl.addEventListener("change", () => { st.pairEnv = pairDbEl.value; renderLangPair(); });
    renderLangPair();

    // 03. Databases
    bindSeg("db-h2h-stack", (v) => { st.dbH2h = v; renderPgVsMysql(); });
    renderPgVsMysql();

    bindSeg("db-all-tier", (v) => { st.dbAllTier = v; renderAllDbs(); });
    bindSeg("db-all-stack", (v) => { st.dbAllStack = v; renderAllDbs(); });
    makePills("db-all-scenarios", allPills, st.dbAllScenario, (id) => { st.dbAllScenario = id; renderAllDbs(); });
    renderAllDbs();

    // 04. Durability
    bindSeg("dur-stack", (v) => { st.durStack = v; renderDurability(); });
    makePills("dur-scenarios", [
      { id: "tx_orders", label: "TX Orders" },
      { id: "crud_write", label: "CRUD Write" },
      { id: "io_in_tx", label: "I/O in TX" },
      { id: "mixed_workload", label: "Mixed 75/15/10" },
    ], st.durScenario, (id) => { st.durScenario = id; renderDurability(); });
    renderDurability();

    // Tabs 2 & 3
    initExplorer();
    initDataTab();
    document.getElementById("tab-data-count").textContent = String(RUNS.length);

    document.getElementById("btn-download-data").addEventListener("click", () =>
      downloadBlob(JSON.stringify(DATA, null, 2), "manybench-v4.json", "application/json;charset=utf-8")
    );
    document.getElementById("btn-download-presentation").addEventListener("click", triggerPrint);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
