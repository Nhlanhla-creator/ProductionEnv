/**
 * Plans and modules for SMEs, with BIG account (plan, modules and every purchase in one history).
 * Built from the approved prototype (design gate 05, 13 Dec 2026). Rules live in billingLogic.js.
 */
import { useEffect, useMemo, useState } from "react";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";
import { INK, ROLE, STATUS, BRAND, TYPE, FONT, ui, KIT_CSS, RADIUS } from "../design/kit";
import { readMine } from "../opportunities/engine";
import {
  PLANS, MODULES, SERVICES, COMPARE, NGO_PRICES, rememberNgo, TRIAL_DAYS, trialDaysFor, annualOf, money, vatIn, longDate, readAccount, hasModule, recommend, ladderNote, quote,
  startPlan, startTrial, addModule, setDropping, setCancel, loadHistory, checkVoucher, redeemVoucher,
} from "./billingLogic";
import { PAYMENTS_LIVE, PaymentsOffNote } from "./payments";
import { isNgoProfileData } from "../smses/UniversalProfile/ngoTaxonomy";

const card = { ...ui.card, padding: 22 };
const h2 = { ...TYPE.h2, margin: 0, color: INK.ink };
const big = { ...ui.primary, minHeight: 44, padding: "0 18px" };
const plain = { ...ui.button, minHeight: 44, padding: "0 18px" };

const params = () => new URLSearchParams(window.location.search);
const safeBack = (b) => (b && b.startsWith("/") && !b.startsWith("//") ? b : null);

function useAccount() {
  const [state, setState] = useState(() => ({ loading: true, error: null, uid: null, acc: readAccount({}) }));
  const load = async (u) => {
    if (!u) { setState({ loading: false, error: null, uid: null, acc: readAccount({}) }); return; }
    try {
      const [snap, prof] = await Promise.all([
        getDoc(doc(getFirestore(), "users", u.uid)),
        getDoc(doc(getFirestore(), "universalProfiles", u.uid)).catch(() => null),
      ]);
      // An NGO profile gets NGO prices even when the account signed up as SME (22 Dec 2026).
      rememberNgo(u.uid, !!(prof && prof.exists() && isNgoProfileData(prof.data())));
      setState({ loading: false, error: null, uid: u.uid, acc: readAccount(snap.exists() ? snap.data() : {}) });
    } catch (e) { setState((s) => ({ ...s, loading: false, error: "We could not load your plan. Check your connection and try again." })); }
  };
  useEffect(() => onAuthStateChanged(getAuth(), load), []);
  return [state, () => load(getAuth().currentUser)];
}

export default function PlansPage() {
  const [{ loading, error, uid, acc }, reload] = useAccount();
  const p0 = params();
  const [view, setView] = useState(p0.get("view") === "account" ? "account" : "plans");
  const [cycle, setCycle] = useState("monthly");
  const [cart, setCart] = useState(null);
  const [done, setDone] = useState(null);
  const back = safeBack(p0.get("back"));
  const mine = useMemo(() => { try { return readMine(); } catch { return {}; } }, []);

  // Arriving from an unlock sheet: ?add=bids or ?plan=standard opens review and pay straight away.
  useEffect(() => {
    if (loading || cart) return;
    const add = p0.get("add"); const plan = p0.get("plan");
    if (add && MODULES.some((m) => m.id === add) && !hasModule(acc, add) && acc.idx > 0) { setCart({ kind: "module", id: add }); setView("review"); }
    else if (plan) { const idx = PLANS.findIndex((p) => p.key === plan); if (idx > acc.idx) { setCart({ kind: "plan", idx }); setView("review"); } }
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (c) => { setCart(c); setView("review"); window.scrollTo(0, 0); };
  const go = (v) => { setView(v); setCart(null); window.scrollTo(0, 0); };

  return (
    <div className="big-kit" style={{ background: INK.canvas, minHeight: "100vh", fontFamily: FONT.body, color: INK.body, ...TYPE.body }}>
      <style>{KIT_CSS}</style>
      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 24px 64px", display: "grid", gap: 28, boxSizing: "border-box" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", borderBottom: `1px solid ${INK.line}` }}>
          <nav aria-label="Billing" style={{ display: "flex", gap: 4 }}>
            {[["plans", "Plans and modules"], ["account", "BIG account"]].map(([k, label]) => {
              const on = view === k || (k === "plans" && (view === "review" || view === "done"));
              return <button key={k} type="button" onClick={() => go(k)} aria-current={on ? "page" : undefined} style={{ ...ui.quiet, padding: "12px", color: on ? INK.ink : INK.muted, borderBottom: `3px solid ${on ? BRAND.oldCopper : "transparent"}`, borderRadius: 0 }}>{label}</button>;
            })}
          </nav>
          {!loading && uid && <span style={{ ...TYPE.small, color: INK.muted }}>Your plan: {acc.plan.label}{acc.trialEnd ? `, free trial until ${longDate(acc.trialEnd)}` : ""}</span>}
        </header>

        {loading && <Skeleton />}
        {!loading && error && <Problem text={error} onRetry={reload} />}
        {!loading && !error && !uid && <Problem text="Sign in to see your plan." />}
        {!loading && !error && uid && view === "plans" && <Plans acc={acc} cycle={cycle} setCycle={setCycle} mine={mine} choose={choose} reload={reload} />}
        {!loading && !error && uid && view === "review" && cart && <Review acc={acc} cart={cart} cycle={cycle} setCycle={setCycle} onBack={() => go("plans")} onDone={async (d) => { await reload(); setDone(d); setView("done"); window.scrollTo(0, 0); }} />}
        {!loading && !error && uid && view === "done" && done && <Done d={done} back={back} onAccount={() => go("account")} onPlans={() => go("plans")} />}
        {!loading && !error && uid && view === "account" && <Account acc={acc} uid={uid} reload={reload} onPlans={() => go("plans")} />}
      </div>
    </div>
  );
}

