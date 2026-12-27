import React from "react"
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { jsPDF } from "jspdf"
import ProfileView from "../ProfileView"
import { ownerExtras, sharedProfile } from "../profileViewModel"
import { drawCompanyProfile, plain } from "../companyProfilePdf"

jest.mock("jspdf", () => ({ jsPDF: jest.fn() }))
afterEach(cleanup)
const soon = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10)
const data = {
  entityOverview: { registeredName: "OceanBlue Mine (Pty) Ltd", tradingName: "OceanBlue Mine", registrationNumber: "2014/000000/07", businessDescription: "Crushed stone", economicSectors: ["Mining", "Construction", "Rail"], operatingProvinces: ["northern_cape"], yearsInOperation: "12", entitySize: "Medium" },
  productsServices: { offerings: [{ name: "Haulage" }, { name: "Crushed aggregate", description: "19 mm stone", isPrimary: true }], customerTypes: ["Builders"], keyClients: [{ name: "Siyakha Builders", referencePermission: "May contact", contactEmail: "private@client.example", revenuePercentage: 40 }, { name: "Dintle Roads", referencePermission: "Do not contact" }, { name: "Moyo Civils" }] },
  ownershipManagement: { directors: [{ name: "Lindiwe Mokoena", position: "Chairperson", idNumber: "SECRET-ID", race: "SECRET-RACE", address: "SECRET-HOME" }, { name: "Old Director", position: "Director", resignationDate: "2020-01-01" }], executives: [{ name: "lindiwe mokoena", position: "Chief executive" }], shareholders: [{ name: "Silent Holder", shareholding: "60" }] },
  legalCompliance: { bbbeeLevel: "Level 2", taxNumber: "SECRET-TAX", taxClearancePin: "SECRET-PIN" },
  financialOverview: { incomeTurnoverCurrent: "R 92 000 000", incomeTurnoverPrevious: "R 74 000 000" },
  contactDetails: { contactName: "Lindiwe Mokoena", email: "info@oceanblue.example", mobile: "SECRET-MOBILE" },
  documents: { taxClearanceCert: "https://files.example/SECRET-FILE", bbbeeCert: "https://files.example/b" },
  verification: { taxClearanceCert: { expiryDate: soon }, bbbeeCert: { expiryDate: "2020-01-01" } },
}

test("the version you send holds nothing private, and names only clients who agreed", () => {
  const p = sharedProfile(data), text = JSON.stringify(p)
  expect(text).not.toMatch(/SECRET|private@|92|74 000|Silent Holder|Dintle|Moyo|Old Director/)
  expect(p.clients).toEqual(["Siyakha Builders"])
  expect(p.offerings[0].name).toBe("Crushed aggregate")
  expect(p.people).toEqual([{ name: "Lindiwe Mokoena", role: "Chief executive, Chairperson" }])
  expect(p.facts.map((f) => f.value)).toEqual(["Mining, Construction and 1 more", "Northern Cape", "Medium", "12 years", "Level 2"])
  expect(p.compliance.map((d) => d.label)).toEqual(["Tax Clearance Certificate"]) // the expired B-BBEE certificate isn't offered
})

test("the owner also sees every client, expired documents and turnover", () => {
  const all = ownerExtras(data)
  expect(all.clients).toHaveLength(3)
  expect(all.compliance.map((d) => d.state).sort()).toEqual(["expired", "soon"])
  expect(all.turnover.map((t) => t.value)).toEqual([74000000, 92000000])
  expect(ownerExtras({}).turnover).toEqual([])
})

test("switching to the version you send takes the private parts off the page", () => {
  render(<ProfileView data={data} owner onEdit={() => {}} onOutput={() => {}} />)
  expect(screen.getByRole("region", { name: "Turnover" })).toBeTruthy(); expect(screen.getByText("Dintle Roads")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "The version you send" }))
  expect(screen.queryByRole("region", { name: "Turnover" })).toBeNull(); expect(screen.queryByText("Dintle Roads")).toBeNull(); expect(screen.queryByText("All your answers")).toBeNull()
  expect(document.body.textContent).not.toMatch(/SECRET/)
  expect(document.body.textContent).toMatch(/may be able to open more than this/)
})

test("download and print use the chosen document; Escape closes and returns to the button", () => {
  const onOutput = jest.fn(); render(<ProfileView data={data} owner onOutput={onOutput} />)
  const opener = screen.getByRole("button", { name: "Download or print" }); fireEvent.click(opener)
  const dialog = within(screen.getByRole("dialog"))
  fireEvent.click(dialog.getByRole("button", { name: "Print" })); expect(onOutput).toHaveBeenLastCalledWith("companyProfile", true)
  fireEvent.click(dialog.getByLabelText(/Company registers/)); fireEvent.click(dialog.getByRole("button", { name: "Download Excel" })); expect(onOutput).toHaveBeenLastCalledWith("registersXlsx")
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" }); expect(screen.queryByRole("dialog")).toBeNull(); expect(document.activeElement).toBe(opener)
})

test("a team member can't download the full profile or registers; someone looking in gets no switch or downloads", () => {
  const { unmount } = render(<ProfileView data={data} onOutput={() => {}} />); fireEvent.click(screen.getByRole("button", { name: "Download or print" }))
  expect(within(screen.getByRole("dialog")).getAllByRole("radio")).toHaveLength(1); unmount()
  render(<ProfileView data={data} external onOutput={() => {}} />)
  expect(screen.queryByRole("button", { name: "Download or print" })).toBeNull(); expect(screen.queryByRole("button", { name: "The version you send" })).toBeNull(); expect(screen.queryByRole("button", { name: "Edit" })).toBeNull()
})

test("an empty profile and an NGO both open", () => {
  const { unmount } = render(<ProfileView data={{}} owner onOutput={() => {}} />); expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Your organisation"); unmount()
  const ngo = sharedProfile({ entityOverview: { registeredName: "Thrive", mission: "Food for schools" }, productsServices: { programmes: [{ name: "Breakfast club", objective: "Daily meals" }] }, legalCompliance: { npoNumber: "123-456" } }, true)
  expect(ngo.about).toBe("Food for schools"); expect(ngo.offerings[0].name).toBe("Breakfast club"); expect(ngo.facts).toEqual([{ label: "NPO number", value: "123-456" }])
})

test("the PDF drops characters its font can't print", () => {
  expect(plain("40\u00A0000 t → site – “ok” 🚀")).toBe("40 000 t to site – “ok” ")
  expect(jsPDF).toBeDefined(); expect(typeof drawCompanyProfile).toBe("function")
})
