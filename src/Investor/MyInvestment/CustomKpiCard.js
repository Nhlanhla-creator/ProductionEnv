import React, { useState, useMemo } from 'react';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { FiEdit } from 'react-icons/fi';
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
  parseAmountToNumber,
  getFinancialQuarterLabels,
  getQuarterFromDate
} from '../../hooks/useInvestorPortfolioData';
import KpiCardMenu from './KpiCardMenu';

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

const brownShades = [
  '#5e3f26', '#7d5a36', '#9c7c54', '#b8a082',
  '#3f2a18', '#C19A6B', '#6F4E37', '#A0522D'
];

export const COHORT_METRIC_OPTIONS = [
  { value: 'smeCount', label: 'Portfolio SME Count (#)', unit: '#', defaultAgg: 'sum' },
  { value: 'approvedAmount', label: 'Approved Investment Amount (R)', unit: 'R', defaultAgg: 'sum' },
  { value: 'annualRevenue', label: 'SME Annual Revenue (R)', unit: 'R', defaultAgg: 'avg' },
  { value: 'revenueGrowth', label: 'YoY Revenue Growth (%)', unit: '%', defaultAgg: 'avg' },
  { value: 'headcount', label: 'Employee Headcount (#)', unit: '#', defaultAgg: 'sum' },
  { value: 'newJobs', label: 'New / Projected Jobs (#)', unit: '#', defaultAgg: 'sum' },
  { value: 'bigScore', label: 'BIG Score (%)', unit: '%', defaultAgg: 'avg' },
  { value: 'compliance', label: 'Compliance Score (%)', unit: '%', defaultAgg: 'avg' },
  { value: 'legitimacy', label: 'Legitimacy Score (%)', unit: '%', defaultAgg: 'avg' },
  { value: 'fundability', label: 'Capital Appeal Score (%)', unit: '%', defaultAgg: 'avg' },
  { value: 'governance', label: 'Governance Score (%)', unit: '%', defaultAgg: 'avg' },
  { value: 'leadership', label: 'Leadership Score (%)', unit: '%', defaultAgg: 'avg' },
  { value: 'daysToFund', label: 'Time to Fund (Days)', unit: 'days', defaultAgg: 'avg' },
  { value: 'coFunders', label: 'Co-Funders Count (#)', unit: '#', defaultAgg: 'avg' },
  { value: 'exitMultiple', label: 'Exit Multiple / ROI (x)', unit: 'x', defaultAgg: 'avg' }
];

export const COHORT_GROUPING_OPTIONS = [
  { value: 'perSme', label: 'By Portfolio SME' },
  { value: 'bySector', label: 'By Industry / Sector' },
  { value: 'byProvince', label: 'By Geography / Province' },
  { value: 'byLifecycle', label: 'By Lifecycle Stage' },
  { value: 'byEntitySize', label: 'By Business Size (Micro–Large)' },
  { value: 'byInstrument', label: 'By Funding Instrument' },
  { value: 'byStatus', label: 'By Investment Status (Active vs Exited)' },
  { value: 'byQuarter', label: 'By Financial-Year Quarter (Q1–Q4)' },
  { value: 'overall', label: 'Overall Portfolio Summary (Single KPI Value)' }
];

export const formatKpiValue = (val, unit = '#') => {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  if (unit === '%') return `${Math.round(val * 10) / 10}%`;
  if (unit === 'x') return `${(Math.round(val * 10) / 10).toFixed(1)}x`;
  if (unit === 'days') return `${Math.round(val)} days`;
  if (unit === 'months') return `${Math.round(val)} mo`;
  if (unit === 'Rm') return `R ${(Math.round(val * 100) / 100).toLocaleString()}M`;
  if (unit === 'R') {
    if (Math.abs(val) >= 1_000_000) return `R ${(val / 1_000_000).toFixed(2)}M`;
    if (Math.abs(val) >= 1_000) return `R ${Math.round(val).toLocaleString()}`;
    return `R ${Math.round(val)}`;
  }
  return `${Math.round(val * 10) / 10}`;
};

