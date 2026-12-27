/**
 * BIG BIDS: My Opportunities → Tenders. Built from the approved BIG BIDS prototype (Design canvas, 13 Dec 2026).
 * For you (weekly briefing, coming dates, top picks), Explore (every open tender, one list), the tender page, a
 * skippable bid or no-bid step, the bid workspace (tasks, tender pack, submit yourself) and My bids.
 * Rules are in bidsLogic.js. Front-end round: bids live in the browser through the shared engine store.
 */
import React, { useEffect, useMemo, useState } from "react";
import { BRAND, INK, STATUS, ROLE, TYPE, FONT, RADIUS, ui, KIT_CSS, ACCENTS } from "../../design/kit";
import { useLocation } from "react-router-dom";
import { useRecords, useMine, setFeed, setCorporate, keepDates, profileFacts, ENTITY_TYPES, PROVINCES } from "../engine";
import { useSme } from "../OpportunityHub";
import { docStatusFrom } from "../tenderMatch";
import { useCorporateTenders } from "../corporateTenders";
import { isNgoProfileData } from "../../smses/UniversalProfile/ngoTaxonomy";
import SendBid, { BidsSent, SentBid } from "./SendBid";
import { UnlockSheet } from "../../billing/PlansPage";
import SmartTable from "../../components/smartTable/SmartTable";
import LayoutToggle, { useLayout } from "../../components/smartTable/LayoutToggle";
import { VisStyle, PageHero, CardArt, Scene, sceneFor, Signal, Ring, DaysBar, DateTile, EmptyArt, Steps, KIND_COLOUR, tint } from "../visuals";
import {
  hasBids, FREE_PICKS, freePicks, mayBidForCorporates, isOpen, isMatch, visibleTo, assess, briefing, comingUp, shortTitle, DECISION_QUESTIONS, NO_BID_REASONS, verdict,
  bidTasks, howToSubmit, normaliseBid, STAGE_COLUMNS, packIndexHtml, daysTo, fmtDate, valueText,
} from "./bidsLogic";

