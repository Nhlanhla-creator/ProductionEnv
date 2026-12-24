/**
 * BIG admins hear about accounts reaching day 7 (closed) and day 30 (due for removal), ADM-11.
 * Step 1 has no server, so the check runs when a BIG admin opens the admin area: the admin who
 * does gets one message per account and day, and the day is marked so it isn't sent twice.
 * Step 2 (developer, after D1) sends these on the day from the server, to every admin.
 */
import { useEffect, useState } from "react"
import { auth } from "../../firebaseConfig"
import { sendMessage } from "../../messages/service"
import { loadPendingDeletions, noticesDue, markNoticeSent, roleLabel, formatDay } from "../../utils/accountDeletion"

let ranThisVisit = false

export function noticeText(item, notice) {
  const role = roleLabel(notice.role)
  if (notice.kind === "day7") {
    return {
      subject: `Account deletion: ${item.name} is now closed`,
      text: `${item.name} (${role}) passed 7 days since deletion. They can't sign in to it any more. Personal details are removed on ${formatDay(notice.removeOn)} unless you restore it in BIG admin, Pending deletion.`,
    }
  }
  return {
    subject: `Account deletion: ${item.name} is due for removal`,
    text: `${item.name} (${role}) reached 30 days. Open BIG admin, Pending deletion, and press "Remove personal data". Anonymous figures stay in BIG Insights.`,
  }
}

/** Returns how many accounts are waiting, for the menu badge. */
export default function useDeletionNotices() {
  const [waiting, setWaiting] = useState(0)
  useEffect(() => {
    let live = true
    const me = auth.currentUser
    if (!me) return undefined
    loadPendingDeletions()
      .then(async (items) => {
        if (!live) return
        setWaiting(items.length)
        if (ranThisVisit) return
        ranThisVisit = true
        for (const item of items) {
          for (const notice of noticesDue(item)) {
            try {
              const { subject, text } = noticeText(item, notice)
              await sendMessage({ me: me.uid, name: "BIG Marketplace", to: me.uid, toName: "BIG admin", subject, text, extra: { kind: "account-deletion", linkTo: "/admin/pending-deletion" } })
              await markNoticeSent(item.uid, notice.role, notice.kind)
            } catch (error) {
              console.warn("Couldn't send the deletion notice:", error?.message || error)
            }
          }
        }
      })
      .catch((error) => console.warn("Couldn't read pending deletions:", error?.message || error))
    return () => { live = false }
  }, [])
  return waiting
}