const cleanLabel = (raw, fallback = 'Unspecified') => {
  if (!raw) return fallback;
  return raw
    .toString()
    .split(',')[0]
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase()) || fallback;
};

const extractSmeMetricValue = (sme, metricKey) => {
  const fin = sme.profile?.financialOverview || {};
  const entity = sme.profile?.entityOverview || {};
  const ownership = sme.profile?.ownershipManagement || {};
  const gp = sme.profile?.growthPotential || {};
  const impact = sme.profile?.impactMeasurement || {};
  const brand = sme.profile?.brandAssets || {};

  switch (metricKey) {
    case 'smeCount':
      return 1;
    case 'approvedAmount':
      return sme.totalApprovedAmount > 0 ? sme.totalApprovedAmount : null;
    case 'annualRevenue': {
      const rev =
        parseAmountToNumber(fin.annualRevenue) ||
        parseAmountToNumber(fin.incomeTurnoverCurrent);
      return rev > 0 ? rev : null;
    }
    case 'revenueGrowth': {
      const curr = parseAmountToNumber(fin.incomeTurnoverCurrent);
      const prev = parseAmountToNumber(fin.incomeTurnoverPrevious);
      if (curr > 0 && prev > 0) return Math.round(((curr - prev) / prev) * 100 * 10) / 10;
      for (const d of sme.deals || []) {
        const rg = d.raw?.revenueGrowth;
        if (rg && String(rg).toLowerCase() !== 'pending') {
          const n = parseFloat(String(rg).replace(/[^0-9.-]/g, ''));
          if (Number.isFinite(n)) return n;
        }
      }
      return null;
    }
    case 'headcount': {
      const perm = parseInt(ownership.permanentEmployees, 10) || 0;
      const contract = parseInt(ownership.contractEmployees, 10) || 0;
      const temp = parseInt(ownership.temporaryEmployees, 10) || 0;
      const intern = parseInt(ownership.internshipEmployees, 10) || 0;
      const totalStaff = perm + contract + temp + intern;
      if (totalStaff > 0) return totalStaff;
      const emp = parseInt(entity.employeeCount, 10) || parseInt(brand.paidStaffCount, 10) || 0;
      return emp > 0 ? emp : null;
    }
    case 'newJobs': {
      const d = parseInt(gp.employmentIncreaseDirect, 10) || 0;
      const ind = parseInt(gp.employmentIncreaseIndirect, 10) || 0;
      const imp = parseInt(impact.jobsCreated, 10) || 0;
      const jobs = d + ind > 0 ? d + ind : imp;
      return jobs > 0 ? jobs : null;
    }
    case 'bigScore':
      return sme.scores?.bigScore ?? null;
    case 'compliance':
      return sme.scores?.compliance ?? null;
    case 'legitimacy':
      return sme.scores?.legitimacy ?? null;
    case 'fundability':
      return sme.scores?.fundability ?? null;
    case 'governance':
      return sme.scores?.governance ?? null;
    case 'leadership':
      return sme.scores?.leadership ?? null;
    case 'daysToFund': {
      const validDays = (sme.deals || []).map((d) => d.daysToFund).filter((d) => d !== null);
      if (validDays.length === 0) return null;
      return Math.round(validDays.reduce((a, b) => a + b, 0) / validDays.length);
    }
    case 'coFunders':
      return sme.coFunderCount || 1;
    case 'exitMultiple': {
      for (const d of sme.deals || []) {
        const em = d.raw?.exitMultiple ?? d.raw?.fundingDetails?.exitMultiple;
        if (em) {
          const parsed = parseFloat(String(em).replace(/[^0-9.]/g, ''));
          if (Number.isFinite(parsed) && parsed > 0) return parsed;
        }
        const roi = d.raw?.roi;
        if (roi && String(roi).toLowerCase() !== 'pending') {
          const str = String(roi).trim().toLowerCase();
          if (str.endsWith('x')) {
            const m = parseFloat(str.replace(/[^0-9.]/g, ''));
            if (Number.isFinite(m) && m > 0) return m;
          }
          const pct = parseFloat(str.replace(/[^0-9.-]/g, ''));
          if (Number.isFinite(pct) && 1 + pct / 100 > 0) {
            return Math.round((1 + pct / 100) * 10) / 10;
          }
        }
      }
      return null;
    }
    default:
      return null;
  }
};

