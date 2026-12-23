/**
 * BIG Events: My Opportunities → Events. Built from the approved BIG Events prototype (design gate 02, 13 Dec 2026).
 * For you (weekly note, next 30 days, top picks), Explore (every upcoming event), the event page (every date apart,
 * register on the organiser's site then confirm here), My events (status, "Did you go?", who you met) and your
 * event goals. Free for everyone for now. Front-end round: state lives in the shared engine store in the browser.
 */
import React, { useMemo, useState } from "react";
import { BRAND, INK, STATUS, ROLE, TYPE, FONT, RADIUS, ui, KIT_CSS } from "../../design/kit";
import { useRecords, useMine, profileFacts, PROVINCES, fmtDate } from "../engine";
import { useSme } from "../OpportunityHub";
import { useNgoAccount } from "../../smses/ngo/useNgoAccount";
import {
  GOALS, EVENT_TYPES, TYPE_COLOUR, BUDGETS, TRAVEL, FORMATS, DEFAULT_PREFS, isUpcoming, isPast, regClosed, costText, whereText,
  shortDate, eventDates, relevance, weeklyNote, next30, myStatus,
} from "./eventsLogic";
import SmartTable from "../../components/smartTable/SmartTable";
import LayoutToggle, { useLayout } from "../../components/smartTable/LayoutToggle";
import { VisStyle, PageHero, CardArt, Scene, sceneFor, Ring, DateTile, EmptyArt, tint, KIND_COLOUR } from "../visuals";

const fg = (t) => ({ good: STATUS.good, info: "#1F5F6E", muted: INK.muted, warn: "#8A5300", bad: STATUS.bad }[t] || INK.body);
const Tag = ({ children, colour }) => <span style={{ ...TYPE.meta, fontWeight: 600, color: colour || INK.body }}>{children}</span>;
const big = { ...ui.primary, minHeight: 44, padding: "0 16px" };
const plain = { ...ui.button, minHeight: 44, padding: "0 16px" };
const card = { ...ui.card, padding: 20 };
const H2 = ({ children, aside }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
    <h2 style={{ ...TYPE.h2, margin: 0, color: INK.ink }}>{children}</h2>
    {aside && <span style={{ ...TYPE.small, color: INK.muted }}>{aside}</span>}
  </div>
);


const relRing = (r, size = 52) => <Ring value={r.pct} total={100} size={size} centre={`${r.pct}%`} colour={r.tone === "good" ? STATUS.good : r.tone === "info" ? "#2F7A8C" : INK.muted} label={`${r.word}, ${r.pct}% relevance`} />;
const thumb = (o) => <div aria-hidden="true" style={{ flex: "0 0 104px", height: 66, borderRadius: 10, background: tint(TYPE_COLOUR[o.event_type] || KIND_COLOUR[sceneFor(o)], 0.13), padding: "6px 6px 0", boxSizing: "border-box" }}><Scene kind={sceneFor(o)} accent={TYPE_COLOUR[o.event_type]} /></div>;

/* Table view of events: date, place, cost and relevance in one row each. */
const EVENT_COLUMNS = [
  { key: "event", label: "Event", width: 320, pinned: true, wrap: true, sortValue: ({ o }) => o.title, exportValue: ({ o }) => o.title,
    render: ({ o }) => <span style={{ display: "grid", gap: 2 }}><strong style={{ color: INK.ink, fontWeight: 600 }}>{o.title}</strong><span style={{ fontSize: 12, color: INK.muted }}>{o.issuer_name}{o.sample ? ", sample" : ""}</span></span> },
  { key: "date", label: "Date", width: 150, sortValue: ({ o }) => new Date(o.event_start || 0).getTime() || null, exportValue: ({ o }) => shortDate(o.event_start),
    render: ({ o }) => <strong style={{ color: INK.ink, fontWeight: 600 }}>{shortDate(o.event_start)}</strong> },
  { key: "type", label: "Type", width: 150, filter: "options", sortValue: ({ o }) => o.event_type || "Event",
    render: ({ o }) => <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: TYPE_COLOUR[o.event_type] || INK.muted }} />{o.event_type || "Event"}</span> },
  { key: "where", label: "Where", width: 200, wrap: true, sortValue: ({ o }) => whereText(o), render: ({ o }) => whereText(o) },
  { key: "cost", label: "Cost", width: 120, filter: "options", sortValue: ({ o }) => costText(o),
    render: ({ o }) => <strong style={{ color: o.cost_type === "paid" ? INK.ink : STATUS.good }}>{costText(o)}</strong> },
  { key: "relevance", label: "Relevance", width: 170, sortValue: ({ r }) => r.pct, exportValue: ({ r }) => `${r.pct}% ${r.word}`, hint: "How well the event fits your goals, services, location and budget.",
    render: ({ r }) => <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><Ring value={r.pct} total={100} size={30} centre=" " colour={r.tone === "good" ? STATUS.good : r.tone === "info" ? "#2F7A8C" : INK.muted} label={`${r.word}, ${r.pct}% relevance`} /><span style={{ display: "grid" }}><strong style={{ fontSize: 14, color: INK.ink }}>{r.pct}%</strong><span style={{ fontSize: 12, color: fg(r.tone), fontWeight: 600 }}>{r.word}</span></span></span> },
  { key: "province", label: "Province", width: 140, defaultVisible: false, filter: "options", sortValue: ({ o }) => o.province || "Online", render: ({ o }) => o.province || "Online" },
];

