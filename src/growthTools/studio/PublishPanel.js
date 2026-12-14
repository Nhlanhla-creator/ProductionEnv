/**
 * Marketing Studio: assisted publishing (agreed 14 Dec 2026, "Cost-first delivery architecture").
 *
 * Launch without paid intermediaries. For every channel BIG prepares a publishing pack: the approved text
 * formatted for that channel and checked against its limit, an image at the channel's size to download,
 * a button that opens the SME's own page, and a reminder. The SME posts it and pastes the live link.
 * BIG never says a piece was published unless the SME confirmed the live link.
 *
 * Statuses per channel: Scheduled (a reminder is set), Sent (pack copied and destination opened, no link yet),
 * Confirmed (live link pasted), Failed (the SME said it didn't go out), Manual (posted, marked by the SME without a link).
 * Direct connections (BIG websites, WordPress, LinkedIn) come in the backend round through one adapter
 * interface: discover, connect, validate, publish, status, revoke, metrics. Nothing here pretends to be connected.
 */
import React, { useMemo, useState } from "react";
import { BRAND, INK, STATUS, TYPE, RADIUS, ui } from "../../design/kit";
import { useSme } from "../../opportunities/OpportunityHub";

// Channel limits are the platforms' published caps; text over the limit can't be sent as one post.
export const CHANNELS = {
  linkedin: { name: "LinkedIn", limit: 3000, size: [1200, 627], base: "https://www.linkedin.com", social: "linkedin", asCompany: "Company page", asFounder: "Your profile", note: "Long-form LinkedIn articles stay assisted: paste the article into LinkedIn's article editor." },
  facebook: { name: "Facebook page", limit: 5000, size: [1200, 630], base: "https://www.facebook.com", social: "facebook", asCompany: "Business page" },
  instagram: { name: "Instagram", limit: 2200, size: [1080, 1080], base: "https://www.instagram.com", social: "instagram", asCompany: "Professional account", note: "Post from the Instagram app: download the image to your phone first." },
  whatsapp: { name: "WhatsApp Status", limit: 700, size: [1080, 1920], base: "https://web.whatsapp.com", asCompany: "Business number", note: "WhatsApp Status is posted from your phone. There is no link to confirm, so mark it posted." },
  x: { name: "X", limit: 280, size: [1600, 900], base: "https://x.com", social: "x", asCompany: "Company account" },
  website: { name: "Your website", limit: null, size: [1200, 630], base: null, social: "website", asCompany: "Website", note: "Paste into your website's editor. Direct publishing to BIG-built and WordPress sites is coming." },
  email: { name: "Email newsletter", limit: null, size: [1200, 600], base: null, asCompany: "Your mailing tool", note: "Paste into the mailing tool you already use." },
  youtube: { name: "YouTube", limit: 5000, size: [1280, 720], base: "https://studio.youtube.com", social: "youtube", asCompany: "Channel" },
};
const FOR_FORMAT = {
  article: ["website", "linkedin"], linkedin: ["linkedin", "facebook", "x", "whatsapp"], carousel: ["linkedin", "instagram"],
  video: ["youtube", "linkedin", "whatsapp"], newsletter: ["email"], email: ["email"], collateral: ["website", "email"], graphic: ["instagram", "linkedin", "facebook", "whatsapp"],
};
const STATUS_INFO = {
  scheduled: ["Scheduled", "info"], sent: ["Sent, waiting for the link", "warn"], confirmed: ["Live, link confirmed", "good"],
  failed: ["Didn't go out", "bad"], manual: ["Posted (no link to check)", "muted"],
};
const TONE = { good: [STATUS.good, STATUS.goodSoft], warn: ["#8A5300", STATUS.warnSoft], bad: [STATUS.bad, STATUS.badSoft], info: ["#1F5F6E", STATUS.infoSoft], muted: [INK.muted, "#F1F1F1"] };
const Tag = ({ tone = "muted", children }) => { const [c, b] = TONE[tone] || TONE.muted; return <span style={{ fontSize: 12, fontWeight: 600, color: c, background: b, borderRadius: RADIUS.pill, padding: "3px 10px", whiteSpace: "nowrap" }}>{children}</span>; };

