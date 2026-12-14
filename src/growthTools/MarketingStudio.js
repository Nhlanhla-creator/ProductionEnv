/**
 * Growth tools → Marketing Studio 2.0. Built from the approved prototype (gate 02, 13 Dec 2026).
 *
 * Your marketing department in six tabs: Overview, Strategy and brand, Create, Campaigns, Planner and Insights,
 * plus the Video studio. Rules (evidence, confidentiality, approval, assisted publishing) are in studio/studioData.js.
 * Front-end round: content is written from templates and the profile, and state lives in this browser.
 */
import React, { useMemo, useState } from "react";
import { BRAND, INK, STATUS, TYPE, FONT, RADIUS, ui, KIT_CSS, ACCENTS } from "../design/kit";
import { useSme } from "../opportunities/OpportunityHub";
import { useLocal } from "./common";
import { UnlockSheet } from "../billing/PlansPage";
import { VisStyle, PageHero, Scene, Ring, DateTile, EmptyArt, Steps, tint } from "../opportunities/visuals";
import { MilestoneTile, VideoThumb, Slides, ArticleCover, NewsletterHead, Avatar } from "./studio/StudioArt";
import {
  FACTS, EVIDENCE_KINDS, checkClaims, blocking, VERDICT, strategyFor, anglesFor, draftArticle, repurpose, FORMATS, STAGES, stageOf, linkOk,
  CAMPAIGN_TYPES, SAMPLE_CAMPAIGN, daysFromNow,
} from "./studio/studioData";
import VideoStudio from "./studio/VideoStudio";

const TONE = { good: [STATUS.good, STATUS.goodSoft], warn: ["#8A5300", STATUS.warnSoft], bad: [STATUS.bad, STATUS.badSoft], info: ["#1F5F6E", STATUS.infoSoft], muted: [INK.muted, "#F1F1F1"] };
const Tag = ({ tone = "muted", children }) => { const [c, b] = TONE[tone] || TONE.muted; return <span style={{ fontSize: 12, fontWeight: 600, color: c, background: b, borderRadius: RADIUS.pill, padding: "3px 10px", whiteSpace: "nowrap" }}>{children}</span>; };
const Card = ({ children, style, ...rest }) => <section {...rest} style={{ ...ui.card, padding: 20, display: "grid", gap: 12, alignContent: "start", ...style }}>{children}</section>;
const H2 = ({ children, aside }) => <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}><h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>{children}</h2>{aside}</div>;
const PRIO = { High: [STATUS.good, "100%"], Medium: ["#2F7A8C", "60%"], Low: [INK.muted, "25%"] };
const PILLAR_COLOURS = [ACCENTS.teal, ACCENTS.violet, ACCENTS.copper, ACCENTS.petrol];
const AUD_COLOURS = [ACCENTS.violet, ACCENTS.teal, ACCENTS.copper, ACCENTS.petrol];
const TABS = [["overview", "Overview"], ["strategy", "Strategy and brand"], ["create", "Create"], ["campaigns", "Campaigns"], ["planner", "Planner"], ["insights", "Insights"]];
const SUB = { session: "create", editor: "create", repurpose: "create", video: "create" };
const short = (d) => new Date(d).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });

function seed(company, me) {
  const a = draftArticle({ title: "Safety is not a compliance metric. It's a commercial signal.", company, author: me, proof: ["safety"] });
  return [
    { id: "s1", sample: true, format: "article", title: a.title, body: a.body, byline: a.byline, by: me, status: "draft", edited: daysFromNow(0), log: ["Drafted from your idea"] },
    { id: "s2", sample: true, format: "carousel", title: "Our fleet, explained", slides: ["Our fleet, explained", "14 haul trucks", "3 excavators", "Planned maintenance", "Ready for your next pit"], by: me, status: "draft", edited: daysFromNow(-2), log: ["Drafted"] },
    { id: "s3", sample: true, format: "video", title: "Meet our operations team", body: "", by: me, status: "idea", edited: daysFromNow(-3), log: ["Idea saved"] },
    { id: "s4", sample: true, format: "linkedin", title: "Introducing OceanBlue Mine", body: "We're a load and haul contractor in Mpumalanga. Here's how we work.", by: me, status: "approved", approver: "Thandeka", publishedUrl: "https://www.linkedin.com/posts/sample", edited: daysFromNow(-12), log: ["Approved", "Published, link confirmed"] },
  ];
}

