import Notifications from "../Notifications"
import { useInterviewNotices } from "./interviewNotices"

/** The shared bell, with the intern's interview invitations. */
export default function InternBell() {
  return <Notifications extra={useInterviewNotices("intern")} />
}
