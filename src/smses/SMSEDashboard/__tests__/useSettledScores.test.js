import { act, render } from "@testing-library/react"
import { useSettledScores } from "../useSettledScores"

let out
const Probe = ({ scores, owner = "a" }) => { out = useSettledScores(scores, owner); return null }
const full = { compliance: 11, legitimacy: 37, leadership: 22, operational: 1, fundability: 13 }

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

test("partial scores are never handed over (the 17 then 15 case)", () => {
  const { rerender } = render(<Probe scores={{ ...full, legitimacy: 42, fundability: null }} />)
  act(() => { jest.advanceTimersByTime(5000) })
  expect(out.scores).toBeNull()
  rerender(<Probe scores={{ ...full, legitimacy: 42 }} />)
  act(() => { jest.advanceTimersByTime(1000) })
  rerender(<Probe scores={full} />)
  act(() => { jest.advanceTimersByTime(1000) })
  expect(out.scores).toBeNull()
  act(() => { jest.advanceTimersByTime(600) })
  expect(out.scores).toEqual(full)
})
test("a zero score counts as a score", () => {
  render(<Probe scores={{ ...full, operational: 0 }} />)
  act(() => { jest.advanceTimersByTime(1600) })
  expect(out.scores.operational).toBe(0)
})
test("says so when a pillar never arrives, and starts again for another company", () => {
  const { rerender } = render(<Probe scores={{ ...full, fundability: null }} />)
  act(() => { jest.advanceTimersByTime(12100) })
  expect(out).toEqual({ ready: false, scores: null, timedOut: true })
  rerender(<Probe scores={full} />)
  act(() => { jest.advanceTimersByTime(1600) })
  expect(out.ready).toBe(true)
  rerender(<Probe scores={full} owner="b" />)
  expect(out.scores).toBeNull()
})
