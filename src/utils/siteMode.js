// Which site is this? Testing shortcuts and sample data depend on it, never on the address typed by a visitor.
import { isDemoSite } from "../calendar/calendarStore";

const here = () => (typeof window !== "undefined" ? window.location.hostname : "");

// A developer's own computer. The only place where sign-in may be skipped.
export const isLocalDev = (host = here()) => /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(host);

// The skip itself: local development only, and only when asked for.
export const devBypassOn = (host = here()) => {
  if (!isLocalDev(host)) return false;
  try {
    return window.location.search.includes("dev=true") || sessionStorage.getItem("devMode") === "true";
  } catch {
    return false;
  }
};

// Sample suppliers, tenders and programmes: the test site and local development only.
export const samplesAllowed = (host = here()) => isDemoSite(host) || isLocalDev(host);
