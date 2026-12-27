// ADM-11 PR B: shown beside a member's name in BIG admin lists while they are being deleted.
import { STATUS } from "../../design/kit"

export default function DeletionNote({ note }) {
  if (!note) return null
  return (
    <span style={{ display: "inline-block", marginLeft: 8, padding: "2px 8px", borderRadius: 999, background: STATUS.warnSoft, color: STATUS.warn, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
      {note}
    </span>
  )
}
