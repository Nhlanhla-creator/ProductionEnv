/**
 * Marketing Studio → Video studio (approved prototype, 13 Dec 2026).
 * The production pack (brief, recording checklist, shot list, storyboard, claims check) and a teleprompter that
 * scrolls the script. Recording happens on the SME's own phone. Uploading clips, captions and export come with the
 * video provider in the backend round.
 */
import React, { useEffect, useRef, useState } from "react";
import { BRAND, INK, STATUS, TYPE, FONT, RADIUS, ui } from "../../design/kit";
import { Scene, Ring } from "../../opportunities/visuals";
import { checkClaims, blocking, VERDICT } from "./studioData";

const SCENES = (company) => [
  ["0 to 5s", "Hook", "Wide: trucks at the yard", "#203B4A", "When you look at a mining contractor's safety record, what are you actually looking at?", "What does a safety record tell you?"],
  ["5 to 20s", "Point", "Close: pre-shift tyre check", "#3A4A3F", "It shows how a business plans its work, keeps its machines and trains its people.", "Planning. Maintenance. People."],
  ["20 to 35s", "Proof", "Founder to camera", "#4A3A2F", `At ${company} we've gone 412 days without a lost-time injury. That's not luck.`, "412 days, no lost-time injury"],
  ["35 to 45s", "Call to action", "Logo end card", "#2B2B2B", "Planning your next hauling contract? Talk to us.", "Your contact details"],
];
const CHECKLIST = ["Phone in landscape, lens wiped", "PPE on everyone in shot", "Quiet spot, away from the crusher", "Consent from anyone filmed", "No client sites or logos in shot"];
const SHOTS = ["Wide: haul trucks lined up at the yard", "Close: pre-shift check on a tyre", "Founder to camera, yard behind", "Close: maintenance board", "Logo end card with contact details"];

export default function VideoStudio({ company, me, draft, back }) {
  const scenes = SCENES(company);
  const script = scenes.map((x) => x[4]).join(" ");
  const claims = checkClaims(script, {});
  const blocks = blocking(claims);
  const [ticks, setTicks] = useState([true, true, false, false, false]);
  const [prompter, setPrompter] = useState(false);
  return (
    <section style={{ display: "grid", gap: 18 }}>
      <button type="button" style={{ ...ui.quiet, justifySelf: "start" }} onClick={back}>Back to Create</button>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
        <div style={{ display: "grid", gap: 4 }}>
          <h1 style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>{draft?.title || "What does a safety record really tell you?"}</h1>
          <span>45-second video for LinkedIn and YouTube Shorts. Presenter: {me}. Filmed on a phone.</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}><button type="button" style={ui.primary} onClick={() => setPrompter(true)}>Open teleprompter</button></div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
        <div style={{ ...ui.card, padding: 18, display: "grid", gap: 6, alignContent: "start", ...TYPE.small }}>
          <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Brief</h2>
          <span><strong style={{ color: INK.ink }}>Goal:</strong> show procurement teams that safety reflects how {company} runs.</span>
          <span><strong style={{ color: INK.ink }}>Audience:</strong> mine managers and procurement heads.</span>
          <span><strong style={{ color: INK.ink }}>Call to action:</strong> "Planning your next hauling contract? Talk to us."</span>
        </div>
        <div style={{ ...ui.card, padding: 18, display: "grid", gap: 8, alignContent: "start", ...TYPE.small }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}><Ring value={ticks.filter(Boolean).length} total={ticks.length} size={46} /><h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Before you record</h2></div>
          {CHECKLIST.map((t, i) => <label key={t} style={{ display: "flex", gap: 8 }}><input type="checkbox" checked={ticks[i]} onChange={(e) => setTicks(ticks.map((x, j) => (j === i ? e.target.checked : x)))} />{t}</label>)}
        </div>
        <div style={{ ...ui.card, padding: 18, display: "grid", gap: 6, alignContent: "start", ...TYPE.small }}>
          <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Shot list</h2>
          <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>{SHOTS.map((t) => <li key={t}>{t}</li>)}</ol>
        </div>
      </div>
      <div style={{ ...ui.card, padding: 18, display: "grid", gap: 12 }}>
        <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Script and storyboard</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
          {scenes.map(([time, part, shot, bg, line, caption]) => (
            <div key={part} style={{ display: "grid", gap: 6, alignContent: "start" }}>
              <div aria-hidden="true" style={{ aspectRatio: "16 / 9", borderRadius: 10, background: bg, position: "relative", overflow: "hidden" }}>
                <div style={{ position: "absolute", left: "18%", right: "18%", top: "12%", bottom: "24%" }}><Scene kind="haul" tone="dark" accent="#C9A27A" /></div>
                <span style={{ position: "absolute", left: 10, bottom: 8, color: "#FFFFFF", fontWeight: 600, fontSize: 13 }}>{shot}</span>
                <span style={{ position: "absolute", right: 8, top: 8, background: "rgba(0,0,0,0.5)", color: "#FFFFFF", fontSize: 11, borderRadius: 4, padding: "1px 6px" }}>{time}</span>
              </div>
              <span style={{ fontSize: 12, fontWeight: 600, color: BRAND.oldCopper }}>{part}</span>
              <span style={{ color: INK.ink, fontSize: 14 }}>"{line}"</span>
              <span style={{ ...TYPE.meta, fontWeight: 400, color: INK.muted }}>On screen: {caption}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14 }}>
        <div style={{ ...ui.card, padding: 18, display: "grid", gap: 8, alignContent: "start", ...TYPE.small }}>
          <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Claims in this script</h2>
          {claims.map((c) => { const [w, t] = VERDICT[c.verdict]; return <span key={c.id}><strong style={{ color: INK.ink }}>{c.text}.</strong> <span style={{ color: t === "good" ? STATUS.good : "#8A5300" }}>{w}{c.note && c.verdict !== "supported" ? `: ${c.note.toLowerCase()}` : ""}.</span></span>; })}
          <span style={{ color: INK.muted }}>{blocks.length ? "The video can't be approved until every factual claim is supported." : "Every claim is supported."}</span>
        </div>
        <div style={{ ...ui.card, padding: 18, display: "grid", gap: 8, alignContent: "start", ...TYPE.small }}>
          <h2 style={{ ...TYPE.h3, margin: 0, color: INK.ink }}>Upload and caption</h2>
          <div style={{ border: `1px dashed ${BRAND.heatheredGrey}`, borderRadius: 10, padding: 18, textAlign: "center", color: INK.muted }}>Uploading clips opens when the video provider is connected</div>
          <span>Then we add captions, your logo end card and music, and export 16:9 and 9:16.</span>
        </div>
      </div>
      {prompter && <Teleprompter lines={scenes.map((x) => x[4])} onClose={() => setPrompter(false)} />}
    </section>
  );
}

