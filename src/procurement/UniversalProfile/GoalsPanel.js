// The profile starts with what the organisation wants to do. Each choice saves at once and changes the menu.
import { Check, Plus } from "lucide-react"
import { INK, KIT_CSS, RADIUS, TYPE, ui } from "../../design/kit"
import { GOALS, MODULES } from "../data/modules"
import { usePrismGoals } from "../hooks/usePrismGoals"

export default function GoalsPanel() {
  const { goals, toggleGoal, loading } = usePrismGoals()
  return (
    <section className="big-kit" aria-labelledby="goals" style={{ marginBottom: 28, fontFamily: TYPE.body.fontFamily }}>
      <style>{KIT_CSS}</style>
      <h1 id="goals" style={{ ...TYPE.h1, margin: 0, color: INK.ink }}>What does your organisation want to do?</h1>
      <p style={{ margin: "4px 0 16px", fontSize: 15, color: INK.body }}>Pick as many as you like. Your menu and your questions follow.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))", gap: 12 }}>
        {GOALS.map((g) => {
          const m = MODULES.find((x) => x.id === g.module)
          const on = goals.includes(g.id)
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={on}
              disabled={loading}
              onClick={() => toggleGoal(g.id)}
              style={{ ...ui.card, minHeight: 100, padding: "14px 16px", textAlign: "left", cursor: "pointer", border: `2px solid ${on ? m.colour : INK.line}`, background: on ? INK.warm : INK.card, borderRadius: RADIUS.card, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10, fontFamily: "inherit", color: INK.ink }}
            >
              <span style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.35 }}>{g.title}</span>
              <span style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, color: INK.body, width: "100%" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 3, background: m.colour }} />
                  {m.label}{m.soon ? ", opening soon" : ""}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600 }}>{on ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}{on ? "Added" : "Add"}</span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
