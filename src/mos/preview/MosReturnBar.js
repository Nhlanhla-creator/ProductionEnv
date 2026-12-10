/**
 * Shown on Growth Suite screens opened from the new Growth Suite preview, so the user can always
 * get back to the MOS page they came from. Set by the MOS "Builds on" links.
 */
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, X } from "lucide-react";

const KEY = "mosReturnTo";

export function rememberMosPage(url, label) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ url, label })); } catch { /* storage unavailable */ }
}

export default function MosReturnBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [ret, setRet] = useState(null);

  useEffect(() => {
    if (location.pathname.startsWith("/mos")) { setRet(null); return; }
    try { setRet(JSON.parse(sessionStorage.getItem(KEY) || "null")); } catch { setRet(null); }
  }, [location.pathname]);

  if (!ret) return null;
  const clear = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setRet(null); };
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 50, display: "flex", alignItems: "center", gap: 10, background: "#3E2723", color: "#fff", padding: "8px 16px", fontSize: 13 }}>
      <button onClick={() => { clear(); navigate(ret.url); }} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: "#fff", color: "#3E2723", border: "none", borderRadius: 8, padding: "6px 12px", fontWeight: 700, cursor: "pointer" }}>
        <ArrowLeft size={15} aria-hidden="true" /> Back to Growth Suite
      </button>
      <span style={{ color: "#E0E0E0" }}>You opened this Growth tools screen from {ret.label}.</span>
      <button onClick={clear} aria-label="Hide" style={{ marginLeft: "auto", background: "none", border: "none", color: "#E0E0E0", cursor: "pointer", display: "inline-flex" }}><X size={16} aria-hidden="true" /></button>
    </div>
  );
}