const pageUrl = (v, base) => {
  const t = String(v || "").trim();
  if (!t) return base;
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[\w.-]+\.[a-z]{2,}/i.test(t)) return `https://${t}`;
  return base ? `${base}/${t.replace(/^@/, "")}` : null;
};

/** The approved text, shaped for one channel. */
export function textFor(d, channel) {
  const body = d.body || (d.slides || []).join("\n\n") || "";
  const tags = channel === "linkedin" || channel === "instagram" ? "\n\n#SouthAfrica #SMEs" : "";
  if (channel === "x") { const t = `${d.title}`; return t.length > 270 ? `${t.slice(0, 267)}...` : t; }
  if (channel === "whatsapp") return `${d.title}\n\n${body.split("\n\n")[0] || ""}`.slice(0, 700);
  if (channel === "email" || channel === "website") return `${d.title}\n\n${body}`;
  return `${d.title}\n\n${body}${tags}`;
}

/** Linked URL check: the link has to be on the channel's own site. */
export function linkFits(channel, url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.replace(/^www\./, "");
    const want = { linkedin: /(^|\.)linkedin\.com$/, facebook: /(^|\.)facebook\.com$|(^|\.)fb\.com$/, instagram: /(^|\.)instagram\.com$/, x: /(^|\.)(x|twitter)\.com$/, youtube: /(^|\.)(youtube\.com|youtu\.be)$/ }[channel];
    return want ? want.test(host) : true;
  } catch { return false; }
}

/** Draw a simple branded image at the channel's size and return a PNG data URL. */
function makeImage(d, company, [w, h]) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = BRAND.birch || "#372C27"; g.fillRect(0, 0, w, h);
  g.fillStyle = BRAND.oldCopper || "#9E6E3C"; g.fillRect(w * 0.07, h * 0.18, Math.max(60, w * 0.08), Math.max(6, h * 0.01));
  const size = Math.round(Math.min(w, h) * (h > w ? 0.075 : 0.09));
  g.fillStyle = "#FFFFFF"; g.font = `700 ${size}px Inter, Arial, sans-serif`; g.textBaseline = "top";
  const words = String(d.title || "").split(/\s+/); const lines = []; let line = "";
  words.forEach((wd) => { const t = line ? `${line} ${wd}` : wd; if (g.measureText(t).width > w * 0.86) { lines.push(line); line = wd; } else line = t; });
  if (line) lines.push(line);
  lines.slice(0, 5).forEach((l, i) => g.fillText(l, w * 0.07, h * 0.24 + i * size * 1.2));
  g.fillStyle = "#CFCBC4"; g.font = `500 ${Math.round(size * 0.42)}px Inter, Arial, sans-serif`;
  g.fillText(company, w * 0.07, h * 0.86);
  try { return c.toDataURL("image/png"); } catch { return null; }
}

