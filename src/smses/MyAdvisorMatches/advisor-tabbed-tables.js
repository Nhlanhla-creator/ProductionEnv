"use client"

import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import { createPortal } from "react-dom"
import {
  X,
  Info,
  Trophy,
  Users,
  Star,
  Eye,
  ChevronDown,
  SlidersHorizontal,
  GripVertical,
  RotateCcw,
  Settings,
  Trash2,
  Plus,
  LayoutGrid,
  CheckCircle,
  Search,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ArrowRight,
  Pin,
  PinOff,
} from "lucide-react"
import { collection, doc, getDoc, query, where, onSnapshot, updateDoc } from "firebase/firestore"
import { onAuthStateChanged } from "firebase/auth"
import { db, auth } from "../../firebaseConfig"
import AdvisorTable, { SME_ADVISOR_COLLECTION, normalizeAdvisorStatus } from "./advisor-table"

// "Accepted" is a proposal still to be confirmed by both sides, so it isn't a deal yet (23 Dec 2026).
const ENGAGED_STATUSES = ["Engaged/Placed"]

const useEffectiveUserId = () => {
  const [effectiveUserId, setEffectiveUserId] = useState(null)
  const [resolved, setResolved] = useState(false)

  useEffect(() => {
    const isInvestorView = sessionStorage.getItem("investorViewMode") === "true"
    const viewingSMEId = sessionStorage.getItem("viewingSMEId")
    if (isInvestorView && viewingSMEId) {
      setEffectiveUserId(viewingSMEId)
      setResolved(true)
      return
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setEffectiveUserId(null)
        setResolved(true)
        return
      }
      try {
        const userSnap = await getDoc(doc(db, "users", user.uid))
        const companyId = userSnap.exists() ? userSnap.data().companyId : null
        if (companyId) {
          const companySnap = await getDoc(doc(db, "companies", companyId))
          if (companySnap.exists()) {
            setEffectiveUserId(companySnap.data().createdBy || companySnap.data().ownerId || user.uid)
            setResolved(true)
            return
          }
        }
        setEffectiveUserId(user.uid)
      } catch (error) {
        console.error("Error resolving company membership:", error)
        setEffectiveUserId(user.uid)
      } finally {
        setResolved(true)
      }
    })
    return () => unsubscribe()
  }, [])

  return { effectiveUserId, resolved }
}

/* ─── Shared helpers ──────────────────────────────────────────────────── */
const PopupPortal = ({ children }) => {
  if (typeof document === "undefined") return null
  return createPortal(children, document.body)
}

/* ─── Column header info tooltip ────────────────────────────────────────── */
const HeaderInfoTooltip = ({ text }) => {
  const [rect, setRect] = useState(null)
  if (!text) return null
  return (
    <span
      onMouseEnter={(e) => setRect(e.currentTarget.getBoundingClientRect())}
      onMouseLeave={() => setRect(null)}
      className="inline-flex"
    >
      <Info size={12} style={{ color: "#BCAE9C" }} className="opacity-80 hover:opacity-100" />
      {rect && (
        <PopupPortal>
          <div
            className="fixed z-[1200] bg-[#372C27] text-[#F6F5F2] text-xs rounded-lg px-3 py-2 shadow-2xl pointer-events-none normal-case font-normal"
            style={{
              top: rect.bottom + 8,
              left: Math.min(Math.max(rect.left - 90, 12), window.innerWidth - 232),
              width: "220px",
            }}
          >
            {text}
          </div>
        </PopupPortal>
      )}
    </span>
  )
}

const TruncatedText = ({ text, maxLength = 30 }) => {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!text || text === "-" || text === "Not specified" || text === "Various") {
    return <span style={{ color: "#6B6B6B", fontSize: "0.75rem" }}>{text || "-"}</span>
  }

  const value = text.toString()
  const shouldTruncate = value.length > maxLength
  const displayText = isExpanded || !shouldTruncate ? value : `${value.slice(0, maxLength)}...`

  return (
    <div style={{ lineHeight: "1.3", fontSize: "0.75rem" }}>
      <span style={{ wordBreak: "break-word" }}>{displayText}</span>
      {shouldTruncate && (
        <button
          style={{
            background: "none",
            border: "none",
            color: "#9E6E3C",
            cursor: "pointer",
            fontSize: "0.7rem",
            marginLeft: "4px",
            textDecoration: "underline",
            padding: "0",
          }}
          onClick={(e) => {
            e.stopPropagation()
            setIsExpanded(!isExpanded)
          }}
        >
          {isExpanded ? "Less" : "More"}
        </button>
      )}
    </div>
  )
}

const toDateSafe = (value) => {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value?.toDate === "function") return value.toDate()
  if (value?.seconds != null) return new Date(value.seconds * 1000)
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export const formatDateValue = (value) => {
  const d = toDateSafe(value)
  if (!d) return null
  return d.toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
}

export const toISODateOnly = (value) => {
  const d = toDateSafe(value)
  if (!d) return ""
  return d.toISOString().slice(0, 10)
}

