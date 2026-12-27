import { DOCUMENT_MAPPING } from "../../utils/documentMapping"
import { NGO_NEW_DOCUMENT_IDS, NGO_VALIDITY_MONTHS, ngoExpiryDate, uploadedAtOf } from "../ngo/ngoDocuments"

/** Every document with an expiry date: the one read from the document, or for NGOs the document's normal life. */
export function expiryRows(profile = {}, ngo = false) {
  const ids = { ...Object.fromEntries(Object.entries(DOCUMENT_MAPPING).map(([label, d]) => [d.id, label])), ...Object.fromEntries(Object.entries(NGO_NEW_DOCUMENT_IDS).map(([label, id]) => [id, label])) }
  const found = {}
  Object.entries(profile.verification || {}).forEach(([id, v]) => { if (v?.expiryDate || v?.validUntil) found[id] = v.expiryDate || v.validUntil })
  Object.entries(profile.documents || {}).forEach(([key, v]) => { const id = key.replace(/_expiry$/, ""); if (id !== key && v && !found[id]) found[id] = v })
  if (ngo) Object.keys(NGO_VALIDITY_MONTHS).forEach((label) => {
    const id = NGO_NEW_DOCUMENT_IDS[label] || DOCUMENT_MAPPING[label]?.id || label
    const at = uploadedAtOf(profile.documents, id)
    const until = !found[id] && at && ngoExpiryDate(label, at, profile.entityOverview?.financialYearEnd)
    if (until) found[id] = until
  })
  return Object.entries(found).filter(([id]) => ids[id]).map(([id, date]) => ({ id, label: ids[id], date }))
}
