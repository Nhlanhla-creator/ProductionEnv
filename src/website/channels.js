/**
 * Publishing channel connections: one record per company, shared by Marketing Studio > Channels
 * and (in the Settings round) Settings > Connected apps, so both always show the same connection.
 * Saved for the company (users/{ownerUid}/companyState, see services/settingsSync.js), with a copy in this browser.
 * Choices only: never put a password or token in this record. Those wait for the server (see "Marketing publishing
 * backend" in the open items doc). A URL alone never authorises publishing.
 */
import { useEffect, useState } from "react"
import { COMPANY, linkSetting, saveSetting } from "../services/settingsSync"

/** Website platforms and how BIG would publish to each (brief section 8). `phase` says when direct publishing arrives. */
export const PLATFORMS = [
  { id: "big", name: "Built and hosted by BIG", how: "Publishing straight from BIG", phase: "first" },
  { id: "wordpress", name: "WordPress", how: "WordPress REST API, with an application password you create", phase: "first" },
  { id: "shopify", name: "Shopify", how: "Shopify's content API", phase: "later" },
  { id: "wix", name: "Wix", how: "Wix's content API", phase: "later" },
  { id: "webflow", name: "Webflow", how: "Webflow's CMS API", phase: "later" },
  { id: "custom", name: "Custom-built website", how: "A secure API or webhook your developer sets up", phase: "later" },
  { id: "unsure", name: "I'm not sure", how: "Your developer or host can tell you. Until then, copy the content in", phase: "later" },
]
export const platformOf = (id) => PLATFORMS.find((p) => p.id === id) || null

/** Where articles land on the website. */
export const DESTINATIONS = ["News and insights", "Blog", "Case studies", "Projects"]

/** Social and other channels, in the order direct publishing is planned (open items: marketing publishing backend). */
export const SOCIALS = [
  { id: "linkedin", name: "LinkedIn", profileField: "linkedin", plan: "Direct posting comes after BIG websites and WordPress" },
  { id: "facebook", name: "Facebook", profileField: "facebook", plan: "Direct posting comes after LinkedIn" },
  { id: "instagram", name: "Instagram", profileField: null, plan: "Direct posting comes with Facebook" },
  { id: "youtube", name: "YouTube", profileField: null, plan: "Direct upload once there's demand" },
  { id: "tiktok", name: "TikTok", profileField: null, plan: "Direct upload once there's demand" },
  { id: "email", name: "Email newsletter", profileField: null, plan: "Copy into the mailing tool you use" },
]

/** Integration levels (brief: integration levels 01 to 04). */
export const LEVELS = [
  { n: 1, title: "Website linked", line: "Your profile has your website address. BIG opens it, but can't publish to it." },
  { n: 2, title: "Publishing set up", line: "You allow BIG to publish content you approve, through a supported connection." },
  { n: 3, title: "Company information in step", line: "Profile information you choose updates the matching pages on your website." },
  { n: 4, title: "Connected digital presence", line: "Publishing, scheduling, website content and marketing results, run from BIG." },
]

const KEY = (profileId) => `bigChannels:${profileId || "guest"}`
const EMPTY = { website: { platform: null, destination: DESTINATIONS[0], log: [] }, socials: {} }
const CHANGED = "big:channels-changed"

export function readChannels(profileId) {
  try { return { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY(profileId)) || "null") || {}) } } catch { return EMPTY }
}

export function useChannels(profileId) {
  const [rec, setRec] = useState(() => readChannels(profileId))
  useEffect(() => {
    setRec(readChannels(profileId))
    const sync = () => setRec(readChannels(profileId))
    window.addEventListener(CHANGED, sync)
    window.addEventListener("storage", sync)
    const unlink = linkSetting(COMPANY, profileId, "channels", KEY(profileId), sync)
    return () => { unlink(); window.removeEventListener(CHANGED, sync); window.removeEventListener("storage", sync) }
  }, [profileId])
  const update = (fn, note) => {
    const next = fn(readChannels(profileId))
    if (note) next.website = { ...next.website, log: [{ at: new Date().toISOString(), note }, ...(next.website.log || [])].slice(0, 20) }
    saveSetting(COMPANY, profileId, "channels", KEY(profileId), next)
    setRec(next)
    try { window.dispatchEvent(new CustomEvent(CHANGED)) } catch { /* no window */ }
  }
  return [rec, update]
}

/** The level a company has reached. Direct publishing (level 2) needs the backend round, so the front end stops at 1. */
export const levelFor = (websiteOk) => (websiteOk ? 1 : 0)
