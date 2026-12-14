// tabs/PortfolioOverview.js
import React, { useState, useEffect } from 'react';
import { Bar, Pie, Line } from 'react-chartjs-2';
import { FiEdit } from 'react-icons/fi';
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
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';

// Import sub-tab components
import PortfolioComposition from './PortfolioComposition';
import FunderHealthEfficiency from './FunderHealthEfficiency';

// Register ChartJS components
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

// Styles for PortfolioOverview
const styles = `
.portfolio-overview {
  width: 100%;
}

/* Main tabs container */
.main-tabs-container {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  border-bottom: 1px solid #c4c4c4;
  padding-bottom: 12px;
}

.main-tab-btn {
  padding: 6px 16px;
  border-radius: 20px;
  cursor: pointer;
  font-size: 12px;
  border: 1.5px solid #c4c4c4;
  font-weight: 500;
  background: #fff;
  color: #4a4a4a;
}

.main-tab-btn.active {
  border-color: #8b694e;
  font-weight: 700;
  background: #8b694e;
  color: #fff;
}

.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 16px;
}

.loading-text {
  color: #7d5a50;
  font-size: 16px;
}

.empty-chart-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #9c7c54;
  font-size: 13px;
  font-style: italic;
  text-align: center;
  padding: 16px;
}

.time-view-controls {
  margin-bottom: 20px;
  display: flex;
  justify-content: flex-end;
  padding: 0 10px;
}

.time-view-selector {
  display: flex;
  gap: 8px;
  background: #f5f5f5;
  padding: 8px 12px;
  border-radius: 8px;
  align-items: center;
}

.time-view-label {
  font-size: 12px;
  color: #666;
  font-weight: 500;
  margin-right: 8px;
}

.time-view-btn {
  padding: 6px 12px;
  border: none;
  background: transparent;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  color: #666;
}

.time-view-btn.active {
  background-color: #7d5a36;
  color: white;
}

.time-view-btn:hover:not(.active) {
  background-color: #e0e0e0;
}

.overview-cards-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  padding: 0 10px;
}

.section-all-hidden-notice {
  background: white;
  border-radius: 10px;
  border: 1px dashed #d4bca8;
  padding: 40px 24px;
  text-align: center;
  color: #7d5a50;
  font-size: 14px;
  margin: 0 10px;
}

.chart-container {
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

.chart-container:hover {
  transform: none !important;
  animation: none !important;
  transition: none !important;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
}

.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.chart-title {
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

.breakdown-icon-btn {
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

.breakdown-icon-btn:hover {
  background: #f0f0f0;
}

.edit-icon-btn {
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
  margin-left: 8px;
}

.edit-icon-btn:hover {
  background: #f0f0f0;
}

.chart-title-fixed {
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

.chart-area {
  flex-grow: 1;
  min-height: 240px;
  position: relative;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
}

.chart-area-ultra-compact {
  flex-grow: 1;
  min-height: 240px;
  position: relative;
  margin-bottom: 5px;
  display: flex;
  flex-direction: column;
}

.chart-summary-compact {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 15px;
  padding: 12px 15px;
  background: #f8f9fa;
  border-radius: 6px;
  border-top: 1px solid #e0e0e0;
}

.current-value {
  font-weight: 600;
  color: #5e3f26;
  font-size: 13px;
}

.target-value {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: #666;
}

/* BIG Score Circular Design */
.big-score-circular {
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

.big-score-value-circular {
  font-size: 32px;
  font-weight: 700;
  color: #5e3f26;
  line-height: 1;
  margin-bottom: 4px;
}

.big-score-label-circular {
  font-size: 14px;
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

/* Funding Ready Circular Styles */
.funding-ready-circular {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 15px;
}

.funding-ready-value-circular {
  font-size: 32px;
  font-weight: 700;
  color: #5e3f26;
  line-height: 1;
  margin-bottom: 4px;
}

.funding-ready-label-circular {
  font-size: 14px;
  color: #666;
  font-weight: 500;
}

/* Time to Fund Legend Styles */
.time-to-fund-legend {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin-top: 10px;
  flex-wrap: wrap;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #666;
}

.legend-color {
  width: 12px;
  height: 3px;
  border-radius: 2px;
}

.legend-color.days-to-fund {
  background-color: #5e3f26;
}

.legend-color.target-line {
  background-color: #4CAF50;
}

/* Popup Styles */
.popup-content {
  width: 100%;
}

.popup-content h3 {
  margin: 0 0 20px 0;
  color: #5e3f26;
  font-size: 24px;
  text-align: center;
  border-bottom: 2px solid #ede4d8;
  padding-bottom: 15px;
}

.popup-description {
  font-size: 14px;
  color: #666;
  margin-bottom: 20px;
  text-align: center;
  line-height: 1.5;
  font-style: italic;
  background: #f8f9fa;
  padding: 12px 15px;
  border-radius: 6px;
  border-left: 3px solid #7d5a36;
}

.popup-chart {
  height: 300px;
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.popup-details {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 20px;
}

.detail-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: #f8f9fa;
  border-radius: 8px;
  border-left: 4px solid #7d5a36;
}

.detail-label {
  font-weight: 600;
  color: #5e3f26;
  font-size: 14px;
}

.detail-value {
  font-weight: 600;
  color: #7d5a36;
  font-size: 14px;
}

/* Data Input Form Styles */
.data-input-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 10px;
  overflow-y: auto;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-label {
  font-weight: 600;
  color: #5e3f26;
  font-size: 12px;
}

.form-input {
  padding: 6px 10px;
  border: 2px solid #e0e0e0;
  border-radius: 6px;
  font-size: 13px;
}

.form-input:focus {
  outline: none;
  border-color: #7d5a36;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.form-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 6px;
}

.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary {
  background-color: #7d5a36;
  color: white;
}

.btn-primary:hover {
  background-color: #5e3f26;
}

.btn-secondary {
  background-color: #f5f5f5;
  color: #666;
}

.btn-secondary:hover {
  background-color: #e0e0e0;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Responsive Design */
@media (max-width: 1200px) {
  .overview-cards-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 992px) {
  .chart-container {
    height: 380px;
  }
}

@media (max-width: 768px) {
  .overview-cards-grid {
    grid-template-columns: 1fr;
  }
  
  .chart-container {
    height: 350px;
    padding: 15px;
  }
  
  .time-view-controls {
    justify-content: center;
  }
}

@media (max-width: 576px) {
  .chart-container {
    padding: 15px;
    height: 320px;
  }
  
  .main-tabs-container {
    flex-wrap: wrap;
  }
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-portfolio-overview-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-portfolio-overview-styles';
  styleSheet.textContent = styles;
  document.head.appendChild(styleSheet);
}

const brownShades = [
  '#5e3f26', '#7d5a36', '#9c7c54', '#b8a082',
  '#3f2a18', '#d4c4b0', '#5D4037', '#3E2723'
];

const staticBarOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { legend: { display: false } },
  scales: {
    x: { grid: { display: false }, ticks: { font: { size: 10 } } },
    y: { beginAtZero: true, grid: { drawBorder: false } }
  }
};

const staticLineOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  elements: { line: { tension: 0 }, point: { radius: 3, hoverRadius: 5 } },
  plugins: { legend: { display: false } },
  scales: {
    x: { grid: { display: false }, ticks: { font: { size: 10 } } },
    y: { beginAtZero: true, grid: { drawBorder: false } }
  }
};

const staticPieOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { legend: { position: 'bottom' } }
};

const EmptyChartState = ({ message = 'No data yet' }) => (
  <div className="empty-chart-state">{message}</div>
);

const PortfolioOverview = ({ openPopup }) => {
  const {
    loading,
    overviewMetrics,
    isKpiVisible,
    getCustomKpisForSection,
    setActiveSectionId
  } = useInvestorPortfolio();
  const [activeMainTab, setActiveMainTab] = useState('overview');
  const [timeToFundView, setTimeToFundView] = useState('Quarterly');

  useEffect(() => {
    setActiveSectionId(activeMainTab);
  }, [activeMainTab, setActiveSectionId]);

  // Optional manual override for Funding Facilitated; defaults to live monthly closed-deal amounts
  const [customFacilitatedData, setCustomFacilitatedData] = useState(null);
  const [showFundingInput, setShowFundingInput] = useState(false);

  const monthLabels = overviewMetrics?.monthLabels || [
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'
  ];
  const quarterLabels = overviewMetrics?.quarterLabels || ['Q1', 'Q2', 'Q3', 'Q4'];

  const liveMonthlyFacilitated = overviewMetrics?.portfolioValue?.monthlyData || Array(12).fill(0);
  const activeFacilitatedData = customFacilitatedData || liveMonthlyFacilitated;

  useEffect(() => {
    setCustomFacilitatedData(null);
  }, [overviewMetrics]);

  const generateBarData = (labels, data, label, colorIndex) => ({
    labels,
    datasets: [{
      label,
      data,
      backgroundColor: brownShades[colorIndex % brownShades.length],
      borderColor: brownShades[(colorIndex + 1) % brownShades.length],
      borderWidth: 1
    }]
  });

  const getSeriesForView = (view, seriesObj, fallbackYearlyLabels = []) => {
    if (view === 'Monthly') {
      return { labels: monthLabels, values: seriesObj?.monthlyData || [] };
    }
    if (view === 'Yearly') {
      return {
        labels: seriesObj?.yearlyLabels?.length ? seriesObj.yearlyLabels : fallbackYearlyLabels,
        values: seriesObj?.yearlyData || []
      };
    }
    return { labels: quarterLabels, values: seriesObj?.quarterlyData || [] };
  };

  const TimeViewSelector = ({ currentView, onViewChange, views = ['Monthly', 'Quarterly', 'Yearly'] }) => (
    <div className="time-view-selector">
      <span className="time-view-label">View:</span>
      {views.map(view => (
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

  // 1. Portfolio Value Bar Chart
  const PortfolioValueChart = () => {
    const pv = overviewMetrics?.portfolioValue;
    const hasDeals = (pv?.totalDeals || 0) > 0 && (pv?.totalInvestmentZar || 0) > 0;
    const { labels, values } = getSeriesForView(timeToFundView, pv);
    const data = generateBarData(labels, values, 'Portfolio Value (R millions)', 0);

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>Your Successful Deals Portfolio Value</h3>
          <div className="popup-description">
            Approved investment values from your closed deals ({timeToFundView.toLowerCase()} view)
          </div>
          {hasDeals && labels.length > 0 ? (
            <>
              <div className="popup-chart"><Bar data={data} options={staticBarOptions} /></div>
              <div className="popup-details">
                {labels.map((label, index) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">R {values[index] ?? 0} million</span>
                  </div>
                ))}
                <div className="detail-item">
                  <span className="detail-label">Total Closed Deals:</span>
                  <span className="detail-value">{pv.totalDeals}</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Total Portfolio Value:</span>
                  <span className="detail-value">R {pv.totalInvestmentZar.toLocaleString()}</span>
                </div>
              </div>
            </>
          ) : (
            <EmptyChartState message="No closed deals with approved investment amounts yet" />
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">Your Successful Deals Portfolio Value</h3>
          <KpiCardMenu
            kpiId="overview.portfolioValue"
            title="Your Successful Deals Portfolio Value"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-title-fixed">
          Investment values from successful deals ({timeToFundView.toLowerCase()} view in R millions)
        </div>
        <div className="chart-area">
          {hasDeals && labels.length > 0 ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Bar data={data} options={staticBarOptions} />
            </div>
          ) : (
            <EmptyChartState message="No closed deal values recorded yet" />
          )}
        </div>
      </div>
    );
  };

  // 2. Active SMEs Pie Chart
  const ActiveSMEsPieChart = ({ title, kpiId }) => {
    const counts = overviewMetrics?.activeSMEs || { Micro: 0, Small: 0, Medium: 0, Large: 0, Unspecified: 0 };
    const totalSMEs = overviewMetrics?.totalUniqueSMEs || 0;

    const entries = [
      ['Micro', counts.Micro],
      ['Small', counts.Small],
      ['Medium', counts.Medium],
      ['Large', counts.Large],
      ...(counts.Unspecified > 0 ? [['Unspecified', counts.Unspecified]] : [])
    ].filter(([, count]) => count > 0);

    const data = {
      labels: entries.map(([label]) => label),
      datasets: [{
        data: entries.map(([, count]) => count),
        backgroundColor: entries.map((_, idx) => brownShades[idx % brownShades.length]),
        borderWidth: 2,
        borderColor: '#fff',
        hoverOffset: 0
      }]
    };

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>Your Successful Deals Portfolio</h3>
          <div className="popup-description">Distribution of SMEs from your closed investment deals by business size</div>
          {totalSMEs > 0 && entries.length > 0 ? (
            <>
              <div className="popup-chart"><Pie data={data} options={staticPieOptions} /></div>
              <div className="popup-details">
                <div className="detail-item"><span className="detail-label">Micro Enterprises:</span><span className="detail-value">{counts.Micro} SMEs</span></div>
                <div className="detail-item"><span className="detail-label">Small Enterprises:</span><span className="detail-value">{counts.Small} SMEs</span></div>
                <div className="detail-item"><span className="detail-label">Medium Enterprises:</span><span className="detail-value">{counts.Medium} SMEs</span></div>
                <div className="detail-item"><span className="detail-label">Large Enterprises:</span><span className="detail-value">{counts.Large} SMEs</span></div>
                {counts.Unspecified > 0 && (
                  <div className="detail-item"><span className="detail-label">Unspecified Size:</span><span className="detail-value">{counts.Unspecified} SMEs</span></div>
                )}
                <div className="detail-item"><span className="detail-label">Total SMEs:</span><span className="detail-value">{totalSMEs}</span></div>
              </div>
            </>
          ) : (
            <EmptyChartState message="No closed deals in your portfolio yet" />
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
        <div className="chart-area">
          {totalSMEs > 0 && entries.length > 0 ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Pie data={data} options={staticPieOptions} />
            </div>
          ) : (
            <EmptyChartState message="No closed deals yet" />
          )}
        </div>
      </div>
    );
  };

  // 3. BIG Score Circular Component
  const BIGScoreInfographic = ({ target, title, kpiId }) => {
    const bigInfo = overviewMetrics?.averageBIGScore;
    const value = bigInfo?.averageScore;
    const hasScore = value !== null && value !== undefined && (bigInfo?.totalSMEs || 0) > 0;

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>BIG Score - Successful Deals</h3>
          <div className="popup-description">Average BIG Score across SMEs from your closed investment deals</div>
          {hasScore ? (
            <div className="popup-details">
              <div className="detail-item"><span className="detail-label">Current BIG Score:</span><span className="detail-value">{value}%</span></div>
              <div className="detail-item"><span className="detail-label">Target:</span><span className="detail-value">{target}%</span></div>
              <div className="detail-item"><span className="detail-label">Total SMEs Evaluated:</span><span className="detail-value">{bigInfo.totalSMEs}</span></div>
              {bigInfo.individualScores.map((s) => (
                <div key={s.smeId} className="detail-item">
                  <span className="detail-label">{s.companyName}:</span>
                  <span className="detail-value">{s.score}%</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyChartState message="No BIG Score evaluations available for closed deals yet" />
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
        {hasScore ? (
          <div className="big-score-circular">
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
                  strokeDashoffset={377 - (377 * value) / 100}
                  transform="rotate(-90 70 70)"
                />
              </svg>
              <div className="circular-content">
                <div className="big-score-value-circular">{value}%</div>
                <div className="big-score-label-circular">BIG Score</div>
              </div>
            </div>
            <div className="circular-target">Target: {target}%</div>
          </div>
        ) : (
          <EmptyChartState message="No BIG Score data yet" />
        )}
      </div>
    );
  };

  // 4. Funding Ready Circular Component
  const FundingReadyCircular = ({ target, title, kpiId }) => {
    const fr = overviewMetrics?.fundingReady;
    const value = fr?.percentage;
    const hasData = value !== null && value !== undefined && (fr?.totalScored || 0) > 0;

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>Funding Ready - Successful Deals</h3>
          <div className="popup-description">Percentage of evaluated SMEs in your closed deals with BIG Score ≥ 80%</div>
          {hasData ? (
            <div className="popup-details">
              <div className="detail-item"><span className="detail-label">Funding Ready:</span><span className="detail-value">{value}%</span></div>
              <div className="detail-item"><span className="detail-label">Target:</span><span className="detail-value">{target}%</span></div>
              <div className="detail-item">
                <span className="detail-label">Funding Ready SMEs:</span>
                <span className="detail-value">{fr.readyCount} out of {fr.totalScored}</span>
              </div>
              {fr.fundingReadySMEs.map((s) => (
                <div key={s.smeId} className="detail-item">
                  <span className="detail-label">{s.companyName}:</span>
                  <span className="detail-value">{s.score}%</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyChartState message="No evaluated SMEs in closed deals yet" />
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
        {hasData ? (
          <div className="funding-ready-circular">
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
                  strokeDashoffset={377 - (377 * value) / 100}
                  transform="rotate(-90 70 70)"
                />
              </svg>
              <div className="circular-content">
                <div className="funding-ready-value-circular">{value}%</div>
                <div className="funding-ready-label-circular">Funding Ready</div>
              </div>
            </div>
            <div className="circular-target">Target: {target}%</div>
          </div>
        ) : (
          <EmptyChartState message="No funding readiness data yet" />
        )}
      </div>
    );
  };

  // 5. Funding Facilitated Chart
  const FundingFacilitatedChart = ({ title, kpiId }) => {
    const [tempData, setTempData] = useState([...activeFacilitatedData]);
    const totalFacilitated = activeFacilitatedData.reduce((sum, v) => sum + (v || 0), 0);
    const hasData = totalFacilitated > 0 || customFacilitatedData !== null;

    const handleEditClick = () => {
      setTempData([...activeFacilitatedData]);
      setShowFundingInput(true);
    };
    const handleSaveData = () => {
      setCustomFacilitatedData([...tempData]);
      setShowFundingInput(false);
    };
    const handleCancelEdit = () => {
      setShowFundingInput(false);
      setTempData([...activeFacilitatedData]);
    };
    const handleInputChange = (index, value) => {
      const next = [...tempData];
      next[index] = parseFloat(value) || 0;
      setTempData(next);
    };

    const chartData = generateBarData(monthLabels, activeFacilitatedData, 'Funding (R millions)', 2);

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>{title}</h3>
          <div className="popup-description">Monthly funding facilitated from your closed deals across the financial year</div>
          {hasData ? (
            <>
              <div className="popup-chart"><Bar data={chartData} options={staticBarOptions} /></div>
              <div className="popup-details">
                {monthLabels.map((month, index) => (
                  <div key={month} className="detail-item">
                    <span className="detail-label">{month}:</span>
                    <span className="detail-value">R {activeFacilitatedData[index] ?? 0} million</span>
                  </div>
                ))}
                <div className="detail-item">
                  <span className="detail-label">Total Facilitated:</span>
                  <span className="detail-value">R {totalFacilitated.toFixed(2)} million</span>
                </div>
              </div>
            </>
          ) : (
            <EmptyChartState message="No monthly funding facilitated recorded yet" />
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">{title}</h3>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button className="edit-icon-btn" onClick={handleEditClick} title="Adjust monthly figures"><FiEdit /></button>
            <KpiCardMenu kpiId={kpiId} title={title} onInfo={handleEyeClick} />
          </div>
        </div>
        {showFundingInput ? (
          <div className="data-input-form">
            <div className="form-row">
              {monthLabels.map((month, index) => (
                <div key={month} className="form-group">
                  <label className="form-label">{month}</label>
                  <input
                    type="number"
                    className="form-input"
                    value={tempData[index] ?? 0}
                    onChange={(e) => handleInputChange(index, e.target.value)}
                    step="0.1"
                    min="0"
                  />
                </div>
              ))}
            </div>
            <div className="form-actions">
              <button className="btn btn-secondary" onClick={handleCancelEdit}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSaveData}>Save Data</button>
            </div>
          </div>
        ) : (
          <>
            <div className="chart-title-fixed">Monthly funding from successful deals (R millions)</div>
            <div className="chart-area">
              {hasData ? (
                <div style={{ flex: 1, position: 'relative' }}>
                  <Bar data={chartData} options={staticBarOptions} />
                </div>
              ) : (
                <EmptyChartState message="No facilitated funding recorded yet" />
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  // 6. Time to Fund Chart
  const TimeToFundChart = ({ target, title, kpiId }) => {
    const ttf = overviewMetrics?.timeToFund;
    const avgDays = ttf?.averageDays;
    const hasData = avgDays !== null && avgDays !== undefined && (ttf?.totalMeasured || 0) > 0;
    const { labels, values } = getSeriesForView(timeToFundView, ttf);

    const chartData = {
      labels,
      datasets: [
        {
          label: 'Days to Fund',
          data: values,
          borderColor: brownShades[0],
          backgroundColor: brownShades[0] + '20',
          borderWidth: 3,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: brownShades[0],
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          pointRadius: 4
        },
        {
          label: `Target (<${target} days)`,
          data: Array(labels.length).fill(target),
          borderColor: '#4CAF50',
          backgroundColor: 'transparent',
          borderWidth: 2,
          borderDash: [5, 5],
          fill: false,
          pointRadius: 0,
          tension: 0
        }
      ]
    };

    const options = {
      ...staticLineOptions,
      plugins: {
        ...staticLineOptions.plugins,
        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y} days` } }
      }
    };

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>Time to Fund - Successful Deals</h3>
          <div className="popup-description">Average days from application submission to deal approval/closing</div>
          {hasData && labels.length > 0 ? (
            <>
              <div className="popup-chart"><Line data={chartData} options={options} /></div>
              <div className="popup-details">
                <div className="detail-item"><span className="detail-label">Current Average:</span><span className="detail-value">{avgDays} days</span></div>
                <div className="detail-item"><span className="detail-label">Target:</span><span className="detail-value">{target} days</span></div>
                <div className="detail-item"><span className="detail-label">Deals Measured:</span><span className="detail-value">{ttf.totalMeasured}</span></div>
              </div>
            </>
          ) : (
            <EmptyChartState message="Not enough timestamped closed deals to compute time-to-fund yet" />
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
        {hasData && labels.length > 0 ? (
          <>
            <div className="chart-area-ultra-compact">
              <div style={{ flex: 1, position: 'relative' }}>
                <Line data={chartData} options={options} />
              </div>
            </div>
            <div className="time-to-fund-legend">
              <div className="legend-item"><div className="legend-color days-to-fund"></div><span>Days to Fund</span></div>
              <div className="legend-item"><div className="legend-color target-line"></div><span>Target Line</span></div>
            </div>
            <div className="chart-summary-compact">
              <div className="current-value">Current: {avgDays} days</div>
              <div className="target-value">Target: {target} days</div>
            </div>
          </>
        ) : (
          <EmptyChartState message="Not enough timestamped deals yet" />
        )}
      </div>
    );
  };

  // 7. Follow-on Funding Chart
  const FollowOnFundingChart = ({ target, title, kpiId }) => {
    const fo = overviewMetrics?.followOn;
    const value = fo?.currentRate;
    const hasData = value !== null && value !== undefined && (fo?.totalSMEs || 0) > 0;
    const qValues = fo?.quarterlyData || [0, 0, 0, 0];

    const chartData = {
      labels: quarterLabels,
      datasets: [{
        label: 'Follow-on Rate (%)',
        data: qValues,
        backgroundColor: brownShades.slice(0, 4).map(color => color + '80'),
        borderColor: brownShades[2],
        borderWidth: 2,
        hoverBackgroundColor: brownShades.slice(0, 4).map(color => color + '80')
      }]
    };

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>{title}</h3>
          <div className="popup-description">Percentage of closed-deal SMEs receiving follow-on funding rounds</div>
          {hasData ? (
            <>
              <div className="popup-chart"><Bar data={chartData} options={staticBarOptions} /></div>
              <div className="popup-details">
                <div className="detail-item"><span className="detail-label">Portfolio Follow-on Rate:</span><span className="detail-value">{value}%</span></div>
                <div className="detail-item"><span className="detail-label">SMEs with Follow-on Deals:</span><span className="detail-value">{fo.followOnSmeCount} of {fo.totalSMEs}</span></div>
                <div className="detail-item"><span className="detail-label">Target:</span><span className="detail-value">{target}%</span></div>
              </div>
            </>
          ) : (
            <EmptyChartState message="No closed deals to measure follow-on funding yet" />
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
        {hasData ? (
          <>
            <div className="chart-area-ultra-compact">
              <div style={{ flex: 1, position: 'relative' }}>
                <Bar data={chartData} options={staticBarOptions} />
              </div>
            </div>
            <div className="chart-summary-compact">
              <div className="current-value">Current: {value}%</div>
              <div className="target-value">Target: {target}%</div>
            </div>
          </>
        ) : (
          <EmptyChartState message="No closed deals yet" />
        )}
      </div>
    );
  };

  // 8. Exit / Repayment Ratio Chart
  const ExitRepaymentChart = ({ target, title, kpiId }) => {
    const er = overviewMetrics?.exitRepayment;
    const value = er?.currentRate;
    const hasData = value !== null && value !== undefined && (er?.totalDeals || 0) > 0;
    const qValues = er?.quarterlyData || [0, 0, 0, 0];

    const chartData = {
      labels: quarterLabels,
      datasets: [
        {
          label: 'Exit/Repayment Ratio',
          data: qValues,
          borderColor: brownShades[5],
          backgroundColor: brownShades[5] + '20',
          borderWidth: 3,
          fill: true,
          tension: 0,
          pointBackgroundColor: brownShades[5],
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          pointRadius: 4
        },
        {
          label: `Target (>${target}%)`,
          data: Array(quarterLabels.length).fill(target),
          borderColor: '#4CAF50',
          backgroundColor: 'transparent',
          borderWidth: 2,
          borderDash: [5, 5],
          fill: false,
          pointRadius: 0,
          tension: 0
        }
      ]
    };

    const options = {
      ...staticLineOptions,
      plugins: {
        ...staticLineOptions.plugins,
        tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y}%` } }
      }
    };

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>{title}</h3>
          <div className="popup-description">Percentage of closed deals that have exited or completed repayment</div>
          {hasData ? (
            <>
              <div className="popup-chart"><Line data={chartData} options={options} /></div>
              <div className="popup-details">
                <div className="detail-item"><span className="detail-label">Current Ratio:</span><span className="detail-value">{value}%</span></div>
                <div className="detail-item"><span className="detail-label">Exited / Repaid Deals:</span><span className="detail-value">{er.exitedDealCount} of {er.totalDeals}</span></div>
                <div className="detail-item"><span className="detail-label">Target:</span><span className="detail-value">{target}%</span></div>
              </div>
            </>
          ) : (
            <EmptyChartState message="No closed deals to measure exits or repayments yet" />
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
        {hasData ? (
          <>
            <div className="chart-area-ultra-compact">
              <div style={{ flex: 1, position: 'relative' }}>
                <Line data={chartData} options={options} />
              </div>
            </div>
            <div className="chart-summary-compact">
              <div className="current-value">Current: {value}%</div>
              <div className="target-value">Target: {target}%</div>
            </div>
          </>
        ) : (
          <EmptyChartState message="No closed deals yet" />
        )}
      </div>
    );
  };

  return (
    <div className="portfolio-overview">
      {/* Main Tabs - Overview (charts), Composition, Efficiency */}
      <div className="main-tabs-container">
        <button
          className={`main-tab-btn ${activeMainTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveMainTab('overview')}
        >
          Portfolio Overview
        </button>
        <button
          className={`main-tab-btn ${activeMainTab === 'composition' ? 'active' : ''}`}
          onClick={() => setActiveMainTab('composition')}
        >
          Portfolio Composition
        </button>
        <button
          className={`main-tab-btn ${activeMainTab === 'efficiency' ? 'active' : ''}`}
          onClick={() => setActiveMainTab('efficiency')}
        >
          Funder Health & Efficiency
        </button>
      </div>

      {/* MAIN PORTFOLIO OVERVIEW CHARTS */}
      {activeMainTab === 'overview' && (
        loading ? (
          <div className="loading-container">
            <Loader size={48} style={{ color: '#a67c52', animation: 'spin 1s linear infinite' }} />
            <p className="loading-text">Loading portfolio overview...</p>
          </div>
        ) : (
          <>
            <div className="time-view-controls">
              <TimeViewSelector currentView={timeToFundView} onViewChange={setTimeToFundView} />
            </div>

            {(() => {
              const customOverviewKpis = getCustomKpisForSection('overview');
              const builtInCards = [
                isKpiVisible('overview.portfolioValue') && <PortfolioValueChart key="overview.portfolioValue" />,
                isKpiVisible('overview.activeSMEs') && (
                  <ActiveSMEsPieChart key="overview.activeSMEs" kpiId="overview.activeSMEs" title="SMEs in Successful Deals" />
                ),
                isKpiVisible('overview.avgBigScore') && (
                  <BIGScoreInfographic key="overview.avgBigScore" kpiId="overview.avgBigScore" target={80} title="Avg. BIG Score - Successful Deals" />
                ),
                isKpiVisible('overview.fundingReady') && (
                  <FundingReadyCircular key="overview.fundingReady" kpiId="overview.fundingReady" target={75} title='% Portfolio "Funding Ready"' />
                ),
                isKpiVisible('overview.fundingFacilitated') && (
                  <FundingFacilitatedChart key="overview.fundingFacilitated" kpiId="overview.fundingFacilitated" title="Funding Facilitated - Successful Deals" />
                ),
                isKpiVisible('overview.timeToFund') && (
                  <TimeToFundChart key="overview.timeToFund" kpiId="overview.timeToFund" target={30} title="Avg. Time-to-Fund - Successful Deals" />
                ),
                isKpiVisible('overview.followOnRate') && (
                  <FollowOnFundingChart key="overview.followOnRate" kpiId="overview.followOnRate" target={30} title="Follow-on Funding Rate - Successful Deals" />
                ),
                isKpiVisible('overview.exitRepayment') && (
                  <ExitRepaymentChart key="overview.exitRepayment" kpiId="overview.exitRepayment" target={15} title="Exit / Repayment Ratio - Successful Deals" />
                )
              ].filter(Boolean);

              if (builtInCards.length === 0 && customOverviewKpis.length === 0) {
                return (
                  <div className="section-all-hidden-notice">
                    No visible KPIs in Portfolio Overview. Use <strong>+ Add KPI</strong> to create a metric or open <strong>Archive</strong> to restore hidden KPIs.
                  </div>
                );
              }

              return (
                <div className="overview-cards-grid">
                  {builtInCards}
                  {customOverviewKpis.map((kpi) => (
                    <CustomKpiCard key={kpi.id} kpi={kpi} openPopup={openPopup} />
                  ))}
                </div>
              );
            })()}
          </>
        )
      )}

      {/* PORTFOLIO COMPOSITION SUB-TAB */}
      {activeMainTab === 'composition' && <PortfolioComposition openPopup={openPopup} />}

      {/* FUNDER HEALTH & EFFICIENCY SUB-TAB */}
      {activeMainTab === 'efficiency' && <FunderHealthEfficiency openPopup={openPopup} />}
    </div>
  );
};

export default PortfolioOverview;
