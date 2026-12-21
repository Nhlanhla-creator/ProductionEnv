/**
 * Intern sample events for test accounts (intern round, 21 Dec 2026). Kept in the intern folder so the shared
 * SME calendar is not changed. Dates are relative to today so something is always in view.
 * Types use the shared calendar's colours: hosts are SMEs/NGOs, universities are catalysts.
 */
const rel = (days) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d }

export const INTERN_SAMPLE_EXTERNAL = [
  { id: "ix1", title: "Interview: marketing intern (short project)", date: rel(4), time: "10:00", with: "Khanyisa Agri Solutions", type: "SME", status: "confirmed", where: "Online", duration: 45, from: "My Matches" },
  { id: "ix2", title: "Placement agreement and stipend check", date: rel(11), time: "14:00", with: "BIG Launch team", type: "Advisor", status: "pending", where: "Online", duration: 30, from: "My Matches" },
  { id: "ix4", title: "Work-integrated learning check-in", date: rel(30), time: "11:00", with: "Faculty WIL office", type: "Catalyst", status: "pending", where: "Campus", duration: 30, from: "My Profile" },
]
export const INTERN_SAMPLE_CRITICAL = [
  { id: "ic1", kind: "critical", title: "Application closes: holiday work, December", date: rel(6), remind: 5, note: "Apply with your CV and transcript. Sample event." },
  { id: "ic2", kind: "critical", title: "Upload your academic transcript", date: rel(9), remind: 7, note: "Hosts ask for it before an interview. Sample event." },
  { id: "ic3", kind: "critical", title: "Logbook due to your sponsor", date: rel(35), remind: 7, note: "Monthly logbook for sponsored placements. Sample event." },
]
export const INTERN_SAMPLE_OTHER = [
  { id: "io1", kind: "other", category: "charm", title: "BIG Charm School (2.5 days)", date: rel(20), remind: 14, where: "Johannesburg", note: "Five tracks, 20 practical lessons, networking lunches, two dinners and the Charm Challenge. Sample event." },
  { id: "io2", kind: "other", category: "masterclass", title: "Industry masterclass: careers in mining services", date: rel(13), remind: 7, where: "Online", note: "Practitioners on what hosts look for. Sample event." },
  { id: "io3", kind: "other", category: "public", title: "Campus careers fair", date: rel(27), remind: 7, where: "Campus", note: "Meet host SMEs/NGOs and sponsors. Sample event." },
  { id: "io4", kind: "other", category: "public", title: "Sponsored cohort welcome session", date: rel(16), remind: 7, where: "Online", note: "For interns on a sponsored graduate programme. Sample event." },
]
