"use client"

/* File upload for the Universal Profile (restyled 14 Dec 2026).
   Same API as before (label, accept, multiple, required, onChange, value, isUploading).
   New: "Choose from My Documents" lists files already saved, so nothing is uploaded twice.
   A chosen file is stored as its link, the same way an uploaded file is once saved. */
import { createContext, useContext, useEffect, useId, useState } from "react"
import { Upload, X, FileText, Loader2, FolderOpen } from "lucide-react"

// Documents already in My Documents: [{ key, label, url }]. Provided by the profile page.
export const VaultContext = createContext([])

const nameOf = (file, vault) => {
  if (!file) return "File"
  if (typeof file === "string") {
    const hit = vault.find((d) => d.url === file)
    if (hit) return hit.label
    try { return decodeURIComponent(file.split("?")[0].split("/").pop()).split("/").pop() || "Saved file" } catch { return "Saved file" }
  }
  return file.name || file.label || "File"
}

export default function FileUpload({
  label,
  accept = ".pdf,.doc,.docx,.jpg,.jpeg,.png",
  multiple = false,
  required = false,
  onChange,
  value = [],
  isUploading = false,
}) {
  const vault = useContext(VaultContext) || []
  const [files, setFiles] = useState([])
  const [isDragging, setIsDragging] = useState(false)
  const [picking, setPicking] = useState(false)
  const inputId = `file-upload-${useId().replace(/:/g, "")}`

  useEffect(() => {
    setFiles(Array.isArray(value) ? value : value ? [value] : [])
  }, [value])

  const commit = async (next, previous) => {
    setFiles(next)
    if (!onChange) return
    try { await onChange(next) } catch (error) { console.error("Error updating files:", error); setFiles(previous) }
  }

  const addFiles = (incoming) => {
    if (isUploading || !incoming.length) return
    const prev = Array.isArray(files) ? files : []
    commit(multiple ? [...prev, ...incoming] : incoming.slice(0, 1), prev)
  }

  const handleFileChange = (e) => {
    addFiles(Array.from(e.target.files || []))
    e.target.value = ""
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    addFiles(Array.from(e.dataTransfer.files || []))
  }

  const removeFile = (index) => {
    if (isUploading) return
    const prev = Array.isArray(files) ? files : []
    const next = [...prev]
    next.splice(index, 1)
    commit(next, prev)
  }

  const pick = (url) => {
    setPicking(false)
    const prev = Array.isArray(files) ? files : []
    if (prev.includes(url)) return
    commit(multiple ? [...prev, url] : [url], prev)
  }

  const safeFiles = Array.isArray(files) ? files : []

  return (
    <div style={{ marginBottom: 8, width: "100%", maxWidth: 420, fontFamily: "Inter, system-ui, sans-serif" }}>
      {label && (
        <label htmlFor={inputId} style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#372C27", marginBottom: 6 }}>
          {label} {required && <span style={{ color: "#8E241C" }} aria-hidden="true">*</span>}
        </label>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <label
          htmlFor={inputId}
          onDragOver={(e) => { e.preventDefault(); if (!isUploading) setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          style={{
            flex: "1 1 180px", minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            border: `1.5px dashed ${isDragging ? "#754A2D" : "#D3D2CE"}`, borderRadius: 10, padding: "8px 12px",
            background: isDragging ? "#F3ECE6" : "#FFFFFF", color: "#754A2D", fontSize: 14, fontWeight: 600,
            cursor: isUploading ? "not-allowed" : "pointer", opacity: isUploading ? 0.6 : 1,
          }}
        >
          {isUploading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}
          {isUploading ? "Uploading…" : "Upload or drop a file"}
        </label>
        <input id={inputId} type="file" style={{ display: "none" }} accept={accept} multiple={multiple} onChange={handleFileChange} disabled={isUploading} />
        {vault.length > 0 && (
          <button type="button" onClick={() => setPicking((p) => !p)} aria-expanded={picking}
            style={{ minHeight: 44, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 12px", borderRadius: 10, border: "1px solid #754A2D", background: "#FFFFFF", color: "#754A2D", fontWeight: 600, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
            <FolderOpen size={16} aria-hidden="true" /> Choose from My Documents
          </button>
        )}
      </div>
      <div style={{ fontSize: 12.5, color: "#6B6B6B", marginTop: 4 }}>{accept.replace(/\./g, "").replace(/,/g, ", ").toUpperCase()}</div>

      {picking && (
        <div role="listbox" aria-label="My Documents" style={{ marginTop: 8, border: "1px solid #E4E4E4", borderRadius: 10, background: "#FFFFFF", maxHeight: 220, overflowY: "auto" }}>
          {vault.map((d) => (
            <button key={d.url} type="button" role="option" aria-selected={safeFiles.includes(d.url)} onClick={() => pick(d.url)}
              style={{ display: "flex", width: "100%", gap: 8, alignItems: "center", padding: "10px 12px", border: 0, borderTop: "1px solid #F0EEEA", background: "transparent", textAlign: "left", fontSize: 14, color: "#1C1C1C", cursor: "pointer", minHeight: 44, fontFamily: "inherit" }}>
              <FileText size={16} color="#754A2D" aria-hidden="true" /> {d.label}
            </button>
          ))}
        </div>
      )}

      {safeFiles.length > 0 && (
        <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          {safeFiles.map((file, index) => (
            <li key={index} style={{ display: "flex", alignItems: "center", gap: 8, background: "#F6F5F2", border: "1px solid #E4E4E4", padding: "6px 8px 6px 10px", borderRadius: 8, fontSize: 13.5 }}>
              <FileText size={15} color="#754A2D" aria-hidden="true" style={{ flexShrink: 0 }} />
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nameOf(file, vault)}</span>
              <button type="button" onClick={() => removeFile(index)} disabled={isUploading} aria-label={`Remove ${nameOf(file, vault)}`}
                style={{ border: 0, background: "none", color: "#6B6B6B", cursor: "pointer", minWidth: 32, minHeight: 32, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                <X size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
