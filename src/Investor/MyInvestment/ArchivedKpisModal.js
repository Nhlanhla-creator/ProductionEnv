import React, { useState, useMemo } from 'react';
import { FiX, FiArchive } from 'react-icons/fi';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';
import {
  BUILTIN_KPI_MAP,
  PORTFOLIO_SECTIONS,
  getSectionLabel,
  renderArchivedBuiltInInfo
} from './portfolioKpiCatalog';
import {
  computeCustomKpiSeries,
  renderCustomKpiInfoPopup,
  formatKpiValue
} from './CustomKpiCard';
import KpiCardMenu from './KpiCardMenu';

const styles = `
.archived-kpis-overlay {
  position: fixed;
  inset: 0;
  background: rgba(36, 26, 20, 0.65);
  z-index: 9000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.archived-kpis-modal {
  background: #ffffff;
  border-radius: 14px;
  border: 1px solid #d4bca8;
  max-width: 920px;
  width: 100%;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 22px 60px rgba(36, 26, 20, 0.3);
  overflow: hidden;
}

.archived-kpis-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 24px;
  background: #faf7f2;
  border-bottom: 1px solid #ede4d8;
  gap: 12px;
  flex-wrap: wrap;
}

.archived-kpis-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.archived-kpis-title-wrap h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #4a352f;
}

.archived-count-pill {
  background: #7d5a36;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
}

.archived-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.archived-filter-select {
  padding: 6px 10px;
  border: 1.5px solid #d4bca8;
  border-radius: 8px;
  font-size: 12px;
  color: #4a352f;
  background: #ffffff;
}

.archived-kpis-close {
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

.archived-kpis-close:hover {
  background: #ede4d8;
  color: #4a352f;
}

.archived-kpis-body {
  padding: 20px 24px;
  overflow-y: auto;
  flex: 1;
}

.archived-kpis-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(265px, 1fr));
  gap: 16px;
}

.archived-kpi-card {
  background: #ffffff;
  border: 1px solid #e6d7c3;
  border-radius: 10px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  box-shadow: 0 2px 8px rgba(59, 36, 9, 0.05);
}

.archived-kpi-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.archived-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}

.archived-section-badge {
  font-size: 10px;
  font-weight: 600;
  color: #5e3f26;
  background: #f3ebe0;
  padding: 3px 8px;
  border-radius: 999px;
}

.archived-custom-badge {
  font-size: 10px;
  font-weight: 600;
  color: #7d5a36;
  background: #fdf8f4;
  border: 1px solid #d4bca8;
  padding: 2px 7px;
  border-radius: 999px;
}

.archived-kpi-name {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #4a352f;
  line-height: 1.35;
}

.archived-kpi-sub {
  margin: 0;
  font-size: 12px;
  color: #8d6e63;
  line-height: 1.4;
}

.archived-kpi-preview {
  padding: 8px 10px;
  background: #faf7f2;
  border-radius: 7px;
  border-left: 3px solid #7d5a36;
  font-size: 12px;
  color: #5e3f26;
  font-weight: 600;
}

.archived-empty-wrap {
  padding: 48px 20px;
  text-align: center;
  color: #8d6e63;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-archived-kpis-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-archived-kpis-styles';
  styleSheet.textContent = styles;
  document.head.appendChild(styleSheet);
}

const ArchivedKpisModal = ({ isOpen, onClose, openPopup }) => {
  const portfolioCtx = useInvestorPortfolio();
  const { kpiConfig } = portfolioCtx;
  const [sectionFilter, setSectionFilter] = useState('all');

  const archivedItems = useMemo(() => {
    const removedSet = new Set(kpiConfig?.removedIds || []);
    const customMap = Object.fromEntries(
      (kpiConfig?.customKpis || []).map((k) => [k.id, k])
    );

    return (kpiConfig?.hiddenIds || [])
      .filter((id) => !removedSet.has(id))
      .map((id) => {
        if (BUILTIN_KPI_MAP[id]) {
          const meta = BUILTIN_KPI_MAP[id];
          return {
            id,
            isCustom: false,
            sectionId: meta.sectionId,
            sectionLabel: getSectionLabel(meta.sectionId),
            title: meta.title,
            subtitle: meta.subtitle,
            customDef: null
          };
        }
        if (customMap[id]) {
          const c = customMap[id];
          const series = computeCustomKpiSeries(c, portfolioCtx);
          return {
            id,
            isCustom: true,
            sectionId: c.sectionId || 'overview',
            sectionLabel: getSectionLabel(c.sectionId),
            title: c.title,
            subtitle:
              c.subtitle ||
              (c.sourceType === 'manual' ? 'Manual custom metric' : 'Live portfolio metric'),
            previewText:
              series.hasData && series.summaryValue !== null
                ? `Current: ${formatKpiValue(series.summaryValue, series.unit)}`
                : null,
            customDef: c,
            customSeries: series
          };
        }
        return null;
      })
      .filter(Boolean);
  }, [kpiConfig, portfolioCtx]);

  if (!isOpen) return null;

  const filteredItems =
    sectionFilter === 'all'
      ? archivedItems
      : archivedItems.filter((item) => item.sectionId === sectionFilter);

  const handleOpenInfo = (item) => {
    if (!openPopup) return;
    if (item.isCustom && item.customDef) {
      openPopup(renderCustomKpiInfoPopup(item.customDef, item.customSeries));
    } else {
      const content = renderArchivedBuiltInInfo(item.id, portfolioCtx);
      if (content) openPopup(content);
    }
  };

  return (
    <div className="archived-kpis-overlay" onClick={onClose}>
      <div className="archived-kpis-modal" onClick={(e) => e.stopPropagation()}>
        <div className="archived-kpis-header">
          <div className="archived-kpis-title-wrap">
            <FiArchive size={18} color="#7d5a36" />
            <h3>Archived KPIs</h3>
            <span className="archived-count-pill">{archivedItems.length}</span>
          </div>

          <div className="archived-header-actions">
            {archivedItems.length > 0 && (
              <select
                className="archived-filter-select"
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
              >
                <option value="all">All Sections</option>
                {PORTFOLIO_SECTIONS.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.label}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="archived-kpis-close" onClick={onClose}>
              <FiX size={18} />
            </button>
          </div>
        </div>

        <div className="archived-kpis-body">
          {filteredItems.length === 0 ? (
            <div className="archived-empty-wrap">
              <FiArchive size={36} color="#c8b6a6" />
              <div style={{ fontSize: '15px', fontWeight: 600, color: '#4a352f' }}>
                {archivedItems.length === 0
                  ? 'No hidden KPIs in your archive'
                  : 'No archived KPIs in this section'}
              </div>
              <div style={{ fontSize: '13px' }}>
                Use the 3-dots menu on any KPI card and choose <strong>Hide</strong> to move it
                here. You can view its details or restore it anytime.
              </div>
            </div>
          ) : (
            <div className="archived-kpis-grid">
              {filteredItems.map((item) => (
                <div key={item.id} className="archived-kpi-card">
                  <div>
                    <div className="archived-kpi-top">
                      <div>
                        <div className="archived-badges">
                          <span className="archived-section-badge">{item.sectionLabel}</span>
                          {item.isCustom && <span className="archived-custom-badge">Custom</span>}
                        </div>
                        <h4 className="archived-kpi-name">{item.title}</h4>
                      </div>
                      <KpiCardMenu
                        kpiId={item.id}
                        title={item.title}
                        onInfo={() => handleOpenInfo(item)}
                        mode="archive"
                      />
                    </div>
                    {item.subtitle && <p className="archived-kpi-sub">{item.subtitle}</p>}
                  </div>

                  {item.previewText && (
                    <div className="archived-kpi-preview">{item.previewText}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ArchivedKpisModal;
