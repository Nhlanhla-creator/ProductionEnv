/**
 * MOS pilot card. Shown on the Governance Calendar only for companies an admin has
 * switched on (mos/{companyId}.enabled). Every other company sees nothing.
 * Lets the company bring its current RAPs into the MOS once. The current screens
 * keep working as before.
 */
import React, { useEffect, useState } from "react";
import { getMosSwitch, getGovernanceMigration, runGovernanceMigration } from "../services/mosStore";

const box = {
  backgroundColor: "#EEF4EA", border: "1px solid #C5D6BB", borderLeft: "4px solid #5B7F4A",
  borderRadius: "8px", padding: "14px 18px", marginBottom: "16px", color: "#33402C", fontSize: "14px",
};
const btn = {
  padding: "8px 16px", backgroundColor: "#5B7F4A", color: "#fff", border: "none",
  borderRadius: "6px", fontWeight: 600, fontSize: "13px", cursor: "pointer",
};

export default function MosPilotCard({ companyId, currentUid }) {
  const [state, setState] = useState({ loading: true, on: false, pilot: null, migration: null });
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const isOwnCompany = Boolean(companyId && currentUid && companyId === currentUid);

  useEffect(() => {
    let alive = true;
    (async () => {
      const sw = await getMosSwitch(companyId);
      let migration = null;
      if (sw.enabled) {
        try { migration = await getGovernanceMigration(companyId); } catch { migration = null; }
      }
      if (alive) setState({ loading: false, on: sw.enabled, pilot: sw.pilot, migration });
    })();
    return () => { alive = false; };
  }, [companyId]);

  if (state.loading || !state.on) return null;

  const bringIn = async () => {
    setRunning(true); setError(null);
    try {
      const result = await runGovernanceMigration(companyId);
      setState((s) => ({ ...s, migration: result.summary }));
    } catch (e) {
      setError("Something went wrong bringing your RAPs in. Nothing was lost; please try again. (" + (e?.code || e?.message || "error") + ")");
    } finally {
      setRunning(false);
    }
  };

  const m = state.migration;
  return (
    <div style={box}>
      <div style={{ fontWeight: 700, marginBottom: 4 }}>
        MOS pilot{state.pilot ? `: ${state.pilot}` : ""}
      </div>
      {!m && isOwnCompany && (
        <>
          <div style={{ marginBottom: 10 }}>
            Your company is part of the MOS pilot. Bring your meetings and actions into the MOS once to get started.
            Your calendar stays exactly as it is.
          </div>
          <button style={{ ...btn, opacity: running ? 0.6 : 1 }} disabled={running} onClick={bringIn}>
            {running ? "Bringing in your RAPs…" : "Bring in my RAPs"}
          </button>
        </>
      )}
      {!m && !isOwnCompany && <div>This company is in the MOS pilot. Its RAPs haven't been brought in yet.</div>}
      {m && (
        <div>
          RAPs brought in: <strong>{m.counts?.meetings || 0}</strong> meetings,{" "}
          <strong>{m.counts?.instances || 0}</strong> meeting dates and <strong>{m.counts?.actions || 0}</strong> actions.
          {m.unlinkedOwners > 0 && <> {m.unlinkedOwners} actions still need their owner linked to a person.</>}
          {m.legacyDoneWithoutEvidence > 0 && <> {m.legacyDoneWithoutEvidence} actions were marked done without evidence and are flagged.</>}
          {" "}The MOS RAP screens are next.
        </div>
      )}
      {error && <div style={{ marginTop: 8, color: "#B71C1C" }}>{error}</div>}
    </div>
  );
}