export default function MarketingStudio() {
  const sme = useSme();
  const eo = sme.profile?.entityOverview || {};
  const company = eo.tradingName || eo.registeredName || "OceanBlue Mine";
  const services = [...(sme.profile?.productsServices?.serviceCategories || []), ...(eo.industrySector || [])].filter(Boolean);
  const me = sme.profile?.contactDetails?.contactName || "Jomo Khomo";
  const entitled = sme.plan === "Premium" || (sme.modules || []).includes("marketing");
  const key = `bigStudio2:${sme.uid || "guest"}`;
  const [st, setSt] = useLocal(key, null);
  const s = st || { drafts: seed(company, me), confirmed: [], released: [], approvedParts: ["objective", "positioning", "audiences", "pillars"], mosQueued: false, solo: false, campaigns: [SAMPLE_CAMPAIGN] };
  const save = (patch) => setSt({ ...s, ...patch });
  const setDraft = (id, patch, note) => save({ drafts: s.drafts.map((d) => (d.id === id ? { ...d, ...patch, edited: new Date().toISOString(), log: note ? [...(d.log || []), note] : d.log } : d)) });
  const addDrafts = (list) => { save({ drafts: [...list, ...s.drafts] }); return list[0]?.id; };
  const [screen, setScreen] = useState({ name: "overview" });
  const [unlock, setUnlock] = useState(false);
  const go = (name, extra = {}) => { setScreen({ name, ...extra }); window.scrollTo?.(0, 0); };
  const strategy = useMemo(() => strategyFor(company, services.length ? services : ["Load and haul", "Earthmoving", "Plant hire"]), [company, services.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  const ownDrafts = s.drafts.filter((d) => !d.sample).length;
  const canCreate = entitled || ownDrafts < 1;
  const tab = SUB[screen.name] || screen.name;
  const ctx = { s, save, setDraft, addDrafts, go, company, me, strategy, entitled, canCreate, askUnlock: () => setUnlock(true) };
  const cur = screen.id && s.drafts.find((d) => d.id === screen.id);
  return (
    <div className="big-kit" style={{ padding: "20px 24px 40px", boxSizing: "border-box", maxWidth: 1240, display: "grid", gap: 22, fontFamily: FONT.body, color: INK.body, ...TYPE.body }}>
      <style>{KIT_CSS}</style><VisStyle />
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", borderBottom: `1px solid ${INK.line}` }}>
        <nav aria-label="Marketing Studio" style={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          {TABS.map(([k, l]) => <button key={k} type="button" aria-current={tab === k ? "page" : undefined} onClick={() => go(k)} style={{ ...ui.quiet, padding: 12, fontSize: 15, color: tab === k ? INK.ink : INK.muted, borderBottom: `3px solid ${tab === k ? BRAND.oldCopper : "transparent"}`, borderRadius: 0 }}>{l}</button>)}
        </nav>
        {!entitled && <button type="button" onClick={() => setUnlock(true)} style={ui.primary}>Add Marketing Studio</button>}
      </header>
      {screen.name === "overview" && <Overview ctx={ctx} />}
      {screen.name === "strategy" && <Strategy ctx={ctx} />}
      {screen.name === "create" && <Create ctx={ctx} />}
      {screen.name === "session" && <Session ctx={ctx} format={screen.format} idea={screen.idea} />}
      {screen.name === "editor" && cur && <Editor ctx={ctx} d={cur} />}
      {screen.name === "repurpose" && cur && <Repurpose ctx={ctx} d={cur} />}
      {screen.name === "video" && <VideoStudio company={company} me={me} draft={cur} back={() => go("create")} />}
      {screen.name === "campaigns" && <Campaigns ctx={ctx} />}
      {screen.name === "planner" && <Planner ctx={ctx} />}
      {screen.name === "insights" && <Insights ctx={ctx} />}
      {unlock && <UnlockSheet moduleId="marketing" title="Your marketing department, built on BIG" line="Strategy, brand, content in every format, campaigns, a planner and results. Your first draft is free so you can see the quality first." back={window.location.pathname} onClose={() => setUnlock(false)} />}
    </div>
  );
}

// ---------- Overview ----------
function Overview({ ctx }) {
  const { s, go, company, me } = ctx;
  const [idea, setIdea] = useState("");
  const waiting = s.drafts.filter((d) => d.status === "review").length;
  const scheduled = s.drafts.filter((d) => stageOf(d) === "scheduled").length;
  const recent = [...s.drafts].filter((d) => !d.publishedUrl).sort((a, b) => new Date(b.edited) - new Date(a.edited)).slice(0, 3);
  const opps = [
    ["Safety milestone", ACCENTS.teal, "412 days without a lost-time injury", "Your safety register shows a milestone worth sharing. Confirm the date, then tell the story.", "Tell this story", "Show mine managers what our safety record says about how we run."],
    ["Capability", ACCENTS.violet, "Show your fleet", "Turn your asset register into a short carousel for procurement teams.", "Create a carousel", "Our fleet, explained for procurement teams."],
    ["Event", ACCENTS.copper, "Highveld procurement open day", "If you go, book meetings before, and post afterwards.", "Build an event campaign", "Meet us at the Highveld procurement open day."],
    ["From Market Pulse", ACCENTS.petrol, "Mines tightening contractor safety audits", "A topic in your news this week. Add your view; we link the source.", "Explore angles", "What tighter contractor safety audits mean for mines."],
  ];
  const art = ["shield", "haul", "calendar", "network"];
  return (
    <section style={{ display: "grid", gap: 24 }}>
      <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ flex: "999 1 460px", minWidth: 0, display: "grid", gap: 16 }}>
          <div style={{ display: "grid", gap: 6 }}>
            <h1 style={{ ...TYPE.display, fontSize: 42, margin: 0, color: INK.ink }}>Let's get your business noticed.</h1>
            <p style={{ margin: 0, fontSize: 17 }}>Your marketing department: strategy, brand, content, campaigns and results, built on what BIG already knows about {company}.</p>
          </div>
          <Card style={{ padding: 22 }}>
            <label htmlFor="ms-idea" style={{ fontSize: 18, fontWeight: 600, color: INK.ink }}>What do you want to create today?</label>
            <textarea id="ms-idea" rows={2} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="For example: show mine managers that our safety record says something about how we run" style={{ ...ui.field, fontSize: 15, resize: "vertical" }} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button type="button" style={ui.primary} disabled={!idea.trim()} onClick={() => go("session", { idea, format: "article" })}>Explore my idea</button>
              <span style={{ ...TYPE.small, color: INK.muted }}>or start from a format:</span>
              {[["article", "Article"], ["linkedin", "Social post"], ["email", "Email"], ["collateral", "Sales collateral"], ["graphic", "Graphic"]].map(([f, l]) => <button key={f} type="button" style={{ ...ui.button, fontWeight: 500 }} onClick={() => go("session", { format: f, idea: idea || "" })}>{l}</button>)}
              <button type="button" style={{ ...ui.button, fontWeight: 500 }} onClick={() => go("video")}>Video</button>
            </div>
          </Card>
        </div>
        <div aria-label="Examples of what Marketing Studio makes" style={{ flex: "1 1 360px", position: "relative", height: 360, minWidth: 300, maxWidth: 460 }}>
          <MilestoneTile company={company} size={190} style={{ position: "absolute", left: 0, top: 0, transform: "rotate(-3deg)", boxShadow: "0 18px 40px rgba(32,59,74,0.25)" }} />
          <div style={{ position: "absolute", right: 0, top: 36, width: "min(210px, 50%)", transform: "rotate(2deg)", ...ui.card, boxShadow: "0 14px 34px rgba(55,44,39,0.14)", overflow: "hidden" }}>
            <VideoThumb height={118} style={{ borderRadius: 0 }} />
            <div style={{ padding: "10px 12px", ...TYPE.small }}><strong style={{ color: INK.ink }}>What does a safety record really tell you?</strong><br />45-second video</div>
          </div>
          <div style={{ position: "absolute", left: 40, bottom: 0, width: "min(280px, calc(100% - 40px))", boxSizing: "border-box", ...ui.card, boxShadow: "0 14px 34px rgba(55,44,39,0.14)", padding: 12, display: "flex", gap: 10, alignItems: "center" }}>
            <Avatar name={me} /><span style={TYPE.small}><strong style={{ color: INK.ink }}>{me}</strong> on LinkedIn<br />Safety is not a compliance metric.</span>
          </div>
          <span style={{ position: "absolute", right: 6, bottom: 92 }}><Tag tone="warn">Samples</Tag></span>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
        <section style={{ background: BRAND.birch, color: BRAND.merino, borderRadius: 16, padding: 24, display: "grid", gap: 10, position: "relative", overflow: "hidden" }}>
          <svg aria-hidden="true" viewBox="0 0 200 200" style={{ position: "absolute", right: -50, top: -50, width: 210, opacity: 0.16 }}>{[90, 60, 30].map((r) => <circle key={r} cx="100" cy="100" r={r} fill="none" stroke={BRAND.earth} strokeWidth="2" />)}<circle cx="100" cy="100" r="8" fill={BRAND.earth} /></svg>
          <span style={{ ...TYPE.small, color: BRAND.greyGoose }}>Your AI marketing strategist</span>
          <p style={{ margin: 0, fontSize: 17, color: "#FFFFFF", position: "relative" }}>Run a credibility-led campaign for mine procurement teams. Your safety record and your fleet are your strongest proof, and both are on file.</p>
          <button type="button" onClick={() => go("strategy")} style={{ ...ui.button, justifySelf: "start", background: BRAND.merino, borderColor: BRAND.merino, color: BRAND.birch }}>See the plan</button>
        </section>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
          {[[<Ring key="r" value={s.approvedParts.length} total={6} size={46} />, "parts of your plan approved", "strategy"], [s.campaigns.length, "campaign running", "campaigns"], [waiting, "waiting for approval", "planner"], [scheduled, "scheduled", "planner"]].map(([n, l, to]) => (
            <button key={l} type="button" className="big-lift" onClick={() => go(to)} style={{ ...ui.card, textAlign: "left", cursor: "pointer", fontFamily: FONT.body, padding: 16, display: "grid", gap: 4 }}>
              <span style={{ fontSize: 28, fontWeight: 700, color: INK.ink, lineHeight: 1.1 }}>{n}</span><span style={{ ...TYPE.small }}>{l}</span>
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: "grid", gap: 10 }}>
        <H2 aside={<span style={{ ...TYPE.small, color: INK.muted }}>From your records and BIG. You decide what is shared.</span>}>Worth telling people this week</H2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 14 }}>
          {opps.map(([kind, colour, title, text, cta, seedIdea], i) => (
            <article key={title} className="big-lift" style={{ ...ui.card, padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
              <div aria-hidden="true" style={{ height: 120, background: tint(colour, 0.13), display: "flex", alignItems: "center", justifyContent: "center", padding: 12, boxSizing: "border-box" }}>
                {art[i] === "shield" ? <svg viewBox="0 0 100 100" width="92" height="92"><path d="M50 8 L84 20 V48 C84 70 68 84 50 92 C32 84 16 70 16 48 V20 Z" fill="#203B4A" /><polyline points="34,50 46,62 68,38" fill="none" stroke="#C9A27A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg> : <div style={{ width: 190, height: 96 }}><Scene kind={art[i]} accent={colour} /></div>}
              </div>
              <div style={{ padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: colour }}>{kind}</span>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: INK.ink }}>{title}</h3>
                <p style={{ margin: 0, ...TYPE.small, flex: 1 }}>{text}</p>
                <button type="button" style={{ ...ui.button, alignSelf: "flex-start", marginTop: 4 }} onClick={() => go("session", { idea: seedIdea, format: i === 1 ? "carousel" : "article" })}>{cta}</button>
              </div>
            </article>
          ))}
        </div>
      </div>
      {recent.length > 0 && (
        <div style={{ display: "grid", gap: 10 }}>
          <H2>Continue where you left off</H2>
          <div style={{ ...ui.card, display: "grid" }}>
            {recent.map((d) => { const claims = blocking(checkClaims(`${d.title}\n${d.body || ""}\n${(d.slides || []).join("\n")}`, s)); return (
              <button key={d.id} type="button" onClick={() => go(d.format === "video" ? "video" : "editor", { id: d.id })} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 14, alignItems: "center", padding: "12px 16px", borderBottom: `1px solid ${INK.line}`, flexWrap: "wrap" }}>
                <Thumb d={d} />
                <span style={{ flex: "999 1 260px", minWidth: 0 }}><strong style={{ color: INK.ink }}>{d.title}</strong><br /><span style={TYPE.small}>{FORMATS[d.format]?.[0]}, edited {short(d.edited)}{d.sample ? " · sample" : ""}</span></span>
                {d.status === "review" ? <Tag tone="info">Waiting for approval</Tag> : claims.length ? <Tag tone="warn">{claims.length} claim{claims.length === 1 ? "" : "s"} to check</Tag> : d.status === "idea" ? <Tag>Idea</Tag> : <Tag tone="good">Ready for approval</Tag>}
              </button>
            ); })}
          </div>
        </div>
      )}
    </section>
  );
}