const TYPE_LABEL = { RFQ: "RFQ", RFP: "RFP", EOI: "Expression of interest", BID: "Formal bid", RFI: "Request for information" };
const LOST_REASONS = ["Price too high", "Points on specific goals", "Functionality below the threshold", "Disqualified on documents", "Not told", "Other"];
const API = process.env.REACT_APP_API_URL || "http://localhost:8000/api";
const TONES = { good: [STATUS.good, STATUS.goodSoft], warn: ["#8A5300", STATUS.warnSoft], bad: [STATUS.bad, STATUS.badSoft], info: ["#1F5F6E", STATUS.infoSoft], muted: [INK.muted, "#F1F1F1"] };
const fg = (t) => (TONES[t] || TONES.muted)[0];
const Tag = ({ tone = "plain", children }) => { const [c, b] = tone === "plain" ? [INK.body, ROLE.tagBg] : TONES[tone] || TONES.muted; return <span style={{ fontSize: 12, fontWeight: 600, color: c, background: b, borderRadius: RADIUS.pill, padding: "3px 10px", whiteSpace: "nowrap" }}>{children}</span>; };
const Card = ({ children, style, ...rest }) => <section {...rest} style={{ ...ui.card, padding: 20, display: "grid", gap: 12, alignContent: "start", ...style }}>{children}</section>;
const H2 = ({ children, aside }) => <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}><h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>{children}</h2>{aside && <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{aside}</span>}</div>;
// Opens the shared unlock sheet (billing/PlansPage) so the SME can add BIG BIDS or switch plan and come straight back.
function UnlockBids({ label = "Unlock BIG BIDS", style = ui.primary }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" style={style} onClick={() => setOpen(true)}>{label}</button>
    {open && <UnlockSheet moduleId="bids" title="See every tender that matches your organisation" line="You get every match, the bid or no-bid check, a bid workspace, the tender pack index and bid reminders. Exploring all open tenders stays free." back={window.location.pathname} onClose={() => setOpen(false)} />}
  </>;
}
const Upsell = ({ children }) => <div style={{ ...ui.card, padding: "16px 20px", borderStyle: "dashed", borderColor: BRAND.heatheredGrey, boxShadow: "none", display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center", flexWrap: "wrap" }}><span style={{ ...TYPE.small, fontSize: 14, color: INK.body, maxWidth: 680 }}>{children}</span><UnlockBids /></div>;

const readyOf = (a) => ({ ready: a.gates.filter((g) => g.st === "pass").length, total: a.gates.filter((g) => g.st !== "info").length || a.gates.length });
const relColour = (a) => (a.relWord === "Strong" ? STATUS.good : a.relWord === "Good" ? ACCENTS.petrol : INK.muted);
// A corporate's tender on BIG shows the same percentage the corporate sees; other tenders show a word
const Fit = ({ a }) => <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}><Signal word={a.relWord} colour={relColour(a)} label="Relevance" />{Number.isFinite(a.match?.score) && <span style={{ fontSize: 13, color: INK.muted }}>{a.match.score}% match</span>}</span>;
const REASON = { good: ["Fits", "good"], partly: ["Partly", "warn"], poor: ["Gap", "bad"], unknown: ["Not known", "muted"] };
const REL_RANK = { Strong: 3, Good: 2 };
const closesCell = (o) => <span style={{ display: "grid", gap: 6, minWidth: 140 }}><span style={{ fontSize: 13, color: INK.ink }}>{fmtDate(o.closing_datetime, false)}</span><DaysBar days={daysTo(o.closing_datetime)} /></span>;
/* Table view of tenders: the same facts as the cards, one row each, so many tenders can be compared at a glance. */
const TENDER_COLUMNS = [
  { key: "tender", label: "Tender", width: 320, pinned: true, wrap: true, sortValue: (a) => a.o.title, exportValue: (a) => a.o.title,
    render: (a) => <span style={{ display: "grid", gap: 2 }}><strong style={{ color: INK.ink, fontWeight: 600 }}>{a.o.title}</strong><span style={{ fontSize: 12, color: INK.muted }}>{a.o.issuer_name}{a.o.tender_number ? `, ${a.o.tender_number}` : ""}{a.o.sample ? ", sample" : ""}</span></span> },
  { key: "value", label: "Value", width: 150, sortValue: (a) => a.o.estimated_value_max || a.o.estimated_value_min || null, exportValue: (a) => valueText(a.o),
    render: (a) => valueText(a.o) === "Not stated" ? <span style={{ color: INK.muted }}>Not stated</span> : <strong style={{ color: INK.ink }}>{valueText(a.o)}</strong> },
  { key: "closes", label: "Closes", width: 190, sortValue: (a) => new Date(a.o.closing_datetime || 0).getTime() || null, exportValue: (a) => fmtDate(a.o.closing_datetime, false), render: (a) => closesCell(a.o) },
  { key: "relevance", label: "Relevance", width: 140, filter: "options", sortValue: (a) => REL_RANK[a.relWord] || 1, exportValue: (a) => (Number.isFinite(a.match?.score) ? `${a.relWord}, ${a.match.score}%` : a.relWord), hint: "How well the tender fits what you sell and where you work. Not a chance of winning.",
    render: (a) => <Fit a={a} /> },
  { key: "docs", label: "Documents ready", width: 160, sortValue: (a) => { const { ready, total } = readyOf(a); return total ? ready / total : 0; }, exportValue: (a) => { const { ready, total } = readyOf(a); return `${ready} of ${total}`; },
    render: (a) => { const { ready, total } = readyOf(a); return <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>{total > 0 && <Ring value={ready} total={total} size={34} colour={ready === total ? STATUS.good : STATUS.warn} label={`${ready} of ${total} documents ready`} />}<span style={{ fontSize: 13, color: INK.muted }}>{!total ? "None asked for" : ready === total ? "All ready" : `${total - ready} to get`}</span></span>; } },
  { key: "category", label: "Category", width: 180, filter: "options", wrap: true, sortValue: (a) => a.o.category_name || "", render: (a) => a.o.category_name || <span style={{ color: INK.muted }}>-</span> },
  { key: "province", label: "Province", width: 140, filter: "options", sortValue: (a) => a.o.province || "National", render: (a) => a.o.province || "National" },
  { key: "buyerType", label: "Buyer type", width: 150, defaultVisible: false, filter: "options", sortValue: (a) => ENTITY_TYPES[a.o.entity_type] || "Buyer", render: (a) => ENTITY_TYPES[a.o.entity_type] || "Buyer" },
  { key: "tenderType", label: "Tender type", width: 150, defaultVisible: false, filter: "options", sortValue: (a) => TYPE_LABEL[a.o.tender_type] || "Tender", render: (a) => TYPE_LABEL[a.o.tender_type] || "Tender" },
];

// ---------- For you ----------
function TenderCard({ a, onOpen, saved, toggleSave, canSave }) {
  const o = a.o;
  const { ready, total } = readyOf(a);
  return (
    <article className="big-lift" style={{ ...ui.card, padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <CardArt kind={sceneFor(o)} chip={o.invited ? "You are invited" : TYPE_LABEL[o.tender_type] || "Tender"} date={o.closing_datetime} height={124} />
      <div style={{ padding: "14px 18px 18px", display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
        <div style={{ display: "grid", gap: 3 }}>
          <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{o.issuer_name}{o.sample ? " · Sample" : ""}</span>
          <h3 style={{ ...TYPE.h3, fontSize: 17, margin: 0, color: INK.ink }}>{o.title}</h3>
          <strong style={{ fontSize: 15, color: INK.ink }}>{valueText(o) === "Not stated" ? "Value not stated" : valueText(o)}</strong>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 12, alignItems: "center", background: INK.canvas, borderRadius: 10, padding: "10px 12px" }}>
          <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}><span style={{ fontSize: 12, color: INK.muted, width: 62 }}>Relevance</span><Fit a={a} /></span>
            <DaysBar days={daysTo(o.closing_datetime)} />
          </div>
          {total > 0 && <span style={{ display: "grid", justifyItems: "center", gap: 2 }}><Ring value={ready} total={total} size={54} colour={ready === total ? STATUS.good : STATUS.warn} label={`${ready} of ${total} documents ready`} /><span style={{ fontSize: 11, color: INK.muted }}>docs ready</span></span>}
        </div>
        <span style={{ ...TYPE.small, color: INK.body, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{a.relWhy}</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
          <button type="button" onClick={onOpen} style={ui.primary} aria-label={`See what it takes: ${o.title}`}>See what it takes</button>
          {canSave && <button type="button" aria-pressed={saved} onClick={toggleSave} style={ui.button}>{saved ? "Saved" : "Save"}</button>}
        </div>
      </div>
    </article>
  );
}

function ForYou({ ranked, sme, paid, mine, toggleSave, onOpen, goExplore, feedNote }) {
  const [layout, setLayout] = useLayout("tenders.forYou", "cards");
  const thin = ranked[0]?.profileThin;
  const matches = ranked.filter(isMatch);
  const picks = paid ? matches.slice(0, 6) : freePicks(matches);
  const text = briefing(matches.slice(0, 3));
  const dates = comingUp(paid ? matches : picks);
  const first = matches[0];
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <PageHero title="Win the right work." kind={first ? sceneFor(first.o) : "document"}
        line={`Tenders matched to what ${sme.profile?.entityOverview?.tradingName || sme.profile?.entityOverview?.registeredName || "your organisation"} does, with what it takes to bid on each.`}
        stats={thin ? [] : [
          { n: matches.length, label: matches.length === 1 ? "match open now" : "matches open now" },
          { n: matches.filter((a) => (daysTo(a.o.closing_datetime) ?? 99) <= 7).length, label: "closing in 7 days", colour: "#F4B9B2" },
          { n: matches.filter((a) => a.o.invited).length, label: "invitations" },
          { n: matches.filter((a) => a.relWord === "Strong").length, label: "strong fits" },
        ]} />

      {thin ? (
        <EmptyArt kind="document" title="Tell us what you do, and we will find the tenders" line="Add your services, sectors and province once. Every tender then shows how well it fits.">
          <a href="/profile" style={ui.primary}>Complete my profile</a><button type="button" onClick={goExplore} style={ui.button}>Explore all open tenders</button>
        </EmptyArt>
      ) : !matches.length ? (
        <EmptyArt kind="calendar" title="No matches yet" line="No open tender fits what you offer right now. Look through every open tender, or add more of what you do and where you work. We'll tell you in the bell when a corporate's tender matches you.">
          <button type="button" onClick={goExplore} style={ui.primary}>Explore all open tenders</button><a href="/profile" style={ui.button}>Update my profile</a>
        </EmptyArt>
      ) : (
        <>
          {text && (
            <section style={{ background: INK.warm, border: `1px solid ${INK.line}`, borderLeft: `5px solid ${BRAND.earth}`, borderRadius: 16, padding: "22px 26px", color: INK.ink, display: "grid", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, ...TYPE.meta, color: INK.muted }}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 L9.6 6.4 L14.5 8 L9.6 9.6 L8 14.5 L6.4 9.6 L1.5 8 L6.4 6.4 Z" fill={BRAND.earth} /></svg>
                Your briefing for this week
              </div>
              <p style={{ margin: 0, fontSize: 17, lineHeight: 1.55, maxWidth: 860 }}>{text}</p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <button type="button" onClick={() => onOpen(first.o.id)} style={ui.primary}>Open {shortTitle(first.o)}</button>
                <a href="/my-documents" style={ui.button}>Fix gaps in My Documents</a>
                <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>Written from your matches and My Documents.</span>
              </div>
            </section>
          )}
          {dates.length > 0 && (
            <div style={{ display: "grid", gap: 10 }}>
              <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Coming up</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12 }}>
                {dates.map((x) => (
                  <button key={x.id} type="button" className="big-lift" onClick={() => onOpen(x.o.id)} style={{ ...ui.card, textAlign: "left", cursor: "pointer", fontFamily: FONT.body, borderTop: `3px solid ${x.tone === "bad" ? STATUS.bad : x.tone === "warn" ? STATUS.warn : BRAND.heatheredGrey}`, padding: "12px 14px", display: "flex", gap: 12, alignItems: "center" }}>
                    <DateTile iso={x.at} />
                    <span style={{ display: "grid", gap: 2, minWidth: 0 }}>
                      <strong style={{ fontSize: 13, color: INK.ink }}>{x.what}</strong>
                      <span style={{ fontSize: 12, color: INK.muted }}>{shortTitle(x.o)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div style={{ display: "grid", gap: 12 }}>
            <H2 aside="How well each tender fits you, not a chance of winning.">Top picks for you</H2>
            {layout === "table" ? (
              <SmartTable id="opportunities.tenders.forYou" columns={TENDER_COLUMNS} rows={picks.map((a) => ({ ...a, id: a.o.id }))} search={false} exportName="Top tender picks"
                defaultSort={[{ key: "relevance", dir: "desc" }]} rowActionsLabel="" rowActionsWidth={paid ? 250 : 170}
                toolbarExtra={<LayoutToggle value={layout} onChange={setLayout} label="Show picks as" />}
                rowActions={(a) => (
                  <span style={{ display: "inline-flex", gap: 6 }}>
                    <button type="button" onClick={() => onOpen(a.o.id)} style={ui.primary} aria-label={`See what it takes: ${a.o.title}`}>See what it takes</button>
                    {paid && <button type="button" aria-pressed={mine.followed.includes(a.o.id)} onClick={() => toggleSave(a.o.id)} style={ui.button}>{mine.followed.includes(a.o.id) ? "Saved" : "Save"}</button>}
                  </span>
                )} />
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "flex-end" }}><LayoutToggle value={layout} onChange={setLayout} label="Show picks as" /></div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))", gap: 16 }}>
                  {picks.map((a) => <TenderCard key={a.o.id} a={a} onOpen={() => onOpen(a.o.id)} canSave={paid} saved={mine.followed.includes(a.o.id)} toggleSave={() => toggleSave(a.o.id)} />)}
                </div>
              </>
            )}
            {!paid && matches.length > picks.length && <Upsell><strong style={{ color: INK.ink }}>{matches.length - picks.length} more {matches.length - picks.length === 1 ? "tender matches" : "tenders match"} your organisation.</strong> Unlock BIG BIDS to see every match, get alerts before closing dates, and plan and track your bids. Exploring all open tenders stays free.</Upsell>}
          </div>
        </>
      )}
      {feedNote && <p role="status" style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted, margin: 0 }}>{feedNote}</p>}
    </div>
  );
}

// ---------- Explore ----------
function Explore({ assessed, onOpen, feedNote }) {
  const [layout, setLayout] = useLayout("tenders");
  const [f, setF] = useState({ q: "", province: "all", category: "all", closing: "all", value: "all", closed: false });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const cats = [...new Set(assessed.map((a) => a.o.category_name).filter(Boolean))].sort();
  const q = f.q.trim().toLowerCase();
  const v = (o) => o.estimated_value_max || o.estimated_value_min || 0;
  const list = assessed.filter(({ o }) => (f.closed || isOpen(o)) &&
    (f.province === "all" || (f.province === "national" ? !o.province : o.province === f.province)) && (f.category === "all" || o.category_name === f.category) &&
    (f.closing === "all" || ((daysTo(o.closing_datetime) ?? 999) >= 0 && (daysTo(o.closing_datetime) ?? 999) <= Number(f.closing))) &&
    (f.value === "all" || (f.value === "s" ? v(o) && v(o) <= 1e7 : f.value === "m" ? v(o) > 1e7 && v(o) <= 5e7 : v(o) > 5e7)) &&
    (!q || [o.title, o.issuer_name, o.tender_number, o.category_name, o.description_short].join(" ").toLowerCase().includes(q)))
    .sort((x, y) => new Date(x.o.closing_datetime || 0) - new Date(y.o.closing_datetime || 0));
  const hiddenClosed = assessed.filter(({ o }) => !isOpen(o)).length;
  const sel = (k, label, opts) => <label style={{ ...ui.label, fontWeight: 500, fontSize: 12, color: INK.muted }}>{label}<select value={f[k]} onChange={set(k)} style={{ ...ui.field, minWidth: 150 }}>{opts}</select></label>;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <PageHero title="Every open tender" kind="document" line="Government, state-owned and corporate tenders, checked and in one list. Closed tenders leave on their own."
        stats={[
          { n: assessed.filter(({ o }) => isOpen(o)).length, label: "open now" },
          { n: assessed.filter(({ o }) => isOpen(o) && (daysTo(o.closing_datetime) ?? 99) <= 7).length, label: "closing in 7 days", colour: "#F4B9B2" },
          { n: cats.length, label: "categories" },
        ]} />
      <div role="search" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
        <label style={{ ...ui.label, fontWeight: 500, fontSize: 12, color: INK.muted, flex: "1 1 260px" }}>Search<input type="search" value={f.q} onChange={set("q")} placeholder="Title, buyer or tender number" style={ui.field} /></label>
        {sel("province", "Province", <><option value="all">All provinces</option><option value="national">National</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</>)}
        {sel("category", "Category", <><option value="all">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</>)}
        {sel("closing", "Closing", <><option value="all">Any time</option><option value="7">Next 7 days</option><option value="14">Next 14 days</option><option value="30">Next 30 days</option></>)}
        {sel("value", "Value", <><option value="all">Any value</option><option value="s">Up to R10m</option><option value="m">R10m to R50m</option><option value="l">Over R50m</option></>)}
      </div>
      {layout !== "table" && <div style={{ display: "flex", justifyContent: "flex-end" }}><LayoutToggle value={layout} onChange={setLayout} label="Show tenders as" /></div>}
      {list.length && layout === "table" ? (
        <SmartTable id="opportunities.tenders" columns={TENDER_COLUMNS} rows={list.map((a) => ({ ...a, id: a.o.id }))} search={false} toolbarExtra={<LayoutToggle value={layout} onChange={setLayout} label="Show tenders as" />} exportName="Open tenders"
          defaultSort={[{ key: "closes", dir: "asc" }]} rowActionsLabel="" rowActionsWidth={110}
          rowActions={(a) => <button type="button" onClick={() => onOpen(a.o.id)} style={ui.primary} aria-label={`Open ${a.o.title}`}>Open</button>} />
      ) : list.length ? (
        <div style={{ display: "grid", gap: 10 }}>
          {list.map((a) => (
            <article key={a.o.id} className="big-lift" style={{ ...ui.card, padding: "12px 16px 12px 12px", display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
              <div aria-hidden="true" style={{ flex: "0 0 112px", height: 72, borderRadius: 10, background: tint(KIND_COLOUR[sceneFor(a.o)] || ACCENTS.copper, 0.13), padding: "8px 6px 0", boxSizing: "border-box" }}><Scene kind={sceneFor(a.o)} /></div>
              <div style={{ display: "grid", gap: 4, minWidth: 0, flex: "999 1 300px" }}>
                <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{a.o.issuer_name}, {ENTITY_TYPES[a.o.entity_type] || "Buyer"}{a.o.tender_number ? `, ${a.o.tender_number}` : ""}</span>
                <strong style={{ fontSize: 16, fontWeight: 600, color: INK.ink }}>{a.o.title}</strong>
                <span style={TYPE.small}><strong style={{ color: INK.ink }}>{valueText(a.o) === "Not stated" ? "Value not stated" : valueText(a.o)}</strong>{a.o.province ? ` · ${a.o.province}` : " · National"}{a.o.sample ? " · Sample" : ""}</span>
              </div>
              <div style={{ flex: "1 1 150px", display: "grid", gap: 8, minWidth: 140 }}><Fit a={a} /><DaysBar days={daysTo(a.o.closing_datetime)} /></div>
              <button type="button" onClick={() => onOpen(a.o.id)} style={ui.button} aria-label={`Open ${a.o.title}`}>Open</button>
            </article>
          ))}
        </div>
      ) : <EmptyArt kind="document" title="No tenders match these filters" line="Clear a filter or search for something broader." />}
      <label style={{ display: "flex", gap: 8, alignItems: "center", ...TYPE.small, color: INK.muted }}><input type="checkbox" checked={f.closed} onChange={set("closed")} />Show closed tenders{hiddenClosed ? ` (${hiddenClosed} hidden)` : ""}</label>
      {feedNote && <p role="status" style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted, margin: 0 }}>{feedNote}</p>}
    </div>
  );
}

