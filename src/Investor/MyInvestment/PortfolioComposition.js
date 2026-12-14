// tabs/PortfolioComposition.js
import React, { useMemo } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Loader } from 'lucide-react';
import KpiCardMenu from './KpiCardMenu';
import CustomKpiCard from './CustomKpiCard';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip as ChartTooltip,
  Legend
} from 'chart.js';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  ChartTooltip,
  Legend
);

const styles = `
.portfolio-composition {
  width: 100%;
}

.composition-charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 20px;
  padding: 0 10px;
}

.composition-charts-grid .chart-container {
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

.composition-charts-grid .chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.composition-charts-grid .chart-title {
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

.composition-charts-grid .breakdown-icon-btn {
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

.composition-charts-grid .breakdown-icon-btn:hover {
  background: #f0f0f0;
}

.composition-charts-grid .chart-area {
  flex-grow: 1;
  min-height: 240px;
  position: relative;
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
}

.composition-empty-state {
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
  .composition-charts-grid {
    grid-template-columns: 1fr;
  }
  .composition-charts-grid .chart-container {
    height: 380px;
  }
}

@media (max-width: 768px) {
  .composition-charts-grid .chart-container {
    height: 350px;
    padding: 15px;
  }
}

@media (max-width: 576px) {
  .composition-charts-grid .chart-container {
    padding: 15px;
    height: 320px;
  }
  .composition-charts-grid {
    padding: 0 5px;
  }
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-portfolio-composition-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-portfolio-composition-styles';
  styleSheet.textContent = styles;
  document.head.appendChild(styleSheet);
}

const brownShades = [
  '#5e3f26', '#7d5a36', '#9c7c54', '#b8a082', '#6F4E37',
  '#C19A6B', '#A0522D', '#8D6E63', '#C4A484', '#5D4037',
  '#B87333', '#D2B48C'
];

const staticPieOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: {
        padding: 15,
        usePointStyle: true,
        pointStyle: 'circle',
        font: { size: 11 }
      }
    }
  }
};

// Normalize sector names (handles plain strings, snake_case keys, and grouped categories)
const mapToSectorGroup = (rawSector) => {
  if (!rawSector) return null;
  const s = rawSector.toString().toLowerCase().replace(/[_-]/g, ' ').trim();
  if (!s) return null;

  if (
    s.includes('bank') || s.includes('financ') || s.includes('insur') ||
    s.includes('consult') || s.includes('market') || s.includes('advertis') ||
    s.includes('human resourc') || s.includes('legal') || s.includes('law') ||
    s.includes('educat') || s.includes('train') || s.includes('property') ||
    s.includes('real estate') || s.includes('generalist') || s === 'sales'
  ) {
    return 'Business, Finance & Consulting';
  }
  if (
    s.includes('tech') || s === 'ict' || s.includes('information technology') ||
    s.includes('telecom') || s.includes('engineer') || s.includes('infrastruct') ||
    s.includes('science') || s.includes('research') || s.includes('software')
  ) {
    return 'Technology & Engineering';
  }
  if (
    s.includes('logist') || s.includes('supply chain') || s.includes('manufactur') ||
    s.includes('construct') || s.includes('transport') || s.includes('mining') ||
    s.includes('energy') || s.includes('oil') || s.includes('gas') ||
    s.includes('utilit') || s.includes('agricult') || s.includes('agri') ||
    s.includes('automotive') || s.includes('retail') || s.includes('wholesale')
  ) {
    return 'Logistics, Manufacturing & Industry';
  }
  if (
    s.includes('creative') || s.includes('design') || s.includes('media') ||
    s.includes('journal') || s.includes('broadcast') || s.includes('sport') ||
    s.includes('recreat') || s.includes('hospitality') || s.includes('tourism') ||
    s.includes('beauty') || s.includes('cosmetic')
  ) {
    return 'Media, Creative & Entertainment';
  }
  if (
    s.includes('health') || s.includes('medic') || s.includes('environ') ||
    s.includes('social') || s.includes('non profit') || s.includes('ngo') ||
    s.includes('government') || s.includes('public sector') || s.includes('safety') ||
    s.includes('security')
  ) {
    return 'Health, Environment & Community';
  }
  return 'Other';
};

const normalizeLifecycleStage = (rawStage) => {
  if (!rawStage) return 'Unspecified';
  const s = rawStage.toString().toLowerCase().trim();
  if (s.includes('startup') || s.includes('seed') || s.includes('early') || s.includes('idea')) return 'Startup';
  if (s.includes('growth')) return 'Growth';
  if (s.includes('scal') || s.includes('expan')) return 'Scaling';
  if (s.includes('turnaround') || s.includes('distress')) return 'Turnaround';
  if (s.includes('mature') || s.includes('establish')) return 'Mature';
  return 'Unspecified';
};

const normalizeProvince = (rawLoc) => {
  if (!rawLoc) return 'Unspecified';
  const p = rawLoc.toString().toLowerCase().replace(/[_-]/g, ' ').trim();
  if (p.includes('gauteng') || p.includes('johannesburg') || p.includes('pretoria')) return 'Gauteng';
  if (p.includes('western cape') || p.includes('cape town')) return 'Western Cape';
  if (p.includes('kwazulu') || p.includes('natal') || p.includes('durban')) return 'KwaZulu-Natal';
  if (p.includes('eastern cape') || p.includes('gqeberha') || p.includes('port elizabeth')) return 'Eastern Cape';
  if (p.includes('limpopo') || p.includes('polokwane')) return 'Limpopo';
  if (p.includes('mpumalanga') || p.includes('mbombela') || p.includes('nelspruit')) return 'Mpumalanga';
  if (p.includes('north west') || p.includes('mahikeng') || p.includes('rustenburg')) return 'North West';
  if (p.includes('free state') || p.includes('freestate') || p.includes('bloemfontein')) return 'Free State';
  if (p.includes('northern cape') || p.includes('kimberley')) return 'Northern Cape';
  return 'Other / Unspecified';
};

const normalizeInstrument = (rawInst) => {
  if (!rawInst) return 'Unspecified';
  const t = rawInst.toString().toLowerCase().trim();
  if (t.includes('equity')) return 'Equity';
  if (t.includes('debt') || t.includes('loan')) return 'Debt';
  if (t.includes('grant')) return 'Grant';
  if (t.includes('convert')) return 'Convertible';
  return 'Other';
};

const buildDistribution = (countsObj) => {
  const nonZero = Object.entries(countsObj).filter(([, count]) => count > 0);
  const total = nonZero.reduce((sum, [, count]) => sum + count, 0);
  if (total === 0) return { labels: [], percentages: [], counts: [], total: 0 };

  return {
    labels: nonZero.map(([label]) => label),
    counts: nonZero.map(([, count]) => count),
    percentages: nonZero.map(([, count]) => Math.round((count / total) * 100)),
    total
  };
};

const PortfolioComposition = ({ openPopup }) => {
  const {
    loading,
    closedDeals,
    uniqueClosedSMEs,
    isKpiVisible,
    getCustomKpisForSection
  } = useInvestorPortfolio();

  const distributions = useMemo(() => {
    const lifecycleCounts = {
      Startup: 0,
      Growth: 0,
      Scaling: 0,
      Turnaround: 0,
      Mature: 0,
      Unspecified: 0
    };

    const industryCounts = {
      'Business, Finance & Consulting': 0,
      'Technology & Engineering': 0,
      'Logistics, Manufacturing & Industry': 0,
      'Media, Creative & Entertainment': 0,
      'Health, Environment & Community': 0,
      Other: 0,
      Unspecified: 0
    };

    const provinceCounts = {
      Gauteng: 0,
      'Western Cape': 0,
      'KwaZulu-Natal': 0,
      'Eastern Cape': 0,
      Limpopo: 0,
      Mpumalanga: 0,
      'North West': 0,
      'Free State': 0,
      'Northern Cape': 0,
      'Other / Unspecified': 0
    };

    const fundingCounts = {
      Equity: 0,
      Debt: 0,
      Grant: 0,
      Convertible: 0,
      Other: 0,
      Unspecified: 0
    };

    const demographicCounts = {
      'Women-led': 0,
      'Youth-led': 0,
      'Black-owned': 0,
      'Other / Unspecified': 0
    };

    uniqueClosedSMEs.forEach((sme) => {
      const entity = sme.profile?.entityOverview || {};
      const ownership = sme.profile?.ownershipManagement || {};
      const social = sme.profile?.socialImpact || {};
      const firstDealRaw = sme.deals?.[0]?.raw || {};

      // 1. Lifecycle stage
      const stageKey = normalizeLifecycleStage(entity.operationStage || firstDealRaw.stage);
      lifecycleCounts[stageKey] = (lifecycleCounts[stageKey] || 0) + 1;

      // 2. Industry / Sector
      const rawSectors = Array.isArray(entity.economicSectors)
        ? entity.economicSectors
        : entity.economicSectors
        ? entity.economicSectors.toString().split(',')
        : firstDealRaw.sector
        ? firstDealRaw.sector.toString().split(',')
        : [];

      const cleanedSectors = rawSectors.map((s) => s.trim()).filter(Boolean);
      if (cleanedSectors.length === 0) {
        industryCounts.Unspecified += 1;
      } else {
        cleanedSectors.forEach((sec) => {
          const group = mapToSectorGroup(sec) || 'Other';
          industryCounts[group] = (industryCounts[group] || 0) + 1;
        });
      }

      // 3. Geography
      const rawProvince =
        entity.province ||
        (Array.isArray(entity.operatingProvinces) ? entity.operatingProvinces[0] : entity.operatingProvinces) ||
        entity.location ||
        firstDealRaw.location;
      const provKey = normalizeProvince(rawProvince);
      provinceCounts[provKey] = (provinceCounts[provKey] || 0) + 1;

      // 4. Demographics / Ownership
      const shareholders = Array.isArray(ownership.shareholders) ? ownership.shareholders : [];
      const femalePct = parseFloat(ownership.femaleOwnership || social.womenOwnership || 0) || 0;
      const blackPct = parseFloat(ownership.blackOwnership || social.blackOwnership || 0) || 0;
      const youthPct = parseFloat(ownership.youthOwnership || social.youthOwnership || 0) || 0;

      let highestShareholder = null;
      let highestPct = -1;
      shareholders.forEach((sh) => {
        const pct = parseFloat(sh.shareholding || sh.percentage || 0) || 0;
        if (pct > highestPct) {
          highestPct = pct;
          highestShareholder = sh;
        }
      });

      const isWomen =
        femalePct >= 50 ||
        (highestShareholder?.gender || '').toString().toLowerCase() === 'female';
      const isYouth =
        youthPct >= 50 ||
        highestShareholder?.isYouth === true ||
        (highestShareholder?.youth || '').toString().toLowerCase() === 'yes';
      const isBlack =
        blackPct >= 50 ||
        (highestShareholder?.race || '').toString().toLowerCase().includes('black');

      let matchedDemo = false;
      if (isWomen) {
        demographicCounts['Women-led'] += 1;
        matchedDemo = true;
      }
      if (isYouth) {
        demographicCounts['Youth-led'] += 1;
        matchedDemo = true;
      }
      if (isBlack) {
        demographicCounts['Black-owned'] += 1;
        matchedDemo = true;
      }
      if (!matchedDemo) {
        demographicCounts['Other / Unspecified'] += 1;
      }
    });

    // 5. Funding Instrument (across closed deals)
    closedDeals.forEach((deal) => {
      const rawInst =
        deal.investmentType ||
        deal.profile?.useOfFunds?.fundingInstruments?.[0] ||
        null;
      const instKey = normalizeInstrument(rawInst);
      fundingCounts[instKey] = (fundingCounts[instKey] || 0) + 1;
    });

    return {
      lifecycle: buildDistribution(lifecycleCounts),
      industry: buildDistribution(industryCounts),
      geography: buildDistribution(provinceCounts),
      funding: buildDistribution(fundingCounts),
      demographic: buildDistribution(demographicCounts)
    };
  }, [closedDeals, uniqueClosedSMEs]);

  const PieChartWithNumbers = ({ kpiId, title, distribution, unitLabel = 'SMEs', startIndex = 0 }) => {
    const { labels, percentages, counts, total } = distribution;
    const hasData = total > 0 && labels.length > 0;

    const chartData = {
      labels,
      datasets: [{
        data: percentages,
        backgroundColor: labels.map((_, index) => brownShades[(startIndex + index) % brownShades.length]),
        borderWidth: 2,
        borderColor: '#fff',
        hoverOffset: 8
      }]
    };

    const plugins = [{
      id: 'slicePercentLabels',
      afterDraw: (chart) => {
        const ctx = chart.ctx;
        chart.data.datasets.forEach((dataset, i) => {
          const meta = chart.getDatasetMeta(i);
          meta.data.forEach((arc, index) => {
            const val = dataset.data[index];
            if (!val || val < 5) return; // Avoid clutter on tiny slices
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
          <h3>{title}</h3>
          <div className="popup-description">
            Breakdown of {title.toLowerCase()} from your closed investment deals
          </div>
          {hasData ? (
            <>
              <div className="popup-chart">
                <Doughnut data={chartData} options={staticPieOptions} plugins={plugins} />
              </div>
              <div className="popup-details">
                {labels.map((label, index) => (
                  <div key={label} className="detail-item">
                    <span className="detail-label">{label}:</span>
                    <span className="detail-value">
                      {counts[index]} {unitLabel} ({percentages[index]}%)
                    </span>
                  </div>
                ))}
                <div className="detail-item">
                  <span className="detail-label">Total Closed-Deal SMEs:</span>
                  <span className="detail-value">{uniqueClosedSMEs.length}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="composition-empty-state">No closed deals in your portfolio yet</div>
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
          {hasData ? (
            <div style={{ flex: 1, position: 'relative' }}>
              <Doughnut data={chartData} options={staticPieOptions} plugins={plugins} />
            </div>
          ) : (
            <div className="composition-empty-state">No closed deals yet</div>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="loading-container">
        <Loader size={48} style={{ color: '#a67c52', animation: 'spin 1s linear infinite' }} />
        <p className="loading-text">Loading portfolio composition...</p>
      </div>
    );
  }

  const customCompositionKpis = getCustomKpisForSection('composition');
  const builtInCards = [
    isKpiVisible('composition.lifecycle') && (
      <PieChartWithNumbers
        key="composition.lifecycle"
        kpiId="composition.lifecycle"
        title="By Lifecycle Stage - Successful Deals"
        distribution={distributions.lifecycle}
        unitLabel="SMEs"
        startIndex={0}
      />
    ),
    isKpiVisible('composition.industry') && (
      <PieChartWithNumbers
        key="composition.industry"
        kpiId="composition.industry"
        title="By Industry / Sector - Successful Deals"
        distribution={distributions.industry}
        unitLabel="sector tags"
        startIndex={3}
      />
    ),
    isKpiVisible('composition.geography') && (
      <PieChartWithNumbers
        key="composition.geography"
        kpiId="composition.geography"
        title="By Geography - Successful Deals"
        distribution={distributions.geography}
        unitLabel="SMEs"
        startIndex={6}
      />
    ),
    isKpiVisible('composition.fundingInstrument') && (
      <PieChartWithNumbers
        key="composition.fundingInstrument"
        kpiId="composition.fundingInstrument"
        title="By Funding Instrument - Successful Deals"
        distribution={distributions.funding}
        unitLabel="deals"
        startIndex={9}
      />
    ),
    isKpiVisible('composition.demographic') && (
      <PieChartWithNumbers
        key="composition.demographic"
        kpiId="composition.demographic"
        title="By Demographic / Ownership - Successful Deals"
        distribution={distributions.demographic}
        unitLabel="SMEs"
        startIndex={2}
      />
    )
  ].filter(Boolean);

  return (
    <div className="portfolio-composition">
      {builtInCards.length === 0 && customCompositionKpis.length === 0 ? (
        <div className="section-all-hidden-notice">
          No visible KPIs in Portfolio Composition. Use <strong>+ Add KPI</strong> to create a metric or open <strong>Archive</strong> to restore hidden KPIs.
        </div>
      ) : (
        <div className="composition-charts-grid">
          {builtInCards}
          {customCompositionKpis.map((kpi) => (
            <CustomKpiCard key={kpi.id} kpi={kpi} openPopup={openPopup} />
          ))}
        </div>
      )}
    </div>
  );
};

export default PortfolioComposition;
