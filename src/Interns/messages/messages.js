/**
 * Messages for interns (intern round, 21 Dec 2026): the redesigned messages page (#78), unchanged.
 * Its links point at SME pages, so clicks are sent to the matching intern page here instead. This keeps the shared
 * page untouched while the SME dashboard is frozen; fold this into the page's own links after the freeze.
 */
import React from "react"
import { useNavigate } from "react-router-dom"
import MessagesPage from "../../messages/MessagesPage"

export const INTERN_PATHS = {
  "/my-documents": "/intern-documents",
  "/dashboard": "/intern-dashboard",
  "/calendar": "/intern-calendar",
  "/requests/interns": "/intern-matches",
  "/opportunities/customers": "/intern-matches",
  "/billing/subscriptions": "/intern-settings",
}
const BUTTONS = { "Open intern requests": "/intern-matches", "See who matches you": "/intern-matches" }

export function internPath(href) {
  if (!href) return null
  let path
  try { path = new URL(href, window.location.origin).pathname } catch { return null }
  return INTERN_PATHS[path] || null
}

export default function InternMessages() {
  const navigate = useNavigate()
  const redirect = (e) => {
    const a = e.target.closest?.("a[href]")
    const b = !a && e.target.closest?.("button")
    const to = a ? internPath(a.getAttribute("href")) : b ? BUTTONS[b.textContent.trim()] : null
    if (!to) return
    e.preventDefault()
    e.stopPropagation()
    navigate(to)
  }
  return <div onClickCapture={redirect}><MessagesPage /></div>
}