/* ─── Stars ─────────────────────────────────────────────────────────────── */
const StarRating = ({ 
  rating, 
  size = 13, 
  interactive = false, 
  onRatingChange = null,
  dealId = null
}) => {
  const [hoverRating, setHoverRating] = useState(0);
  
  const handleStarClick = (value) => {
    if (interactive && onRatingChange && dealId) {
      onRatingChange(dealId, value);
    }
  };
  
  const displayRating = hoverRating > 0 && interactive ? hoverRating : (rating || 0);
  
  return (
    <div 
      className={`flex gap-0.5 ${interactive ? 'cursor-pointer' : ''}`}
      onMouseLeave={() => interactive && setHoverRating(0)}
    >
      {[1, 2, 3, 4, 5].map((v) => (
        <Star
          key={v}
          size={size}
          onClick={() => handleStarClick(v)}
          onMouseEnter={() => interactive && setHoverRating(v)}
          style={{
            color: v <= displayRating ? "#9E6E3C" : "#E4E4E4",
            fill: v <= displayRating ? "#9E6E3C" : "none",
            transition: 'color 0.15s, fill 0.15s',
            cursor: interactive ? 'pointer' : 'default',
          }}
        />
      ))}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Successful deals — column configuration.
   ════════════════════════════════════════════════════════════════════════ */
const COLUMN_DEFS = {
  engagementModel: {
    label: "Engagement Model", width: 196, filterType: "engagementModel", visible: true, priority: 2, sortable: true,
    tooltip: "How the advisor works with you — retainer, project-based, hourly, equity-linked and so on.",
  },
  sectorExperience: {
    label: "Sector", width: 158, filterType: "sectorExperience", visible: true, priority: 3, sortable: true,
    tooltip: "The industry the advisor brings experience in, as recorded on their profile.",
  },
  startDate: {
    label: "Start Date", width: 152, filterType: "startDate", visible: true, priority: 2, sortable: true,
    tooltip: "When the engagement began, or the date it was accepted if no start date was captured.",
  },
  dealAmount: {
    label: "Deal Value", width: 152, filterType: "dealAmount", visible: true, priority: 3, sortable: true,
    tooltip: "What the engagement is worth. Sorting uses the underlying number, not the formatted label.",
  },
  status: {
    label: "Status", width: 158, filterType: "status", visible: true, priority: 1, sortable: true,
    tooltip: "Where the engagement stands now — accepted, or engaged and placed.",
  },
  rating: {
    label: "Rating", align: "center", width: 158, filterType: "rating", visible: true, priority: 1, sortable: true,
    tooltip: "The performance rating recorded against this engagement, out of five. Click to rate.",
  },
  matchPercentage: {
    label: "Match %", align: "center", width: 138, filterType: "matchPercentage", visible: false, priority: 4, sortable: true,
    tooltip: "How strongly you and the advisor matched at the point the connection was made.",
  },
  servicesDelivered: {
    label: "Services Delivered", width: 198, filterType: "servicesDelivered", visible: false, priority: 4, sortable: false,
    tooltip: "What the advisor actually delivered under this engagement, in their own words.",
  },
  smeStage: {
    label: "Business Stage", width: 170, filterType: "smeStage", visible: false, priority: 4, sortable: true,
    tooltip: "The stage your organisation was at when this engagement started.",
  },
  contactedAt: {
    label: "Date Contacted", width: 168, filterType: null, visible: false, priority: 4, sortable: true,
    tooltip: "When you first reached out to this advisor, before the engagement was agreed.",
  },
}

const DEFAULT_COLUMN_ORDER = Object.keys(COLUMN_DEFS)
const DEFAULT_COLUMN_VISIBILITY = Object.fromEntries(
  DEFAULT_COLUMN_ORDER.map((k) => [k, COLUMN_DEFS[k].visible !== false]),
)
const DEFAULT_PINNED = Object.fromEntries(DEFAULT_COLUMN_ORDER.map((k) => [k, null]))
const DEFAULT_DENSITY = "comfortable"

const NAME_KEY = "__name__"
const ACTION_KEY = "__action__"
const FIXED_WIDTHS = { [NAME_KEY]: 226, [ACTION_KEY]: 184 }
const MIN_COLUMN_WIDTH = 84

const DEFAULT_COLUMN_WIDTHS = {
  ...Object.fromEntries(DEFAULT_COLUMN_ORDER.map((k) => [k, COLUMN_DEFS[k].width])),
  ...FIXED_WIDTHS,
}

const NAME_TOOLTIP = "The advisor this engagement is with. Click the eye to open the full engagement record."
const ACTION_TOOLTIP = "Open the full engagement record for this advisor."

const EMPTY_FILTERS = {
  name: "",
  engagementModel: [],
  sectorExperience: [],
  startFrom: "",
  startTo: "",
  dealAmount: "",
  status: [],
  ratingRange: [0, 5],
  matchRange: [0, 100],
  servicesDelivered: "",
  smeStage: [],
}

/* ─── Saved views + filter persistence ──────────────────────────────────── */
const BUILTIN_VIEW_ID = "__default__"
const VIEWS_STORAGE_KEY = "advisor-deals-views-v3"
const FILTERS_STORAGE_KEY = "advisor-deals-filters-v1"

const sanitizeColumnOrder = (order) => {
  if (!Array.isArray(order)) return [...DEFAULT_COLUMN_ORDER]
  const known = new Set(DEFAULT_COLUMN_ORDER)
  const deduped = order.filter((key) => known.has(key))
  const missing = DEFAULT_COLUMN_ORDER.filter((key) => !deduped.includes(key))
  return [...deduped, ...missing]
}

const createDefaultViewLayout = () => ({
  columnVisibility: { ...DEFAULT_COLUMN_VISIBILITY },
  columnOrder: [...DEFAULT_COLUMN_ORDER],
  columnWidths: { ...DEFAULT_COLUMN_WIDTHS },
  pinned: { ...DEFAULT_PINNED },
  density: DEFAULT_DENSITY,
})

const createBuiltinDefaultView = () => ({
  id: BUILTIN_VIEW_ID,
  name: "Default",
  description: "",
  builtin: true,
  ...createDefaultViewLayout(),
})

const sanitizeView = (view, fallbackId) => ({
  id: view?.id || fallbackId,
  name: (view?.name || "Untitled view").toString(),
  description: (view?.description || "").toString(),
  builtin: !!view?.builtin,
  columnVisibility: { ...DEFAULT_COLUMN_VISIBILITY, ...(view?.columnVisibility || {}) },
  columnOrder: sanitizeColumnOrder(view?.columnOrder),
  columnWidths: { ...DEFAULT_COLUMN_WIDTHS, ...(view?.columnWidths || {}) },
  pinned: { ...DEFAULT_PINNED, ...(view?.pinned || {}) },
  density: view?.density || DEFAULT_DENSITY,
})

const loadViewsState = () => {
  const freshDefault = () => ({
    activeViewId: BUILTIN_VIEW_ID,
    views: { [BUILTIN_VIEW_ID]: createBuiltinDefaultView() },
  })
  if (typeof window === "undefined") return freshDefault()
  try {
    const saved = JSON.parse(window.localStorage.getItem(VIEWS_STORAGE_KEY) || "null")
    const rawViews = saved?.views && typeof saved.views === "object" ? saved.views : {}
    const views = {}
    Object.entries(rawViews).forEach(([id, v]) => {
      views[id] = sanitizeView(v, id)
    })
    views[BUILTIN_VIEW_ID] = views[BUILTIN_VIEW_ID]
      ? { ...views[BUILTIN_VIEW_ID], id: BUILTIN_VIEW_ID, name: "Default", builtin: true }
      : createBuiltinDefaultView()
    const activeViewId = saved?.activeViewId && views[saved.activeViewId] ? saved.activeViewId : BUILTIN_VIEW_ID
    return { activeViewId, views }
  } catch {
    return freshDefault()
  }
}

const persistViewsState = (state) => {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(VIEWS_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage can fail (private browsing, quota) — the table still works this session.
  }
}

const loadFilterState = () => {
  if (typeof window === "undefined") return { filters: { ...EMPTY_FILTERS }, sort: null }
  try {
    const saved = JSON.parse(window.localStorage.getItem(FILTERS_STORAGE_KEY) || "null")
    return {
      filters: { ...EMPTY_FILTERS, ...(saved?.filters || {}) },
      sort: saved?.sort?.key ? saved.sort : null,
    }
  } catch {
    return { filters: { ...EMPTY_FILTERS }, sort: null }
  }
}

const persistFilterState = (filters, sort) => {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify({ filters, sort }))
  } catch {
    // Non-fatal.
  }
}

