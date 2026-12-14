"use client";

import { useState } from "react";
import { Chart, registerables } from "chart.js";
import {
  TrendingUp,
  DollarSign,
  Users,
  Clock,
  Rocket,
  Target,
  Award,
  Activity,
} from "lucide-react";
import { Bar, Doughnut } from "react-chartjs-2";
import { useInvestorInsightsData } from "../../hooks/useInvestorInsightsData";
import useSubscriptionPlan from "../../hooks/useSubscriptionPlan";
import InvestorTopBottom from "./InvestorTopBottom";
import "../../styles/insights-grid.css";

Chart.register(...registerables);

// ── Skeleton Components ───────────────────────────────────────────────────────
const StatCardSkeleton = () => (
  <div className="flex items-center gap-3 bg-cream rounded-xl p-4 flex-1 min-w-[140px]">
    <div className="w-10 h-10 rounded-lg bg-shimmer-light bg-shimmer animate-shimmer" />
    <div className="flex flex-col gap-2 flex-1">
      <div className="h-6 w-16 rounded bg-shimmer-light bg-shimmer animate-shimmer-d1" />
      <div className="h-3 w-24 rounded bg-shimmer-light bg-shimmer animate-shimmer-d2" />
    </div>
  </div>
);

const CanvasCardSkeleton = () => (
  <div
    className="bg-white rounded-2xl border border-lightTan p-5 shadow-sm flex flex-col gap-4"
    style={{ height: 320 }}
  >
    <div className="h-4 w-48 rounded bg-shimmer-light bg-shimmer animate-shimmer" />
    <div className="flex-1 rounded-xl bg-shimmer-light bg-shimmer animate-shimmer-d1" />
  </div>
);

const LeaderboardSkeleton = () => (
  <div className="bg-white rounded-2xl border border-lightTan p-5 flex flex-col gap-4 min-h-[320px]">
    <div className="h-4 w-48 rounded bg-shimmer-light bg-shimmer animate-shimmer" />
    {[1, 2, 3].map((i) => (
      <div
        key={i}
        className="flex items-center gap-3 py-2 border-b border-lightTan last:border-0"
      >
        <div
          className={`w-7 h-7 rounded-full bg-shimmer-light bg-shimmer animate-shimmer-d${i}`}
        />
        <div
          className={`flex-1 h-3 rounded bg-shimmer-light bg-shimmer animate-shimmer-d${i}`}
        />
        <div
          className={`w-20 h-3 rounded bg-shimmer-light bg-shimmer animate-shimmer-d${i + 1}`}
        />
      </div>
    ))}
  </div>
);

// ── Ecosystem Selection chart theme ──────────────────────────────────────────
const BP = {
  darkest: "#3b2409",
  dark: "#5e3f26",
  medium: "#7d5a36",
  warm: "#9c7c54",
  light: "#b8a082",
  pale: "#d4c4b0",
  offwhite: "#f0e8de",
};
const BCOLORS = [
  "#3b2409",
  "#5e3f26",
  "#7d5a36",
  "#9c7c54",
  "#b8a082",
  "#c2a882",
  "#d4c4b0",
  "#a08060",
];
const PORTFOLIO_LINE_COLOR = "#c17d3c";
const CS_CARD_H = "320px";
const CS_CHART_H = "200px";

const csHistogramOpts = (yCb, xTitle) => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: {
    legend: {
      display: true,
      position: "bottom",
      labels: { color: BP.dark, font: { size: 11 }, boxWidth: 12 },
    },
    datalabels: { display: false },
  },
  scales: {
    x: {
      title: { display: true, text: xTitle, color: BP.dark },
      grid: { display: false },
      ticks: { color: BP.dark, font: { size: 10 } },
    },
    y: {
      title: { display: true, text: "Number of SMEs", color: BP.dark },
      beginAtZero: true,
      grid: { color: BP.offwhite },
      ticks: {
        color: BP.dark,
        callback: yCb || ((v) => (Number.isInteger(v) ? v : "")),
        stepSize: 1,
        precision: 0,
      },
    },
  },
});

const csHBarOpts = (integralOnly) => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  indexAxis: "y",
  plugins: { legend: { display: false }, datalabels: { display: false } },
  scales: {
    x: {
      beginAtZero: true,
      grid: { display: true, color: BP.offwhite },
      ticks: {
        color: BP.dark,
        font: { size: 10 },
        ...(integralOnly
          ? {
              callback: (v) => (Number.isInteger(v) ? v : ""),
              precision: 0,
              stepSize: 1,
            }
          : {}),
      },
    },
    y: { grid: { display: false }, ticks: { color: BP.dark, font: { size: 11 } } },
  },
});

const csDoughnutOpts = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: {
    legend: {
      position: "bottom",
      labels: { color: BP.dark, font: { size: 11 }, boxWidth: 12 },
    },
    datalabels: { color: BP.offwhite },
  },
};

