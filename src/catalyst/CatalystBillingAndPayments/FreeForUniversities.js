/**
 * Universities and colleges use BIG for free (product owner, 28 Dec 2026). The catalyst billing pages
 * show this instead of plans, prices and payment details when the catalyst is a university.
 */
import React from "react"
import { Link } from "react-router-dom"
import { INK, TYPE, ui, STATUS } from "../../design/kit"
import { isUniversity } from "../catalystKinds"
import { useCatalystKinds } from "../useCatalystKinds"

export function FreeForUniversities() {
  return (
    <main style={{ padding: 24, maxWidth: 720 }}>
      <section style={{ ...ui.card, padding: 24 }} aria-labelledby="free-uni">
        <span style={{ ...TYPE.meta, color: STATUS.good, background: STATUS.goodSoft, borderRadius: 999, padding: "3px 10px" }}>Free</span>
        <h1 id="free-uni" style={{ ...TYPE.h2, color: INK.ink, margin: "12px 0 6px" }}>BIG is free for universities and colleges</h1>
        <p style={{ ...TYPE.body, color: INK.body, margin: 0 }}>
          There's no plan to choose and nothing to pay. You won't be asked for billing details.
        </p>
        <div style={{ marginTop: 16 }}>
          <Link to="/support-profile" style={ui.primary}>Back to my profile</Link>
        </div>
      </section>
    </main>
  )
}

/** Shows the page as usual, or the free notice for a university. Nothing shows while the kinds load. */
export const freeForUniversities = (Page) =>
  function UniversityAwarePage(props) {
    const kinds = useCatalystKinds()
    if (kinds === null) return null
    return isUniversity(kinds) ? <FreeForUniversities /> : <Page {...props} />
  }