function Thumb({ d, size = 64 }) {
  const [, c] = FORMATS[d.format] || ["", INK.muted];
  return (
    <span aria-hidden="true" style={{ width: size, height: size * 0.66, borderRadius: 8, background: d.format === "video" ? "#DCE6EA" : d.format === "carousel" || d.format === "graphic" ? "#203B4A" : tint(c, 0.14), display: "grid", placeItems: "center", flexShrink: 0, overflow: "hidden", padding: d.format === "video" ? 4 : 0, boxSizing: "border-box" }}>
      {d.format === "video" ? <Scene kind="haul" accent="#C9A27A" /> : d.format === "carousel" || d.format === "graphic" ? <span style={{ color: "#C9A27A", fontWeight: 700, fontSize: 12 }}>{(d.slides || []).length || 1} slides</span> : <span style={{ fontSize: 11, fontWeight: 700, color: c }}>{{ linkedin: "Post", newsletter: "News", collateral: "Pack" }[d.format] || FORMATS[d.format]?.[0]}</span>}
    </span>
  );
}

// ---------- Strategy and brand ----------
function Strategy({ ctx }) {
  const { s, save, strategy, company, me } = ctx;
  const ok = (k) => s.approvedParts.includes(k);
  const toggle = (k) => save({ approvedParts: ok(k) ? s.approvedParts.filter((x) => x !== k) : [...s.approvedParts, k] });
  const Approve = ({ k }) => <button type="button" aria-pressed={ok(k)} onClick={() => toggle(k)} style={{ ...ui.button, padding: "6px 12px", fontSize: 13, ...(ok(k) ? { background: STATUS.goodSoft, borderColor: STATUS.goodSoft, color: STATUS.good } : {}) }}>{ok(k) ? "Approved" : "Approve"}</button>;
  return (
    <section style={{ display: "grid", gap: 20 }}>
      <PageHero title="Become a preferred mining services partner." kind="growth" line={`Your marketing plan, drafted from ${company}'s profile, services and Growth Suite. Change anything, and approve it when it sounds like you.`}
        stats={[{ n: `${s.approvedParts.length}/6`, label: "parts approved" }, { n: strategy.channels.filter((c) => c[1] === "High").length, label: "priority channels" }, { n: strategy.plan.length, label: "actions in 90 days" }]}>
        <a href="/my-documents" style={{ ...ui.button, background: "transparent", color: "#FFFFFF", borderColor: "rgba(255,255,255,0.45)" }}>Add your existing strategy or brand guide</a>
      </PageHero>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        <Card><H2 aside={<Approve k="objective" />}>Commercial objective</H2><div style={{ display: "flex", gap: 14, alignItems: "center" }}><div aria-hidden="true" style={{ width: 90, height: 60, flexShrink: 0 }}><Scene kind="growth" /></div><div><strong style={{ fontSize: 17, color: INK.ink }}>{strategy.objective}</strong><br /><span style={TYPE.small}>{strategy.job}</span></div></div></Card>
        <Card><H2 aside={<Approve k="positioning" />}>Positioning</H2><div style={{ display: "flex", gap: 14, alignItems: "center" }}><div aria-hidden="true" style={{ width: 90, height: 60, flexShrink: 0 }}><Scene kind="ppe" /></div><div><strong style={{ fontSize: 17, color: INK.ink }}>{strategy.positioning}</strong><br /><span style={TYPE.small}>{strategy.positioningWhy}</span></div></div></Card>
      </div>
      <Card>
        <H2 aside={<Approve k="audiences" />}>Who you are talking to</H2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
          {strategy.audiences.map(([n, w], i) => <div key={n} style={{ background: INK.canvas, borderRadius: 12, padding: 14, display: "flex", gap: 12, alignItems: "flex-start" }}><Avatar name={n} bg={AUD_COLOURS[i]} size={44} /><span style={TYPE.small}><strong style={{ color: INK.ink, fontSize: 14 }}>{n}</strong><br />{w}</span></div>)}
        </div>
      </Card>
      <Card>
        <H2 aside={<Approve k="channels" />}>Where to show up</H2>
        <div style={{ display: "grid", gap: 10 }}>
          {strategy.channels.map(([n, p, why]) => (
            <div key={n} style={{ display: "grid", gridTemplateColumns: "150px 150px minmax(0, 1fr)", gap: 14, alignItems: "center", ...TYPE.small }} className="ms-chan">
              <strong style={{ color: INK.ink, fontSize: 14 }}>{n}</strong>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}><span aria-hidden="true" style={{ width: 80, height: 8, background: INK.line, borderRadius: 4 }}><span style={{ display: "block", width: PRIO[p][1], height: 8, background: PRIO[p][0], borderRadius: 4 }} /></span><strong style={{ color: PRIO[p][0] }}>{p}</strong></span>
              <span>{why}</span>
            </div>
          ))}
        </div>
        <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>A judgement from your audiences and sector, not a measured score. Insights shows what works once your channels are connected.</span>
      </Card>
      <Card>
        <H2 aside={<Approve k="pillars" />}>Content pillars</H2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
          {strategy.pillars.map(([n, w], i) => <div key={n} style={{ borderTop: `4px solid ${PILLAR_COLOURS[i]}`, background: tint(PILLAR_COLOURS[i], 0.06), borderRadius: "0 0 10px 10px", padding: 14, ...TYPE.small }}><div aria-hidden="true" style={{ width: 70, height: 36, marginBottom: 6 }}><Scene kind={["ppe", "haul", "people", "learn"][i]} accent={PILLAR_COLOURS[i]} /></div><strong style={{ color: INK.ink, fontSize: 14 }}>{n}</strong><br />{w}</div>)}
        </div>
      </Card>
      <Card>
        <H2 aside={<span style={{ display: "flex", gap: 8 }}><Approve k="plan" /><button type="button" style={ui.primary} disabled={s.mosQueued} onClick={() => save({ mosQueued: true })}>{s.mosQueued ? "Queued for your MOS" : `Send ${strategy.plan.length} actions to my MOS`}</button></span>}>90-day plan</H2>
        <div style={{ display: "grid", gap: 8 }}>
          {strategy.plan.map(([t, who, days], i) => (
            <div key={t} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", padding: "8px 0", borderBottom: `1px solid ${INK.line}` }}>
              <DateTile iso={daysFromNow(days)} style={{ boxShadow: "none", border: `1px solid ${INK.line}` }} />
              <span style={{ flex: "999 1 260px", color: INK.ink }}>{t}</span>
              <span style={{ display: "flex", gap: 8, alignItems: "center", ...TYPE.small }}><Avatar name={who === "Owner" ? me : who} bg={AUD_COLOURS[i % 4]} size={28} />{who === "Owner" ? me : who}</span>
            </div>
          ))}
        </div>
        {s.mosQueued && <span role="status" style={{ ...TYPE.small, color: STATUS.good, fontWeight: 600 }}>Queued with owners and dates. They go onto your MOS action list when this is connected in the backend round.</span>}
      </Card>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        <Card>
          <H2>Your brand</H2>
          <div data-picture-slot="contain" style={{ height: 80, background: INK.canvas, borderRadius: 10, display: "grid", placeItems: "center", ...TYPE.small, color: INK.muted }}>Your logo, from First Impressions</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", ...TYPE.small }}>{["#203B4A", "#C9A27A", "#2B2B2B", "#F5F2EC"].map((c) => <span key={c} title={c} style={{ width: 30, height: 30, borderRadius: 8, background: c, border: `1px solid ${INK.line}` }} />)}<span>Sample brand colours, used only in your graphics</span></div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{strategy.voice.traits.map((t) => <Tag key={t}>{t}</Tag>)}</div>
        </Card>
        <Card>
          <H2>Voices</H2>
          {[[company, `Plain, confident, evidence first. Avoid: ${strategy.voice.avoid.join(", ")}.`], [`${me}, founder`, "Direct and a little provocative. Short sentences."]].map(([n, w]) => <div key={n} style={{ display: "flex", gap: 12, background: INK.canvas, borderRadius: 10, padding: 12, ...TYPE.small }}><Avatar name={n} size={36} /><span><strong style={{ color: INK.ink }}>{n}</strong><br />{w}</span></div>)}
          <label style={{ display: "flex", gap: 10, alignItems: "flex-start", ...TYPE.small }}><input type="checkbox" checked={s.solo} onChange={(e) => save({ solo: e.target.checked })} style={{ marginTop: 3 }} /><span><strong style={{ color: INK.ink }}>We're a one-person business.</strong> You can approve your own work after the "check before publishing" list. Otherwise someone other than the writer approves.</span></label>
        </Card>
      </div>
      <style>{"@media (max-width: 700px) { .ms-chan { grid-template-columns: 1fr !important; gap: 4px !important; } }"}</style>
    </section>
  );
}

