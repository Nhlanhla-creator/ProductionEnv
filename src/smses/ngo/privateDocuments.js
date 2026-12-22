/* ════════════════════════════════════════════════════════════════════════════
   Private documents (decided 22 Dec 2026): certified IDs of trustees and board members are required,
   but only the NGO and BIG admins may see them. They are stored in Storage under
   privateDocuments/{uid}/{folder}/, which the Storage rule limits to the owner and BIG admins.
   No download link is saved in the profile, so matching, CMF and funder reads never reach them.
   ════════════════════════════════════════════════════════════════════════ */
import { useCallback, useEffect, useState } from "react"
import { getStorage, ref, listAll, getMetadata, uploadBytes, deleteObject, getDownloadURL } from "firebase/storage"

export const PRIVATE_FOLDERS = { "Certified IDs of Trustees / Board Members": "trusteeIds" }
export const PRIVATE_TYPES = ["application/pdf", "image/jpeg", "image/png"]
export const PRIVATE_MAX_BYTES = 10 * 1024 * 1024

export const privatePath = (uid, folder, name = "") => `privateDocuments/${uid}/${folder}${name ? `/${name}` : ""}`

/** A safe, unique file name: date, then the original name without odd characters. */
export function privateFileName(file, now = new Date()) {
  const base = String(file?.name || "document").replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80)
  return `${now.toISOString().replace(/[:.]/g, "-")}_${base}`
}

/** Why a file can't be uploaded privately, or "" when it can. */
export function privateFileProblem(file) {
  if (!file) return "Choose a file."
  if (!PRIVATE_TYPES.includes(file.type)) return "Upload a PDF, JPG or PNG."
  if (file.size >= PRIVATE_MAX_BYTES) return "Files must be under 10 MB."
  return ""
}

/** Lists, uploads, opens and deletes one NGO's private documents for one label. */
export function usePrivateDocuments(uid, label, enabled) {
  const folder = PRIVATE_FOLDERS[label]
  const [files, setFiles] = useState([])
  const [error, setError] = useState("")

  const refresh = useCallback(async () => {
    if (!enabled || !uid || !folder) { setFiles([]); return }
    try {
      const storage = getStorage()
      const listed = await listAll(ref(storage, privatePath(uid, folder)))
      const metas = await Promise.all(listed.items.map((item) => getMetadata(item).then((m) => ({
        path: item.fullPath,
        name: (m.customMetadata && m.customMetadata.originalName) || item.name.replace(/^[^_]+_/, ""),
        uploadedAt: m.timeCreated ? new Date(m.timeCreated) : null,
      }))))
      metas.sort((a, b) => (b.uploadedAt?.getTime() || 0) - (a.uploadedAt?.getTime() || 0))
      setFiles(metas)
      setError("")
    } catch (e) {
      console.error("Could not list private documents:", e)
      setError("Private documents can't be opened right now.")
    }
  }, [uid, folder, enabled])

  useEffect(() => { refresh() }, [refresh])

  const upload = async (file) => {
    const problem = privateFileProblem(file)
    if (problem) { setError(problem); return false }
    const storage = getStorage()
    await uploadBytes(ref(storage, privatePath(uid, folder, privateFileName(file))), file, {
      contentType: file.type,
      customMetadata: { originalName: String(file.name || "").slice(0, 120), label },
    })
    await refresh()
    return true
  }
  const remove = async (path) => { await deleteObject(ref(getStorage(), path)); await refresh() }
  // Opens the file in a new tab. The link is made on request and never stored.
  const open = async (path) => {
    const win = window.open("", "_blank")
    if (win) win.opener = null
    try {
      const url = await getDownloadURL(ref(getStorage(), path))
      if (win) win.location.href = url; else window.location.assign(url)
    } catch (e) {
      if (win) win.close()
      setError("This file can't be opened right now.")
    }
  }
  const newest = files[0]?.uploadedAt || null

  return { files, error, newest, upload, remove, open, refresh }
}