function Skeleton() {
  const bar = (w, h = 14) => <div style={{ width: w, height: h, borderRadius: 6, background: "#EFEDE8" }} />;
  return <div aria-busy="true" aria-label="Loading your plan" style={{ display: "grid", gap: 16 }}>{bar("50%", 36)}{bar("70%")}<div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 16 }}>{[0, 1, 2, 3].map((i) => <div key={i} style={{ ...card, height: 300, display: "grid", gap: 12, alignContent: "start" }}>{bar("40%", 18)}{bar("60%", 28)}{bar("90%")}{bar("80%")}</div>)}</div></div>;
}

function Problem({ text, onRetry }) {
  return <div role="alert" style={{ ...card, borderTop: `4px solid ${STATUS.bad}`, display: "grid", gap: 10, maxWidth: 560 }}><strong style={{ color: INK.ink, fontSize: 16 }}>{text}</strong><span>Your current plan is not affected.</span>{onRetry && <button type="button" style={{ ...big, justifySelf: "start" }} onClick={onRetry}>Try again</button>}</div>;
}

function Plans({ acc, cycle, setCycle, mine, choose, reload }) {
  const rec = recommend(acc, mine);
  const note = ladderNote(acc);
  const annual = cycle === "annually";
  const sponsored = !!acc.sponsor;
  const scheduled = acc.raw.scheduledPlan ? PLANS.find((p) => p.stored === acc.raw.scheduledPlan) : null;
  const [moveDown, setMoveDown] = useState(null);
  return (
    <section style={{ display: "grid", gap: 28 }}>
      <div style={{ display: "grid", gap: 8, maxWidth: 720 }}>
        {NGO_PRICES ? (
          <>
            <h1 style={{ ...TYPE.display, margin: 0, color: INK.ink }}>Plans for NGOs.</h1>
            <p style={{ margin: 0, fontSize: 17 }}>Only what an NGO needs, 20% below SME prices. Have a sponsor voucher? Your plan is paid for: enter the code when you choose a plan. Try a paid plan free first: {PLANS[1].label} for {TRIAL_DAYS.verified} days, {PLANS[2].label} for {TRIAL_DAYS.standard} days, {PLANS[3].label} for {TRIAL_DAYS.premium} days. No card needed.</p>
          </>
        ) : (
          <>
        <h1 style={{ ...TYPE.display, margin: 0, color: INK.ink }}>Pay for what moves your organisation.</h1>
          <p style={{ margin: 0, fontSize: 17 }}>Four plans and three modules you can add. Try a paid plan free first: Verified for {TRIAL_DAYS.verified} days, Matchmaking for {TRIAL_DAYS.standard} days, Growth Suite for {TRIAL_DAYS.premium} days. No card needed, and nothing renews by itself. Prices include VAT.</p>
          </>
        )}
      </div>
      {!PAYMENTS_LIVE && <div style={{ maxWidth: 720 }}><PaymentsOffNote what="a paid plan" /></div>}

      {acc.trialEnded && acc.idx === 0 && <div style={{ ...card, background: STATUS.warnSoft || INK.canvas, border: "none" }}><strong style={{ color: INK.ink }}>Your free trial ended on {longDate(acc.trialEnded)}.</strong> You are back on Start and everything you saved is still here. Choose a plan when you are ready.</div>}
      {sponsored && <div style={{ ...card, background: STATUS.goodSoft, border: "none" }}><strong style={{ color: INK.ink }}>{acc.plan.label}, paid for by {acc.sponsor.name || "your voucher"}{acc.sponsor.until ? ` until ${longDate(acc.sponsor.until)}` : ""}.</strong> Everything in your plan is included, so there is nothing to buy. Before it ends, we will show you your options. Nothing renews without you choosing it.</div>}
      {scheduled && <div style={{ ...card, background: STATUS.warnSoft, border: "none", color: "#5C3A00" }}>You move to {scheduled.label} on {longDate(acc.raw.scheduledAt)}. Until then you keep everything in {acc.plan.label}.</div>}

      {rec && (
        <div style={{ background: ROLE.surfaceDark, color: BRAND.merino, borderRadius: 16, padding: "28px 32px", display: "flex", justifyContent: "space-between", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ display: "grid", gap: 6, maxWidth: 640 }}>
            <span style={{ ...TYPE.small, color: BRAND.greyGoose }}>Recommended for your organisation</span>
            <h2 style={{ ...TYPE.h2, margin: 0, color: "#FFFFFF", fontSize: 26 }}>{rec.plan.label}</h2>
            <p style={{ margin: 0 }}>{rec.reason}</p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" style={{ ...big, background: BRAND.merino, borderColor: BRAND.merino, color: BRAND.birch }} onClick={() => choose({ kind: "plan", idx: 2 })}>{acc.idx === 0 && !acc.trialUsed ? `Try ${rec.plan.label} free for ${trialDaysFor(rec.plan)} days` : `Switch to ${rec.plan.label}, ${money(rec.plan.m)} a month`}</button>
            {!NGO_PRICES && acc.idx > 0 && !acc.modules.includes("bids") && <button type="button" style={{ ...plain, background: "transparent", color: "#FFFFFF", borderColor: "#8C7B70" }} onClick={() => choose({ kind: "module", id: "bids" })}>Add BIG BIDS only, {money(250)}</button>}
          </div>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <h2 style={h2}>Plans</h2>
        <CycleToggle cycle={cycle} setCycle={setCycle} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 16 }}>
        {PLANS.map((p, i) => {
          const cur = i === acc.idx;
          const price = p.m === 0 ? "Free" : money(annual ? annualOf(p) : p.m);
          // The regular price is always shown; the trial is described beside it, never instead of it.
          const per = p.m === 0 ? "No card needed" : `${annual ? `a year (${money(annualOf(p) / 12)} a month)` : "a month"}, VAT included${acc.idx === 0 && !acc.trialUsed && trialDaysFor(p) ? `. Free for ${trialDaysFor(p)} days first, no card needed` : ""}`;
          const label = cur ? "Your plan" : i > acc.idx ? (acc.idx === 0 && p.m > 0 ? `Try ${p.label} free` : `Choose ${p.label}`) : `Move to ${p.label}`;
          return (
            <article key={p.key} style={{ ...card, border: cur ? `2px solid ${BRAND.oldCopper}` : card.border, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <h3 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>{p.label}</h3>
                {cur && <span style={{ ...TYPE.meta, fontWeight: 600, background: STATUS.goodSoft, color: STATUS.good, borderRadius: RADIUS.pill, padding: "3px 10px" }}>Your plan</span>}
              </div>
              <div><p style={{ margin: 0, fontSize: 30, fontWeight: 600, color: INK.ink, letterSpacing: "-0.02em" }}>{price}</p><p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>{per}</p></div>
              <p style={{ margin: 0, fontSize: 14, color: INK.ink }}>{p.for}</p>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 14, flexGrow: 1, alignContent: "start" }}>{p.items.map((t) => <li key={t}>{t}</li>)}</ul>
              <button type="button" disabled={cur || sponsored} style={i > acc.idx && !sponsored ? big : plain} onClick={() => (i > acc.idx ? choose({ kind: "plan", idx: i }) : setMoveDown(i))}>{sponsored && !cur ? "Included by your sponsor" : label}</button>
            </article>
          );
        })}
      </div>
      {moveDown != null && <MoveDown acc={acc} idx={moveDown} onClose={() => setMoveDown(null)} onDone={async () => { setMoveDown(null); await reload(); }} />}

      <div style={{ display: "grid", gap: 6 }}>
        <h2 style={h2}>Add a module</h2>
        <p style={{ margin: 0, maxWidth: 720 }}>Need one thing, not a whole plan? Add a module to Verified or higher. If your modules cost more than the next plan up, we will tell you.</p>
      </div>
      {note && <div style={{ background: STATUS.warnSoft, color: "#5C3A00", borderRadius: 10, padding: "12px 16px", fontSize: 14 }}>{note}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
        {MODULES.filter((m) => !m.hidden).map((m) => {
          const inc = acc.idx >= m.inclFrom; const has = acc.modules.includes(m.id);
          const label = inc ? "Included in your plan" : has ? "Added" : acc.idx === 0 ? "Move to Verified to add it" : `Add for ${money(annual ? m.m * 10 : m.m)}`;
          return (
            <article key={m.id} style={{ ...card, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 10, background: m.tint, display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke={m.ink} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={m.icon} /></svg></div>
                <div style={{ display: "grid" }}><h3 style={{ ...TYPE.h3, fontSize: 17, margin: 0, color: INK.ink }}>{m.name}</h3><span style={{ ...TYPE.small, color: INK.muted }}>{money(annual ? m.m * 10 : m.m)} {annual ? "a year" : "a month"}</span></div>
              </div>
              <p style={{ margin: 0, fontSize: 14, flexGrow: 1 }}>{m.what}</p>
              <p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>Included in {m.incl}</p>
              <button type="button" disabled={inc || has || sponsored} style={inc || has ? plain : big} onClick={() => (acc.idx === 0 ? choose({ kind: "plan", idx: 1 }) : choose({ kind: "module", id: m.id }))}>{label}</button>
            </article>
          );
        })}
      </div>
      <div style={{ ...card, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, fontSize: 14 }}>
        <div><strong style={{ color: INK.ink }}>Free on every plan</strong><br />Intern matching, browsing events, the Market Pulse weekly digest, exploring BIG Ventures and your founder profile, and Improve Your BIG Score services</div>
        <div><strong style={{ color: INK.ink }}>BIG Ventures</strong><br />Any paid plan opens venture materials and lets you apply. No application fee. Growth Suite adds guided venture development</div>
        <div><strong style={{ color: INK.ink }}>Extra team seats</strong><br />R150 per person a month</div>
        <div><strong style={{ color: INK.ink }}>Extra guest seats</strong><br />R200 per 5 a month</div>
        <div><strong style={{ color: INK.ink }}>Coming later</strong><br />BIG Academy</div>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <h2 style={h2}>Improve your BIG Score with expert help</h2>
        <p style={{ margin: 0, maxWidth: 720 }}>Services and templates you can get on any plan, Start included. Buying a service does not raise your score by itself. What it produces does, once we have checked it.</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 16 }}>
        {SERVICES.map((v) => (
          <article key={v.name} style={{ ...card, padding: 20, display: "flex", flexDirection: "column", gap: 8 }}>
            <span style={{ ...TYPE.small, color: INK.muted }}>{v.area}</span>
            <h3 style={{ ...TYPE.h3, fontSize: 17, margin: 0, color: INK.ink }}>{v.name}</h3>
            <p style={{ margin: 0, fontSize: 14, flexGrow: 1 }}>{v.what}</p>
            <strong style={{ color: INK.ink, fontSize: 18 }}>{v.price ? <>{money(v.price)} <span style={{ fontSize: 12, fontWeight: 500, color: INK.muted }}>excl. VAT ({money(v.price * 1.15)} incl.)</span></> : "Free"}</strong>
            <a href={v.href} style={{ ...ui.button, minHeight: 44 }}>See what is included</a>
          </article>
        ))}
      </div>

      <div style={{ display: "grid", gap: 12 }}>
        <h2 style={h2}>Compare plans</h2>
        <div style={{ overflowX: "auto", ...ui.card }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, minWidth: 760 }}>
            <thead><tr>{["Outcome", ...PLANS.map((p) => p.label)].map((h) => <th key={h} scope="col" style={{ textAlign: "left", padding: "12px 14px", borderBottom: `1px solid ${INK.line}`, color: INK.ink, background: "#FAF9F6" }}>{h}</th>)}</tr></thead>
            <tbody>{COMPARE.map(([o, ...cells]) => <tr key={o}><th scope="row" style={{ textAlign: "left", padding: "12px 14px", borderBottom: `1px solid ${INK.line}`, fontWeight: 500, color: INK.ink }}>{o}</th>{cells.map((c, i) => <td key={i} style={{ padding: "12px 14px", borderBottom: `1px solid ${INK.line}`, verticalAlign: "top" }}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, fontSize: 14 }}>
        {[["Is VAT included?", "Plan and module prices include 15% VAT. Improve Your BIG Score services are shown excluding VAT, with the VAT-inclusive price beside them."],
          ["How does the free trial work?", `${NGO_PRICES ? "Each organisation" : "Each company"} can try one paid plan free: ${NGO_PRICES ? "Verified NGO" : "Verified"} for ${TRIAL_DAYS.verified} days, ${NGO_PRICES ? "Funding and Partners" : "Matchmaking"} for ${TRIAL_DAYS.standard} days or ${NGO_PRICES ? "Growth Suite (NGO)" : "Growth Suite"} for ${TRIAL_DAYS.premium} days. No card is needed. When it ends you go back to Start and keep everything you saved, unless you choose to pay.`],
          ["What happens if I cancel or move down?", "Nothing renews. Everything stays on until the period you paid for ends. Your data is never deleted: anything your new plan doesn't cover becomes read-only, and you can export it."],
          ["Does my programme pay?", "If a programme or voucher pays for you, you will see it at the top of this page and have nothing to buy."]].map(([q, a]) => <div key={q} style={{ display: "grid", gap: 4, alignContent: "start" }}><strong style={{ color: INK.ink }}>{q}</strong><span>{a}</span></div>)}
      </div>
    </section>
  );
}

function CycleToggle({ cycle, setCycle }) {
  const opt = (k, label) => <button type="button" aria-pressed={cycle === k} onClick={() => setCycle(k)} style={{ ...ui.button, minHeight: 36, border: "none", background: cycle === k ? ROLE.action : INK.card, color: cycle === k ? "#FFFFFF" : INK.body }}>{label}</button>;
  return <div role="group" aria-label="Billing period" style={{ display: "inline-flex", background: INK.card, border: `1px solid ${INK.line}`, borderRadius: 10, padding: 4, gap: 4 }}>{opt("monthly", "Monthly")}{opt("annually", "Annual, 2 months free")}</div>;
}

function MoveDown({ acc, idx, onClose, onDone }) {
  const p = PLANS[idx];
  const at = acc.renewal || new Date().toISOString();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const losing = [
    acc.idx >= 2 && idx < 2 && !acc.modules.includes("bids") && "Your bids and saved tenders become read-only, and you can export them",
    acc.idx >= 2 && idx < 2 && "Customer, supplier and advisor matches stop",
    acc.idx >= 3 && "Growth Suite tools, funding matches and Marketing Studio stop, unless you keep them as modules",
    idx === 0 && "Your live BIG Score goes back to a snapshot",
  ].filter(Boolean);
  const confirm = async () => {
    setBusy(true); setErr("");
    try { await setDoc(doc(getFirestore(), "users", getAuth().currentUser.uid), { currentSubscription: { scheduledPlan: p.stored, scheduledAt: at, lastUpdated: new Date().toISOString() } }, { merge: true }); await onDone(); }
    catch { setErr("We could not save that. Try again."); setBusy(false); }
  };
  return (
    <div style={{ ...card, display: "grid", gap: 10, maxWidth: 640 }}>
      <strong style={{ color: INK.ink, fontSize: 16 }}>Move from {acc.plan.label} to {p.label}?</strong>
      <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}><li>You keep your BIG Score, documents and verification</li>{losing.map((t) => <li key={t}>{t}</li>)}</ul>
      <span style={{ ...TYPE.small, color: INK.muted }}>The change happens on {longDate(at)}, when your current period ends.</span>
      {err && <span role="alert" style={{ color: STATUS.bad }}>{err}</span>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button type="button" style={plain} disabled={busy} onClick={confirm}>Move on {longDate(at)}</button><button type="button" style={big} onClick={onClose}>Keep {acc.plan.label}</button></div>
    </div>
  );
}

function Review({ acc, cart, cycle, setCycle, onBack, onDone }) {
  const q = quote(acc, cart, cycle);
  const [code, setCode] = useState(""); const [v, setV] = useState(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const check = async () => { setV(null); try { setV(await checkVoucher(code)); } catch { setV({ ok: false, msg: "We could not check that code. Try again." }); } };
  const pay = async () => {
    setBusy(true); setErr("");
    try {
      if (v?.ok) { await redeemVoucher(v); await onDone({ title: `${PLANS[v.idx].label} is on.`, line: `Paid for by your voucher${v.expiresAt ? ` until ${longDate(v.expiresAt)}` : ""}. Nothing is charged to you.`, items: ["Everything in your plan is unlocked", "You can see it in BIG account"] }); return; }
      if (cart.kind === "plan" && q.trial && q.days) {
        const t = await startTrial(acc, cart.idx);
        await onDone({ title: `Your ${t.plan.label} free trial is on.`, line: `Free until ${longDate(t.end)}. No card, nothing charged. After that you go back to Start unless you choose to pay.`, items: t.plan.items });
      } else if (cart.kind === "plan") {
        await startPlan(acc, cart.idx, cycle);
        const p = PLANS[cart.idx];
        await onDone({ title: `${p.label} is on.`, line: q.trial ? `Nothing charged today. Your first charge of ${money(q.amount)} is on ${longDate(q.firstCharge)}, and we will remind you a week before.` : `${money(q.today)} from today. Your receipt is in BIG account.`, items: p.items });
      } else {
        await addModule(acc, cart.id, cycle);
        const m = MODULES.find((x) => x.id === cart.id);
        await onDone({ title: `${m.name} is on.`, line: `${money(q.today)} ${cycle === "annually" ? "a year" : "a month"} from today, VAT included. Your receipt is in BIG account.`, items: m.unlocked });
      }
    } catch (e) { setErr(e?.message && e.message.length < 120 ? e.message : "Nothing was charged and your plan has not changed. Try again."); setBusy(false); }
  };
  return (
    <section style={{ display: "grid", gap: 20, maxWidth: 640 }}>
      <button type="button" style={{ ...ui.quiet, justifySelf: "start" }} onClick={onBack}>Back to plans</button>
      <h1 style={{ ...TYPE.h1, fontSize: 32, margin: 0, color: INK.ink }}>{q.days && !v?.ok ? "Start your free trial" : "Review and pay"}</h1>
      <CycleToggle cycle={cycle} setCycle={setCycle} />
      <div style={{ ...card, padding: 24, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><strong style={{ color: INK.ink }}>{q.title}</strong><span>{money(q.amount)} {cycle === "annually" ? "a year" : "a month"}</span></div>
        <p style={{ margin: 0, fontSize: 14 }}>{q.what}</p>
        <div style={{ borderTop: `1px solid ${INK.line}`, paddingTop: 14, display: "grid", gap: 8, fontSize: 14 }}>
          <Row k="Charged today" v={<strong style={{ color: INK.ink }}>{v?.ok ? "R0, paid by voucher" : money(q.today)}</strong>} />
          {!v?.ok && !q.days && <Row k={q.trial ? "First charge" : "Then renews"} v={`${longDate(q.trial ? q.firstCharge : q.renews)}, ${money(q.amount)}`} />}
          {q.trial && !v?.ok && <Row k="Free trial" v={`Until ${longDate(q.firstCharge)}${q.days ? `, ${q.days} days` : ""}`} />}
          {q.days > 0 && !v?.ok && <Row k="After the trial" v="Back to Start, unless you choose to pay" />}
          <Row k="VAT" v={`R${vatIn(q.amount)} of the ${money(q.amount)} is VAT (15%)`} />
          <Row k={q.days ? "Card" : "Cancel"} v={q.days ? "Not needed" : q.trial ? "Any time before the trial ends, and pay nothing" : "Any time; it stays on until the period ends"} />
        </div>
        {cart.kind === "plan" && (
          <div style={{ display: "grid", gap: 6 }}>
            <label style={ui.label} htmlFor="voucher">Voucher code (optional)</label>
            <div style={{ display: "flex", gap: 8 }}><input id="voucher" value={code} onChange={(e) => { setCode(e.target.value); setV(null); }} placeholder="For example PROGRAMME2027" style={{ ...ui.field, minHeight: 44 }} /><button type="button" style={plain} onClick={check} disabled={!code.trim()}>Check</button></div>
            {v && <span role="status" style={{ ...TYPE.small, color: v.ok ? STATUS.good : STATUS.bad }}>{v.msg}</span>}
          </div>
        )}
        {err && <div role="alert" style={{ background: STATUS.badSoft, color: STATUS.bad, borderRadius: 8, padding: "10px 12px", fontSize: 14 }}>{err}</div>}
        {PAYMENTS_LIVE || v?.ok || q.days > 0
          ? <button type="button" style={big} disabled={busy} onClick={pay}>{busy ? "Working..." : v?.ok ? "Use voucher" : q.days ? `Start ${q.days}-day free trial` : q.trial ? "Start free trial" : `Pay ${money(q.today)}`}</button>
          : <PaymentsOffNote what={q.title} />}
        <p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>Cancel any time from BIG account. It stays on until the end of the period you paid for.</p>
      </div>
    </section>
  );
}
const Row = ({ k, v }) => <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><span>{k}</span><span>{v}</span></div>;

function Done({ d, back, onAccount, onPlans }) {
  return (
    <section style={{ display: "grid", gap: 18, maxWidth: 640 }}>
      <div aria-hidden="true" style={{ width: 48, height: 48, borderRadius: "50%", background: STATUS.goodSoft, display: "flex", alignItems: "center", justifyContent: "center" }}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={STATUS.good} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L19 7" /></svg></div>
      <h1 style={{ ...TYPE.h1, fontSize: 32, margin: 0, color: INK.ink }}>{d.title}</h1>
      <p style={{ margin: 0, fontSize: 16 }}>{d.line}</p>
      <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>{d.items.map((t) => <li key={t}>{t}</li>)}</ul>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {back ? <a href={back} style={big}>Back to where you were</a> : <button type="button" style={big} onClick={onPlans}>Back to plans</button>}
        <button type="button" style={plain} onClick={onAccount}>Go to BIG account</button>
      </div>
    </section>
  );
}

function Account({ acc, uid, reload, onPlans }) {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { loadHistory(uid).then(setRows).catch(() => setRows([])); }, [uid]);
  const act = async (fn) => { setBusy(true); setErr(""); try { await fn(); await reload(); } catch { setErr("We could not save that. Try again."); } setBusy(false); };
  const mods = MODULES.filter((m) => acc.modules.includes(m.id));
  const scheduled = acc.raw.scheduledPlan ? PLANS.find((p) => p.stored === acc.raw.scheduledPlan) : null;
  return (
    <section style={{ display: "grid", gap: 20 }}>
      <div style={{ display: "grid", gap: 4 }}><h1 style={{ ...TYPE.h1, fontSize: 32, margin: 0, color: INK.ink }}>BIG account</h1><p style={{ margin: 0 }}>Your plan, your modules and everything you have bought from BIG, in one place.</p></div>
      {err && <div role="alert" style={{ color: STATUS.bad }}>{err}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
        <div style={{ ...card, display: "grid", gap: 8, alignContent: "start" }}>
          <span style={{ ...TYPE.small, color: INK.muted }}>Your plan</span>
          <strong style={{ fontSize: 22, color: INK.ink }}>{acc.plan.label}</strong>
          <span style={{ fontSize: 14 }}>
            {acc.sponsor ? `Paid for by ${acc.sponsor.name || "your voucher"}${acc.sponsor.until ? ` until ${longDate(acc.sponsor.until)}` : ""}.`
              : acc.idx === 0 ? "Free. No card on file."
              : acc.trialEnd && acc.raw.noCard ? `Free trial until ${longDate(acc.trialEnd)}. Then you go back to Start unless you choose to pay. No card is on file.`
              : acc.trialEnd ? `Free trial until ${longDate(acc.trialEnd)}, then ${money(acc.cycle === "annually" ? annualOf(acc.plan) : acc.plan.m)} ${acc.cycle === "annually" ? "a year" : "a month"}.`
              : `${money(acc.cycle === "annually" ? annualOf(acc.plan) : acc.plan.m)} ${acc.cycle === "annually" ? "a year" : "a month"}${acc.renewal ? `, renews ${longDate(acc.renewal)}` : ""}.`}
            {acc.cancelling && " Cancelled: it will not renew."}
            {scheduled && ` Moves to ${scheduled.label} on ${longDate(acc.raw.scheduledAt)}.`}
          </span>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
            <button type="button" style={plain} onClick={onPlans}>Change plan</button>
            {acc.idx > 0 && !acc.sponsor && !acc.raw.noCard && <button type="button" style={{ ...plain, color: acc.cancelling ? INK.ink : STATUS.bad }} disabled={busy} onClick={() => act(() => setCancel(!acc.cancelling))}>{acc.cancelling ? "Keep my plan" : acc.trialEnd ? "Cancel the trial" : "Cancel my plan"}</button>}
          </div>
        </div>
        <div style={{ ...card, display: "grid", gap: 10, alignContent: "start" }}>
          <span style={{ ...TYPE.small, color: INK.muted }}>Modules</span>
          {mods.length === 0 && <span style={{ fontSize: 14 }}>No modules yet. <button type="button" style={ui.quiet} onClick={onPlans}>See modules</button></span>}
          {mods.map((m) => {
            const dropping = acc.droppingModules.includes(m.id);
            return <div key={m.id} style={{ display: "grid", gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}><strong style={{ color: INK.ink }}>{m.name}, {money(m.m)} a month</strong><button type="button" style={ui.quiet} disabled={busy} onClick={() => act(() => setDropping(acc, m.id, !dropping))}>{dropping ? "Keep it" : "Drop at period end"}</button></div>
              {dropping && <span style={{ ...TYPE.small, color: "#5C3A00" }}>Stays on until your period ends. After that, what you made with it becomes read-only, and buying it again picks up where you left off.</span>}
            </div>;
          })}
        </div>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <h2 style={h2}>History</h2>
        {rows == null && <span aria-busy="true">Loading your history...</span>}
        {rows && rows.length === 0 && <span>Nothing yet. Plans, modules and services you buy will show here.</span>}
        {rows && rows.length > 0 && (
          <div style={{ overflowX: "auto", ...ui.card }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, minWidth: 560 }}>
              <thead><tr>{["Date", "For", "Amount", "Status"].map((h) => <th key={h} scope="col" style={{ textAlign: "left", padding: "12px 14px", borderBottom: `1px solid ${INK.line}`, color: INK.ink, background: "#FAF9F6" }}>{h}</th>)}</tr></thead>
              <tbody>{rows.map((r) => <tr key={r.id}><td style={td}>{new Date(r.at).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" })}</td><td style={td}>{r.what}</td><td style={td}>{money(r.amount)}</td><td style={td}>{r.status}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        <a href="/billing/growth-tools-orders" style={{ ...ui.quiet, justifySelf: "start" }}>Service order details and deliveries</a>
      </div>
    </section>
  );
}
const td = { padding: "12px 14px", borderBottom: `1px solid ${INK.line}`, verticalAlign: "top" };

/**
 * The unlock sheet: shown inside a module when the SME reaches a limit. Offers the module, the plan that includes it,
 * and a link to compare. `back` is where the done screen returns to.
 */
export function UnlockSheet({ moduleId, title, line, planIdx, back, onClose }) {
  const m = MODULES.find((x) => x.id === moduleId);
  const [acc, setAcc] = useState(null);
  useEffect(() => onAuthStateChanged(getAuth(), async (u) => { if (!u) return setAcc(readAccount({})); try { const s = await getDoc(doc(getFirestore(), "users", u.uid)); setAcc(readAccount(s.exists() ? s.data() : {})); } catch { setAcc(readAccount({})); } }), []);
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const p = PLANS[planIdx ?? m.inclFrom];
  const b = encodeURIComponent(back || window.location.pathname);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(28,28,28,0.45)", display: "flex", justifyContent: "center", alignItems: "flex-start", padding: "10vh 16px 16px", zIndex: 1000, fontFamily: FONT.body }}>
      <div role="dialog" aria-modal="true" aria-labelledby="unlock-title" onClick={(e) => e.stopPropagation()} style={{ width: "min(560px, 100%)", background: INK.card, borderRadius: 16, padding: 28, display: "grid", gap: 16, boxSizing: "border-box", color: INK.body, ...TYPE.body }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
          <div style={{ display: "grid", gap: 4 }}><span style={{ ...TYPE.small, color: INK.muted }}>{m.name}</span><h2 id="unlock-title" style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>{title}</h2></div>
          <button type="button" autoFocus onClick={onClose} style={ui.quiet}>Close</button>
        </div>
        <p style={{ margin: 0 }}>{line}</p>
        {!acc && <span aria-busy="true">Checking your plan...</span>}
        {acc && acc.idx === 0 && (
          <div style={{ border: `2px solid ${BRAND.oldCopper}`, borderRadius: 12, padding: 16, display: "grid", gap: 10 }}>
            <div><strong style={{ color: INK.ink }}>{acc.trialUsed ? `Get ${p.label}` : `Try ${p.label} free for ${trialDaysFor(p)} days`}</strong><br /><span style={{ fontSize: 14 }}>{acc.trialUsed ? `${money(p.m)} a month, VAT included. It includes ${m.name}.` : `No card needed. It includes ${m.name}. Afterwards you go back to Start unless you choose to pay.`}</span></div>
            <a href={`/billing/subscriptions?plan=${p.key}&back=${b}`} style={big}>{acc.trialUsed ? "See plans" : "Start free trial"}</a>
          </div>
        )}
        {acc && acc.idx > 0 && (
          <>
            <div style={{ border: `2px solid ${BRAND.oldCopper}`, borderRadius: 12, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div><strong style={{ color: INK.ink }}>Add {m.name}</strong><br /><span style={{ fontSize: 14 }}>{money(m.m)} a month on top of your {acc.plan.label} plan</span></div>
              <a href={`/billing/subscriptions?add=${m.id}&back=${b}`} style={big}>Add for {money(m.m)}</a>
            </div>
            {PLANS.indexOf(p) > acc.idx && (
              <div style={{ border: `1px solid ${INK.line}`, borderRadius: 12, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div><strong style={{ color: INK.ink }}>Or switch to {p.label}</strong><br /><span style={{ fontSize: 14 }}>{money(p.m)} a month in place of {money(acc.plan.m)}. Includes {m.name} and more</span></div>
                <a href={`/billing/subscriptions?plan=${p.key}&back=${b}`} style={plain}>Switch</a>
              </div>
            )}
          </>
        )}
        <a href="/billing/subscriptions" style={{ ...ui.quiet, justifySelf: "start" }}>Compare all plans</a>
      </div>
    </div>
  );
}