const generateViewId = () => {
  try {
    return `view_${crypto.randomUUID()}`
  } catch {
    return `view_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  }
}

const STATUS_COLORS = {
  Accepted: { color: "#E0F2F1", textColor: "#00695C" },
  "Engaged/Placed": { color: "#E8F5E8", textColor: "#388E3C" },
}
const statusStyle = (s) => STATUS_COLORS[s] || { color: "#F5F5F5", textColor: "#616161" }

/* ════════════════════════════════════════════════════════════════════════════
   Successful advisor deals table
   ════════════════════════════════════════════════════════════════════════ */
const SuccessfulAdvisorDealsTable = ({ deals = [], loading, onCountChange, onNotify }) => {
  const [selectedDeal, setSelectedDeal] = useState(null)
  const [hoveredRow, setHoveredRow] = useState(null)
  const [localDeals, setLocalDeals] = useState(deals)

  // Update local deals when props change
  useEffect(() => {
    setLocalDeals(deals)
  }, [deals])

  // Filters + sort, restored from the last visit
  const initialFilterState = useMemo(() => loadFilterState(), [])
  const [localFilters, setLocalFilters] = useState(initialFilterState.filters)
  const [sortConfig, setSortConfig] = useState(initialFilterState.sort)
  const [headerFilterOpen, setHeaderFilterOpen] = useState(null)

  // Views
  const [viewsState, setViewsState] = useState(() => loadViewsState())
  const initialActiveView = viewsState.views[viewsState.activeViewId] || viewsState.views[BUILTIN_VIEW_ID]
  const [columnVisibility, setColumnVisibility] = useState(() => initialActiveView.columnVisibility)
  const [columnOrder, setColumnOrder] = useState(() => initialActiveView.columnOrder)
  const [columnWidths, setColumnWidths] = useState(() => initialActiveView.columnWidths)
  const [pinned, setPinned] = useState(() => initialActiveView.pinned)
  const [density, setDensity] = useState(() => initialActiveView.density)

  const [showCustomizeMenu, setShowCustomizeMenu] = useState(false)
  const [customizeMenuRect, setCustomizeMenuRect] = useState(null)
  const [showNewViewForm, setShowNewViewForm] = useState(false)
  const [newViewName, setNewViewName] = useState("")
  const [newViewDescription, setNewViewDescription] = useState("")
  const [editingViewMeta, setEditingViewMeta] = useState(null)
  const [columnSearch, setColumnSearch] = useState("")

  // Drag-to-reorder / resize
  const [draggedColumn, setDraggedColumn] = useState(null)
  const [dragOverColumn, setDragOverColumn] = useState(null)
  const [dragHintRect, setDragHintRect] = useState(null)
  const resizingRef = useRef(null)
  const [resizingColumn, setResizingColumn] = useState(null)

  // Viewport, for responsive column collapse
  const [viewportWidth, setViewportWidth] = useState(typeof window === "undefined" ? 1440 : window.innerWidth)
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  const activeView = viewsState.views[viewsState.activeViewId] || viewsState.views[BUILTIN_VIEW_ID]

  /* ─── Rating update function ────────────────────────────────────────── */
  const handleRatingChange = useCallback(async (dealId, newRating) => {
    try {
      // Update local state immediately for UI responsiveness
      setLocalDeals(prev => 
        prev.map(d => 
          d.id === dealId ? { ...d, performanceRating: newRating } : d
        )
      );
      
      // Update Firebase
      await updateDoc(doc(db, SME_ADVISOR_COLLECTION, dealId), {
        performanceRating: newRating
      });
      
      onNotify?.("success", `Rating updated to ${newRating}/5`);
    } catch (error) {
      console.error("Failed to update rating:", error);
      // Revert local state on error
      setLocalDeals(deals);
      onNotify?.("error", "Failed to update rating. Please try again.");
    }
  }, [deals, onNotify]);

  /* ─── View + filter persistence ─────────────────────────────────────── */
  useEffect(() => {
    setViewsState((prev) => {
      const current = prev.views[prev.activeViewId]
      if (!current) return prev
      const updated = { ...current, columnVisibility, columnOrder, columnWidths, pinned, density }
      const next = { ...prev, views: { ...prev.views, [prev.activeViewId]: updated } }
      persistViewsState(next)
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnVisibility, columnOrder, columnWidths, pinned, density])

  useEffect(() => {
    persistFilterState(localFilters, sortConfig)
  }, [localFilters, sortConfig])

  const switchToView = (viewId) => {
    const target = viewsState.views[viewId]
    if (!target) return
    setViewsState((prev) => {
      const next = { ...prev, activeViewId: viewId }
      persistViewsState(next)
      return next
    })
    setColumnVisibility(target.columnVisibility)
    setColumnOrder(target.columnOrder)
    setColumnWidths(target.columnWidths)
    setPinned(target.pinned)
    setDensity(target.density)
  }

  const createNewView = () => {
    const trimmedName = newViewName.trim()
    if (!trimmedName) return
    const id = generateViewId()
    const newView = {
      id,
      name: trimmedName,
      description: newViewDescription.trim(),
      builtin: false,
      columnVisibility: { ...columnVisibility },
      columnOrder: [...columnOrder],
      columnWidths: { ...columnWidths },
      pinned: { ...pinned },
      density,
    }
    setViewsState((prev) => {
      const next = { activeViewId: id, views: { ...prev.views, [id]: newView } }
      persistViewsState(next)
      return next
    })
    setNewViewName("")
    setNewViewDescription("")
    setShowNewViewForm(false)
    onNotify?.("success", `View "${trimmedName}" created`)
  }

  const startEditingViewMeta = (view) =>
    setEditingViewMeta({ id: view.id, name: view.name, description: view.description, builtin: !!view.builtin })

  const saveViewMeta = () => {
    if (!editingViewMeta) return
    const trimmedName = editingViewMeta.name.trim()
    if (!trimmedName && !editingViewMeta.builtin) return
    setViewsState((prev) => {
      const existing = prev.views[editingViewMeta.id]
      if (!existing) return prev
      const updated = {
        ...existing,
        name: existing.builtin ? existing.name : trimmedName,
        description: editingViewMeta.description.trim(),
      }
      const next = { ...prev, views: { ...prev.views, [editingViewMeta.id]: updated } }
      persistViewsState(next)
      return next
    })
    setEditingViewMeta(null)
  }

  const removeView = (viewId) => {
    if (viewId === BUILTIN_VIEW_ID) return
    const wasActive = viewsState.activeViewId === viewId
    setViewsState((prev) => {
      const { [viewId]: _removed, ...restViews } = prev.views
      const nextActiveId = prev.activeViewId === viewId ? BUILTIN_VIEW_ID : prev.activeViewId
      const next = { activeViewId: nextActiveId, views: restViews }
      persistViewsState(next)
      return next
    })
    if (wasActive) {
      const def = viewsState.views[BUILTIN_VIEW_ID]
      setColumnVisibility(def.columnVisibility)
      setColumnOrder(def.columnOrder)
      setColumnWidths(def.columnWidths)
      setPinned(def.pinned)
      setDensity(def.density)
    }
    onNotify?.("success", "View deleted")
  }

  const resetActiveViewToDefault = () => {
    const layout = createDefaultViewLayout()
    setColumnVisibility(layout.columnVisibility)
    setColumnOrder(layout.columnOrder)
    setColumnWidths(layout.columnWidths)
    setPinned(layout.pinned)
    setDensity(layout.density)
    onNotify?.("success", `"${activeView.name}" reset to factory defaults`)
  }

  const toggleColumn = (key) => setColumnVisibility((prev) => ({ ...prev, [key]: !prev[key] }))

  const cyclePin = (key) =>
    setPinned((prev) => ({
      ...prev,
      [key]: prev[key] === "left" ? "right" : prev[key] === "right" ? null : "left",
    }))

  /* ─── Drag to reorder ───────────────────────────────────────────────── */
  const handleColumnDragStart = (e, key) => {
    setDraggedColumn(key)
    setDragHintRect(null)
    try {
      e.dataTransfer.effectAllowed = "move"
      e.dataTransfer.setData("text/plain", key)
    } catch {}
  }
  const handleColumnDragOver = (e, key) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
    if (key !== dragOverColumn) setDragOverColumn(key)
  }
  const handleColumnDrop = (e, key) => {
    e.preventDefault()
    if (!draggedColumn || draggedColumn === key) {
      setDraggedColumn(null)
      setDragOverColumn(null)
      return
    }
    setColumnOrder((prev) => {
      const next = [...prev]
      const fromIdx = next.indexOf(draggedColumn)
      const toIdx = next.indexOf(key)
      if (fromIdx === -1 || toIdx === -1) return prev
      next.splice(fromIdx, 1)
      next.splice(toIdx, 0, draggedColumn)
      return next
    })
    setDraggedColumn(null)
    setDragOverColumn(null)
  }
  const handleColumnDragEnd = () => {
    setDraggedColumn(null)
    setDragOverColumn(null)
  }

  /* ─── Widths + resize ─────────────────────────────────────────────────── */
  const widthOf = useCallback(
    (key) => columnWidths[key] ?? COLUMN_DEFS[key]?.width ?? FIXED_WIDTHS[key] ?? 148,
    [columnWidths],
  )

  const startResize = (e, key) => {
    e.preventDefault()
    e.stopPropagation()
    const startX = e.clientX
    const startWidth = widthOf(key)
    resizingRef.current = key
    setResizingColumn(key)

    const onMove = (ev) => {
      const next = Math.max(MIN_COLUMN_WIDTH, startWidth + (ev.clientX - startX))
      setColumnWidths((prev) => ({ ...prev, [key]: next }))
    }
    const onUp = () => {
      resizingRef.current = null
      setResizingColumn(null)
      document.body.style.cursor = ""
      document.body.style.userSelect = ""
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }

    document.body.style.cursor = "col-resize"
    document.body.style.userSelect = "none"
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
  }

  // Double-click a divider to put that column back to its default width.
  const resetColumnWidth = (key) =>
    setColumnWidths((prev) => ({
      ...prev,
      [key]: COLUMN_DEFS[key]?.width ?? FIXED_WIDTHS[key] ?? 148,
    }))

  const ColumnResizer = ({ colKey }) => (
    <div
      className="ad-resize"
      onMouseDown={(e) => startResize(e, colKey)}
      onDoubleClick={(e) => {
        e.stopPropagation()
        resetColumnWidth(colKey)
      }}
      onClick={(e) => e.stopPropagation()}
      onDragStart={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
      title="Drag to resize · double-click to reset"
      style={{ background: resizingColumn === colKey ? "rgba(255,255,255,0.35)" : undefined }}
    />
  )

  /* ─── Header filter + sort ──────────────────────────────────────────── */
  const openHeaderFilter = (type, event) => {
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    setHeaderFilterOpen((prev) => (prev?.type === type ? null : { type, rect }))
  }
  const closeHeaderFilter = () => setHeaderFilterOpen(null)

  const toggleSort = (key, event) => {
    event.stopPropagation()
    setSortConfig((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" }
      if (prev.dir === "asc") return { key, dir: "desc" }
      return null
    })
  }

  const FilterTrigger = ({ type, active }) => (
    <button
      type="button"
      onClick={(e) => openHeaderFilter(type, e)}
      className={`flex-shrink-0 w-5 h-5 flex items-center justify-center rounded transition-colors ${
        active ? "text-[#E4E4E4]" : "text-[#BCAE9C] hover:text-white"
      }`}
      title="Filter this column"
    >
      <SlidersHorizontal size={11} />
    </button>
  )

  const SortTrigger = ({ columnKey }) => {
    const isActive = sortConfig?.key === columnKey
    return (
      <button
        type="button"
        onClick={(e) => toggleSort(columnKey, e)}
        className={`flex-shrink-0 w-5 h-5 flex items-center justify-center rounded transition-colors ${
          isActive ? "text-[#E4E4E4]" : "text-[#BCAE9C] hover:text-white"
        }`}
        title={isActive ? (sortConfig.dir === "asc" ? "Sort descending" : "Clear sort") : "Sort ascending"}
      >
        {isActive ? sortConfig.dir === "asc" ? <ArrowUp size={11} /> : <ArrowDown size={11} /> : <ArrowUpDown size={11} />}
      </button>
    )
  }

  /* ─── Data ──────────────────────────────────────────────────────────── */
  const uniqueOf = useCallback(
    (accessor) => [...new Set(localDeals.map(accessor).filter((v) => v && v !== "-" && v !== "Not specified"))].sort(),
    [localDeals],
  )
  const engagementOptions = useMemo(() => uniqueOf((d) => d.engagementModel), [uniqueOf])
  const sectorOptions = useMemo(() => uniqueOf((d) => d.sectorExperience), [uniqueOf])
  const stageOptions = useMemo(() => uniqueOf((d) => d.smeStage), [uniqueOf])
  const statusOptions = useMemo(() => {
    const found = uniqueOf((d) => d.status)
    return found.length > 0 ? found : ENGAGED_STATUSES
  }, [uniqueOf])

  /* ─── Filtering + sorting ───────────────────────────────────────────── */
  const filteredDeals = useMemo(() => {
    const f = localFilters
    const matchesAny = (selected, value) =>
      selected.length === 0 || selected.some((v) => (value || "").toLowerCase().includes(v.toLowerCase()))
    const includesText = (needle, value) =>
      !needle.trim() || (value || "").toString().toLowerCase().includes(needle.toLowerCase().trim())

    const rows = localDeals.filter((d) => {
      if (!includesText(f.name, d.advisorName)) return false
      if (!matchesAny(f.engagementModel, d.engagementModel)) return false
      if (!matchesAny(f.sectorExperience, d.sectorExperience)) return false
      if (!includesText(f.dealAmount, d.dealAmount)) return false
      if (f.status.length > 0 && !f.status.includes(d.status)) return false
      if (!includesText(f.servicesDelivered, d.servicesDelivered)) return false
      if (!matchesAny(f.smeStage, d.smeStage)) return false

      const iso = toISODateOnly(d.startDate)
      if (f.startFrom && (!iso || iso < f.startFrom)) return false
      if (f.startTo && (!iso || iso > f.startTo)) return false

      const rating = Number(d.performanceRating) || 0
      if (rating < f.ratingRange[0] || rating > f.ratingRange[1]) return false

      const match = d.matchPercentage || 0
      if (match < f.matchRange[0] || match > f.matchRange[1]) return false

      return true
    })

    if (sortConfig?.key) {
      const accessors = {
        name: (r) => r.advisorName,
        engagementModel: (r) => r.engagementModel,
        sectorExperience: (r) => r.sectorExperience,
        startDate: (r) => toDateSafe(r.startDate)?.getTime() ?? 0,
        dealAmount: (r) => Number.parseFloat((r.dealAmount || "").toString().replace(/[^0-9.]/g, "")) || 0,
        status: (r) => r.status,
        rating: (r) => Number(r.performanceRating) || 0,
        matchPercentage: (r) => r.matchPercentage || 0,
        smeStage: (r) => r.smeStage,
        contactedAt: (r) => toDateSafe(r.contactedAt)?.getTime() ?? 0,
      }
      const accessor = accessors[sortConfig.key]
      if (accessor) {
        rows.sort((a, b) => {
          const av = accessor(a)
          const bv = accessor(b)
          if (typeof av === "number" && typeof bv === "number") {
            return sortConfig.dir === "asc" ? av - bv : bv - av
          }
          const cmp = (av || "").toString().localeCompare((bv || "").toString())
          return sortConfig.dir === "asc" ? cmp : -cmp
        })
      }
    }

    return rows
  }, [localDeals, localFilters, sortConfig])

  useEffect(() => {
    if (onCountChange) onCountChange(filteredDeals.length)
  }, [filteredDeals, onCountChange])

  /* ─── Filter chrome ─────────────────────────────────────────────────── */
  const f = localFilters
  const activeFilterCount =
    (f.name.trim() ? 1 : 0) +
    f.engagementModel.length +
    f.sectorExperience.length +
    (f.startFrom || f.startTo ? 1 : 0) +
    (f.dealAmount.trim() ? 1 : 0) +
    f.status.length +
    (f.ratingRange[0] > 0 || f.ratingRange[1] < 5 ? 1 : 0) +
    (f.matchRange[0] > 0 || f.matchRange[1] < 100 ? 1 : 0) +
    (f.servicesDelivered.trim() ? 1 : 0) +
    f.smeStage.length

  const clearAllFilters = () => {
    setLocalFilters({ ...EMPTY_FILTERS })
    setSortConfig(null)
  }

  const getFilterActive = (type) => {
    switch (type) {
      case "startDate":
        return !!f.startFrom || !!f.startTo
      case "rating":
        return f.ratingRange[0] > 0 || f.ratingRange[1] < 5
      case "matchPercentage":
        return f.matchRange[0] > 0 || f.matchRange[1] < 100
      default: {
        const v = f[type]
        if (Array.isArray(v)) return v.length > 0
        return typeof v === "string" ? !!v.trim() : false
      }
    }
  }

  const toggleChip = (field, value) =>
    setLocalFilters((p) => ({
      ...p,
      [field]: p[field].includes(value) ? p[field].filter((x) => x !== value) : [...p[field], value],
    }))

  /* ─── Layout: responsive collapse, pinning, offsets ─────────────────── */
  const maxPriority = viewportWidth < 640 ? 1 : viewportWidth < 1024 ? 3 : 99

  const visibleColumnKeys = useMemo(
    () => columnOrder.filter((key) => columnVisibility[key] && COLUMN_DEFS[key].priority <= maxPriority),
    [columnOrder, columnVisibility, maxPriority],
  )

  const collapsedByViewport = useMemo(
    () => columnOrder.filter((key) => columnVisibility[key] && COLUMN_DEFS[key].priority > maxPriority).length,
    [columnOrder, columnVisibility, maxPriority],
  )

  const orderedColumns = useMemo(() => {
    const left = visibleColumnKeys.filter((k) => pinned[k] === "left")
    const right = visibleColumnKeys.filter((k) => pinned[k] === "right")
    const middle = visibleColumnKeys.filter((k) => !pinned[k])
    return [...left, ...middle, ...right]
  }, [visibleColumnKeys, pinned])

  const nameWidth = widthOf(NAME_KEY)
  const actionWidth = widthOf(ACTION_KEY)

  const stickyOffsets = useMemo(() => {
    const offsets = {}
    let leftAcc = nameWidth
    orderedColumns.forEach((key) => {
      if (pinned[key] === "left") {
        offsets[key] = { side: "left", value: leftAcc }
        leftAcc += widthOf(key)
      }
    })
    let rightAcc = 0
    ;[...orderedColumns].reverse().forEach((key) => {
      if (pinned[key] === "right") {
        offsets[key] = { side: "right", value: rightAcc }
        rightAcc += widthOf(key)
      }
    })
    return offsets
  }, [orderedColumns, pinned, widthOf, nameWidth])

  const totalWidth = nameWidth + actionWidth + orderedColumns.reduce((sum, key) => sum + widthOf(key), 0)

  const cellPadding = density === "compact" ? "0.4rem 0.4rem" : "0.6rem 0.5rem"
  const headerPadding = density === "compact" ? "0.5rem 0.6rem" : "0.7rem 0.6rem"

  const tableCellStyle = {
    padding: cellPadding,
    borderBottom: "1px solid #E4E4E4",
    borderRight: "1px solid #E4E4E4",
    fontSize: "0.8rem",
    verticalAlign: "top",
    color: "#372C27",
    lineHeight: "1.3",
    overflow: "hidden",
  }

  const searchedColumns = DEFAULT_COLUMN_ORDER.filter((key) =>
    COLUMN_DEFS[key].label.toLowerCase().includes(columnSearch.toLowerCase()),
  )

  /* ─── Cells ─────────────────────────────────────────────────────────── */
  const renderCell = (key, d, rowBg) => {
    const offset = stickyOffsets[key]
    const stickyStyle = offset
      ? {
          position: "sticky",
          [offset.side]: `${offset.value}px`,
          zIndex: 9,
          backgroundColor: rowBg,
          boxShadow: offset.side === "left" ? "2px 0 0 #E4E4E4" : "-2px 0 0 #E4E4E4",
        }
      : {}
    const style = { ...tableCellStyle, ...stickyStyle }

    switch (key) {
      case "engagementModel":
        return (
          <td key={key} style={style}>
            <span className="inline-block px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#372C27] text-[10px] font-medium">
              {d.engagementModel || "-"}
            </span>
          </td>
        )

      case "startDate":
        return (
          <td key={key} style={style}>
            {formatDateValue(d.startDate) || <span className="text-[#6B6B6B]">-</span>}
          </td>
        )

      case "contactedAt":
        return (
          <td key={key} style={style}>
            {formatDateValue(d.contactedAt) || <span className="text-[#6B6B6B]">-</span>}
          </td>
        )

      case "status": {
        const s = statusStyle(d.status)
        return (
          <td key={key} style={style}>
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
              style={{ backgroundColor: s.color, color: s.textColor }}
            >
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.textColor }} />
              {d.status}
            </span>
          </td>
        )
      }

      case "rating": {
        const rating = Number(d.performanceRating) || 0
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            <div className="flex flex-col items-center gap-1">
              <StarRating 
                rating={rating} 
                size={14} 
                interactive={true}
                dealId={d.id}
                onRatingChange={handleRatingChange}
              />
              <span className="text-[11px] font-semibold text-[#754A2D]">
                {rating > 0 ? `${rating}/5` : "Click to rate"}
              </span>
            </div>
          </td>
        )
      }

      case "matchPercentage":
        return (
          <td key={key} style={{ ...style, textAlign: "center" }}>
            <span className="font-semibold text-[#754A2D]">{d.matchPercentage || 0}%</span>
          </td>
        )

      default:
        return (
          <td key={key} style={style}>
            <TruncatedText text={d[key]} maxLength={26} />
          </td>
        )
    }
  }

  if (loading) {
    return <div className="p-10 text-center text-[#754A2D] text-sm">Loading deals...</div>
  }

  /* ═══════════════════════════════════════════════════════════════════════
     Render
     ═══════════════════════════════════════════════════════════════════════ */
  return (
    <div style={{ width: "100%" }}>
      {/* Toolbar */}
      <div className="bg-[#F6F5F2] rounded-t-2xl p-4 border border-[#E4E4E4] border-b-0 shadow-sm">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold text-[#372C27] m-0">Successful Deals</h2>
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white text-[#372C27] border border-[#BCAE9C]">
              <LayoutGrid size={12} className="text-[#754A2D] flex-shrink-0" />
              Viewing: {activeView.name}
              {activeView.description && <span className="font-normal text-[#6B6B6B]"> — {activeView.description}</span>}
            </span>
            {activeFilterCount > 0 && (
              <>
                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FFF1DC] text-[#B86E00] border border-[#B86E00]/30">
                  <SlidersHorizontal size={12} /> {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""} active
                </span>
                <button
                  onClick={clearAllFilters}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#9E6E3C] hover:text-[#372C27] hover:bg-white border border-[#E4E4E4] transition-colors"
                >
                  Clear all filters
                </button>
              </>
            )}
            {collapsedByViewport > 0 && (
              <span className="px-3 py-1.5 rounded-xl text-xs font-medium text-[#6B6B6B] border border-[#E4E4E4]">
                {collapsedByViewport} column{collapsedByViewport > 1 ? "s" : ""} hidden on this screen size
              </span>
            )}
          </div>

          <div className="relative">
            <button
              onClick={(e) => {
                if (showCustomizeMenu) {
                  setShowCustomizeMenu(false)
                  setCustomizeMenuRect(null)
                } else {
                  setCustomizeMenuRect(e.currentTarget.getBoundingClientRect())
                  setShowCustomizeMenu(true)
                  setShowNewViewForm(false)
                  setEditingViewMeta(null)
                }
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[#BCAE9C] rounded-xl text-sm text-[#372C27] hover:bg-[#F2F0E6] transition-all shadow-sm"
            >
              <SlidersHorizontal size={16} /> Customize Table{" "}
              <ChevronDown size={14} className={`transition-transform ${showCustomizeMenu ? "rotate-180" : ""}`} />
            </button>

            {showCustomizeMenu &&
              customizeMenuRect &&
              (() => {
                const panelWidth = 340
                const margin = 12
                let left = customizeMenuRect.right - panelWidth
                left = Math.min(Math.max(left, margin), window.innerWidth - panelWidth - margin)
                const spaceBelow = window.innerHeight - customizeMenuRect.bottom - margin - 8
                const spaceAbove = customizeMenuRect.top - margin - 8
                const openUpward = spaceBelow < 320 && spaceAbove > spaceBelow
                const maxHeight = Math.max(200, Math.min(640, openUpward ? spaceAbove : spaceBelow))
                const top = openUpward ? undefined : customizeMenuRect.bottom + 8
                const bottom = openUpward ? window.innerHeight - customizeMenuRect.top + 8 : undefined
                const allViews = Object.values(viewsState.views).sort((a, b) =>
                  a.builtin ? -1 : b.builtin ? 1 : a.name.localeCompare(b.name),
                )

                return (
                  <PopupPortal>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => {
                        setShowCustomizeMenu(false)
                        setCustomizeMenuRect(null)
                        setShowNewViewForm(false)
                        setEditingViewMeta(null)
                      }}
                    />
                    <div
                      className="fixed bg-white rounded-2xl shadow-2xl border border-[#E4E4E4] p-5 z-50 overflow-y-auto"
                      style={{ left, width: panelWidth, top, bottom, maxHeight }}
                    >
                      <h4 className="text-sm font-semibold text-[#372C27] mb-1">Views</h4>
                      <p className="text-xs text-[#6B6B6B] mb-3">Edits below auto-save into whichever view is selected.</p>
                      <div className="space-y-1 mb-3">
                        {allViews.map((view) => {
                          const isActive = view.id === viewsState.activeViewId
                          const isEditing = editingViewMeta?.id === view.id
                          if (isEditing) {
                            return (
                              <div key={view.id} className="p-2.5 rounded-lg border border-[#BCAE9C] bg-[#F6F5F2] space-y-2">
                                {!view.builtin ? (
                                  <input
                                    autoFocus
                                    value={editingViewMeta.name}
                                    onChange={(e) => setEditingViewMeta((prev) => ({ ...prev, name: e.target.value }))}
                                    placeholder="View name"
                                    className="w-full px-2.5 py-1.5 border border-[#BCAE9C] rounded-lg text-sm"
                                  />
                                ) : (
                                  <p className="text-sm font-semibold text-[#372C27]">
                                    Default <span className="font-normal text-[#6B6B6B] text-xs">(name can't be changed)</span>
                                  </p>
                                )}
                                <textarea
                                  value={editingViewMeta.description}
                                  onChange={(e) => setEditingViewMeta((prev) => ({ ...prev, description: e.target.value }))}
                                  placeholder="Description (optional) — what is this view for?"
                                  rows={2}
                                  className="w-full px-2.5 py-1.5 border border-[#BCAE9C] rounded-lg text-xs resize-none"
                                />
                                <div className="flex justify-end gap-2">
                                  <button onClick={() => setEditingViewMeta(null)} className="px-2.5 py-1 text-xs text-[#754A2D] hover:text-[#372C27]">
                                    Cancel
                                  </button>
                                  <button onClick={saveViewMeta} className="px-2.5 py-1 bg-[#754A2D] text-white rounded-lg text-xs font-semibold">
                                    Save
                                  </button>
                                </div>
                              </div>
                            )
                          }
                          return (
                            <div
                              key={view.id}
                              className={`flex items-start justify-between gap-2 px-2.5 py-2 rounded-lg ${isActive ? "bg-[#F2F0E6]" : "hover:bg-[#F6F5F2]"}`}
                            >
                              <button onClick={() => switchToView(view.id)} className="flex-1 text-left min-w-0">
                                <div className="flex items-center gap-1.5">
                                  {isActive && <CheckCircle size={12} className="text-[#754A2D] flex-shrink-0" />}
                                  <span className={`text-sm ${isActive ? "font-semibold text-[#372C27]" : "text-[#372C27]"}`}>{view.name}</span>
                                  {view.builtin && (
                                    <span className="text-[10px] uppercase tracking-wide text-[#6B6B6B] font-semibold">Built-in</span>
                                  )}
                                </div>
                                {view.description && <p className="text-xs text-[#6B6B6B] mt-0.5 truncate">{view.description}</p>}
                              </button>
                              <div className="flex items-center gap-0.5 flex-shrink-0">
                                <button onClick={() => startEditingViewMeta(view)} title="Rename / edit description" className="text-[#6B6B6B] hover:text-[#754A2D] p-1">
                                  <Settings size={13} />
                                </button>
                                {!view.builtin && (
                                  <button onClick={() => removeView(view.id)} title="Delete view" className="text-[#6B6B6B] hover:text-red-500 p-1">
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      {showNewViewForm ? (
                        <div className="space-y-2 mb-1">
                          <input
                            autoFocus
                            value={newViewName}
                            onChange={(e) => setNewViewName(e.target.value)}
                            placeholder="New view name..."
                            className="w-full px-2.5 py-1.5 border border-[#BCAE9C] rounded-lg text-sm"
                          />
                          <textarea
                            value={newViewDescription}
                            onChange={(e) => setNewViewDescription(e.target.value)}
                            placeholder="Description (optional) — what is this view for?"
                            rows={2}
                            className="w-full px-2.5 py-1.5 border border-[#BCAE9C] rounded-lg text-xs resize-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => {
                                setShowNewViewForm(false)
                                setNewViewName("")
                                setNewViewDescription("")
                              }}
                              className="px-2.5 py-1 text-xs text-[#754A2D] hover:text-[#372C27]"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={createNewView}
                              disabled={!newViewName.trim()}
                              className="px-3 py-1.5 bg-[#754A2D] text-white rounded-lg text-xs font-semibold disabled:opacity-40"
                            >
                              Create view
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setShowNewViewForm(true)}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 border border-dashed border-[#BCAE9C] rounded-lg text-xs font-semibold text-[#754A2D] hover:bg-[#F6F5F2]"
                        >
                          <Plus size={13} /> New view from current layout
                        </button>
                      )}

                      <div className="border-t border-[#E4E4E4] my-4" />
                      <h4 className="text-sm font-semibold text-[#372C27] mb-3">Columns</h4>

                      <div className="relative mb-3">
                        <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B6B6B] pointer-events-none" />
                        <input
                          value={columnSearch}
                          onChange={(e) => setColumnSearch(e.target.value)}
                          placeholder="Search columns..."
                          className="w-full pl-7 pr-2.5 py-1.5 border border-[#BCAE9C] rounded-lg text-xs"
                        />
                      </div>

                      <p className="text-xs text-[#6B6B6B] mb-3 flex items-center gap-1.5">
                        <GripVertical size={12} className="flex-shrink-0" /> Drag a header to reorder, drag its right edge to
                        resize. Every column resizes, including the pinned ones.
                      </p>

                      <div className="flex items-center gap-3 py-1.5 px-2 rounded-lg opacity-75">
                        <input type="checkbox" checked disabled className="rounded border-[#BCAE9C]" />
                        <span className="text-sm text-[#372C27] flex-1">Advisor Name</span>
                        <span className="text-[10px] uppercase tracking-wide text-[#6B6B6B] font-semibold">Pinned</span>
                      </div>
                      <div className="flex items-center gap-3 py-1.5 px-2 rounded-lg opacity-75">
                        <input type="checkbox" checked disabled className="rounded border-[#BCAE9C]" />
                        <span className="text-sm text-[#372C27] flex-1">Action</span>
                        <span className="text-[10px] uppercase tracking-wide text-[#6B6B6B] font-semibold">Always last</span>
                      </div>
                      <div className="border-t border-[#E4E4E4] my-2" />

                      {searchedColumns.length === 0 && <p className="text-xs text-[#6B6B6B] px-2 py-1.5">No columns match that search.</p>}
                      {searchedColumns.map((key) => (
                        <div key={key} className="flex items-center gap-2 py-1.5 px-2 rounded-lg hover:bg-[#F6F5F2]">
                          <label className="flex items-center gap-3 flex-1 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              checked={columnVisibility[key] || false}
                              onChange={() => toggleColumn(key)}
                              className="rounded border-[#BCAE9C] text-[#754A2D]"
                            />
                            <span className="text-sm text-[#372C27] truncate">{COLUMN_DEFS[key].label}</span>
                          </label>
                          <button
                            onClick={() => cyclePin(key)}
                            title={
                              pinned[key] === "left"
                                ? "Pinned left — click to pin right"
                                : pinned[key] === "right"
                                  ? "Pinned right — click to unpin"
                                  : "Pin left"
                            }
                            className={`p-1 rounded flex-shrink-0 ${pinned[key] ? "text-[#754A2D]" : "text-[#BCAE9C] hover:text-[#754A2D]"}`}
                          >
                            {pinned[key] ? <Pin size={13} /> : <PinOff size={13} />}
                          </button>
                          <span className="text-[10px] text-[#6B6B6B] w-7 text-right flex-shrink-0">
                            {pinned[key] === "left" ? "L" : pinned[key] === "right" ? "R" : ""}
                          </span>
                        </div>
                      ))}

                      <div className="border-t border-[#E4E4E4] my-4" />
                      <h4 className="text-sm font-semibold text-[#372C27] mb-3">Density</h4>
                      <div className="flex gap-1.5">
                        {[
                          { key: "comfortable", label: "Comfortable" },
                          { key: "compact", label: "Compact" },
                        ].map((d) => (
                          <button
                            key={d.key}
                            onClick={() => setDensity(d.key)}
                            className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                              density === d.key ? "bg-[#754A2D] text-white" : "bg-[#F2F0E6] text-[#372C27] hover:bg-[#E4E4E4]"
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>

                      <div className="border-t border-[#E4E4E4] my-4" />
                      <button
                        onClick={resetActiveViewToDefault}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#9E6E3C] hover:text-[#372C27] hover:bg-[#F6F5F2] border border-[#E4E4E4]"
                      >
                        <RotateCcw size={12} /> Reset "{activeView.name}" to factory defaults
                      </button>
                    </div>
                  </PopupPortal>
                )
              })()}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-b-2xl border border-[#E4E4E4] shadow-lg overflow-hidden">
        <div className="overflow-auto" style={{ maxHeight: "70vh" }}>
          <style>{`
            .ad-th { position: sticky !important; color: #F6F5F2 !important; vertical-align: top !important; }
            .ad-th-draggable { cursor: grab; }
            .ad-th-draggable:active { cursor: grabbing; }
            .ad-th-row { display: flex; align-items: flex-start; gap: 2px; min-width: 0; }
            .ad-th-label {
              flex: 1 1 auto; min-width: 0;
              display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
              overflow: hidden; white-space: normal;
              overflow-wrap: normal; word-break: normal; hyphens: none;
              line-height: 1.2; letter-spacing: 0.02em;
            }
            .ad-th-tools { display: flex; align-items: center; flex-shrink: 0; }
            .ad-th-grip { position: absolute; left: 3px; top: 10px; opacity: 0; transition: opacity .15s; }
            .ad-th:hover .ad-th-grip { opacity: .45; }
            .ad-resize { position: absolute; top: 0; right: 0; width: 6px; height: 100%; cursor: col-resize; z-index: 5; }
            .ad-resize:hover { background: rgba(255,255,255,0.25); }
          `}</style>

          <table
            style={{
              borderCollapse: "separate",
              borderSpacing: 0,
              background: "white",
              fontSize: "0.8rem",
              backgroundColor: "#F6F5F2",
              tableLayout: "fixed",
              width: totalWidth,
              minWidth: "100%",
            }}
          >
            <thead>
              <tr>
                {/* Advisor Name — pinned first column */}
                <th
                  className="ad-th font-semibold uppercase tracking-wider text-xs top-0 left-0 z-30 text-left"
                  style={{
                    backgroundColor: "#372C27",
                    width: nameWidth,
                    padding: headerPadding,
                    borderBottom: "1px solid #E4E4E4",
                    boxShadow: "2px 0 0 #E4E4E4",
                  }}
                >
                  <div className="ad-th-row">
                    <span className="ad-th-label" title="Advisor Name">
                      Advisor Name
                    </span>
                    <span className="ad-th-tools">
                      <SortTrigger columnKey="name" />
                      <FilterTrigger type="name" active={!!localFilters.name.trim()} />
                      <HeaderInfoTooltip text={NAME_TOOLTIP} />
                    </span>
                  </div>
                  <ColumnResizer colKey={NAME_KEY} />
                </th>

                {orderedColumns.map((key) => {
                  const col = COLUMN_DEFS[key]
                  const isDragging = draggedColumn === key
                  const isDragOver = dragOverColumn === key && draggedColumn !== key
                  const offset = stickyOffsets[key]

                  return (
                    <th
                      key={key}
                      draggable={!resizingColumn}
                      onDragStart={(e) => handleColumnDragStart(e, key)}
                      onDragOver={(e) => handleColumnDragOver(e, key)}
                      onDrop={(e) => handleColumnDrop(e, key)}
                      onDragEnd={handleColumnDragEnd}
                      onMouseEnter={(e) => setDragHintRect(e.currentTarget.getBoundingClientRect())}
                      onMouseLeave={() => setDragHintRect(null)}
                      className={`ad-th ad-th-draggable font-semibold uppercase tracking-wider text-xs top-0 select-none transition-opacity ${
                        col.align === "center" ? "text-center" : "text-left"
                      } ${isDragging ? "opacity-40" : ""}`}
                      style={{
                        width: widthOf(key),
                        padding: headerPadding,
                        backgroundColor: isDragOver ? "#5a423b" : "#372C27",
                        zIndex: offset ? 25 : 20,
                        borderBottom: "1px solid #E4E4E4",
                        borderRight: "1px solid #E4E4E4",
                        ...(offset
                          ? {
                              [offset.side]: `${offset.value}px`,
                              boxShadow: offset.side === "left" ? "2px 0 0 #E4E4E4" : "-2px 0 0 #E4E4E4",
                            }
                          : {}),
                      }}
                    >
                      <GripVertical size={11} className="ad-th-grip" />
                      <div className={`ad-th-row ${col.align === "center" ? "justify-center" : ""}`}>
                        <span className="ad-th-label" title={col.label}>
                          {col.label}
                        </span>
                        <span className="ad-th-tools">
                          {pinned[key] && <Pin size={10} className="opacity-60 mt-0.5" />}
                          {col.sortable && <SortTrigger columnKey={key} />}
                          {col.filterType && <FilterTrigger type={col.filterType} active={getFilterActive(col.filterType)} />}
                          <HeaderInfoTooltip text={col.tooltip} />
                        </span>
                      </div>
                      <ColumnResizer colKey={key} />
                    </th>
                  )
                })}

                {/* Action column */}
                <th
                  className="ad-th text-center font-semibold uppercase tracking-wider text-xs top-0 z-20"
                  style={{
                    backgroundColor: "#372C27",
                    width: actionWidth,
                    padding: headerPadding,
                    borderBottom: "1px solid #E4E4E4",
                  }}
                >
                  <div className="ad-th-row justify-center">
                    <span className="ad-th-label">Action</span>
                    <HeaderInfoTooltip text={ACTION_TOOLTIP} />
                  </div>
                  <ColumnResizer colKey={ACTION_KEY} />
                </th>
              </tr>
            </thead>

            <tbody>
              {filteredDeals.length === 0 ? (
                <tr>
                  <td
                    colSpan={orderedColumns.length + 2}
                    style={{ ...tableCellStyle, textAlign: "center", padding: "3rem 1rem", borderRight: "none" }}
                  >
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 rounded-full bg-[#F2F0E6] flex items-center justify-center">
                        <Trophy size={26} className="text-[#754A2D] opacity-50" />
                      </div>
                      <p className="text-sm font-semibold text-[#372C27] m-0">
                        {localDeals.length === 0 ? "No successful deals yet" : "No deals match these filters"}
                      </p>
                      <p className="text-xs text-[#6B6B6B] m-0">
                        {localDeals.length === 0
                          ? "When an advisor accepts and the engagement begins, it appears here."
                          : "Clear a filter to widen the results."}
                      </p>
                      {activeFilterCount > 0 && localDeals.length > 0 && (
                        <button onClick={clearAllFilters} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#754A2D] text-white">
                          Clear all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredDeals.map((d) => {
                  const rowBg = hoveredRow === d.id ? "#fdf8f4" : "#ffffff"

                  return (
                    <tr
                      key={d.id}
                      onMouseEnter={() => setHoveredRow(d.id)}
                      onMouseLeave={() => setHoveredRow(null)}
                      style={{ backgroundColor: rowBg, transition: "background-color .15s" }}
                    >
                      {/* Advisor Name — pinned left */}
                      <td
                        className="sticky left-0 z-10"
                        style={{
                          ...tableCellStyle,
                          width: nameWidth,
                          backgroundColor: rowBg,
                          borderRight: "none",
                          boxShadow: "2px 0 0 #E4E4E4",
                        }}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-[#372C27] break-words text-sm">{d.advisorName}</span>
                          <button
                            onClick={() => setSelectedDeal(d)}
                            className="text-[#6B6B6B] hover:text-[#754A2D] flex-shrink-0"
                            aria-label={`View deal with ${d.advisorName}`}
                            title="View deal"
                          >
                            <Eye size={13} />
                          </button>
                        </div>
                        {d.sectorExperience && d.sectorExperience !== "-" && (
                          <div className="text-[10px] text-[#6B6B6B] mt-0.5">{d.sectorExperience}</div>
                        )}
                      </td>

                      {orderedColumns.map((key) => renderCell(key, d, rowBg))}

                      {/* Action column with View Deal button */}
                      <td
                        style={{
                          ...tableCellStyle,
                          width: actionWidth,
                          borderRight: "none",
                          backgroundColor: rowBg,
                          textAlign: "center",
                        }}
                      >
                        <button
                          onClick={() => setSelectedDeal(d)}
                          title="View Deal"
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all text-white hover:shadow-md hover:brightness-105"
                          style={{ width: `${Math.max(96, actionWidth - 34)}px`, height: "34px", backgroundColor: "#754A2D" }}
                        >
                          <ArrowRight size={13} className="flex-shrink-0" />
                          <span className="truncate">View Deal</span>
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drag-to-reorder hint */}
      {dragHintRect && !draggedColumn && (
        <PopupPortal>
          <div
            className="fixed z-[1200] bg-[#372C27] text-[#F6F5F2] text-xs rounded-lg px-3 py-2 shadow-2xl pointer-events-none normal-case font-normal flex items-center gap-1.5"
            style={{
              top: dragHintRect.bottom + 8,
              left: Math.min(Math.max(dragHintRect.left, 12), window.innerWidth - 210),
              width: "200px",
            }}
          >
            <GripVertical size={12} className="flex-shrink-0" /> Drag to reorder · edge to resize
          </div>
        </PopupPortal>
      )}

      {/* Column header filter popover */}
      {headerFilterOpen && (
        <PopupPortal>
          <div className="fixed inset-0 z-[1090]" onClick={closeHeaderFilter} />
          <div
            className="fixed z-[1091] bg-white rounded-2xl shadow-2xl border border-[#E4E4E4] p-4"
            style={{
              top: headerFilterOpen.rect.bottom + 8,
              left: Math.min(Math.max(headerFilterOpen.rect.left - 20, 12), window.innerWidth - 312),
              width: "300px",
              maxHeight: "70vh",
              overflowY: "auto",
            }}
          >
            {headerFilterOpen.type === "startDate" && (
              <>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-xs font-semibold text-[#372C27]">Start date</label>
                  {(localFilters.startFrom || localFilters.startTo) && (
                    <button
                      onClick={() => setLocalFilters((p) => ({ ...p, startFrom: "", startTo: "" }))}
                      className="text-xs text-[#9E6E3C] hover:text-[#372C27] font-medium"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={localFilters.startFrom}
                    onChange={(e) => setLocalFilters((p) => ({ ...p, startFrom: e.target.value }))}
                    className="flex-1 px-2 py-1.5 border border-[#BCAE9C] rounded-lg text-xs"
                  />
                  <span className="text-[#754A2D] text-xs">to</span>
                  <input
                    type="date"
                    value={localFilters.startTo}
                    onChange={(e) => setLocalFilters((p) => ({ ...p, startTo: e.target.value }))}
                    className="flex-1 px-2 py-1.5 border border-[#BCAE9C] rounded-lg text-xs"
                  />
                </div>
              </>
            )}

            {headerFilterOpen.type === "rating" && (
              <>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-xs font-semibold text-[#372C27]">
                    Rating: {localFilters.ratingRange[0]} - {localFilters.ratingRange[1]}
                  </label>
                  {(localFilters.ratingRange[0] > 0 || localFilters.ratingRange[1] < 5) && (
                    <button
                      onClick={() => setLocalFilters((p) => ({ ...p, ratingRange: [0, 5] }))}
                      className="text-xs text-[#9E6E3C] hover:text-[#372C27] font-medium"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3 mb-3">
                  <input
                    type="number"
                    min="0"
                    max="5"
                    step="0.5"
                    value={localFilters.ratingRange[0]}
                    onChange={(e) =>
                      setLocalFilters((p) => ({
                        ...p,
                        ratingRange: [Math.min(Number.parseFloat(e.target.value) || 0, p.ratingRange[1]), p.ratingRange[1]],
                      }))
                    }
                    className="w-16 px-2 py-1.5 border border-[#BCAE9C] rounded-lg text-sm text-center"
                  />
                  <span className="text-[#754A2D]">to</span>
                  <input
                    type="number"
                    min="0"
                    max="5"
                    step="0.5"
                    value={localFilters.ratingRange[1]}
                    onChange={(e) =>
                      setLocalFilters((p) => ({
                        ...p,
                        ratingRange: [p.ratingRange[0], Math.max(Number.parseFloat(e.target.value) || 0, p.ratingRange[0])],
                      }))
                    }
                    className="w-16 px-2 py-1.5 border border-[#BCAE9C] rounded-lg text-sm text-center"
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="5"
                  step="0.5"
                  value={localFilters.ratingRange[0]}
                  onChange={(e) =>
                    setLocalFilters((p) => ({ ...p, ratingRange: [Number.parseFloat(e.target.value), p.ratingRange[1]] }))
                  }
                  className="w-full accent-[#754A2D]"
                />
              </>
            )}

            {headerFilterOpen.type === "matchPercentage" && (
              <>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-xs font-semibold text-[#372C27]">
                    Match %: {localFilters.matchRange[0]} - {localFilters.matchRange[1]}
                  </label>
                  {(localFilters.matchRange[0] > 0 || localFilters.matchRange[1] < 100) && (
                    <button
                      onClick={() => setLocalFilters((p) => ({ ...p, matchRange: [0, 100] }))}
                      className="text-xs text-[#9E6E3C] hover:text-[#372C27] font-medium"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3 mb-3">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={localFilters.matchRange[0]}
                    onChange={(e) =>
                      setLocalFilters((p) => ({
                        ...p,
                        matchRange: [Math.min(Number.parseInt(e.target.value, 10) || 0, p.matchRange[1]), p.matchRange[1]],
                      }))
                    }
                    className="w-16 px-2 py-1.5 border border-[#BCAE9C] rounded-lg text-sm text-center"
                  />
                  <span className="text-[#754A2D]">to</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={localFilters.matchRange[1]}
                    onChange={(e) =>
                      setLocalFilters((p) => ({
                        ...p,
                        matchRange: [p.matchRange[0], Math.max(Number.parseInt(e.target.value, 10) || 0, p.matchRange[0])],
                      }))
                    }
                    className="w-16 px-2 py-1.5 border border-[#BCAE9C] rounded-lg text-sm text-center"
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={localFilters.matchRange[0]}
                  onChange={(e) =>
                    setLocalFilters((p) => ({ ...p, matchRange: [Number.parseInt(e.target.value, 10), p.matchRange[1]] }))
                  }
                  className="w-full accent-[#754A2D]"
                />
              </>
            )}

            {[
              { type: "name", label: "Advisor name", placeholder: "Search name..." },
              { type: "dealAmount", label: "Deal Value", placeholder: "Search value..." },
              { type: "servicesDelivered", label: "Services Delivered", placeholder: "Search services..." },
            ].map(
              ({ type, label, placeholder }) =>
                headerFilterOpen.type === type && (
                  <div key={type}>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-[#372C27]">{label}</label>
                      {localFilters[type] && (
                        <button
                          onClick={() => setLocalFilters((p) => ({ ...p, [type]: "" }))}
                          className="text-xs text-[#9E6E3C] hover:text-[#372C27] font-medium"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      autoFocus
                      type="text"
                      value={localFilters[type]}
                      onChange={(e) => setLocalFilters((p) => ({ ...p, [type]: e.target.value }))}
                      placeholder={placeholder}
                      className="w-full px-3 py-2 border border-[#BCAE9C] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#754A2D]/20"
                    />
                  </div>
                ),
            )}

            {[
              { type: "engagementModel", label: "Engagement Model", options: engagementOptions },
              { type: "sectorExperience", label: "Sector", options: sectorOptions },
              { type: "status", label: "Status", options: statusOptions },
              { type: "smeStage", label: "Business Stage", options: stageOptions },
            ].map(
              ({ type, label, options }) =>
                headerFilterOpen.type === type && (
                  <div key={type}>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-xs font-semibold text-[#372C27]">{label}</label>
                      {localFilters[type].length > 0 && (
                        <button
                          onClick={() => setLocalFilters((p) => ({ ...p, [type]: [] }))}
                          className="text-xs text-[#9E6E3C] hover:text-[#372C27] font-medium"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-[220px] overflow-y-auto">
                      {options.length === 0 && <span className="text-xs text-[#6B6B6B]">No data available</span>}
                      {options.map((value) => (
                        <button
                          key={value}
                          onClick={() => toggleChip(type, value)}
                          className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                            localFilters[type].includes(value)
                              ? "bg-[#754A2D] text-white"
                              : "bg-[#F2F0E6] text-[#372C27] hover:bg-[#E4E4E4]"
                          }`}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                  </div>
                ),
            )}
          </div>
        </PopupPortal>
      )}

      {/* Deal detail modal */}
      {selectedDeal &&
        createPortal(
          <div
            className="fixed inset-0 flex items-center justify-center z-[1000] p-4"
            style={{ backgroundColor: "rgba(62,39,35,0.85)", backdropFilter: "blur(4px)" }}
            onClick={() => setSelectedDeal(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-[820px] w-full max-h-[90vh] overflow-y-auto shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-gradient-to-br from-[#372C27] to-[#754A2D] p-4 text-white sticky top-0 z-10">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 flex items-center gap-2">
                    <Trophy size={20} className="text-[#F2F0E6] flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F2F0E6] uppercase tracking-wider">Successful deal</p>
                      <h3 className="text-sm font-bold mt-0.5 truncate">{selectedDeal.advisorName}</h3>
                    </div>
                  </div>
                  <button onClick={() => setSelectedDeal(null)} className="text-white/70 hover:text-white p-1 flex-shrink-0">
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="p-6">
                <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
                  {[
                    ["Engagement model", selectedDeal.engagementModel],
                    ["Sector", selectedDeal.sectorExperience],
                    ["Business stage", selectedDeal.smeStage],
                    ["Start date", formatDateValue(selectedDeal.startDate) || "-"],
                    ["Date contacted", formatDateValue(selectedDeal.contactedAt) || "-"],
                    ["Deal value", selectedDeal.dealAmount],
                    ["Match at connection", `${selectedDeal.matchPercentage || 0}%`],
                    ["Status", selectedDeal.status],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-[#F6F5F2] border border-[#E4E4E4] rounded-lg p-3 text-sm text-[#372C27]">
                      <div className="text-[10px] uppercase tracking-wide text-[#6B6B6B] font-semibold mb-1">{label}</div>
                      {value || "-"}
                    </div>
                  ))}
                </div>

                <div className="bg-[#F6F5F2] border border-[#E4E4E4] rounded-lg p-4 mt-4">
                  <div className="text-[10px] uppercase tracking-wide text-[#6B6B6B] font-semibold mb-1">
                    Services delivered
                  </div>
                  <p className="text-sm text-[#754A2D] m-0 leading-relaxed">{selectedDeal.servicesDelivered || "-"}</p>
                </div>

                <div className="bg-[#F6F5F2] border border-[#E4E4E4] rounded-lg p-4 mt-4">
                  <div className="text-[10px] uppercase tracking-wide text-[#6B6B6B] font-semibold mb-2">Rating</div>
                  {Number(selectedDeal.performanceRating) > 0 ? (
                    <div className="flex items-center gap-3">
                      <StarRating rating={Number(selectedDeal.performanceRating)} size={18} interactive={false} />
                      <span className="text-base font-bold text-[#754A2D]">{selectedDeal.performanceRating}/5</span>
                    </div>
                  ) : (
                    <p className="text-sm text-[#6B6B6B] m-0">Not rated yet.</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end p-6 border-t border-[#E4E4E4]">
                <button onClick={() => setSelectedDeal(null)} className="px-5 py-2.5 rounded-lg bg-[#754A2D] text-white text-sm font-semibold">
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Tab shell
   ════════════════════════════════════════════════════════════════════════ */
const AdvisorTabbedTables = ({ filters, stageFilter, onConnectionRequested }) => {
  const [activeTab, setActiveTab] = useState("my-matches")
  const [matchesCount, setMatchesCount] = useState(0)
  const [dealsCount, setDealsCount] = useState(0)
  const [engagements, setEngagements] = useState([])
  const [loadingDeals, setLoadingDeals] = useState(true)
  const [notification, setNotification] = useState(null)
  const { effectiveUserId, resolved } = useEffectiveUserId()

  const notify = useCallback((type, message) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 3000)
  }, [])

  useEffect(() => {
    if (!resolved) return undefined
    if (!effectiveUserId) {
      setLoadingDeals(false)
      return undefined
    }

    const unsubscribe = onSnapshot(
      query(collection(db, SME_ADVISOR_COLLECTION), where("smeId", "==", effectiveUserId)),
      (snapshot) => {
        const rows = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((r) => ENGAGED_STATUSES.includes(normalizeAdvisorStatus(r.status)))
          .map((r) => ({
            id: r.id,
            advisorId: r.advisorId,
            advisorName: r.advisorName || "Advisor",
            engagementModel: r.advisorEngagementModel || r.engagementModel || "-",
            sectorExperience: r.advisorSector || "-",
            smeStage: r.smeStage || "-",
            startDate: r.engagementStartAt || r.acceptedAt || r.createdAt || null,
            contactedAt: r.smeActedAt || r.createdAt || null,
            dealAmount: r.dealAmount || r.contractValue || "-",
            status: normalizeAdvisorStatus(r.status),
            performanceRating: r.performanceRating ?? 0,
            matchPercentage: r.matchPercentage ?? 0,
            servicesDelivered: r.servicesDelivered || "Advisory services",
          }))
        setEngagements(rows)
        setLoadingDeals(false)
      },
      (error) => {
        console.error("Advisor deals listener failed:", error)
        setLoadingDeals(false)
      },
    )

    return () => unsubscribe()
  }, [effectiveUserId, resolved])

  const TABS = [
    { id: "my-matches", label: "Advisor Matches", icon: Users, count: matchesCount },
    { id: "successful-deals", label: "Successful Deals", icon: Trophy, count: dealsCount },
  ]

  return (
    <div style={{ maxWidth: "100%", margin: "0 auto", padding: 0 }}>
      {/* Inline banner */}
      {notification && (
        <div
          className={`px-4 py-3 rounded-xl text-sm font-medium border mb-3 ${
            notification.type === "success"
              ? "bg-green-50 text-green-800 border-green-200"
              : notification.type === "warning"
                ? "bg-amber-50 text-amber-800 border-amber-200"
                : notification.type === "info"
                  ? "bg-[#F6F5F2] text-[#372C27] border-[#E4E4E4]"
                  : "bg-red-50 text-red-800 border-red-200"
          }`}
        >
          <div className="flex items-center justify-between">
            <span>{notification.message}</span>
            <button onClick={() => setNotification(null)} className="ml-2 text-current opacity-50 hover:opacity-100">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <div className="flex gap-1 p-1 bg-[#F2F0E6] rounded-t-2xl border border-[#E4E4E4] border-b-0">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold transition-all min-h-[52px] ${
                isActive ? "bg-[#372C27] text-[#F6F5F2] shadow-md" : "bg-transparent text-[#754A2D] hover:bg-white hover:text-[#372C27]"
              }`}
            >
              <Icon size={17} className="flex-shrink-0" />
              <span className="whitespace-nowrap">{tab.label}</span>
              <span
                className={`flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-bold flex-shrink-0 ${
                  isActive ? "bg-white/15 text-[#F6F5F2]" : "bg-white text-[#754A2D] border border-[#E4E4E4]"
                }`}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      <div className="bg-white rounded-b-2xl p-6 border border-[#E4E4E4] border-t-0 shadow-lg" style={{ minHeight: "600px" }}>
        <div style={{ display: activeTab === "my-matches" ? "block" : "none" }}>
          <AdvisorTable
            filters={filters}
            stageFilter={stageFilter}
            onConnectionRequested={onConnectionRequested}
            onCountChange={setMatchesCount}
          />
        </div>

        <div style={{ display: activeTab === "successful-deals" ? "block" : "none" }}>
          <SuccessfulAdvisorDealsTable
            deals={engagements}
            loading={loadingDeals}
            onCountChange={setDealsCount}
            onNotify={notify}
          />
        </div>
      </div>
    </div>
  )
}

export default AdvisorTabbedTables