const getGroupKeyForSme = (sme, grouping) => {
  const entity = sme.profile?.entityOverview || {};
  const firstDeal = sme.deals?.[0];

  switch (grouping) {
    case 'perSme':
      return sme.smeName || 'Unnamed SME';
    case 'bySector': {
      const sec = Array.isArray(entity.economicSectors)
        ? entity.economicSectors[0]
        : entity.economicSectors || firstDeal?.raw?.sector;
      return cleanLabel(sec, 'Other');
    }
    case 'byProvince': {
      const prov =
        entity.province ||
        (Array.isArray(entity.operatingProvinces) ? entity.operatingProvinces[0] : entity.operatingProvinces) ||
        entity.location ||
        firstDeal?.raw?.location;
      return cleanLabel(prov, 'Unspecified');
    }
    case 'byLifecycle':
      return cleanLabel(entity.operationStage || firstDeal?.raw?.stage, 'Unspecified');
    case 'byEntitySize':
      return sme.entitySize || 'Unspecified';
    case 'byInstrument': {
      const inst =
        firstDeal?.investmentType ||
        sme.profile?.useOfFunds?.fundingInstruments?.[0];
      return cleanLabel(inst, 'Unspecified');
    }
    case 'byStatus':
      return (sme.deals || []).some((d) => d.isExited || d.hasCompletedRepayment)
        ? 'Exited / Repaid'
        : 'Active Investment';
    default:
      return 'Portfolio';
  }
};

const aggregateValues = (arr, aggType = 'avg') => {
  if (!arr || arr.length === 0) return null;
  if (aggType === 'sum') return Math.round(arr.reduce((a, b) => a + b, 0) * 100) / 100;
  if (aggType === 'max') return Math.max(...arr);
  if (aggType === 'min') return Math.min(...arr);
  return Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;
};

