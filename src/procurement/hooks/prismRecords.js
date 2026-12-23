"use client"

// One way to keep BIG Prism records. Signed-in corporates save to bigPrism/{their uid}/{kind}/{id}, so a record belongs
// to an account, not to a computer. White-label sites keep their own storage, passed in as `tenant`.
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore"
import { auth, db } from "../../firebaseConfig"

const NONE = []
export const NOTICE_EVENT = "prism-notice"
export const NOT_SAVED = "That change wasn't saved. Check your connection and try again."
export const NOT_LOADED = "We couldn't load your saved records. Refresh the page to try again."

// Shown at the top of every BIG Prism page (see ProcurementLayout)
export const notify = (message) => window.dispatchEvent(new CustomEvent(NOTICE_EVENT, { detail: message }))

// A browser copy never crosses accounts: its name carries the account it belongs to
export const accountKey = (base) => (auth.currentUser?.uid ? `${base}:${auth.currentUser.uid}` : base)

export const upsert = (list, record) =>
  list.some((r) => r.id === record.id) ? list.map((r) => (r.id === record.id ? record : r)) : [record, ...list]

const newest = (r) => String(r.createdAt || r.timestamp || r.updatedAt || "")

// Firestore refuses undefined values, and the stamps are written fresh on every save
const plain = (record) => {
  const { ownerId, savedBy, savedAt, ...rest } = record
  return JSON.parse(JSON.stringify(rest))
}

/**
 * kind: tenders | programmes | requests | decisions | handoffs | shortlist
 * samples: labelled examples shown beside saved records (must be memoised by the caller)
 * tenant: white-label only: { key, load, persist }
 * save() and remove() resolve to true only when the record really was saved.
 */
export function usePrismRecords(kind, { samples = NONE, tenant = null } = {}) {
  const uid = tenant ? null : auth.currentUser?.uid || null
  const key = tenant?.key || null
  const tenantRef = useRef(tenant)
  tenantRef.current = tenant

  const readTenant = useCallback(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key))
      if (Array.isArray(saved) && saved.length) return saved
    } catch {}
    return samples
  }, [key, samples])

  const [saved, setSaved] = useState(() => (key ? readTenant() : uid ? null : NONE))
  const [tenantLoading, setTenantLoading] = useState(false)

  useEffect(() => {
    if (key) return undefined
    if (!uid) {
      setSaved(NONE)
      return undefined
    }
    setSaved(null)
    return onSnapshot(
      collection(db, "bigPrism", uid, kind),
      (snap) => setSaved(snap.docs.map((d) => ({ ...plain(d.data()), id: d.id })).sort((a, b) => newest(b).localeCompare(newest(a)))),
      (err) => {
        console.error(`[BIG Prism] ${kind} could not be loaded:`, err)
        setSaved(NONE)
        notify(NOT_LOADED)
      }
    )
  }, [key, uid, kind])

  useEffect(() => {
    if (!key) return undefined
    let live = true
    setSaved(readTenant())
    const load = tenantRef.current?.load
    if (!load) return undefined
    setTenantLoading(true)
    load()
      .then((rows) => {
        if (!live || !Array.isArray(rows) || !rows.length) return
        setSaved(rows)
        localStorage.setItem(key, JSON.stringify(rows))
      })
      .catch((err) => console.warn(`[BIG Prism] tenant ${kind} not loaded:`, err))
      .finally(() => live && setTenantLoading(false))
    return () => {
      live = false
    }
  }, [key, kind, readTenant])

  const records = useMemo(() => {
    if (key) return saved || NONE
    const mine = saved || NONE
    const ids = new Set(mine.map((r) => r.id))
    return [...mine, ...samples.filter((s) => !ids.has(s.id))]
  }, [key, saved, samples])

  // Two changes made one after the other must both be kept, even before the page redraws
  const latest = useRef(records)
  latest.current = records

  const commit = useCallback(
    async (next, write, record) => {
      const before = latest.current
      latest.current = next
      if (key) {
        setSaved(next)
        try {
          localStorage.setItem(key, JSON.stringify(next))
        } catch {}
        tenantRef.current?.persist?.(record, next)
        return true
      }
      try {
        if (!uid) throw new Error("not signed in")
        if (navigator.onLine === false) throw new Error("offline")
        await write()
        return true
      } catch (err) {
        console.error(`[BIG Prism] ${kind} not saved:`, err)
        latest.current = before
        notify(NOT_SAVED)
        return false
      }
    },
    [key, uid, kind]
  )

  const save = useCallback(
    (record) =>
      commit(
        upsert(latest.current, record),
        () =>
          setDoc(doc(db, "bigPrism", uid, kind, record.id), {
            ...plain(record),
            ownerId: uid,
            savedBy: uid,
            savedAt: serverTimestamp(),
          }),
        record
      ),
    [commit, uid, kind]
  )

  const remove = useCallback(
    (id) =>
      commit(
        latest.current.filter((r) => r.id !== id),
        () => deleteDoc(doc(db, "bigPrism", uid, kind, id)),
        null
      ),
    [commit, uid, kind]
  )

  const find = useCallback((id) => latest.current.find((r) => r.id === id), [])

  return { records, loading: key ? tenantLoading : saved === null, save, remove, find }
}
