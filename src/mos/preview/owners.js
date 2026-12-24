/** Choosing who owns an action: people with their own sign-in first, then the company's people list, then any name. */
import React, { useMemo, useState } from "react";
import { T } from "./ui";
import { useCompanyRecords } from "./company";
import { defaultPeople, useCompany } from "./setup";
import { useSession } from "./session";

const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

export function useOwners() {
  const co = useCompany();
  const { team } = useCompanyRecords();
  const [people] = useSession(`people:${co.key}`, () => defaultPeople(co.key));
  return useMemo(() => {
    const accounts = team.map((t) => ({ uid: t.uid, name: t.name || (people.find((p) => p.email && same(p.email, t.email)) || {}).name || t.email })).filter((t) => t.name);
    const emails = team.map((t) => t.email).filter(Boolean);
    const listed = people.filter((p) => p.name && !accounts.some((t) => same(t.name, p.name)) && !emails.some((e) => same(e, p.email))).map((p) => ({ uid: null, name: p.name, role: p.role }));
    return { accounts, listed };
  }, [team, people]);
}

/** Is this action the signed-in person's? By account, or by name for actions typed before owners were picked. */
export function useIsMine() {
  const { me } = useCompanyRecords();
  const { accounts } = useOwners();
  const mine = accounts.find((t) => t.uid === me);
  return (a) => (a.ownerUid ? a.ownerUid === me : !!mine && same(a.owner, mine.name));
}

const OTHER = "\u0000other";
export function OwnerPicker({ owner, onPick, label = "By whom", style }) {
  const { accounts, listed } = useOwners();
  const known = [...accounts, ...listed].some((p) => same(p.name, owner));
  const [typing, setTyping] = useState(false);
  const other = typing || (!!owner && !known);
  const pick = (v) => {
    if (v === OTHER) { setTyping(true); onPick({ owner: "", ownerUid: null }); return; }
    setTyping(false);
    const p = [...accounts, ...listed].find((x) => x.name === v);
    onPick({ owner: v, ownerUid: p?.uid || null });
  };
  const value = other ? OTHER : ([...accounts, ...listed].find((p) => same(p.name, owner)) || {}).name || "";
  return (
    <span style={{ display: "grid", gap: 4, minWidth: 0 }}>
      <select aria-label={label} value={value} onChange={(e) => pick(e.target.value)} style={{ ...style, color: T.ink }}>
        <option value="">Choose a person</option>
        {accounts.length > 0 && <optgroup label="Has a sign-in">{accounts.map((p) => <option key={p.uid} value={p.name}>{p.name}</option>)}</optgroup>}
        {listed.length > 0 && <optgroup label="On your people list">{listed.map((p) => <option key={p.name} value={p.name}>{p.name}{p.role ? `, ${p.role.toLowerCase()}` : ""}</option>)}</optgroup>}
        <option value={OTHER}>Someone else</option>
      </select>
      {other && <input aria-label={`${label}: name`} placeholder="Type their name" value={owner} onChange={(e) => { setTyping(true); onPick({ owner: e.target.value, ownerUid: null }); }} style={style} />}
    </span>
  );
}
