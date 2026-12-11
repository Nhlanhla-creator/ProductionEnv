/**
 * Academy: the catalogue of courses the SME can use, for as long as it is on BIG.
 * BIG's own courses first, with room for partner training providers. Who has done what,
 * and development plans, live under the People module.
 */
import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { PlayCircle, Clock, Users, BookOpen, Award } from "lucide-react";
import { T, Card, Grid, Pill, Progress } from "./ui";
import { TRAINING } from "./data";

const CATEGORIES = ["All", "MOS", "Improvement", "Leadership", "Finance", "Safety", "Sales and growth", "Technical"];
const COURSES = [
  { id: "c1", for: "all", title: "Running a RAP", cat: "MOS", provider: "BIG Academy", length: "45 min", format: "Video and practice", level: "Supervisors", enrolled: 12, completed: 3 },
  { id: "c2", for: "all", title: "Writing actions that get done", cat: "MOS", provider: "BIG Academy", length: "20 min", format: "Short module", level: "Everyone", enrolled: 34, completed: 21 },
  { id: "c3", for: "production engineering it", title: "Shift capture and downtime codes", cat: "MOS", provider: "BIG Academy", length: "30 min", format: "Tablet walkthrough", level: "Supervisors, tally clerks", enrolled: 18, completed: 11 },
  { id: "c4", for: "all", title: "Input and output KPIs", cat: "MOS", provider: "BIG Academy", length: "25 min", format: "Short module", level: "Managers", enrolled: 7, completed: 5 },
  { id: "c11", for: "all", title: "Prioritising projects with the Cranfield grid", cat: "Improvement", provider: "BIG Academy", length: "90 min", format: "Training pack and workshop", level: "Managers, improvement teams", enrolled: 6, completed: 2, isNew: true,
    outline: ["Why a full pipeline delivers less, and why projects are hard to compare", "The four quadrants: strategic, high potential, key operational, efficiency", "The tough questions that place a project, and the botanical analogy", "Prioritising inside each quadrant by value and ease", "Running the prioritisation session without politics", "Building a 1 to 3 year pipeline plan and getting sign-off"] },
  { id: "c12", for: "production engineering supply finance", title: "Business optimisation: from constraint to locked-in benefit", cat: "Improvement", provider: "BIG Academy", length: "4 × 2 h", format: "Course with site project", level: "Managers, superintendents", enrolled: 4, completed: 0, isNew: true,
    outline: ["Find the constraint: value-chain capacity and the 'perfect day'", "Value driver trees: put a rand value on each input KPI", "Pareto of opportunity: 80% of the impact from 20% of the events", "Root-cause analysis and idea generation sessions", "Value-ease matrices and the prioritisation session", "The gated pipeline: idea, evaluation, implementation, cash flowing, locked in", "Integrated planning, short-interval control and meeting effectiveness", "Coaching, not consulting: building it into your own team"] },
  { id: "c5", for: "production engineering safety people", title: "Coaching at the coalface", cat: "Leadership", provider: "BIG Academy", length: "2 h", format: "Workshop", level: "Supervisors", enrolled: 8, completed: 0 },
  { id: "c6", for: "finance commercial", title: "Financial literacy for SMEs", cat: "Finance", provider: "BIG Academy", length: "3 × 1 h", format: "Course", level: "Owners and managers", enrolled: 4, completed: 1 },
  { id: "c7", for: "finance", title: "Reading your profit and cash flow", cat: "Finance", provider: "BIG Academy", length: "40 min", format: "Short module", level: "Managers", enrolled: 5, completed: 2 },
  { id: "c8", for: "safety production engineering", title: "Visible felt leadership in safety", cat: "Safety", provider: "Partner: safety training provider", length: "1 day", format: "Classroom", level: "Managers", enrolled: 0, completed: 0, partner: true },
  { id: "c9", for: "commercial legal", title: "Winning tenders and contract renewals", cat: "Sales and growth", provider: "BIG Academy", length: "1 h", format: "Course", level: "Owners, commercial", enrolled: 2, completed: 0 },
  { id: "c13", for: "supply", title: "Critical spares and stock planning", cat: "Technical", provider: "BIG Academy", length: "1 h", format: "Course", level: "Stores and buyers", enrolled: 2, completed: 1 },
  { id: "c14", for: "esg", title: "ESG reporting and B-BBEE for SMEs", cat: "Finance", provider: "Partner: B-BBEE verification agency", length: "Half day", format: "Workshop", level: "ESG lead, owners", enrolled: 1, completed: 0, partner: true },
  { id: "c15", for: "legal", title: "Permits, contracts and the obligations register", cat: "Leadership", provider: "BIG Academy", length: "45 min", format: "Short module", level: "Company secretary, managers", enrolled: 1, completed: 1 },
  { id: "c16", for: "it", title: "Cyber security basics for every employee", cat: "Technical", provider: "BIG Academy", length: "30 min", format: "Short module", level: "Everyone", enrolled: 52, completed: 33 },
  { id: "c17", for: "people", title: "Labour relations and fair discipline", cat: "Leadership", provider: "Partner: labour law firm", length: "1 day", format: "Classroom", level: "Supervisors, HR", enrolled: 6, completed: 2, partner: true },
  { id: "c10", for: "engineering production", title: "Haul road design and maintenance", cat: "Technical", provider: "Partner: mining college", length: "2 days", format: "Classroom", level: "Engineering", enrolled: 0, completed: 0, partner: true },
];