// ---------- Tender page ----------
// How the points split, as one bar: price, functionality and specific goals. Read from the scoring rows.
function ScoreBar({ rows }) {
  const groups = [["Price", ACCENTS.copper, (c) => /^price/i.test(c)], ["Functionality", ACCENTS.petrol, (c) => /^functionality/i.test(c)], ["Specific goals", ACCENTS.violet, (c) => /^specific goal/i.test(c)]]
    .map(([name, colour, test]) => [name, colour, rows.filter(([c]) => test(c)).reduce((t, [, p]) => t + (Number(p) || 0), 0)]);
  const price = groups[0][2]; const goals = groups[2][2];
  const parts = [["Price", ACCENTS.copper, price], ["Specific goals", ACCENTS.violet, goals]].filter((g) => g[2] > 0);
  const total = parts.reduce((t, g) => t + g[2], 0);
  if (!total) return null;
  const fn = groups[1][2];
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div aria-hidden="true" style={{ display: "flex", height: 14, borderRadius: 7, overflow: "hidden" }}>{parts.map(([n, c, v]) => <span key={n} style={{ width: `${(v / total) * 100}%`, background: c }} />)}</div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", ...TYPE.small }}>
        {parts.map(([n, c, v]) => <span key={n} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: c }} /><strong style={{ color: INK.ink }}>{v}</strong> {n.toLowerCase()}</span>)}
        {fn > 0 && <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: ACCENTS.petrol }} />Functionality is a threshold you must pass first</span>}
      </div>
    </div>
  );
}

