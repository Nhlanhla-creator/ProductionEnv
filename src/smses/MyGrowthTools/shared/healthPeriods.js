export const HEALTH_PERIOD_OPTIONS = [12, 6, 3];

const dateOnly = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const parseDateOnly = (value) => {
  const [year, month, day] = String(value || "").split("-").map(Number);
  return new Date(year, month - 1, day);
};

const makeMonthPeriod = (start, end) => {
  const months = [];
  for (let date = new Date(start.getFullYear(), start.getMonth(), 1); date <= end; date = new Date(date.getFullYear(), date.getMonth() + 1, 1)) {
    const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    if (date >= start && monthEnd <= end) {
      months.push({
        year: date.getFullYear(),
        month: date.getMonth(),
        label: date.toLocaleString("en-US", { month: "short" }) + ` ${date.getFullYear()}`,
      });
    }
  }
  return { startDate: dateOnly(start), endDate: dateOnly(end), months };
};

export const completePeriodEndingLastMonth = (monthCount, now = new Date()) => {
  const end = new Date(now.getFullYear(), now.getMonth(), 0);
  const start = new Date(end.getFullYear(), end.getMonth() + 1 - monthCount, 1);
  return makeMonthPeriod(start, end);
};

export const currentPeriodAfterBaseline = (monthCount, baseline, now = new Date()) => {
  const end = new Date(now.getFullYear(), now.getMonth(), 0);
  const requestedStart = new Date(end.getFullYear(), end.getMonth() + 1 - monthCount, 1);
  const baselineEnd = baseline?.period?.endDate
    ? parseDateOnly(baseline.period.endDate)
    : baseline?.lockedAt ? new Date(baseline.lockedAt) : null;
  // Monthly source data cannot be split within a month, so exclude the entire baseline month.
  const firstPostBaselineMonth = baselineEnd
    ? new Date(baselineEnd.getFullYear(), baselineEnd.getMonth() + 1, 1)
    : requestedStart;
  const start = firstPostBaselineMonth > requestedStart ? firstPostBaselineMonth : requestedStart;
  return makeMonthPeriod(start, end);
};

export const formatPeriod = (period) => (Array.isArray(period?.months) ? period.months.length : Number(period?.months)) > 0
  ? `${period.startDate} to ${period.endDate}`
  : "No complete months yet";

export const timestampInPeriod = (value, period) => {
  if (!value || !Array.isArray(period?.months) || !period.months.length) return false;
  const time = value?.toDate ? value.toDate().getTime() : new Date(value).getTime();
  const start = parseDateOnly(period.startDate).getTime();
  const endOfDay = parseDateOnly(period.endDate);
  endOfDay.setHours(23, 59, 59, 999);
  return Number.isFinite(time) && time >= start && time <= endOfDay.getTime();
};

export const recordInPeriod = (record, period) => timestampInPeriod(
  record?.updatedAt || record?.createdAt || record?.lastUpdated,
  period
);
