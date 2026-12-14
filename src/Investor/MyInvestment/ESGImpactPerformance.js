// tabs/ESGImpactPerformance.js
import React, { useMemo } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Loader } from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';
import KpiCardMenu from './KpiCardMenu';
import CustomKpiCard from './CustomKpiCard';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const styles = `
.esg-impact {
  width: 100%;
}

.esg-impact .loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 16px;
}

.esg-impact .loading-text {
  color: #7d5a50;
  font-size: 16px;
}

.esg-charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 20px;
  padding: 0 10px;
}

.esg-impact .chart-container {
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

.esg-impact .chart-container.full-width {
  grid-column: 1 / -1;
  height: 450px;
}

.esg-impact .chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.esg-impact .chart-title {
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

.esg-impact .breakdown-icon-btn {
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

.esg-impact .breakdown-icon-btn:hover {
  background: #f0f0f0;
}

.esg-impact .chart-title-fixed {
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

.esg-impact .chart-area {
  flex-grow: 1;
  min-height: 240px;
  position: relative;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
}

.esg-empty-chart {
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

.esg-impact .table-container {
  overflow-x: auto;
  margin-top: 10px;
  height: 300px;
}

.esg-impact .data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.esg-impact .data-table th {
  background-color: #f5f5f5;
  color: #5e3f26;
  font-weight: 600;
  padding: 12px;
  text-align: left;
  border-bottom: 2px solid #ede4d8;
}

.esg-impact .data-table td {
  padding: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.esg-impact .data-table tr:hover {
  background-color: #f9f9f9;
}

.esg-impact .empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #9c7c54;
  text-align: center;
  padding: 20px;
  font-style: italic;
  font-size: 13px;
}

.three-column-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin-bottom: 20px;
  padding: 0 10px;
}

@media (max-width: 1200px) {
  .three-column-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 992px) {
  .esg-charts-grid,
  .three-column-grid {
    grid-template-columns: 1fr;
  }
  .esg-impact .chart-container {
    height: 380px;
  }
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-esg-impact-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-esg-impact-styles';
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
    y: { beginAtZero: true, grid: { drawBorder: false }, max: 100 }
  }
};

const staticPieOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: { legend: { position: 'bottom' } }
};

const isAffirmative = (val) => {
  if (!val) return false;
  const s = String(val).toLowerCase().trim();
  return s === 'yes' || s === 'true' || s === 'in place' || s === 'compliant' || (s.length > 3 && s !== 'none' && s !== 'no' && s !== 'n/a');
};

const computeEnvironmentalScore = (profile = {}) => {
  const impact = profile.impactMeasurement || {};
  const gov = profile.governance || {};

  const checks = [];
  if (impact.carbonFootprint) checks.push(80);
  const renew = parseFloat(impact.renewableEnergyUsage);
  if (Number.isFinite(renew) && renew > 0) checks.push(Math.min(100, renew));
  if (impact.wasteReduction) checks.push(80);
  if (isAffirmative(gov.permitsInPlace)) checks.push(85);
  if (isAffirmative(gov.controls)) checks.push(80);
  if (gov.incidents && String(gov.incidents).toLowerCase().trim() === 'none') checks.push(90);

  if (checks.length === 0) return null;
  return Math.round(checks.reduce((a, b) => a + b, 0) / checks.length);
};

const computeSocialScore = (profile = {}) => {
  const impact = profile.impactMeasurement || {};
  const entity = profile.entityOverview || {};
  const ownership = profile.ownershipManagement || {};
  const social = profile.socialImpact || {};
  const gov = profile.governance || {};
  const gp = profile.growthPotential || {};

  const checks = [];

  const jobs =
    (parseInt(impact.jobsCreated, 10) || 0) +
    (parseInt(gp.employmentIncreaseDirect, 10) || 0) +
    (parseInt(entity.employeeCount, 10) || 0) +
    (parseInt(ownership.permanentEmployees, 10) || 0);
  if (jobs > 0) checks.push(Math.min(100, 40 + jobs * 2));

  const shareholders = Array.isArray(ownership.shareholders) ? ownership.shareholders : [];
  const femaleShareholders = shareholders.filter(
    (sh) => String(sh.gender || '').toLowerCase() === 'female'
  );
  const femalePct =
    parseFloat(ownership.femaleOwnership || social.womenOwnership || 0) ||
    (shareholders.length > 0 ? Math.round((femaleShareholders.length / shareholders.length) * 100) : 0);
  if (femalePct > 0) checks.push(Math.min(100, femalePct));

  const hasYouth =
    (parseInt(impact.youthEmployed, 10) || 0) > 0 ||
    shareholders.some((sh) => sh.isYouth === true);
  if (hasYouth) checks.push(80);

  if ((parseInt(impact.trainingHoursProvided, 10) || 0) > 0 || isAffirmative(gov.skillsDevelopment)) {
    checks.push(85);
  }
  if (isAffirmative(gov.healthSafety) || isAffirmative(gov.employmentPractices)) {
    checks.push(85);
  }

  if (checks.length === 0) return null;
  return Math.round(checks.reduce((a, b) => a + b, 0) / checks.length);
};

const computeGovernanceScore = (sme) => {
  const legal = sme.profile?.legalCompliance || {};
  const fin = sme.profile?.financialOverview || {};
  const scores = sme.scores || {};

  const parts = [];
  if (scores.compliance !== null && scores.compliance !== undefined) parts.push(scores.compliance);
  if (scores.governance !== null && scores.governance !== undefined) parts.push(scores.governance);
  if (scores.leadership !== null && scores.leadership !== undefined) parts.push(scores.leadership);
  if (legal.bbbeeLevel && String(legal.bbbeeLevel).toLowerCase() !== 'none') parts.push(80);
  if (isAffirmative(fin.financialsAudited)) parts.push(90);

  if (parts.length === 0) return null;
  return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);
};

const ESGImpactPerformance = ({ openPopup }) => {
  const {
    loading,
    uniqueClosedSMEs,
    isKpiVisible,
    getCustomKpisForSection
  } = useInvestorPortfolio();

  const esgData = useMemo(() => {
    if (uniqueClosedSMEs.length === 0) {
      return {
        hasPortfolio: false,
        hasPillarData: false,
        pillarScores: { environmental: null, social: null, governance: null },
        sdgAlignment: {},
        governanceCompliance: { labels: [], percentages: [], counts: [], total: 0 },
        topContributors: []
      };
    }

    const envScores = [];
    const socScores = [];
    const govScores = [];
    const sdgCounts = {};
    const govBuckets = { Compliant: 0, Partial: 0, 'At Risk': 0 };
    let govRatedCount = 0;
    const contributors = [];

    uniqueClosedSMEs.forEach((sme) => {
      const env = computeEnvironmentalScore(sme.profile);
      const soc = computeSocialScore(sme.profile);
      const gov = computeGovernanceScore(sme);

      if (env !== null) envScores.push(env);
      if (soc !== null) socScores.push(soc);
      if (gov !== null) {
        govScores.push(gov);
        govRatedCount += 1;
        if (gov >= 80) govBuckets.Compliant += 1;
        else if (gov >= 50) govBuckets.Partial += 1;
        else govBuckets['At Risk'] += 1;
      }

      const sdgs =
        sme.profile?.impactMeasurement?.sdgsTargeted ||
        sme.profile?.brandAssets?.focusAreas ||
        [];
      if (Array.isArray(sdgs)) {
        sdgs.filter(Boolean).forEach((sdg) => {
          sdgCounts[sdg] = (sdgCounts[sdg] || 0) + 1;
        });
      }

      const availablePillars = [
        env !== null ? { name: 'Environmental', val: env } : null,
        soc !== null ? { name: 'Social', val: soc } : null,
        gov !== null ? { name: 'Governance', val: gov } : null
      ].filter(Boolean);

      if (availablePillars.length > 0) {
        const overall = Math.round(
          availablePillars.reduce((sum, p) => sum + p.val, 0) / availablePillars.length
        );
        const topPillar = [...availablePillars].sort((a, b) => b.val - a.val)[0];
        contributors.push({
          smeName: sme.smeName,
          pillar: topPillar.name,
          stat: `${topPillar.val}% ${topPillar.name.toLowerCase()} score`,
          overallScore: overall
        });
      }
    });

    const avg = (arr) =>
      arr.length > 0 ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;

    const sdgAlignment = {};
    Object.entries(sdgCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .forEach(([sdg, cnt]) => {
        sdgAlignment[sdg] = Math.round((cnt / uniqueClosedSMEs.length) * 100);
      });

    const nonZeroGov = Object.entries(govBuckets).filter(([, c]) => c > 0);
    const govDistribution = {
      labels: nonZeroGov.map(([l]) => l),
      counts: nonZeroGov.map(([, c]) => c),
      percentages:
        govRatedCount > 0
          ? nonZeroGov.map(([, c]) => Math.round((c / govRatedCount) * 100))
          : [],
      total: govRatedCount
    };

    const topContributors = contributors
      .sort((a, b) => b.overallScore - a.overallScore)
      .slice(0, 5);

    const pillarScores = {
      environmental: avg(envScores),
      social: avg(socScores),
      governance: avg(govScores)
    };

    const hasPillarData =
      pillarScores.environmental !== null ||
      pillarScores.social !== null ||
      pillarScores.governance !== null;

    return {
      hasPortfolio: true,
      hasPillarData,
      pillarScores,
      sdgAlignment,
      governanceCompliance: govDistribution,
      topContributors
    };
  }, [uniqueClosedSMEs]);

  const generateBarData = (labels, data, label, colorIndex) => ({
    labels,
    datasets: [{
      label,
      data,
      backgroundColor: brownShades[colorIndex % brownShades.length]
    }]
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

  const BarChartCard = ({ kpiId, title, chartTitle, labels, values, unit = '', colorIndex = 1, hasData, emptyMessage }) => {
    const data = generateBarData(labels, values, chartTitle, colorIndex);

    const handleEyeClick = () => {
      openPopup(
        <div className="popup-content">
          <h3>{title}</h3>
          <div className="popup-description">{chartTitle}</div>
          {hasData ? (
            <>
              <div className="popup-chart"><Bar data={data} options={staticBarOptions} /></div>
              <div className="popup-details">
                {labels.map((label, index) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">{values[index]}{unit}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="esg-empty-chart">{emptyMessage}</div>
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
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Bar data={data} options={staticBarOptions} />
            </div>
          ) : (
            <div className="esg-empty-chart">{emptyMessage}</div>
          )}
        </div>
      </div>
    );
  };

  const GovernanceComplianceCard = () => {
    const { labels, percentages, counts, total } = esgData.governanceCompliance;
    const hasData = total > 0 && labels.length > 0;
    const chartData = generatePieData(labels, percentages);

    const plugins = [{
      id: 'govPercentText',
      afterDraw: (chart) => {
        const ctx = chart.ctx;
        chart.data.datasets.forEach((dataset, i) => {
          chart.getDatasetMeta(i).data.forEach((arc, index) => {
            const val = dataset.data[index];
            if (!val || val < 5) return;
            const { x, y } = arc.tooltipPosition();
            ctx.save();
            ctx.font = 'bold 13px Arial';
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
      openPopup(
        <div className="popup-content">
          <h3>Governance Compliance Health</h3>
          <div className="popup-description">
            Governance & compliance score distribution across closed-deal SMEs
          </div>
          {hasData ? (
            <>
              <div className="popup-chart">
                <Doughnut data={chartData} options={staticPieOptions} plugins={plugins} />
              </div>
              <div className="popup-details">
                {labels.map((label, idx) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">{counts[idx]} SME(s) ({percentages[idx]}%)</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="esg-empty-chart">No governance evaluations recorded for closed deals yet</div>
          )}
        </div>
      );
    };

    return (
      <div className="chart-container">
        <div className="chart-header">
          <h3 className="chart-title">Governance Compliance Health</h3>
          <KpiCardMenu
            kpiId="esg.governanceHealth"
            title="Governance Compliance Health"
            onInfo={handleEyeClick}
          />
        </div>
        <div className="chart-area">
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Doughnut data={chartData} options={staticPieOptions} plugins={plugins} />
            </div>
          ) : (
            <div className="esg-empty-chart">No governance compliance data yet</div>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="esg-impact">
        <div className="loading-container">
          <Loader size={48} style={{ color: '#a67c52', animation: 'spin 1s linear infinite' }} />
          <p className="loading-text">Loading ESG & impact data...</p>
        </div>
      </div>
    );
  }

  const pillarEntries = [
    ['Environmental', esgData.pillarScores.environmental],
    ['Social', esgData.pillarScores.social],
    ['Governance', esgData.pillarScores.governance]
  ].filter(([, val]) => val !== null);

  const sdgLabels = Object.keys(esgData.sdgAlignment);
  const sdgValues = sdgLabels.map((k) => esgData.sdgAlignment[k]);

  const topRowCards = [
    isKpiVisible('esg.pillarScores') && (
      <BarChartCard
        key="esg.pillarScores"
        kpiId="esg.pillarScores"
        title="ESG Pillar Scores (E, S, G)"
        chartTitle="Portfolio average ESG pillar scores (0-100)"
        labels={pillarEntries.map(([l]) => l)}
        values={pillarEntries.map(([, v]) => v)}
        colorIndex={1}
        hasData={esgData.hasPillarData && pillarEntries.length > 0}
        emptyMessage="No ESG pillar data recorded in closed-deal SME profiles yet"
      />
    ),
    isKpiVisible('esg.sdgAlignment') && (
      <BarChartCard
        key="esg.sdgAlignment"
        kpiId="esg.sdgAlignment"
        title="SDG / Impact Alignment"
        chartTitle="Portfolio alignment with focus areas / SDGs (%)"
        labels={sdgLabels}
        values={sdgValues}
        unit="%"
        colorIndex={2}
        hasData={sdgLabels.length > 0}
        emptyMessage="No SDG or impact focus areas recorded in closed-deal SME profiles yet"
      />
    ),
    isKpiVisible('esg.governanceHealth') && <GovernanceComplianceCard key="esg.governanceHealth" />
  ].filter(Boolean);

  const showTopContributors = isKpiVisible('esg.topContributors');
  const customEsgKpis = getCustomKpisForSection('esg');

  const openTopContributorsInfo = () =>
    openPopup(
      <div className="popup-content">
        <h3>Top 5 ESG Contributors</h3>
        <div className="popup-description">
          Leading closed-deal SMEs across environmental, social, and governance performance
        </div>
        {esgData.topContributors.length > 0 ? (
          <div className="table-container-popup">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SME</th>
                  <th>Primary Pillar</th>
                  <th>Key Metric</th>
                  <th>ESG Score</th>
                </tr>
              </thead>
              <tbody>
                {esgData.topContributors.map((contributor, idx) => (
                  <tr key={idx}>
                    <td>{contributor.smeName}</td>
                    <td>{contributor.pillar}</td>
                    <td>{contributor.stat}</td>
                    <td>{contributor.overallScore}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="esg-empty-chart">
            No ESG contributor data available for closed deals yet
          </div>
        )}
      </div>
    );

  if (topRowCards.length === 0 && !showTopContributors && customEsgKpis.length === 0) {
    return (
      <div className="esg-impact">
        <div className="section-all-hidden-notice">
          No visible KPIs in ESG Impact Performance. Use <strong>+ Add KPI</strong> to create a metric or open <strong>Archive</strong> to restore hidden KPIs.
        </div>
      </div>
    );
  }

  return (
    <div className="esg-impact">
      {topRowCards.length > 0 && (
        <div className="three-column-grid">
          {topRowCards}
        </div>
      )}

      {(showTopContributors || customEsgKpis.length > 0) && (
        <div className="esg-charts-grid">
          {showTopContributors && (
            <div className="chart-container full-width">
              <div className="chart-header">
                <h3 className="chart-title">Top 5 ESG Contributors</h3>
                <KpiCardMenu
                  kpiId="esg.topContributors"
                  title="Top 5 ESG Contributors"
                  onInfo={openTopContributorsInfo}
                />
              </div>
              <div className="table-container">
                {esgData.topContributors.length > 0 ? (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>SME</th>
                        <th>Primary Pillar</th>
                        <th>Key Metric</th>
                        <th>ESG Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {esgData.topContributors.map((contributor, idx) => (
                        <tr key={idx}>
                          <td>{contributor.smeName}</td>
                          <td>{contributor.pillar}</td>
                          <td>{contributor.stat}</td>
                          <td>{contributor.overallScore}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="empty-state">
                    No ESG contribution data available for closed deals yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {customEsgKpis.map((kpi) => (
            <CustomKpiCard key={kpi.id} kpi={kpi} openPopup={openPopup} />
          ))}
        </div>
      )}
    </div>
  );
};

export default ESGImpactPerformance;
