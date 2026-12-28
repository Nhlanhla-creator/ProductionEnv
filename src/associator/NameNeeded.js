import React from "react"
import { Link } from "react-router-dom"
import { ui } from "../design/kit"
import { Message } from "../components/records/RecordParts"
import { mailtoFor } from "../billing/payments"

const button = { ...ui.primary, minHeight: 44, boxSizing: "border-box", textDecoration: "none" }

/** Shown while BIG can't match anyone: no name chosen yet, or an association that isn't on BIG's list ("Other"). */
export default function NameNeeded({ typedName = "", notListed = false }) {
  if (!notListed) {
    return (
      <Message title="Complete your profile first" text="Choose your association's name in your profile. BIG uses it to find the people who say they belong to you.">
        <Link to="/associator-profile" style={button}>Open my profile</Link>
      </Message>
    )
  }
  return (
    <Message title="Your association isn't on BIG's list yet" text={`People can only choose associations on BIG's list. Ask us to add ${typedName ? `“${typedName}”` : "yours"}. Once it's there, choose it in your profile, and your members can choose it in theirs.`}>
      <a href={mailtoFor("our association added to BIG's list")} style={button}>Ask BIG to add us</a>
    </Message>
  )
}
