import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  FiMoreVertical,
  FiInfo,
  FiEyeOff,
  FiTrash2,
  FiRotateCcw
} from 'react-icons/fi';
import { useInvestorPortfolio } from '../../context/InvestorPortfolioContext';

const styles = `
.kpi-menu-trigger-btn {
  background: none;
  border: none;
  color: #7d5a36;
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.kpi-menu-trigger-btn:hover {
  background: #f5f0e1;
  color: #4a352f;
}

.kpi-dropdown-portal {
  position: fixed;
  z-index: 11500;
  min-width: 170px;
  background: #ffffff;
  border: 1px solid #d4bca8;
  border-radius: 10px;
  box-shadow: 0 10px 28px rgba(59, 36, 9, 0.18);
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.kpi-dropdown-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 11px;
  border: none;
  background: transparent;
  color: #4a352f;
  font-size: 13px;
  font-weight: 500;
  border-radius: 7px;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.12s ease;
}

.kpi-dropdown-item:hover {
  background-color: #faf7f2;
}

.kpi-dropdown-item.danger {
  color: #b71c1c;
}

.kpi-dropdown-item.danger:hover {
  background-color: #ffebee;
}

.kpi-dropdown-divider {
  height: 1px;
  background: #ede4d8;
  margin: 3px 4px;
}

.kpi-remove-confirm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(36, 26, 20, 0.6);
  z-index: 12000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.kpi-remove-confirm-box {
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid #e6d7c3;
  padding: 24px;
  max-width: 420px;
  width: 100%;
  box-shadow: 0 18px 48px rgba(36, 26, 20, 0.28);
}

.kpi-remove-confirm-title {
  margin: 0 0 10px 0;
  font-size: 17px;
  font-weight: 700;
  color: #4a352f;
}

.kpi-remove-confirm-text {
  margin: 0 0 20px 0;
  font-size: 13px;
  color: #6d4c41;
  line-height: 1.5;
}

.kpi-remove-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.kpi-confirm-btn {
  padding: 8px 16px;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  border: none;
}

.kpi-confirm-btn.cancel {
  background: #f5f0e1;
  color: #5e3f26;
}

.kpi-confirm-btn.cancel:hover {
  background: #e6d7c3;
}

.kpi-confirm-btn.remove {
  background: #b71c1c;
  color: #ffffff;
}

.kpi-confirm-btn.remove:hover {
  background: #9a0007;
}
`;

if (typeof document !== 'undefined' && !document.querySelector('#investor-kpi-card-menu-styles')) {
  const styleSheet = document.createElement('style');
  styleSheet.id = 'investor-kpi-card-menu-styles';
  styleSheet.textContent = styles;
  document.head.appendChild(styleSheet);
}

const KpiCardMenu = ({
  kpiId,
  title = 'this KPI',
  onInfo,
  mode = 'active' // 'active' -> { Info, Hide, Remove } | 'archive' -> { Info, Show / Restore }
}) => {
  const { hideKpi, restoreKpi, removeKpi } = useInvestorPortfolio();
  const [menuPos, setMenuPos] = useState(null);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const closeMenu = () => setMenuPos(null);

  const toggleMenu = (e) => {
    e.stopPropagation();
    if (menuPos) {
      closeMenu();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 176;
    const estHeight = mode === 'archive' ? 92 : 132;
    let x = rect.right - menuWidth;
    let y = rect.bottom + 6;
    if (x < 12) x = 12;
    if (x + menuWidth > window.innerWidth - 12) x = window.innerWidth - menuWidth - 12;
    if (y + estHeight > window.innerHeight - 12) {
      y = Math.max(12, rect.top - estHeight - 6);
    }
    setMenuPos({ x, y });
  };

  useEffect(() => {
    if (!menuPos) return undefined;

    const handleOutside = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        btnRef.current &&
        !btnRef.current.contains(e.target)
      ) {
        closeMenu();
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') closeMenu();
    };
    const handleScroll = () => closeMenu();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [menuPos]);

  const handleInfo = (e) => {
    e.stopPropagation();
    closeMenu();
    if (onInfo) onInfo();
  };

  const handleHide = (e) => {
    e.stopPropagation();
    closeMenu();
    if (kpiId) hideKpi(kpiId);
  };

  const handleRestore = (e) => {
    e.stopPropagation();
    closeMenu();
    if (kpiId) restoreKpi(kpiId);
  };

  const handlePromptRemove = (e) => {
    e.stopPropagation();
    closeMenu();
    setConfirmRemoveOpen(true);
  };

  const handleConfirmRemove = (e) => {
    e.stopPropagation();
    setConfirmRemoveOpen(false);
    if (kpiId) removeKpi(kpiId);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="kpi-menu-trigger-btn"
        onClick={toggleMenu}
        title="KPI options"
        aria-label={`Options for ${title}`}
      >
        <FiMoreVertical size={16} />
      </button>

      {menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            className="kpi-dropdown-portal"
            style={{ top: menuPos.y, left: menuPos.x }}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="kpi-dropdown-item" onClick={handleInfo}>
              <FiInfo size={14} />
              <span>Info</span>
            </button>

            {mode === 'archive' ? (
              <button type="button" className="kpi-dropdown-item" onClick={handleRestore}>
                <FiRotateCcw size={14} />
                <span>Show / Restore</span>
              </button>
            ) : (
              <>
                <button type="button" className="kpi-dropdown-item" onClick={handleHide}>
                  <FiEyeOff size={14} />
                  <span>Hide</span>
                </button>
                <div className="kpi-dropdown-divider" />
                <button
                  type="button"
                  className="kpi-dropdown-item danger"
                  onClick={handlePromptRemove}
                >
                  <FiTrash2 size={14} />
                  <span>Remove</span>
                </button>
              </>
            )}
          </div>,
          document.body
        )}

      {confirmRemoveOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="kpi-remove-confirm-overlay"
            onClick={() => setConfirmRemoveOpen(false)}
          >
            <div
              className="kpi-remove-confirm-box"
              onClick={(e) => e.stopPropagation()}
            >
              <h4 className="kpi-remove-confirm-title">Remove KPI?</h4>
              <p className="kpi-remove-confirm-text">
                Permanently remove <strong>{title}</strong> from your dashboard? This only
                updates your personal dashboard layout and will not modify or delete any
                portfolio, application, or SME database records.
              </p>
              <div className="kpi-remove-confirm-actions">
                <button
                  type="button"
                  className="kpi-confirm-btn cancel"
                  onClick={() => setConfirmRemoveOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="kpi-confirm-btn remove"
                  onClick={handleConfirmRemove}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default KpiCardMenu;
