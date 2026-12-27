"use client"
import React from "react"
import { Message, RecordPage } from "../../components/records/RecordParts"

/** Members' plans are private to each member, and nothing on BIG lets an association pay for them yet. */
export default function Subscriptions() {
  return (
    <RecordPage title="Members' plans">
      <Message title="Nothing to show yet" text="Each member chooses and pays for its own BIG plan, and that stays private to the member. If associations can buy plans for their members later, they will be listed here." />
    </RecordPage>
  )
}
