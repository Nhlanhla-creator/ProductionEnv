"use client"

import React, { useEffect, useState } from "react"
import { getAuth, onAuthStateChanged } from "firebase/auth"
import {
  collection,
  query,
  where,
  getDocs,
} from "firebase/firestore"
import { db } from "../../firebaseConfig"
import { loadCompanySummaries } from "../../services/companySummary"
import MessagesComponent from "../../components/Messages/MessagesComponent"

export default function ProcurementMessages() {
  const [recipientsList, setRecipientsList] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const auth = getAuth()

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setRecipientsList([])
        setLoading(false)
        return
      }

      try {
        const recipientsMap = new Map()

        // 1. Gather suppliers from cohort memberships
        try {
          const cohortsSnap = await getDocs(
            query(collection(db, "esdCohorts"), where("buyerId", "==", user.uid))
          )
          cohortsSnap.forEach((docSnap) => {
            const data = docSnap.data()
            const members = data.members || []
            members.forEach((m) => {
              const id = m.id || m.supplierId || m.smeId
              const name = m.name || m.businessName || "Cohort Supplier"
              if (id && !recipientsMap.has(id)) {
                recipientsMap.set(id, { id, name })
              }
            })
          })
        } catch (err) {
          console.warn("Cohort suppliers query warning:", err)
        }

        // 2. Gather suppliers from RFI interactions
        try {
          const rfiSnap = await getDocs(
            query(collection(db, "procurementInteractions"), where("buyerId", "==", user.uid))
          )
          rfiSnap.forEach((docSnap) => {
            const data = docSnap.data()
            const id = data.supplierId || data.smeId
            const name = data.supplierName || data.businessName || "Supplier"
            if (id && !recipientsMap.has(id)) {
              recipientsMap.set(id, { id, name })
            }
          })
        } catch (err) {
          console.warn("RFI query warning:", err)
        }

        // 3. Fallback: also list companies from their summaries (never full profiles)
        if (recipientsMap.size < 10) {
          try {
            ;(await loadCompanySummaries()).slice(0, 30).forEach(({ id, entityOverview: e = {} }) => {
              if (id && !recipientsMap.has(id)) recipientsMap.set(id, { id, name: e.registeredName || e.tradingName || "Registered Supplier" })
            })
          } catch (err) {
            console.warn("Company list warning:", err)
          }
        }

        setRecipientsList(Array.from(recipientsMap.values()))
      } catch (error) {
        console.error("Error loading Procurement recipients:", error)
      } finally {
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [])

  const config = {
    showSidebarOffset: false,
    supportAttachments: true,
    showSearchIcon: true,
    hasRecipientDropdown: true,
  }

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "60vh",
          fontFamily: "'Inter', sans-serif",
          color: "var(--wl-primary, #4A352F)",
        }}
      >
        Loading messages...
      </div>
    )
  }

  return <MessagesComponent config={config} recipientsList={recipientsList} />
}