// ---------- Create ----------
const STUDIOS = [
  ["article", "Articles and thought leadership", "Website and LinkedIn articles, opinion pieces", "#E3F1F4"],
  ["linkedin", "Social posts", "LinkedIn, Instagram, Facebook, WhatsApp, each in its own shape", "#F3E9F1"],
  ["email", "Emails and newsletters", "Customer outreach, announcements, follow-ups", "#EEF3E6"],
  ["collateral", "Sales collateral", "Capability statements, service pages, website copy", "#F6EDE4"],
  ["carousel", "Graphics and carousels", "Milestones, carousels and infographics in your colours", "#EEEDF6"],
  ["video", "Video", "Scripts, storyboards, production pack, teleprompter", "#FBEFE6"],
];
function StudioPreview({ f, company }) {
  if (f === "article") return <div style={{ width: 180 }}><ArticleCover company={company} title="Safety is a commercial signal" height={110} /></div>;
  if (f === "linkedin") return <div style={{ width: 160, ...ui.card, padding: 10, display: "grid", gap: 6, boxShadow: "0 8px 20px rgba(0,0,0,0.08)" }}><div style={{ display: "flex", gap: 6, alignItems: "center" }}><Avatar name="J K" size={20} /><span style={{ height: 6, width: 60, background: INK.ink, borderRadius: 3 }} /></div><span style={{ height: 5, background: INK.line, borderRadius: 3 }} /><span style={{ height: 5, width: "70%", background: INK.line, borderRadius: 3 }} /><MilestoneTile company={company} size={70} style={{ borderRadius: 6, width: "100%", padding: 6 }} /></div>;
  if (f === "email") return <div style={{ width: 180 }}><NewsletterHead company={company} subject="Beyond compliance" /></div>;
  if (f === "collateral") return <div style={{ display: "flex", gap: 6 }}><div style={{ width: 82, height: 112, background: "#203B4A", borderRadius: 4, padding: 8, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 4 }}><span style={{ height: 5, background: "#C9A27A", borderRadius: 3 }} /><span style={{ height: 4, width: "60%", background: "#F5F2EC", borderRadius: 2 }} /></div><div style={{ width: 82, height: 112, background: "#FFFFFF", borderRadius: 4, padding: 8, boxSizing: "border-box", display: "grid", gap: 5, alignContent: "start", boxShadow: "0 8px 20px rgba(0,0,0,0.08)" }}><span style={{ height: 5, width: "70%", background: INK.ink, borderRadius: 3 }} />{[1, 2, 3].map((i) => <span key={i} style={{ height: 4, background: INK.line, borderRadius: 2 }} />)}<div style={{ height: 44, marginTop: 4 }}><Scene kind="haul" accent="#C9A27A" /></div></div></div>;
  if (f === "carousel") return <Slides slides={["412", "Fleet", "People"]} size={74} />;
  return <div style={{ width: 180, ...ui.card, overflow: "hidden" }}><VideoThumb height={100} style={{ borderRadius: 0 }} /></div>;
}
function Create({ ctx }) {
  const { go, company, canCreate, askUnlock } = ctx;
  return (
    <section style={{ display: "grid", gap: 18 }}>
      <h1 style={{ ...TYPE.h1, fontSize: 32, margin: 0, color: INK.ink }}>What story do you want to tell?</h1>
      {!canCreate && <EmptyArt kind="document" title="Marketing Studio comes with Growth Suite" line="Or add it to your plan. Your first draft was free; add the studio to keep creating."><button type="button" style={ui.primary} onClick={askUnlock}>Add Marketing Studio</button></EmptyArt>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
        {STUDIOS.map(([f, n, w, bg]) => (
          <button key={f} type="button" className="big-lift" disabled={!canCreate && f !== "video"} onClick={() => (f === "video" ? go("video") : go("session", { format: f, idea: "" }))} style={{ ...ui.card, padding: 0, overflow: "hidden", textAlign: "left", cursor: "pointer", fontFamily: FONT.body, display: "flex", flexDirection: "column", opacity: !canCreate && f !== "video" ? 0.55 : 1 }}>
            <span aria-hidden="true" style={{ height: 160, background: bg, display: "flex", alignItems: "center", justifyContent: "center" }}><StudioPreview f={f} company={company} /></span>
            <span style={{ padding: "14px 18px 18px", display: "grid", gap: 2 }}><strong style={{ fontSize: 17, color: INK.ink }}>{n}</strong><span style={{ ...TYPE.small, color: INK.body }}>{w}</span></span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Session({ ctx, format = "article", idea: start = "" }) {
  const { s, go, addDrafts, company, me, canCreate, askUnlock } = ctx;
  const [idea, setIdea] = useState(start);
  const [pick, setPick] = useState(0);
  const [voice, setVoice] = useState(`${me}, founder`);
  const [proof, setProof] = useState(["safety"]);
  const angles = anglesFor(idea || "safety");
  const make = () => {
    if (!canCreate) { askUnlock(); return; }
    const a = draftArticle({ title: angles[pick][0], idea, company, author: voice.split(",")[0], proof });
    const id = `d${Date.now()}`;
    const base = { id, by: me, status: "draft", edited: new Date().toISOString(), log: ["Drafted from your idea"] };
    if (format === "carousel" || format === "graphic") addDrafts([{ ...base, format: "carousel", title: a.title, slides: repurpose(a, company).carousel }]);
    else if (format === "linkedin") addDrafts([{ ...base, format: "linkedin", title: a.title, body: repurpose(a, company).linkedin }]);
    else if (format === "email") addDrafts([{ ...base, format: "email", title: `About ${company}`, body: `Subject: ${a.title}\n\nGood day,\n\n${a.body.split("\n\n").slice(0, 2).join("\n\n")}\n\nCould we have 20 minutes to show you how we work?\n\nKind regards,\n${me}` }]);
    else addDrafts([{ ...base, format: format === "collateral" ? "collateral" : "article", title: a.title, body: a.body, byline: a.byline }]);
    go("editor", { id });
  };
  return (
    <section style={{ display: "grid", gap: 18, maxWidth: 940 }}>
      <button type="button" style={{ ...ui.quiet, justifySelf: "start" }} onClick={() => go("create")}>Back to Create</button>
      <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Let's find your angle</h1>
      <label style={{ ...ui.label, fontSize: 14 }}>Your idea<textarea rows={2} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="What do you want people to know?" style={{ ...ui.field, fontSize: 15 }} /></label>
      {SAFETY_HINT(idea) && <div style={{ background: BRAND.birch, color: "#FFFFFF", borderRadius: 14, padding: 20, fontSize: 16, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}><div aria-hidden="true" style={{ width: 90, height: 60 }}><Scene kind="ppe" tone="dark" /></div><span style={{ flex: "1 1 320px" }}>Rather than another article on why safety matters, you could argue that a contractor's safety record shows how well it runs its operation, which is what procurement teams really need to know.</span></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
        <label style={ui.label}>Who is it for?<select style={ui.field}><option>Mine managers and procurement heads</option><option>Supplier development teams</option><option>Operations executives</option></select></label>
        <label style={ui.label}>Whose voice?<select style={ui.field} value={voice} onChange={(e) => setVoice(e.target.value)}><option>{`${me}, founder`}</option><option>{company}</option></select></label>
      </div>
      <div style={{ display: "grid", gap: 10 }} role="radiogroup" aria-label="Pick an angle">
        <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Pick an angle</h2>
        {angles.map(([t, k], i) => <button key={t} type="button" role="radio" aria-checked={pick === i} onClick={() => setPick(i)} className="big-lift" style={{ ...ui.card, textAlign: "left", cursor: "pointer", fontFamily: FONT.body, padding: "14px 18px", display: "flex", gap: 14, alignItems: "center", border: pick === i ? `2px solid ${BRAND.oldCopper}` : `1px solid ${INK.line}` }}><span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid ${pick === i ? BRAND.oldCopper : INK.line}`, display: "grid", placeItems: "center", flexShrink: 0 }}>{pick === i && <span style={{ width: 10, height: 10, borderRadius: "50%", background: BRAND.oldCopper }} />}</span><span><strong style={{ fontSize: 16, color: INK.ink }}>{t}</strong><br /><span style={{ ...TYPE.small, color: INK.muted }}>{k}</span></span></button>)}
      </div>
      <Card>
        <H2>Proof you could use</H2>
        {FACTS.filter((f) => ["safety", "avail", "fleet", "bbbee"].includes(f.id)).map((f) => {
          const locked = f.kind === "growth" && !f.released && !s.released.includes(f.id);
          return (
            <label key={f.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", ...TYPE.small }}>
              <input type="checkbox" disabled={locked} checked={proof.includes(f.id)} onChange={(e) => setProof(e.target.checked ? [...proof, f.id] : proof.filter((x) => x !== f.id))} style={{ marginTop: 4 }} />
              <span><strong style={{ color: INK.ink, fontSize: 14 }}>{f.text}</strong><br />{EVIDENCE_KINDS[f.kind]}: {f.source}. {locked ? "Private until released." : f.note || ""}</span>
              {locked && <button type="button" style={{ ...ui.quiet, fontSize: 13, marginLeft: "auto" }} onClick={() => ctx.save({ released: [...s.released, f.id] })}>Release this figure</button>}
            </label>
          );
        })}
      </Card>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><button type="button" style={ui.primary} onClick={make}>Develop my {FORMATS[format]?.[0].toLowerCase() || "draft"}</button>{!ctx.entitled && <span style={{ ...TYPE.small, color: INK.muted, alignSelf: "center" }}>Your first draft is free.</span>}</div>
    </section>
  );
}
const SAFETY_HINT = (t) => /safe|injur/i.test(t || "");

// ---------- Editor, claims and approval ----------
function Editor({ ctx, d }) {
  const { s, save, setDraft, go, company, me } = ctx;
  const text = `${d.title}\n${d.body || ""}\n${(d.slides || []).join("\n")}`;
  const claims = checkClaims(text, s);
  const blocks = blocking(claims);
  const [checks, setChecks] = useState([false, false, false]);
  const locked = d.status === "approved";
  const solo = s.solo && d.by === me;
  const canApprove = d.status === "review" && !blocks.length && (d.by !== me || (solo && checks.every(Boolean)));
  const edit = (patch) => setDraft(d.id, { ...patch, status: d.status === "approved" || d.status === "review" ? "draft" : d.status === "idea" ? "draft" : d.status }, d.status === "approved" ? "Edited after approval: needs approval again" : undefined);
  const removeClaim = (c) => {
    const re = c.fact?.match;
    if (!re) return;
    const body = (d.body || "").split(/\n\n+/).map((p) => p.split(/(?<=[.!?])\s+/).filter((x) => !re.test(x)).join(" ")).filter(Boolean).join("\n\n");
    edit({ body, slides: d.slides?.filter((x) => !re.test(x)) });
  };
  const fix = (c) => {
    if (c.verdict === "review") save({ confirmed: [...s.confirmed, c.id] });
    if (c.verdict === "private") save({ released: [...s.released, c.id] });
  };
  const status = d.publishedUrl ? ["Published", "good"] : { idea: ["Idea", "muted"], draft: ["Draft", "muted"], review: ["Waiting for approval", "info"], approved: ["Approved", "good"] }[d.status];
  return (
    <section style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" style={ui.quiet} onClick={() => go("create")}>Back to Create</button>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <Tag tone={status[1]}>{status[0]}</Tag>{d.sample && <Tag tone="warn">Sample draft</Tag>}
          {d.format === "article" && <button type="button" style={ui.button} onClick={() => go("repurpose", { id: d.id })}>Turn into posts and video</button>}
          {(d.status === "draft" || d.status === "idea") && <button type="button" style={ui.primary} disabled={blocks.length > 0} onClick={() => setDraft(d.id, { status: "review", sentAt: new Date().toISOString() }, solo ? "Sent for self-check" : "Sent for approval")}>{blocks.length ? `Resolve ${blocks.length} claim${blocks.length === 1 ? "" : "s"} to send` : "Send for approval"}</button>}
        </div>
      </div>
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "flex-start" }}>
        <article style={{ flex: "999 1 560px", minWidth: 0, ...ui.card, padding: 26, display: "grid", gap: 14 }}>
          {d.format === "article" || d.format === "collateral" ? <ArticleCover company={company} title={d.title.split(".")[0]} /> : d.format === "carousel" ? <Slides slides={d.slides || []} size={130} /> : d.format === "linkedin" ? <div style={{ display: "flex", gap: 10, alignItems: "center" }}><Avatar name={me} /><span style={TYPE.small}><strong style={{ color: INK.ink }}>{me}</strong><br />{company}</span></div> : d.format === "email" ? <NewsletterHead company={company} subject={d.title} /> : null}
          <label style={{ ...ui.label, fontWeight: 500, color: INK.muted }}>Title<input value={d.title} disabled={locked} onChange={(e) => edit({ title: e.target.value })} style={{ ...ui.field, fontSize: 22, fontWeight: 600, color: INK.ink, border: "none", padding: "4px 0" }} /></label>
          {d.byline && <span style={{ ...TYPE.small, color: INK.muted, marginTop: -8 }}>{d.byline}</span>}
          {d.slides ? (
            <div style={{ display: "grid", gap: 8 }}>{d.slides.map((t, i) => <label key={i} style={{ ...ui.label, fontWeight: 500, color: INK.muted }}>Slide {i + 1}<input value={t} disabled={locked} onChange={(e) => edit({ slides: d.slides.map((x, j) => (j === i ? e.target.value : x)) })} style={ui.field} /></label>)}</div>
          ) : (
            <label style={{ ...ui.label, fontWeight: 500, color: INK.muted }}>Text<textarea rows={14} value={d.body || ""} disabled={locked} onChange={(e) => edit({ body: e.target.value })} style={{ ...ui.field, fontSize: 15, lineHeight: 1.65, resize: "vertical" }} /></label>
          )}
          {locked && <span style={{ ...TYPE.small, color: INK.muted }}>Approved text is locked. <button type="button" style={{ ...ui.quiet, fontSize: 13 }} onClick={() => setDraft(d.id, { status: "draft" }, "Reopened for changes")}>Reopen for changes</button> (it will need approval again).</span>}
        </article>
        <aside style={{ flex: "1 1 320px", minWidth: 0, display: "grid", gap: 14 }}>
          <Card>
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              <Ring value={claims.length - blocks.length} total={Math.max(1, claims.length)} size={58} colour={blocks.length ? STATUS.warn : STATUS.good} label={`${claims.length - blocks.length} of ${claims.length} claims supported`} centre={claims.length ? undefined : "0"} />
              <div><h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Claims and evidence</h2><span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>Opinions need no proof. Facts do.</span></div>
            </div>
            {claims.length === 0 && <span style={TYPE.small}>No factual claims found. Opinion pieces can go straight to approval.</span>}
            {claims.map((c) => { const [w, t] = VERDICT[c.verdict]; return (
              <div key={c.id} style={{ display: "grid", gap: 4, borderTop: `1px solid ${INK.line}`, paddingTop: 10 }}>
                <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong style={{ color: INK.ink, fontSize: 14 }}>{c.text}</strong><Tag tone={t}>{w}</Tag></span>
                <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{c.source}{c.note && c.verdict !== "supported" ? `. ${c.note}` : ""}</span>
                {!locked && c.verdict !== "supported" && (
                  <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {c.verdict === "review" && <button type="button" style={{ ...ui.button, padding: "6px 10px", fontSize: 13 }} onClick={() => fix(c)}>I've checked it</button>}
                    {c.verdict === "private" && <button type="button" style={{ ...ui.button, padding: "6px 10px", fontSize: 13 }} onClick={() => fix(c)}>Release this figure</button>}
                    {(c.verdict === "unsupported" || c.verdict === "expired") && c.fact && <a href="/my-documents" style={{ ...ui.button, padding: "6px 10px", fontSize: 13 }}>{c.verdict === "expired" ? "Update in My Documents" : "Upload evidence"}</a>}
                    {c.fact && <button type="button" style={{ ...ui.button, padding: "6px 10px", fontSize: 13 }} onClick={() => removeClaim(c)}>Remove this claim</button>}
                  </span>
                )}
              </div>
            ); })}
          </Card>
          {!locked && d.body != null && (
            <Card>
              <H2>Editor tools</H2>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button type="button" style={{ ...ui.button, fontWeight: 500 }} onClick={() => edit({ body: `${(d.body || "").trim()}\n\nPlanning your next contract? Let's talk about what you need.` })}>Add a call to action</button>
                <button type="button" style={{ ...ui.button, fontWeight: 500 }} onClick={() => { const opts = anglesFor(d.title).map((a) => a[0]); edit({ title: opts[(opts.indexOf(d.title) + 1) % opts.length] }); }}>Try another title</button>
              </div>
              <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>Strengthen, challenge my argument and "sound like me" switch on when the AI writer is connected.</span>
            </Card>
          )}
          {d.status === "review" && (
            <Card style={{ borderTop: `4px solid ${STATUS.info}` }}>
              <H2>Approval</H2>
              {d.by !== me ? <span style={TYPE.small}>Written by {d.by}. You can approve it.</span>
                : solo ? (
                  <div style={{ display: "grid", gap: 6, ...TYPE.small }}>
                    <span>Check before publishing:</span>
                    {["Every fact is true and current", "Nothing private or confidential is shared", "It sounds like us, and the tone is right"].map((t, i) => <label key={t} style={{ display: "flex", gap: 8 }}><input type="checkbox" checked={checks[i]} onChange={(e) => setChecks(checks.map((x, j) => (j === i ? e.target.checked : x)))} />{t}</label>)}
                  </div>
                ) : <span style={TYPE.small}>Waiting for someone other than you to approve. They see it in their Planner. One-person business? Say so in Strategy and brand.</span>}
              <button type="button" style={ui.primary} disabled={!canApprove} onClick={() => setDraft(d.id, { status: "approved", approver: d.by === me ? `${me} (self-checked)` : me, approvedAt: new Date().toISOString() }, d.by === me ? "Self-checked and approved" : `Approved by ${me}`)}>Approve</button>
            </Card>
          )}
          {d.status === "approved" && <Publish d={d} setDraft={setDraft} />}
          <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>{(d.log || []).join(" · ")}</span>
        </aside>
      </div>
    </section>
  );
}

// The SME's own page, from Contact Details in the Universal Profile (14 Dec 2026).
const pageUrl = (v, base) => {
  const t = String(v || "").trim();
  if (!t) return base;
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[\w.-]+\.[a-z]{2,}/i.test(t)) return `https://${t}`;
  return `${base}/${t.replace(/^@/, "")}`;
};

function Publish({ d, setDraft }) {
  const sme = useSme();
  const socials = sme.profile?.contactDetails || {};
  const [url, setUrl] = useState("");
  const [when, setWhen] = useState(d.scheduledFor ? d.scheduledFor.slice(0, 10) : "");
  const ok = linkOk(d.format, url);
  if (d.publishedUrl) return <Card style={{ borderTop: `4px solid ${STATUS.good}` }}><H2>Published</H2><span style={TYPE.small}>Live link confirmed: <a href={d.publishedUrl} target="_blank" rel="noopener noreferrer">{d.publishedUrl}</a></span></Card>;
  return (
    <Card style={{ borderTop: `4px solid ${STATUS.good}` }}>
      <H2>Publish it yourself</H2>
      <Steps steps={["copy", "post", "confirm"]} current={url ? "confirm" : "copy"} />
      <ol style={{ margin: 0, paddingLeft: 18, ...TYPE.small, display: "grid", gap: 2 }}><li>Copy the approved text</li><li>Post it on your page</li><li>Paste the link to the live post here</li></ol>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" style={ui.button} onClick={() => { try { navigator.clipboard.writeText(`${d.title}\n\n${d.body || (d.slides || []).join("\n")}`); } catch { /* clipboard unavailable */ } setDraft(d.id, {}, "Copied for posting"); }}>Copy text</button>
        <a href={pageUrl(socials.linkedin, "https://www.linkedin.com")} target="_blank" rel="noopener noreferrer" style={ui.button}>{socials.linkedin ? "Open your LinkedIn page" : "Open LinkedIn"}</a>
      </div>
      <label style={ui.label}>Link to the live post<input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.linkedin.com/posts/..." style={ui.field} /></label>
      {url && !ok && <span role="alert" style={{ ...TYPE.small, color: STATUS.bad }}>That link doesn't look like your live post. Paste the link from your page.</span>}
      <button type="button" style={ui.primary} disabled={!ok} onClick={() => setDraft(d.id, { publishedUrl: url.trim() }, "Published, link confirmed")}>Confirm it's live</button>
      <label style={{ ...ui.label, fontWeight: 500 }}>Or plan it for a date<input type="date" value={when} onChange={(e) => { setWhen(e.target.value); setDraft(d.id, { scheduledFor: e.target.value ? new Date(`${e.target.value}T09:00:00`).toISOString() : null }); }} style={ui.field} /></label>
      <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>BIG never posts for you. Direct publishing comes later, with your permission.</span>
    </Card>
  );
}

function Repurpose({ ctx, d }) {
  const { go, addDrafts, company, me, s } = ctx;
  const r = repurpose({ title: d.title, body: d.body || "" }, company);
  const made = s.drafts.filter((x) => x.parent === d.id);
  const make = () => {
    const now = new Date().toISOString(); const base = { by: me, status: "draft", edited: now, parent: d.id, log: [`Made from "${d.title}"`] };
    addDrafts([
      { ...base, id: `r${Date.now()}a`, format: "linkedin", title: `${d.title} (LinkedIn)`, body: r.linkedin },
      { ...base, id: `r${Date.now()}b`, format: "carousel", title: `${d.title} (carousel)`, slides: r.carousel },
      { ...base, id: `r${Date.now()}c`, format: "video", title: d.title, body: r.video },
      { ...base, id: `r${Date.now()}d`, format: "newsletter", title: "Beyond compliance", body: r.newsletter },
    ]);
  };
  return (
    <section style={{ display: "grid", gap: 18 }}>
      <button type="button" style={{ ...ui.quiet, justifySelf: "start" }} onClick={() => go("editor", { id: d.id })}>Back to the article</button>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>One idea, every channel</h1>
        {!made.length ? <button type="button" style={ui.primary} onClick={make}>Make these four drafts</button> : <Tag tone="good">{made.length} drafts made. Each is checked and approved on its own.</Tag>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", gap: 14 }}>
        <Card><span style={{ fontSize: 12, fontWeight: 600, color: FORMATS.linkedin[1] }}>LinkedIn post</span><div style={{ display: "flex", gap: 10, alignItems: "center" }}><Avatar name={me} /><span style={TYPE.small}><strong style={{ color: INK.ink }}>{me}</strong><br />{company}</span></div><p style={{ margin: 0, ...TYPE.small, whiteSpace: "pre-line", display: "-webkit-box", WebkitLineClamp: 6, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.linkedin}</p><MilestoneTile company={company} size={180} /></Card>
        <Card><span style={{ fontSize: 12, fontWeight: 600, color: FORMATS.carousel[1] }}>Carousel, 5 slides</span><Slides slides={r.carousel} size={118} /><span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>In your colours, 1080 by 1080.</span></Card>
        <Card><span style={{ fontSize: 12, fontWeight: 600, color: FORMATS.video[1] }}>45-second video</span><VideoThumb /><span style={TYPE.small}>{r.video.split("\n")[0]}</span><button type="button" style={{ ...ui.button, justifySelf: "start" }} onClick={() => go("video", { id: made.find((x) => x.format === "video")?.id })}>Open in Video studio</button></Card>
        <Card><span style={{ fontSize: 12, fontWeight: 600, color: FORMATS.newsletter[1] }}>Newsletter</span><NewsletterHead company={company} subject="Beyond compliance" /><span style={{ ...TYPE.small, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.newsletter.split("\n\n")[1]}</span></Card>
      </div>
      {made.length > 0 && <div style={{ ...ui.card, display: "grid" }}>{made.map((x) => <button key={x.id} type="button" onClick={() => go(x.format === "video" ? "video" : "editor", { id: x.id })} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 12, alignItems: "center", padding: "10px 16px", borderBottom: `1px solid ${INK.line}` }}><Thumb d={x} size={54} /><span style={{ flex: 1 }}>{x.title}</span><Tag>{FORMATS[x.format][0]}</Tag></button>)}</div>}
    </section>
  );
}

// ---------- Campaigns ----------
function Campaigns({ ctx }) {
  const { s, save, company, go } = ctx;
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ type: CAMPAIGN_TYPES[1], name: "" });
  const content = s.drafts.slice(0, 6);
  return (
    <section style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}><h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Campaigns</h1><button type="button" style={ui.primary} onClick={() => setAdding(!adding)}>Start a campaign</button></div>
      {adding && (
        <Card>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} role="radiogroup" aria-label="Campaign type">{CAMPAIGN_TYPES.map((t) => <button key={t} type="button" role="radio" aria-checked={f.type === t} onClick={() => setF({ ...f, type: t })} style={{ ...ui.button, ...(f.type === t ? { background: BRAND.birch, color: "#FFFFFF", borderColor: BRAND.birch } : {}) }}>{t}</button>)}</div>
          <label style={ui.label}>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="For example: Win two Mpumalanga contracts" style={ui.field} /></label>
          <button type="button" style={{ ...ui.primary, justifySelf: "start" }} disabled={!f.name.trim()} onClick={() => { save({ campaigns: [...s.campaigns, { ...SAMPLE_CAMPAIGN, id: `c${Date.now()}`, type: f.type, name: f.name.trim(), sample: false, targets: SAMPLE_CAMPAIGN.targets.map(([k]) => [k, 0]) }] }); setAdding(false); }}>Create the campaign</button>
        </Card>
      )}
      {s.campaigns.map((c) => { const max = Math.max(1, ...c.targets.map((t) => t[1])); return (
        <article key={c.id} style={{ ...ui.card, padding: 0, overflow: "hidden" }}>
          <div style={{ background: "#203B4A", color: "#FFFFFF", display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, padding: "22px 24px 0", flexWrap: "wrap" }}>
            <div style={{ paddingBottom: 22, maxWidth: 460 }}><span style={{ fontSize: 12, fontWeight: 600, color: "#C9A27A" }}>{c.type.toUpperCase()} CAMPAIGN, {c.days} DAYS · {company}</span><div style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.15, marginTop: 6 }}>{c.tagline}</div><div style={{ fontSize: 14, color: "#D3D2CE", marginTop: 4 }}>{c.name}</div></div>
            <div className="big-hero-art" style={{ width: 300, height: 140 }}><Scene kind="haul" tone="dark" accent="#C9A27A" /></div>
          </div>
          <div style={{ padding: "18px 24px 24px", display: "grid", gap: 18 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
              {c.phases.map(([p, w], i) => <div key={p} style={TYPE.small}><strong style={{ color: INK.ink }}>{p}</strong><div aria-hidden="true" style={{ height: 8, background: INK.line, borderRadius: 4, margin: "6px 0" }}><div style={{ width: `${[80, 25, 0][i] ?? 0}%`, height: 8, background: ACCENTS.teal, borderRadius: 4 }} /></div>{w}</div>)}
            </div>
            <div style={{ display: "grid", gap: 6 }}>
              <strong style={{ color: INK.ink }}>Targets</strong>
              {c.targets.map(([k, n], i) => <div key={k} style={{ display: "flex", gap: 12, alignItems: "center" }}><span style={{ width: 190, ...TYPE.small }}>{k}</span><div style={{ flex: 1, display: "flex", justifyContent: "center" }}><div style={{ width: `${Math.max(14, (n / max) * 100)}%`, height: 28, background: [ACCENTS.petrol, ACCENTS.teal, ACCENTS.violet, ACCENTS.copper, BRAND.oldCopper][i], borderRadius: 6, color: "#FFFFFF", fontSize: 13, fontWeight: 600, display: "grid", placeItems: "center" }}>{n}</div></div></div>)}
              <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>Targets you set, not results. Results appear in Insights once channels are connected.</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
              {content.map((d) => <button key={d.id} type="button" onClick={() => go(d.format === "video" ? "video" : "editor", { id: d.id })} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 10, alignItems: "center", background: INK.canvas, borderRadius: 10, padding: 10 }}><Thumb d={d} size={50} /><span style={{ ...TYPE.small, minWidth: 0 }}><strong style={{ color: INK.ink }}>{d.title.slice(0, 48)}</strong><br />{FORMATS[d.format]?.[0]}</span></button>)}
            </div>
            <div style={{ background: STATUS.infoSoft, color: "#1F5F6E", borderRadius: 10, padding: "12px 14px", ...TYPE.small }}><strong>Suggestion:</strong> {c.advice}</div>
          </div>
        </article>
      ); })}
    </section>
  );
}

// ---------- Planner ----------
function Planner({ ctx }) {
  const { s, go } = ctx;
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + 1, 1); });
  const cols = STAGES.map(([k, n]) => [k, n, s.drafts.filter((d) => stageOf(d) === k)]);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = (month.getDay() + 6) % 7;
  const dated = s.drafts.filter((d) => d.scheduledFor).map((d) => [new Date(d.scheduledFor), d]);
  const plan = ctx.strategy.plan.map(([t, , n]) => [new Date(daysFromNow(n)), { id: t, title: t, format: "plan" }]);
  return (
    <section style={{ display: "grid", gap: 18 }}>
      <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Planner</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        {cols.map(([k, n, list]) => (
          <div key={k} style={{ background: "#EFEDE8", borderRadius: 12, padding: 10, display: "grid", gap: 8, alignContent: "start" }}>
            <strong style={{ fontSize: 14, color: INK.ink }}>{n} ({list.length})</strong>
            {list.map((d) => <button key={d.id} type="button" onClick={() => go(d.format === "video" ? "video" : "editor", { id: d.id })} style={{ all: "unset", cursor: "pointer", background: "#FFFFFF", borderRadius: 8, overflow: "hidden", border: `1px solid ${INK.line}` }}><span aria-hidden="true" style={{ display: "block", height: 40, background: FORMATS[d.format]?.[1] || INK.muted, color: "#FFFFFF", fontSize: 11, fontWeight: 600, padding: "6px 8px", boxSizing: "border-box" }}>{FORMATS[d.format]?.[0]}</span><span style={{ display: "block", padding: "8px 10px", fontSize: 13, color: INK.ink, fontWeight: 600 }}>{d.title.slice(0, 54)}</span></button>)}
          </div>
        ))}
      </div>
      <Card>
        <H2 aside={<span style={{ display: "flex", gap: 6 }}><button type="button" style={{ ...ui.button, padding: "6px 10px" }} aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button><button type="button" style={{ ...ui.button, padding: "6px 10px" }} aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button></span>}>{month.toLocaleDateString("en-ZA", { month: "long", year: "numeric" })}</H2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, fontSize: 12 }}>
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => <span key={w} style={{ color: INK.muted, padding: "0 4px" }}>{w}</span>)}
          {Array.from({ length: lead + days }, (_, i) => { const n = i - lead + 1; const on = n >= 1; const items = on ? [...dated, ...plan].filter(([dt]) => dt.getFullYear() === month.getFullYear() && dt.getMonth() === month.getMonth() && dt.getDate() === n) : []; return (
            <div key={i} style={{ minHeight: 64, background: on ? INK.canvas : "transparent", borderRadius: 6, padding: "4px 6px", display: "grid", gap: 3, alignContent: "start" }}>
              {on && <span style={{ color: INK.muted }}>{n}</span>}
              {items.map(([, d]) => <span key={d.id} title={d.title} style={{ background: d.format === "plan" ? BRAND.oldCopper : FORMATS[d.format]?.[1], color: "#FFFFFF", borderRadius: 4, padding: "1px 4px", fontWeight: 600, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{d.format === "plan" ? "Plan" : FORMATS[d.format]?.[0]}</span>)}
            </div>
          ); })}
        </div>
        <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>Content dates and plan actions. They join My Calendar, next to meetings, RAPs and events, in the backend round.</span>
      </Card>
    </section>
  );
}

