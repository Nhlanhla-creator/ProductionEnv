// tabs/FunderHealthEfficiency.js
import React, { useState, useMemo } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { FiArrowUp, FiArrowDown } from 'react-icons/fi';
import { Loader } from 'lucide-react';
import KpiCardMenu from './KpiCardMenu';
import CustomKpiCard from './CustomKpiCard';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';
import {
  getFinancialYearMonths,
  getFinancialQuarterLabels,
  getQuarterFromDate,
  getFyMonthIndex
} from '../../hooks/useInvestorPortfolioData';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend
);

const styles = `
.funder-efficiency {
  width: 100%;
}

.funder-efficiency .time-view-controls {
  margin-bottom: 20px;
  display: flex;
  justify-content: flex-end;
  padding: 0 10px;
}

.funder-efficiency .time-view-selector {
  display: flex;
  gap: 8px;
  background: #f5f5f5;
  padding: 8px 12px;
  border-radius: 8px;
  align-items: center;
}

.funder-efficiency .time-view-label {
  font-size: 12px;
  color: #666;
  font-weight: 500;
  margin-right: 8px;
}

.funder-efficiency .time-view-btn {
  padding: 6px 12px;
  border: none;
  background: transparent;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  color: #666;
}

.funder-efficiency .time-view-btn.active {
  background-color: #7d5a36;
  color: white;
}

.funder-efficiency .time-view-btn:hover:not(.active) {
  background-color: #e0e0e0;
}

.funder-charts-grid-4x4 {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  padding: 0 10px;
}

.funder-charts-grid-4x4 .chart-container {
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

.funder-charts-grid-4x4 .chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.funder-charts-grid-4x4 .chart-title {
  margin: 0 0 10px 0;
  color: #5e3f26;
  font-size: 16px;
  font-weight: 600;
  padding-bottom: 10px;
  border-bottom: 1px solid #ede4d8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  line-height: 1.3;
  min-height: 40px;
}

.funder-charts-grid-4x4 .breakdown-icon-btn {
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

.funder-charts-grid-4x4 .breakdown-icon-btn:hover {
  background: #f0f0f0;
}

.funder-charts-grid-4x4 .chart-title-fixed {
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

.funder-charts-grid-4x4 .chart-area {
  flex-grow: 1;
  min-height: 240px;
  position: relative;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
}

.efficiency-empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9c7c54;
  font-size: 13px;
  font-style: italic;
  text-align: center;
  padding: 16px;
}

.circular-chart {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 15px;
}

.circular-progress {
  position: relative;
  width: 140px;
  height: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.circular-content {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
}

.circular-value {
  font-size: 28px;
  font-weight: 700;
  color: #5e3f26;
  line-height: 1;
  margin-bottom: 4px;
}

.circular-label {
  font-size: 13px;
  color: #666;
  font-weight: 500;
}

.circular-target {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #7d5a36;
  font-weight: 500;
  background: #f8f9fa;
  padding: 8px 12px;
  border-radius: 6px;
}

.trend-icon {
  font-size: 14px;
}

.trend-icon.up {
  color: #4CAF50;
}

.trend-icon.down {
  color: #f44336;
}

@media (max-width: 1200px) {
  .funder-charts-grid-4x4 {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 992px) {
  .funder-charts-grid-4x4 {
    grid-template-columns: 1fr;
  }
  .funder-charts-grid-4x4 .chart-container {
    height: 380px;
  }
}

@media (max-width: 768px) {
  .funder-charts-grid-4x4 .chart-container {
    height: 350px;
    padding: 15px;
  }
}

@media (max-width: 576px) {
  .funder-charts-grid-4x4 .chart-container {
    padding: 15px;
    height: 320px;
  }
  .funder-charts-grid-4x4 {
    padding: 0 5px;
  }
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-funder-efficiency-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-funder-efficiency-styles';
  styleSheet.textContent = styles;
  document.head.appendChild(styleSheet);
}

const brownShades = [
  '#5e3f26', '#7d5a36', '#9c7c54', '#b8a082',
  '#3f2a18', '#d4c4b0', '#5D4037', '#3E2723'
];

const integerBarOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { legend: { display: false } },
  scales: {
    x: { grid: { display: false }, ticks: { font: { size: 11 } } },
    y: {
      beginAtZero: true,
      grid: { drawBorder: false },
      ticks: {
        precision: 0,
        callback: (v) => (Number.isInteger(v) ? v : '')
      }
    }
  }
};

const staticLineOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  elements: { line: { tension: 0 }, point: { radius: 3 } },
  scales: {
    x: { grid: { display: false }, ticks: { font: { size: 10 } } },
    y: { beginAtZero: true, grid: { drawBorder: false } }
  }
};

// Parse profile estimatedReviewTime (e.g. "1-2 weeks", "5-7 days") without inventing a default
const parseProfileEstimatedReviewTime = (investorProfile = {}) => {
  const raw = investorProfile?.applicationBrief?.estimatedReviewTime;
  if (!raw) return null;
  if (typeof raw === 'number') return raw > 0 && raw <= 365 ? Math.round(raw) : null;
  if (typeof raw === 'string') {
    const lower = raw.toLowerCase().trim();
    if (lower.includes('week')) {
      const m = lower.match(/(\d+)\s*(?:-\s*(\d+))?\s*week/);
      if (m) {
        const minW = parseInt(m[1], 10);
        const maxW = m[2] ? parseInt(m[2], 10) : minW;
        const days = Math.round(((minW + maxW) / 2) * 7);
        return days > 0 && days <= 365 ? days : null;
      }
    }
    if (lower.includes('month')) {
      const m = lower.match(/(\d+)\s*(?:-\s*(\d+))?\s*month/);
      if (m) {
        const minM = parseInt(m[1], 10);
        const maxM = m[2] ? parseInt(m[2], 10) : minM;
        const days = Math.round(((minM + maxM) / 2) * 30);
        return days > 0 && days <= 365 ? days : null;
      }
    }
    const dayMatch = lower.match(/(\d+)\s*(?:-\s*(\d+))?/);
    if (dayMatch) {
      const minD = parseInt(dayMatch[1], 10);
      const maxD = dayMatch[2] ? parseInt(dayMatch[2], 10) : minD;
      const days = Math.round((minD + maxD) / 2);
      return days > 0 && days <= 365 ? days : null;
    }
  }
  return null;
};

const formatCompactZar = (amount) => {
  if (!amount || amount <= 0) return 'R0';
  if (amount >= 1_000_000) return `R${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `R${Math.round(amount / 1_000)}K`;
  return `R${Math.round(amount)}`;
};

