/**
 * Smart Table preferences: column order, hidden columns, widths, pinned columns, sort, page size and saved views.
 * Kept per user and per table (Platform QA brief v2, 5.1; checks TBL-01 to TBL-04). Hiding a column only hides it
 * in this user's view: the rows passed to the table are never changed.
 *
 * Saved with the user (users/{uid}/appState, see services/settingsSync.js), so views follow them across devices.
 * This browser keeps a copy under the user's id, so another person signing in on the same computer gets their own view.
 */
import { useCallback, useEffect, useMemo, useState } from "react"
import { auth } from "../../firebaseConfig"
import { linkSetting, PERSON, saveSetting } from "../../services/settingsSync"

const VERSION = 1
const keyFor = (tableId, uid) => `bigSmartTable:v${VERSION}:${tableId}:${uid || "guest"}`

const read = (key) => {
  try { return JSON.parse(window.localStorage.getItem(key) || "null") } catch { return null }
}

/** The approved default view for a table, from its column definitions. */
export function defaultLayout(columns, defaultSort = [], pageSize = 10) {
  return {
    order: columns.map((c) => c.key),
    hidden: columns.filter((c) => c.defaultVisible === false).map((c) => c.key),
    widths: {},
    pinned: columns.filter((c) => c.pinned).map((c) => c.key),
    sort: defaultSort,
    pageSize,
  }
}

/** Keeps a saved layout valid when columns are added or removed in a later release. */
function clean(layout, columns, fallback) {
  const known = columns.map((c) => c.key)
  const order = (Array.isArray(layout?.order) ? layout.order : []).filter((k) => known.includes(k))
  known.forEach((k) => { if (!order.includes(k)) order.push(k) })
  const keep = (a) => (Array.isArray(a) ? a.filter((k) => known.includes(k)) : [])
  const sort = (Array.isArray(layout?.sort) ? layout.sort : fallback.sort).filter((s) => known.includes(s?.key) && (s.dir === "asc" || s.dir === "desc"))
  const widths = {}
  Object.entries(layout?.widths || {}).forEach(([k, w]) => { if (known.includes(k) && Number.isFinite(w)) widths[k] = w })
  return {
    order,
    hidden: layout?.hidden ? keep(layout.hidden) : fallback.hidden,
    widths,
    pinned: layout?.pinned ? keep(layout.pinned) : fallback.pinned,
    sort,
    pageSize: [10, 25, 50].includes(layout?.pageSize) ? layout.pageSize : fallback.pageSize,
  }
}

export function useTablePrefs(tableId, columns, { defaultSort = [], pageSize = 10 } = {}) {
  const fallback = useMemo(() => defaultLayout(columns, defaultSort, pageSize), [columns, defaultSort, pageSize])
  const [uid, setUid] = useState(() => auth.currentUser?.uid || null)
  useEffect(() => {
    if (typeof auth.onAuthStateChanged !== "function") return undefined
    return auth.onAuthStateChanged((u) => setUid(u?.uid || null))
  }, [])
  const key = keyFor(tableId, uid)
  const write = (value) => saveSetting(PERSON, uid, `table:${tableId}`, key, value)

  const load = useCallback(() => {
    const saved = read(key)
    const views = {}
    Object.entries(saved?.views || {}).forEach(([id, v]) => { if (v?.name) views[id] = { name: String(v.name).slice(0, 60), layout: clean(v.layout, columns, fallback) } })
    return { layout: clean(saved?.layout || fallback, columns, fallback), views, activeView: saved?.activeView && views[saved.activeView] ? saved.activeView : null }
  }, [key, columns, fallback])

  const [state, setState] = useState(load)
  useEffect(() => { setState(load()) }, [load])
  useEffect(() => linkSetting(PERSON, uid, `table:${tableId}`, key, () => setState(load())), [uid, tableId, key, load])

  const commit = (next) => { setState(next); write({ layout: next.layout, views: next.views, activeView: next.activeView }) }
  const setLayout = (fn) => setState((s) => {
    const layout = typeof fn === "function" ? fn(s.layout) : fn
    const next = { ...s, layout }
    write({ layout, views: s.views, activeView: s.activeView })
    return next
  })

  return {
    layout: state.layout,
    views: state.views,
    activeView: state.activeView,
    setLayout,
    /** Back to the approved default view (TBL-03). Saved views are kept. */
    reset: () => commit({ ...state, layout: fallback, activeView: null }),
    saveView: (name) => {
      const id = `v${Date.now().toString(36)}`
      commit({ ...state, views: { ...state.views, [id]: { name: name.trim().slice(0, 60), layout: state.layout } }, activeView: id })
    },
    openView: (id) => {
      if (!id) { commit({ ...state, layout: fallback, activeView: null }); return }
      const v = state.views[id]
      if (v) commit({ ...state, layout: v.layout, activeView: id })
    },
    deleteView: (id) => {
      const { [id]: _gone, ...rest } = state.views
      commit({ ...state, views: rest, activeView: state.activeView === id ? null : state.activeView })
    },
    isDefault: JSON.stringify(state.layout) === JSON.stringify(fallback),
  }
}