// ---------- Insights ----------
function Insights({ ctx }) {
  const { s } = ctx;
  const published = s.drafts.filter((d) => d.publishedUrl).length;
  const waiting = s.drafts.filter((d) => d.status === "review").length;
  return (
    <section style={{ display: "grid", gap: 18 }}>
      <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>Is your marketing working?</h1>
      <div style={{ ...ui.card, padding: 24, display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
        <svg viewBox="0 0 320 180" role="img" aria-label="What the results view will look like, with no data yet" style={{ flex: "1 1 260px", maxWidth: 360 }}>
          <rect width="320" height="180" rx="12" fill={INK.canvas} /><line x1="24" y1="150" x2="300" y2="150" stroke={INK.line} strokeWidth="2" />
          {[[40, 40], [84, 60], [128, 54], [172, 80], [216, 94], [260, 110]].map(([x, h]) => <rect key={x} x={x} y={150 - h} width="26" height={h} rx="4" fill={INK.line} />)}
          <polyline points="53,96 97,80 141,84 185,58 229,46 273,28" fill="none" stroke={BRAND.heatheredGrey} strokeWidth="3" strokeDasharray="6 6" strokeLinecap="round" />
        </svg>
        <div style={{ flex: "999 1 340px", display: "grid", gap: 12 }}>
          <strong style={{ fontSize: 18, color: INK.ink }}>Connect your channels to find out</strong>
          <p style={{ margin: 0 }}>We only show results from real data. Connect where you publish and where you track customers, and this page shows views, engagement, leads, meetings and the pipeline your marketing influenced.</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button type="button" style={ui.primary} disabled>Connect LinkedIn page</button><button type="button" style={ui.button} disabled>Connect website analytics</button><button type="button" style={ui.button} disabled>Use my Growth Suite pipeline</button></div>
          <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>Connections open in the backend round.</span>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 }}>
        {["Views", "Engagement", "Leads", "Meetings", "Opportunities", "Customers won"].map((k) => <div key={k} style={{ background: "#FFFFFF", border: `1px dashed ${BRAND.heatheredGrey}`, borderRadius: 10, padding: "14px 8px", textAlign: "center", ...TYPE.small }}>{k}<br /><strong style={{ color: INK.muted }}>Not connected</strong></div>)}
      </div>
      <Card>
        <H2>What we can already see</H2>
        <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ display: "flex", gap: 10, alignItems: "center" }}><Ring value={published} total={Math.max(published, s.drafts.length)} size={56} centre={String(published)} /><span style={TYPE.small}>published,<br />links confirmed</span></span>
          <span style={{ display: "flex", gap: 10, alignItems: "center" }}><span style={{ fontSize: 30, fontWeight: 700, color: INK.ink, width: 56, textAlign: "center" }}>{waiting}</span><span style={TYPE.small}>waiting for<br />approval</span></span>
          <span style={{ display: "flex", gap: 10, alignItems: "center" }}><Ring value={s.approvedParts.length} total={6} size={56} /><span style={TYPE.small}>plan parts<br />approved</span></span>
        </div>
        <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>Counted from your own planner. Once connected, readings are offered as things to check, not as proven causes.</span>
      </Card>
    </section>
  );
}