const csMonthlyComboOpts = (max) => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: {
    legend: {
      position: "bottom",
      labels: { color: BP.dark, font: { size: 11 }, boxWidth: 12 },
    },
    datalabels: { display: false },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: { color: BP.dark, font: { size: 10 } },
      title: { display: true, text: "Month", color: BP.dark },
    },
    y: {
      beginAtZero: true,
      max: Math.max(1, max || 1),
      grid: { color: BP.offwhite },
      ticks: {
        color: BP.dark,
        callback: (v) => (Number.isInteger(v) ? v : ""),
        stepSize: 1,
        precision: 0,
      },
      title: { display: true, text: "Profiles Registered", color: BP.dark },
    },
  },
});

// ── Shared primitives ─────────────────────────────────────────────────────────
const CsCard = ({ title, footer, children }) => (
  <div
    style={{
      background: "#fff",
      borderRadius: "10px",
      padding: "16px",
      height: CS_CARD_H,
      boxShadow: "0 2px 10px rgba(59,36,9,0.07)",
      border: `1px solid ${BP.pale}`,
      display: "flex",
      flexDirection: "column",
    }}
  >
    <div
      style={{
        paddingBottom: "8px",
        borderBottom: `1px solid ${BP.offwhite}`,
        marginBottom: "8px",
      }}
    >
      <h3 style={{ fontSize: "13px", fontWeight: "700", color: BP.dark, margin: 0 }}>
        {title}
      </h3>
    </div>
    <div
      style={{
        flex: 1,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {children}
    </div>
    {footer && (
      <div
        style={{
          marginTop: "8px",
          padding: "6px 10px",
          background: BP.offwhite,
          borderRadius: "6px",
          flexShrink: 0,
        }}
      >
        {footer}
      </div>
    )}
  </div>
);

const CsPill = ({ label, active, onClick }) => (
  <button
    onClick={onClick}
    style={{
      padding: "4px 12px",
      borderRadius: "20px",
      cursor: "pointer",
      fontSize: "10px",
      border: `1.5px solid ${active ? BP.medium : BP.pale}`,
      fontWeight: active ? 700 : 500,
      background: active ? BP.medium : "#fff",
      color: active ? "#fff" : BP.medium,
    }}
  >
    {label}
  </button>
);

const CsEmpty = ({ message = "No platform data recorded yet" }) => (
  <div
    style={{
      flex: 1,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: BP.light,
      fontSize: "12px",
      fontStyle: "italic",
      textAlign: "center",
      padding: "0 12px",
    }}
  >
    {message}
  </div>
);

// ── Score Range View ──────────────────────────────────────────────────────────
const CsScoreRangeView = ({
  min,
  pipelineAvg,
  max,
  target,
  ecoSystemAvg,
  suffix = "%",
}) => {
  if (!min && !pipelineAvg && !max) return <CsEmpty />;
  const clamp = (v) => Math.min(Math.max(v || 0, 0), 100);
  const mn = clamp(min);
  const pa = clamp(pipelineAvg);
  const mx = clamp(max);

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "8px",
      }}
    >
      <div
        style={{
          fontSize: "42px",
          fontWeight: "800",
          color: BP.darkest,
          lineHeight: 1,
          marginTop: "-4px",
        }}
      >
        {ecoSystemAvg}
        <span style={{ fontSize: "22px" }}>{suffix}</span>
      </div>
      <div style={{ fontSize: "12px", color: BP.medium, fontWeight: 600 }}>
        Target: {target}
        {suffix}
      </div>
      <div style={{ width: "100%", marginTop: "2px" }}>
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "10px",
            background: BP.pale,
            borderRadius: "6px",
            overflow: "visible",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: `${mx}%`,
              height: "100%",
              background: BP.light,
              borderRadius: "6px",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: `${pa}%`,
              height: "100%",
              background: BP.medium,
              borderRadius: "6px",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: `${mn}%`,
              height: "100%",
              background: BP.dark,
              borderRadius: "6px",
            }}
          />
        </div>
        <div
          style={{
            position: "relative",
            width: "95%",
            height: "30px",
            marginTop: "4px",
          }}
        >
          {[
            { val: mn, label: "Min", color: BP.dark },
            { val: pa, label: "Ecosystem Avg", color: BP.medium },
            { val: mx, label: "Max", color: BP.light },
          ].map(({ val, label, color }) => (
            <div
              key={label}
              style={{
                position: "absolute",
                left: `${val}%`,
                transform: "translateX(-50%)",
                textAlign: "center",
                whiteSpace: "nowrap",
              }}
            >
              <div style={{ fontSize: "12px", fontWeight: 700, color }}>
                {val}
                {suffix}
              </div>
            </div>
          ))}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
            marginTop: "2px",
          }}
        >
          {[
            { label: "Min", color: BP.darkest },
            { label: "Ecosystem Avg", color: BP.medium },
            { label: "Max", color: BP.light },
          ].map(({ label, color }) => (
            <div
              key={label}
              style={{ display: "flex", alignItems: "center", gap: "4px" }}
            >
              <div
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "5px",
                  background: color,
                }}
              />
              <div style={{ fontSize: "10px", color }}>{label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ── Histogram dataset builder ─────────────────────────────────────────────────
const buildHistogramData = (ecosystemDist, portfolioDist) => ({
  labels: Object.keys(ecosystemDist),
  datasets: [
    {
      type: "bar",
      label: "All Platform SMEs",
      data: Object.values(ecosystemDist),
      backgroundColor: BCOLORS.slice(0, Object.keys(ecosystemDist).length),
      order: 2,
    },
    {
      type: "line",
      label: "My Portfolio",
      data: Object.keys(ecosystemDist).map((k) => portfolioDist?.[k] || 0),
      borderColor: PORTFOLIO_LINE_COLOR,
      backgroundColor: "transparent",
      tension: 0.4,
      pointBackgroundColor: PORTFOLIO_LINE_COLOR,
      pointBorderColor: "#fff",
      pointBorderWidth: 2,
      pointRadius: 5,
      pointHoverRadius: 7,
      order: 1,
    },
  ],
});

// ── Ecosystem Selection cards ─────────────────────────────────────────────────
const CsAverageMatchStrength = ({ metrics, portfolioMetrics }) => {
  const [view, setView] = useState("range");
  const m = metrics?.match || {};
  const ecosystemDist = m.dist || {};
  const portfolioDist = portfolioMetrics?.match?.dist || {};
  const hasData = m.min > 0 || m.avg > 0;

  return (
    <CsCard title="Ecosystem Match Strength (%)">
      <div
        style={{
          display: "flex",
          gap: "6px",
          marginBottom: "8px",
          flexShrink: 0,
        }}
      >
        <CsPill
          label="Range"
          active={view === "range"}
          onClick={() => setView("range")}
        />
        <CsPill
          label="Histogram"
          active={view === "histogram"}
          onClick={() => setView("histogram")}
        />
      </div>
      {hasData ? (
        view === "range" ? (
          <CsScoreRangeView
            min={m.min}
            pipelineAvg={m.avg}
            max={m.max}
            target={75}
            ecoSystemAvg={m.avg}
          />
        ) : (
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ flex: 1, minHeight: 0 }}>
              <Bar
                options={csHistogramOpts(
                  (v) => (Number.isInteger(v) ? v : ""),
                  "Ecosystem Match Strength (%)"
                )}
                data={buildHistogramData(ecosystemDist, portfolioDist)}
              />
            </div>
          </div>
        )
      ) : (
        <CsEmpty message="No active fund criteria to score ecosystem SMEs" />
      )}
    </CsCard>
  );
};

