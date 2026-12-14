// tabs/DataIntegrityTrustLayer.js
import React, { useState, useEffect, useMemo } from 'react';
import { FiArrowUp, FiAlertTriangle } from 'react-icons/fi';
import { Loader } from 'lucide-react';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';
import { toDateSafe, parseAmountToNumber } from '../../hooks/useInvestorPortfolioData';
import KpiCardMenu from './KpiCardMenu';
import CustomKpiCard from './CustomKpiCard';

const styles = `
.data-integrity {
  width: 100%;
}

.data-integrity .main-tabs-container {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  border-bottom: 1px solid #c4c4c4;
  padding-bottom: 12px;
}

.data-integrity .main-tab-btn {
  padding: 6px 16px;
  border-radius: 20px;
  cursor: pointer;
  font-size: 12px;
  border: 1.5px solid #c4c4c4;
  font-weight: 500;
  background: #fff;
  color: #4a4a4a;
}

.data-integrity .main-tab-btn.active {
  border-color: #8b694e;
  font-weight: 700;
  background: #8b694e;
  color: #fff;
}

.data-integrity .loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 16px;
}

.data-integrity .loading-text {
  color: #7d5a50;
  font-size: 16px;
}

.data-integrity-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 20px;
  padding: 0 10px;
}

.data-integrity .chart-container {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  height: 420px;
  position: relative;
  overflow: hidden;
}

.data-integrity .chart-container.full-width {
  grid-column: 1 / -1;
  height: auto;
  min-height: 360px;
  margin-bottom: 20px;
}

.data-integrity .chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.data-integrity .chart-title {
  margin: 0 0 10px 0;
  color: #5e3f26;
  font-size: 16px;
  font-weight: 600;
  padding-bottom: 10px;
  border-bottom: 1px solid #ede4d8;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.data-integrity .breakdown-icon-btn {
  background: none;
  border: none;
  color: #7d5a36;
  cursor: pointer;
  padding: 6px;
  border-radius: 4px;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.data-integrity .breakdown-icon-btn:hover {
  background: #f0f0f0;
}

.data-integrity .chart-title-fixed {
  font-size: 14px;
  font-weight: 600;
  color: #7d5a36;
  margin-bottom: 15px;
  text-align: center;
  padding: 8px 12px;
  background: #f8f9fa;
  border-radius: 4px;
  border-left: 3px solid #7d5a36;
}

.data-integrity .chart-area {
  flex-grow: 1;
  min-height: 220px;
  position: relative;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
}

/* Score Cards */
.score-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 15px;
  margin-bottom: 20px;
}

.score-card {
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
  border-radius: 8px;
  padding: 20px;
  text-align: center;
  border-left: 4px solid;
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}

.score-card.compliance { border-left-color: #8D6E63; }
.score-card.legitimacy { border-left-color: #6D4C41; }
.score-card.fundability { border-left-color: #A67C52; }
.score-card.governance { border-left-color: #B8860B; }
.score-card.leadership { border-left-color: #A0522D; }

.score-value {
  font-size: 32px;
  font-weight: 700;
  margin-bottom: 8px;
  line-height: 1;
}

.score-label {
  font-size: 14px;
  color: #5e3f26;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.score-description {
  font-size: 12px;
  color: #7d5a50;
  margin-top: 8px;
  line-height: 1.3;
}

.progress-container {
  margin-top: 10px;
}

.progress-bar {
  width: 100%;
  height: 8px;
  background-color: #e9ecef;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 5px;
}

.progress-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}

/* Table Styles */
.data-integrity .table-container {
  overflow-x: auto;
  margin-top: 10px;
  max-height: 400px;
  overflow-y: auto;
}

.data-integrity .data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.data-integrity .data-table th {
  background-color: #f5f5f5;
  color: #5e3f26;
  font-weight: 600;
  padding: 12px;
  text-align: left;
  border-bottom: 2px solid #ede4d8;
  position: sticky;
  top: 0;
}

.data-integrity .data-table td {
  padding: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.data-integrity .data-table tr:hover {
  background-color: #f9f9f9;
}

.data-integrity .risk-table tr:hover {
  background-color: #fff3f3;
}

/* Status badges */
.score-badge {
  padding: 4px 8px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 500;
  display: inline-block;
  text-align: center;
  min-width: 60px;
}

.score-badge.excellent { background-color: #4CAF50; color: white; }
.score-badge.good { background-color: #8BC34A; color: white; }
.score-badge.fair { background-color: #FFC107; color: white; }
.score-badge.poor { background-color: #f44336; color: white; }
.score-badge.weak { background-color: #B71C1C; color: white; }
.score-badge.unrated { background-color: #e0e0e0; color: #666; }

/* Summary Stats */
.portfolio-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 15px;
  margin-bottom: 20px;
  padding: 20px;
  background: linear-gradient(135deg, #fdf8f6 0%, #f3e8dc 100%);
  border-radius: 8px;
  border: 1px solid #ede4d8;
}

.summary-stat {
  text-align: center;
}

.summary-stat-value {
  font-size: 24px;
  font-weight: 700;
  color: #5e3f26;
  margin-bottom: 4px;
}

.summary-stat-label {
  font-size: 12px;
  color: #7d5a50;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* Trend Alert Cards */
.trend-alerts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 15px;
  margin-top: 10px;
  margin-bottom: 20px;
}

.trend-alert-card {
  background: white;
  border-radius: 8px;
  padding: 15px;
  border-left: 4px solid #4CAF50;
  min-height: 110px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}

.trend-alert-card.negative {
  border-left-color: #f44336;
}

.trend-alert-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.trend-alert-title {
  font-size: 14px;
  font-weight: 600;
  color: #5e3f26;
}

.trend-alert-icon {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}

.trend-alert-icon.positive {
  background: #E8F5E8;
  color: #4CAF50;
}

.trend-alert-icon.negative {
  background: #FFEBEE;
  color: #f44336;
}

.trend-alert-value {
  font-size: 18px;
  font-weight: 700;
  color: #5e3f26;
  margin-bottom: 5px;
}

.trend-alert-description {
  font-size: 11px;
  color: #666;
  line-height: 1.3;
}

.data-integrity .empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #9c7c54;
  text-align: center;
  padding: 32px;
  font-style: italic;
  font-size: 13px;
}

.table-container-popup {
  overflow-x: auto;
  margin-top: 15px;
  max-height: 500px;
  overflow-y: auto;
}

@media (max-width: 1200px) {
  .score-cards-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 992px) {
  .data-integrity-grid {
    grid-template-columns: 1fr;
  }
  .score-cards-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .score-cards-grid {
    grid-template-columns: 1fr;
  }
  .portfolio-summary {
    grid-template-columns: repeat(2, 1fr);
  }
  .trend-alerts-grid {
    grid-template-columns: 1fr;
  }
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-data-integrity-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-data-integrity-styles';
  styleSheet.textContent = styles;
  document.head.appendChild(styleSheet);
}

const getScoreLevel = (score) => {
  if (score === null || score === undefined) return { level: 'Not rated', class: 'unrated', color: '#999' };
  if (score >= 90) return { level: 'Excellent', class: 'excellent', color: '#4CAF50' };
  if (score >= 80) return { level: 'Good', class: 'good', color: '#8BC34A' };
  if (score >= 70) return { level: 'Fair', class: 'fair', color: '#FFC107' };
  if (score >= 50) return { level: 'Poor', class: 'poor', color: '#f44336' };
  return { level: 'Weak', class: 'weak', color: '#B71C1C' };
};

const renderScoreCell = (score) => {
  const level = getScoreLevel(score);
  if (score === null || score === undefined) {
    return <span className="score-badge unrated">Not rated</span>;
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <span>{score}%</span>
      <span className={`score-badge ${level.class}`}>{level.level}</span>
    </div>
  );
};

const formatDate = (dateValue) => {
  const d = toDateSafe(dateValue);
  if (!d) return 'Not recorded';
  return d.toLocaleDateString('en-ZA', { year: 'numeric', month: '2-digit', day: '2-digit' });
};

const formatCurrency = (amount) => {
  if (!amount || amount <= 0) return 'Not specified';
  if (amount >= 1_000_000) return `R${(amount / 1_000_000).toFixed(2)}M`;
  return `R${Math.round(amount).toLocaleString()}`;
};

const avgNonNull = (values) => {
  const valid = values.filter((v) => v !== null && v !== undefined && Number.isFinite(v));
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((sum, v) => sum + v, 0) / valid.length);
};

const TrendAlertCard = ({ title, value, description, isPositive = true }) => (
  <div className={`trend-alert-card ${isPositive ? 'positive' : 'negative'}`}>
    <div className="trend-alert-header">
      <div className="trend-alert-title">{title}</div>
      <div className={`trend-alert-icon ${isPositive ? 'positive' : 'negative'}`}>
        {isPositive ? <FiArrowUp /> : <FiAlertTriangle />}
      </div>
    </div>
    <div className="trend-alert-value">{value}</div>
    <div className="trend-alert-description">{description}</div>
  </div>
);

// ==================== INSIGHTS COMPONENT (Main Sub-Tab) ====================
const InsightsComponent = ({ openPopup }) => {
  const {
    loading,
    uniqueClosedSMEs,
    isKpiVisible,
    getCustomKpisForSection
  } = useInvestorPortfolio();

  const { smeRows, portfolioScores, summaryStats, trendAlerts } = useMemo(() => {
    const rows = uniqueClosedSMEs.map((sme) => {
      const latestDeal = sme.deals?.[0];
      const lastUpdated =
        sme.bigEval?.updatedAt ||
        sme.profile?.bigScoreUpdatedAt ||
        sme.profile?.updatedAt ||
        latestDeal?.updatedDate ||
        latestDeal?.approvalDate ||
        latestDeal?.createdDate ||
        null;

      return {
        smeId: sme.smeId,
        smeName: sme.smeName,
        bigScore: sme.scores.bigScore,
        complianceScore: sme.scores.compliance,
        legitimacyScore: sme.scores.legitimacy,
        fundabilityScore: sme.scores.fundability,
        governanceScore: sme.scores.governance,
        leadershipScore: sme.scores.leadership,
        status: latestDeal?.investmentStatus || 'Active Investment',
        lastUpdated
      };
    });

    const avgBig = avgNonNull(rows.map((r) => r.bigScore));
    const avgComp = avgNonNull(rows.map((r) => r.complianceScore));
    const avgLegit = avgNonNull(rows.map((r) => r.legitimacyScore));
    const avgFund = avgNonNull(rows.map((r) => r.fundabilityScore));
    const avgGov = avgNonNull(rows.map((r) => r.governanceScore));
    const avgLead = avgNonNull(rows.map((r) => r.leadershipScore));

    const scoredRows = rows.filter((r) => r.bigScore !== null);
    const highPerformers = scoredRows.filter((r) => r.bigScore >= 70).length;
    const needsAttention = scoredRows.filter((r) => r.bigScore < 50).length;

    const alerts =
      rows.length === 0
        ? [
            {
              title: 'Portfolio Status',
              value: 'No Closed Deals',
              description: 'Close your first deal to view portfolio BIG Score integrity',
              isPositive: true
            }
          ]
        : [
            {
              title: 'Avg BIG Score',
              value: avgBig !== null ? `${avgBig}%` : 'Not rated',
              description:
                scoredRows.length > 0
                  ? `${Math.round((highPerformers / scoredRows.length) * 100)}% of rated SMEs ≥ 70%`
                  : 'Awaiting BIG Score evaluations',
              isPositive: avgBig === null || avgBig >= 60
            },
            {
              title: 'High Performers',
              value: String(highPerformers),
              description: 'Portfolio SMEs with BIG Score ≥ 70%',
              isPositive: true
            },
            {
              title: 'Need Attention',
              value: String(needsAttention),
              description: 'Portfolio SMEs with BIG Score < 50%',
              isPositive: needsAttention === 0
            },
            {
              title: 'Total Portfolio',
              value: String(rows.length),
              description: 'SMEs in your closed-deal portfolio',
              isPositive: true
            }
          ];

    return {
      smeRows: rows,
      portfolioScores: {
        compliance: avgComp,
        legitimacy: avgLegit,
        fundability: avgFund,
        governance: avgGov,
        leadership: avgLead
      },
      summaryStats: {
        totalSMEs: rows.length,
        avgBigScore: avgBig,
        highPerformers,
        needsAttention
      },
      trendAlerts: alerts
    };
  }, [uniqueClosedSMEs]);

  if (loading) {
    return (
      <div className="loading-container">
        <Loader size={48} style={{ color: '#a67c52', animation: 'spin 1s linear infinite' }} />
        <p className="loading-text">Loading portfolio scores...</p>
      </div>
    );
  }

  const scoreCardMeta = [
    {
      key: 'compliance',
      label: 'Compliance Score',
      color: '#8D6E63',
      desc: 'Legal and regulatory compliance status',
      val: portfolioScores.compliance
    },
    {
      key: 'legitimacy',
      label: 'Legitimacy Score',
      color: '#6D4C41',
      desc: 'Business credibility and market presence',
      val: portfolioScores.legitimacy
    },
    {
      key: 'fundability',
      label: 'Capital Appeal Score',
      color: '#A67C52',
      desc: 'Investment readiness and financial health',
      val: portfolioScores.fundability
    },
    {
      key: 'governance',
      label: 'Governance Score',
      color: '#B8860B',
      desc: 'Board readiness and governance maturity',
      val: portfolioScores.governance
    },
    {
      key: 'leadership',
      label: 'Leadership Score',
      color: '#A0522D',
      desc: 'Team capabilities and executive experience',
      val: portfolioScores.leadership
    }
  ];

  const showBigOverview = isKpiVisible('integrity.bigScoresOverview');
  const customInsightKpis = getCustomKpisForSection('integrity-insights');

  const openBigScoresInfo = () =>
    openPopup(
      <div className="popup-content">
        <h3>Portfolio BIG Scores Breakdown</h3>
        <div className="popup-description">
          Real evaluated BIG Score dimensions across your closed-deal SMEs
        </div>
        {smeRows.length > 0 ? (
          <div className="table-container-popup">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SME</th>
                  <th>BIG Score</th>
                  <th>Compliance</th>
                  <th>Legitimacy</th>
                  <th>Capital Appeal</th>
                  <th>Governance</th>
                  <th>Leadership</th>
                  <th>Last Updated</th>
                </tr>
              </thead>
              <tbody>
                {smeRows.map((sme) => (
                  <tr key={sme.smeId}>
                    <td>{sme.smeName}</td>
                    <td>
                      <strong style={{ color: getScoreLevel(sme.bigScore).color }}>
                        {sme.bigScore !== null ? `${sme.bigScore}%` : 'Not rated'}
                      </strong>
                    </td>
                    <td>{renderScoreCell(sme.complianceScore)}</td>
                    <td>{renderScoreCell(sme.legitimacyScore)}</td>
                    <td>{renderScoreCell(sme.fundabilityScore)}</td>
                    <td>{renderScoreCell(sme.governanceScore)}</td>
                    <td>{renderScoreCell(sme.leadershipScore)}</td>
                    <td>{formatDate(sme.lastUpdated)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">No closed-deal SMEs in your portfolio yet</div>
        )}
      </div>
    );

  if (!showBigOverview && customInsightKpis.length === 0) {
    return (
      <div className="section-all-hidden-notice">
        No visible KPIs in Data Integrity — Insights. Use <strong>+ Add KPI</strong> to create a metric or open <strong>Archive</strong> to restore hidden KPIs.
      </div>
    );
  }

  return (
    <div className="data-integrity-grid">
      {showBigOverview && (
        <div className="chart-container full-width">
          <div className="chart-header">
            <h3 className="chart-title">Portfolio BIG Scores Overview</h3>
            <KpiCardMenu
              kpiId="integrity.bigScoresOverview"
              title="Portfolio BIG Scores Overview"
              onInfo={openBigScoresInfo}
            />
          </div>

          {smeRows.length > 0 && (
            <div className="portfolio-summary">
              <div className="summary-stat">
                <div className="summary-stat-value">{summaryStats.totalSMEs}</div>
                <div className="summary-stat-label">Total SMEs</div>
              </div>
              <div className="summary-stat">
                <div className="summary-stat-value" style={{ color: '#4CAF50' }}>
                  {summaryStats.avgBigScore !== null ? `${summaryStats.avgBigScore}%` : '—'}
                </div>
                <div className="summary-stat-label">Avg BIG Score</div>
              </div>
              <div className="summary-stat">
                <div className="summary-stat-value" style={{ color: '#8BC34A' }}>
                  {summaryStats.highPerformers}
                </div>
                <div className="summary-stat-label">High Performers</div>
              </div>
              <div className="summary-stat">
                <div className="summary-stat-value" style={{ color: '#f44336' }}>
                  {summaryStats.needsAttention}
                </div>
                <div className="summary-stat-label">Need Attention</div>
              </div>
            </div>
          )}

          <div className="trend-alerts-grid">
            {trendAlerts.map((alert, idx) => (
              <TrendAlertCard
                key={idx}
                title={alert.title}
                value={alert.value}
                description={alert.description}
                isPositive={alert.isPositive}
              />
            ))}
          </div>

          <div className="score-cards-grid">
            {scoreCardMeta.map((card) => (
              <div key={card.key} className={`score-card ${card.key}`}>
                <div className="score-value" style={{ color: card.color }}>
                  {card.val !== null ? `${card.val}%` : '—'}
                </div>
                <div className="score-label">{card.label}</div>
                <div className="progress-container">
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${card.val !== null ? card.val : 0}%`,
                        backgroundColor: card.color
                      }}
                    />
                  </div>
                </div>
                <div className="score-description">{card.desc}</div>
              </div>
            ))}
          </div>

          <div className="table-container">
            {smeRows.length > 0 ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>SME</th>
                    <th>BIG Score</th>
                    <th>Compliance</th>
                    <th>Legitimacy</th>
                    <th>Capital Appeal</th>
                    <th>Governance</th>
                    <th>Leadership</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {smeRows.map((sme) => (
                    <tr key={sme.smeId}>
                      <td>{sme.smeName}</td>
                      <td>
                        <strong style={{ color: getScoreLevel(sme.bigScore).color }}>
                          {sme.bigScore !== null ? `${sme.bigScore}%` : 'Not rated'}
                        </strong>
                      </td>
                      <td>{renderScoreCell(sme.complianceScore)}</td>
                      <td>{renderScoreCell(sme.legitimacyScore)}</td>
                      <td>{renderScoreCell(sme.fundabilityScore)}</td>
                      <td>{renderScoreCell(sme.governanceScore)}</td>
                      <td>{renderScoreCell(sme.leadershipScore)}</td>
                      <td>{sme.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty-state">
                No closed deals in your portfolio yet. Evaluated BIG Score dimensions will appear here once deals are closed.
              </div>
            )}
          </div>
        </div>
      )}

      {customInsightKpis.map((kpi) => (
        <CustomKpiCard key={kpi.id} kpi={kpi} openPopup={openPopup} />
      ))}
    </div>
  );
};

