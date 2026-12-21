/**
 * Settings for interns (intern round, 21 Dec 2026): the shared settings page, unchanged, without the Team Members
 * tab (interns hold personal accounts). Hidden here so the SME settings page is not touched during the freeze.
 */
import React from "react"
import Settings from "../../smses/Settings/Settings"

export default function InternSettings() {
  return (
    <div className="intern-settings">
      <style>{`.intern-settings button[title="Team Members is currently locked"]{display:none}`}</style>
      <Settings />
    </div>
  )
}