const CsAverageBIGScore = ({ metrics, portfolioMetrics }) => {
  const [view, setView] = useState("range");
  const b = metrics?.bigScore || {};
  const ecosystemDist = b.dist || {};
  const portfolioDist = portfolioMetrics?.bigScore?.dist || {};
  const hasData = b.min > 0 || b.avg > 0;

  return (
    <CsCard title="Ecosystem BIG Score (%)">
      <div
        style={{
          display: "flex",
          gap: "6px",
          marginBottom: "8px",
          flexShrink: 0,
        }}
      >
        <CsPill
          label="Range"
          active={view === "range"}
          onClick={() => setView("range")}
        />
        <CsPill
          label="Histogram"
          active={view === "histogram"}
          onClick={() => setView("histogram")}
        />
      </div>
      {hasData ? (
        view === "range" ? (
          <CsScoreRangeView
            min={b.min}
            pipelineAvg={b.avg}
            max={b.max}
            target={70}
            ecoSystemAvg={b.avg}
          />
        ) : (
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ flex: 1, minHeight: 0 }}>
              <Bar
                options={csHistogramOpts(
                  (v) => (Number.isInteger(v) ? v : ""),
                  "Ecosystem BIG Score (%)"
                )}
                data={buildHistogramData(ecosystemDist, portfolioDist)}
              />
            </div>
          </div>
        )
      ) : (
        <CsEmpty message="No evaluated BIG Scores recorded on platform yet" />
      )}
    </CsCard>
  );
};

const CsFundingReadinessRate = ({ metrics }) => {
  const rate = metrics?.fundingReadinessRate ?? 0;
  const total = metrics?.totalSMEs ?? 0;
  const ready = metrics?.fundingReadyCount ?? Math.round((rate / 100) * total);

  return (
    <CsCard title="Ecosystem Funding Readiness (%)">
      {total > 0 ? (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            marginTop: "-4px",
          }}
        >
          <div
            style={{
              fontSize: "42px",
              fontWeight: "800",
              color: BP.darkest,
              lineHeight: 1,
            }}
          >
            {rate}
            <span style={{ fontSize: "22px" }}>%</span>
          </div>
          <div style={{ fontSize: "12px", color: BP.medium, fontWeight: 600 }}>
            {ready} of {total} evaluated SMEs ≥ 70% BIG Score
          </div>
          <div style={{ width: "100%", marginTop: "2px" }}>
            <div
              style={{
                width: "100%",
                background: BP.pale,
                borderRadius: "6px",
                height: "10px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${rate}%`,
                  background: BP.medium,
                  height: "100%",
                  borderRadius: "6px",
                }}
              />
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                width: "100%",
                padding: "4px",
              }}
            >
              <span style={{ fontSize: "12px", color: BP.warm }}>
                Current: {rate}%
              </span>
              <span style={{ fontSize: "12px", color: BP.warm }}>Target: 70%</span>
            </div>
          </div>
        </div>
      ) : (
        <CsEmpty message="No evaluated platform SMEs yet" />
      )}
    </CsCard>
  );
};

