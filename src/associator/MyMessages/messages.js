import React, { useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "../../firebaseConfig"
import MessagesComponent from "../../components/Messages/MessagesComponent"
import { loadMembers } from "../members"

const CONFIG = { showSearchIcon: true, hasRecipientDropdown: true, supportAttachments: true }

/** Messages for an association. It can write to its own members, chosen by name; it doesn't see their email addresses. */
export default function AssociatorMessages() {
  const [members, setMembers] = useState([])

  useEffect(() => {
    let on = true
    const stop = onAuthStateChanged(auth, (user) => {
      if (user) loadMembers(user.uid).then((d) => on && setMembers(d.members.map(({ id, name }) => ({ id, name })))).catch((e) => console.warn("Members not loaded:", e?.message || e))
    })
    return () => { on = false; stop() }
  }, [])

  return <MessagesComponent config={CONFIG} recipientsList={members} />
}
