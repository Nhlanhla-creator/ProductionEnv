/** Runs a journey step by step. A failed step stops the ones after it, except checks marked `alone`. */
export const PASS = "pass", FAIL = "fail", SKIPPED = "skipped", RUNNING = "running", WAITING = "waiting"

export async function runJourney(steps, members, onChange = () => {}) {
  const results = steps.map(({ id }) => ({ id, state: WAITING, detail: "" }))
  const set = (i, state, detail = "") => { results[i] = { ...results[i], state, detail }; onChange([...results]) }
  const ctx = { ...members }
  let stopped = false
  for (let i = 0; i < steps.length; i++) {
    if (stopped) { set(i, SKIPPED, "Not run, because an earlier step failed."); continue }
    set(i, RUNNING)
    try { set(i, PASS, (await steps[i].run(ctx)) || "") } catch (e) {
      set(i, FAIL, e?.code === "permission-denied" ? "The security rules refused this, and they should allow it." : e?.message || "Something went wrong.")
      if (!steps[i].alone) stopped = true
    }
  }
  return results
}

export function expect(ok, problem) { if (!ok) throw new Error(problem) }

/** Passes only when the security rules refuse. Any other error is a fault, not a refusal. */
export async function refused(work, what) {
  try { await work() } catch (e) {
    if (e?.code === "permission-denied") return
    throw new Error(`${what}: expected a refusal, but got "${e?.message || e}"`)
  }
  throw new Error(`${what}: this was allowed, and it shouldn't be.`)
}

/** The first value a live listener gives that passes `ready`. */
export const firstFrom = (watch, ready, problem, ms = 10000) => new Promise((resolve, reject) => {
  let stop = () => {}
  let done = false
  const end = (fn, value) => { if (done) return; done = true; clearTimeout(timer); setTimeout(() => stop(), 0); fn(value) }
  const timer = setTimeout(() => end(reject, new Error(problem)), ms)
  stop = watch((value) => { if (ready(value)) end(resolve, value) }) || stop
})
