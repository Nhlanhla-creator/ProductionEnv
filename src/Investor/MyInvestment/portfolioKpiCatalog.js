import { annualRevenueRand } from "../../utils/revenueFigures";
import React from 'react';
import {
  getFinancialYearMonths,
  getFinancialQuarterLabels,
  toDateSafe
} from '../../hooks/useInvestorPortfolioData';

export const PORTFOLIO_SECTIONS = [
  { id: 'overview', label: 'Portfolio Overview', tabId: 'portfolio-overview', subTabId: 'overview' },
  { id: 'composition', label: 'Portfolio Composition', tabId: 'portfolio-overview', subTabId: 'composition' },
  { id: 'efficiency', label: 'Funder Health & Efficiency', tabId: 'portfolio-overview', subTabId: 'efficiency' },
  { id: 'performance', label: 'Performance Metrics', tabId: 'performance-risk', subTabId: 'performance' },
  { id: 'esg', label: 'ESG Impact Performance', tabId: 'performance-risk', subTabId: 'esg' },
  { id: 'integrity-insights', label: 'Data Integrity — Insights', tabId: 'data-integrity', subTabId: 'insights' },
  { id: 'integrity-recommendations', label: 'Data Integrity — AI Recommendations', tabId: 'data-integrity', subTabId: 'recommendations' },
  { id: 'exit-liquidity', label: 'Exit & Liquidity Metrics', tabId: 'liquidity-exits', subTabId: null }
];

export const getSectionLabel = (sectionId) =>
  PORTFOLIO_SECTIONS.find((s) => s.id === sectionId)?.label || 'Portfolio Overview';

