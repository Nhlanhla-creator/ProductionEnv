/**
 * Messages for advisors (advisor round, 23 Dec 2026): the redesigned messages page (#78) that SMEs/NGOs and
 * interns use, unchanged. Its links point at SME pages, so clicks are sent to the matching advisor page here
 * instead (as the intern round does), keeping the shared page untouched while the SME dashboard is frozen.
 * The advisor's SMEs/NGOs appear as contacts through the AdvisorApplications row in src/messages/service.js.
 */
import React from "react"
import { useNavigate } from "react-router-dom"
import MessagesPage from "../../messages/MessagesPage"
import { BUTTONS, advisorPath } from "./advisorLinks"

export default function AdvisorMessages() {
  const navigate = useNavigate()
  const redirect = (e) => {
    const a = e.target.closest?.("a[href]")
    const b = !a && e.target.closest?.("button")
    const to = a ? advisorPath(a.getAttribute("href")) : b ? BUTTONS[b.textContent.trim()] : null
    if (!to) return
    e.preventDefault()
    e.stopPropagation()
    navigate(to)
  }
  return <div onClickCapture={redirect}><MessagesPage /></div>
}