const MARK = { pass: ["✓", "Ready", "good"], risk: ["!", "To do", "warn"], fail: ["✕", "Missing", "bad"], info: ["i", "Optional", "info"] };
function Gates({ a }) {
  return (
    <div>
      {a.gates.map((g) => { const [m, w, t] = g.flagged ? ["!", "Needs attention", "warn"] : MARK[g.st] || MARK.info; const [c, b] = TONES[t]; return (
        <div key={g.key} style={{ display: "grid", gridTemplateColumns: "22px minmax(0, 1fr)", gap: 10, padding: "9px 0", borderTop: `1px solid ${INK.line}` }}>
          <span aria-hidden="true" style={{ width: 18, height: 18, borderRadius: 9, background: b, color: c, fontSize: 12, fontWeight: 700, display: "grid", placeItems: "center", marginTop: 1 }}>{m}</span>
          <div style={{ display: "grid", gap: 1 }}><span style={{ fontSize: 14, color: INK.ink }}>{g.item} <span style={{ fontSize: 12, fontWeight: 600, color: c }}>{w}</span></span><span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{g.note}</span></div>
        </div>
      ); })}
    </div>
  );
}

function TenderPage({ a, paid, mine, bid, sent, toggleSave, onBack, backLabel, onDecide, onWork, onSend }) {
  const o = a.o;
  const following = mine.followed.includes(o.id);
  const keyDates = [o.briefing_datetime && [o.briefing_required ? "Compulsory briefing" : "Briefing", fmtDate(o.briefing_datetime)], o.questions_deadline && ["Questions by", fmtDate(o.questions_deadline)], ["Closes", fmtDate(o.closing_datetime)]].filter(Boolean);
  const [how, where] = howToSubmit(o);
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <button type="button" onClick={onBack} style={{ ...ui.quiet, justifySelf: "start" }}>Back to {backLabel}</button>
      {(o.amendments || []).map((x, i) => <div key={i} role="status" style={{ background: STATUS.infoSoft, color: "#1F5F6E", borderRadius: 12, padding: "12px 16px", ...TYPE.small }}><strong>Amended {fmtDate(x.date, false)}.</strong> {x.text}</div>)}
      {sent && <SentBid bid={sent} tender={o} onChange={onSend} />}
      {o.status === "cancelled" && <div role="status" style={{ background: STATUS.badSoft, color: "#9C2A22", borderRadius: 12, padding: "12px 16px", ...TYPE.small }}><strong>Cancelled by the buyer.</strong> Anything you prepared stays in My bids.</div>}
      <section style={{ ...ui.card, padding: 0, overflow: "hidden", display: "grid" }}>
      <CardArt kind={sceneFor(o)} height={170} chip={o.invited ? "You are invited" : TYPE_LABEL[o.tender_type] || "Tender"} date={o.closing_datetime} />
      <div style={{ padding: "22px 28px 24px", display: "grid", gap: 14 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Tag>{TYPE_LABEL[o.tender_type] || "Tender"}</Tag>{o.tender_number && <Tag>{o.tender_number}</Tag>}{o.invited && <Tag tone="info">You are invited</Tag>}{o.sample && <Tag tone="muted">Sample</Tag>}{bid && <Tag tone="good">In My bids</Tag>}</div>
        <div style={{ display: "grid", gap: 4 }}>
          <span style={{ ...TYPE.small, color: INK.muted }}>{o.issuer_name}</span>
          <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>{o.title}</h1>
          <span>{valueText(o) === "Not stated" ? "Value not stated" : valueText(o)}. {[o.municipality || o.city, o.province].filter(Boolean).join(", ") || "National"}.</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
          {keyDates.map(([k, v], i) => <div key={k} style={{ background: INK.canvas, borderRadius: 10, padding: "10px 14px", display: "flex", gap: 12, alignItems: "center" }}><DateTile iso={[o.briefing_datetime, o.questions_deadline, o.closing_datetime].filter(Boolean)[i]} /><span style={{ display: "grid", gap: 2 }}><span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{k}</span><strong style={{ fontSize: 14, color: INK.ink }}>{v}</strong></span></div>)}
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {o.submission_method === "big" && !sent && isOpen(o) && <button type="button" onClick={onSend} style={ui.primary}>Send my bid</button>}
          {bid ? <button type="button" onClick={onWork} style={o.submission_method === "big" ? ui.button : ui.primary}>Open the bid workspace</button> : <button type="button" onClick={onDecide} disabled={!paid} style={{ ...(o.submission_method === "big" ? ui.button : ui.primary), opacity: paid ? 1 : 0.5 }}>Decide whether to bid</button>}
          <button type="button" onClick={toggleSave} disabled={!paid} aria-pressed={following} style={{ ...ui.button, opacity: paid ? 1 : 0.5 }}>{following ? "Dates in My Calendar" : "Add dates to My Calendar"}</button>
          {(o.source_url || o.submission_url) && <a href={o.source_url || o.submission_url} target="_blank" rel="noopener noreferrer" style={ui.button}>View the original tender</a>}
        </div>
        {!paid && <span style={{ ...TYPE.small, color: "#8A5300" }}>{o.submission_method === "big" ? "Sending your bid is free. " : ""}Bid decisions, calendar dates, alerts and the bid workspace come with BIG BIDS. <UnlockBids label="Unlock BIG BIDS" style={{ ...ui.quiet, fontSize: 13 }} /></span>}
      </div>
      </section>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
        <div style={{ flex: "999 1 560px", minWidth: 0, display: "grid", gap: 20 }}>
          <Card>
            <H2>In plain words</H2>
            <p style={{ margin: 0 }}>{o.plain_summary || o.description_short || "The tender document has the scope."}</p>
            <p style={{ margin: 0, ...TYPE.meta, fontWeight: 400, color: INK.muted }}>How to submit: {how}{where ? ` (${where})` : ""}. {o.submission_method === "big" ? "" : "Check the tender pack before you submit."}</p>
          </Card>
          <Card>
            <H2 aside={o.scoring?.scheme}>How it is scored</H2>
            {o.scoring ? (
              <>
                <ScoreBar rows={o.scoring.rows} />
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", ...TYPE.small }}>
                    <thead><tr><th scope="col" style={{ textAlign: "left", padding: "8px 10px", color: INK.muted, fontWeight: 500, borderBottom: `1px solid ${INK.line}` }}>Criterion</th><th scope="col" style={{ textAlign: "left", padding: "8px 10px", color: INK.muted, fontWeight: 500, borderBottom: `1px solid ${INK.line}` }}>Points</th><th scope="col" style={{ textAlign: "left", padding: "8px 10px", color: INK.muted, fontWeight: 500, borderBottom: `1px solid ${INK.line}` }}>Note</th></tr></thead>
                    <tbody>{o.scoring.rows.map(([c, p, n]) => <tr key={c}><th scope="row" style={{ textAlign: "left", padding: "9px 10px", fontWeight: 500, color: INK.ink, borderBottom: `1px solid ${INK.line}` }}>{c}</th><td style={{ padding: "9px 10px", fontWeight: 600, color: INK.ink, borderBottom: `1px solid ${INK.line}` }}>{p}</td><td style={{ padding: "9px 10px", color: INK.muted, borderBottom: `1px solid ${INK.line}` }}>{n}</td></tr>)}</tbody>
                  </table>
                </div>
                <p style={{ margin: 0, ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{o.scoring.confirmed || "Read from the tender pack"}. Price points are never estimated.</p>
              </>
            ) : o.corporate ? <p style={{ margin: 0 }}>{o.issuer_name} hasn't said how it compares bids.</p> : <p style={{ margin: 0 }}>The points scheme has not been read from this tender's pack yet. BIG reads it, and a reviewer confirms the specific goals, when you start a bid.</p>}
          </Card>
        </div>
        <aside style={{ flex: "1 1 340px", minWidth: 0, display: "grid", gap: 20 }} aria-label="Fit and readiness">
          <Card>
            <H2>{a.match && a.relWord === "Low" ? "Why it's a low match" : "Why it fits"}</H2><Fit a={a} />
            {a.match ? (
              <>
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 8 }}>{a.match.reasons.map((x) => <li key={x.key} style={{ display: "flex", gap: 10, alignItems: "baseline" }}><Tag tone={REASON[x.tone][1]}>{REASON[x.tone][0]}</Tag><span style={TYPE.small}>{x.you}</span></li>)}</ul>
                <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{o.issuer_name} sees the same match if you bid. You can bid whatever it says, and on as many tenders as you like.</span>
              </>
            ) : <span>{a.relWhy}</span>}
          </Card>
          <Card>
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>{readyOf(a).total > 0 && <Ring value={readyOf(a).ready} total={readyOf(a).total} size={64} colour={readyOf(a).ready === readyOf(a).total ? STATUS.good : STATUS.warn} label={a.readWord} />}<div style={{ display: "grid", gap: 2 }}><h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Can we bid?</h2><span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{a.readWord}</span></div></div>
            <Gates a={a} />
            {a.partner && <div style={{ background: INK.warm, borderRadius: 10, padding: "12px 14px", ...TYPE.small, display: "grid", gap: 8 }}><span><strong style={{ color: INK.ink }}>Partner route.</strong> A joint venture or subcontract with a firm that holds the grading or certificate can close this gap.</span><a href="/requests/products-services" style={{ ...ui.button, justifySelf: "start" }}>Find a partner</a></div>}
            {readyOf(a).total > readyOf(a).ready && <a href="/my-documents" style={{ ...ui.button, justifySelf: "start" }}>Fix gaps in My Documents</a>}
          </Card>
        </aside>
      </div>
    </div>
  );
}

// ---------- Bid or no-bid ----------
function Decide({ a, onBack, onStart, onNoBid }) {
  const [answers, setAnswers] = useState({});
  const [reason, setReason] = useState("");
  const [title, tone, text] = verdict(answers);
  const COL = { Yes: "good", Partly: "warn", No: "bad" };
  return (
    <div style={{ display: "grid", gap: 20, maxWidth: 780 }}>
      <button type="button" onClick={onBack} style={{ ...ui.quiet, justifySelf: "start" }}>Back to the tender</button>
      <div style={{ display: "grid", gap: 6 }}>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Is this one worth our time?</h1>
        <p style={{ margin: 0 }}>{a.o.title}. Five quick questions; your answers are kept with the bid.</p>
      </div>
      <Card style={{ padding: "6px 20px", gap: 0 }}>
        {DECISION_QUESTIONS.map(([k, q, hint]) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, padding: "14px 0", borderBottom: `1px solid ${INK.line}`, flexWrap: "wrap" }}>
            <div style={{ display: "grid", gap: 2, flex: "1 1 320px" }}><span style={{ fontSize: 15, color: INK.ink }}>{q}</span><span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{hint}</span></div>
            <div role="group" aria-label={q} style={{ display: "flex", gap: 6 }}>
              {["Yes", "Partly", "No"].map((l) => { const on = answers[k] === l; const [c, b] = TONES[COL[l]]; return <button key={l} type="button" aria-pressed={on} onClick={() => setAnswers({ ...answers, [k]: l })} style={{ ...ui.button, minHeight: 36, padding: "0 14px", background: on ? b : "#FFFFFF", color: on ? c : INK.body, borderColor: on ? c : INK.line }}>{l}</button>; })}
            </div>
          </div>
        ))}
      </Card>
      <div role="status" style={{ background: (TONES[tone] || TONES.muted)[1], borderRadius: 12, padding: "16px 20px", display: "grid", gap: 4 }}><strong style={{ color: INK.ink }}>{title}</strong><span style={TYPE.small}>{text}</span></div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
        <button type="button" onClick={() => onStart(answers)} style={ui.primary}>{Object.keys(answers).length ? "Start the bid" : "Skip and start the bid"}</button>
        <label style={{ ...ui.label, fontWeight: 500, fontSize: 12, color: INK.muted }}>No-bid reason<select value={reason} onChange={(e) => setReason(e.target.value)} style={{ ...ui.field, minWidth: 220 }}><option value="">Choose a reason</option>{NO_BID_REASONS.map((r) => <option key={r}>{r}</option>)}</select></label>
        <button type="button" disabled={!reason} onClick={() => onNoBid(answers, reason)} style={{ ...ui.button, opacity: reason ? 1 : 0.5 }}>Record no-bid</button>
      </div>
    </div>
  );
}

