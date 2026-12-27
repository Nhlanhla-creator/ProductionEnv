/** Online or in person on an advisor's intro call and session (27 Dec 2026). */
const mockMove = jest.fn(); const mockPropose = jest.fn()
jest.mock("../../firebaseConfig", () => ({ db: {}, auth: { currentUser: { uid: "adv" } } }))
jest.mock("../AdvisorRequests/requestActions", () => ({ moveRequest: (...a) => mockMove(...a), proposeSession: (...a) => mockPropose(...a), cancelSession: jest.fn(), sendMessage: jest.fn() }))
import React from "react"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { SessionDialog, StepDialog } from "../AdvisorRequests/dialogs"
import { ADDRESS_MAX, joinLink, placeProblem, placeText, readPlace } from "../meetingPlace"

const row = { smeId: "sme", name: "Sample Co" }
const time = "2099-01-05T10:00"
beforeEach(() => { mockMove.mockReset().mockResolvedValue({ status: "x" }); mockPropose.mockReset().mockResolvedValue({ meeting: {}, told: true }) })

test("links: https is added, and anything that isn't a web address is refused", () => {
  expect(joinLink("meet.google.com/abc-defg-hij")).toBe("https://meet.google.com/abc-defg-hij")
  for (const bad of ["", "javascript:alert(1)", "http://zoom.us/j/1", "my link", "zoom", "https://a:b@zoom.us/j/1"]) expect(joinLink(bad)).toBe("")
})

test("what is saved reads back as the same choice", () => {
  for (const p of [{ kind: "online", link: "", address: "" }, { kind: "online", link: "https://zoom.us/j/1?pwd=x", address: "" }, { kind: "in-person", link: "", address: "Video call centre, 1 Main Rd" }, { kind: "in-person", link: "", address: "https://maps.app.goo.gl/x" }])
    expect(readPlace(placeText(p))).toEqual(p)
  expect(placeText({ kind: "in-person", address: "x".repeat(400) }).length).toBeLessThanOrEqual(ADDRESS_MAX + 11)
})

test("older free text: a video call stays online, anything unclear is kept and asked again", () => {
  expect(readPlace("Video call").kind).toBe("online")
  expect(readPlace("https://zoom.us/j/1")).toMatchObject({ kind: "online", link: "https://zoom.us/j/1" })
  expect(readPlace("Phone, I'll ring you")).toEqual({ kind: "", link: "", address: "Phone, I'll ring you" })
  expect(placeProblem(readPlace(""))).toMatch("Choose Online or In person")
})

test("a session isn't sent until the choice is made, and in person needs an address", async () => {
  render(<SessionDialog row={row} onClose={() => {}} onDone={() => {}} />)
  fireEvent.change(screen.getByLabelText("Time 1"), { target: { value: time } })
  const send = () => fireEvent.click(screen.getByRole("button", { name: "Send times" }))
  send(); expect(screen.getByRole("alert").textContent).toMatch("Choose Online or In person")
  fireEvent.click(screen.getByLabelText("In person"))
  send(); expect(screen.getByRole("alert").textContent).toMatch("Add the address")
  expect(mockPropose).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText("Address"), { target: { value: "1 Main Rd, Sandton" } })
  send()
  await waitFor(() => expect(mockPropose).toHaveBeenCalledWith(expect.objectContaining({ location: "In person: 1 Main Rd, Sandton" })))
})

test("accepting a request: the choice appears once a time is suggested, and isn't needed without one", async () => {
  const step = { id: "accept", label: "Accept", ask: "", to: "x" }
  const { unmount } = render(<StepDialog row={row} step={step} onClose={() => {}} onDone={() => {}} />)
  const write = () => fireEvent.change(screen.getByLabelText("Message to Sample Co"), { target: { value: "Hello" } })
  const accept = () => fireEvent.click(screen.getByRole("button", { name: "Accept" }))
  expect(screen.queryByLabelText("Online")).toBeNull()
  write(); accept()
  await waitFor(() => expect(mockMove).toHaveBeenCalledWith(expect.objectContaining({ times: [] })))
  unmount(); mockMove.mockClear()
  render(<StepDialog row={row} step={step} onClose={() => {}} onDone={() => {}} />)
  write(); fireEvent.change(screen.getByLabelText("Option 1"), { target: { value: time } })
  accept(); expect(screen.getByRole("alert").textContent).toMatch("Choose Online or In person")
  fireEvent.click(screen.getByLabelText("Online"))
  fireEvent.change(screen.getByLabelText(/Link to join/), { target: { value: "meet.google.com/abc-defg-hij" } })
  accept()
  await waitFor(() => expect(mockMove).toHaveBeenCalledWith(expect.objectContaining({ times: [time], location: "Video call: https://meet.google.com/abc-defg-hij" })))
})
