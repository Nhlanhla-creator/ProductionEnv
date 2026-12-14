import React, { useState, useEffect, useMemo } from 'react';
import { FiX, FiPlus, FiTrash2 } from 'react-icons/fi';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';
import {
  getFinancialYearMonths,
  getFinancialQuarterLabels
} from '../../hooks/useInvestorPortfolioData';
import { PORTFOLIO_SECTIONS } from './portfolioKpiCatalog';
import {
  COHORT_METRIC_OPTIONS,
  COHORT_GROUPING_OPTIONS
} from './CustomKpiCard';

const styles = `
.add-kpi-overlay {
  position: fixed;
  inset: 0;
  background: rgba(36, 26, 20, 0.65);
  z-index: 9000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.add-kpi-modal {
  background: #ffffff;
  border-radius: 14px;
  border: 1px solid #d4bca8;
  max-width: 640px;
  width: 100%;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 22px 60px rgba(36, 26, 20, 0.3);
  overflow: hidden;
}

.add-kpi-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 24px;
  background: #faf7f2;
  border-bottom: 1px solid #ede4d8;
}

.add-kpi-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #4a352f;
}

.add-kpi-close {
  background: none;
  border: none;
  color: #7d5a50;
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.add-kpi-close:hover {
  background: #ede4d8;
  color: #4a352f;
}

.add-kpi-body {
  padding: 20px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.add-kpi-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.add-kpi-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.add-kpi-label {
  font-size: 12px;
  font-weight: 600;
  color: #4a352f;
}

.add-kpi-input,
.add-kpi-select {
  padding: 9px 11px;
  border: 1.5px solid #d4bca8;
  border-radius: 8px;
  font-size: 13px;
  color: #3d2a1f;
  background: #ffffff;
  font-family: inherit;
}

.add-kpi-input:focus,
.add-kpi-select:focus {
  outline: none;
  border-color: #7d5a36;
}

.add-kpi-hint {
  font-size: 11px;
  color: #8d6e63;
  margin-top: 2px;
}

.manual-entries-box {
  background: #faf7f2;
  border: 1px solid #ede4d8;
  border-radius: 10px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.manual-entries-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.manual-custom-row {
  display: grid;
  grid-template-columns: 1fr 130px 32px;
  gap: 8px;
  align-items: center;
}

.add-kpi-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 24px;
  background: #faf7f2;
  border-top: 1px solid #ede4d8;
}

.add-kpi-btn {
  padding: 9px 18px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  border: none;
}

.add-kpi-btn.cancel {
  background: #ede4d8;
  color: #4a352f;
}

.add-kpi-btn.cancel:hover {
  background: #dfd2c2;
}

.add-kpi-btn.submit {
  background: #7d5a36;
  color: #ffffff;
}

.add-kpi-btn.submit:hover:not(:disabled) {
  background: #5e3f26;
}

.add-kpi-btn.submit:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 600px) {
  .add-kpi-grid-2,
  .manual-entries-grid {
    grid-template-columns: 1fr;
  }
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-add-kpi-modal-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-add-kpi-modal-styles';
  styleSheet.textContent = styles;
  document.head.appendChild(styleSheet);
}

const CHART_TYPE_OPTIONS = [
  { value: 'bar', label: 'Vertical Bar Chart' },
  { value: 'hbar', label: 'Horizontal Bar Chart' },
  { value: 'line', label: 'Line Chart' },
  { value: 'doughnut', label: 'Doughnut / Pie Chart' },
  { value: 'gauge', label: 'Circular KPI Gauge' }
];

const UNIT_OPTIONS = [
  { value: '%', label: 'Percent (%)' },
  { value: 'R', label: 'Currency (R)' },
  { value: 'Rm', label: 'Currency (R millions)' },
  { value: '#', label: 'Count (#)' },
  { value: 'days', label: 'Days' },
  { value: 'months', label: 'Months' },
  { value: 'x', label: 'Multiple (x)' }
];

const AddKpiModal = ({ isOpen, onClose, defaultSectionId }) => {
  const {
    addCustomKpi,
    activeSectionId,
    financialYearStartMonth,
    activeFyStartYear
  } = useInvestorPortfolio();

  const initialSection = defaultSectionId || activeSectionId || 'overview';

  const [sectionId, setSectionId] = useState(initialSection);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [sourceType, setSourceType] = useState('cohort'); // 'cohort' | 'manual'
  const [metric, setMetric] = useState('annualRevenue');
  const [grouping, setGrouping] = useState('perSme');
  const [aggregation, setAggregation] = useState('avg');
  const [chartType, setChartType] = useState('bar');
  const [targetValue, setTargetValue] = useState('');

  // Manual source controls
  const [manualTemplate, setManualTemplate] = useState('quarterly');
  const [manualUnit, setManualUnit] = useState('Rm');
  const [manualEntries, setManualEntries] = useState([]);

  const monthLabels = useMemo(
    () => getFinancialYearMonths(financialYearStartMonth, activeFyStartYear),
    [financialYearStartMonth, activeFyStartYear]
  );
  const quarterLabels = useMemo(
    () => getFinancialQuarterLabels(financialYearStartMonth, activeFyStartYear),
    [financialYearStartMonth, activeFyStartYear]
  );

  useEffect(() => {
    if (isOpen) {
      setSectionId(defaultSectionId || activeSectionId || 'overview');
    }
  }, [isOpen, defaultSectionId, activeSectionId]);

  useEffect(() => {
    if (sourceType !== 'manual') return;
    if (manualTemplate === 'quarterly') {
      setManualEntries(quarterLabels.map((q) => ({ label: q, value: 0 })));
    } else if (manualTemplate === 'monthly') {
      setManualEntries(monthLabels.map((m) => ({ label: m, value: 0 })));
    } else if (manualTemplate === 'single') {
      setManualEntries([{ label: title.trim() || 'Current Value', value: 0 }]);
      setChartType('gauge');
    } else if (manualTemplate === 'custom') {
      setManualEntries([
        { label: 'Category 1', value: 0 },
        { label: 'Category 2', value: 0 }
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceType, manualTemplate, quarterLabels, monthLabels]);

  const handleMetricChange = (nextMetric) => {
    setMetric(nextMetric);
    const opt = COHORT_METRIC_OPTIONS.find((m) => m.value === nextMetric);
    if (opt) setAggregation(opt.defaultAgg);
  };

  const handleGroupingChange = (nextGrouping) => {
    setGrouping(nextGrouping);
    if (nextGrouping === 'overall') {
      setChartType('gauge');
    } else if (chartType === 'gauge') {
      setChartType('bar');
    }
  };

  if (!isOpen) return null;

  const selectedMetricOpt = COHORT_METRIC_OPTIONS.find((m) => m.value === metric);
  const selectedGroupingOpt = COHORT_GROUPING_OPTIONS.find((g) => g.value === grouping);
  const suggestedPlaceholder =
    sourceType === 'cohort' && selectedMetricOpt && selectedGroupingOpt
      ? `e.g. ${selectedMetricOpt.label.replace(/\s*\([^)]*\)/, '')} (${selectedGroupingOpt.label})`
      : 'e.g. LP Capital Deployed';

  const canSubmit =
    title.trim().length > 0 &&
    (sourceType === 'cohort' ||
      (manualEntries.length > 0 && manualEntries.every((e) => String(e.label || '').trim().length > 0)));

  const handleCreate = (e) => {
    e.preventDefault();
    if (!canSubmit) return;

    const unit =
      sourceType === 'manual'
        ? manualUnit
        : selectedMetricOpt?.unit || '#';

    addCustomKpi({
      sectionId,
      title: title.trim(),
      subtitle: subtitle.trim(),
      sourceType,
      metric: sourceType === 'cohort' ? metric : null,
      grouping: sourceType === 'cohort' ? grouping : null,
      aggregation: metric === 'smeCount' && sourceType === 'cohort' ? 'sum' : aggregation,
      chartType,
      unit,
      targetValue: targetValue !== '' ? parseFloat(targetValue) : null,
      manualTemplate: sourceType === 'manual' ? manualTemplate : null,
      manualEntries:
        sourceType === 'manual'
          ? manualEntries.map((entry) => ({
              label: entry.label.trim(),
              value: parseFloat(entry.value) || 0
            }))
          : []
    });

    // Reset form for next time
    setTitle('');
    setSubtitle('');
    setTargetValue('');
    onClose();
  };

  return (
    <div className="add-kpi-overlay" onClick={onClose}>
      <form
        className="add-kpi-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleCreate}
      >
        <div className="add-kpi-header">
          <h3>Add New KPI</h3>
          <button type="button" className="add-kpi-close" onClick={onClose}>
            <FiX size={18} />
          </button>
        </div>

        <div className="add-kpi-body">
          <div className="add-kpi-grid-2">
            <div className="add-kpi-field">
              <label className="add-kpi-label">Destination Section</label>
              <select
                className="add-kpi-select"
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
              >
                {PORTFOLIO_SECTIONS.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="add-kpi-field">
              <label className="add-kpi-label">Data Source</label>
              <select
                className="add-kpi-select"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
              >
                <option value="cohort">Live Portfolio / Cohort Data (Automatic)</option>
                <option value="manual">Manual Custom Entries (Fund Metric)</option>
              </select>
            </div>
          </div>

          <div className="add-kpi-field">
            <label className="add-kpi-label">KPI Title *</label>
            <input
              type="text"
              className="add-kpi-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={suggestedPlaceholder}
              required
            />
          </div>

          <div className="add-kpi-field">
            <label className="add-kpi-label">Subtitle / Description (Optional)</label>
            <input
              type="text"
              className="add-kpi-input"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Short explanation displayed on the card and Info popup"
            />
          </div>

          {sourceType === 'cohort' ? (
            <>
              <div className="add-kpi-grid-2">
                <div className="add-kpi-field">
                  <label className="add-kpi-label">Portfolio / Cohort Metric</label>
                  <select
                    className="add-kpi-select"
                    value={metric}
                    onChange={(e) => handleMetricChange(e.target.value)}
                  >
                    {COHORT_METRIC_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="add-kpi-field">
                  <label className="add-kpi-label">Grouping / Breakdown</label>
                  <select
                    className="add-kpi-select"
                    value={grouping}
                    onChange={(e) => handleGroupingChange(e.target.value)}
                  >
                    {COHORT_GROUPING_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {metric !== 'smeCount' && grouping !== 'perSme' && (
                <div className="add-kpi-field">
                  <label className="add-kpi-label">Calculation Method</label>
                  <select
                    className="add-kpi-select"
                    value={aggregation}
                    onChange={(e) => setAggregation(e.target.value)}
                  >
                    <option value="avg">Average across SMEs</option>
                    <option value="sum">Total (Sum)</option>
                    <option value="max">Highest (Max)</option>
                    <option value="min">Lowest (Min)</option>
                  </select>
                </div>
              )}

              <div className="add-kpi-hint">
                Automatically calculated from your closed & exited deals—no manual updates needed.
              </div>
            </>
          ) : (
            <div className="manual-entries-box">
              <div className="add-kpi-grid-2">
                <div className="add-kpi-field">
                  <label className="add-kpi-label">Entry Structure</label>
                  <select
                    className="add-kpi-select"
                    value={manualTemplate}
                    onChange={(e) => setManualTemplate(e.target.value)}
                  >
                    <option value="quarterly">Quarterly (Q1–Q4)</option>
                    <option value="monthly">Financial-Year Months (12 mo)</option>
                    <option value="single">Single KPI Value</option>
                    <option value="custom">Custom Categories</option>
                  </select>
                </div>

                <div className="add-kpi-field">
                  <label className="add-kpi-label">Unit</label>
                  <select
                    className="add-kpi-select"
                    value={manualUnit}
                    onChange={(e) => setManualUnit(e.target.value)}
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {manualTemplate === 'custom' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {manualEntries.map((entry, idx) => (
                    <div key={idx} className="manual-custom-row">
                      <input
                        type="text"
                        className="add-kpi-input"
                        value={entry.label}
                        placeholder="Category label"
                        onChange={(e) => {
                          const next = [...manualEntries];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setManualEntries(next);
                        }}
                      />
                      <input
                        type="number"
                        step="any"
                        className="add-kpi-input"
                        value={entry.value}
                        placeholder="Value"
                        onChange={(e) => {
                          const next = [...manualEntries];
                          next[idx] = { ...next[idx], value: e.target.value };
                          setManualEntries(next);
                        }}
                      />
                      <button
                        type="button"
                        disabled={manualEntries.length <= 1}
                        onClick={() =>
                          setManualEntries(manualEntries.filter((_, i) => i !== idx))
                        }
                        style={{
                          background: 'none',
                          border: 'none',
                          color: manualEntries.length <= 1 ? '#ccc' : '#b71c1c',
                          cursor: manualEntries.length <= 1 ? 'default' : 'pointer',
                          padding: '4px'
                        }}
                      >
                        <FiTrash2 size={14} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setManualEntries([
                        ...manualEntries,
                        { label: `Category ${manualEntries.length + 1}`, value: 0 }
                      ])
                    }
                    style={{
                      alignSelf: 'flex-start',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: '1px solid #d4bca8',
                      background: '#fff',
                      color: '#7d5a36',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <FiPlus size={13} /> Add Row
                  </button>
                </div>
              ) : (
                <div className="manual-entries-grid">
                  {manualEntries.map((entry, idx) => (
                    <div key={idx} className="add-kpi-field">
                      <label className="add-kpi-label">{entry.label}</label>
                      <input
                        type="number"
                        step="any"
                        className="add-kpi-input"
                        value={entry.value}
                        onChange={(e) => {
                          const next = [...manualEntries];
                          next[idx] = { ...next[idx], value: e.target.value };
                          setManualEntries(next);
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="add-kpi-grid-2">
            <div className="add-kpi-field">
              <label className="add-kpi-label">Chart / Display Type</label>
              <select
                className="add-kpi-select"
                value={chartType}
                onChange={(e) => setChartType(e.target.value)}
              >
                {CHART_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="add-kpi-field">
              <label className="add-kpi-label">Target Value (Optional)</label>
              <input
                type="number"
                step="any"
                className="add-kpi-input"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                placeholder="e.g. 80"
              />
            </div>
          </div>
        </div>

        <div className="add-kpi-footer">
          <button type="button" className="add-kpi-btn cancel" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="add-kpi-btn submit" disabled={!canSubmit}>
            Add KPI
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddKpiModal;
