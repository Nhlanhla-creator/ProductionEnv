/**
 * The times a host offers for an interview, in the shape the calendar and Messages expect.
 * Moved out of the host's page so the simulator uses the same code.
 */
/* Dedupe by calendar day (year+month+day) so a date picked twice — or loaded
   from an existing availability slot with a slightly different timestamp —
   doesn't produce two rows. */
export const dayKeyOf = (value) => {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export const dedupeAvailabilities = (list) => {
  const seen = new Set()
  const out = []
  for (const item of list) {
    const key = dayKeyOf(item?.date)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}


/* Converts availability rows into the exact shape the calendar expects — the
   same shape SupportSMETable writes into smeCalendarEvents. */
export const buildMeetingAvailableDates = (availabilityList, fallbackMeetingTime, defaultTimeZone) => {
  const slots = []

  if (Array.isArray(availabilityList) && availabilityList.length > 0) {
    // Already-deduped on the way in.
    dedupeAvailabilities(availabilityList).forEach((availability) => {
      if (!availability?.date) return
      const date = availability.date instanceof Date ? new Date(availability.date) : new Date(availability.date)
      if (Number.isNaN(date.getTime())) return

      const timeSlots = Array.isArray(availability.timeSlots) ? availability.timeSlots : []
      const firstTime = timeSlots[0]
      if (firstTime?.start) {
        const [hour, minute] = firstTime.start.split(":").map(Number)
        if (Number.isFinite(hour) && Number.isFinite(minute)) {
          date.setHours(hour, minute, 0, 0)
        }
      }

      slots.push({
        date: date.toISOString(),
        timeSlots,
        timeZone: availability.timeZone || defaultTimeZone,
        status: "available",
      })
    })
    return slots
  }

  if (fallbackMeetingTime) {
    const startDate = new Date(fallbackMeetingTime)
    if (!Number.isNaN(startDate.getTime())) {
      const endDate = new Date(startDate.getTime() + 30 * 60 * 1000)
      const pad = (n) => String(n).padStart(2, "0")
      slots.push({
        date: startDate.toISOString(),
        timeSlots: [
          {
            start: `${pad(startDate.getHours())}:${pad(startDate.getMinutes())}`,
            end: `${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`,
          },
        ],
        timeZone: defaultTimeZone,
        status: "available",
      })
    }
  }

  return slots
}
