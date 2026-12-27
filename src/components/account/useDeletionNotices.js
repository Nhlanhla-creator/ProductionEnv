/**
 * How many accounts are waiting for deletion, for the admin menu badge (ADM-11).
 * The day 7 and day 30 messages to BIG admins now come from the server's daily run (B33, /api/deletion/daily),
 * once each and to every admin, so this no longer sends them.
 */
import { useEffect, useState } from "react"
import { auth } from "../../firebaseConfig"
import { loadPendingDeletions } from "../../utils/accountDeletion"

export default function useDeletionNotices() {
  const [waiting, setWaiting] = useState(0)
  useEffect(() => {
    let live = true
    if (!auth.currentUser) return undefined
    loadPendingDeletions()
      .then((items) => { if (live) setWaiting(items.length) })
      .catch((error) => console.warn("Couldn't read pending deletions:", error?.message || error))
    return () => { live = false }
  }, [])
  return waiting
}
