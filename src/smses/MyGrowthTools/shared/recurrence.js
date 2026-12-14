// Builds the meeting dates for the Governance Calendar.
// Frequencies: none, daily, weekdays (Mon-Fri), weekly, monthly, quarterly, custom
// (every N days, weeks or months). Pure: give it `today` to test it.

export const REPEAT_OPTIONS = [
  { value: "none", label: "One-time meeting" },
  { value: "daily", label: "Daily (every day)" },
  { value: "weekdays", label: "Weekdays (Monday to Friday)" },
  { value: "weekly", label: "Weekly (every 7 days)" },
  { value: "monthly", label: "Monthly (same date each month)" },
  { value: "quarterly", label: "Quarterly (every 3 months)" },
  { value: "custom", label: "Custom (every N days, weeks or months)" },
];

export const CUSTOM_UNITS = [
  { value: "days", label: "day(s)" },
  { value: "weeks", label: "week(s)" },
  { value: "months", label: "month(s)" },
];

// Without an end date, daily meetings run 3 months ahead; everything else one year.
export const DEFAULT_HORIZON_DAYS = { daily: 92, weekdays: 92 };
export const MAX_OCCURRENCES = 370;

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Parses "YYYY-MM-DD" as a local date (new Date("YYYY-MM-DD") would be UTC midnight). */
export function localDate(value) {
  if (value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function step(date, repeatType, custom) {
  const d = new Date(date);
  if (repeatType === "daily") d.setDate(d.getDate() + 1);
  else if (repeatType === "weekdays") { do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6); }
  else if (repeatType === "weekly") d.setDate(d.getDate() + 7);
  else if (repeatType === "monthly") d.setMonth(d.getMonth() + 1);
  else if (repeatType === "quarterly") d.setMonth(d.getMonth() + 3);
  else if (repeatType === "custom") {
    const n = Math.max(1, Math.floor(Number(custom?.interval) || 1));
    if (custom?.unit === "days") d.setDate(d.getDate() + n);
    else if (custom?.unit === "months") d.setMonth(d.getMonth() + n);
    else d.setDate(d.getDate() + 7 * n);
  }
  return d;
}

/** Returns the dates (local midnight) a meeting happens on, from today onwards. */
export function meetingDates({ startDate, endDate, repeatType = "none", custom = null, today = new Date() }) {
  const start = localDate(startDate);
  if (!start) throw new Error("Choose a start date.");
  const todayDay = localDate(today);
  if (repeatType === "none") {
    if (start < todayDay) throw new Error("Cannot schedule meetings on past dates");
    return [start];
  }
  if (repeatType === "custom" && !(Number(custom?.interval) >= 1)) throw new Error("Enter how often the meeting repeats (1 or more).");
  const end = endDate ? localDate(endDate) : null;
  if (end && end < start) throw new Error("The end date is before the start date.");
  const yearAhead = new Date(start); yearAhead.setFullYear(yearAhead.getFullYear() + 1);
  let limit = yearAhead;
  if (!end && DEFAULT_HORIZON_DAYS[repeatType]) {
    limit = new Date(Math.max(start, todayDay)); limit.setDate(limit.getDate() + DEFAULT_HORIZON_DAYS[repeatType]);
  }
  if (end && end < limit) limit = end;

  let current = new Date(start);
  if (repeatType === "weekdays") while (current.getDay() === 0 || current.getDay() === 6) current.setDate(current.getDate() + 1);
  const dates = [];
  const seen = new Set();
  while (current <= limit && dates.length < MAX_OCCURRENCES) {
    if (current >= todayDay && !seen.has(dayKey(current))) { dates.push(new Date(current)); seen.add(dayKey(current)); }
    current = step(current, repeatType, custom);
  }
  if (!dates.length) throw new Error("No meeting dates fall on or after today. Check the start and end dates.");
  return dates;
}

/** Short label for a meeting's frequency. */
export function recurrenceLabel(meeting) {
  if (!meeting?.isRecurring) return "One-time";
  const p = meeting.recurrencePattern;
  if (p === "custom") {
    const c = meeting.recurrenceCustom || {};
    const n = Number(c.interval) || 1;
    const unit = c.unit || "weeks";
    return n === 1 ? `Every ${unit.replace(/s$/, "")}` : `Every ${n} ${unit}`;
  }
  return { daily: "Daily", weekdays: "Weekdays", weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly" }[p] || "Custom";
}