export default function AcademyPage({ mod }) {
  const [cat, setCat] = useState("All");
  const [openC, setOpenC] = useState(null);
  const forMod = (c) => !mod || c.for === "all" || c.for.split(" ").includes(mod.id);
  const list = COURSES.filter((c) => forMod(c) && (cat === "All" || c.cat === cat)).sort((a, b) => (mod ? (a.for === "all") - (b.for === "all") : 0));
  const team = mod ? TRAINING.filter((t) => t.module === mod.id) : [];
  const enrolled = list.reduce((n, c) => n + c.enrolled, 0), done = list.reduce((n, c) => n + c.completed, 0);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section style={{ background: T.shale, color: "#fff", borderRadius: 14, padding: 20, display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 16, alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{mod ? `BIG Academy for ${mod.label}` : "BIG Academy"}</div>
          <div style={{ fontSize: 14, color: "#E0E0E0", marginTop: 4, maxWidth: 640 }}>{mod ? `Courses for ${mod.label} first, then the MOS basics everyone takes.` : "Every course BIG offers, open to your whole team for as long as you are on BIG. Partner providers will add their courses here too."}</div>
        </div>
        <div style={{ display: "flex", gap: 18 }}>
          {[[list.length, "courses"], [enrolled, "enrolments"], [done, "completed"]].map(([v, l]) => (
            <div key={l} style={{ textAlign: "center" }}><div style={{ fontSize: 26, fontWeight: 700 }}>{v}</div><div style={{ fontSize: 12, color: "#E0E0E0" }}>{l}</div></div>
          ))}
        </div>
      </section>
      <div role="group" aria-label="Course category" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} style={{ borderRadius: 999, padding: "6px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer", border: `1px solid ${cat === c ? T.shale : T.line}`, background: cat === c ? T.shale : "#fff", color: cat === c ? "#fff" : T.body }}>{c}</button>
        ))}
      </div>
      <Grid min={280}>
        {list.map((c) => (
          <Card key={c.id} pad={16} style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ height: 96, borderRadius: 10, background: c.partner ? "#EEEEEE" : c.cat === "Improvement" ? "linear-gradient(135deg, #2A8077, #7E4F7A)" : `linear-gradient(135deg, ${T.shale}, #6D4C41)`, display: "grid", placeItems: "center", marginBottom: 12 }}>
              {c.partner ? <BookOpen size={34} color={T.muted} aria-hidden="true" /> : <PlayCircle size={36} color="#fff" aria-hidden="true" />}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}><Pill>{c.cat}</Pill>{c.partner && <Pill color={T.ink} bg="#E0E0E0">Partner</Pill>}{c.isNew && <Pill color="#fff" bg="#2A8077">New</Pill>}</div>
            <div style={{ fontWeight: 700, color: T.ink, fontSize: 15 }}>{c.title}</div>
            <div style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{c.provider}</div>
            <div style={{ display: "flex", gap: 12, fontSize: 12, color: T.body, margin: "10px 0" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Clock size={13} aria-hidden="true" />{c.length}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Users size={13} aria-hidden="true" />{c.level}</span>
            </div>
            {c.outline && (
              <div style={{ marginBottom: 10 }}>
                <button onClick={() => setOpenC(openC === c.id ? null : c.id)} aria-expanded={openC === c.id} style={{ display: "inline-flex", alignItems: "center", gap: 4, border: "none", background: "none", padding: 0, color: "#2A8077", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
                  {openC === c.id ? "Hide" : "What you will learn"} <ChevronDown size={14} aria-hidden="true" style={{ transform: openC === c.id ? "rotate(180deg)" : "none" }} />
                </button>
                {openC === c.id && <ol style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12, color: T.body, lineHeight: 1.6 }}>{c.outline.map((x) => <li key={x}>{x}</li>)}</ol>}
              </div>
            )}
            <div style={{ marginTop: "auto" }}>
              {c.enrolled ? (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: T.muted, marginBottom: 4 }}><span>{c.completed} of {c.enrolled} completed</span><span>{Math.round((c.completed / c.enrolled) * 100)}%</span></div>
                  <Progress value={(c.completed / c.enrolled) * 100} color={T.shale} />
                </>
              ) : <div style={{ fontSize: 12, color: T.muted, display: "flex", alignItems: "center", gap: 6 }}><Award size={14} aria-hidden="true" /> Nobody enrolled yet</div>}
            </div>
          </Card>
        ))}
      </Grid>
      {mod && (
        <Card title={`${mod.label} team: MOS training`} aside="From People: training and development">
          {team.length ? team.map((p) => {
            const done = p.status.filter((x) => x === "done").length;
            return (
              <div key={p.name} style={{ display: "grid", gridTemplateColumns: "minmax(160px, 1fr) 2fr 60px", gap: 12, alignItems: "center", padding: "6px 0", borderBottom: `1px solid ${T.line}` }}>
                <div><div style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{p.name}</div><div style={{ fontSize: 12, color: T.muted }}>{p.role}</div></div>
                <Progress value={(done / p.status.length) * 100} color={done === p.status.length ? T.good : T.warn} />
                <span style={{ fontSize: 12, fontWeight: 700, color: T.ink, textAlign: "right" }}>{done} of {p.status.length}</span>
              </div>
            );
          }) : <div style={{ fontSize: 13, color: T.muted }}>Nobody in {mod.label} is enrolled in the MOS courses yet. Start with Running a RAP and Writing actions that get done.</div>}
        </Card>
      )}
      <div style={{ fontSize: 12, color: T.muted }}>Who has done which course, and each person's development plan, are under People: Training and development.</div>
    </div>
  );
}
