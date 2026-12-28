import React, { useEffect, useState } from "react"
import databaseService from "../../services/databaseService"
import styles from "./admin-header.module.css"

const ASK = "Show live data from bigmarketplace.africa?\n\nThe member lists will show real members, and changes you make there change their real accounts."

/** Which data the admin member lists show, and the switch between them on the test site. Asks before it shows live data. */
export default function DatabaseBadge() {
  const [, refresh] = useState(0)
  useEffect(() => {
    const changed = () => refresh((n) => n + 1)
    window.addEventListener("databaseChanged", changed)
    return () => window.removeEventListener("databaseChanged", changed)
  }, [])

  const live = databaseService.showsLiveData()
  const look = `${styles["db-toggle-button"]} ${live ? styles["db-toggle-production"] : styles["db-toggle-testing"]}`
  const inside = (
    <>
      <span className={`${styles["db-dot"]} ${live ? styles["db-dot-production"] : styles["db-dot-testing"]}`} />
      <span>{live ? "LIVE DATA" : "TEST DATA"}</span>
    </>
  )
  if (databaseService.onLiveSite()) return <span className={look} style={{ cursor: "default" }}>{inside}</span>

  const change = () => {
    if (!live && !window.confirm(ASK)) return
    const database = databaseService.toggleDatabase()
    window.dispatchEvent(new CustomEvent("databaseChanged", { detail: { database } }))
  }
  return (
    <button type="button" className={look} onClick={change} title={live ? "The member lists show real members. Go back to test data" : "The member lists show test data. Show live data"}>
      {inside}
    </button>
  )
}