function EventCard({ a, rec, onOpen, onSave }) {
  const { o, r } = a;
  const deadline = r.blockers[0] ? [r.blockers[0], "#8A5300"]
    : o.speaker_deadline && new Date(o.speaker_deadline) > Date.now() ? [`Speaker applications close ${shortDate(o.speaker_deadline)}`, "#8A5300"]
    : o.closing_datetime && !regClosed(o) ? [`Registration closes ${shortDate(o.closing_datetime)}`, INK.muted] : null;
  return (
    <article className="big-lift" style={{ ...ui.card, padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <CardArt kind={sceneFor(o)} accent={TYPE_COLOUR[o.event_type]} chip={`${o.event_type || "Event"}${o.sample ? " · sample" : ""}`} date={o.event_start} height={128} />
      <div style={{ padding: "14px 18px 18px", display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
        <div style={{ display: "grid", gap: 4 }}>
          <h3 style={{ ...TYPE.h3, fontSize: 17, margin: 0, color: INK.ink }}>{o.title}</h3>
          <span style={{ ...TYPE.small, color: INK.muted, display: "flex", gap: 12, flexWrap: "wrap" }}><span>{whereText(o)}</span><strong style={{ color: o.cost_type === "paid" ? INK.ink : STATUS.good }}>{costText(o)}</strong></span>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", background: INK.canvas, borderRadius: 10, padding: "10px 12px" }}>
          {relRing(r)}
          <span style={{ display: "grid", gap: 2, minWidth: 0 }}><strong style={{ fontSize: 14, color: fg(r.tone) }}>{r.word}</strong><span style={{ ...TYPE.small, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.why}</span></span>
        </div>
        {deadline && <span style={{ ...TYPE.small, color: deadline[1], fontWeight: 600 }}>{deadline[0]}</span>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
          <button type="button" style={big} onClick={onOpen} aria-label={`See why it is for you: ${o.title}`}>See why it is for you</button>
          <button type="button" style={plain} aria-pressed={!!rec.interested} onClick={onSave}>{rec.interested ? "Saved" : "Save"}</button>
        </div>
      </div>
    </article>
  );
}

function GoalsPanel({ prefs, setPrefs, onClose }) {
  const [p, setP] = useState({ ...DEFAULT_PREFS, ...(prefs || {}) });
  const toggle = (k) => setP((x) => ({ ...x, goals: x.goals.includes(k) ? x.goals.filter((g) => g !== k) : [...x.goals, k] }));
  return (
    <section aria-label="Your event goals" style={{ ...card, display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>What do you want from events?</h2><button type="button" style={ui.quiet} onClick={onClose}>Close</button></div>
      <div role="group" aria-label="Goals" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {GOALS.map(([k, label]) => { const on = p.goals.includes(k); return <button key={k} type="button" aria-pressed={on} onClick={() => toggle(k)} style={{ ...plain, minHeight: 40, background: on ? ROLE.action : INK.card, color: on ? "#FFFFFF" : INK.ink, borderColor: on ? ROLE.action : INK.line }}>{label}</button>; })}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
        <label style={ui.label}>Most you will spend on one event<select style={ui.field} value={p.budget == null ? "" : String(p.budget)} onChange={(e) => setP({ ...p, budget: e.target.value === "" ? null : Number(e.target.value) })}>{BUDGETS.map(([v, l]) => <option key={l} value={v == null ? "" : v}>{l}</option>)}</select></label>
        <label style={ui.label}>How far you will travel<select style={ui.field} value={p.travel} onChange={(e) => setP({ ...p, travel: e.target.value })}>{TRAVEL.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label style={ui.label}>Formats<select style={ui.field} value={p.format} onChange={(e) => setP({ ...p, format: e.target.value })}>{FORMATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      <button type="button" style={{ ...big, justifySelf: "start" }} onClick={() => { setPrefs(p); onClose(); }}>Save goals and update my picks</button>
    </section>
  );
}

export default function EventsPage() {
  const sme = useSme();
  const all = useRecords();
  const [mine, update] = useMine();
  const [screen, setScreen] = useState({ name: "foryou", id: null, from: "foryou" });
  const [goalsOpen, setGoalsOpen] = useState(false);
  const facts = useMemo(() => profileFacts(sme.profile || {}), [sme.profile]);
  // NGOs pick focus areas (Education, Youth Development…) instead of economic sectors: both count (QA NGO-04).
  const sector = useMemo(() => { const eo = (sme.profile || {}).entityOverview || {}; return [eo.economicSectors, eo.industrySector, eo.focusAreas].flat().filter(Boolean); }, [sme.profile]);
  const ngo = useNgoAccount();
  const prefs = mine.eventGoals;
  const events = useMemo(() => all.filter((o) => o.type === "event" && o.status === "published"), [all]);
  const assessed = useMemo(() => events.map((o) => ({ o, r: relevance(o, facts, prefs || DEFAULT_PREFS, sector) })), [events, facts, prefs, sector]);
  const upcoming = useMemo(() => assessed.filter((a) => isUpcoming(a.o)).sort((x, y) => new Date(x.o.event_start) - new Date(y.o.event_start)), [assessed]);
  const ranked = useMemo(() => [...upcoming].sort((x, y) => (y.r.blockers.length ? 0 : 1) - (x.r.blockers.length ? 0 : 1) || y.r.pct - x.r.pct), [upcoming]);
  const rec = (id) => (mine.events || {})[id] || {};
  const setRec = (id, patch) => update((s) => ({ ...s, events: { ...(s.events || {}), [id]: { ...((s.events || {})[id] || {}), ...patch } } }));
  const go = (name, id = null) => { setScreen((s) => ({ name, id, from: ["foryou", "explore", "mine"].includes(s.name) ? s.name : s.from })); window.scrollTo?.(0, 0); };
  const tab = screen.name === "event" ? screen.from : screen.name;
  const cur = screen.id && assessed.find((a) => a.o.id === screen.id);
  const company = sme.profile?.entityOverview?.tradingName || sme.profile?.entityOverview?.registeredName || "your organisation";

  return (
    <div className="big-kit" style={{ fontFamily: FONT.body, color: INK.body, ...TYPE.body, display: "grid", gap: 24, maxWidth: 1200 }}>
      <style>{KIT_CSS}</style><VisStyle />
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", borderBottom: `1px solid ${INK.line}` }}>
        <nav aria-label="Events" style={{ display: "flex", gap: 4 }}>
          {[["foryou", "For you"], ["explore", "Explore"], ["mine", "My events"]].map(([k, label]) => (
            <button key={k} type="button" aria-current={tab === k ? "page" : undefined} onClick={() => go(k)} style={{ ...ui.quiet, padding: 12, fontSize: 15, color: tab === k ? INK.ink : INK.muted, borderBottom: `3px solid ${tab === k ? BRAND.oldCopper : "transparent"}`, borderRadius: 0 }}>{label}</button>
          ))}
        </nav>
        <button type="button" style={plain} onClick={() => setGoalsOpen((x) => !x)} aria-expanded={goalsOpen}>Your event goals</button>
      </header>
      {goalsOpen && <GoalsPanel prefs={prefs} setPrefs={(p) => update((s) => ({ ...s, eventGoals: p }))} onClose={() => setGoalsOpen(false)} />}
      {screen.name === "foryou" && <ForYou ranked={ranked} upcoming={upcoming} prefs={prefs} company={company} thin={!facts.offerWords.length} isNgo={ngo.isNgo} rec={rec} setRec={setRec} open={(id) => go("event", id)} openGoals={() => setGoalsOpen(true)} explore={() => go("explore")} />}
      {screen.name === "explore" && <Explore list={upcoming} open={(id) => go("event", id)} />}
      {screen.name === "event" && cur && <EventPage a={cur} rec={rec(cur.o.id)} setRec={(p) => setRec(cur.o.id, p)} inCal={mine.followed.includes(cur.o.id)} addCal={() => update((s) => ({ ...s, followed: s.followed.includes(cur.o.id) ? s.followed : [...s.followed, cur.o.id] }))} back={() => go(screen.from)} />}
      {screen.name === "mine" && <MyEvents assessed={assessed} rec={rec} setRec={setRec} open={(id) => go("event", id)} explore={() => go("explore")} />}
    </div>
  );
}

function ForYou({ ranked, upcoming, prefs, company, thin, isNgo, rec, setRec, open, openGoals, explore }) {
  const [layout, setLayout] = useLayout("events.forYou", "cards");
  const picks = ranked.filter((a) => !a.r.blockers.length && a.r.pct >= 55).slice(0, 3);
  // Only a strong pick earns "Put … first". The old fallback named the best weak match, so an NGO was told to
  // put "Asset finance for contractors" first (QA NGO-04).
  const note = weeklyNote(picks, prefs);
  const soon = next30(ranked.filter((a) => a.r.pct >= 55).map((a) => a.o));
  return (
    <section style={{ display: "grid", gap: 22 }}>
      <PageHero title="Be in the right rooms." kind="stage" line={`Conferences, open days, workshops and networking picked for ${company}, with the reason for each.`}
        stats={[
          { n: upcoming.length, label: "upcoming events" },
          { n: ranked.filter((a) => a.r.pct >= 75 && !a.r.blockers.length).length, label: "strong fits" },
          { n: upcoming.filter((a) => a.o.cost_type !== "paid").length, label: "free to attend" },
          { n: upcoming.filter((a) => a.o.speaker_deadline && new Date(a.o.speaker_deadline) > Date.now()).length, label: "calls for speakers" },
        ]} />
      {!prefs && <div style={{ ...card, display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "center" }}><div style={{ maxWidth: 640 }}><strong style={{ color: INK.ink }}>Tell us what you want from events.</strong> Your picks use your sector and services for now. Say whether you want customers, funders, partners, learning or a stage, and they get sharper.</div><button type="button" style={big} onClick={openGoals}>Set your event goals</button></div>}
      {thin && <div style={{ ...card, background: STATUS.warnSoft, border: "none", color: "#5C3A00" }}>Add your {isNgo ? "programmes" : "products and services"} to your <a href="/profile?section=productsServices">Universal Profile</a> so we can match events to what you do.</div>}
      {note && (
        <div style={{ background: INK.warm, border: `1px solid ${INK.line}`, borderLeft: `5px solid ${BRAND.earth}`, color: INK.ink, borderRadius: 16, padding: "20px 24px", display: "grid", gap: 8 }}>
          <span style={{ ...TYPE.small, color: INK.muted }}>This week, for you</span>
          <p style={{ margin: 0, fontSize: 17, color: INK.ink, maxWidth: 860 }}>{note}</p>
          <span style={{ ...TYPE.small, color: INK.muted }}>Written from your goals, services and location. AI-written notes come later.</span>
        </div>
      )}
      {soon.length > 0 && (
        <div style={{ display: "grid", gap: 10 }}>
          <H2>Coming up</H2>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {soon.map((d) => <button key={d.at + d.what} type="button" className="big-lift" onClick={() => open(d.id)} style={{ ...ui.card, cursor: "pointer", fontFamily: FONT.body, fontSize: 13, padding: "10px 14px", textAlign: "left", display: "flex", alignItems: "center", gap: 12, maxWidth: "100%" }}><DateTile iso={d.at} /><span style={{ color: INK.ink, fontWeight: 600 }}>{d.what}</span></button>)}
          </div>
        </div>
      )}
      <H2 aside="Relevance: how well each event fits your goals, services, location and budget">Top picks for you</H2>
      {picks.length === 0 ? (
        <EmptyArt kind="calendar" title="No strong matches in the next while" line={`There are ${upcoming.length} other events coming up. Widen your travel range or look at everything.`}>
          <button type="button" style={big} onClick={explore}>Explore all events</button><button type="button" style={plain} onClick={openGoals}>Change goals</button>
        </EmptyArt>
      ) : (
        layout === "table" ? (
          <SmartTable id="opportunities.events.forYou" columns={EVENT_COLUMNS} rows={picks.map((a) => ({ ...a, id: a.o.id }))} search={false} exportName="Top event picks"
            defaultSort={[{ key: "relevance", dir: "desc" }]} rowActionsLabel="" rowActionsWidth={190}
            toolbarExtra={<LayoutToggle value={layout} onChange={setLayout} label="Show picks as" />}
            rowActions={({ o }) => (
              <span style={{ display: "inline-flex", gap: 6 }}>
                <button type="button" onClick={() => open(o.id)} style={ui.primary} aria-label={`Open ${o.title}`}>Open</button>
                <button type="button" aria-pressed={!!rec(o.id).interested} onClick={() => setRec(o.id, { interested: !rec(o.id).interested })} style={ui.button}>{rec(o.id).interested ? "Saved" : "Save"}</button>
              </span>
            )} />
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "flex-end" }}><LayoutToggle value={layout} onChange={setLayout} label="Show picks as" /></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", gap: 16 }}>
              {picks.map((a) => <EventCard key={a.o.id} a={a} rec={rec(a.o.id)} onOpen={() => open(a.o.id)} onSave={() => setRec(a.o.id, { interested: !rec(a.o.id).interested })} />)}
            </div>
          </>
        )
      )}
      <button type="button" style={{ ...ui.quiet, justifySelf: "start" }} onClick={explore}>Explore all {upcoming.length} upcoming events</button>
    </section>
  );
}

function Explore({ list, open }) {
  const [layout, setLayout] = useLayout("events");
  const [q, setQ] = useState(""); const [type, setType] = useState(""); const [goal, setGoal] = useState(""); const [fmt, setFmt] = useState(""); const [prov, setProv] = useState(""); const [cost, setCost] = useState("");
  const rows = list.filter(({ o }) =>
    (!q || `${o.title} ${o.issuer_name} ${(o.industries || []).join(" ")}`.toLowerCase().includes(q.toLowerCase())) &&
    (!type || o.event_type === type) && (!goal || (o.goals || []).includes(goal)) && (!fmt || o.online_in_person === fmt) &&
    (!prov || o.province === prov) && (!cost || (cost === "free" ? o.cost_type !== "paid" : o.cost_type === "paid")));
  const sel = (label, v, set, opts) => <label style={{ ...ui.label, fontWeight: 500 }}>{label}<select style={ui.field} value={v} onChange={(e) => set(e.target.value)}>{opts.map(([val, l]) => <option key={l} value={val}>{l}</option>)}</select></label>;
  return (
    <section style={{ display: "grid", gap: 16 }}>
      <PageHero title="Every upcoming event" kind="expo" line="Conferences, exhibitions, workshops, webinars and networking, in date order."
        stats={[{ n: list.length, label: "upcoming" }, { n: list.filter(({ o }) => o.online_in_person === "online").length, label: "online" }, { n: list.filter(({ o }) => o.cost_type !== "paid").length, label: "free" }]} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, alignItems: "end" }}>
        <label style={{ ...ui.label, fontWeight: 500, gridColumn: "span 2" }}>Search<input style={ui.field} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Event, organiser or topic" /></label>
        {sel("Type", type, setType, [["", "All types"], ...EVENT_TYPES.map((t) => [t, t])])}
        {sel("Helps you", goal, setGoal, [["", "Any goal"], ...GOALS])}
        {sel("Format", fmt, setFmt, [["", "Any"], ["in_person", "In person"], ["online", "Online"], ["hybrid", "Hybrid"]])}
        {sel("Province", prov, setProv, [["", "All"], ...PROVINCES.map((p) => [p, p])])}
        {sel("Cost", cost, setCost, [["", "Any"], ["free", "Free"], ["paid", "Paid"]])}
      </div>
      {layout !== "table" && <div style={{ display: "flex", justifyContent: "flex-end" }}><LayoutToggle value={layout} onChange={setLayout} label="Show events as" /></div>}
      {layout === "table" && rows.length > 0 ? (
        <SmartTable id="opportunities.events" columns={EVENT_COLUMNS} rows={rows.map((a) => ({ ...a, id: a.o.id }))} search={false} toolbarExtra={<LayoutToggle value={layout} onChange={setLayout} label="Show events as" />} exportName="Upcoming events"
          defaultSort={[{ key: "date", dir: "asc" }]} rowActionsLabel="" rowActionsWidth={110}
          rowActions={({ o }) => <button type="button" onClick={() => open(o.id)} style={ui.primary} aria-label={`Open ${o.title}`}>Open</button>} />
      ) : (
      <div style={{ ...ui.card, display: "grid" }}>
        {rows.length === 0 && <p style={{ margin: 0, padding: 18 }}>Nothing matches those filters. Clear one or two to see more.</p>}
        {rows.map(({ o, r }) => (
          <div key={o.id} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 18px 12px 12px", borderBottom: `1px solid ${INK.line}`, flexWrap: "wrap" }}>
            {thumb(o)}
            <DateTile iso={o.event_start} style={{ boxShadow: "none", border: `1px solid ${INK.line}` }} />
            <div style={{ flex: "999 1 320px", minWidth: 0, display: "grid" }}>
              <button type="button" onClick={() => open(o.id)} style={{ ...ui.quiet, color: INK.ink, fontSize: 15, textAlign: "left", justifyContent: "flex-start" }}>{o.title}</button>
              <span style={{ ...TYPE.small, color: INK.muted }}>{o.event_type}, {whereText(o)}, {costText(o)}{o.sample ? ", sample" : ""}</span>
            </div>
            <span style={{ display: "flex", alignItems: "center", gap: 10, flex: "0 0 150px" }}>{relRing(r, 46)}<strong style={{ fontSize: 13, color: fg(r.tone) }}>{r.word}</strong></span>
          </div>
        ))}
      </div>
      )}
    </section>
  );
}

function EventPage({ a, rec, setRec, inCal, addCal, back }) {
  const { o, r } = a;
  const closed = regClosed(o);
  const past = isPast(o);
  const nDates = eventDates(o).length;
  return (
    <section style={{ display: "grid", gap: 20 }}>
      <button type="button" style={{ ...ui.quiet, justifySelf: "start" }} onClick={back}>Back</button>
      <div style={{ borderRadius: 16, overflow: "hidden", border: `1px solid ${INK.line}` }}><CardArt kind={sceneFor(o)} accent={TYPE_COLOUR[o.event_type]} chip={o.event_type || "Event"} date={o.event_start} height={190} /></div>
      <div style={{ display: "grid", gap: 6, maxWidth: 820 }}>
        <Tag colour={TYPE_COLOUR[o.event_type]}>{o.event_type || "Event"}, {o.issuer_name}</Tag>
        <h1 style={{ ...TYPE.h1, fontSize: 34, margin: 0, color: INK.ink }}>{o.title}</h1>
        <p style={{ margin: 0, fontSize: 16 }}>{o.plain || o.description_short}</p>
      </div>
      {o.cancelled && <div role="alert" style={{ ...card, borderTop: `4px solid ${STATUS.bad}` }}><strong style={{ color: INK.ink }}>This event has been cancelled.</strong> We have taken its dates out of your calendar. If you paid, ask the organiser about a refund: BIG did not take payment.</div>}
      {!o.cancelled && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          {past ? <span style={{ ...plain, color: INK.muted, cursor: "default" }}>This event has ended</span>
            : closed ? <span aria-disabled="true" style={{ ...plain, color: INK.muted, cursor: "default" }}>Registration closed on {fmtDate(o.closing_datetime, false)}</span>
            : o.application_url && <a href={o.application_url} target="_blank" rel="noopener noreferrer" style={big}>Register on the organiser's site</a>}
          {!past && <button type="button" style={plain} aria-pressed={!!rec.registered} onClick={() => setRec({ registered: !rec.registered, interested: true })}>{rec.registered ? "Registered" : "I've registered"}</button>}
          {!past && o.speaker_deadline && new Date(o.speaker_deadline) > Date.now() && o.application_url && <a href={o.application_url} target="_blank" rel="noopener noreferrer" style={plain}>Apply to speak</a>}
          <button type="button" style={plain} aria-pressed={!!rec.interested} onClick={() => setRec({ interested: !rec.interested })}>{rec.interested ? "Saved" : "Save"}</button>
          {!past && <button type="button" style={plain} onClick={addCal} disabled={inCal}>{inCal ? "Dates in My Calendar" : `Add ${nDates} date${nDates === 1 ? "" : "s"} to My Calendar`}</button>}
        </div>
      )}
      {!past && !closed && <span style={{ ...TYPE.small, color: INK.muted, marginTop: -10 }}>You register with the organiser. Tap "I've registered" afterwards so we can remind you; opening the link alone records nothing.</span>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
        <div style={{ flex: "999 1 560px", minWidth: 0, display: "grid", gap: 16 }}>
          <div style={{ ...card, display: "grid", gap: 8 }}>
            <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Why BIG recommends this</h2>
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>{relRing(r, 64)}<p style={{ margin: 0 }}><strong style={{ color: fg(r.tone) }}>{r.word}.</strong> {r.why}</p></div>
            {r.blockers.map((b) => <p key={b} style={{ margin: 0, ...TYPE.small, color: "#8A5300" }}>{b}</p>)}
            <p style={{ margin: 0, ...TYPE.small, color: INK.muted }}>Relevance is how well the event fits your goals, services, location, format and budget. It is not a measure of what you will get out of it.</p>
          </div>
          {o.room?.length > 0 && (
            <div style={{ ...card, display: "grid", gap: 8 }}>
              <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Who will be in the room</h2>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 8 }}>{o.room.map((t, i) => <li key={t} style={{ display: "flex", gap: 10, alignItems: "center" }}><span aria-hidden="true" style={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0, background: tint([ "#5E5A8C", "#2A8077", "#B0683A", "#2F7A8C"][i % 4], 0.16), display: "grid", placeItems: "center" }}><svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="6" r="3.2" fill={["#5E5A8C", "#2A8077", "#B0683A", "#2F7A8C"][i % 4]} /><path d="M3 16 C3 11 15 11 15 16 Z" fill={["#5E5A8C", "#2A8077", "#B0683A", "#2F7A8C"][i % 4]} /></svg></span>{t}</li>)}</ul>
              {o.application_url && <a href={o.application_url} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600, fontSize: 14, color: ROLE.link }}>See the programme on the organiser's site</a>}
            </div>
          )}
        </div>
        <aside style={{ flex: "1 1 300px", ...card, display: "grid", gap: 10, fontSize: 14 }}>
          <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Dates and details</h2>
          {eventDates(o).map(([k, v, iso]) => <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, borderBottom: `1px solid ${INK.line}`, paddingBottom: 8 }}><span style={{ display: "flex", gap: 10, alignItems: "center" }}>{iso && <DateTile iso={iso} style={{ boxShadow: "none", border: `1px solid ${INK.line}`, minWidth: 40 }} />}{k}</span><strong style={{ color: INK.ink, textAlign: "right" }}>{v}</strong></div>)}
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><span>Where</span><strong style={{ color: INK.ink, textAlign: "right" }}>{whereText(o)}</strong></div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><span>Cost</span><strong style={{ color: INK.ink }}>{costText(o)}</strong></div>
          <span style={{ ...TYPE.small, color: INK.muted }}>Source: {o.source_channel === "website" || o.source_channel === "partner_portal" ? "the organiser's website" : o.source_channel === "big_prism" ? "posted on BIG" : "found by the BIG team"}{o.sample ? ". Sample event for review, not a real listing." : "."}</span>
        </aside>
      </div>
    </section>
  );
}

function MyEvents({ assessed, rec, setRec, open, explore }) {
  const withRec = assessed.filter(({ o }) => { const x = rec(o.id); return x.interested || x.registered || x.attended != null; });
  const coming = withRec.filter(({ o }) => isUpcoming(o)).sort((a, b) => new Date(a.o.event_start) - new Date(b.o.event_start));
  const past = withRec.filter(({ o }) => isPast(o)).sort((a, b) => new Date(b.o.event_start) - new Date(a.o.event_start));
  const count = (f) => withRec.filter(({ o }) => f(rec(o.id))).length;
  return (
    <section style={{ display: "grid", gap: 18 }}>
      <PageHero title="My events" kind="people" line="Where you're going, and who you met."
        stats={[{ n: count((x) => x.interested), label: "saved" }, { n: count((x) => x.registered), label: "registered" }, { n: count((x) => x.attended === true), label: "attended" }, { n: withRec.reduce((t, { o }) => t + (rec(o.id).contacts || []).length, 0), label: "contacts made" }]} />
      <H2>Coming up</H2>
      <div style={{ ...ui.card, display: "grid" }}>
        {coming.length === 0 && <div style={{ padding: 18, display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}><div aria-hidden="true" style={{ width: 150, height: 80 }}><Scene kind="calendar" /></div><div style={{ display: "grid", gap: 10 }}><span>Nothing coming up yet. Save events from For you or Explore and they show here with their dates.</span><button type="button" style={{ ...big, justifySelf: "start" }} onClick={explore}>Explore events</button></div></div>}
        {coming.map(({ o }) => { const st = myStatus(rec(o.id), o); return (
          <div key={o.id} style={{ display: "flex", gap: 14, alignItems: "center", padding: "14px 18px", borderBottom: `1px solid ${INK.line}`, flexWrap: "wrap" }}>
            {thumb(o)}
            <DateTile iso={o.event_start} style={{ boxShadow: "none", border: `1px solid ${INK.line}` }} />
            <div style={{ flex: "999 1 300px", minWidth: 0 }}><button type="button" onClick={() => open(o.id)} style={{ ...ui.quiet, color: INK.ink, fontSize: 15, textAlign: "left" }}>{o.title}</button></div>
            <span style={{ ...TYPE.meta, fontWeight: 600, background: st === "Registered" ? STATUS.goodSoft : ROLE.tagBg, color: st === "Registered" ? STATUS.good : INK.body, borderRadius: RADIUS.pill, padding: "3px 10px" }}>{st}</span>
          </div>
        ); })}
      </div>
      {past.length > 0 && <H2>After the event</H2>}
      {past.map(({ o }) => <AfterEvent key={o.id} o={o} r={rec(o.id)} setRec={(p) => setRec(o.id, p)} />)}
    </section>
  );
}

function AfterEvent({ o, r, setRec }) {
  const [f, setF] = useState({ name: "", company: "", role: "", note: "" });
  const contacts = r.contacts || [];
  const add = () => { if (!f.name.trim()) return; setRec({ contacts: [...contacts, { ...f, at: new Date().toISOString() }] }); setF({ name: "", company: "", role: "", note: "" }); };
  return (
    <div style={{ ...card, display: "grid", gap: 12 }}>
      <div><strong style={{ color: INK.ink }}>{o.title}, {fmtDate(o.event_start, false)}</strong></div>
      {r.attended == null && (
        <div style={{ display: "grid", gap: 8 }}>
          <span>Did you go? If you did, add who you met so the leads don't get lost.</span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button type="button" style={big} onClick={() => setRec({ attended: true })}>Yes, add who I met</button><button type="button" style={plain} onClick={() => setRec({ attended: false })}>No, I didn't go</button></div>
        </div>
      )}
      {r.attended === false && <span style={{ color: INK.muted }}>You didn't go. <button type="button" style={ui.quiet} onClick={() => setRec({ attended: null })}>Change</button></span>}
      {r.attended === true && (
        <>
          <span>You went. Who did you meet? Contacts are kept here, and move to your Growth Suite customer list when that is connected.</span>
          {contacts.map((c, i) => <div key={i} style={{ fontSize: 14, background: INK.canvas, borderRadius: 8, padding: "8px 12px" }}>{c.name}{c.role ? `, ${c.role}` : ""}{c.company ? `, ${c.company}` : ""}{c.note ? `: ${c.note}` : ""}</div>)}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 8 }}>
            {[["name", "Name"], ["company", "Company"], ["role", "Role"], ["note", "Note"]].map(([k, l]) => <label key={k} style={{ ...ui.label, fontWeight: 500 }}>{l}<input style={ui.field} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
          </div>
          <button type="button" style={{ ...big, justifySelf: "start" }} onClick={add} disabled={!f.name.trim()}>Add contact</button>
        </>
      )}
    </div>
  );
}