export function computeCustomKpiSeries(kpi, portfolioCtx) {
  const {
    uniqueClosedSMEs = [],
    closedDeals = [],
    financialYearStartMonth = 6,
    activeFyStartYear
  } = portfolioCtx || {};

  if (kpi.sourceType === 'manual') {
    const entries = Array.isArray(kpi.manualEntries) ? kpi.manualEntries : [];
    const labels = entries.map((e) => e.label || 'Item');
    const values = entries.map((e) => parseFloat(e.value) || 0);
    const hasNonZero = values.some((v) => v !== 0) || entries.length > 0;
    const summaryVal =
      values.length > 0
        ? aggregateValues(values, kpi.aggregation || 'avg')
        : null;
    return {
      hasData: hasNonZero && labels.length > 0,
      labels,
      values,
      summaryValue: summaryVal,
      unit: kpi.unit || '#',
      emptyMessage: 'No manual figures entered yet'
    };
  }

  // Live Cohort Data computation
  const metricOpt = COHORT_METRIC_OPTIONS.find((m) => m.value === kpi.metric) || COHORT_METRIC_OPTIONS[0];
  const unit = kpi.unit || metricOpt.unit;
  const agg = kpi.metric === 'smeCount' ? 'sum' : kpi.aggregation || metricOpt.defaultAgg;
  const grouping = kpi.grouping || 'perSme';

  if (uniqueClosedSMEs.length === 0) {
    return {
      hasData: false,
      labels: [],
      values: [],
      summaryValue: null,
      unit,
      emptyMessage: 'No closed deals in your portfolio yet'
    };
  }

  if (grouping === 'overall') {
    const vals = uniqueClosedSMEs
      .map((sme) => extractSmeMetricValue(sme, kpi.metric))
      .filter((v) => v !== null && Number.isFinite(v));
    const summaryVal = aggregateValues(vals, agg);
    return {
      hasData: summaryVal !== null,
      labels: [kpi.title || metricOpt.label],
      values: summaryVal !== null ? [summaryVal] : [],
      summaryValue: summaryVal,
      unit,
      emptyMessage: `No ${metricOpt.label.toLowerCase()} recorded in closed-deal profiles yet`
    };
  }

  if (grouping === 'byQuarter') {
    const qLabels = getFinancialQuarterLabels(financialYearStartMonth, activeFyStartYear);
    const qBuckets = [[], [], [], []];

    if (kpi.metric === 'approvedAmount' || kpi.metric === 'daysToFund') {
      closedDeals.forEach((deal) => {
        const refDate = deal.approvalDate || deal.updatedDate || deal.createdDate;
        if (!refDate) return;
        const q = getQuarterFromDate(refDate, financialYearStartMonth);
        const val = kpi.metric === 'approvedAmount' ? deal.approvedAmount : deal.daysToFund;
        if (val !== null && val > 0) qBuckets[q].push(val);
      });
    } else {
      uniqueClosedSMEs.forEach((sme) => {
        const firstDeal = sme.deals?.[0];
        const refDate = firstDeal?.approvalDate || firstDeal?.updatedDate || firstDeal?.createdDate;
        if (!refDate) return;
        const q = getQuarterFromDate(refDate, financialYearStartMonth);
        const val = extractSmeMetricValue(sme, kpi.metric);
        if (val !== null) qBuckets[q].push(val);
      });
    }

    const hasAny = qBuckets.some((b) => b.length > 0);
    const values = qBuckets.map((b) => (b.length > 0 ? aggregateValues(b, agg) : 0));
    const allVals = qBuckets.flat();
    return {
      hasData: hasAny,
      labels: qLabels,
      values,
      summaryValue: aggregateValues(allVals, agg),
      unit,
      emptyMessage: `No timestamped ${metricOpt.label.toLowerCase()} recorded yet`
    };
  }

  // Group across uniqueClosedSMEs
  const bucketMap = {};
  uniqueClosedSMEs.forEach((sme) => {
    const val = extractSmeMetricValue(sme, kpi.metric);
    if (val === null) return;
    const key = getGroupKeyForSme(sme, grouping);
    if (!bucketMap[key]) bucketMap[key] = [];
    bucketMap[key].push(val);
  });

  const entries = Object.entries(bucketMap)
    .map(([label, arr]) => ({ label, value: aggregateValues(arr, agg) }))
    .filter((e) => e.value !== null)
    .sort((a, b) => b.value - a.value);

  const allFlat = Object.values(bucketMap).flat();

  return {
    hasData: entries.length > 0,
    labels: entries.map((e) => e.label),
    values: entries.map((e) => e.value),
    summaryValue: aggregateValues(allFlat, agg),
    unit,
    emptyMessage: `No ${metricOpt.label.toLowerCase()} recorded in closed-deal profiles yet`
  };
}

export function renderCustomKpiInfoPopup(kpi, series) {
  const targetNum =
    kpi.targetValue !== '' && kpi.targetValue !== null && kpi.targetValue !== undefined
      ? parseFloat(kpi.targetValue)
      : null;

  return (
    <div className="popup-content">
      <h3>{kpi.title}</h3>
      <div className="popup-description">
        {kpi.subtitle ||
          (kpi.sourceType === 'manual'
            ? 'Custom investor metric (manual entries)'
            : 'Live metric computed automatically from your closed-deal portfolio')}
      </div>
      {series.hasData ? (
        <div className="popup-details">
          {series.labels.map((label, idx) => (
            <div key={`${label}-${idx}`} className="detail-item">
              <span className="detail-label">{label}:</span>
              <span className="detail-value">{formatKpiValue(series.values[idx], series.unit)}</span>
            </div>
          ))}
          {series.summaryValue !== null && series.labels.length > 1 && (
            <div className="detail-item">
              <span className="detail-label">
                Portfolio {kpi.aggregation === 'sum' ? 'Total' : 'Average'}:
              </span>
              <span className="detail-value">{formatKpiValue(series.summaryValue, series.unit)}</span>
            </div>
          )}
          {Number.isFinite(targetNum) && (
            <div className="detail-item">
              <span className="detail-label">Target:</span>
              <span className="detail-value">{formatKpiValue(targetNum, series.unit)}</span>
            </div>
          )}
        </div>
      ) : (
        <div style={{ padding: '24px', textAlign: 'center', color: '#9c7c54', fontStyle: 'italic' }}>
          {series.emptyMessage}
        </div>
      )}
    </div>
  );
}