// ---------- Bid workspace ----------
function Workspace({ a, bid, setBid, company, growthSuite, onBack }) {
  const o = a.o;
  const tasks = bidTasks(a);
  const done = bid.done || {};
  const owners = bid.owners || {};
  const doneCount = tasks.filter((t) => done[t.key]).length;
  const [confirm, setConfirm] = useState(false);
  const [how, where] = howToSubmit(o);
  const d = daysTo(o.closing_datetime);
  const closed = d != null && d < 0;
  const download = () => {
    const url = URL.createObjectURL(new Blob([packIndexHtml(a, company)], { type: "application/msword" }));
    const link = document.createElement("a"); link.href = url; link.download = `Tender pack index ${o.tender_number || o.id}.doc`.replace(/[^\w .-]/g, "-"); link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <button type="button" onClick={onBack} style={{ ...ui.quiet, justifySelf: "start" }}>Back to My bids</button>
      {(o.amendments || []).map((x, i) => <div key={i} role="status" style={{ background: STATUS.infoSoft, color: "#1F5F6E", borderRadius: 12, padding: "12px 16px", ...TYPE.small }}><strong>Amended {fmtDate(x.date, false)}.</strong> {x.text} Check your task dates.</div>)}
      {o.status === "cancelled" && <div role="status" style={{ background: STATUS.badSoft, color: "#9C2A22", borderRadius: 12, padding: "12px 16px", ...TYPE.small }}><strong>Cancelled by the buyer.</strong> Your work is kept here. You can archive the bid.</div>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div style={{ display: "grid", gap: 6, maxWidth: 760 }}><span style={{ ...TYPE.small, color: INK.muted }}>Bid workspace, {o.issuer_name}</span><h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>{o.title}</h1></div>
        <div style={{ textAlign: "right" }}><div style={{ ...TYPE.h1, color: INK.ink, lineHeight: 1.1 }}>{closed ? "Closed" : d}</div><div style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{closed ? fmtDate(o.closing_datetime, false) : `days to the closing date, ${fmtDate(o.closing_datetime, false)}`}</div></div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
        <div style={{ flex: "999 1 560px", minWidth: 0, display: "grid", gap: 20 }}>
          <Card>
            <H2 aside={`${doneCount} of ${tasks.length} done`}>What must happen</H2>
            <div style={{ height: 6, background: "#ECEAE6", borderRadius: 3, overflow: "hidden" }}><div style={{ height: "100%", width: `${(doneCount / tasks.length) * 100}%`, background: STATUS.good }} /></div>
            <div>
              {tasks.map((t) => (
                <div key={t.key} style={{ display: "grid", gridTemplateColumns: "24px minmax(0, 1fr) 150px", gap: 12, alignItems: "start", padding: "12px 0", borderTop: `1px solid ${INK.line}` }}>
                  <input type="checkbox" aria-label={t.text} checked={!!done[t.key]} onChange={() => setBid({ ...bid, done: { ...done, [t.key]: !done[t.key] }, ...(t.key === "briefing" ? { briefingAttended: !done[t.key] } : {}) })} style={{ width: 18, height: 18, marginTop: 2, accentColor: STATUS.good }} />
                  <div style={{ display: "grid", gap: 2 }}><span style={{ fontSize: 15, color: INK.ink, textDecoration: done[t.key] ? "line-through" : "none" }}>{t.text}</span><span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{t.why}</span></div>
                  <div style={{ display: "grid", gap: 4, justifyItems: "end" }}>
                    <input aria-label={`Owner: ${t.text}`} value={owners[t.key] ?? t.owner} onChange={(e) => setBid({ ...bid, owners: { ...owners, [t.key]: e.target.value } })} style={{ ...ui.field, padding: "4px 8px", fontSize: 12, textAlign: "right", fontWeight: 600 }} />
                    <span style={{ fontSize: 12, color: !done[t.key] && t.due && daysTo(t.due) <= 3 ? "#8A5300" : INK.muted }}>{t.due ? `Due ${fmtDate(t.due, false)}` : ""}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <H2 aside="In the order the tender asks">Tender pack</H2>
            <p style={{ margin: 0, ...TYPE.small }}>BIG gathers the returnables from My Documents in the tender's order, so nothing is missed. Check the tender document for anything it adds, then put the pack together and submit it yourself.</p>
            <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4, ...TYPE.small }}>
              {a.gates.filter((g) => g.doc).map((g) => <li key={g.key}><span style={{ color: INK.ink }}>{g.item}</span> <span style={{ fontWeight: 600, color: fg(g.st === "pass" ? "good" : g.st === "risk" ? "warn" : "bad") }}>{g.st === "pass" ? "ready" : g.st === "risk" ? "being checked" : "missing"}</span></li>)}
            </ol>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><button type="button" onClick={download} style={ui.button}>Download the pack index (Word)</button><a href="/my-documents" style={ui.button}>Open My Documents</a></div>
          </Card>
          <Card>
            <H2>Submit it yourself</H2>
            <p style={{ margin: 0 }}><strong style={{ color: INK.ink }}>{how}</strong>{where ? `: ${where}` : ""}. Before {fmtDate(o.closing_datetime)}.</p>
            {bid.stage === "submitted" || bid.stage === "won" || bid.stage === "lost" ? (
              <span role="status" style={{ ...TYPE.small, color: STATUS.good, fontWeight: 600 }}>You confirmed this bid was submitted on {fmtDate(bid.submittedAt, false)}.</span>
            ) : (
              <>
                <label style={{ display: "flex", gap: 10, alignItems: "flex-start", ...TYPE.small, fontSize: 14, cursor: "pointer" }}><input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2 }} />We submitted this bid by the method the tender specifies. BIG never submits for you, and never assumes it from a click.</label>
                <button type="button" disabled={!confirm} onClick={() => setBid({ ...bid, stage: "submitted", submittedAt: new Date().toISOString() })} style={{ ...ui.primary, justifySelf: "start", opacity: confirm ? 1 : 0.5 }}>Mark as submitted</button>
              </>
            )}
          </Card>
        </div>
        <aside style={{ flex: "1 1 340px", minWidth: 0, display: "grid", gap: 20 }} aria-label="Bid help">
          {growthSuite ? (
            <Card style={{ borderTop: `3px solid ${ACCENTS.teal}` }}>
              <H2>Bid help</H2>
              <p style={{ margin: 0, ...TYPE.small }}>Growth Suite reads the tender's scoring against your fleet, contracts, people and safety records: a disqualification check, estimated points as a band (never a chance of winning), a drafted Word bid pack, portal copy mode and a review before you submit.</p>
              <a href="/mos" style={{ ...ui.primary, justifySelf: "start" }}>Open bid help in Growth Suite</a>
              <p style={{ margin: 0, ...TYPE.meta, fontWeight: 400, color: INK.muted }}>The AI never submits, never invents experience or references, and your directors confirm every declaration.</p>
            </Card>
          ) : (
            <Card style={{ borderStyle: "dashed", borderColor: BRAND.heatheredGrey, boxShadow: "none" }}>
              <H2>Bid help</H2>
              <p style={{ margin: 0, ...TYPE.small }}>Estimated points, a drafted Word bid pack, portal copy mode and a review before you submit come with Growth Suite, where your fleet, people and contracts are kept.</p>
              <a href="/billing/subscriptions" style={{ ...ui.button, justifySelf: "start" }}>See Growth Suite</a>
            </Card>
          )}
          <Card style={{ background: INK.warm, borderColor: "transparent", boxShadow: "none" }}>
            <strong style={{ color: INK.ink }}>In your calendar</strong>
            <span style={TYPE.small}>The briefing, questions deadline and closing date are in My Calendar.</span>
            <a href="/calendar" style={{ ...ui.quiet, fontSize: 13 }}>Open My Calendar</a>
          </Card>
        </aside>
      </div>
    </div>
  );
}

