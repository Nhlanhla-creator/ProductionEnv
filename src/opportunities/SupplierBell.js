import Notifications from "../Notifications";
import { useSupplierNotices } from "./tenderNotices";

/** The SME/NGO bell: meetings, and tenders from corporates on BIG. */
export default function SupplierBell() {
  return <Notifications extra={useSupplierNotices()} />;
}