const CsAverageVettingTime = ({ metrics }) => {
  const ACTUAL = metrics?.vetting?.avg || 0;
  const TARGET = metrics?.vetting?.target || 10;
  const VARIANCE = ACTUAL - TARGET;
  const R = 40;
  const CIRC = 2 * Math.PI * R;
  const offset = CIRC - (CIRC * Math.min(ACTUAL, 60)) / 60;

  return (
    <CsCard title="Platform Funder Review SLA (Days)">
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {ACTUAL > 0 ? (
          <>
            <svg width="160" height="160" viewBox="0 0 160 160">
              <circle
                cx="80"
                cy="80"
                r={R}
                stroke={BP.pale}
                strokeWidth="11"
                fill="none"
              />
              <circle
                cx="80"
                cy="80"
                r={R}
                stroke={ACTUAL <= TARGET ? BP.medium : BP.dark}
                strokeWidth="11"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={CIRC}
                strokeDashoffset={offset}
                transform="rotate(-90 80 80)"
              />
              <text
                x="80"
                y="76"
                textAnchor="middle"
                fill={BP.darkest}
                fontSize="26"
                fontWeight="800"
              >
                {Math.round(ACTUAL)}
              </text>
              <text
                x="80"
                y="94"
                textAnchor="middle"
                fill={BP.warm}
                fontSize="12"
              >
                days
              </text>
            </svg>
            <div style={{ display: "flex", gap: "18px" }}>
              {[
                ["Platform Avg", `${Math.round(ACTUAL)}d`, BP.dark],
                ["Benchmark", `${TARGET}d`, BP.medium],
                [
                  "Variance",
                  `${VARIANCE > 0 ? "+" : ""}${Math.round(VARIANCE)}d`,
                  VARIANCE > 0 ? "#8b3a1a" : BP.medium,
                ],
              ].map(([l, v, col]) => (
                <div key={l} style={{ textAlign: "center" }}>
                  <div
                    style={{
                      fontSize: "11px",
                      color: BP.warm,
                      marginBottom: "2px",
                    }}
                  >
                    {l}
                  </div>
                  <div
                    style={{ fontSize: "14px", fontWeight: "700", color: col }}
                  >
                    {v}
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <CsEmpty message="No funder review timelines recorded on platform yet" />
        )}
      </div>
    </CsCard>
  );
};

const CsEcosystemStages = ({ metrics }) => {
  const [view, setView] = useState("stage");
  const dist = metrics?.stageDist || {};
  const nonZeroEntries = Object.entries(dist).filter(([, v]) => v > 0);
  const sortedEntries = [...nonZeroEntries].sort((a, b) => b[1] - a[1]);
  const hbarLabels = sortedEntries.map(([k]) => k);
  const hbarValues = sortedEntries.map(([, v]) => v);
  const doughnutLabels = sortedEntries.map(([k]) => k);
  const doughnutValues = sortedEntries.map(([, v]) => v);
  const hasData = nonZeroEntries.length > 0;
  const innerH = Math.max(parseInt(CS_CHART_H, 10), hbarLabels.length * 28);

  return (
    <CsCard title="Ecosystem SMEs by Business Stage">
      <div
        style={{
          display: "flex",
          gap: "6px",
          marginBottom: "8px",
          flexShrink: 0,
        }}
      >
        <CsPill
          label="Bar Dist."
          active={view === "stage"}
          onClick={() => setView("stage")}
        />
        <CsPill
          label="Share"
          active={view === "funnel"}
          onClick={() => setView("funnel")}
        />
      </div>
      {hasData ? (
        <>
          <div style={{ flex: 1, overflow: "hidden" }}>
            {view === "stage" ? (
              <div
                style={{
                  height: `${innerH}px`,
                  overflowY: hbarLabels.length > 6 ? "auto" : "visible",
                }}
              >
                <Bar
                  options={csHBarOpts(true)}
                  data={{
                    labels: hbarLabels,
                    datasets: [
                      {
                        label: "# SMEs",
                        data: hbarValues,
                        backgroundColor: BCOLORS.slice(0, hbarLabels.length),
                      },
                    ],
                  }}
                />
              </div>
            ) : (
              <div style={{ height: "190px", position: "relative" }}>
                <Doughnut
                  options={csDoughnutOpts}
                  data={{
                    labels: doughnutLabels,
                    datasets: [
                      {
                        data: doughnutValues,
                        backgroundColor: BCOLORS.slice(0, doughnutLabels.length),
                        borderWidth: 2,
                        borderColor: "#fff",
                      },
                    ],
                  }}
                />
              </div>
            )}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: "4px",
              flexWrap: "wrap",
              flexShrink: 0,
            }}
          >
            {doughnutLabels.slice(0, 5).map((s, i) => (
              <span
                key={s}
                style={{
                  fontSize: "9px",
                  color: BP.dark,
                  background: BP.offwhite,
                  padding: "2px 6px",
                  borderRadius: "10px",
                }}
              >
                {s}: <strong>{doughnutValues[i]}</strong>
              </span>
            ))}
          </div>
        </>
      ) : (
        <CsEmpty message="No SME operation stages recorded yet" />
      )}
    </CsCard>
  );
};

// ── Ecosystem Selection skeleton ──────────────────────────────────────────────
const CsCohortSkeleton = () => {
  const cardShell = (children) => (
    <div
      className="bg-white rounded-xl p-4 border border-paleBrown flex flex-col"
      style={{
        height: CS_CARD_H,
        boxShadow: "0 2px 10px rgba(59,36,9,0.07)",
      }}
    >
      <div className="pb-2 border-b border-offWhite mb-3">
        <div className="w-3/4 h-4 bg-shimmer-dark bg-shimmer animate-shimmer rounded" />
      </div>
      {children}
    </div>
  );

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
        gap: "20px",
      }}
    >
      {[1, 2, 3, 4, 5].map((i) =>
        cardShell(
          <div
            key={i}
            className="flex-1 rounded-xl bg-shimmer-light bg-shimmer animate-shimmer-d1"
          />
        )
      )}
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────────────────────
export function InvestorInsights({ isInvestorProfile }) {
  const [activeTab, setActiveTab] = useState("ecosystem-selection");

  const isViewerMode =
    typeof window !== "undefined" &&
    (sessionStorage.getItem("investorViewMode") === "true" ||
      sessionStorage.getItem("viewOrigin") === "cmf") &&
    Boolean(sessionStorage.getItem("viewingSMEId"));
  const viewingSMEId =
    typeof window !== "undefined"
      ? sessionStorage.getItem("viewingSMEId")
      : null;
  const targetFunderId = isViewerMode && viewingSMEId ? viewingSMEId : null;
  const { subscriptionLoading } = useSubscriptionPlan(targetFunderId);

  const { loading, error, insightsData } = useInvestorInsightsData();

  if (subscriptionLoading && !isViewerMode) {
    return (
      <div className="min-h-screen px-5 py-6 flex items-center justify-center">
        <div className="text-center text-mediumBrown">
          <h2>Checking subscription...</h2>
        </div>
      </div>
    );
  }

  const ceilMax = (vals) =>
    Math.max(1, Math.ceil(Math.max(0, ...(vals || []).map((v) => Number(v) || 0))));

  const csHBarOptsWithMax = (
    xTitle,
    max,
    stacked = false,
    tickCb = null,
    integralOnly = true
  ) => ({
    ...csHBarOpts(integralOnly),
    scales: {
      x: {
        ...csHBarOpts(integralOnly).scales.x,
        max,
        stacked,
        title: { display: true, text: xTitle, color: BP.dark },
        ticks: {
          ...csHBarOpts(integralOnly).scales.x.ticks,
          ...(tickCb ? { callback: tickCb } : {}),
        },
      },
      y: { ...csHBarOpts(integralOnly).scales.y, stacked },
    },
  });

  const tabs = [
    { id: "ecosystem-selection", label: "Ecosystem Selection", icon: Users },
    { id: "funder-types", label: "Funder Types & Reach", icon: Rocket },
    { id: "sector-focus", label: "Sector Focus", icon: Target },
    { id: "outcomes-effectiveness", label: "Outcomes & Effectiveness", icon: Award },
    { id: "engagement-patterns", label: "Engagement Patterns", icon: Activity },
    { id: "top-bottom", label: "Top & Bottom", icon: Award },
  ];

  const h = insightsData?.headline || {
    matchRate: 0,
    avgFundingAmount: 0,
    fundersCount: 0,
    ecosystemSmeCount: 0,
    avgFunderReviewDays: 0,
  };

  const formattedAvgFunding =
    h.avgFundingAmount >= 1_000_000
      ? `R${(h.avgFundingAmount / 1_000_000).toFixed(2)}M`
      : h.avgFundingAmount >= 1_000
      ? `R${Math.round(h.avgFundingAmount / 1_000)}K`
      : `R${Math.round(h.avgFundingAmount || 0).toLocaleString()}`;

  const statCards = [
    { icon: TrendingUp, value: `${h.matchRate}%`, label: "Ecosystem Match Rate" },
    { icon: DollarSign, value: formattedAvgFunding, label: "Avg. SME Funding Ask" },
    {
      icon: Users,
      value: `${h.fundersCount}/${h.ecosystemSmeCount}`,
      label: "Investors to SMEs Ratio",
    },
    { icon: Clock, value: `${h.avgFunderReviewDays}d`, label: "Avg. Funder Review SLA" },
  ];

  // Platform-wide derived datasets
  const funderTypeEntries = Object.entries(insightsData?.funderTypes || {}).filter(
    ([, v]) => v > 0
  );
  const provinceEntries = Object.entries(
    insightsData?.provinceDistribution || {}
  )
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const instrumentDemandEntries = Object.entries(
    insightsData?.instrumentDemand || {}
  ).filter(([, v]) => v > 0);
  const industryReadinessObj = insightsData?.industryReadinessDistribution || {};
  const industryReadinessHasData = Object.values(industryReadinessObj).some(
    (d) => (d.ready || 0) + (d.preReady || 0) > 0
  );
  const ecoByIndustryEntries = Object.entries(
    insightsData?.ecosystemByIndustry || {}
  ).filter(([, v]) => v > 0);
  const bigByStageEntries = Object.entries(
    insightsData?.avgBigByOperationStage || {}
  ).filter(([, v]) => v > 0);
  const avgFundingInstEntries = Object.entries(
    insightsData?.avgFundingByInstrument || {}
  ).filter(([, v]) => v > 0);
  const readinessInstList = (insightsData?.readinessRateByInstrument || []).filter(
    (d) => d.total > 0
  );
  const readinessMixEntries = Object.entries(
    insightsData?.readinessMix || {}
  ).filter(([, v]) => v > 0);
  const monthlyRegs = insightsData?.monthlyRegistrations || {
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    smes: {},
    funders: {},
  };
  const hasMonthlyRegs =
    Object.values(monthlyRegs.smes || {}).some((v) => v > 0) ||
    Object.values(monthlyRegs.funders || {}).some((v) => v > 0);

  return (
    <div className="min-h-screen px-5 py-6 box-border">
      {isInvestorProfile && (
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-mediumBrown mt-0 mb-1">
            BIG Platform Insights
          </h1>
          <p className="text-lg text-lightBrown m-0 font-normal">
            Platform-wide analytics and benchmarks across all SMEs and funders in the BIG Marketplace ecosystem
          </p>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-[#fdf0ec] border border-[#e8d4cc] text-sm text-[#9b3a1a]">
          Unable to load some ecosystem insights metrics: {error}
        </div>
      )}

      {/* Top 4 KPI Summary Cards */}
      <div className="flex flex-wrap gap-3 mb-6">
        {loading
          ? [1, 2, 3, 4].map((i) => <StatCardSkeleton key={i} />)
          : statCards.map(({ icon: Icon, value, label }) => (
              <div
                key={label}
                className="flex items-center gap-3 bg-cream rounded-xl p-4 flex-1 min-w-[140px] shadow-sm border border-lightTan"
              >
                <div className="w-10 h-10 rounded-lg bg-mediumBrown/10 flex items-center justify-center text-mediumBrown flex-shrink-0">
                  <Icon size={18} />
                </div>
                <div>
                  <div className="text-2xl font-bold text-darkBrown leading-tight">
                    {value}
                  </div>
                  <div className="text-xs text-lightBrown mt-0.5">{label}</div>
                </div>
              </div>
            ))}
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 flex-wrap mb-5">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border transition-all duration-200 cursor-pointer ${
              activeTab === id
                ? "bg-mediumBrown text-white border-mediumBrown shadow-md"
                : "bg-white text-textBrown border-lightTan hover:border-mediumBrown hover:text-mediumBrown"
            }`}
          >
            <Icon size={13} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div
        className={
          activeTab === "ecosystem-selection" || activeTab === "top-bottom"
            ? ""
            : "insights-grid"
        }
      >
        {activeTab === "ecosystem-selection" &&
          (loading ? (
            <CsCohortSkeleton />
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                gap: "20px",
              }}
            >
              <CsAverageMatchStrength
                metrics={insightsData?.ecosystemMetrics}
                portfolioMetrics={insightsData?.portfolioMetrics}
              />
              <CsAverageBIGScore
                metrics={insightsData?.ecosystemMetrics}
                portfolioMetrics={insightsData?.portfolioMetrics}
              />
              <CsFundingReadinessRate metrics={insightsData?.ecosystemMetrics} />
              <CsAverageVettingTime metrics={insightsData?.ecosystemMetrics} />
              <CsEcosystemStages metrics={insightsData?.ecosystemMetrics} />
            </div>
          ))}

        {activeTab === "funder-types" &&
          (loading ? (
            <>
              <CanvasCardSkeleton />
              <CanvasCardSkeleton />
              <LeaderboardSkeleton />
            </>
          ) : (
            <>
              <CsCard title="Platform Funder Type Breakdown">
                {funderTypeEntries.length > 0 ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Bar
                      data={{
                        labels: funderTypeEntries.map(([k]) => k),
                        datasets: [
                          {
                            label: "Investors",
                            data: funderTypeEntries.map(([, v]) => v),
                            backgroundColor: BCOLORS.slice(
                              0,
                              funderTypeEntries.length
                            ),
                          },
                        ],
                      }}
                      options={csHBarOptsWithMax(
                        "Number of Investors",
                        ceilMax(funderTypeEntries.map(([, v]) => v))
                      )}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No investor firm types recorded yet" />
                )}
              </CsCard>

              <CsCard title="Ecosystem SMEs by Geography">
                {provinceEntries.length > 0 ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Bar
                      data={{
                        labels: provinceEntries.map(([k]) => k),
                        datasets: [
                          {
                            label: "SMEs",
                            data: provinceEntries.map(([, v]) => v),
                            backgroundColor: BCOLORS.slice(0, provinceEntries.length),
                          },
                        ],
                      }}
                      options={csHBarOptsWithMax(
                        "Number of SMEs",
                        ceilMax(provinceEntries.map(([, v]) => v))
                      )}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No SME locations recorded yet" />
                )}
              </CsCard>

              <CsCard title="Top 3 Longest Established SMEs">
                {(insightsData?.longestEstablishedSMEs || []).length > 0 ? (
                  <div className="flex flex-col gap-0 flex-1">
                    {insightsData.longestEstablishedSMEs.map((sme, i) => (
                      <div
                        key={`${sme.name}-${i}`}
                        className="flex items-center gap-3 py-2.5 border-b border-lightTan last:border-0"
                      >
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0 ${
                            i === 0
                              ? "bg-accentGold"
                              : i === 1
                              ? "bg-lightBrown"
                              : "bg-lightTan text-textBrown"
                          }`}
                        >
                          #{i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm text-textBrown font-medium truncate">
                            {sme.name}
                          </div>
                          <div className="text-[11px] text-lightBrown truncate">
                            {sme.stage}
                          </div>
                        </div>
                        <span className="text-xs text-lightBrown whitespace-nowrap">
                          {sme.daysOnPlatform}d on platform
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <CsEmpty message="No SME registration dates recorded yet" />
                )}
              </CsCard>
            </>
          ))}

        {activeTab === "sector-focus" &&
          (loading ? (
            <>
              <CanvasCardSkeleton />
              <CanvasCardSkeleton />
              <CanvasCardSkeleton />
            </>
          ) : (
            <>
              <CsCard title="Funding Instrument Demand (All SMEs)">
                {instrumentDemandEntries.length > 0 ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Bar
                      data={{
                        labels: instrumentDemandEntries.map(([k]) => k),
                        datasets: [
                          {
                            label: "SMEs",
                            data: instrumentDemandEntries.map(([, v]) => v),
                            backgroundColor: BCOLORS.slice(
                              0,
                              instrumentDemandEntries.length
                            ),
                          },
                        ],
                      }}
                      options={csHBarOptsWithMax(
                        "Number of SMEs",
                        ceilMax(instrumentDemandEntries.map(([, v]) => v))
                      )}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No funding instrument requests recorded yet" />
                )}
              </CsCard>

              <CsCard title="Ecosystem Industry Readiness">
                {industryReadinessHasData ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Bar
                      data={{
                        labels: Object.keys(industryReadinessObj),
                        datasets: [
                          {
                            label: "Funding Ready (≥70%)",
                            data: Object.values(industryReadinessObj).map(
                              (d) => d.ready || 0
                            ),
                            backgroundColor: BP.dark,
                          },
                          {
                            label: "Pre-Ready / Unrated",
                            data: Object.values(industryReadinessObj).map(
                              (d) => d.preReady || 0
                            ),
                            backgroundColor: BP.pale,
                          },
                        ],
                      }}
                      options={csHBarOptsWithMax(
                        "SME Count",
                        ceilMax(
                          Object.values(industryReadinessObj).map(
                            (d) => (d.ready || 0) + (d.preReady || 0)
                          )
                        ),
                        true
                      )}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No SME industry profiles recorded yet" />
                )}
              </CsCard>

              <CsCard title="Ecosystem SMEs by Industry">
                {ecoByIndustryEntries.length > 0 ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Bar
                      data={{
                        labels: ecoByIndustryEntries.map(([k]) => k),
                        datasets: [
                          {
                            label: "SMEs",
                            data: ecoByIndustryEntries.map(([, v]) => v),
                            backgroundColor: BCOLORS.slice(
                              0,
                              ecoByIndustryEntries.length
                            ),
                          },
                        ],
                      }}
                      options={csHBarOptsWithMax(
                        "Number of SMEs",
                        ceilMax(ecoByIndustryEntries.map(([, v]) => v))
                      )}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No industry profiles recorded yet" />
                )}
              </CsCard>
            </>
          ))}

        {activeTab === "outcomes-effectiveness" &&
          (loading ? (
            <>
              <CanvasCardSkeleton />
              <CanvasCardSkeleton />
              <CanvasCardSkeleton />
            </>
          ) : (
            <>
              <CsCard title="Avg. BIG Score by Business Stage">
                {bigByStageEntries.length > 0 ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Bar
                      data={{
                        labels: bigByStageEntries.map(([k]) => k),
                        datasets: [
                          {
                            label: "Average BIG Score (%)",
                            data: bigByStageEntries.map(([, v]) => v),
                            backgroundColor: BCOLORS.slice(
                              0,
                              bigByStageEntries.length
                            ),
                          },
                        ],
                      }}
                      options={csHBarOptsWithMax("Average BIG Score (%)", 100)}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No evaluated BIG Scores across business stages yet" />
                )}
              </CsCard>

              <CsCard title="Avg. Funding Ask by Instrument">
                {avgFundingInstEntries.length > 0 ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Bar
                      data={{
                        labels: avgFundingInstEntries.map(([k]) => k),
                        datasets: [
                          {
                            label: "Avg Funding Ask (ZAR M)",
                            data: avgFundingInstEntries.map(([, v]) => v),
                            backgroundColor: BCOLORS.slice(
                              0,
                              avgFundingInstEntries.length
                            ),
                          },
                        ],
                      }}
                      options={csHBarOptsWithMax(
                        "Avg Funding Ask (Millions ZAR)",
                        Math.max(
                          1,
                          Math.ceil(
                            Math.max(...avgFundingInstEntries.map(([, v]) => v)) * 10
                          ) / 10
                        ),
                        false,
                        (v) => `R${v}M`,
                        false
                      )}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No SME funding amounts recorded yet" />
                )}
              </CsCard>

              <CsCard title="Readiness Rate by Instrument (%)">
                {readinessInstList.length > 0 ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Bar
                      data={{
                        labels: readinessInstList.map((d) => d.type),
                        datasets: [
                          {
                            label: "Funding Ready (%)",
                            data: readinessInstList.map((d) => d.rate),
                            backgroundColor: BCOLORS.slice(
                              0,
                              readinessInstList.length
                            ),
                          },
                        ],
                      }}
                      options={csHBarOptsWithMax(
                        "Funding Ready Rate (%)",
                        100,
                        false,
                        (v) => `${v}%`
                      )}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No evaluated SME instrument readiness data yet" />
                )}
              </CsCard>
            </>
          ))}

        {activeTab === "engagement-patterns" &&
          (loading ? (
            <>
              <CanvasCardSkeleton />
              <CanvasCardSkeleton />
            </>
          ) : (
            <>
              <CsCard title="Ecosystem Readiness Distribution">
                {readinessMixEntries.length > 0 ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Doughnut
                      options={csDoughnutOpts}
                      data={{
                        labels: readinessMixEntries.map(([k]) => k),
                        datasets: [
                          {
                            data: readinessMixEntries.map(([, v]) => v),
                            backgroundColor: [BP.dark, BP.pale],
                            borderWidth: 2,
                            borderColor: "#fff",
                          },
                        ],
                      }}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No evaluated BIG Scores recorded yet" />
                )}
              </CsCard>

              <CsCard title="Platform Registrations by Month">
                {hasMonthlyRegs ? (
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <Bar
                      data={{
                        labels: monthlyRegs.months,
                        datasets: [
                          {
                            type: "bar",
                            label: "SME Profiles Registered",
                            data: monthlyRegs.months.map(
                              (m) => monthlyRegs.smes[m] || 0
                            ),
                            backgroundColor: BP.warm,
                            borderRadius: 4,
                          },
                          {
                            type: "line",
                            label: "Investor Profiles Registered",
                            data: monthlyRegs.months.map(
                              (m) => monthlyRegs.funders[m] || 0
                            ),
                            borderColor: PORTFOLIO_LINE_COLOR,
                            backgroundColor: "transparent",
                            tension: 0.35,
                            pointBackgroundColor: PORTFOLIO_LINE_COLOR,
                            pointBorderColor: "#fff",
                            pointBorderWidth: 2,
                            pointRadius: 4,
                            pointHoverRadius: 6,
                          },
                        ],
                      }}
                      options={csMonthlyComboOpts(
                        ceilMax([
                          ...monthlyRegs.months.map(
                            (m) => monthlyRegs.smes[m] || 0
                          ),
                          ...monthlyRegs.months.map(
                            (m) => monthlyRegs.funders[m] || 0
                          ),
                        ])
                      )}
                    />
                  </div>
                ) : (
                  <CsEmpty message="No platform registration timestamps recorded yet" />
                )}
              </CsCard>
            </>
          ))}

        {activeTab === "top-bottom" &&
          (loading ? (
            <div className="insights-grid">
              <LeaderboardSkeleton />
              <LeaderboardSkeleton />
              <LeaderboardSkeleton />
            </div>
          ) : (
            <InvestorTopBottom insightsData={insightsData} />
          ))}
      </div>
    </div>
  );
}
export default InvestorInsights;
