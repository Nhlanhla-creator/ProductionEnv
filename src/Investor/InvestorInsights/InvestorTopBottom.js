import React, { useState } from "react";

const B = {
  darkest: "#3b2409",
  dark: "#5e3f26",
  medium: "#7d5a36",
  warm: "#9c7c54",
  light: "#b8a082",
  pale: "#d4c4b0",
  offwhite: "#f0e8de",
};

const Card = ({ title, children }) => (
  <div
    style={{
      background: "#fff",
      borderRadius: "10px",
      padding: "20px",
      minHeight: "320px",
      boxShadow: "0 2px 10px rgba(59,36,9,0.07)",
      border: `1px solid ${B.pale}`,
      display: "flex",
      flexDirection: "column",
    }}
  >
    <div
      style={{
        paddingBottom: "10px",
        borderBottom: `1px solid ${B.offwhite}`,
        marginBottom: "10px",
      }}
    >
      <h3 style={{ fontSize: "14px", fontWeight: "700", color: B.dark, margin: 0 }}>
        {title}
      </h3>
    </div>
    <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>{children}</div>
  </div>
);

const Pill = ({ label, active, onClick }) => (
  <button
    onClick={onClick}
    style={{
      padding: "5px 14px",
      borderRadius: "20px",
      cursor: "pointer",
      fontSize: "11px",
      border: `1.5px solid ${active ? B.medium : B.pale}`,
      fontWeight: active ? 700 : 500,
      background: active ? B.medium : "#fff",
      color: active ? "#fff" : B.medium,
    }}
  >
    {label}
  </button>
);

const MEDALS = ["🥇", "🥈", "🥉"];

const formatRevenueDisplay = (rev) => {
  if (!rev || rev <= 0) return "-";
  if (rev >= 1_000_000) return `R${(rev / 1_000_000).toFixed(1)}M`;
  if (rev >= 1_000) return `R${Math.round(rev / 1_000)}K`;
  return `R${Math.round(rev).toLocaleString()}`;
};

const RankedTable = ({
  rows,
  isTop,
  metricLabel,
  unit = "",
  fmt,
  bottomStartRank = 0,
}) => {
  if (!rows || rows.length === 0) {
    return (
      <div
        style={{
          color: B.light,
          fontSize: "12px",
          fontStyle: "italic",
          padding: "1rem",
        }}
      >
        Not enough data yet
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: 1 }}>
      {rows.map((row, i) => (
        <div
          key={`${row.name}-${i}`}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            padding: "10px 12px",
            borderRadius: "8px",
            background: isTop
              ? i === 0
                ? "#f5ede4"
                : B.offwhite
              : i === 0
              ? "#fdf0ec"
              : B.offwhite,
            border: `1px solid ${isTop ? B.pale : "#e8d4cc"}`,
          }}
        >
          <span style={{ fontSize: "18px", minWidth: "24px" }}>
            {isTop ? MEDALS[i] : Math.max(1, bottomStartRank - i)}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: "13px",
                fontWeight: "700",
                color: B.darkest,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {row.name}
            </div>
            <div style={{ fontSize: "11px", color: B.warm }}>
              {row.sector || "-"} | {row.stage || "-"}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontSize: "16px",
                fontWeight: "800",
                color: isTop ? B.dark : "#9b3a1a",
              }}
            >
              {fmt ? fmt(row) : row.value ?? "-"}
              {unit}
            </div>
            <div style={{ fontSize: "10px", color: B.light }}>{metricLabel}</div>
          </div>
        </div>
      ))}
    </div>
  );
};

const InsightBox = ({ text }) => (
  <div
    style={{
      marginTop: "12px",
      padding: "10px 12px",
      background: "#fdf8f4",
      borderRadius: "7px",
      border: `1px dashed ${B.pale}`,
      fontSize: "12px",
      color: B.dark,
      fontStyle: "italic",
      lineHeight: 1.5,
    }}
  >
    Tip: {text}
  </div>
);