export default function PublishPanel({ d, setDraft, company, drafts = [], go }) {
  const sme = useSme();
  const socials = sme.profile?.contactDetails || {};
  const channels = FOR_FORMAT[d.format] || ["linkedin"];
  const [ch, setCh] = useState(channels[0]);
  const [url, setUrl] = useState("");
  const [when, setWhen] = useState("");
  const [copied, setCopied] = useState(false);
  const C = CHANNELS[ch];
  const pubs = d.publications || {};
  const mine = pubs[ch] || {};
  const as = mine.as || d.publishAs || "company";
  const text = useMemo(() => textFor(d, ch), [d, ch]);
  const over = C.limit && text.length > C.limit;
  const dest = pageUrl(C.social ? socials[C.social] : null, C.base);
  const parent = d.parent ? drafts.find((x) => x.id === d.parent) : null;
  const children = drafts.filter((x) => x.parent === d.id);

  const setPub = (patch, note) => {
    const next = { ...pubs, [ch]: { ...mine, as, ...patch, at: new Date().toISOString() } };
    const confirmedUrl = patch.status === "confirmed" ? patch.url : null;
    setDraft(d.id, { publications: next, ...(confirmedUrl && !d.publishedUrl ? { publishedUrl: confirmedUrl } : {}), ...(patch.when ? { scheduledFor: patch.when } : {}) }, note);
  };
  const copy = () => { try { navigator.clipboard.writeText(text); } catch { /* clipboard unavailable */ } setCopied(true); setTimeout(() => setCopied(false), 2500); };
  const download = () => {
    const png = makeImage(d, company, C.size); if (!png) return;
    const a = document.createElement("a"); a.href = png; a.download = `${(d.title || "post").replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 60)} ${C.size[0]}x${C.size[1]}.png`; a.click();
  };
  const ok = linkFits(ch, url);
  const st = mine.status && STATUS_INFO[mine.status];

  return (
    <section style={{ ...ui.card, padding: 20, display: "grid", gap: 14, alignContent: "start", borderTop: `4px solid ${STATUS.good}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Publish it</h2>
        <span style={{ ...TYPE.meta, color: INK.muted, fontWeight: 400 }}>You post it; BIG prepares everything.</span>
      </div>

      <div role="tablist" aria-label="Channel" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {channels.map((k) => {
          const p = pubs[k]; const info = p?.status && STATUS_INFO[p.status];
          return (
            <button key={k} type="button" role="tab" aria-selected={ch === k} onClick={() => { setCh(k); setUrl(""); }}
              style={{ ...ui.button, minHeight: 40, padding: "0 12px", background: ch === k ? "#F3ECE6" : "#FFFFFF", borderColor: ch === k ? BRAND.oldCopper : INK.line, display: "inline-flex", gap: 6, alignItems: "center" }}>
              {CHANNELS[k].name}{info && <span aria-label={info[0]} style={{ width: 8, height: 8, borderRadius: 99, background: TONE[info[1]][0] }} />}
            </button>
          );
        })}
      </div>

      {st && <div><Tag tone={st[1]}>{st[0]}</Tag>{mine.url && <> <a href={mine.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13 }}>Open the post</a></>}{mine.status === "scheduled" && mine.when && <span style={{ fontSize: 13, color: INK.muted }}> for {new Date(mine.when).toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Johannesburg" })} (SAST)</span>}</div>}

      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <legend style={{ ...TYPE.small, color: INK.ink, fontWeight: 600, marginBottom: 6 }}>Post as</legend>
        {[["company", C.asCompany || "Company"], ...(C.asFounder ? [["founder", C.asFounder]] : [])].map(([k, l]) => (
          <label key={k} style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 14, minHeight: 36 }}>
            <input type="radio" name={`as-${d.id}`} checked={as === k} onChange={() => setPub({ as: k, status: mine.status || null })} /> {l}
          </label>
        ))}
      </fieldset>

      <div style={{ display: "grid", gap: 6 }}>
        <span style={{ ...TYPE.small, color: INK.ink, fontWeight: 600 }}>1. Copy the text</span>
        <textarea readOnly value={text} rows={6} aria-label={`Text for ${C.name}`} style={{ ...ui.field, fontSize: 13.5, fontFamily: "inherit", resize: "vertical" }} />
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: 12.5, color: over ? STATUS.bad : INK.muted }}>{C.limit ? `${text.length} of ${C.limit} characters${over ? ". Too long for one post: shorten it in the editor (it will need approval again)." : ""}` : `${text.length} characters`}</span>
          <button type="button" style={ui.button} onClick={copy} disabled={over}>{copied ? "Copied" : "Copy text"}</button>
        </div>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <span style={{ ...TYPE.small, color: INK.ink, fontWeight: 600 }}>2. Get the image</span>
        <button type="button" style={{ ...ui.button, justifySelf: "start" }} onClick={download}>Download image, {C.size[0]} by {C.size[1]}</button>
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <span style={{ ...TYPE.small, color: INK.ink, fontWeight: 600 }}>3. Post it</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {dest ? <a href={dest} target="_blank" rel="noopener noreferrer" style={ui.primary} onClick={() => setPub({ status: "sent" }, `Sent to ${C.name}`)}>Open {C.social && socials[C.social] ? `your ${C.name}` : C.name}</a>
            : <button type="button" style={ui.primary} onClick={() => setPub({ status: "sent" }, `Sent to ${C.name}`)}>I've pasted it in</button>}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label style={{ display: "grid", gap: 4, fontSize: 13.5 }}>
            Or remind me to post it
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} style={{ ...ui.field, minHeight: 40 }} />
          </label>
          <button type="button" style={ui.button} disabled={!when} onClick={() => setPub({ status: "scheduled", when: new Date(when).toISOString() }, `Reminder set for ${C.name}`)}>Set reminder</button>
        </div>
        {C.note && <span style={{ fontSize: 12.5, color: INK.muted }}>{C.note}</span>}
        {C.social && !socials[C.social] && <span style={{ fontSize: 12.5, color: INK.muted }}>Add your {C.name} link in your profile's Contact Details and this button opens your own page.</span>}
      </div>

      <div style={{ display: "grid", gap: 6 }}>
        <span style={{ ...TYPE.small, color: INK.ink, fontWeight: 600 }}>4. Confirm it's live</span>
        {ch === "whatsapp" || ch === "email" ? (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" style={ui.primary} onClick={() => setPub({ status: "manual" }, `Marked posted on ${C.name}`)}>It's posted</button>
            <button type="button" style={ui.button} onClick={() => setPub({ status: "failed" }, `Didn't go out on ${C.name}`)}>It didn't go out</button>
          </div>
        ) : (
          <>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={`Paste the link to the live post on ${C.name}`} aria-label={`Link to the live post on ${C.name}`} style={ui.field} />
            {url && !ok && <span role="alert" style={{ fontSize: 13, color: STATUS.bad }}>That link isn't a {C.name} link. Paste the link from the live post.</span>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" style={ui.primary} disabled={!ok || (mine.status === "confirmed" && mine.url === url.trim())} onClick={() => { setPub({ status: "confirmed", url: url.trim() }, `Live on ${C.name}, link confirmed`); setUrl(""); }}>Confirm it's live</button>
              <button type="button" style={ui.button} onClick={() => setPub({ status: "failed" }, `Didn't go out on ${C.name}`)}>It didn't go out</button>
            </div>
          </>
        )}
        {mine.status === "failed" && <span style={{ fontSize: 13, color: INK.body }}>Nothing is lost. Copy the text again and try once more; the post stays approved.</span>}
      </div>

      {(parent || children.length > 0) && (
        <div style={{ borderTop: `1px solid ${INK.line}`, paddingTop: 10, fontSize: 13.5, display: "grid", gap: 4 }}>
          {parent && <span>Made from <button type="button" style={{ ...ui.quiet, padding: 0, fontSize: 13.5 }} onClick={() => go?.("editor", { id: parent.id })}>{parent.title}</button></span>}
          {children.length > 0 && <span>{children.length} {children.length === 1 ? "post was" : "posts were"} made from this. Each is approved and published on its own.</span>}
        </div>
      )}

      <details style={{ fontSize: 13 }}>
        <summary style={{ cursor: "pointer", color: INK.ink, fontWeight: 600, minHeight: 28 }}>Direct publishing</summary>
        <div style={{ display: "grid", gap: 6, marginTop: 8, color: INK.body }}>
          {[["BIG-built websites", "Coming first"], ["WordPress", "Coming"], ["LinkedIn posts", "Coming, with your permission"], ["Facebook pages and Instagram", "Later"], ["YouTube and TikTok", "Later, if SMEs ask for it"]].map(([n, s]) => (
            <div key={n} style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><span>{n}</span><Tag>{s}</Tag></div>
          ))}
          <span style={{ color: INK.muted }}>Until then every channel is assisted. BIG never posts for you, and never says something went out unless you confirmed it.</span>
        </div>
      </details>
    </section>
  );
}