export const BUILTIN_KPIS = [
  // Portfolio Overview
  { id: 'overview.portfolioValue', sectionId: 'overview', title: 'Your Successful Deals Portfolio Value', subtitle: 'Approved investment values from your closed deals' },
  { id: 'overview.activeSMEs', sectionId: 'overview', title: 'SMEs in Successful Deals', subtitle: 'Distribution of closed-deal SMEs by business size' },
  { id: 'overview.avgBigScore', sectionId: 'overview', title: 'Avg. BIG Score - Successful Deals', subtitle: 'Average BIG Score across evaluated closed-deal SMEs' },
  { id: 'overview.fundingReady', sectionId: 'overview', title: '% Portfolio "Funding Ready"', subtitle: 'Percentage of evaluated closed-deal SMEs with BIG Score ≥ 80%' },
  { id: 'overview.fundingFacilitated', sectionId: 'overview', title: 'Funding Facilitated - Successful Deals', subtitle: 'Monthly approved funding across the financial year' },
  { id: 'overview.timeToFund', sectionId: 'overview', title: 'Avg. Time-to-Fund - Successful Deals', subtitle: 'Average days from application submission to deal closing' },
  { id: 'overview.followOnRate', sectionId: 'overview', title: 'Follow-on Funding Rate - Successful Deals', subtitle: 'Percentage of closed-deal SMEs with follow-on rounds' },
  { id: 'overview.exitRepayment', sectionId: 'overview', title: 'Exit / Repayment Ratio - Successful Deals', subtitle: 'Percentage of closed deals exited or repaid' },

  // Portfolio Composition
  { id: 'composition.lifecycle', sectionId: 'composition', title: 'By Lifecycle Stage - Successful Deals', subtitle: 'Breakdown of closed-deal SMEs by operational lifecycle stage' },
  { id: 'composition.industry', sectionId: 'composition', title: 'By Industry / Sector - Successful Deals', subtitle: 'Breakdown of closed-deal SMEs across industry sector groups' },
  { id: 'composition.geography', sectionId: 'composition', title: 'By Geography - Successful Deals', subtitle: 'Provincial distribution of closed-deal SMEs' },
  { id: 'composition.fundingInstrument', sectionId: 'composition', title: 'By Funding Instrument - Successful Deals', subtitle: 'Distribution of closed deals by investment instrument' },
  { id: 'composition.demographic', sectionId: 'composition', title: 'By Demographic / Ownership - Successful Deals', subtitle: 'Ownership demographic distribution across closed-deal SMEs' },

  // Funder Health & Efficiency
  { id: 'efficiency.applicationsFunnel', sectionId: 'efficiency', title: 'Applications Reviewed vs Funded', subtitle: 'Application funnel volumes across all received applications' },
  { id: 'efficiency.vettingTime', sectionId: 'efficiency', title: 'Avg. Vetting Time', subtitle: 'Application review & vetting turnaround time' },
  { id: 'efficiency.avgApprovedFunding', sectionId: 'efficiency', title: 'Avg. Approved Funding', subtitle: 'Average funding amount approved across closed deals' },
  { id: 'efficiency.coFunders', sectionId: 'efficiency', title: 'Co-Funders', subtitle: 'Number of investors recorded per closed-deal SME cap table' },

  // Performance Metrics
  { id: 'performance.defaultRatio', sectionId: 'performance', title: 'Default / Non-performing Ratio', subtitle: 'Default rates per financial-year quarter (%)' },
  { id: 'performance.smeGrowth', sectionId: 'performance', title: 'SME Growth Index', subtitle: 'Year-over-year revenue growth vs 8% benchmark' },
  { id: 'performance.jobCreation', sectionId: 'performance', title: 'Job Creation / Retention', subtitle: 'New and retained jobs across closed-deal SMEs by sector' },
  { id: 'performance.graduationRate', sectionId: 'performance', title: 'SME Graduation Rate (to 80+ BIG Score)', subtitle: 'Percentage of evaluated closed-deal SMEs at BIG Score ≥ 80%' },
  { id: 'performance.diversityRadar', sectionId: 'performance', title: 'Diversity & Inclusion Score', subtitle: 'Women-led, Youth-led, Rural/Township, and Black-owned share' },

  // ESG Impact Performance
  { id: 'esg.pillarScores', sectionId: 'esg', title: 'ESG Pillar Scores (E, S, G)', subtitle: 'Portfolio average Environmental, Social, and Governance scores' },
  { id: 'esg.sdgAlignment', sectionId: 'esg', title: 'SDG / Impact Alignment', subtitle: 'Portfolio alignment with focus areas and SDGs (%)' },
  { id: 'esg.governanceHealth', sectionId: 'esg', title: 'Governance Compliance Health', subtitle: 'Compliant, Partial, and At-Risk governance breakdown' },
  { id: 'esg.topContributors', sectionId: 'esg', title: 'Top 5 ESG Contributors', subtitle: 'Leading closed-deal SMEs across ESG pillars' },

  // Data Integrity & Trust Layer
  { id: 'integrity.bigScoresOverview', sectionId: 'integrity-insights', title: 'Portfolio BIG Scores Overview', subtitle: 'Evaluated BIG Score dimensions across closed-deal SMEs' },
  { id: 'integrity.topPerformers', sectionId: 'integrity-recommendations', title: 'Top 5 High-Performers in Your Portfolio', subtitle: 'Highest-scoring SMEs in your closed-deal portfolio' },
  { id: 'integrity.atRiskSMEs', sectionId: 'integrity-recommendations', title: 'At-Risk / Watchlist SMEs', subtitle: 'Closed-deal SMEs flagged for defaults, compliance gaps, or stale updates' },

  // Exit & Liquidity Metrics
  { id: 'exit.history', sectionId: 'exit-liquidity', title: 'Exit / Repayment History', subtitle: 'Exited or repaid deals across your portfolio' },
  { id: 'exit.timeToExit', sectionId: 'exit-liquidity', title: 'Avg. Time-to-Exit', subtitle: 'Average months from investment approval to exit' },
  { id: 'exit.exitMultiple', sectionId: 'exit-liquidity', title: 'Exit Multiple', subtitle: 'Return multiples achieved across exited investments' },
  { id: 'exit.reinvestmentRatio', sectionId: 'exit-liquidity', title: 'Reinvestment Ratio', subtitle: 'Share of exit returns reinvested vs held/distributed' }
];

