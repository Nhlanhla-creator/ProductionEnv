/**
 * A small stand-in for Firestore, for tests only. Each connection ({ uid }) is refused what the security rules in
 * src/firestore.rules would refuse for the internship records. The live run on the test site checks the real rules.
 */
const store = new Map()
const listeners = new Set()
let next = 0
export const reset = () => { store.clear(); listeners.clear() }
export const seed = (path, data) => store.set(path, data)
export const all = () => [...store.keys()]
export const loosen = { on: null } // a test can switch one refusal off, to prove the journey notices

const deny = () => { throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" }) }
const changed = (a, b) => Object.keys({ ...a, ...b }).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
const ANSWER = ["status", "meetingStatus", "scheduledDate", "scheduledTimeSlot", "availableDates", "declineReason", "respondedAt", "updatedAt"]
const RULES = {
  internProfiles: { read: (u, d, id) => u === id, write: (u, b, a, id) => u === id },
  internSummaries: { read: () => true, write: (u, b, a, id) => u === id && a.internId === id },
  internApplicationsV2: { read: (u, d) => d.userId === u || (store.has(`internProfiles/${u}`) && d.status === "submitted"), write: (u, b, a) => a.userId === u },
  internshipApplications: { read: (u, d) => [d.sponsorId, d.applicantId].includes(u), write: (u, b, a, id) => (b ? [b.sponsorId, b.applicantId].includes(u) : a.applicantId === u && id === `${a.sponsorId}_${u}`) },
  internCalendarEvents: {
    read: (u, d) => [d.internId, d.sponsorId].includes(u),
    write: (u, b, a, id) => {
      const app = store.get(`internshipApplications/${a.applicationId}`)
      if (b && b.internId === u) return b.status === "pending" && ["scheduled", "cancelled"].includes(a.status) && changed(b, a).every((k) => ANSWER.includes(k))
      return a.sponsorId === u && a.createdBy === u && a.requesterId === u && a.status === "pending" && id === `sponsor_${a.applicationId}` && app?.sponsorId === u && app?.applicantId === a.internId
    },
  },
  messages: { read: (u, d) => [d.to, d.from].includes(u), write: (u, b, a) => !b && a.from === u && store.has(`users/${a.to}`) },
}
const may = (kind, db, path, ...args) => {
  const [name, id] = path.split("/")
  if (loosen.on === `${name}:${kind}`) return
  if (!RULES[name]?.[kind](db.uid, ...args, id)) deny()
}
const snap = (path) => ({ id: path.split("/")[1], exists: () => store.has(path), data: () => store.get(path) })
const put = (db, path, data, merge) => {
  const before = store.get(path)
  const after = JSON.parse(JSON.stringify(merge ? { ...before, ...data } : data))
  may("write", db, path, before, after)
  store.set(path, after)
  listeners.forEach((l) => l())
}

export const collection = (db, name) => ({ db, name, filters: [] })
export const doc = (a, name, id) => (name ? { db: a, path: `${name}/${id}` } : { db: a.db, path: `${a.name}/auto${next++}` })
export const where = (field, op, value) => ({ field, value })
export const query = (c, ...filters) => ({ ...c, filters: [...c.filters, ...filters] })
export const serverTimestamp = () => "2026-12-24T08:00:00.000Z"
export const getDoc = async (ref) => { may("read", ref.db, ref.path, store.get(ref.path) || {}); return snap(ref.path) }
export const getDocs = async ({ db, name, filters }) => {
  const paths = [...store.keys()].filter((p) => p.startsWith(`${name}/`) && filters.every((f) => store.get(p)[f.field] === f.value))
  paths.forEach((p) => may("read", db, p, store.get(p)))
  return { docs: paths.map(snap) }
}
export const setDoc = async (ref, data, { merge } = {}) => put(ref.db, ref.path, data, merge)
export const updateDoc = async (ref, data) => put(ref.db, ref.path, data, true)
export const deleteDoc = async () => {}
export const onSnapshot = (q, cb, fail = () => {}) => {
  const tell = () => getDocs(q).then(cb, fail)
  listeners.add(tell); tell()
  return () => listeners.delete(tell)
}
export const runTransaction = async (db, work) => work({ get: getDoc, update: (ref, data) => put(ref.db, ref.path, data, true) })
export const writeBatch = (db) => { const w = []; return { set: (r, d) => w.push([r, d]), update: (r, d) => w.push([r, d, true]), commit: async () => w.forEach(([r, d, m]) => put(db, r.path, d, m)) } }
