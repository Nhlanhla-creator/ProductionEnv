// tabs/ExitLiquidityMetrics.js
import React, { useState, useEffect, useMemo } from 'react';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { Loader } from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';
import {
  toDateSafe,
  getFinancialYearMonths,
  getFinancialQuarterLabels,
  getQuarterFromDate,
  getFyMonthIndex
} from '../../hooks/useInvestorPortfolioData';
import KpiCardMenu from './KpiCardMenu';
import CustomKpiCard from './CustomKpiCard';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const styles = `
.exit-liquidity {
  width: 100%;
}

.exit-liquidity .loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 16px;
}

.exit-liquidity .loading-text {
  color: #7d5a50;
  font-size: 16px;
}

.exit-liquidity .time-view-controls {
  margin-bottom: 20px;
  display: flex;
  justify-content: flex-end;
  padding: 0 10px;
}

.exit-liquidity .time-view-selector {
  display: flex;
  gap: 8px;
  background: #f5f5f5;
  padding: 8px 12px;
  border-radius: 8px;
  align-items: center;
}

.exit-liquidity .time-view-label {
  font-size: 12px;
  color: #666;
  font-weight: 500;
  margin-right: 8px;
}

.exit-liquidity .time-view-btn {
  padding: 6px 12px;
  border: none;
  background: transparent;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  color: #666;
}

.exit-liquidity .time-view-btn.active {
  background-color: #7d5a36;
  color: white;
}

.exit-liquidity .time-view-btn:hover:not(.active) {
  background-color: #e0e0e0;
}

.exit-charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 20px;
  padding: 0 10px;
}

.exit-liquidity .chart-container {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  height: 380px;
  position: relative;
  overflow: hidden;
}

.exit-liquidity .chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.exit-liquidity .chart-title {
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

.exit-liquidity .breakdown-icon-btn {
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

.exit-liquidity .breakdown-icon-btn:hover {
  background: #f0f0f0;
}

.exit-liquidity .chart-title-fixed {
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

.exit-liquidity .chart-area {
  flex-grow: 1;
  min-height: 240px;
  position: relative;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
}

.exit-empty-state {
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

.stats-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin: 0 10px 24px;
  padding: 16px;
  background: linear-gradient(135deg, #fefcf8 0%, #faf6ef 100%);
  border-radius: 12px;
  border: 1px solid #e8d5c4;
}

.stat-card {
  text-align: center;
  padding: 12px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #5e3f26;
}

.stat-label {
  font-size: 12px;
  color: #8d6e63;
  margin-top: 4px;
}

@media (max-width: 992px) {
  .exit-charts-grid {
    grid-template-columns: 1fr;
  }
  .exit-liquidity .chart-container {
    height: 350px;
  }
}

@media (max-width: 768px) {
  .exit-liquidity .chart-container {
    height: 320px;
    padding: 15px;
  }
}

@media (max-width: 576px) {
  .exit-liquidity .chart-container {
    padding: 15px;
    height: 300px;
  }
  .exit-charts-grid {
    padding: 0 5px;
  }
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-exit-liquidity-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-exit-liquidity-styles';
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
        font: { size: 11 },
        precision: 0,
        callback: (v) => (Number.isInteger(v) ? v : '')
      }
    }
  }
};

const floatBarOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { legend: { display: false } },
  scales: {
    x: { grid: { display: false }, ticks: { font: { size: 11 } } },
    y: { beginAtZero: true, grid: { drawBorder: false }, ticks: { font: { size: 11 } } }
  }
};

const staticLineOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  elements: { line: { tension: 0 }, point: { radius: 3 } },
  scales: {
    x: { grid: { display: false }, ticks: { font: { size: 11 } } },
    y: { beginAtZero: true, grid: { drawBorder: false }, ticks: { font: { size: 11 } } }
  }
};

const staticPieOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { legend: { position: 'bottom', labels: { font: { size: 12 } } } }
};

// Extract actual exit timestamp from MyCohorts statusHistory or deal dates
const resolveExitDate = (deal) => {
  const history = Array.isArray(deal.raw?.statusHistory) ? deal.raw.statusHistory : [];
  const exitEntries = history
    .filter((h) => String(h?.newStatus || '').toLowerCase().includes('exit'))
    .map((h) => toDateSafe(h.changedAt))
    .filter(Boolean);

  if (exitEntries.length > 0) {
    return exitEntries[exitEntries.length - 1];
  }
  return (
    toDateSafe(deal.raw?.exitedAt) ||
    toDateSafe(deal.repaymentDoc?.completedAt) ||
    deal.updatedDate ||
    deal.approvalDate ||
    null
  );
};

// Parse deal exit multiple or ROI% (e.g. "2.5x" -> 2.5, "+150%" -> 2.5)
const parseDealMultiple = (deal) => {
  const explicitMult = deal.raw?.exitMultiple ?? deal.raw?.fundingDetails?.exitMultiple;
  if (explicitMult !== undefined && explicitMult !== null && explicitMult !== '') {
    const m = parseFloat(String(explicitMult).replace(/[^0-9.]/g, ''));
    if (Number.isFinite(m) && m > 0) return Math.round(m * 10) / 10;
  }

  const rawRoi = deal.raw?.roi;
  if (!rawRoi || String(rawRoi).toLowerCase() === 'pending' || String(rawRoi).toLowerCase() === 'to be determined') {
    return null;
  }
  const str = String(rawRoi).trim().toLowerCase();
  if (str.endsWith('x')) {
    const m = parseFloat(str.replace(/[^0-9.]/g, ''));
    return Number.isFinite(m) && m > 0 ? Math.round(m * 10) / 10 : null;
  }
  const pct = parseFloat(str.replace(/[^0-9.-]/g, ''));
  if (Number.isFinite(pct)) {
    const mult = 1 + pct / 100;
    return mult > 0 ? Math.round(mult * 10) / 10 : null;
  }
  return null;
};

const ExitLiquidityMetrics = ({ openPopup }) => {
  const {
    loading,
    closedDeals,
    investorProfile,
    financialYearStartMonth,
    activeFyStartYear,
    isKpiVisible,
    getCustomKpisForSection,
    setActiveSectionId
  } = useInvestorPortfolio();

  const [timeToExitView, setTimeToExitView] = useState('Quarterly');

  useEffect(() => {
    setActiveSectionId('exit-liquidity');
  }, [setActiveSectionId]);

  const monthLabels = useMemo(
    () => getFinancialYearMonths(financialYearStartMonth, activeFyStartYear),
    [financialYearStartMonth, activeFyStartYear]
  );
  const quarterLabels = useMemo(
    () => getFinancialQuarterLabels(financialYearStartMonth, activeFyStartYear),
    [financialYearStartMonth, activeFyStartYear]
  );

  const exitData = useMemo(() => {
    const pref = investorProfile?.generalInvestmentPreference || {};
    const profileExitsCount = parseInt(pref.numberOfExits, 10);
    const profileAvgMultiple = parseFloat(pref.averageExitMultiple);
    const profileBestMultiple = parseFloat(pref.bestExitMultiple);
    const profileAvgMonths = parseInt(pref.averageTimeToExit, 10);
    const profileReinvestRate = parseFloat(pref.reinvestmentRate);

    const exitedDeals = closedDeals.filter((d) => d.isExited || d.hasCompletedRepayment);

    const monthlyExitCounts = Array(12).fill(0);
    const quarterlyExitCounts = Array(4).fill(0);
    const yearlyExitCounts = {};

    const monthlyMonthsBuckets = Array.from({ length: 12 }, () => []);
    const quarterlyMonthsBuckets = Array.from({ length: 4 }, () => []);
    const yearlyMonthsBuckets = {};
    const allExitMonths = [];

    const dealMultiples = [];

    exitedDeals.forEach((deal) => {
      const exitDate = resolveExitDate(deal);
      const startDate = deal.approvalDate || deal.createdDate;

      if (exitDate) {
        const mIdx = getFyMonthIndex(exitDate, financialYearStartMonth);
        const qIdx = getQuarterFromDate(exitDate, financialYearStartMonth);
        const yr = exitDate.getFullYear();

        monthlyExitCounts[mIdx] += 1;
        quarterlyExitCounts[qIdx] += 1;
        yearlyExitCounts[yr] = (yearlyExitCounts[yr] || 0) + 1;

        if (startDate && exitDate.getTime() >= startDate.getTime()) {
          const diffDays = (exitDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
          const months = Math.max(1, Math.round(diffDays / 30.44));
          allExitMonths.push(months);
          monthlyMonthsBuckets[mIdx].push(months);
          quarterlyMonthsBuckets[qIdx].push(months);
          if (!yearlyMonthsBuckets[yr]) yearlyMonthsBuckets[yr] = [];
          yearlyMonthsBuckets[yr].push(months);
        }
      }

      const mult = parseDealMultiple(deal);
      if (mult !== null) {
        dealMultiples.push({ name: deal.smeName, multiple: mult });
      }
    });

    const avgArr = (arr) =>
      arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

    // Multiples list: real deal multiples first; include investor's self-reported historical benchmarks if recorded
    const multiplesChartItems = [...dealMultiples];
    if (multiplesChartItems.length === 0) {
      if (Number.isFinite(profileBestMultiple) && profileBestMultiple > 0) {
        multiplesChartItems.push({ name: 'Best Historical Exit', multiple: Math.round(profileBestMultiple * 10) / 10 });
      }
      if (Number.isFinite(profileAvgMultiple) && profileAvgMultiple > 0) {
        multiplesChartItems.push({ name: 'Historical Avg Exit', multiple: Math.round(profileAvgMultiple * 10) / 10 });
      }
    }

    const computedAvgMultiple =
      dealMultiples.length > 0
        ? Math.round(
            (dealMultiples.reduce((sum, d) => sum + d.multiple, 0) / dealMultiples.length) * 10
          ) / 10
        : Number.isFinite(profileAvgMultiple) && profileAvgMultiple > 0
        ? Math.round(profileAvgMultiple * 10) / 10
        : null;

    const computedAvgTimeMonths =
      allExitMonths.length > 0
        ? avgArr(allExitMonths)
        : Number.isFinite(profileAvgMonths) && profileAvgMonths > 0
        ? profileAvgMonths
        : null;

    const totalExitsCount =
      exitedDeals.length > 0
        ? exitedDeals.length
        : Number.isFinite(profileExitsCount) && profileExitsCount > 0
        ? profileExitsCount
        : 0;

    const hasReinvestment =
      Number.isFinite(profileReinvestRate) &&
      profileReinvestRate >= 0 &&
      profileReinvestRate <= 100 &&
      pref.reinvestmentRate !== '' &&
      pref.reinvestmentRate !== undefined &&
      pref.reinvestmentRate !== null;

    const reinvestmentRateVal = hasReinvestment ? Math.round(profileReinvestRate) : null;

    const exitYears = Object.keys(yearlyExitCounts).map(Number).sort((a, b) => a - b);
    const timeYears = Object.keys(yearlyMonthsBuckets).map(Number).sort((a, b) => a - b);

    return {
      closedDealsCount: closedDeals.length,
      platformExitsCount: exitedDeals.length,
      totalExitsCount,
      avgExitMultiple: computedAvgMultiple,
      avgTimeToExit: computedAvgTimeMonths,
      reinvestmentRate: reinvestmentRateVal,
      hasTimestampedExits: exitedDeals.some((d) => resolveExitDate(d) !== null),
      hasTimestampedDurations: allExitMonths.length > 0,
      history: {
        monthly: monthlyExitCounts,
        quarterly: quarterlyExitCounts,
        yearly: exitYears.map((y) => yearlyExitCounts[y]),
        yearlyLabels: exitYears.map(String)
      },
      duration: {
        monthly: monthlyMonthsBuckets.map(avgArr),
        quarterly: quarterlyMonthsBuckets.map(avgArr),
        yearly: timeYears.map((y) => avgArr(yearlyMonthsBuckets[y])),
        yearlyLabels: timeYears.map(String)
      },
      multiplesChartItems
    };
  }, [closedDeals, investorProfile, financialYearStartMonth]);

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
    datasets: [{ label, data, backgroundColor: brownShades[colorIndex % brownShades.length] }]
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

  const generatePieData = (labels, data) => ({
    labels,
    datasets: [{
      data,
      backgroundColor: brownShades.slice(0, data.length),
      borderWidth: 2,
      borderColor: '#fff',
      hoverOffset: 0
    }]
  });

  // 1. Exit / Repayment History Card
  const ExitHistoryCard = () => {
    const getSeries = () => {
      if (timeToExitView === 'Monthly') return { labels: monthLabels, values: exitData.history.monthly };
      if (timeToExitView === 'Yearly') return { labels: exitData.history.yearlyLabels, values: exitData.history.yearly };
      return { labels: quarterLabels, values: exitData.history.quarterly };
    };
    const { labels, values } = getSeries();
    const hasData = exitData.hasTimestampedExits && labels.length > 0;
    const data = generateBarData(labels, values, '# of Exits', 0);

    const handleEyeClick = () => {
      if (!openPopup) return;
      openPopup(
        <div className="popup-content">
          <h3>Exit / Repayment History</h3>
          <div className="popup-description">
            Exited or repaid deals in your portfolio ({timeToExitView.toLowerCase()} view)
          </div>
          {hasData ? (
            <>
              <div className="popup-chart"><Bar data={data} options={integerBarOptions} /></div>
              <div className="popup-details">
                {labels.map((label, index) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">{values[index]} exit(s)</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="exit-empty-state">No exited or repaid portfolio deals recorded yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">Exit / Repayment History</h3>
          <KpiCardMenu
            kpiId="exit.history"
            title="Exit / Repayment History"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-title-fixed">
          Your portfolio exits by {timeToExitView.toLowerCase()}
        </div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Bar data={data} options={integerBarOptions} />
            </div>
          ) : (
            <div className="exit-empty-state">No timestamped portfolio exits yet</div>
          )}
        </div>
      </div>
    );
  };

  // 2. Avg. Time-to-Exit Card
  const TimeToExitCard = () => {
    const getSeries = () => {
      if (timeToExitView === 'Monthly') return { labels: monthLabels, values: exitData.duration.monthly };
      if (timeToExitView === 'Yearly') return { labels: exitData.duration.yearlyLabels, values: exitData.duration.yearly };
      return { labels: quarterLabels, values: exitData.duration.quarterly };
    };
    const { labels, values } = getSeries();
    const hasData = exitData.hasTimestampedDurations && labels.length > 0;
    const data = generateLineData(labels, [{ label: 'Avg Months to Exit', values }]);

    const handleEyeClick = () => {
      if (!openPopup) return;
      openPopup(
        <div className="popup-content">
          <h3>Avg. Time-to-Exit</h3>
          <div className="popup-description">
            Average months from investment approval to exit across your exited deals
          </div>
          {hasData ? (
            <>
              <div className="popup-chart"><Line data={data} options={staticLineOptions} /></div>
              <div className="popup-details">
                {labels.map((label, index) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">{values[index]} months</span>
                  </div>
                ))}
              </div>
            </>
          ) : exitData.avgTimeToExit !== null ? (
            <div className="popup-details">
              <div className="detail-item">
                <span className="detail-label">Historical Avg Time-to-Exit (Profile):</span>
                <span className="detail-value">{exitData.avgTimeToExit} months</span>
              </div>
            </div>
          ) : (
            <div className="exit-empty-state">No exited deal durations recorded yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">Avg. Time-to-Exit</h3>
          <KpiCardMenu
            kpiId="exit.timeToExit"
            title="Avg. Time-to-Exit"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-title-fixed">
          Average months from investment to exit ({timeToExitView.toLowerCase()})
        </div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Line data={data} options={staticLineOptions} />
            </div>
          ) : (
            <div className="exit-empty-state">
              {exitData.avgTimeToExit !== null
                ? `Profile historical average: ${exitData.avgTimeToExit} months (time-series populates as platform deals exit)`
                : 'No time-to-exit data yet'}
            </div>
          )}
        </div>
      </div>
    );
  };

  // 3. Exit Multiple Card
  const ExitMultipleCard = () => {
    const items = exitData.multiplesChartItems;
    const hasData = items.length > 0;
    const labels = items.map((i) => (i.name.length > 18 ? i.name.substring(0, 18) + '...' : i.name));
    const values = items.map((i) => i.multiple);
    const data = generateBarData(labels, values, 'Multiple (x)', 1);

    const handleEyeClick = () => {
      if (!openPopup) return;
      openPopup(
        <div className="popup-content">
          <h3>Exit Multiple</h3>
          <div className="popup-description">
            Return multiples achieved across your exited investments
          </div>
          {hasData ? (
            <>
              <div className="popup-chart"><Bar data={data} options={floatBarOptions} /></div>
              <div className="popup-details">
                {items.map((item, idx) => (
                  <div key={`${item.name}-${idx}`} className="detail-item">
                    <span className="detail-label">{item.name}:</span>
                    <span className="detail-value">{item.multiple}x</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="exit-empty-state">No exit multiples or ROI recorded on exited deals yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">Exit Multiple</h3>
          <KpiCardMenu
            kpiId="exit.exitMultiple"
            title="Exit Multiple"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-title-fixed">Return multiples on exited investments (x)</div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Bar data={data} options={floatBarOptions} />
            </div>
          ) : (
            <div className="exit-empty-state">No exit multiples recorded yet</div>
          )}
        </div>
      </div>
    );
  };

  // 4. Reinvestment Ratio Card
  const ReinvestmentRatioCard = () => {
    const rate = exitData.reinvestmentRate;
    const hasData = rate !== null;

    const entries = hasData
      ? [
          ['Reinvested', rate],
          ['Held / Distributed', 100 - rate]
        ].filter(([, v]) => v > 0)
      : [];

    const labels = entries.map(([l]) => l);
    const values = entries.map(([, v]) => v);
    const chartData = generatePieData(labels, values);

    const plugins = [{
      id: 'reinvestPercentText',
      afterDraw: (chart) => {
        const ctx = chart.ctx;
        chart.data.datasets.forEach((dataset, i) => {
          chart.getDatasetMeta(i).data.forEach((arc, index) => {
            const val = dataset.data[index];
            if (!val || val < 5) return;
            const { x, y } = arc.tooltipPosition();
            ctx.save();
            ctx.font = 'bold 14px Arial';
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${val}%`, x, y);
            ctx.restore();
          });
        });
      }
    }];

    const handleEyeClick = () => {
      if (!openPopup) return;
      openPopup(
        <div className="popup-content">
          <h3>Reinvestment Ratio</h3>
          <div className="popup-description">
            Share of exit returns reinvested vs held/distributed from your investor profile
          </div>
          {hasData ? (
            <>
              <div className="popup-chart">
                <Doughnut data={chartData} options={staticPieOptions} plugins={plugins} />
              </div>
              <div className="popup-details">
                <div className="detail-item">
                  <span className="detail-label">Reinvested:</span>
                  <span className="detail-value">{rate}%</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Held / Distributed:</span>
                  <span className="detail-value">{100 - rate}%</span>
                </div>
              </div>
            </>
          ) : (
            <div className="exit-empty-state">
              No reinvestment rate recorded in your General Investment Preferences yet
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">Reinvestment Ratio</h3>
          <KpiCardMenu
            kpiId="exit.reinvestmentRatio"
            title="Reinvestment Ratio"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Doughnut data={chartData} options={staticPieOptions} plugins={plugins} />
            </div>
          ) : (
            <div className="exit-empty-state">No reinvestment rate recorded yet</div>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="exit-liquidity">
        <div className="loading-container">
          <Loader size={48} style={{ color: '#a67c52', animation: 'spin 1s linear infinite' }} />
          <p className="loading-text">Loading exit & liquidity metrics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="exit-liquidity">
      <div className="stats-summary">
        <div className="stat-card">
          <div className="stat-value">{exitData.closedDealsCount}</div>
          <div className="stat-label">Closed Portfolio Deals</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{exitData.totalExitsCount}</div>
          <div className="stat-label">Total Exits Recorded</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {exitData.avgExitMultiple !== null ? `${exitData.avgExitMultiple.toFixed(1)}x` : '—'}
          </div>
          <div className="stat-label">Avg Exit Multiple</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {exitData.avgTimeToExit !== null ? `${exitData.avgTimeToExit} mo` : '—'}
          </div>
          <div className="stat-label">Avg Time to Exit</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {exitData.reinvestmentRate !== null ? `${exitData.reinvestmentRate}%` : '—'}
          </div>
          <div className="stat-label">Reinvestment Rate</div>
        </div>
      </div>

      <div className="time-view-controls">
        <TimeViewSelector currentView={timeToExitView} onViewChange={setTimeToExitView} />
      </div>

      {(() => {
        const builtInExitCards = [
          isKpiVisible('exit.history') && <ExitHistoryCard key="exit.history" />,
          isKpiVisible('exit.timeToExit') && <TimeToExitCard key="exit.timeToExit" />,
          isKpiVisible('exit.exitMultiple') && <ExitMultipleCard key="exit.exitMultiple" />,
          isKpiVisible('exit.reinvestmentRatio') && <ReinvestmentRatioCard key="exit.reinvestmentRatio" />
        ].filter(Boolean);
        const customExitKpis = getCustomKpisForSection('exit-liquidity');

        if (builtInExitCards.length === 0 && customExitKpis.length === 0) {
          return (
            <div className="section-all-hidden-notice">
              No visible KPIs in Exit & Liquidity Metrics. Use <strong>+ Add KPI</strong> to create a metric or open <strong>Archive</strong> to restore hidden KPIs.
            </div>
          );
        }

        return (
          <div className="exit-charts-grid">
            {builtInExitCards}
            {customExitKpis.map((kpi) => (
              <CustomKpiCard key={kpi.id} kpi={kpi} openPopup={openPopup} />
            ))}
          </div>
        );
      })()}
    </div>
  );
};

export default ExitLiquidityMetrics;