const InvestorTopBottom = ({ insightsData }) => {
  const [sub, setSub] = useState("top-3");

  const performers = insightsData?.performers || {};
  const topBig = performers.topBig || [];
  const topMatch = performers.topMatch || [];
  const topFundability = performers.topFundability || [];
  const topCompliance = performers.topCompliance || [];
  const topRevenue = performers.topRevenue || [];

  const bottomBig = performers.bottomBig || [];
  const bottomMatch = performers.bottomMatch || [];
  const lowCompliance = performers.lowCompliance || [];
  const lowFundability = performers.lowFundability || [];

  const totalSMEs = insightsData?.totalUniqueSMEs || topBig.length;

  return (
    <div style={{ width: "100%" }}>
      <div
        style={{
          display: "flex",
          gap: "8px",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        <Pill label="Top 3" active={sub === "top-3"} onClick={() => setSub("top-3")} />
        <Pill
          label="Bottom 3"
          active={sub === "bottom-3"}
          onClick={() => setSub("bottom-3")}
        />
      </div>

      {sub === "top-3" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))",
            gap: "20px",
          }}
        >
          <Card title="Highest BIG Score">
            <RankedTable
              isTop
              rows={topBig}
              metricLabel="BIG Score"
              unit="%"
              fmt={(r) => r.bigScore}
            />
            {topBig.length > 0 && (
              <InsightBox
                text={`Top BIG scorer is ${topBig[0]?.name} at ${topBig[0]?.bigScore}%. Highest-scoring SMEs are strongest candidates for Deal Close.`}
              />
            )}
          </Card>

          <Card title="Highest Match %">
            <RankedTable
              isTop
              rows={topMatch}
              metricLabel="Match %"
              unit="%"
              fmt={(r) => r.matchPct}
            />
            {topMatch.length > 0 && (
              <InsightBox
                text={`${topMatch[0]?.name} has the strongest platform fund fit at ${topMatch[0]?.matchPct}% match across active investor mandates.`}
              />
            )}
          </Card>

          <Card title="Highest Fundability Score">
            <RankedTable
              isTop
              rows={topFundability}
              metricLabel="Fundability"
              unit="%"
              fmt={(r) => r.fundability}
            />
            {topFundability.length > 0 && (
              <InsightBox text="High capital appeal SMEs show the strongest commercial case for structured funding or co-investment." />
            )}
          </Card>

          <Card title="Highest Compliance Score">
            <RankedTable
              isTop
              rows={topCompliance}
              metricLabel="Compliance"
              unit="%"
              fmt={(r) => r.compliance}
            />
            {topCompliance.length > 0 && (
              <InsightBox text="Highly compliant SMEs present lower statutory risk and support smoother due diligence processes." />
            )}
          </Card>

          <Card title="Highest Revenue SMEs">
            <RankedTable
              isTop
              rows={topRevenue}
              metricLabel="Annual Revenue"
              unit=""
              fmt={(r) => formatRevenueDisplay(r.revenue)}
            />
            {topRevenue.length > 0 && (
              <InsightBox text="Revenue leaders on the platform demonstrate stronger commercial traction and institutional debt/equity capacity." />
            )}
          </Card>
        </div>
      )}

      {sub === "bottom-3" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(380px, 1fr))",
            gap: "20px",
          }}
        >
          <Card title="Lowest BIG Score">
            <RankedTable
              isTop={false}
              rows={bottomBig}
              metricLabel="BIG Score"
              unit="%"
              fmt={(r) => r.bigScore}
              bottomStartRank={Math.max(bottomBig.length, totalSMEs)}
            />
            {bottomBig.length > 0 && (
              <InsightBox text="SMEs with lower BIG scores may require pre-investment readiness or technical assistance before deployment." />
            )}
          </Card>

          <Card title="Lowest Match %">
            <RankedTable
              isTop={false}
              rows={bottomMatch}
              metricLabel="Match %"
              unit="%"
              fmt={(r) => r.matchPct}
              bottomStartRank={Math.max(bottomMatch.length, totalSMEs)}
            />
            {bottomMatch.length > 0 && (
              <InsightBox text="Low-match SMEs fall outside key fund criteria. Consider syndicate referrals or targeted sector alignment." />
            )}
          </Card>

          <Card title="Lowest Compliance Score">
            <RankedTable
              isTop={false}
              rows={lowCompliance}
              metricLabel="Compliance"
              unit="%"
              fmt={(r) => r.compliance}
              bottomStartRank={Math.max(lowCompliance.length, totalSMEs)}
            />
            {lowCompliance.length > 0 && (
              <InsightBox text="Lower-compliance SMEs carry statutory documentation gaps that should be resolved prior to term sheet signing." />
            )}
          </Card>

          <Card title="Lowest Fundability Score">
            <RankedTable
              isTop={false}
              rows={lowFundability}
              metricLabel="Fundability"
              unit="%"
              fmt={(r) => r.fundability}
              bottomStartRank={Math.max(lowFundability.length, totalSMEs)}
            />
            {lowFundability.length > 0 && (
              <InsightBox text="These SMEs need financial structuring or governance strengthening before scaling institutional capital." />
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

export default InvestorTopBottom;
