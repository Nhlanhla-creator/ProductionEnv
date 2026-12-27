"use client"
import React from "react"
import { Message, RecordPage } from "../../components/records/RecordParts"

/** Uploads need a private file store for associations, which doesn't exist yet, so nothing is offered here. */
export default function AssociatorDocuments() {
  return (
    <RecordPage title="My documents">
      <Message title="Document storage isn't open yet" text="You can't upload or download association documents on BIG yet. Files chosen on this page before were not saved, so please keep your own copies." />
    </RecordPage>
  )
}
