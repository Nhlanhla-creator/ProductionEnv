/** @jest-environment node */
// Every collection the code uses must say what happens to it on day 30, or members' data stays behind unnoticed.
import fs from "fs"
import path from "path"
import * as records from "../memberRecords"

const root = path.join(__dirname, "../../..")
const files = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((f) => {
  const at = `${dir}/${f.name}`
  if (f.isDirectory()) return /__tests__|generated|node_modules/.test(f.name) ? [] : files(at)
  return /\.jsx?$/.test(f.name) ? [at] : []
})
const text = Object.fromEntries([...files("src"), ...files("backend")].map((f) => [f, fs.readFileSync(path.join(root, f), "utf8")]))

function used() {
  const out = new Map()
  const add = (name, f) => { if (!out.has(name)) out.set(name, f) }
  for (const [f, t] of Object.entries(text)) {
    for (const m of t.matchAll(/\b(?:doc|collection)\(\s*(?:db|database|firestore|mosDb\(\))\s*,\s*["'`]([\w-]+)(?=["'`/])/g)) add(m[1], f)
    if (f.startsWith("backend/")) for (const m of t.matchAll(/\bdb\s*\.collection\(["']([\w-]+)["']\)/g)) add(m[1], f)
    for (const m of t.matchAll(/\b(?:[A-Z_]*COLLECTION|APPLICATIONS|SUBMISSIONS|FIRMS|MOS_ROOT)\s*=\s*["']([\w-]+)["']/g)) add(m[1], f)
  }
  return out
}
const listed = new Set([
  ...Object.values(records.ROLE_RECORDS).flat(), ...Object.values(records.KEPT_WITH).flat(), ...Object.values(records.DELETED_WITH).flat(), ...Object.values(records.ANONYMISED_WITH).flat(),
  ...records.DELETED_WITH_ACCOUNT, ...Object.keys(records.DELETED_BY_FIELD), ...records.ANONYMISED_WITH_ACCOUNT, ...Object.keys(records.ANONYMISED_BY_FIELD), ...records.OWN_REQUESTS, ...records.BY_REQUEST,
  ...records.SHARED_RECORDS, ...records.CALENDARS, ...records.OWN_STEP, ...Object.values(records.LEFT_ALONE).flat(),
])

test("every collection in the code is listed in memberRecords.js", () => {
  const missing = [...used()].filter(([name]) => !listed.has(name)).map(([name, f]) => `${name} (${f}): add it to a list in src/utils/memberRecords.js`)
  expect(missing).toEqual([])
})

test("nothing BIG Insights or My Portfolio reads is on a delete list", () => {
  const deleted = new Set([...Object.values(records.DELETED_WITH).flat(), ...records.DELETED_WITH_ACCOUNT, ...Object.keys(records.DELETED_BY_FIELD)])
  const pages = Object.entries(text).filter(([f]) => /(Insight|MyInvestment|MyPortfolios|PortfolioContext|use(Investor)?Portfolio|useInvestorInsights)/i.test(f) && !/main_pages|mos\/preview|MyMatches/.test(f))
  expect(pages.length).toBeGreaterThan(20)
  const read = pages.flatMap(([f, t]) => [...t.matchAll(/\b(?:doc|collection)\(\s*db\s*,\s*["']([\w-]+)["']/g)].map((m) => [m[1], f]))
  expect(read.filter(([name]) => deleted.has(name))).toEqual([])
})

test("payment records are never on a list that changes or deletes them", () => {
  const kept = records.LEFT_ALONE["payment records must be kept (product owner, 28 Dec 2026)"]
  expect(kept).toEqual(expect.arrayContaining(["payments", "subscriptions", "billingProfiles", "orders"]))
  const touched = [records.ROLE_RECORDS, records.KEPT_WITH, records.ANONYMISED_WITH, records.DELETED_WITH].flatMap((t) => Object.values(t).flat())
    .concat(records.ANONYMISED_WITH_ACCOUNT, records.DELETED_WITH_ACCOUNT, Object.keys(records.ANONYMISED_BY_FIELD), Object.keys(records.DELETED_BY_FIELD), records.OWN_REQUESTS, records.BY_REQUEST, records.SHARED_RECORDS, records.CALENDARS)
  expect(kept.filter((name) => touched.includes(name))).toEqual([])
})
