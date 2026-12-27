/**
 * Free trials for investors and sponsors: 30 days, no card, once per account (product owner, 27 Dec 2026).
 * A trial that has run out is judged by subscriptionLapsed, the same check that locks the pages.
 */
import { addDays, subscriptionLapsed } from "../../billing/billingLogic"

export const FREE_TRIAL_DAYS = 30

export const trialDates = (now = new Date()) => ({ start: now, end: addDays(now, FREE_TRIAL_DAYS) })

/** True when this account has had a trial, whichever record says so. */
export const trialUsed = (userDoc = {}, history = []) =>
  !!(userDoc.trialUsed || userDoc.currentSubscription?.trialStartDate || history.some((r) => r?.isTrialPeriod || r?.trialStartDate))

/** The date a trial ended, or null when it is still running or there was none. */
export const trialEndedOn = (sub) => (sub?.isTrialPeriod && subscriptionLapsed(sub) ? sub.trialEndDate : null)

export const dayMonthYear = (d) => new Date(d).toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" })