export const BUILTIN_KPI_MAP = Object.fromEntries(BUILTIN_KPIS.map((k) => [k.id, k]));

// Universal Info modal renderer for archived built-in KPIs (works even when the KPI's home tab is unmounted)
export function renderArchivedBuiltInInfo(kpiId, portfolioCtx) {
  const meta = BUILTIN_KPI_MAP[kpiId];
  if (!meta) return null;

  const {
    overviewMetrics,
    allApps = [],
    closedDeals = [],
    uniqueClosedSMEs = [],
    investorProfile = {},
    financialYearStartMonth = 6,
    activeFyStartYear
  } = portfolioCtx || {};

  const monthLabels = getFinancialYearMonths(financialYearStartMonth, activeFyStartYear);
  const quarterLabels = getFinancialQuarterLabels(financialYearStartMonth, activeFyStartYear);
  const rows = [];

  switch (kpiId) {
    case 'overview.portfolioValue': {
      const pv = overviewMetrics?.portfolioValue;
      rows.push(['Closed Deals', `${pv?.totalDeals || 0}`]);
      rows.push(['Total Portfolio Value', `R ${(pv?.totalInvestmentZar || 0).toLocaleString()}`]);
      quarterLabels.forEach((q, idx) => {
        rows.push([q, `R ${pv?.quarterlyData?.[idx] ?? 0} million`]);
      });
      break;
    }
    case 'overview.activeSMEs': {
      const c = overviewMetrics?.activeSMEs || {};
      rows.push(['Micro Enterprises', `${c.Micro || 0} SMEs`]);
      rows.push(['Small Enterprises', `${c.Small || 0} SMEs`]);
      rows.push(['Medium Enterprises', `${c.Medium || 0} SMEs`]);
      rows.push(['Large Enterprises', `${c.Large || 0} SMEs`]);
      if (c.Unspecified > 0) rows.push(['Unspecified Size', `${c.Unspecified} SMEs`]);
      rows.push(['Total Portfolio SMEs', `${overviewMetrics?.totalUniqueSMEs || 0}`]);
      break;
    }
    case 'overview.avgBigScore': {
      const b = overviewMetrics?.averageBIGScore;
      rows.push(['Current Avg BIG Score', b?.averageScore !== null && b?.averageScore !== undefined ? `${b.averageScore}%` : 'Not rated']);
      rows.push(['Target', '80%']);
      rows.push(['Evaluated SMEs', `${b?.totalSMEs || 0}`]);
      (b?.individualScores || []).forEach((s) => rows.push([s.companyName, `${s.score}%`]));
      break;
    }
    case 'overview.fundingReady': {
      const fr = overviewMetrics?.fundingReady;
      rows.push(['Funding Ready Rate', fr?.percentage !== null && fr?.percentage !== undefined ? `${fr.percentage}%` : 'No data yet']);
      rows.push(['Target', '75%']);
      rows.push(['Qualified SMEs (≥ 80%)', `${fr?.readyCount || 0} of ${fr?.totalScored || 0}`]);
      break;
    }
    case 'overview.fundingFacilitated': {
      const mData = overviewMetrics?.portfolioValue?.monthlyData || [];
      monthLabels.forEach((m, idx) => rows.push([m, `R ${mData[idx] ?? 0} million`]));
      break;
    }
    case 'overview.timeToFund': {
      const ttf = overviewMetrics?.timeToFund;
      rows.push(['Average Time-to-Fund', ttf?.averageDays !== null && ttf?.averageDays !== undefined ? `${ttf.averageDays} days` : 'No data yet']);
      rows.push(['Target', '30 days']);
      rows.push(['Measured Closed Deals', `${ttf?.totalMeasured || 0}`]);
      break;
    }
    case 'overview.followOnRate': {
      const fo = overviewMetrics?.followOn;
      rows.push(['Follow-on Funding Rate', fo?.currentRate !== null && fo?.currentRate !== undefined ? `${fo.currentRate}%` : 'No data yet']);
      rows.push(['SMEs with Follow-on Rounds', `${fo?.followOnSmeCount || 0} of ${fo?.totalSMEs || 0}`]);
      break;
    }
    case 'overview.exitRepayment': {
      const er = overviewMetrics?.exitRepayment;
      rows.push(['Exit / Repayment Ratio', er?.currentRate !== null && er?.currentRate !== undefined ? `${er.currentRate}%` : 'No data yet']);
      rows.push(['Exited / Repaid Deals', `${er?.exitedDealCount || 0} of ${er?.totalDeals || 0}`]);
      break;
    }
    case 'efficiency.applicationsFunnel': {
      const counts = { application: 0, evaluation: 0, dealClosed: 0, withdrawnDeclined: 0 };
      allApps.forEach((a) => {
        if (counts[a.funnelBucket] !== undefined) counts[a.funnelBucket] += 1;
      });
      rows.push(['Application', `${counts.application}`]);
      rows.push(['Evaluation', `${counts.evaluation}`]);
      rows.push(['Deal Closed', `${counts.dealClosed}`]);
      rows.push(['Withdrawn / Declined', `${counts.withdrawnDeclined}`]);
      rows.push(['Total Applications', `${allApps.length}`]);
      break;
    }
    case 'efficiency.avgApprovedFunding': {
      const funded = closedDeals.filter((d) => d.approvedAmount > 0);
      const total = funded.reduce((s, d) => s + d.approvedAmount, 0);
      const avg = funded.length > 0 ? Math.round(total / funded.length) : 0;
      rows.push(['Average Approved Funding', funded.length > 0 ? `R ${avg.toLocaleString()}` : 'No data yet']);
      rows.push(['Total Approved Funding', `R ${total.toLocaleString()}`]);
      rows.push(['Funded Closed Deals', `${funded.length}`]);
      break;
    }
    case 'efficiency.coFunders': {
      uniqueClosedSMEs.forEach((sme) => {
        rows.push([sme.smeName, `${sme.coFunderCount || 1} investor(s)`]);
      });
      rows.push(['Total Portfolio SMEs', `${uniqueClosedSMEs.length}`]);
      break;
    }
    default: {
      rows.push(['Section', getSectionLabel(meta.sectionId)]);
      rows.push(['Closed Portfolio Deals', `${closedDeals.length}`]);
      rows.push(['Portfolio SMEs', `${uniqueClosedSMEs.length}`]);
      uniqueClosedSMEs.forEach((sme) => {
        const rev = annualRevenueRand(sme.profile);
        const scoreText = sme.scores?.bigScore !== null && sme.scores?.bigScore !== undefined ? `BIG Score: ${sme.scores.bigScore}%` : 'Unrated';
        const amtText = sme.totalApprovedAmount > 0 ? `R ${sme.totalApprovedAmount.toLocaleString()}` : rev > 0 ? `Rev: R ${rev.toLocaleString()}` : '';
        rows.push([sme.smeName, [scoreText, amtText].filter(Boolean).join(' · ')]);
      });
      if (kpiId.startsWith('exit.')) {
        const pref = investorProfile?.generalInvestmentPreference || {};
        if (pref.reinvestmentRate) rows.push(['Profile Reinvestment Rate', `${pref.reinvestmentRate}%`]);
        if (pref.averageExitMultiple) rows.push(['Historical Exit Multiple', `${pref.averageExitMultiple}x`]);
        if (pref.averageTimeToExit) rows.push(['Historical Time to Exit', `${pref.averageTimeToExit} months`]);
      }
      if (rows.length === 0) {
        const nowStr = toDateSafe(new Date())?.toLocaleDateString('en-ZA') || '';
        rows.push(['As of', nowStr]);
      }
      break;
    }
  }

  return (
    <div className="popup-content">
      <h3>{meta.title}</h3>
      <div className="popup-description">{meta.subtitle}</div>
      <div className="popup-details">
        {rows.map(([label, val], idx) => (
          <div key={`${label}-${idx}`} className="detail-item">
            <span className="detail-label">{label}:</span>
            <span className="detail-value">{val}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
