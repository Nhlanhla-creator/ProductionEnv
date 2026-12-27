import { useEffect, useMemo, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import Notifications from "../../Notifications"
import { auth } from "../../firebaseConfig"
import { matchCheckDue, matchesFound, matchNotice, useCorporateNotices } from "../../opportunities/tenderNotices"
import { isPreferred } from "../data/supplierFacts"
import { useProcurementMatches } from "../hooks/useProcurementMatches"

// Reads the supplier list, so it is only on the page when a check is due: at most once a day, and only after "No matches yet"
function LookForMatches({ uid, onDone }) {
  const { suppliers, loading, error } = useProcurementMatches()
  useEffect(() => {
    if (loading) return
    if (!error) matchesFound(uid, suppliers.filter(isPreferred).length)
    onDone()
  }, [loading, error, suppliers, uid, onDone])
  return null
}

/** The BIG Prism bell: meetings, tenders that have closed, and a first supplier match. */
export default function CorporateBell() {
  const [uid, setUid] = useState(null)
  const [looked, setLooked] = useState(0)
  useEffect(() => onAuthStateChanged(auth, (u) => setUid(u?.uid || null)), [])
  const closed = useCorporateNotices(uid)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const extra = useMemo(() => [...closed, ...matchNotice(uid)], [closed, uid, looked])
  const done = useMemo(() => () => setLooked((n) => n + 1), [])
  return (
    <>
      <Notifications extra={extra} />
      {uid && !looked && matchCheckDue(uid) && <LookForMatches uid={uid} onDone={done} />}
    </>
  )
}
