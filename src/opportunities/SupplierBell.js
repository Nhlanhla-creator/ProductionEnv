import { useMemo } from "react";
import Notifications from "../Notifications";
import { useInterviewNotices } from "../Interns/interviewNotices";
import { useSupplierNotices } from "./tenderNotices";

/** The SME/NGO bell: meetings, tenders from corporates on BIG, and interns' answers to interview invitations. */
export default function SupplierBell() {
  const tenders = useSupplierNotices();
  const interviews = useInterviewNotices("host");
  return <Notifications extra={useMemo(() => [...tenders, ...interviews], [tenders, interviews])} />;
}
