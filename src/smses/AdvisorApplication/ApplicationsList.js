"use client"

import { useState, useEffect, useMemo } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import {
  collection,
  query,
  where,
  getDocs,
  deleteDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore"
import { db, auth } from "../../firebaseConfig"
import { hiddenAdvisorIds } from "../../advisors/visibleAdvisors"
import {
  getScopedApplicationDocuments,
  resolveApplicationScope,
} from "../../utils/application-scope"
import {
  Eye,
  FileText,
  Brain,
  Plus,
  RefreshCw,
  Trash2,
  CheckCircle,
  Clock,
  AlertCircle,
  Hash,
  Table2,
  X,
  MoreVertical,
  Send,
  ChevronDown,
} from "lucide-react"
// Dispatching this scopes the Advisor Matches table to a single application.
import { ADVISOR_APPLICATION_FILTER_EVENT } from "smses/MyAdvisorMatches/advisor-table"
import SmartTable from "../../components/smartTable/SmartTable"
import { useNgoAccount } from "../ngo/useNgoAccount"
import { matchQuery } from "../Hub/matchLink"

// Where the Advisor Matches table lives. The application id rides along in the
// query string rather than only in the event, because navigating remounts the
// table — an event fired before it mounts has nobody listening.
const MATCHES_ROUTE = "/find-advisors"

/* The match band picked on a row travels to the table the same two ways the
   application id does: an event for a table that is already mounted, and query
   params for the navigation case. Kept as a string literal (not an import from
   advisor-table) so the two files don't import each other in a cycle — paste
   the same literal into advisor-table when wiring the listener there. */
const ADVISOR_MATCH_RANGE_EVENT = "advisor-match-range-filter"

/* The bands offered on each row's Matches cell. `test` counts them here; `range`
   is what the Advisor Matches table filters on. */
const MATCH_BANDS = [
  { key: "all", label: "All matches", short: "All", range: [0, 100], test: () => true },
  { key: "above75", label: "Above 75%", short: ">75%", range: [75, 100], test: (s) => s >= 75 },
  { key: "above50", label: "Above 50%", short: ">50%", range: [50, 100], test: (s) => s >= 50 },
  { key: "below50", label: "Below 50%", short: "<50%", range: [0, 49], test: (s) => s < 50 },
]
const bandOf = (key) => MATCH_BANDS.find((b) => b.key === key) || MATCH_BANDS[0]

/* Column explanations, same idea as the Advisor Matches table: an i beside each
   header, portaled to <body> so nothing clips it. */
const COLUMN_TOOLTIPS = {
  appId: "The short id for this advisory request. Hover it in the row to see the full document id.",
  application: "The advisory role or expertise you asked for, with your support focus underneath.",
  matches:
    "Advisors matched to this application. Pick a score band to see how many fall in it, then press the eye to open those matches in the Advisor Matches table.",
  lastUpdated: "When you last saved a change to this application.",
  status: "Draft while sections are still incomplete, Ready once every section is done, Submitted after you send it.",
  actions: "Open the quick actions menu to view matches, view the application, submit it, or delete it.",
}

const Portal = ({ children }) => {
  if (typeof document === "undefined") return null
  return createPortal(children, document.body)
}


/**
 * ApplicationsList Component
 *
 * Displays all user's advisory applications in a data table with:
 * - Application details (name, purpose)
 * - A match band picker per row, with an eye that opens those matches
 * - Status indicators (Draft, Ready, Submitted)
 * - One quick actions menu: View matches, View application, Submit, Delete
 *
 * Props:
 * - onViewSummary: (applicationId, applicationData) => void
 * - onEditApplication: (applicationId) => void
 * - onCreateNew: () => void
 * - onNavigateToMatches: (applicationId, matchRange) => void
 * - onSubmitApplication: (applicationId, applicationData) => void  (optional —
 *   without it, this component writes status: "submitted" itself)
 * - embedded: boolean
 */
const ApplicationsList = ({
  onViewSummary,
  onEditApplication,
  onCreateNew,
  onNavigateToMatches,
  onSubmitApplication,
  embedded = false,
}) => {
  // NGO words (QA NGO-12, 23 Dec 2026). SMEs keep "Advisors and board members".
  const ngo = useNgoAccount()
  const peopleWord = ngo.isNgo ? "Advisors and trustees" : "Advisors and board members"
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [submittingId, setSubmittingId] = useState(null)
  const [navNotice, setNavNotice] = useState(null)
  const navigate = useNavigate()

  /* applicationId -> [finalScore, ...]. Scores are kept rather than a single
     count so the row's band picker can answer all four questions without
     going back to Firestore. */
  const [matchScores, setMatchScores] = useState({})

  /* applicationId -> band key. Defaults to "all". */
  const [rowBand, setRowBand] = useState({})

  /* { app, rect } for the quick actions popover. */
  const [quickActions, setQuickActions] = useState(null)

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
        else {
          setLoading(false)
          setError("Please log in")
        }
      } catch (err) {
        setLoading(false)
        setError(err.message)
      }
    })
    return () => unsubscribe()
  }, [])

  const fetchMatchCounts = async (userId) => {
    try {
      // No status filter here. It used to require status == "matched", but the
      // match table shows every record above the score threshold whatever its
      // stage — so the moment an advisor moved to "contacted" the badge count
      // dropped while the table still listed the row.
      const q = query(collection(db, "smseAdvisoryMatches"), where("smeId", "==", userId))
      const [snapshot, hidden] = await Promise.all([getDocs(q), hiddenAdvisorIds(userId)])
      const scores = {}
      snapshot.forEach((d) => {
        const data = d.data()
        const appId = data.applicationId
        if (!appId || hidden.has(data.advisorId)) return
        const finalScore = Number(data.finalScore) || 0
        if (!scores[appId]) scores[appId] = []
        scores[appId].push(finalScore)
      })
      setMatchScores(scores)
    } catch (err) {
      console.error("Failed to fetch match counts:", err)
    }
  }

  const fetchApplications = async (scope) => {
    try {
      setLoading(true)
      setError(null)
      const documents = await getScopedApplicationDocuments("advisoryApplicationsV2", scope)
      const apps = documents.map((d) => formatAppData(d.id, d.data()))
      apps.sort((a, b) => (b.lastUpdatedTimestamp || 0) - (a.lastUpdatedTimestamp || 0))
      setApplications(apps)
      await fetchMatchCounts(scope.matchUserId)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const formatAppData = (docId, data) => {
    let lastUpdatedFormatted = "N/A",
      lastUpdatedTimestamp = 0
    if (data.lastUpdated) {
      try {
        const date = data.lastUpdated.toDate ? data.lastUpdated.toDate() : new Date(data.lastUpdated)
        lastUpdatedTimestamp = date.getTime()
        lastUpdatedFormatted = date.toLocaleDateString("en-ZA", { year: "numeric", month: "short", day: "numeric" })
      } catch {}
    }
    // Flattened structure - all fields are now at top level
    const completedSections = data.completedSections || {}
    const sectionsArr = Object.values(completedSections)
    const isComplete = sectionsArr.length > 0 && sectionsArr.every((v) => v === true)

    // Use advisoryRole or functionalExpertise for the name, default to
    // "Advisory Request". This is the same value the Advisor Matches table
    // shows in its Requested Service column.
    let name = "Advisory Request"
    const roleOrExpertise =
      (data.advisoryRole || []).length > 0 ? data.advisoryRole[0] : (data.functionalExpertise || [])[0]
    if (roleOrExpertise?.trim()) name = roleOrExpertise.trim()

    return {
      id: docId,
      appId: docId?.slice(-8) || docId,
      name: name,
      purpose: data.supportFocus?.join(", ") || "",
      engagement: [].concat(data.engagementType || []).filter(Boolean).map((t) => (t === "Other" && data.engagementTypeOther ? data.engagementTypeOther : t)).join(", "),
      lastUpdatedFormatted,
      lastUpdatedTimestamp,
      isComplete,
      status: data.status || (isComplete ? "complete" : "draft"),
    }
  }

  /* ─── Match bands ───────────────────────────────────────────────────── */
  const countInBand = useMemo(
    () => (appId, bandKey) => {
      const scores = matchScores[appId] || []
      return scores.filter(bandOf(bandKey).test).length
    },
    [matchScores],
  )

  const totalMatches = (appId) => (matchScores[appId] || []).length

  /* ─── Actions ───────────────────────────────────────────────────────── */
  const handleDelete = async (appId) => {
    try {
      setDeleting(true)
      await deleteDoc(doc(db, "advisoryApplicationsV2", appId))
      setApplications((p) => p.filter((a) => a.id !== appId))
      setShowDeleteConfirm(null)
      setNavNotice("Application deleted.")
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
      setNavNotice("Finish every section before submitting this application.")
      return
    }
    try {
      setSubmittingId(app.id)
      await updateDoc(doc(db, "advisoryApplicationsV2", app.id), {
        status: "submitted",
        submittedAt: serverTimestamp(),
        lastUpdated: serverTimestamp(),
      })
      setApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, status: "submitted" } : a)))
      setNavNotice(`${app.name} submitted. You'll see new advisor matches as they come in.`)
    } catch (err) {
      console.error("Failed to submit application:", err)
      setNavNotice("Could not submit the application. Please try again.")
    } finally {
      setSubmittingId(null)
    }
  }

  /* Open the Advisor Matches table scoped to this application, narrowed to the
     score band picked on the row.

     Both channels are used on purpose. The query params are what survive the
     route change and are read on mount; the events cover the case where the
     table is already mounted and only needs re-scoping. */
  const openMatchTable = (appId, bandKey = "all") => {
    const range = bandOf(bandKey).range
    const query = matchQuery(appId, matchScores[appId], range)

    window.dispatchEvent(new CustomEvent(ADVISOR_APPLICATION_FILTER_EVENT, { detail: query ? appId : null }))
    window.dispatchEvent(new CustomEvent(ADVISOR_MATCH_RANGE_EVENT, { detail: query ? range : [0, 100] }))

    // A shell-provided handler wins when there is one, so a tabbed layout can
    // switch panes without a route change.
    if (typeof onNavigateToMatches === "function") {
      onNavigateToMatches(appId, range)
      return
    }

    navigate(query ? `${MATCHES_ROUTE}?${query}` : MATCHES_ROUTE)
  }

  const openQuickActions = (app, event) => {
    event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect()
    setQuickActions((prev) => (prev?.app?.id === app.id ? null : { app, rect }))
  }
  const closeQuickActions = () => setQuickActions(null)

  const getStatusBadge = (app) => {
    if (app.status === "submitted") return { label: "Submitted", color: "#2E7D5B", bg: "#E6F3EC", Icon: CheckCircle }
    if (app.isComplete) return { label: "Ready", color: "#B86E00", bg: "#FFF1DC", Icon: AlertCircle }
    return { label: "Draft", color: "#6B6B6B", bg: "#F1F1F1", Icon: Clock }
  }

  /* Smart Table columns (Platform QA brief v2, 5.3): role or expertise, engagement type, matches, status and
     next action show by default. Request ID and last updated can be switched on. */
  const nextAction = (app) => {
    if (app.status === "submitted") return { label: "Review matches", run: () => openMatchTable(app.id, rowBand[app.id] || "all") }
    if (app.isComplete) return { label: "Submit request", run: () => handleSubmit(app) }
    return { label: "Finish request", run: () => onViewSummary?.(app.id, app) }
  }
  const columns = [
    { key: "request", label: "Role or expertise", width: 280, pinned: true, hint: COLUMN_TOOLTIPS.application, sortValue: (a) => a.name, exportValue: (a) => [a.name, a.purpose].filter(Boolean).join(": "),
      render: (app) => (
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <span aria-hidden="true" style={{ width: 32, height: 32, flexShrink: 0, background: "#EEEBF6", borderRadius: 9, display: "grid", placeItems: "center" }}><Brain size={16} color="#5E5A8C" /></span>
          <div style={{ minWidth: 0 }}>
            <span className="ell" style={{ fontWeight: 600, color: "#1C1C1C", fontSize: 14 }} title={app.name}>{app.name}</span>
            {app.purpose && <span className="ell" style={{ fontSize: 12.5, color: "#6B6B6B" }} title={app.purpose}>{app.purpose}</span>}
          </div>
        </div>
      ) },
    { key: "engagement", label: "Engagement type", width: 180, filter: "options", sortValue: (a) => a.engagement },
    { key: "matches", label: "Matches", width: 220, hint: COLUMN_TOOLTIPS.matches, sortValue: (a) => totalMatches(a.id), exportValue: (a) => totalMatches(a.id),
      render: (app) => {
        if (!totalMatches(app.id)) return app.status === "submitted"
          ? <button type="button" onClick={() => openMatchTable(app.id)} aria-label={`See advisor matches for ${app.name}`} style={{ background: "none", border: "none", padding: 0, color: "#754A2D", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>See matches</button>
          : <span style={{ fontSize: 13, color: "#6B6B6B" }}>After you submit</span>
        const bandKey = rowBand[app.id] || "all"
        const bandTotal = countInBand(app.id, bandKey)
        return (
          <div className="al-match">
            <span className="al-sel-wrap">
              <select className="al-sel" value={bandKey} onChange={(e) => setRowBand((prev) => ({ ...prev, [app.id]: e.target.value }))} aria-label={`Match score band for ${app.name}`}>
                {MATCH_BANDS.map((b) => <option key={b.key} value={b.key}>{b.label} ({countInBand(app.id, b.key)})</option>)}
              </select>
              <ChevronDown size={12} className="al-sel-chev" />
            </span>
            <button className="al-eye" onClick={() => openMatchTable(app.id, bandKey)} disabled={bandTotal === 0} aria-label={`Open ${bandOf(bandKey).label.toLowerCase()} for ${app.name}`} title="Open these advisor matches">
              <Eye size={14} />
            </button>
          </div>
        )
      } },
    { key: "status", label: "Status", width: 130, filter: "options", hint: COLUMN_TOOLTIPS.status, sortValue: (a) => getStatusBadge(a).label,
      render: (app) => { const { label, color, bg, Icon } = getStatusBadge(app); return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 9px", background: bg, color, borderRadius: 20, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}><Icon size={11} /> {label}</span> } },
    { key: "next", label: "Next action", width: 160, sortValue: (a) => nextAction(a).label,
      render: (app) => { const n = nextAction(app); return n.run ? <button type="button" onClick={n.run} disabled={submittingId === app.id} style={{ background: "none", border: "none", padding: 0, color: "#754A2D", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>{submittingId === app.id ? "Submitting…" : n.label}</button> : <span style={{ color: "#6B6B6B", fontSize: 14 }}>{n.label}</span> } },
    { key: "appId", label: "Request ID", width: 120, defaultVisible: false, hint: COLUMN_TOOLTIPS.appId, sortValue: (a) => a.appId,
      render: (app) => <span className="al-appid uppercase" title={`Full request id: ${app.id}`}><Hash size={10} /> {app.appId}</span> },
    { key: "updated", label: "Last updated", width: 140, defaultVisible: false, hint: COLUMN_TOOLTIPS.lastUpdated, sortValue: (a) => a.lastUpdatedTimestamp, exportValue: (a) => a.lastUpdatedFormatted, render: (a) => a.lastUpdatedFormatted },
  ]

  if (loading)
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh" }}>
        <div
          style={{
            width: 44,
            height: 44,
            border: "3px solid rgba(158, 110, 60,0.15)",
            borderTopColor: "#9E6E3C",
            borderRadius: "50%",
            animation: "al-spin 0.8s linear infinite",
          }}
        />
        <p style={{ marginTop: 14, color: "#754A2D", fontSize: 15 }}>Loading your applications…</p>
        <style>{`@keyframes al-spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    )

  if (error && applications.length === 0)
    return (
      <div
        style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", padding: 40 }}
      >
        <div style={{ fontSize: 44, marginBottom: 16 }}>⚠️</div>
        <h3 style={{ color: "#372C27", marginBottom: 8 }}>Your requests didn't load</h3>
        <p style={{ color: "#dc2626", marginBottom: 20 }}>{error}</p>
        <button
          onClick={async () => {
            if (!auth.currentUser) return
            try {
              const scope = await resolveApplicationScope(auth.currentUser)
              if (scope) fetchApplications(scope)
            } catch (err) {
              setError(err.message)
            }
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 22px",
            background: "linear-gradient(135deg,#9E6E3C,#754A2D)",
            color: "#fff",
            border: "none",
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <RefreshCw size={15} /> Retry
        </button>
      </div>
    )

  return (
    <>
      <style>{`
        @keyframes al-fadein { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes al-spin   { to{transform:rotate(360deg)} }

        .al-wrap {
          width:100%; overflow-x:auto; -webkit-overflow-scrolling:touch;
          border-radius:14px; border:1px solid rgba(200,182,166,0.3);
          box-shadow:0 10px 26px rgba(74,53,47,0.08);
          background:linear-gradient(135deg,rgba(250,247,242,0.97),rgba(245,240,225,0.97));
          animation:al-fadein 0.35s ease-out;
        }

        .al-tbl { width:100%; min-width:920px; border-collapse:collapse; table-layout:fixed; }

        .al-appid { display:inline-flex; align-items:center; gap:5px; padding:3px 9px; background:linear-gradient(135deg,#372C27,#4a332a); color:#F6F5F2; border-radius:999px; font-size:10.5px; font-weight:700; letter-spacing:0.5px; white-space:nowrap; font-family:'SF Mono','Monaco','Consolas',monospace; }

        .al-tbl col.c0 { width:10%; }
        .al-tbl col.c1 { width:28%; }
        .al-tbl col.c2 { width:22%; }
        .al-tbl col.c3 { width:14%; }
        .al-tbl col.c4 { width:12%; }
        .al-tbl col.c5 { width:14%; }

        /* Same header treatment as the Advisor Matches table: white label on
           the dark bar, so the two tables read as one product. */
        .al-tbl thead th {
          padding:13px 15px; text-align:left;
          font-size:11px; font-weight:700; color:#F6F5F2;
          background:#372C27;
          text-transform:uppercase; letter-spacing:0.55px; white-space:nowrap;
          border-bottom:1px solid rgba(230,215,195,0.35);
        }
        .al-th-row { display:inline-flex; align-items:center; gap:6px; }
        .al-tbl th.r { text-align:center; }
        .al-tbl th.r .al-th-row { justify-content:center; }
        .al-tbl td { padding:12px 15px; vertical-align:middle; overflow:hidden; }
        .al-tbl tbody tr { border-bottom:1px solid rgba(200,182,166,0.15); transition:background 0.15s; }
        .al-tbl tbody tr:last-child { border-bottom:none; }
        .al-tbl tbody tr:hover { background:rgba(158, 110, 60,0.04); }

        .ell { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; }

        /* Matches cell: band picker + the eye that opens those matches */
        .al-match { display:flex; align-items:center; gap:7px; min-width:0; }
        .al-sel-wrap { position:relative; flex:1 1 auto; min-width:0; }
        .al-sel {
          width:100%; appearance:none; -webkit-appearance:none;
          padding:5px 24px 5px 10px; border-radius:999px;
          border:1px solid rgba(200,182,166,0.55);
          background:rgba(255,255,255,0.85); color:#372C27;
          font-size:11.5px; font-weight:600; font-family:inherit;
          cursor:pointer; line-height:1.4;
          text-overflow:ellipsis;
        }
        .al-sel:focus-visible { outline:2px solid #9E6E3C; outline-offset:1px; }
        .al-sel-chev { position:absolute; right:8px; top:50%; transform:translateY(-50%); pointer-events:none; color:#754A2D; }
        .al-eye {
          display:inline-flex; align-items:center; justify-content:center;
          width:28px; height:28px; flex-shrink:0;
          border-radius:8px; cursor:pointer;
          border:1px solid transparent;
          background:linear-gradient(135deg,#9E6E3C,#754A2D); color:#F6F5F2;
          box-shadow:0 2px 6px rgba(158, 110, 60,0.3);
          transition:transform 0.15s, box-shadow 0.15s;
        }
        .al-eye:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(158, 110, 60,0.45); }
        .al-eye:disabled { opacity:0.4; cursor:not-allowed; transform:none; box-shadow:none; }

        .al-kebab {
          display:inline-flex; align-items:center; justify-content:center;
          width:32px; height:32px; margin:0 auto;
          border-radius:9px; cursor:pointer;
          border:1px solid rgba(200,182,166,0.5);
          background:rgba(250,247,242,0.9); color:#372C27;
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

      <div
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: embedded ? "14px" : "22px",
          fontFamily: "'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
        }}
      >
        {/* HEADER */}
        <div
          style={{
            background: "linear-gradient(135deg,rgba(250,247,242,0.97),rgba(245,240,225,0.97))",
            borderRadius: 14,
            padding: "16px 20px",
            marginBottom: 18,
            border: "1px solid rgba(200,182,166,0.3)",
            boxShadow: "0 8px 22px rgba(74,53,47,0.08)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 14,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1
              style={{
                background: "linear-gradient(135deg,#372C27,#754A2D)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                fontSize: "clamp(20px,3vw,30px)",
                fontWeight: 800,
                margin: "0 0 5px",
                letterSpacing: "-0.02em",
              }}
            >
              My requests
            </h1>
            <p style={{ color: "#754A2D", fontSize: 13, margin: 0, fontWeight: 500 }}>
              {peopleWord}: {applications.length} {applications.length === 1 ? "request" : "requests"}
            </p>
          </div>
          <button
            onClick={onCreateNew}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "10px 20px",
              background: "linear-gradient(135deg,#9E6E3C,#754A2D)",
              color: "#F6F5F2",
              border: "none",
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              boxShadow: "0 4px 14px rgba(158, 110, 60,0.3)",
              transition: "all 0.22s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)"
              e.currentTarget.style.boxShadow = "0 7px 20px rgba(158, 110, 60,0.4)"
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = ""
              e.currentTarget.style.boxShadow = "0 4px 14px rgba(158, 110, 60,0.3)"
            }}
          >
            <Plus size={16} /> New request
          </button>
        </div>

        {navNotice && (
          <div
            style={{
              marginBottom: 14,
              padding: "12px 16px",
              borderRadius: 12,
              background: "#F6F5F2",
              border: "1px solid #E4E4E4",
              color: "#372C27",
              fontSize: 13,
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <span>{navNotice}</span>
            <button
              onClick={() => setNavNotice(null)}
              style={{ background: "none", border: "none", cursor: "pointer", color: "#754A2D" }}
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* EMPTY */}
        {applications.length === 0 ? (
          <div
            style={{
              background: "linear-gradient(135deg,rgba(250,247,242,0.97),rgba(245,240,225,0.97))",
              borderRadius: 14,
              padding: "64px 32px",
              textAlign: "center",
              border: "1px solid rgba(200,182,166,0.3)",
              boxShadow: "0 10px 24px rgba(74,53,47,0.07)",
            }}
          >
            <FileText size={42} style={{ color: "#BCAE9C", margin: "0 auto 12px" }} />
            <h3 style={{ color: "#372C27", marginBottom: 6, fontSize: 18, fontWeight: 700 }}>No requests yet</h3>
            <p style={{ color: "#6B6B6B", marginBottom: 20 }}>Create your first advisory application to get started.</p>
            <button
              onClick={onCreateNew}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "10px 24px",
                background: "linear-gradient(135deg,#9E6E3C,#754A2D)",
                color: "#F6F5F2",
                border: "none",
                borderRadius: 10,
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
                boxShadow: "0 4px 14px rgba(158, 110, 60,0.3)",
              }}
            >
              <Plus size={16} /> Create Application
            </button>
          </div>
        ) : (
          <SmartTable
            id="requests.advisors"
            caption={ngo.isNgo ? "Your advisor and trustee requests" : "Your advisor and board member requests"}
            columns={columns}
            rows={applications}
            defaultSort={[{ key: "updated", dir: "desc" }]}
            search={{ placeholder: "Search requests", text: (a) => [a.name, a.purpose, a.engagement, a.appId].join(" ") }}
            exportName="My advisor requests"
            rowActionsLabel="More"
            rowActions={(app) => (
              <button className="al-kebab" onClick={(e) => openQuickActions(app, e)} aria-label={`Quick actions for ${app.name}`} aria-haspopup="menu"
                aria-expanded={quickActions?.app?.id === app.id} title="Quick actions" style={{ margin: 0 }}>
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
          const menuHeight = 208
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
                  border: "1px solid #E4E4E4",
                  boxShadow: "0 20px 44px rgba(74,53,47,0.22)",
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
                    borderBottom: "1px solid #E4E4E4",
                  }}
                >
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: "#372C27" }}>Quick actions</span>
                  <button
                    onClick={closeQuickActions}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#754A2D", display: "flex" }}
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
                    onViewSummary(app.id, app)
                  }}
                >
                  <Eye size={14} /> View application
                </button>

                <button
                  className="al-menu-item"
                  role="menuitem"
                  disabled={alreadySubmitted || submittingId === app.id}
                  title={
                    alreadySubmitted
                      ? "This application has already been submitted"
                      : app.isComplete
                        ? "Send this application"
                        : "Finish every section first"
                  }
                  onClick={() => {
                    closeQuickActions()
                    handleSubmit(app)
                  }}
                >
                  <Send size={14} />{" "}
                  {alreadySubmitted ? "Already submitted" : submittingId === app.id ? "Submitting…" : "Submit application"}
                </button>

                <div style={{ borderTop: "1px solid #E4E4E4", margin: "4px 0" }} />

                <button
                  className="al-menu-item danger"
                  role="menuitem"
                  onClick={() => {
                    closeQuickActions()
                    setShowDeleteConfirm(app.id)
                  }}
                >
                  <Trash2 size={14} /> Delete application
                </button>
              </div>
            </Portal>
          )
        })()}

      {/* DELETE MODAL */}
      {showDeleteConfirm && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 20,
            backdropFilter: "blur(4px)",
          }}
          onClick={() => setShowDeleteConfirm(null)}
        >
          <div
            style={{
              background: "linear-gradient(135deg,rgba(250,247,242,0.99),rgba(245,240,225,0.99))",
              borderRadius: 16,
              padding: 28,
              maxWidth: 360,
              width: "100%",
              boxShadow: "0 28px 56px rgba(0,0,0,0.18)",
              border: "1px solid rgba(200,182,166,0.3)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                width: 52,
                height: 52,
                margin: "0 auto 16px",
                background: "#fee2e2",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Trash2 size={26} color="#dc2626" />
            </div>
            <h3 style={{ textAlign: "center", fontSize: 18, fontWeight: 700, color: "#372C27", marginBottom: 8 }}>
              Delete Application?
            </h3>
            <p style={{ textAlign: "center", color: "#6B6B6B", marginBottom: 20, lineHeight: 1.6 }}>
              This action cannot be undone.
            </p>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                style={{
                  flex: 1,
                  padding: 10,
                  background: "#F1F1F1",
                  color: "#372C27",
                  border: "none",
                  borderRadius: 9,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(showDeleteConfirm)}
                disabled={deleting}
                style={{
                  flex: 1,
                  padding: 10,
                  background: "#dc2626",
                  color: "#fff",
                  border: "none",
                  borderRadius: 9,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  opacity: deleting ? 0.7 : 1,
                }}
              >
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