"use client"

import { useState, useEffect } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import {
  deleteDoc,
  updateDoc,
  getDoc,
  setDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore"
import { db, auth } from "../../firebaseConfig"
import {
  getScopedApplicationDocuments,
  resolveApplicationScope,
} from "../../utils/application-scope"
import {
  Eye,
  FileText,
  Plus,
  RefreshCw,
  Trash2,
  Clock,
  AlertCircle,
  Hash,
  Table2,
  X,
  MoreVertical,
  Send,
  ChevronDown,
  Copy,
  Lock,
  RotateCcw,
  Radar,
} from "lucide-react"
import { deriveAppId } from "../hooks/useMatches"
import SmartTable from "../../components/smartTable/SmartTable"

/**
 * ApplicationsList — product / service requests.
 *
 * The inline supplier panel is gone. Matches are read on the Supplier Matches
 * table instead, scoped to whichever application you came from, so there's one
 * place to look rather than two.
 *
 * Props:
 * - onViewSummary: (applicationId, applicationData) => void
 * - onEditApplication: (applicationId) => void
 * - onCreateNew: () => void
 * - onNavigateToMatches: (applicationId, matchRange) => void   optional; wins over the route
 * - onSubmitApplication: (applicationId, applicationData) => void  optional; without
 *   it this component writes status: "submitted" itself
 * - embedded: boolean
 */

/* ⚠️ CONFIRM THIS PATH — set it to whatever route renders <SupplierTable />.
   The advisor list uses /find-advisors, the intern list /intern-matches-page;
   this is the supplier equivalent. */
const MATCHES_ROUTE = "/supplier-matches"

/* Both events are string literals rather than imports from the supplier table,
   so the two files can't form an import cycle. They must match the constants
   exported there: SUPPLIER_APPLICATION_FILTER_EVENT and
   SUPPLIER_MATCH_RANGE_EVENT. */
const SUPPLIER_APPLICATION_FILTER_EVENT = "supplier-application-filter"
const SUPPLIER_MATCH_RANGE_EVENT = "supplier-match-range-filter"

/* The bands offered on each row's Matches cell.

   No counts here, unlike the advisor, funding and intern lists. Those read a
   stored match collection; suppliers are scored in the browser when the match
   table opens, against whichever request is in scope — there is no per-request
   score sitting in Firestore to count. So the picker chooses which band to
   open, and the count appears on the table itself. */
const MATCH_BANDS = [
  { key: "all", label: "All matches", short: "All", range: [0, 100] },
  { key: "above75", label: "Above 75%", short: ">75%", range: [75, 100] },
  { key: "above50", label: "Above 50%", short: ">50%", range: [50, 100] },
  { key: "below50", label: "Below 50%", short: "<50%", range: [0, 49] },
]
const bandOf = (key) => MATCH_BANDS.find((b) => b.key === key) || MATCH_BANDS[0]

/* Column explanations, same idea as the Supplier Matches table: an i beside
   each header, portaled to <body> so nothing clips it. */
const COLUMN_TOOLTIPS = {
  appId: "The short id for this request. Hover it in the row to see the full document id.",
  application: "What you're asking for, taken from the purpose you wrote, with the full text underneath.",
  category: "The primary category this request falls under.",
  budget: "The budget band you set for this request. Suppliers are scored partly on whether they fit inside it.",
  matches:
    "Pick a score band, then press the eye to open the supplier matches with that band applied. Suppliers are scored when the matches open, so the counts appear there.",
  lastUpdated: "When you last saved a change to this request.",
  status: "Draft while sections are still incomplete, Ready once every section is done, Matching once you submit it, Closed when you close it.",
  actions: "Open the quick actions menu to view matches, view the application, submit it, or delete it.",
}

const Portal = ({ children }) => {
  if (typeof document === "undefined") return null
  return createPortal(children, document.body)
}

const ApplicationsList = ({
  onViewSummary,
  onEditApplication,
  onCreateNew,
  onNavigateToMatches,
  onSubmitApplication,
  embedded = false,
}) => {
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [submittingId, setSubmittingId] = useState(null)
  const [navNotice, setNavNotice] = useState(null)

  /* applicationId -> band key. Defaults to "all". */
  const [rowBand, setRowBand] = useState({})

  /* { app, rect } for the quick actions popover. */
  const [quickActions, setQuickActions] = useState(null)

  const navigate = useNavigate()

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (!user) {
        setLoading(false)
        setError("Please log in")
        return
      }

      try {
        const scope = await resolveApplicationScope(user)
        if (scope) fetchApplications(scope)
        else { setLoading(false); setError("Please log in") }
      } catch (err) {
        setLoading(false)
        setError(err.message)
      }
    })
    return () => unsubscribe()
  }, [])

  const fetchApplications = async (scope) => {
    try {
      setLoading(true); setError(null)
      const documents = await getScopedApplicationDocuments("productApplications", scope)
      const apps = documents.map((d) => formatAppData(d.id, d.data()))
      apps.sort((a, b) => (b.lastUpdatedTimestamp || 0) - (a.lastUpdatedTimestamp || 0))
      setApplications(apps)
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }

  const formatAppData = (docId, data) => {
    let lastUpdatedFormatted = "N/A", lastUpdatedTimestamp = 0
    if (data.lastUpdated) {
      try {
        const date = data.lastUpdated.toDate ? data.lastUpdated.toDate() : new Date(data.lastUpdated)
        lastUpdatedTimestamp = date.getTime()
        lastUpdatedFormatted = date.toLocaleDateString("en-ZA", { year:"numeric", month:"short", day:"numeric" })
      } catch {}
    }
    const mp = data.matchingPreferences || {}, ro = data.requestOverview || {}
    const categories = ro.categories || data.categories || []
    const primaryCategory = categories[0] || "Uncategorized"
    const purpose = ro.purpose || data.purpose || ""
    const completedSections = data.completedSections || {}
    const sectionsArr = Object.values(completedSections)
    const isComplete = sectionsArr.length > 0 && sectionsArr.every((v) => v === true)
    const fmt = (v) => { if (!v) return null; const n = parseInt(v.toString().replace(/[^\d]/g,"")); if (isNaN(n)) return null; if (n>=1000000) return `R ${(n/1000000).toFixed(1)}M`; if (n>=1000) return `R ${(n/1000).toFixed(0)}K`; return `R ${n.toLocaleString()}` }
    const minFmt = fmt(mp.minBudget), maxFmt = fmt(mp.maxBudget)
    let budgetDisplay = "Not specified"
    if (minFmt && maxFmt) budgetDisplay = `${minFmt} – ${maxFmt}`
    else if (minFmt) budgetDisplay = `From ${minFmt}`
    else if (maxFmt) budgetDisplay = `Up to ${maxFmt}`
    let name = "Product Request"
    if (purpose?.trim()) name = purpose.trim().split(/\s+/).slice(0, 5).join(" ")
    else if (primaryCategory !== "Uncategorized") name = `${primaryCategory} Request`
    const qty = ro.quantity ? `${Number(ro.quantity).toLocaleString("en-ZA")}${ro.unit ? ` ${ro.unit}` : ""}` : ""
    const scope = qty || (ro.deliverables || ro.specifications || "").toString().trim().split(/\s+/).slice(0, 8).join(" ")
    const start = mp.startDate ? new Date(mp.startDate) : null
    const neededLabel = mp.flexibleTiming ? "Flexible" : start && !isNaN(start) ? start.toLocaleDateString("en-ZA", { day:"numeric", month:"short", year:"numeric" }) : "Not set"
    const budgetMax = parseInt(String(mp.maxBudget || mp.minBudget || "").replace(/[^\d]/g, "")) || 0
    return { id:docId, appId: deriveAppId(docId), name, primaryCategory, offering: primaryCategory, purposePreview: purpose, scope, neededLabel, neededSort: start && !isNaN(start) ? start.getTime() : null, budgetDisplay, budgetMax, lastUpdatedFormatted, lastUpdatedTimestamp, isComplete, status: data.status || (isComplete ? "complete" : "draft") }
  }

  /* ─── Actions ───────────────────────────────────────────────────────── */
  const handleDelete = async (appId) => {
    try {
      setDeleting(true)
      await deleteDoc(doc(db, "productApplications", appId))
      setApplications((p) => p.filter((a) => a.id !== appId))
      setShowDeleteConfirm(null)
      setNavNotice("Request deleted.")
    } catch {
      alert("Failed to delete. Please try again.")
    } finally {
      setDeleting(false)
    }
  }

  /* Submit hands off to the shell when it wants to run its own validation or
     flow; otherwise the status is written here so the badge updates. */
  const handleSubmit = async (app) => {
    if (typeof onSubmitApplication === "function") {
      onSubmitApplication(app.id, app)
      return
    }
    if (!app.isComplete) {
      setNavNotice("Finish every section before submitting this request.")
      return
    }
    try {
      setSubmittingId(app.id)
      await updateDoc(doc(db, "productApplications", app.id), {
        status: "submitted",
        submittedAt: serverTimestamp(),
        lastUpdated: serverTimestamp(),
      })
      setApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, status: "submitted" } : a)))
      setNavNotice(`${app.name} submitted.`)
    } catch (err) {
      console.error("Failed to submit application:", err)
      setNavNotice("Could not submit the request. Please try again.")
    } finally {
      setSubmittingId(null)
    }
  }

  /* Duplicate, Close and Reopen (open item from #58). A copy starts as a draft under a new id, with the same
     scope and preferences, so a repeat need doesn't mean filling the form in again. Closing keeps the record and
     its matches; Reopen puts it back into matching. */
  const [busyId, setBusyId] = useState(null)
  const handleDuplicate = async (app) => {
    const user = auth.currentUser
    if (!user) return
    try {
      setBusyId(app.id)
      const snap = await getDoc(doc(db, "productApplications", app.id))
      if (!snap.exists()) throw new Error("not found")
      const { status, submittedAt, closedAt, lastUpdated, createdAt, ...rest } = snap.data()
      const newId = `${user.uid}_${Date.now()}`
      await setDoc(doc(db, "productApplications", newId), {
        ...rest,
        userId: user.uid,
        status: "draft",
        duplicatedFrom: app.id,
        createdAt: serverTimestamp(),
        lastUpdated: serverTimestamp(),
      })
      const copy = formatAppData(newId, { ...rest, status: "draft", lastUpdated: new Date() })
      setApplications((prev) => [copy, ...prev])
      setNavNotice(`Copied "${app.name}" as a new draft. Open it to change anything before you submit.`)
    } catch (err) {
      console.error("Failed to duplicate request:", err)
      setNavNotice("Could not copy the request. Please try again.")
    } finally {
      setBusyId(null)
    }
  }
  const setClosed = async (app, closed) => {
    try {
      setBusyId(app.id)
      await updateDoc(doc(db, "productApplications", app.id), {
        status: closed ? "closed" : "submitted",
        ...(closed ? { closedAt: serverTimestamp() } : { reopenedAt: serverTimestamp() }),
        lastUpdated: serverTimestamp(),
      })
      setApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, status: closed ? "closed" : "submitted" } : a)))
      setNavNotice(closed ? `${app.name} is closed. Its matches stay on record, and you can reopen it at any time.` : `${app.name} is open for matching again.`)
    } catch (err) {
      console.error("Failed to change request status:", err)
      setNavNotice("Could not update the request. Please try again.")
    } finally {
      setBusyId(null)
    }
  }

  /* Open the Supplier Matches table scoped to this request, narrowed to the
     score band picked on the row.

     Both channels are used on purpose. The query params are what survive the
     route change and are read on mount; the events cover the case where the
     table is already mounted and only needs re-scoping. A shell-provided
     handler wins when there is one, so a tabbed layout can switch panes
     without a route change. */
  const openMatchTable = (appId, bandKey = "all") => {
    const band = bandOf(bandKey)

    window.dispatchEvent(new CustomEvent(SUPPLIER_APPLICATION_FILTER_EVENT, { detail: appId }))
    window.dispatchEvent(new CustomEvent(SUPPLIER_MATCH_RANGE_EVENT, { detail: band.range }))

    if (typeof onNavigateToMatches === "function") {
      onNavigateToMatches(appId, band.range)
      return
    }

    const params = new URLSearchParams({
      applicationId: appId,
      matchMin: String(band.range[0]),
      matchMax: String(band.range[1]),
    })
    navigate(`${MATCHES_ROUTE}?${params.toString()}`)
  }

  const openQuickActions = (app, event) => {
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    setQuickActions((prev) => (prev?.app?.id === app.id ? null : { app, rect }))
  }
  const closeQuickActions = () => setQuickActions(null)

  /* The list is used with either callback depending on the shell, so fall
     back rather than crashing on whichever one wasn't passed. */
  const openApplication = (app) => {
    if (typeof onViewSummary === "function") onViewSummary(app.id, app)
    else if (typeof onEditApplication === "function") onEditApplication(app.id, app)
  }

  // Kit status colours. Matching is the old "Submitted": the request is out and suppliers are being matched.
  const STATUS_STYLE = {
    draft: { label: "Draft", color: "#6B6B6B", bg: "#F1F1F1", Icon: Clock },
    ready: { label: "Ready", color: "#8A5300", bg: "#FFF1DC", Icon: AlertCircle },
    matching: { label: "Matching", color: "#1F5F6E", bg: "#E3F1F3", Icon: Radar },
    closed: { label: "Closed", color: "#372C27", bg: "#EEECE7", Icon: Lock },
  }
  const statusKey = (app) => (app.status === "closed" ? "closed" : app.status === "submitted" ? "matching" : app.isComplete ? "ready" : "draft")
  const getStatusBadge = (app) => STATUS_STYLE[statusKey(app)]

  /* Smart Table columns (Platform QA brief v2, 5.3): requirement, quantity and scope, required date, matches,
     status and next action show by default. Request ID, offering, budget and last updated can be switched on. */
  const nextAction = (app) => {
    if (app.status === "closed") return { label: "Reopen", run: () => setClosed(app, false) }
    if (app.status === "submitted") return { label: "Review matches", run: () => openMatchTable(app.id, rowBand[app.id] || "all") }
    if (app.isComplete) return { label: "Submit request", run: () => handleSubmit(app) }
    return { label: "Finish request", run: () => openApplication(app) }
  }
  const columns = [
    { key: "request", label: "Requirement", hint: COLUMN_TOOLTIPS.application, width: 280, pinned: true, sortValue: (a) => a.name, exportValue: (a) => a.purposePreview || a.name,
      render: (app) => (
        <div style={{ minWidth: 0 }}>
          <span className="ell" style={{ fontWeight: 600, color: "#1C1C1C", fontSize: 14 }} title={app.name}>{app.name}</span>
          {app.purposePreview && app.purposePreview !== app.name && <span className="ell" style={{ fontSize: 12.5, color: "#6B6B6B" }} title={app.purposePreview}>{app.purposePreview}</span>}
        </div>
      ) },
    { key: "scope", label: "Quantity or scope", width: 170, sortValue: (a) => a.scope || "" },
    { key: "needed", label: "Needed by", width: 130, sortValue: (a) => a.neededSort, exportValue: (a) => a.neededLabel, render: (a) => a.neededLabel },
    { key: "matches", label: "Matches", width: 220, hint: COLUMN_TOOLTIPS.matches, exportValue: () => "",
      render: (app) => {
        const bandKey = rowBand[app.id] || "all"
        return (
          <div className="al-match">
            <span className="al-sel-wrap">
              <select className="al-sel" value={bandKey} onChange={(e) => setRowBand((prev) => ({ ...prev, [app.id]: e.target.value }))} aria-label={`Match score band for ${app.name}`}>
                {MATCH_BANDS.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
              </select>
              <ChevronDown size={12} className="al-sel-chev" />
            </span>
            <button className="al-eye" onClick={() => openMatchTable(app.id, bandKey)} aria-label={`Open ${bandOf(bandKey).label.toLowerCase()} for ${app.name}`} title="Open the supplier matches for this request">
              <Eye size={14} />
            </button>
          </div>
        )
      } },
    { key: "status", label: "Status", hint: COLUMN_TOOLTIPS.status, width: 130, filter: "options", sortValue: (a) => getStatusBadge(a).label,
      render: (app) => { const { label, color, bg, Icon } = getStatusBadge(app); return <span style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"3px 9px", background:bg, color, borderRadius:20, fontSize:12, fontWeight:600, whiteSpace:"nowrap" }}><Icon size={11} /> {label}</span> } },
    { key: "next", label: "Next action", width: 180, sortValue: (a) => nextAction(a).label,
      render: (app) => { const n = nextAction(app); return <button type="button" onClick={n.run} disabled={submittingId === app.id} style={{ background:"none", border:"none", padding:0, color:"#754A2D", fontWeight:600, fontSize:14, cursor:"pointer", fontFamily:"inherit" }}>{submittingId === app.id ? "Submitting…" : n.label}</button> } },
    { key: "appId", label: "Request ID", hint: COLUMN_TOOLTIPS.appId, width: 120, defaultVisible: false, sortValue: (a) => a.appId,
      render: (app) => <span className="al-appid" title={`Full request id: ${app.id}`}><Hash size={10} /> {app.appId}</span> },
    { key: "offering", label: "Offering", hint: COLUMN_TOOLTIPS.category, width: 170, defaultVisible: false, filter: "options", sortValue: (a) => a.primaryCategory },
    { key: "budget", label: "Budget", hint: COLUMN_TOOLTIPS.budget, width: 150, defaultVisible: false, sortValue: (a) => a.budgetMax || 0, exportValue: (a) => a.budgetDisplay, render: (a) => a.budgetDisplay },
    { key: "updated", label: "Last updated", hint: COLUMN_TOOLTIPS.lastUpdated, width: 140, defaultVisible: false, sortValue: (a) => a.lastUpdatedTimestamp, exportValue: (a) => a.lastUpdatedFormatted, render: (a) => a.lastUpdatedFormatted },
  ]

  if (loading) return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"60vh" }}>
      <div style={{ width:44, height:44, border:"3px solid rgba(158, 110, 60,0.15)", borderTopColor:"#9E6E3C", borderRadius:"50%", animation:"al-spin 0.8s linear infinite" }} />
      <p style={{ marginTop:14, color:"#6B6B6B", fontSize:15 }}>Loading your applications…</p>
      <style>{`@keyframes al-spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  if (error && applications.length === 0) return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"60vh", padding:40 }}>
      <div style={{ fontSize:44, marginBottom:16 }}>⚠️</div>
      <h3 style={{ color:"#372C27", marginBottom:8 }}>Your requests didn't load</h3>
      <p style={{ color:"#dc2626", marginBottom:20 }}>{error}</p>
      <button onClick={async () => {
        if (!auth.currentUser) return
        try {
          const scope = await resolveApplicationScope(auth.currentUser)
          if (scope) fetchApplications(scope)
        } catch (err) {
          setError(err.message)
        }
      }}
        style={{ display:"inline-flex", alignItems:"center", gap:8, padding:"10px 22px", background:"#372C27", color:"#FFFFFF", border:"none", borderRadius:10, fontSize:14, fontWeight:600, cursor:"pointer" }}>
        <RefreshCw size={15} /> Retry
      </button>
    </div>
  )

  return (
    <>
      <style>{`
        @keyframes al-fadein { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes al-spin   { to{transform:rotate(360deg)} }

        .ell { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; }

        /* Matches cell: band picker + the eye that opens those matches */
        .al-match { display:flex; align-items:center; gap:7px; min-width:0; }
        .al-sel-wrap { position:relative; flex:1 1 auto; min-width:0; }
        .al-sel {
          width:100%; appearance:none; -webkit-appearance:none;
          padding:5px 24px 5px 10px; border-radius:999px;
          border:1px solid rgba(188, 174, 156,0.55);
          background:rgba(255,255,255,0.85); color:#372C27;
          font-size:11.5px; font-weight:600; font-family:inherit;
          cursor:pointer; line-height:1.4;
          text-overflow:ellipsis;
        }
        .al-sel:focus-visible { outline:2px solid #9E6E3C; outline-offset:1px; }
        .al-sel-chev { position:absolute; right:8px; top:50%; transform:translateY(-50%); pointer-events:none; color:#6B6B6B; }
        .al-eye {
          display:inline-flex; align-items:center; justify-content:center;
          width:28px; height:28px; flex-shrink:0;
          border-radius:8px; cursor:pointer;
          border:1px solid transparent;
          background:#372C27; color:#FFFFFF;
          box-shadow:0 2px 6px rgba(158, 110, 60,0.3);
          transition:transform 0.15s, box-shadow 0.15s;
        }
        .al-eye:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(158, 110, 60,0.45); }

        .al-kebab {
          display:inline-flex; align-items:center; justify-content:center;
          width:32px; height:32px; margin:0 auto;
          border-radius:9px; cursor:pointer;
          border:1px solid rgba(188, 174, 156,0.5);
          background:rgba(246, 245, 242,0.9); color:#372C27;
          transition:transform 0.15s, box-shadow 0.15s, background 0.15s;
        }
        .al-kebab:hover { transform:translateY(-1px); box-shadow:0 3px 8px rgba(0,0,0,0.12); background:#fff; }

        .al-menu-item {
          width:100%; display:flex; align-items:center; gap:9px;
          padding:10px 14px; background:none; border:none;
          font-size:12.5px; font-family:inherit; color:#372C27;
          text-align:left; cursor:pointer;
        }
        .al-menu-item:hover:not(:disabled) { background:#F6F5F2; }
        .al-menu-item:disabled { color:#b9aa9c; cursor:not-allowed; }
        .al-menu-item.danger { color:#dc2626; }
      `}</style>

      <div style={{ width:"100%", boxSizing:"border-box", padding: embedded ? "14px" : "22px", fontFamily:"'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" }}>

        {/* HEADER: title, New request, and a status strip that shows where every request stands at a glance. */}
        <div style={{ display:"grid", gap:14, marginBottom:18 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:14, flexWrap:"wrap" }}>
            <div>
              <h1 style={{ color:"#1C1C1C", fontSize:"clamp(22px,3vw,28px)", fontWeight:700, margin:"0 0 4px", letterSpacing:"-0.01em" }}>My requests</h1>
              <p style={{ color:"#6B6B6B", fontSize:14, margin:0 }}>Products and services: {applications.length} {applications.length === 1 ? "request" : "requests"}</p>
            </div>
            <button type="button" onClick={onCreateNew} style={{ display:"inline-flex", alignItems:"center", gap:7, padding:"10px 18px", background:"#372C27", color:"#FFFFFF", border:"none", borderRadius:8, fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
              <Plus size={16} /> New request
            </button>
          </div>
          {applications.length > 0 && (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(140px, 1fr))", gap:10 }}>
              {["draft", "ready", "matching", "closed"].map((k) => {
                const st = STATUS_STYLE[k]; const n = applications.filter((a) => statusKey(a) === k).length; const Icon = st.Icon
                return (
                  <div key={k} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 14px", borderRadius:12, border:"1px solid #E4E4E4", background:"#FFFFFF", borderLeft:`4px solid ${st.color}` }}>
                    <span aria-hidden="true" style={{ width:34, height:34, borderRadius:10, background:st.bg, color:st.color, display:"grid", placeItems:"center" }}><Icon size={17} /></span>
                    <span style={{ display:"grid" }}><strong style={{ fontSize:22, lineHeight:1.1, color:"#1C1C1C" }}>{n}</strong><span style={{ fontSize:13, color:"#6B6B6B" }}>{st.label}</span></span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {navNotice && (
          <div style={{ marginBottom:14, padding:"12px 16px", borderRadius:12, background:"#F6F5F2", border:"1px solid #F2F0E6", color:"#372C27", fontSize:13, display:"flex", justifyContent:"space-between", gap:12 }}>
            <span>{navNotice}</span>
            <button onClick={() => setNavNotice(null)} style={{ background:"none", border:"none", cursor:"pointer", color:"#6B6B6B" }}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* EMPTY */}
        {applications.length === 0 ? (
          <div style={{ background:"#FFFFFF", borderRadius:14, padding:"64px 32px", textAlign:"center", border:"1px solid rgba(188, 174, 156,0.3)", boxShadow:"0 10px 24px rgba(55, 44, 39,0.07)" }}>
            <FileText size={42} style={{ color:"#BCAE9C", margin:"0 auto 12px" }} />
            <h3 style={{ color:"#372C27", marginBottom:6, fontSize:18, fontWeight:700 }}>No requests yet</h3>
            <p style={{ color:"#6B6B6B", marginBottom:20 }}>Tell us what you need and we'll find suppliers who do it.</p>
            <button onClick={onCreateNew} style={{ display:"inline-flex", alignItems:"center", gap:7, padding:"10px 24px", background:"#372C27", color:"#FFFFFF", border:"none", borderRadius:10, fontSize:13, fontWeight:600, cursor:"pointer", boxShadow:"0 4px 14px rgba(158, 110, 60,0.3)" }}>
              <Plus size={16} /> New request
            </button>
          </div>
        ) : (
          <SmartTable
            id="requests.productsServices"
            caption="Your product and service requests"
            columns={columns}
            rows={applications}
            defaultSort={[{ key: "updated", dir: "desc" }]}
            search={{ placeholder: "Search requests", text: (a) => [a.name, a.purposePreview, a.primaryCategory, a.appId, a.scope].join(" ") }}
            exportName="My product and service requests"
            rowActionsLabel="More"
            rowActionsWidth={84}
            rowActions={(app) => (
              <button
                className="al-kebab"
                onClick={(e) => openQuickActions(app, e)}
                aria-label={`Quick actions for ${app.name}`}
                aria-haspopup="menu"
                aria-expanded={quickActions?.app?.id === app.id}
                title="Quick actions"
                style={{ margin: 0 }}
              >
                <MoreVertical size={15} />
              </button>
            )}
          />
        )}
      </div>

      {/* QUICK ACTIONS MENU */}
      {quickActions &&
        (() => {
          const app = quickActions.app
          const rect = quickActions.rect
          const menuWidth = 232
          const menuHeight = 296
          let left = rect.right - menuWidth
          left = Math.min(Math.max(left, 12), window.innerWidth - menuWidth - 12)
          const openUpward = rect.bottom + menuHeight > window.innerHeight - 12
          const top = openUpward ? undefined : rect.bottom + 8
          const bottom = openUpward ? window.innerHeight - rect.top + 8 : undefined
          const bandKey = rowBand[app.id] || "all"
          const alreadySubmitted = app.status === "submitted"

          return (
            <Portal>
              <div style={{ position: "fixed", inset: 0, zIndex: 1100 }} onClick={closeQuickActions} />
              <div
                role="menu"
                style={{
                  position: "fixed",
                  left,
                  top,
                  bottom,
                  width: menuWidth,
                  zIndex: 1101,
                  background: "#fff",
                  borderRadius: 14,
                  border: "1px solid #F2F0E6",
                  boxShadow: "0 20px 44px rgba(55, 44, 39,0.22)",
                  overflow: "hidden",
                  paddingBottom: 4,
                  fontFamily: "'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 14px",
                    borderBottom: "1px solid #F2F0E6",
                  }}
                >
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: "#372C27" }}>Quick actions</span>
                  <button
                    onClick={closeQuickActions}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#6B6B6B", display: "flex" }}
                    aria-label="Close quick actions"
                  >
                    <X size={14} />
                  </button>
                </div>

                <button
                  className="al-menu-item"
                  role="menuitem"
                  onClick={() => {
                    closeQuickActions()
                    openMatchTable(app.id, bandKey)
                  }}
                >
                  <Table2 size={14} /> View matches
                </button>

                <button
                  className="al-menu-item"
                  role="menuitem"
                  onClick={() => {
                    closeQuickActions()
                    openApplication(app)
                  }}
                >
                  <Eye size={14} /> View request
                </button>

                <button
                  className="al-menu-item"
                  role="menuitem"
                  disabled={alreadySubmitted || submittingId === app.id}
                  title={
                    alreadySubmitted
                      ? "This request has already been submitted"
                      : app.isComplete
                        ? "Send this request"
                        : "Finish every section first"
                  }
                  onClick={() => {
                    closeQuickActions()
                    handleSubmit(app)
                  }}
                >
                  <Send size={14} />{" "}
                  {alreadySubmitted ? "Already submitted" : submittingId === app.id ? "Submitting…" : "Submit request"}
                </button>

                <button className="al-menu-item" role="menuitem" disabled={busyId === app.id}
                  onClick={() => { closeQuickActions(); handleDuplicate(app) }}>
                  <Copy size={14} /> Duplicate as a new draft
                </button>

                {(alreadySubmitted || app.status === "closed") && (
                  <button className="al-menu-item" role="menuitem" disabled={busyId === app.id}
                    onClick={() => { closeQuickActions(); setClosed(app, app.status !== "closed") }}>
                    {app.status === "closed" ? <><RotateCcw size={14} /> Reopen request</> : <><Lock size={14} /> Close request</>}
                  </button>
                )}

                <div style={{ borderTop: "1px solid #F2F0E6", margin: "4px 0" }} />

                <button
                  className="al-menu-item danger"
                  role="menuitem"
                  onClick={() => {
                    closeQuickActions()
                    setShowDeleteConfirm(app.id)
                  }}
                >
                  <Trash2 size={14} /> Delete request
                </button>
              </div>
            </Portal>
          )
        })()}

      {/* DELETE MODAL */}
      {showDeleteConfirm && (
        <div style={{ position:"fixed", inset:0, backgroundColor:"rgba(0,0,0,0.45)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:9999, padding:20, backdropFilter:"blur(4px)" }}
          onClick={() => setShowDeleteConfirm(null)}>
          <div style={{ background:"#FFFFFF", borderRadius:16, padding:28, maxWidth:360, width:"100%", boxShadow:"0 28px 56px rgba(0,0,0,0.18)", border:"1px solid rgba(188, 174, 156,0.3)" }}
            onClick={(e) => e.stopPropagation()}>
            <div style={{ width:52, height:52, margin:"0 auto 16px", background:"#fee2e2", borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center" }}>
              <Trash2 size={26} color="#dc2626" />
            </div>
            <h3 style={{ textAlign:"center", fontSize:18, fontWeight:700, color:"#372C27", marginBottom:8 }}>Delete this request?</h3>
            <p style={{ textAlign:"center", color:"#6B6B6B", marginBottom:20, lineHeight:1.6 }}>This action cannot be undone.</p>
            <div style={{ display:"flex", gap:10 }}>
              <button onClick={() => setShowDeleteConfirm(null)} style={{ flex:1, padding:10, background:"#F1F1F1", color:"#372C27", border:"none", borderRadius:9, fontSize:14, fontWeight:600, cursor:"pointer" }}>Cancel</button>
              <button onClick={() => handleDelete(showDeleteConfirm)} disabled={deleting} style={{ flex:1, padding:10, background:"#dc2626", color:"#fff", border:"none", borderRadius:9, fontSize:14, fontWeight:600, cursor:"pointer", opacity: deleting ? 0.7 : 1 }}>
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default ApplicationsList