// ---------- My bids ----------
function MyBids({ assessed, mine, bids, setBidFor, onOpen, onWork, paid }) {
  const byId = Object.fromEntries(assessed.map((a) => [a.o.id, a]));
  const cards = { deciding: [], preparing: [], submitted: [], outcome: [] };
  mine.followed.filter((id) => byId[id] && !bids[id]).forEach((id) => cards.deciding.push({ id, a: byId[id], next: `Decide by ${fmtDate(byId[id].o.closing_datetime, false)}` }));
  const nobid = [];
  Object.entries(bids).forEach(([id, b]) => {
    const a = byId[id]; if (!a) return;
    if (b.stage === "nobid") { nobid.push({ id, a, b }); return; }
    if (b.stage === "preparing") { const t = bidTasks(a).find((x) => !(b.done || {})[x.key]); cards.preparing.push({ id, a, b, next: t ? `${t.text}${t.due ? `, ${fmtDate(t.due, false)}` : ""}` : "All tasks done. Submit it yourself." }); }
    else if (b.stage === "submitted") cards.submitted.push({ id, a, b, next: `Submitted ${fmtDate(b.submittedAt, false)}`, ask: (daysTo(a.o.closing_datetime) ?? 1) < 0 });
    else cards.outcome.push({ id, a, b, next: b.stage === "won" ? "Won" : `Lost${b.lostReason ? `: ${b.lostReason}` : ""}` });
  });
  const decided = cards.outcome.length;
  const won = cards.outcome.filter((c) => c.b.stage === "won").length;
  const EDGE = { deciding: BRAND.heatheredGrey, preparing: BRAND.birch, submitted: ACCENTS.petrol, outcome: STATUS.good };
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <PageHero title="My bids" kind="handshake" line="Every bid, what happens next and who is on it."
        stats={paid ? [
          { n: cards.deciding.length, label: "deciding" }, { n: cards.preparing.length, label: "preparing" }, { n: cards.submitted.length, label: "submitted" },
          { n: decided ? `${won}/${decided}` : "–", label: decided ? "won" : "win rate after outcomes" },
        ] : []} />
      {!paid ? <Upsell>My bids comes with BIG BIDS: plan each bid with tasks and owners, build the tender pack and track every outcome.</Upsell> : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 14 }}>
            {STAGE_COLUMNS.map(([k, name, hint]) => (
              <div key={k} style={{ background: "#EFEDE8", borderRadius: 12, padding: 12, display: "grid", gap: 10, alignContent: "start", minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "2px 4px" }}><strong style={{ fontSize: 14, color: INK.ink }}>{name}</strong><span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{cards[k].length || hint}</span></div>
                {cards[k].map((c) => (
                  <article key={c.id} style={{ ...ui.card, boxShadow: "none", borderLeft: `3px solid ${c.b?.stage === "lost" ? STATUS.bad : EDGE[k]}`, borderRadius: 10, padding: "12px 14px", display: "grid", gap: 6 }}>
                    <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                      <span aria-hidden="true" style={{ flex: "0 0 52px", height: 34, borderRadius: 6, background: tint(KIND_COLOUR[sceneFor(c.a.o)] || ACCENTS.copper, 0.14), padding: "3px 2px 0", boxSizing: "border-box" }}><Scene kind={sceneFor(c.a.o)} /></span>
                      <strong style={{ fontSize: 14, lineHeight: 1.35, color: INK.ink, fontWeight: 600 }}>{c.a.o.title}</strong>
                    </div>
                    <Steps steps={["deciding", "preparing", "submitted", "outcome"]} current={k} />
                    <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{c.a.o.issuer_name}</span>
                    {c.a.o.status === "cancelled" && <Tag tone="bad">Cancelled by the buyer</Tag>}
                    <span style={{ ...TYPE.small, color: c.b?.stage === "won" ? STATUS.good : c.b?.stage === "lost" ? STATUS.bad : INK.body }}>{c.next}</span>
                    {c.ask && (
                      <div style={{ display: "grid", gap: 6 }}>
                        <span style={{ ...TYPE.meta, color: INK.ink }}>It closed {fmtDate(c.a.o.closing_datetime, false)}. What happened?</span>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button type="button" onClick={() => setBidFor(c.id, { ...c.b, stage: "won" })} style={{ ...ui.button, minHeight: 32, fontSize: 13 }}>We won</button>
                          <button type="button" onClick={() => setBidFor(c.id, { ...c.b, stage: "lost" })} style={{ ...ui.button, minHeight: 32, fontSize: 13 }}>We lost</button>
                        </div>
                      </div>
                    )}
                    {c.b?.stage === "lost" && !c.b.lostReason && (
                      <label style={{ ...ui.label, fontWeight: 500, fontSize: 12, color: INK.muted }}>Why do you think it was lost?<select value="" onChange={(e) => setBidFor(c.id, { ...c.b, lostReason: e.target.value })} style={{ ...ui.field, padding: "6px 8px", fontSize: 13 }}><option value="">Choose</option>{LOST_REASONS.map((r) => <option key={r}>{r}</option>)}</select></label>
                    )}
                    <button type="button" onClick={() => (k === "deciding" ? onOpen(c.id) : onWork(c.id))} style={{ ...ui.button, minHeight: 34, fontSize: 13, justifySelf: "start" }}>{k === "deciding" ? "Open the tender" : "Open workspace"}</button>
                  </article>
                ))}
              </div>
            ))}
          </div>
          {nobid.length > 0 && (
            <details style={{ ...ui.card, padding: "12px 16px" }}>
              <summary style={{ cursor: "pointer", fontWeight: 600, color: INK.ink }}>No-bid ({nobid.length})</summary>
              <ul style={{ margin: "8px 0 0", paddingLeft: 18, ...TYPE.small }}>{nobid.map((c) => <li key={c.id}>{c.a.o.title}: {c.b.reason || "no reason given"}</li>)}</ul>
            </details>
          )}
          {!Object.keys(bids).length && !cards.deciding.length && <EmptyArt kind="handshake" title="No bids yet" line={'Save a tender to start deciding, or open one and choose "Decide whether to bid".'} />}
        </>
      )}
    </div>
  );
}