function Teleprompter({ lines, onClose }) {
  const [at, setAt] = useState(0);
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState(3200);
  const [mirror, setMirror] = useState(false);
  const box = useRef(null);
  useEffect(() => { box.current?.focus(); }, []);
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setAt((x) => (x + 1 < lines.length ? x + 1 : x)), speed);
    return () => clearInterval(t);
  }, [running, speed, lines.length]);
  const btn = { ...ui.button, background: "#2A2A2A", borderColor: "#2A2A2A", color: "#FFFFFF", minHeight: 44 };
  return (
    <div role="dialog" aria-modal="true" aria-label="Teleprompter" ref={box} tabIndex={-1} onKeyDown={(e) => e.key === "Escape" && onClose()} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "#141414", color: "#FFFFFF", display: "flex", flexDirection: "column", padding: "28px 6vw", boxSizing: "border-box", fontFamily: FONT.body }}>
      <div style={{ display: "flex", justifyContent: "space-between", color: "#D3D2CE", fontSize: 14, gap: 12, flexWrap: "wrap" }}><span>Prop the phone just under the camera.</span><span>Line {at + 1} of {lines.length}</span></div>
      <div style={{ flex: 1, display: "grid", alignContent: "center", gap: 28, transform: mirror ? "scaleX(-1)" : undefined }}>
        {lines.map((l, i) => <p key={i} style={{ margin: 0, fontSize: "clamp(26px, 4vw, 44px)", lineHeight: 1.4, color: i === at ? "#FFFFFF" : i < at ? "#5A5A5A" : "#8A8A8A", borderLeft: i === at ? "4px solid #C9A27A" : "4px solid transparent", paddingLeft: 20, display: Math.abs(i - at) > 2 ? "none" : "block" }}>{l}</p>)}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" style={btn} onClick={() => setAt(0)}>Restart</button>
        <button type="button" style={{ ...btn, background: BRAND.merino, borderColor: BRAND.merino, color: "#141414" }} onClick={() => setRunning(!running)}>{running ? "Pause" : "Play"}</button>
        <button type="button" style={btn} onClick={() => setSpeed(Math.min(6000, speed + 800))}>Slower</button>
        <button type="button" style={btn} onClick={() => setSpeed(Math.max(1200, speed - 800))}>Faster</button>
        <button type="button" style={btn} aria-pressed={mirror} onClick={() => setMirror(!mirror)}>Mirror</button>
        <button type="button" style={{ ...btn, marginLeft: "auto" }} onClick={onClose}>Exit teleprompter</button>
      </div>
      <span style={{ marginTop: 8, fontSize: 12, color: "#8A8A8A", borderRadius: RADIUS.pill }}>Press Escape to exit.</span>
    </div>
  );
}
