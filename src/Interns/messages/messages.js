/**
 * Messages for interns (intern round, 21 Dec 2026): the redesigned messages page (#78), unchanged.
 * Its links point at SME pages, so clicks are sent to the matching intern page here instead. This keeps the shared
 * page untouched while the SME dashboard is frozen; fold this into the page's own links after the freeze.
 */
import React from "react"
import { useNavigate } from "react-router-dom"
import MessagesPage from "../../messages/MessagesPage"
import { BUTTONS, internPath } from "./internLinks"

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
