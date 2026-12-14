/* Financial year end lives in one place: Entity Overview (a month, "YYYY-MM").
   Financial Overview shows it read-only. An older free-text answer in Financial
   Overview ("28 February") is converted to a month when Entity Overview is empty. */
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]

export function monthFromText(text) {
  const t = String(text || "").toLowerCase()
  if (!t.trim()) return null
  const iso = t.match(/\b(\d{4})-(\d{2})\b/)
  if (iso && +iso[2] >= 1 && +iso[2] <= 12) return `${iso[1]}-${iso[2]}`
  const idx = MONTHS.findIndex((m) => t.includes(m) || new RegExp(`\\b${m.slice(0, 3)}\\b`).test(t))
  if (idx < 0) return null
  const now = new Date()
  // The most recent year end on or before this month.
  const year = idx <= now.getMonth() ? now.getFullYear() : now.getFullYear() - 1
  return `${year}-${String(idx + 1).padStart(2, "0")}`
}

export function formatYearEnd(value) {
  const m = String(value || "").match(/^(\d{4})-(\d{2})$/)
  if (!m) return value ? String(value) : ""
  const name = MONTHS[+m[2] - 1]
  return name ? `End of ${name[0].toUpperCase()}${name.slice(1)}` : String(value)
}
