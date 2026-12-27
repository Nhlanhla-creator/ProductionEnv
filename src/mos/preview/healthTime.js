/**
 * Health over time: the company score as a graphic, by month, quarter or year over any range. Select it to
 * break the score down by area in the heat map. History before the baseline comes from the data loaded for
 * the diagnostic; after it, from the live Growth Suite. Sample figures.
 */
import React, { useMemo, useState } from "react";
import { Flag } from "lucide-react";
import { T, Card, PALETTE as P } from "./ui";
import { HEALTH, DIAGNOSTIC } from "./data";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Jan 2025 to Dec 2026. The baseline is Jul 2026 (index 18).
const MONTHS = Array.from({ length: 24 }, (_, i) => ({ m: MON[i % 12], y: 2025 + Math.floor(i / 12), q: Math.floor((i % 12) / 3) + 1 }));
const BASE_I = 18;
const wiggle = (i, k) => (((i * 7 + k * 3) % 5) - 2) * 0.6;
const backfill = (first, k) => Array.from({ length: BASE_I }, (_, i) => Math.round(first - (BASE_I - i) * 0.22 + wiggle(i, k)));
const COMPANY = [...backfill(HEALTH.trend[0].s, 1), ...HEALTH.trend.map((t) => t.s)];
const AREAS = Object.fromEntries(Object.entries(HEALTH.history).map(([a, v], k) => [a, [...backfill(v[0], k + 2), ...v]]));

const GRAINS = [["month", "Months"], ["quarter", "Quarters"], ["year", "Years"]];
function bucket(grain) {
  const groups = [];
  MONTHS.forEach((mo, i) => {
    const key = grain === "month" ? `${mo.m} ${String(mo.y).slice(2)}` : grain === "quarter" ? `Q${mo.q} ${String(mo.y).slice(2)}` : `${mo.y}`;
    let g = groups.find((x) => x.key === key);
    if (!g) { g = { key, idx: [] }; groups.push(g); }
    g.idx.push(i);
  });
  return groups;
}
const avgOf = (series, idx) => Math.round(idx.reduce((n, i) => n + series[i], 0) / idx.length);
const band = (v) => (v >= 75 ? ["#CFE8DA", "#1E5A40", T.good] : v >= 65 ? ["#FBE3C2", "#7A4A00", "#C98A1B"] : v >= 50 ? ["#F6CBA3", "#7A3B00", T.warn] : ["#F3C0BA", "#7F1D16", T.bad]);
const sel = { border: `1px solid ${T.line}`, borderRadius: 8, padding: "5px 8px", fontSize: 13, fontFamily: "inherit", background: "#fff", color: T.ink };