const CustomKpiCard = ({ kpi, openPopup }) => {
  const portfolioCtx = useInvestorPortfolio();
  const { updateCustomKpi } = portfolioCtx;

  const [editingManual, setEditingManual] = useState(false);
  const [draftEntries, setDraftEntries] = useState(() => kpi.manualEntries || []);

  const series = useMemo(() => computeCustomKpiSeries(kpi, portfolioCtx), [kpi, portfolioCtx]);

  const targetNum =
    kpi.targetValue !== '' && kpi.targetValue !== null && kpi.targetValue !== undefined
      ? parseFloat(kpi.targetValue)
      : null;
  const hasTarget = Number.isFinite(targetNum);

  const handleOpenInfo = () => {
    if (openPopup) {
      openPopup(renderCustomKpiInfoPopup(kpi, series));
    }
  };

  const handleStartEdit = () => {
    setDraftEntries(
      Array.isArray(kpi.manualEntries)
        ? kpi.manualEntries.map((e) => ({ ...e }))
        : []
    );
    setEditingManual(true);
  };

  const handleSaveManual = () => {
    updateCustomKpi(kpi.id, {
      manualEntries: draftEntries.map((e) => ({
        label: e.label || 'Period',
        value: parseFloat(e.value) || 0
      }))
    });
    setEditingManual(false);
  };

  const chartType = kpi.chartType || 'bar';
  const shortLabels = series.labels.map((l) =>
    l.length > 16 ? `${l.substring(0, 16)}...` : l
  );

  const renderChartBody = () => {
    if (!series.hasData) {
      return (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#9c7c54',
            fontSize: '13px',
            fontStyle: 'italic',
            textAlign: 'center',
            padding: '16px'
          }}
        >
          {series.emptyMessage}
        </div>
      );
    }

    if (chartType === 'gauge') {
      const rawVal = series.summaryValue ?? series.values[0] ?? 0;
      const denom = hasTarget && targetNum > 0 ? targetNum : series.unit === '%' ? 100 : Math.max(rawVal, 1);
      const pct = Math.max(0, Math.min(100, Math.round((rawVal / denom) * 100)));

      return (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '14px'
          }}
        >
          <div style={{ position: 'relative', width: '140px', height: '140px' }}>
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
                strokeDashoffset={377 - (377 * pct) / 100}
                transform="rotate(-90 70 70)"
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center'
              }}
            >
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#5e3f26', lineHeight: 1.1 }}>
                {formatKpiValue(rawVal, series.unit)}
              </div>
            </div>
          </div>
          {hasTarget && (
            <div
              style={{
                fontSize: '13px',
                color: '#7d5a36',
                fontWeight: 500,
                background: '#f8f9fa',
                padding: '6px 12px',
                borderRadius: '6px'
              }}
            >
              Target: {formatKpiValue(targetNum, series.unit)}
            </div>
          )}
        </div>
      );
    }

    if (chartType === 'doughnut') {
      const pieData = {
        labels: shortLabels,
        datasets: [
          {
            data: series.values,
            backgroundColor: shortLabels.map((_, idx) => brownShades[idx % brownShades.length]),
            borderWidth: 2,
            borderColor: '#fff'
          }
        ]
      };
      return (
        <div style={{ flex: 1, position: 'relative', minHeight: '220px' }}>
          <Doughnut
            data={pieData}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              animation: false,
              plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } }
            }}
          />
        </div>
      );
    }

    if (chartType === 'line') {
      const datasets = [
        {
          label: kpi.title,
          data: series.values,
          borderColor: brownShades[0],
          backgroundColor: brownShades[0] + '20',
          borderWidth: 2.5,
          fill: true,
          tension: 0.25,
          pointRadius: 3
        }
      ];
      if (hasTarget) {
        datasets.push({
          label: `Target (${formatKpiValue(targetNum, series.unit)})`,
          data: Array(shortLabels.length).fill(targetNum),
          borderColor: '#4CAF50',
          borderWidth: 2,
          borderDash: [5, 5],
          fill: false,
          pointRadius: 0
        });
      }
      return (
        <div style={{ flex: 1, position: 'relative', minHeight: '220px' }}>
          <Line
            data={{ labels: shortLabels, datasets }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              animation: false,
              plugins: { legend: { display: hasTarget, position: 'bottom' } },
              scales: {
                x: { grid: { display: false }, ticks: { font: { size: 10 } } },
                y: { beginAtZero: true, grid: { drawBorder: false } }
              }
            }}
          />
        </div>
      );
    }

    // Vertical Bar or Horizontal Bar
    const isHorizontal = chartType === 'hbar';
    const barData = {
      labels: shortLabels,
      datasets: [
        {
          label: kpi.title,
          data: series.values,
          backgroundColor: shortLabels.map((_, idx) => brownShades[idx % brownShades.length]),
          borderWidth: 1
        }
      ]
    };

    return (
      <div style={{ flex: 1, position: 'relative', minHeight: '220px' }}>
        <Bar
          data={barData}
          options={{
            indexAxis: isHorizontal ? 'y' : 'x',
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: { legend: { display: false } },
            scales: {
              x: {
                beginAtZero: true,
                grid: { display: isHorizontal },
                ticks: { font: { size: 10 } }
              },
              y: {
                beginAtZero: true,
                grid: { display: !isHorizontal, drawBorder: false },
                ticks: { font: { size: 10 } }
              }
            }
          }}
        />
      </div>
    );
  };

  return (
    <div className="chart-container">
      <div className="chart-header">
        <h3 className="chart-title">{kpi.title}</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {kpi.sourceType === 'manual' && (
            <button
              type="button"
              className="edit-icon-btn"
              onClick={handleStartEdit}
              title="Edit manual figures"
              style={{
                background: 'none',
                border: 'none',
                color: '#7d5a36',
                cursor: 'pointer',
                padding: '6px',
                borderRadius: '6px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <FiEdit size={15} />
            </button>
          )}
          <KpiCardMenu kpiId={kpi.id} title={kpi.title} onInfo={handleOpenInfo} mode="active" />
        </div>
      </div>

      {editingManual ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', flex: 1 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            {draftEntries.map((entry, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: 600, color: '#5e3f26' }}>
                  {entry.label}
                </label>
                <input
                  type="number"
                  step="any"
                  value={entry.value}
                  onChange={(e) => {
                    const next = [...draftEntries];
                    next[idx] = { ...next[idx], value: e.target.value };
                    setDraftEntries(next);
                  }}
                  style={{
                    padding: '6px 8px',
                    border: '1.5px solid #d4bca8',
                    borderRadius: '6px',
                    fontSize: '12px'
                  }}
                />
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
            <button
              type="button"
              onClick={() => setEditingManual(false)}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: 'none',
                background: '#f5f0e1',
                color: '#5e3f26',
                fontWeight: 600,
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveManual}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: 'none',
                background: '#7d5a36',
                color: '#fff',
                fontWeight: 600,
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              Save
            </button>
          </div>
        </div>
      ) : (
        <>
          {kpi.subtitle && <div className="chart-title-fixed">{kpi.subtitle}</div>}
          <div className="chart-area" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            {renderChartBody()}
          </div>
          {chartType !== 'gauge' && hasTarget && series.hasData && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 12px',
                background: '#f8f9fa',
                borderRadius: '6px',
                fontSize: '12px',
                color: '#5e3f26',
                marginTop: '6px'
              }}
            >
              <span style={{ fontWeight: 600 }}>
                {kpi.aggregation === 'sum' ? 'Total' : 'Avg'}:{' '}
                {formatKpiValue(series.summaryValue, series.unit)}
              </span>
              <span style={{ color: '#666' }}>
                Target: {formatKpiValue(targetNum, series.unit)}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default CustomKpiCard;