const FunderHealthEfficiency = ({ openPopup }) => {
  const {
    loading,
    allApps,
    closedDeals,
    uniqueClosedSMEs,
    investorProfile,
    financialYearStartMonth,
    activeFyStartYear,
    isKpiVisible,
    getCustomKpisForSection
  } = useInvestorPortfolio();

  const [vettingTimeView, setVettingTimeView] = useState('Quarterly');

  const monthLabels = useMemo(
    () => getFinancialYearMonths(financialYearStartMonth, activeFyStartYear),
    [financialYearStartMonth, activeFyStartYear]
  );
  const quarterLabels = useMemo(
    () => getFinancialQuarterLabels(financialYearStartMonth, activeFyStartYear),
    [financialYearStartMonth, activeFyStartYear]
  );

  const metrics = useMemo(() => {
    // 1. Application Funnel
    const funnel = {
      application: 0,
      evaluation: 0,
      dealClosed: 0,
      withdrawnDeclined: 0,
      total: allApps.length
    };
    allApps.forEach((app) => {
      if (funnel[app.funnelBucket] !== undefined) {
        funnel[app.funnelBucket] += 1;
      }
    });

    // 2. Vetting Time (measured across timestamped applications that have progressed or closed)
    const monthlyVettingBuckets = Array.from({ length: 12 }, () => []);
    const quarterlyVettingBuckets = Array.from({ length: 4 }, () => []);
    const yearlyVettingBuckets = {};
    const allVettingDays = [];

    allApps.forEach((app) => {
      if (app.daysToFund !== null && (app.funnelBucket !== 'application' || app.daysToFund > 0)) {
        allVettingDays.push(app.daysToFund);
        const refDate = app.approvalDate || app.updatedDate || app.createdDate;
        if (refDate) {
          const mIdx = getFyMonthIndex(refDate, financialYearStartMonth);
          const qIdx = getQuarterFromDate(refDate, financialYearStartMonth);
          const yr = refDate.getFullYear();
          monthlyVettingBuckets[mIdx].push(app.daysToFund);
          quarterlyVettingBuckets[qIdx].push(app.daysToFund);
          if (!yearlyVettingBuckets[yr]) yearlyVettingBuckets[yr] = [];
          yearlyVettingBuckets[yr].push(app.daysToFund);
        }
      }
    });

    const avgArr = (arr) =>
      arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

    const profileEstimate = parseProfileEstimatedReviewTime(investorProfile);
    const measuredAvgVetting = allVettingDays.length > 0 ? avgArr(allVettingDays) : null;
    const activeVettingDays = measuredAvgVetting !== null ? measuredAvgVetting : profileEstimate;
    const vettingSource =
      measuredAvgVetting !== null
        ? `Measured across ${allVettingDays.length} application(s)`
        : profileEstimate !== null
        ? 'Your Profile Estimated Review Time'
        : null;

    const vettingYears = Object.keys(yearlyVettingBuckets).map(Number).sort((a, b) => a - b);

    // 3. Approved Funding across closed deals
    const fundedDealsList = closedDeals.filter((d) => d.approvedAmount > 0);
    const totalFunding = fundedDealsList.reduce((sum, d) => sum + d.approvedAmount, 0);
    const averageFunding =
      fundedDealsList.length > 0 ? Math.round(totalFunding / fundedDealsList.length) : null;

    const monthlyFundingBuckets = Array.from({ length: 12 }, () => []);
    const quarterlyFundingBuckets = Array.from({ length: 4 }, () => []);
    const yearlyFundingBuckets = {};

    fundedDealsList.forEach((deal) => {
      const refDate = deal.approvalDate || deal.updatedDate || deal.createdDate;
      if (refDate) {
        const mIdx = getFyMonthIndex(refDate, financialYearStartMonth);
        const qIdx = getQuarterFromDate(refDate, financialYearStartMonth);
        const yr = refDate.getFullYear();
        monthlyFundingBuckets[mIdx].push(deal.approvedAmount);
        quarterlyFundingBuckets[qIdx].push(deal.approvedAmount);
        if (!yearlyFundingBuckets[yr]) yearlyFundingBuckets[yr] = [];
        yearlyFundingBuckets[yr].push(deal.approvedAmount);
      }
    });

    const fundingYears = Object.keys(yearlyFundingBuckets).map(Number).sort((a, b) => a - b);

    // 4. Co-Funders per closed-deal SME (from cap-table)
    const coFunders = uniqueClosedSMEs.map((sme) => ({
      smeId: sme.smeId,
      registeredName:
        sme.profile?.entityOverview?.registeredName ||
        sme.smeName ||
        'Unnamed SME',
      coFunderCount: sme.coFunderCount || 1
    }));

    return {
      funnel,
      vetting: {
        days: activeVettingDays,
        source: vettingSource,
        hasTimeSeries: allVettingDays.length > 0,
        monthly: monthlyVettingBuckets.map(avgArr),
        quarterly: quarterlyVettingBuckets.map(avgArr),
        yearly: vettingYears.map((y) => avgArr(yearlyVettingBuckets[y])),
        yearlyLabels: vettingYears.map(String)
      },
      funding: {
        averageFunding,
        totalFunding,
        fundedDealsCount: fundedDealsList.length,
        hasTimeSeries: fundedDealsList.some((d) => d.approvalDate || d.updatedDate || d.createdDate),
        monthlyK: monthlyFundingBuckets.map((b) => Math.round(avgArr(b) / 1000)),
        quarterlyK: quarterlyFundingBuckets.map((b) => Math.round(avgArr(b) / 1000)),
        yearlyK: fundingYears.map((y) => Math.round(avgArr(yearlyFundingBuckets[y]) / 1000)),
        yearlyLabels: fundingYears.map(String)
      },
      coFunders
    };
  }, [allApps, closedDeals, uniqueClosedSMEs, investorProfile, financialYearStartMonth]);

  const TimeViewSelector = ({ currentView, onViewChange, views = ['Monthly', 'Quarterly', 'Yearly'] }) => (
    <div className="time-view-selector">
      <span className="time-view-label">View:</span>
      {views.map((view) => (
        <button
          key={view}
          className={`time-view-btn ${currentView === view ? 'active' : ''}`}
          onClick={() => onViewChange(view)}
        >
          {view}
        </button>
      ))}
    </div>
  );

  const generateBarData = (labels, data, label, colorIndex) => ({
    labels,
    datasets: [{
      label,
      data,
      backgroundColor: brownShades[colorIndex % brownShades.length]
    }]
  });

  const generateLineData = (labels, datasets) => ({
    labels,
    datasets: datasets.map((ds, i) => ({
      label: ds.label,
      data: ds.values,
      borderColor: brownShades[i % brownShades.length],
      backgroundColor: brownShades[i % brownShades.length] + '20',
      borderWidth: 2,
      fill: ds.fill || false,
      tension: 0
    }))
  });

  // 1. Applications Funnel Bar Chart
  const ApplicationsBarChart = ({ kpiId, title, chartTitle }) => {
    const labels = ['Application', 'Evaluation', 'Deal Closed', 'Withdrawn/Declined'];
    const values = [
      metrics.funnel.application,
      metrics.funnel.evaluation,
      metrics.funnel.dealClosed,
      metrics.funnel.withdrawnDeclined
    ];
    const data = generateBarData(labels, values, '# of applications', 0);
    const hasApps = metrics.funnel.total > 0;

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>{title}</h3>
          <div className="popup-description">
            Application funnel across all applications submitted to you
          </div>
          {hasApps ? (
            <>
              <div className="popup-chart">
                <Bar data={data} options={integerBarOptions} />
              </div>
              <div className="popup-details">
                {labels.map((label, index) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">{values[index]} applications</span>
                  </div>
                ))}
                <div className="detail-item">
                  <span className="detail-label">Total Applications:</span>
                  <span className="detail-value">{metrics.funnel.total}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Conversion Rate:</span>
                  <span className="detail-value">
                    {Math.round((metrics.funnel.dealClosed / metrics.funnel.total) * 100)}%
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="efficiency-empty-state">You have no investment applications yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">{title}</h3>
          <KpiCardMenu kpiId={kpiId} title={title} onInfo={handleEyeClick} />
        </div>
        <div className="chart-title-fixed">{chartTitle}</div>
        <div className="chart-area">
          {hasApps ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Bar data={data} options={integerBarOptions} />
            </div>
          ) : (
            <div className="efficiency-empty-state">No applications yet</div>
          )}
        </div>
      </div>
    );
  };

  // 2. Avg. Vetting Time Circular Component
  const VettingTimeCircular = ({ kpiId, target, title }) => {
    const value = metrics.vetting.days;
    const hasValue = value !== null && value !== undefined && value > 0;

    const getVettingSeries = () => {
      if (vettingTimeView === 'Monthly') return { labels: monthLabels, values: metrics.vetting.monthly };
      if (vettingTimeView === 'Yearly') return { labels: metrics.vetting.yearlyLabels, values: metrics.vetting.yearly };
      return { labels: quarterLabels, values: metrics.vetting.quarterly };
    };

    const handleEyeClick = () => {
      const series = getVettingSeries();
      openPopup(
        <div className="popup-content">
          <h3>Avg. Vetting Time ({vettingTimeView})</h3>
          <div className="popup-description">
            Application review & vetting turnaround time
          </div>
          {metrics.vetting.hasTimeSeries && series.labels.length > 0 && (
            <div className="popup-chart">
              <Line
                data={generateLineData(series.labels, [
                  { label: 'Avg Vetting Time (Days)', values: series.values }
                ])}
                options={staticLineOptions}
              />
            </div>
          )}
          {hasValue ? (
            <div className="popup-details">
              <div className="detail-item">
                <span className="detail-label">Current Vetting Time:</span>
                <span className="detail-value">{value} days</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Target:</span>
                <span className="detail-value">{target} days</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Source:</span>
                <span className="detail-value">{metrics.vetting.source}</span>
              </div>
            </div>
          ) : (
            <div className="efficiency-empty-state">Not enough data to compute vetting time yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">{title}</h3>
          <KpiCardMenu kpiId={kpiId} title={title} onInfo={handleEyeClick} />
        </div>

        {hasValue ? (
          <div className="circular-chart">
            <div className="circular-progress">
              <svg width="140" height="140" viewBox="0 0 140 140">
                <circle cx="70" cy="70" r="60" stroke="#e0e0e0" strokeWidth="8" fill="none" />
                <circle
                  cx="70"
                  cy="70"
                  r="60"
                  stroke="#7d5a36"
                  strokeWidth="8"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray="377"
                  strokeDashoffset={377 - (377 * Math.min(value, 30)) / 30}
                  transform="rotate(-90 70 70)"
                />
              </svg>
              <div className="circular-content">
                <div className="circular-value">{value}</div>
                <div className="circular-label">Days</div>
              </div>
            </div>
            <div className="circular-target">
              Target: {target} days
              {value <= target ? (
                <FiArrowDown className="trend-icon up" />
              ) : (
                <FiArrowUp className="trend-icon down" />
              )}
            </div>
          </div>
        ) : (
          <div className="efficiency-empty-state">No vetting time data yet</div>
        )}
      </div>
    );
  };

  // 3. Avg. Approved Funding Circular Component
  const AverageFundingCircular = ({ kpiId, title }) => {
    const value = metrics.funding.averageFunding;
    const hasValue = value !== null && value !== undefined && value > 0;

    const getFundingSeries = () => {
      if (vettingTimeView === 'Monthly') return { labels: monthLabels, values: metrics.funding.monthlyK };
      if (vettingTimeView === 'Yearly') return { labels: metrics.funding.yearlyLabels, values: metrics.funding.yearlyK };
      return { labels: quarterLabels, values: metrics.funding.quarterlyK };
    };

    const handleEyeClick = () => {
      const series = getFundingSeries();
      openPopup(
        <div className="popup-content">
          <h3>Average Approved Funding ({vettingTimeView})</h3>
          <div className="popup-description">
            Average funding amounts approved across your closed investment deals
          </div>
          {hasValue && metrics.funding.hasTimeSeries && series.labels.length > 0 && (
            <div className="popup-chart">
              <Line
                data={generateLineData(series.labels, [
                  { label: 'Avg Approved Funding (R thousands)', values: series.values }
                ])}
                options={{
                  ...staticLineOptions,
                  scales: {
                    ...staticLineOptions.scales,
                    y: {
                      ...staticLineOptions.scales.y,
                      ticks: { callback: (v) => `R${v}K` }
                    }
                  }
                }}
              />
            </div>
          )}
          {hasValue ? (
            <div className="popup-details">
              <div className="detail-item">
                <span className="detail-label">Average Approved Funding:</span>
                <span className="detail-value">R {value.toLocaleString()}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Total Approved Funding:</span>
                <span className="detail-value">R {metrics.funding.totalFunding.toLocaleString()}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Funded Deals:</span>
                <span className="detail-value">{metrics.funding.fundedDealsCount}</span>
              </div>
            </div>
          ) : (
            <div className="efficiency-empty-state">No closed deals with approved funding yet</div>
          )}
        </div>
      );
    };

    const efficiencyPercentage = hasValue ? Math.min(100, Math.round((value / 1_000_000) * 100)) : 0;

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">{title}</h3>
          <KpiCardMenu kpiId={kpiId} title={title} onInfo={handleEyeClick} />
        </div>

        {hasValue ? (
          <div className="circular-chart">
            <div className="circular-progress">
              <svg width="140" height="140" viewBox="0 0 140 140">
                <circle cx="70" cy="70" r="60" stroke="#e0e0e0" strokeWidth="8" fill="none" />
                <circle
                  cx="70"
                  cy="70"
                  r="60"
                  stroke="#7d5a36"
                  strokeWidth="8"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray="377"
                  strokeDashoffset={377 - (377 * efficiencyPercentage) / 100}
                  transform="rotate(-90 70 70)"
                />
              </svg>
              <div className="circular-content">
                <div className="circular-value">{formatCompactZar(value)}</div>
                <div className="circular-label">Avg. Funding</div>
              </div>
            </div>
            <div className="circular-target">
              Funded Deals: {metrics.funding.fundedDealsCount}
            </div>
          </div>
        ) : (
          <div className="efficiency-empty-state">No approved funding data yet</div>
        )}
      </div>
    );
  };

  // 4. Co-Funders Bar Chart
  const CoFundersBarChart = ({ kpiId, title, chartTitle }) => {
    const coFunders = metrics.coFunders;
    const hasCoFunders = coFunders.length > 0;
    const labels = coFunders.map((sme) =>
      sme.registeredName.length > 15 ? sme.registeredName.substring(0, 15) + '...' : sme.registeredName
    );
    const values = coFunders.map((sme) => sme.coFunderCount);
    const data = generateBarData(labels, values, '# of co-funders', 2);

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>Co-Funders</h3>
          <div className="popup-description">
            Number of investors recorded on each closed-deal SME's cap table
          </div>
          {hasCoFunders ? (
            <>
              <div className="popup-chart">
                <Bar data={data} options={integerBarOptions} />
              </div>
              <div className="popup-details">
                {coFunders.map((sme) => (
                  <div key={sme.smeId} className="detail-item">
                    <span className="detail-label">{sme.registeredName}:</span>
                    <span className="detail-value">{sme.coFunderCount} investor(s)</span>
                  </div>
                ))}
                <div className="detail-item">
                  <span className="detail-label">Total Funded SMEs:</span>
                  <span className="detail-value">{coFunders.length}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Average Investors per SME:</span>
                  <span className="detail-value">
                    {(coFunders.reduce((sum, s) => sum + s.coFunderCount, 0) / coFunders.length).toFixed(1)}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="efficiency-empty-state">No closed deals in your portfolio yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">{title}</h3>
          <KpiCardMenu kpiId={kpiId} title={title} onInfo={handleEyeClick} />
        </div>
        <div className="chart-title-fixed">{chartTitle}</div>
        <div className="chart-area">
          {hasCoFunders ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Bar data={data} options={integerBarOptions} />
            </div>
          ) : (
            <div className="efficiency-empty-state">No closed deals yet</div>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="loading-container">
        <Loader size={48} style={{ color: '#a67c52', animation: 'spin 1s linear infinite' }} />
        <p className="loading-text">Loading funder health & efficiency...</p>
      </div>
    );
  }

  const customEfficiencyKpis = getCustomKpisForSection('efficiency');
  const builtInCards = [
    isKpiVisible('efficiency.applicationsFunnel') && (
      <ApplicationsBarChart
        key="efficiency.applicationsFunnel"
        kpiId="efficiency.applicationsFunnel"
        title="Applications Reviewed vs Funded"
        chartTitle="Application funnel volumes"
      />
    ),
    isKpiVisible('efficiency.vettingTime') && (
      <VettingTimeCircular
        key="efficiency.vettingTime"
        kpiId="efficiency.vettingTime"
        target={10}
        title="Avg. Vetting Time"
      />
    ),
    isKpiVisible('efficiency.avgApprovedFunding') && (
      <AverageFundingCircular
        key="efficiency.avgApprovedFunding"
        kpiId="efficiency.avgApprovedFunding"
        title="Avg. Approved Funding"
      />
    ),
    isKpiVisible('efficiency.coFunders') && (
      <CoFundersBarChart
        key="efficiency.coFunders"
        kpiId="efficiency.coFunders"
        title="Co-Funders"
        chartTitle="Number of co-funders per SME"
      />
    )
  ].filter(Boolean);

  return (
    <div className="funder-efficiency">
      <div className="time-view-controls">
        <TimeViewSelector
          currentView={vettingTimeView}
          onViewChange={setVettingTimeView}
        />
      </div>

      {builtInCards.length === 0 && customEfficiencyKpis.length === 0 ? (
        <div className="section-all-hidden-notice">
          No visible KPIs in Funder Health & Efficiency. Use <strong>+ Add KPI</strong> to create a metric or open <strong>Archive</strong> to restore hidden KPIs.
        </div>
      ) : (
        <div className="funder-charts-grid-4x4">
          {builtInCards}
          {customEfficiencyKpis.map((kpi) => (
            <CustomKpiCard key={kpi.id} kpi={kpi} openPopup={openPopup} />
          ))}
        </div>
      )}
    </div>
  );
};

export default FunderHealthEfficiency;