export function HealthOverTime({ breakdown = true, extra = null, area = null, compact = false, offset = 0 }) {
  const [grain, setGrain] = useState("month");
  const groups = useMemo(() => bucket(grain), [grain]);
  const preset = (g, which) => {
    const gs = bucket(g);
    const baseG = gs.findIndex((x) => x.idx.includes(BASE_I));
    return which === "baseline" ? [baseG, gs.length - 1] : which === "12" ? [Math.max(0, gs.findIndex((x) => x.idx.includes(12))), gs.length - 1] : [0, gs.length - 1];
  };
  const [range, setRange] = useState(() => preset("month", "baseline"));
  const open = breakdown;
  const pickGrain = (g) => { setGrain(g); setRange(preset(g, g === "month" ? "baseline" : "all")); };
  const [from, to] = range;
  const shown = groups.slice(from, to + 1);
  const series = (area && AREAS[area] ? AREAS[area] : COMPANY).map((v) => v + offset);
  const co = shown.map((g) => ({ key: g.key, v: avgOf(series, g.idx), base: g.idx.includes(BASE_I), pre: g.idx[g.idx.length - 1] < BASE_I }));
  const first = co[0]?.v ?? 0, last = co[co.length - 1]?.v ?? 0;

  // Graphic geometry
  const W = 900, H = 230, L = 34, R = 16, TOP = 16, B = 34;
  const lo = 40, hi = 90;
  const x = (i) => L + (co.length === 1 ? (W - L - R) / 2 : (i / (co.length - 1)) * (W - L - R));
  const y = (v) => TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - B);
  const line = co.map((c, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(c.v).toFixed(1)}`).join(" ");
  const areaPath = co.length ? `${line} L${x(co.length - 1)},${y(lo)} L${x(0)},${y(lo)} Z` : "";
  const baseAt = co.findIndex((c) => c.base);

  return (
    <Card title={`${area || "Company"} health over time`} aside={breakdown ? "Company score, then the breakdown by area for the same periods" : "Overall score from the baseline to now; healthy from 75"}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
        <div role="tablist" aria-label="Period" style={{ display: "inline-flex", gap: 3, padding: 3, background: "#F2F2F2", borderRadius: 10 }}>
          {GRAINS.map(([g, l]) => <button key={g} role="tab" aria-selected={grain === g} onClick={() => pickGrain(g)} style={{ border: "none", borderRadius: 8, padding: "5px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer", background: grain === g ? T.shale : "transparent", color: grain === g ? "#fff" : T.body }}>{l}</button>)}
        </div>
        <label style={{ fontSize: 12, color: T.muted, display: "flex", gap: 6, alignItems: "center" }}>From
          <select aria-label="From" value={from} onChange={(e) => setRange([Math.min(Number(e.target.value), to), to])} style={sel}>{groups.map((g, i) => <option key={g.key} value={i}>{g.key}</option>)}</select>
        </label>
        <label style={{ fontSize: 12, color: T.muted, display: "flex", gap: 6, alignItems: "center" }}>to
          <select aria-label="To" value={to} onChange={(e) => setRange([from, Math.max(Number(e.target.value), from)])} style={sel}>{groups.map((g, i) => <option key={g.key} value={i}>{g.key}</option>)}</select>
        </label>
        <span style={{ display: "flex", gap: 4 }}>
          {[["baseline", "Since baseline"], ["12", "Last 12 months"], ["all", "All history"]].map(([k, l]) => <button key={k} onClick={() => setRange(preset(grain, k))} style={{ border: `1px solid ${T.line}`, background: "#fff", borderRadius: 999, padding: "4px 10px", fontSize: 12, cursor: "pointer", color: T.body }}>{l}</button>)}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: compact ? "minmax(0, 1fr)" : "190px minmax(0, 1fr)", gap: 14, alignItems: "center", width: "100%", boxSizing: "border-box", border: `1px solid ${T.line}`, borderRadius: 14, padding: 12, background: "linear-gradient(180deg, #FFFFFF 0%, #FAFAFA 100%)" }}>
        {!compact && <div style={{ display: "grid", gap: 4, justifyItems: "start" }}>
          <div style={{ fontSize: 12, color: T.muted }}>{co[co.length - 1]?.key}</div>
          <div style={{ fontSize: 46, fontWeight: 800, color: band(last)[2], lineHeight: 1, letterSpacing: -1 }}>{last}</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: last >= first ? T.good : T.bad }}>{last >= first ? "+" : ""}{last - first} since {co[0]?.key}</div>
          <div style={{ fontSize: 12, color: T.muted }}>Healthy from 75</div>
          {extra}
        </div>}
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Company health by ${grain}: ${co.map((c) => `${c.key} ${c.v}`).join(", ")}`}>
          <defs><linearGradient id="hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={P.teal} stopOpacity="0.28" /><stop offset="100%" stopColor={P.teal} stopOpacity="0.02" /></linearGradient></defs>
          {[[75, hi, "#E8F4EE"], [65, 75, "#FDF4E6"], [50, 65, "#FCEBDD"], [lo, 50, "#FBE7E4"]].map(([a, b, c]) => <rect key={a} x={L} y={y(b)} width={W - L - R} height={y(a) - y(b)} fill={c} />)}
          {[50, 65, 75].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={v === 75 ? T.good : "#E0E0E0"} strokeDasharray={v === 75 ? "6 4" : "0"} /><text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill={T.muted}>{v}</text></g>)}
          {baseAt >= 0 && <g><line x1={x(baseAt)} x2={x(baseAt)} y1={TOP} y2={H - B} stroke={T.brand} strokeDasharray="3 3" /><text x={x(baseAt) + 5} y={TOP + 11} fontSize="11" fontWeight="700" fill={T.brand}>Baseline</text></g>}
          <path d={areaPath} fill="url(#hz)" />
          <path d={line} fill="none" stroke={T.ink} strokeWidth="2.5" strokeLinejoin="round" />
          {co.map((c, i) => (
            <g key={c.key}>
              <circle cx={x(i)} cy={y(c.v)} r={co.length > 14 ? 4 : 7} fill={c.pre ? "#fff" : band(c.v)[2]} stroke={band(c.v)[2]} strokeWidth="2.5"><title>{`${c.key}: ${c.v}`}</title></circle>
              {(co.length <= 14 || i % 3 === 0 || i === co.length - 1) && <text x={x(i)} y={y(c.v) - 12} textAnchor="middle" fontSize="11" fontWeight="800" fill={T.ink}>{c.v}</text>}
              {(co.length <= 14 || i % 3 === 0 || i === co.length - 1) && <text x={x(i)} y={H - B + 18} textAnchor="middle" fontSize="11" fill={T.muted}>{c.key}</text>}
            </g>
          ))}
        </svg>
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, color: T.muted, marginTop: 6 }}>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 5, border: `2px solid ${T.warn}`, marginRight: 5, verticalAlign: -1 }} />Before the baseline: history loaded for the diagnostic</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 5, background: T.warn, marginRight: 5, verticalAlign: -1 }} />After the baseline: live Growth Suite data</span>
        <span><Flag size={11} color={T.brand} aria-hidden="true" style={{ verticalAlign: -1, marginRight: 4 }} />Baseline frozen {DIAGNOSTIC.frozen}</span>
        <span>{grain === "month" ? "Monthly scores" : `Average of the months in each ${grain}`}</span>
      </div>

      {open && (
        <div style={{ overflowX: "auto", marginTop: 14, borderTop: `1px solid ${T.line}`, paddingTop: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: T.ink, marginBottom: 8 }}>Breakdown by area</div>
          <div role="table" aria-label="Health score by area and period" style={{ display: "grid", gridTemplateColumns: `110px repeat(${shown.length}, minmax(52px, 1fr))`, gap: 4, minWidth: 110 + shown.length * 56 }}>
            <div role="columnheader" style={{ fontSize: 12, fontWeight: 700, color: T.muted }}>Area</div>
            {shown.map((g) => <div key={g.key} role="columnheader" style={{ fontSize: 12, fontWeight: 700, color: T.muted, textAlign: "center" }}>{g.key}</div>)}
            <div role="rowheader" style={{ fontSize: 13, fontWeight: 800, color: T.ink, alignSelf: "center" }}>Company</div>
            {co.map((c) => { const [bg, fg] = band(c.v); return <div key={c.key} role="cell" style={{ background: bg, color: fg, textAlign: "center", fontWeight: 800, fontSize: 13, borderRadius: 6, padding: "7px 0", outline: `2px solid ${fg}33` }}>{c.v}</div>; })}
            {Object.entries(AREAS).map(([a, series]) => (
              <React.Fragment key={a}>
                <div role="rowheader" style={{ fontSize: 13, fontWeight: 600, color: T.ink, alignSelf: "center" }}>{a}</div>
                {shown.map((g) => { const v = avgOf(series, g.idx); const [bg, fg] = band(v); return <div key={g.key} role="cell" title={`${a}, ${g.key}: ${v}`} style={{ background: bg, color: fg, textAlign: "center", fontWeight: 700, fontSize: 13, borderRadius: 6, padding: "7px 0" }}>{v}</div>; })}
              </React.Fragment>
            ))}
          </div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, color: T.muted, marginTop: 6 }}>
            {[["75 and above", "#CFE8DA"], ["65 to 74", "#FBE3C2"], ["50 to 64", "#F6CBA3"], ["Below 50", "#F3C0BA"]].map(([l, c]) => <span key={l}><span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: c, marginRight: 5, verticalAlign: -2 }} />{l}</span>)}
            <span>The company score is weighted by area, so it is not a simple average of the rows.</span>
          </div>
        </div>
      )}
    </Card>
  );
}
