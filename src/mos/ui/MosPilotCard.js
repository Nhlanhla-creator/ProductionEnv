/**
 * MOS pilot card. Shown on the Governance Calendar only for companies an admin has
 * switched on (mos/{companyId}.enabled). Every other company sees nothing.
 * Brings new meetings and actions from the calendar into the MOS. Anything already
 * in the MOS is left as it is. The current screens keep working as before.
 */
import React, { useEffect, useState } from "react";
import { getMosSwitch, getMosSummary, syncGovernanceCalendar } from "../services/mosStore";

const box = {
  backgroundColor: "#EEF4EA", border: "1px solid #C5D6BB", borderLeft: "4px solid #5B7F4A",
  borderRadius: "8px", padding: "14px 18px", marginBottom: "16px", color: "#33402C", fontSize: "14px",
};
const btn = {
  padding: "8px 16px", backgroundColor: "#5B7F4A", color: "#fff", border: "none",
  borderRadius: "6px", fontWeight: 600, fontSize: "13px", cursor: "pointer",
};
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export default function MosPilotCard({ companyId, currentUid }) {
  const [state, setState] = useState({ loading: true, on: false, pilot: null, summary: null });
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const isOwnCompany = Boolean(companyId && currentUid && companyId === currentUid);

  useEffect(() => {
    let alive = true;
    (async () => {
      const sw = await getMosSwitch(companyId);
      let summary = null;
      if (sw.enabled) {
        try { summary = await getMosSummary(companyId); } catch { summary = null; }
      }
      if (alive) setState({ loading: false, on: sw.enabled, pilot: sw.pilot, summary });
    })();
    return () => { alive = false; };
  }, [companyId]);

  if (state.loading || !state.on) return null;

  const bringIn = async () => {
    setRunning(true); setError(null); setMessage(null);
    try {
      const { added, summary } = await syncGovernanceCalendar(companyId);
      const total = (added.meetings || 0) + (added.meetingInstances || 0) + (added.actions || 0);
      setMessage(total
        ? `Added ${plural(added.meetings || 0, "meeting", "meetings")}, ${plural(added.meetingInstances || 0, "meeting date", "meeting dates")} and ${plural(added.actions || 0, "action", "actions")}.`
        : "Nothing new to bring in. Everything on your calendar is already in the MOS.");
      setState((s) => ({ ...s, summary }));
    } catch (e) {
      setError("Something went wrong bringing your RAPs in. Nothing was lost; please try again. (" + (e?.code || e?.message || "error") + ")");
    } finally {
      setRunning(false);
    }
  };

  const m = state.summary;
  return (
    <div style={box}>
      <div style={{ fontWeight: 700, marginBottom: 4 }}>
        MOS pilot{state.pilot ? `: ${state.pilot}` : ""}
      </div>
      {m && (
        <div style={{ marginBottom: isOwnCompany ? 10 : 0 }}>
          In the MOS: <strong>{m.counts.meetings}</strong> meetings, <strong>{m.counts.instances}</strong> meeting dates
          and <strong>{m.counts.actions}</strong> actions.
          {m.unlinkedOwners > 0 && <> {plural(m.unlinkedOwners, "action needs", "actions need")} an owner linked to a person.</>}
          {m.legacyDoneWithoutEvidence > 0 && <> {plural(m.legacyDoneWithoutEvidence, "action was", "actions were")} marked done without evidence and {m.legacyDoneWithoutEvidence === 1 ? "is" : "are"} flagged.</>}
        </div>
      )}
      {isOwnCompany && (
        <>
          <div style={{ marginBottom: 10, fontSize: 13 }}>
            Add meetings and actions on your calendar as usual, then bring them in. Anything already in the MOS stays as it is.
          </div>
          <button style={{ ...btn, opacity: running ? 0.6 : 1 }} disabled={running} onClick={bringIn}>
            {running ? "Bringing in your RAPs…" : "Bring in new RAPs"}
          </button>
        </>
      )}
      {message && <div style={{ marginTop: 8 }}>{message}</div>}
      {error && <div style={{ marginTop: 8, color: "#B71C1C" }}>{error}</div>}
    </div>
  );
}
