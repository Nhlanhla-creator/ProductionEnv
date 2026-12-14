// tabs/PerformanceRiskDashboard.js
import React, { useState, useEffect, useMemo } from 'react';
import { Bar, Line, Radar } from 'react-chartjs-2';
import { Loader } from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  RadialLinearScale,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';
import {
  getFinancialQuarterLabels,
  getQuarterFromDate,
  parseAmountToNumber
} from '../../hooks/useInvestorPortfolioData';

// Import sub-tab components
import ESGImpactPerformance from './ESGImpactPerformance';
import KpiCardMenu from './KpiCardMenu';
import CustomKpiCard from './CustomKpiCard';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  RadialLinearScale,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const styles = `
.performance-risk {
  width: 100%;
}

.performance-risk .main-tabs-container {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  border-bottom: 1px solid #c4c4c4;
  padding-bottom: 12px;
}

.performance-risk .main-tab-btn {
  padding: 6px 16px;
  border-radius: 20px;
  cursor: pointer;
  font-size: 12px;
  border: 1.5px solid #c4c4c4;
  font-weight: 500;
  background: #fff;
  color: #4a4a4a;
}

.performance-risk .main-tab-btn.active {
  border-color: #8b694e;
  font-weight: 700;
  background: #8b694e;
  color: #fff;
}

.performance-charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 20px;
  padding: 0 10px;
}

.performance-charts-grid .chart-container {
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

.performance-charts-grid .chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.performance-charts-grid .chart-title {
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

.performance-charts-grid .breakdown-icon-btn {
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

.performance-charts-grid .breakdown-icon-btn:hover {
  background: #f0f0f0;
}

.performance-charts-grid .chart-title-fixed {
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

.performance-charts-grid .chart-area {
  flex-grow: 1;
  min-height: 240px;
  position: relative;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
}

.perf-empty-state {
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

@media (max-width: 992px) {
  .performance-charts-grid {
    grid-template-columns: 1fr;
  }
  .performance-charts-grid .chart-container {
    height: 380px;
  }
}

@media (max-width: 768px) {
  .performance-charts-grid .chart-container {
    height: 350px;
    padding: 15px;
  }
}

@media (max-width: 576px) {
  .performance-charts-grid .chart-container {
    padding: 15px;
    height: 320px;
  }
  .performance-charts-grid {
    padding: 0 5px;
  }
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-performance-risk-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-performance-risk-styles';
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

const stackedBarOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { legend: { display: true, position: 'bottom' } },
  scales: {
    x: { stacked: true, grid: { display: false }, ticks: { font: { size: 10 } } },
    y: {
      stacked: true,
      beginAtZero: true,
      grid: { drawBorder: false },
      ticks: { precision: 0 }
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

const staticRadarOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  scales: { r: { beginAtZero: true, max: 100, ticks: { stepSize: 20 } } }
};

const formatSectorName = (raw) => {
  if (!raw) return 'Other';
  return raw
    .toString()
    .split(',')[0]
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const extractSmeGrowthPct = (sme) => {
  const fin = sme.profile?.financialOverview || {};
  const curr = parseAmountToNumber(fin.incomeTurnoverCurrent);
  const prev = parseAmountToNumber(fin.incomeTurnoverPrevious);
  if (curr > 0 && prev > 0) {
    return Math.round(((curr - prev) / prev) * 100 * 10) / 10;
  }

  for (const deal of sme.deals || []) {
    const rawGrowth = deal.raw?.revenueGrowth;
    if (rawGrowth !== undefined && rawGrowth !== null && rawGrowth !== '' && String(rawGrowth).toLowerCase() !== 'pending') {
      const parsed = parseFloat(String(rawGrowth).replace(/[^0-9.-]/g, ''));
      if (Number.isFinite(parsed)) return Math.round(parsed * 10) / 10;
    }
  }
  return null;
};

const extractSmeJobs = (sme) => {
  const gp = sme.profile?.growthPotential || {};
  const impact = sme.profile?.impactMeasurement || {};
  const ownership = sme.profile?.ownershipManagement || {};
  const entity = sme.profile?.entityOverview || {};
  const brand = sme.profile?.brandAssets || {};

  const directNew = parseInt(gp.employmentIncreaseDirect, 10) || 0;
  const indirectNew = parseInt(gp.employmentIncreaseIndirect, 10) || 0;
  const impactCreated = parseInt(impact.jobsCreated, 10) || 0;
  const newJobs = directNew + indirectNew > 0 ? directNew + indirectNew : impactCreated;

  const perm = parseInt(ownership.permanentEmployees, 10) || 0;
  const contract = parseInt(ownership.contractEmployees, 10) || 0;
  const temp = parseInt(ownership.temporaryEmployees, 10) || 0;
  const intern = parseInt(ownership.internshipEmployees, 10) || 0;
  const breakdownStaff = perm + contract + temp + intern;
  const entityStaff = parseInt(entity.employeeCount, 10) || parseInt(brand.paidStaffCount, 10) || 0;
  const retainedJobs = breakdownStaff > 0 ? breakdownStaff : entityStaff;

  return { newJobs, retainedJobs };
};

const PerformanceRiskDashboard = ({ openPopup }) => {
  const {
    loading,
    closedDeals,
    uniqueClosedSMEs,
    financialYearStartMonth,
    activeFyStartYear,
    isKpiVisible,
    getCustomKpisForSection,
    setActiveSectionId
  } = useInvestorPortfolio();

  const [activeMainTab, setActiveMainTab] = useState('performance');

  useEffect(() => {
    setActiveSectionId(activeMainTab === 'esg' ? 'esg' : 'performance');
  }, [activeMainTab, setActiveSectionId]);

  const quarterLabels = useMemo(
    () => getFinancialQuarterLabels(financialYearStartMonth, activeFyStartYear),
    [financialYearStartMonth, activeFyStartYear]
  );

  const metrics = useMemo(() => {
    const totalDeals = closedDeals.length;
    const totalSMEs = uniqueClosedSMEs.length;

    // 1. Default / Non-performing Ratio per financial-year quarter
    const qDealCounts = [0, 0, 0, 0];
    const qDefaultCounts = [0, 0, 0, 0];
    let totalFlaggedDeals = 0;

    closedDeals.forEach((deal) => {
      const refDate = deal.approvalDate || deal.updatedDate || deal.createdDate;
      const hasDefault =
        (deal.defaultFlags && deal.defaultFlags.length > 0) ||
        ['default', 'defaulted', 'overdue', 'non-performing'].includes(
          String(deal.repaymentDoc?.status || '').toLowerCase().trim()
        );
      if (hasDefault) totalFlaggedDeals += 1;

      if (refDate) {
        const q = getQuarterFromDate(refDate, financialYearStartMonth);
        qDealCounts[q] += 1;
        if (hasDefault) qDefaultCounts[q] += 1;
      }
    });

    const defaultRatesByQuarter = qDealCounts.map((count, i) =>
      count > 0 ? Math.round((qDefaultCounts[i] / count) * 100 * 10) / 10 : 0
    );
    const overallDefaultRate =
      totalDeals > 0 ? Math.round((totalFlaggedDeals / totalDeals) * 100 * 10) / 10 : null;

    // 2. SME Growth Index (YoY turnover growth or recorded deal revenueGrowth)
    const smeGrowthEntries = [];
    const qGrowthBuckets = [[], [], [], []];

    uniqueClosedSMEs.forEach((sme) => {
      const g = extractSmeGrowthPct(sme);
      if (g !== null) {
        smeGrowthEntries.push({ smeName: sme.smeName, growth: g });
        const firstDeal = sme.deals?.[0];
        const refDate = firstDeal?.approvalDate || firstDeal?.updatedDate || firstDeal?.createdDate;
        if (refDate) {
          const q = getQuarterFromDate(refDate, financialYearStartMonth);
          qGrowthBuckets[q].push(g);
        }
      }
    });

    const hasDatedQuarterlyGrowth = qGrowthBuckets.some((b) => b.length > 0);
    let growthLabels = [];
    let growthValues = [];
    if (smeGrowthEntries.length > 0) {
      if (hasDatedQuarterlyGrowth && smeGrowthEntries.length > 3) {
        growthLabels = quarterLabels;
        growthValues = qGrowthBuckets.map((b) =>
          b.length > 0 ? Math.round((b.reduce((a, v) => a + v, 0) / b.length) * 10) / 10 : 0
        );
      } else {
        growthLabels = smeGrowthEntries.map((e) =>
          e.smeName.length > 16 ? e.smeName.substring(0, 16) + '...' : e.smeName
        );
        growthValues = smeGrowthEntries.map((e) => e.growth);
      }
    }

    // 3. Job Creation / Retention by Sector
    const jobsBySector = {};
    let totalNewJobs = 0;
    let totalRetainedJobs = 0;

    uniqueClosedSMEs.forEach((sme) => {
      const { newJobs, retainedJobs } = extractSmeJobs(sme);
      if (newJobs === 0 && retainedJobs === 0) return;

      const rawSec =
        (Array.isArray(sme.profile?.entityOverview?.economicSectors)
          ? sme.profile.entityOverview.economicSectors[0]
          : sme.profile?.entityOverview?.economicSectors) ||
        sme.deals?.[0]?.raw?.sector ||
        'Other';
      const sector = formatSectorName(rawSec);

      if (!jobsBySector[sector]) {
        jobsBySector[sector] = { newJobs: 0, retainedJobs: 0 };
      }
      jobsBySector[sector].newJobs += newJobs;
      jobsBySector[sector].retainedJobs += retainedJobs;
      totalNewJobs += newJobs;
      totalRetainedJobs += retainedJobs;
    });

    const jobSectors = Object.keys(jobsBySector).sort(
      (a, b) =>
        jobsBySector[b].newJobs +
        jobsBySector[b].retainedJobs -
        (jobsBySector[a].newJobs + jobsBySector[a].retainedJobs)
    );

    // 4. SME Graduation Rate (to 80+ BIG Score)
    const scoredSMEs = uniqueClosedSMEs.filter((s) => s.scores.bigScore !== null);
    const qScoredCounts = [0, 0, 0, 0];
    const qGraduatedCounts = [0, 0, 0, 0];
    let totalGraduated = 0;

    scoredSMEs.forEach((sme) => {
      const isGrad = sme.scores.bigScore >= 80;
      if (isGrad) totalGraduated += 1;
      const firstDeal = sme.deals?.[0];
      const refDate = firstDeal?.approvalDate || firstDeal?.updatedDate || firstDeal?.createdDate;
      if (refDate) {
        const q = getQuarterFromDate(refDate, financialYearStartMonth);
        qScoredCounts[q] += 1;
        if (isGrad) qGraduatedCounts[q] += 1;
      }
    });

    const graduationByQuarter = qScoredCounts.map((cnt, i) =>
      cnt > 0 ? Math.round((qGraduatedCounts[i] / cnt) * 100) : 0
    );
    const overallGraduationRate =
      scoredSMEs.length > 0 ? Math.round((totalGraduated / scoredSMEs.length) * 100) : null;

    // 5. Diversity & Inclusion Score (% of closed-deal SMEs across 4 dimensions)
    let womenCount = 0;
    let youthCount = 0;
    let ruralCount = 0;
    let blackCount = 0;

    uniqueClosedSMEs.forEach((sme) => {
      const ownership = sme.profile?.ownershipManagement || {};
      const social = sme.profile?.socialImpact || {};
      const entity = sme.profile?.entityOverview || {};
      const contact = sme.profile?.contactDetails || {};
      const brand = sme.profile?.brandAssets || {};
      const shareholders = Array.isArray(ownership.shareholders) ? ownership.shareholders : [];

      let highestShareholder = null;
      let highestPct = -1;
      shareholders.forEach((sh) => {
        const pct = parseFloat(sh.shareholding || sh.percentage || 0) || 0;
        if (pct > highestPct) {
          highestPct = pct;
          highestShareholder = sh;
        }
      });

      const femalePct = parseFloat(ownership.femaleOwnership || social.womenOwnership || 0) || 0;
      const youthPct = parseFloat(ownership.youthOwnership || social.youthOwnership || 0) || 0;
      const blackPct = parseFloat(ownership.blackOwnership || social.blackOwnership || 0) || 0;

      if (
        femalePct >= 50 ||
        String(highestShareholder?.gender || '').toLowerCase() === 'female'
      ) {
        womenCount += 1;
      }
      if (
        youthPct >= 50 ||
        highestShareholder?.isYouth === true ||
        String(highestShareholder?.youth || '').toLowerCase() === 'yes'
      ) {
        youthCount += 1;
      }
      if (
        blackPct >= 50 ||
        String(highestShareholder?.race || '').toLowerCase().includes('black')
      ) {
        blackCount += 1;
      }

      const locBlob = [
        entity.location,
        entity.locationType,
        entity.areaType,
        contact.physicalAddress,
        brand.geographicReach,
        brand.communitiesServed,
        ...(Array.isArray(brand.targetBeneficiaryGroups) ? brand.targetBeneficiaryGroups : [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (locBlob.includes('rural') || locBlob.includes('township') || locBlob.includes('peri-urban') || locBlob.includes('village')) {
        ruralCount += 1;
      }
    });

    const diversityActual =
      totalSMEs > 0
        ? [
            Math.round((womenCount / totalSMEs) * 100),
            Math.round((youthCount / totalSMEs) * 100),
            Math.round((ruralCount / totalSMEs) * 100),
            Math.round((blackCount / totalSMEs) * 100)
          ]
        : null;

    return {
      totalDeals,
      totalSMEs,
      defaults: {
        hasData: totalDeals > 0,
        overallRate: overallDefaultRate,
        totalFlaggedDeals,
        quarterlyRates: defaultRatesByQuarter
      },
      growth: {
        hasData: smeGrowthEntries.length > 0,
        labels: growthLabels,
        values: growthValues,
        entries: smeGrowthEntries
      },
      jobs: {
        hasData: jobSectors.length > 0,
        sectors: jobSectors,
        newJobsValues: jobSectors.map((s) => jobsBySector[s].newJobs),
        retainedJobsValues: jobSectors.map((s) => jobsBySector[s].retainedJobs),
        totalNewJobs,
        totalRetainedJobs
      },
      graduation: {
        hasData: scoredSMEs.length > 0,
        overallRate: overallGraduationRate,
        totalGraduated,
        totalScored: scoredSMEs.length,
        quarterlyRates: graduationByQuarter
      },
      diversity: {
        hasData: totalSMEs > 0,
        labels: ['Women-led', 'Youth-led', 'Rural / Township', 'Black-owned'],
        actual: diversityActual,
        counts: [womenCount, youthCount, ruralCount, blackCount],
        target: [35, 25, 40, 70]
      }
    };
  }, [closedDeals, uniqueClosedSMEs, financialYearStartMonth, quarterLabels]);

  const generateBarData = (labels, data, label, colorIndex) => ({
    labels,
    datasets: [{ label, data, backgroundColor: brownShades[colorIndex % brownShades.length] }]
  });

  const generateStackedBarData = (labels, datasets) => ({
    labels,
    datasets: datasets.map((ds, i) => ({
      label: ds.label,
      data: ds.values,
      backgroundColor: brownShades[i % brownShades.length]
    }))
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

  const generateRadarData = (labels, actualData, targetData) => ({
    labels,
    datasets: [
      {
        label: 'Actual (%)',
        data: actualData,
        backgroundColor: 'rgba(94, 63, 38, 0.2)',
        borderColor: brownShades[0],
        pointBackgroundColor: brownShades[0],
        borderWidth: 2
      },
      {
        label: 'Target (%)',
        data: targetData,
        backgroundColor: 'rgba(125, 90, 54, 0.2)',
        borderColor: brownShades[1],
        pointBackgroundColor: brownShades[1],
        borderWidth: 2
      }
    ]
  });

  // 1. Default / Non-performing Ratio Card
  const DefaultRatioCard = () => {
    const { hasData, overallRate, totalFlaggedDeals, quarterlyRates } = metrics.defaults;
    const data = generateBarData(quarterLabels, quarterlyRates, '% Defaults', 0);

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>Default / Non-performing Ratio</h3>
          <div className="popup-description">
            Percentage of closed deals with repayment default flags by financial-year quarter
          </div>
          {hasData ? (
            <>
              <div className="popup-chart"><Bar data={data} options={staticBarOptions} /></div>
              <div className="popup-details">
                {quarterLabels.map((label, idx) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">{quarterlyRates[idx]}%</span>
                  </div>
                ))}
                <div className="detail-item">
                  <span className="detail-label">Overall Default Ratio:</span>
                  <span className="detail-value">
                    {overallRate}% ({totalFlaggedDeals} of {metrics.totalDeals} closed deals)
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="perf-empty-state">No closed deals in your portfolio yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">Default / Non-performing Ratio</h3>
          <KpiCardMenu
            kpiId="performance.defaultRatio"
            title="Default / Non-performing Ratio"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-title-fixed">Default rates per quarter (%)</div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Bar data={data} options={staticBarOptions} />
            </div>
          ) : (
            <div className="perf-empty-state">No closed deals yet</div>
          )}
        </div>
      </div>
    );
  };

  // 2. SME Growth Index Card
  const SMEGrowthCard = () => {
    const { hasData, labels, values, entries } = metrics.growth;
    const data = generateLineData(labels, [
      { label: 'Revenue Growth (%)', values },
      { label: 'Benchmark (8%)', values: Array(labels.length).fill(8) }
    ]);

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>SME Growth Index</h3>
          <div className="popup-description">
            Year-over-year revenue growth across closed-deal SMEs vs 8% benchmark
          </div>
          {hasData ? (
            <>
              <div className="popup-chart"><Line data={data} options={staticLineOptions} /></div>
              <div className="popup-details">
                {entries.map((e, idx) => (
                  <div key={`${e.smeName}-${idx}`} className="detail-item">
                    <span className="detail-label">{e.smeName}:</span>
                    <span className="detail-value">{e.growth}%</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="perf-empty-state">
              Revenue growth data not yet recorded in closed-deal SME financial profiles
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">SME Growth Index</h3>
          <KpiCardMenu
            kpiId="performance.smeGrowth"
            title="SME Growth Index"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-title-fixed">Revenue growth vs benchmark (%)</div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Line data={data} options={staticLineOptions} />
            </div>
          ) : (
            <div className="perf-empty-state">Revenue growth data not yet available in profiles</div>
          )}
        </div>
      </div>
    );
  };

  // 3. Job Creation / Retention Card
  const JobCreationCard = () => {
    const { hasData, sectors, newJobsValues, retainedJobsValues, totalNewJobs, totalRetainedJobs } = metrics.jobs;
    const data = generateStackedBarData(sectors, [
      { label: 'New / Projected Jobs', values: newJobsValues },
      { label: 'Existing / Retained Jobs', values: retainedJobsValues }
    ]);

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>Job Creation / Retention</h3>
          <div className="popup-description">
            Jobs created and retained across closed-deal SMEs by economic sector
          </div>
          {hasData ? (
            <>
              <div className="popup-chart"><Bar data={data} options={stackedBarOptions} /></div>
              <div className="popup-details">
                {sectors.map((sec, idx) => (
                  <div key={sec} className="detail-item">
                    <span className="detail-label">{sec}:</span>
                    <span className="detail-value">
                      New: {newJobsValues[idx]} | Retained: {retainedJobsValues[idx]}
                    </span>
                  </div>
                ))}
                <div className="detail-item">
                  <span className="detail-label">Portfolio Totals:</span>
                  <span className="detail-value">
                    {totalNewJobs} New | {totalRetainedJobs} Retained ({totalNewJobs + totalRetainedJobs} Total)
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="perf-empty-state">Job and headcount data not yet available in SME profiles</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">Job Creation / Retention</h3>
          <KpiCardMenu
            kpiId="performance.jobCreation"
            title="Job Creation / Retention"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-title-fixed">Jobs created and retained by sector</div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Bar data={data} options={stackedBarOptions} />
            </div>
          ) : (
            <div className="perf-empty-state">No job data available yet</div>
          )}
        </div>
      </div>
    );
  };

  // 4. SME Graduation Rate Card
  const GraduationRateCard = () => {
    const { hasData, overallRate, totalGraduated, totalScored, quarterlyRates } = metrics.graduation;
    const data = generateLineData(quarterLabels, [
      { label: 'Graduation Rate (%)', values: quarterlyRates },
      { label: 'Target (25%)', values: Array(quarterLabels.length).fill(25) }
    ]);

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>SME Graduation Rate (to 80+ BIG Score)</h3>
          <div className="popup-description">
            Percentage of evaluated closed-deal SMEs reaching BIG Score ≥ 80%
          </div>
          {hasData ? (
            <>
              <div className="popup-chart"><Line data={data} options={staticLineOptions} /></div>
              <div className="popup-details">
                {quarterLabels.map((label, idx) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">{quarterlyRates[idx]}%</span>
                  </div>
                ))}
                <div className="detail-item">
                  <span className="detail-label">Overall Portfolio Graduation Rate:</span>
                  <span className="detail-value">
                    {overallRate}% ({totalGraduated} of {totalScored} evaluated SMEs)
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="perf-empty-state">No evaluated closed-deal SMEs yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">SME Graduation Rate (to 80+ BIG Score)</h3>
          <KpiCardMenu
            kpiId="performance.graduationRate"
            title="SME Graduation Rate (to 80+ BIG Score)"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-title-fixed">Graduation rate vs target (%)</div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Line data={data} options={staticLineOptions} />
            </div>
          ) : (
            <div className="perf-empty-state">No evaluated SMEs yet</div>
          )}
        </div>
      </div>
    );
  };

  // 5. Diversity & Inclusion Radar Card
  const DiversityRadarCard = () => {
    const { hasData, labels, actual, counts, target } = metrics.diversity;
    const data = hasData ? generateRadarData(labels, actual, target) : null;

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>Diversity & Inclusion Score</h3>
          <div className="popup-description">
            Ownership and geographic inclusion across your closed-deal SMEs
          </div>
          {hasData ? (
            <>
              <div className="popup-chart"><Radar data={data} options={staticRadarOptions} /></div>
              <div className="popup-details">
                {labels.map((label, idx) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">
                      Actual: {actual[idx]}% ({counts[idx]} of {metrics.totalSMEs} SMEs) | Target: {target[idx]}%
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="perf-empty-state">No closed deals in your portfolio yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">Diversity & Inclusion Score</h3>
          <KpiCardMenu
            kpiId="performance.diversityRadar"
            title="Diversity & Inclusion Score"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Radar data={data} options={staticRadarOptions} />
            </div>
          ) : (
            <div className="perf-empty-state">No closed deals yet</div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="performance-risk">
      {/* Main Tabs - Performance Metrics (charts), ESG Impact */}
      <div className="main-tabs-container">
        <button
          className={`main-tab-btn ${activeMainTab === 'performance' ? 'active' : ''}`}
          onClick={() => setActiveMainTab('performance')}
        >
          Performance Metrics
        </button>
        <button
          className={`main-tab-btn ${activeMainTab === 'esg' ? 'active' : ''}`}
          onClick={() => setActiveMainTab('esg')}
        >
          ESG Impact Performance
        </button>
      </div>

      {/* PERFORMANCE METRICS CHARTS */}
      {activeMainTab === 'performance' && (
        loading ? (
          <div className="loading-container">
            <Loader size={48} style={{ color: '#a67c52', animation: 'spin 1s linear infinite' }} />
            <p className="loading-text">Loading performance & risk metrics...</p>
          </div>
        ) : (
          (() => {
            const builtInPerformanceCards = [
              isKpiVisible('performance.defaultRatio') && <DefaultRatioCard key="performance.defaultRatio" />,
              isKpiVisible('performance.smeGrowth') && <SMEGrowthCard key="performance.smeGrowth" />,
              isKpiVisible('performance.jobCreation') && <JobCreationCard key="performance.jobCreation" />,
              isKpiVisible('performance.graduationRate') && <GraduationRateCard key="performance.graduationRate" />,
              isKpiVisible('performance.diversityRadar') && <DiversityRadarCard key="performance.diversityRadar" />
            ].filter(Boolean);
            const customPerformanceKpis = getCustomKpisForSection('performance');

            if (builtInPerformanceCards.length === 0 && customPerformanceKpis.length === 0) {
              return (
                <div className="section-all-hidden-notice">
                  No visible KPIs in Performance Metrics. Use <strong>+ Add KPI</strong> to create a metric or open <strong>Archive</strong> to restore hidden KPIs.
                </div>
              );
            }

            return (
              <div className="performance-charts-grid">
                {builtInPerformanceCards}
                {customPerformanceKpis.map((kpi) => (
                  <CustomKpiCard key={kpi.id} kpi={kpi} openPopup={openPopup} />
                ))}
              </div>
            );
          })()
        )
      )}

      {/* ESG IMPACT PERFORMANCE SUB-TAB */}
      {activeMainTab === 'esg' && <ESGImpactPerformance openPopup={openPopup} />}
    </div>
  );
};

export default PerformanceRiskDashboard;