// ==================== AI RECOMMENDATIONS COMPONENT (Sub-Tab) ====================
const AIRecommendationsComponent = ({ openPopup }) => {
  const {
    loading,
    allApps,
    closedDeals,
    uniqueClosedSMEs,
    isKpiVisible,
    getCustomKpisForSection
  } = useInvestorPortfolio();

  const insightsData = useMemo(() => {
    const totalSMEs = uniqueClosedSMEs.length;
    const totalApps = allApps.length;

    // 1. Top 5 High Performers (strictly from closed-deal portfolio SMEs)
    const topPerformers = [...uniqueClosedSMEs]
      .sort((a, b) => {
        const scoreA = a.scores.bigScore ?? -1;
        const scoreB = b.scores.bigScore ?? -1;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (b.totalApprovedAmount || 0) - (a.totalApprovedAmount || 0);
      })
      .slice(0, 5)
      .map((sme) => {
        const fin = sme.profile?.financialOverview || {};
        const curr = parseAmountToNumber(fin.incomeTurnoverCurrent);
        const prev = parseAmountToNumber(fin.incomeTurnoverPrevious);
        let growthDisplay = 'Not recorded';
        if (curr > 0 && prev > 0) {
          const pct = Math.round(((curr - prev) / prev) * 100);
          growthDisplay = `${pct >= 0 ? '+' : ''}${pct}% YoY`;
        } else {
          const rawDealGrowth = sme.deals?.[0]?.raw?.revenueGrowth;
          if (rawDealGrowth && String(rawDealGrowth).toLowerCase() !== 'pending') {
            growthDisplay = String(rawDealGrowth);
          }
        }

        let reason = 'Active portfolio company';
        if (sme.scores.bigScore !== null && sme.scores.bigScore >= 80) {
          reason = 'Strong overall BIG Score (≥ 80%)';
        } else if (sme.scores.fundability !== null && sme.scores.fundability >= 75) {
          reason = 'High capital appeal & readiness';
        } else if (sme.scores.compliance !== null && sme.scores.compliance >= 80) {
          reason = 'Strong regulatory compliance';
        }

        return {
          smeId: sme.smeId,
          smeName: sme.smeName,
          score: sme.scores.bigScore !== null ? `${sme.scores.bigScore}%` : 'Not rated',
          growth: growthDisplay,
          investment: formatCurrency(sme.totalApprovedAmount),
          reason
        };
      });

    // 2. At-Risk / Watchlist SMEs (real flags, low scores, legal judgments, or stale records)
    const atRiskSMEs = [];
    uniqueClosedSMEs.forEach((sme) => {
      const latestDeal = sme.deals?.[0];
      const lastRef =
        latestDeal?.updatedDate ||
        latestDeal?.approvalDate ||
        toDateSafe(sme.profile?.updatedAt) ||
        latestDeal?.createdDate;
      const daysSinceUpdate = lastRef
        ? Math.floor((Date.now() - lastRef.getTime()) / (1000 * 60 * 60 * 24))
        : null;

      const flags = sme.defaultFlags || [];
      const criticalFlags = flags.filter(
        (f) => String(f.status || '').toLowerCase() === 'critical'
      );
      const hasRepaymentOverdue = ['default', 'defaulted', 'overdue', 'non-performing'].includes(
        String(latestDeal?.repaymentDoc?.status || '').toLowerCase().trim()
      );
      const hasAdverseLegal =
        String(sme.profile?.legalCompliance?.pendingLegalJudgments || '').toLowerCase() === 'yes' ||
        String(sme.profile?.governance?.adverseListings || '').toLowerCase() === 'yes';

      let riskFlag = null;
      let action = null;

      if (criticalFlags.length > 0) {
        riskFlag = `${criticalFlags.length} critical repayment default flag(s)`;
        action = 'Immediate repayment & restructuring review';
      } else if (flags.length > 0 || hasRepaymentOverdue) {
        riskFlag = flags.length > 0 ? `${flags.length} repayment default flag(s)` : 'Overdue repayment status';
        action = 'Review loan repayment schedule with SME';
      } else if (hasAdverseLegal) {
        riskFlag = 'Pending legal judgment or adverse listing disclosed';
        action = 'Conduct legal & governance compliance review';
      } else if (sme.scores.bigScore !== null && sme.scores.bigScore < 50) {
        riskFlag = `Low BIG Score (${sme.scores.bigScore}%)`;
        action = 'Request capability & compliance improvement plan';
      } else if (sme.scores.compliance !== null && sme.scores.compliance < 50) {
        riskFlag = `Low Compliance Score (${sme.scores.compliance}%)`;
        action = 'Follow up on outstanding statutory compliance docs';
      } else if (daysSinceUpdate !== null && daysSinceUpdate > 180) {
        riskFlag = `No record update in ${daysSinceUpdate} days`;
        action = 'Request quarterly portfolio update from SME';
      }

      if (riskFlag) {
        atRiskSMEs.push({
          smeId: sme.smeId,
          smeName: sme.smeName,
          riskFlag,
          action
        });
      }
    });

    // 3. Trend Alerts
    const declinedCount = allApps.filter((a) => a.isDeclined).length;
    const declineRate = totalApps > 0 ? ((declinedCount / totalApps) * 100).toFixed(1) : '0.0';
    const conversionRate = totalApps > 0 ? ((closedDeals.length / totalApps) * 100).toFixed(1) : '0.0';

    const ratedSMEs = uniqueClosedSMEs.filter((s) => s.scores.bigScore !== null);
    const avgBig = avgNonNull(ratedSMEs.map((s) => s.scores.bigScore));
    const smesWithFlags = uniqueClosedSMEs.filter((s) => (s.defaultFlags || []).length > 0).length;
    const flagsRate = totalSMEs > 0 ? ((smesWithFlags / totalSMEs) * 100).toFixed(1) : '0.0';

    const trendAlerts =
      totalApps === 0 && totalSMEs === 0
        ? [
            {
              title: 'Portfolio Status',
              value: 'No Data Yet',
              description: 'Insights appear once applications and deals are recorded',
              isPositive: true
            }
          ]
        : [
            {
              title: 'Portfolio BIG Score',
              value: avgBig !== null ? `${avgBig}%` : 'Not rated',
              description:
                ratedSMEs.length > 0
                  ? `Across ${ratedSMEs.length} evaluated closed-deal SME(s)`
                  : 'No evaluated closed-deal SMEs yet',
              isPositive: avgBig === null || avgBig >= 60
            },
            {
              title: 'Default Flags',
              value: `${flagsRate}%`,
              description: `${smesWithFlags} of ${totalSMEs} portfolio SME(s) flagged`,
              isPositive: smesWithFlags === 0
            },
            {
              title: 'Deal Conversion Rate',
              value: `${conversionRate}%`,
              description: `${closedDeals.length} closed out of ${totalApps} application(s)`,
              isPositive: closedDeals.length > 0
            },
            {
              title: 'Application Decline Rate',
              value: `${declineRate}%`,
              description:
                declinedCount > 0 ? `${declinedCount} application(s) declined` : 'No declined applications',
              isPositive: parseFloat(declineRate) < 30
            }
          ];

    return { topPerformers, atRiskSMEs, trendAlerts };
  }, [allApps, closedDeals, uniqueClosedSMEs]);

  if (loading) {
    return (
      <div className="loading-container">
        <Loader size={48} style={{ color: '#a67c52', animation: 'spin 1s linear infinite' }} />
        <p className="loading-text">Loading portfolio insights...</p>
      </div>
    );
  }

  const showTopPerformers = isKpiVisible('integrity.topPerformers');
  const showAtRisk = isKpiVisible('integrity.atRiskSMEs');
  const customRecKpis = getCustomKpisForSection('integrity-recommendations');

  const openTopPerformersInfo = () =>
    openPopup(
      <div className="popup-content">
        <h3>Top 5 High-Performers</h3>
        <div className="popup-description">
          Highest-scoring SMEs in your closed-deal portfolio
        </div>
        {insightsData.topPerformers.length > 0 ? (
          <div className="table-container-popup">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SME</th>
                  <th>BIG Score</th>
                  <th>Revenue Growth</th>
                  <th>Approved Investment</th>
                  <th>Key Strength</th>
                </tr>
              </thead>
              <tbody>
                {insightsData.topPerformers.map((performer) => (
                  <tr key={performer.smeId}>
                    <td>{performer.smeName}</td>
                    <td>{performer.score}</td>
                    <td>{performer.growth}</td>
                    <td>{performer.investment}</td>
                    <td>{performer.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">No closed-deal SMEs in your portfolio yet</div>
        )}
      </div>
    );

  const openAtRiskInfo = () =>
    openPopup(
      <div className="popup-content">
        <h3>At-Risk / Watchlist SMEs</h3>
        <div className="popup-description">
          Closed-deal SMEs flagged for repayment defaults, compliance gaps, or stale updates
        </div>
        {insightsData.atRiskSMEs.length > 0 ? (
          <div className="table-container-popup">
            <table className="data-table risk-table">
              <thead>
                <tr>
                  <th>SME</th>
                  <th>Risk Flag</th>
                  <th>Recommended Action</th>
                </tr>
              </thead>
              <tbody>
                {insightsData.atRiskSMEs.map((sme) => (
                  <tr key={sme.smeId}>
                    <td>{sme.smeName}</td>
                    <td style={{ color: '#f44336', fontWeight: 600 }}>{sme.riskFlag}</td>
                    <td>{sme.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            {uniqueClosedSMEs.length === 0
              ? 'No closed deals in your portfolio yet.'
              : 'No at-risk SMEs detected in your portfolio.'}
          </div>
        )}
      </div>
    );

  return (
    <div style={{ padding: '0 10px' }}>
      <div className="trend-alerts-grid">
        {insightsData.trendAlerts.map((alert, idx) => (
          <TrendAlertCard
            key={idx}
            title={alert.title}
            value={alert.value}
            description={alert.description}
            isPositive={alert.isPositive}
          />
        ))}
      </div>

      {!showTopPerformers && !showAtRisk && customRecKpis.length === 0 ? (
        <div className="section-all-hidden-notice">
          No visible KPIs in Data Integrity — AI Recommendations. Use <strong>+ Add KPI</strong> to create a metric or open <strong>Archive</strong> to restore hidden KPIs.
        </div>
      ) : (
        <>
          {/* Top 5 High Performers */}
          {showTopPerformers && (
            <div className="chart-container full-width">
              <div className="chart-header">
                <h3 className="chart-title">Top 5 High-Performers in Your Portfolio</h3>
                <KpiCardMenu
                  kpiId="integrity.topPerformers"
                  title="Top 5 High-Performers in Your Portfolio"
                  onInfo={openTopPerformersInfo}
                />
              </div>
              <div className="table-container">
                {insightsData.topPerformers.length > 0 ? (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>SME</th>
                        <th>BIG Score</th>
                        <th>Revenue Growth</th>
                        <th>Approved Investment</th>
                        <th>Key Strength</th>
                      </tr>
                    </thead>
                    <tbody>
                      {insightsData.topPerformers.map((performer) => (
                        <tr key={performer.smeId}>
                          <td>{performer.smeName}</td>
                          <td><strong>{performer.score}</strong></td>
                          <td>{performer.growth}</td>
                          <td>{performer.investment}</td>
                          <td>{performer.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="empty-state">No closed-deal SMEs in your portfolio yet.</div>
                )}
              </div>
            </div>
          )}

          {/* At-Risk / Watchlist SMEs */}
          {showAtRisk && (
            <div className="chart-container full-width">
              <div className="chart-header">
                <h3 className="chart-title">At-Risk / Watchlist SMEs</h3>
                <KpiCardMenu
                  kpiId="integrity.atRiskSMEs"
                  title="At-Risk / Watchlist SMEs"
                  onInfo={openAtRiskInfo}
                />
              </div>
              <div className="table-container">
                {insightsData.atRiskSMEs.length > 0 ? (
                  <table className="data-table risk-table">
                    <thead>
                      <tr>
                        <th>SME</th>
                        <th>Risk Flag</th>
                        <th>Recommended Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {insightsData.atRiskSMEs.map((sme) => (
                        <tr key={sme.smeId}>
                          <td>{sme.smeName}</td>
                          <td style={{ color: '#f44336', fontWeight: 600 }}>{sme.riskFlag}</td>
                          <td>{sme.action}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="empty-state">
                    {uniqueClosedSMEs.length === 0
                      ? 'No closed deals in your portfolio yet.'
                      : 'No at-risk SMEs detected in your closed-deal portfolio.'}
                  </div>
                )}
              </div>
            </div>
          )}

          {customRecKpis.length > 0 && (
            <div className="data-integrity-grid" style={{ padding: 0 }}>
              {customRecKpis.map((kpi) => (
                <CustomKpiCard key={kpi.id} kpi={kpi} openPopup={openPopup} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ==================== MAIN DATA INTEGRITY TRUST LAYER COMPONENT ====================
const DataIntegrityTrustLayer = ({ openPopup }) => {
  const { setActiveSectionId } = useInvestorPortfolio();
  const [activeMainTab, setActiveMainTab] = useState('insights');

  useEffect(() => {
    setActiveSectionId(
      activeMainTab === 'recommendations' ? 'integrity-recommendations' : 'integrity-insights'
    );
  }, [activeMainTab, setActiveSectionId]);

  return (
    <div className="data-integrity">
      <div className="main-tabs-container">
        <button
          className={`main-tab-btn ${activeMainTab === 'insights' ? 'active' : ''}`}
          onClick={() => setActiveMainTab('insights')}
        >
          Insights
        </button>
        <button
          className={`main-tab-btn ${activeMainTab === 'recommendations' ? 'active' : ''}`}
          onClick={() => setActiveMainTab('recommendations')}
        >
          AI Recommendations
        </button>
      </div>

      {activeMainTab === 'insights' && <InsightsComponent openPopup={openPopup} />}
      {activeMainTab === 'recommendations' && <AIRecommendationsComponent openPopup={openPopup} />}
    </div>
  );
};

export default DataIntegrityTrustLayer;