// ---------- Page ----------
export default function BidsPage() {
  const sme = useSme();
  const all = useRecords();
  const [mine, update] = useMine();
  // A notice in the bell opens one tender (?open=) or My bids (?view=bids), also when this page is already showing
  const address = useLocation().search;
  const asked = (search) => { const q = new URLSearchParams(search); return q.get("open") ? { name: "tender", id: q.get("open"), from: "foryou" } : q.get("view") === "bids" ? { name: "bids", id: null, from: "bids" } : null; };
  const [screen, setScreen] = useState(() => asked(address) || { name: "foryou", id: null, from: "foryou" });
  useEffect(() => { const next = asked(address); if (next) setScreen(next); }, [address]);
  const [feedNote, setFeedNote] = useState("");
  useEffect(() => {
    let live = true;
    fetch(`${API}/tenders/search?limit=100`).then((r) => r.json()).then((d) => {
      if (!live) return;
      const real = (d.tenders || []).filter((t) => !String(t.id || "").startsWith("sample_"));
      setFeed(real);
      if (!real.length) setFeedNote("The eTenders feed has no new tenders right now. Other sources are current.");
    }).catch(() => live && setFeedNote("The eTenders feed is delayed. Other sources are current; new government tenders will appear when it is back."));
    return () => { live = false; };
  }, []);
  const paid = hasBids(sme);
  const isNgo = isNgoProfileData(sme.profile || {});
  const corporate = useCorporateTenders(sme.uid || null, sme.ready && mayBidForCorporates(sme.profile, isNgo));
  useEffect(() => { setCorporate(corporate.tenders); }, [JSON.stringify(corporate.tenders)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setCorporate([]), []);
  const sentFor = (id) => corporate.sent.find((b) => b.tenderId === id) || null;
  const growthSuite = sme.plan === "Premium" || !!sme.growthSuite;
  const facts = useMemo(() => profileFacts(sme.profile || {}), [sme.profile]);
  const docStatus = useMemo(() => docStatusFrom(sme.profile || {}), [sme.profile]);
  const bids = useMemo(() => Object.fromEntries(Object.entries(mine.bids || {}).map(([k, b]) => [k, normaliseBid(b)])), [mine.bids]);
  const assessed = useMemo(() => all.filter((o) => o.type === "tender" && visibleTo(o) && o.status !== "draft").map((o) => assess(o, facts, docStatus, bids[o.id], sme.profile || {})), [all, facts, docStatus, bids, sme.profile]);
  const ranked = useMemo(() => assessed.filter((a) => isOpen(a.o)).sort((x, y) => y.rank - x.rank || (daysTo(x.o.closing_datetime) ?? 99) - (daysTo(y.o.closing_datetime) ?? 99)), [assessed]);
  const setBidFor = (id, b) => update((s) => ({ ...s, bids: { ...s.bids, [id]: { ...b, v: 2 } } }));
  const toggleSave = (id) => { if (paid) update((s) => (s.followed.includes(id) ? { ...s, followed: s.followed.filter((x) => x !== id) } : keepDates({ ...s, followed: [...s.followed, id] }, all.find((o) => o.id === id)))); };
  const go = (name, id = null) => { setScreen((s) => ({ name, id: id ?? s.id, from: ["foryou", "explore", "bids"].includes(s.name) ? s.name : s.from })); window.scrollTo?.(0, 0); };
  const cur = screen.id && assessed.find((a) => a.o.id === screen.id);
  const company = sme.profile?.entityOverview?.tradingName || sme.profile?.entityOverview?.registeredName || "";
  const tab = ["tender", "decide", "send"].includes(screen.name) ? screen.from : screen.name === "work" ? "bids" : screen.name;
  const myCount = Object.values(bids).filter((b) => b.stage !== "nobid").length;
  return (
    <div className="big-kit" style={{ display: "grid", gap: 20, minWidth: 0, fontFamily: FONT.body, color: INK.body, ...TYPE.body }}>
      <style>{KIT_CSS}</style><VisStyle />
      <nav aria-label="BIG BIDS" style={{ display: "flex", gap: 4, flexWrap: "wrap", borderBottom: `1px solid ${INK.line}` }}>
        {[["foryou", "For you"], ["explore", "Explore"], ["bids", `My bids${myCount ? ` (${myCount})` : ""}`]].map(([k, l]) => (
          <button key={k} type="button" aria-current={tab === k ? "page" : undefined} onClick={() => setScreen({ name: k, id: null, from: k })} style={{ border: "none", background: "none", padding: "12px 14px", fontFamily: FONT.body, fontSize: 15, fontWeight: 600, cursor: "pointer", color: tab === k ? INK.ink : INK.muted, borderBottom: `3px solid ${tab === k ? BRAND.oldCopper : "transparent"}`, marginBottom: -1 }}>{l}</button>
        ))}
      </nav>
      {screen.name === "foryou" && <ForYou ranked={ranked} sme={sme} paid={paid} mine={mine} toggleSave={toggleSave} onOpen={(id) => go("tender", id)} goExplore={() => setScreen({ name: "explore", id: null, from: "explore" })} feedNote={feedNote} />}
      {screen.name === "explore" && <Explore assessed={assessed} onOpen={(id) => go("tender", id)} feedNote={feedNote} />}
      {corporate.failed && <p role="status" style={{ margin: 0, ...TYPE.small, color: "#8A5300" }}>Some corporate tenders couldn't be loaded. Refresh the page to try again.</p>}
      {screen.name === "bids" && <BidsSent sent={corporate.sent} known={(id) => assessed.some((a) => a.o.id === id)} onOpen={(id) => go("tender", id)} />}
      {screen.name === "bids" && <MyBids assessed={assessed} mine={mine} bids={bids} setBidFor={setBidFor} onOpen={(id) => go("tender", id)} onWork={(id) => go("work", id)} paid={paid} />}
      {screen.name === "send" && cur && <SendBid tender={cur.o} profile={sme.profile || {}} company={company} before={sentFor(cur.o.id)} onBack={() => go("tender")} onSent={() => { if (bids[cur.o.id]) setBidFor(cur.o.id, { ...bids[cur.o.id], stage: "submitted" }); go("tender"); }} />}
      {screen.name === "tender" && cur && <TenderPage a={cur} sent={sentFor(cur.o.id)} onSend={() => go("send")} paid={paid} mine={mine} bid={bids[cur.o.id] && bids[cur.o.id].stage !== "nobid" ? bids[cur.o.id] : null} toggleSave={() => toggleSave(cur.o.id)} backLabel={{ explore: "all tenders", bids: "My bids" }[screen.from] || "For you"} onBack={() => setScreen({ name: screen.from, id: null, from: screen.from })} onDecide={() => paid && go("decide")} onWork={() => go("work")} />}
      {screen.name === "tender" && !cur && (
        <div role="status" style={{ ...ui.card, padding: 20, display: "grid", gap: 10, justifyItems: "start" }}>
          <span>Opening the tender… If it doesn't open, it has closed or been withdrawn.</span>
          <button type="button" onClick={() => setScreen({ name: "foryou", id: null, from: "foryou" })} style={ui.button}>See my matches</button>
        </div>
      )}
      {screen.name === "decide" && cur && paid && (
        <Decide a={cur} onBack={() => go("tender")}
          onStart={(answers) => { setBidFor(cur.o.id, { v: 2, stage: "preparing", started: new Date().toISOString(), answers, done: {}, owners: {} }); update((s) => keepDates({ ...s, followed: s.followed.includes(cur.o.id) ? s.followed : [...s.followed, cur.o.id] }, cur.o)); go("work"); }}
          onNoBid={(answers, reason) => { setBidFor(cur.o.id, { v: 2, stage: "nobid", answers, reason, decidedAt: new Date().toISOString() }); setScreen({ name: "bids", id: null, from: "bids" }); }} />
      )}
      {screen.name === "work" && cur && bids[cur.o.id] && <Workspace a={cur} bid={bids[cur.o.id]} setBid={(b) => setBidFor(cur.o.id, b)} company={company} growthSuite={growthSuite} onBack={() => setScreen({ name: "bids", id: null, from: "bids" })} />}
    </div>
  );
}
