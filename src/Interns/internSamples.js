/**
 * Intern sample events for test accounts (intern round, 21 Dec 2026). Kept in the intern folder, away from the SME's
 * samples. Dates are relative to today so something is always in view, and each one is marked as a sample.
 */
const rel = (days) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d }

export const INTERN_SAMPLE_EXTERNAL = [
  { id: "ix1", sample: true, title: "Interview: marketing intern (short project)", date: rel(4), time: "10:00", with: "Khanyisa Agri Solutions", type: "Host", status: "confirmed", where: "Online", duration: 45, from: "My Matches" },
  { id: "ix2", sample: true, title: "Placement agreement and stipend check", date: rel(11), time: "14:00", with: "BIG Launch team", type: "BIG", status: "pending", where: "Online", duration: 30, from: "My Matches" },
  { id: "ix4", sample: true, title: "Work-integrated learning check-in", date: rel(30), time: "11:00", with: "Faculty WIL office", type: "University", status: "pending", where: "Campus", duration: 30, from: "My Profile" },
]
export const INTERN_SAMPLE_CRITICAL = [
  { id: "ic1", sample: true, kind: "critical", title: "Application closes: holiday work, December", date: rel(6), remind: 5, note: "Apply with your CV and transcript." },
  { id: "ic2", sample: true, kind: "critical", title: "Upload your academic transcript", date: rel(9), remind: 7, note: "Hosts ask for it before an interview." },
  { id: "ic3", sample: true, kind: "critical", title: "Logbook due to your sponsor", date: rel(35), remind: 7, note: "Monthly logbook for sponsored placements." },
]
export const INTERN_SAMPLE_OTHER = [
  { id: "io1", sample: true, kind: "other", category: "charm", title: "BIG Charm School (2.5 days)", date: rel(20), remind: 14, where: "Johannesburg", note: "Five tracks, 20 practical lessons, networking lunches, two dinners and the Charm Challenge." },
  { id: "io2", sample: true, kind: "other", category: "masterclass", title: "Industry masterclass: careers in mining services", date: rel(13), remind: 7, where: "Online", note: "Practitioners on what hosts look for." },
  { id: "io3", sample: true, kind: "other", category: "public", title: "Campus careers fair", date: rel(27), remind: 7, where: "Campus", note: "Meet host SMEs/NGOs and sponsors." },
  { id: "io4", sample: true, kind: "other", category: "public", title: "Sponsored cohort welcome session", date: rel(16), remind: 7, where: "Online", note: "For interns on a sponsored graduate programme." },
]
