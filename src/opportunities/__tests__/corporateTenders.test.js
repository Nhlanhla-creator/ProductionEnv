import fs from "fs";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { closingMoment, isBigFile, openBids, publicTender, publishGaps, rand, savePublished, showRand, TENDER_DOCUMENTS } from "../corporateTenders";
import { freePicks, howToSubmit, isOpen, mayBidForCorporates } from "../bids/bidsLogic";
import { calendarItems, keepDates } from "../engine";
import SendBid, { SentBid } from "../bids/SendBid";
import TenderForm from "../../procurement/ProcurementWorkflow/TenderForm";
import BidDetail from "../../procurement/ProcurementWorkflow/BidDetail";
import { DOCUMENT_SYNC_CONFIG } from "../../utils/documentLocations";

const mockWrites = [];
let mockFail = false;
jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "sme1" } }, db: {} }));
jest.mock("../../services/settingsSync", () => ({ PERSON: "p", linkSetting: () => () => {}, saveSetting: () => {} }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: () => () => {}, getAuth: () => ({}) }));
jest.mock("firebase/storage", () => ({ getStorage: () => ({}) }));
jest.mock("firebase/firestore", () => {
  const mockPut = (how) => (ref, data) => { if (mockFail) return Promise.reject(new Error("no")); mockWrites.push([how, ref, data]); return Promise.resolve(); };
  return {
    collection: jest.fn(), query: jest.fn(), where: jest.fn(), getDoc: jest.fn(), onSnapshot: () => () => {}, serverTimestamp: () => "NOW",
    doc: (_db, ...path) => path.join("/"), Timestamp: { fromDate: (d) => ({ toDate: () => d }) },
    setDoc: mockPut("set"), updateDoc: mockPut("update"), deleteDoc: mockPut("delete"),
    writeBatch: () => { const list = []; return { set: (r, d) => list.push(["set", r, d]), update: (r, d) => list.push(["update", r, d]), commit: async () => { if (mockFail) throw new Error("no"); mockWrites.push(...list); } }; },
  };
});
beforeEach(() => { mockWrites.length = 0; mockFail = false; });

const future = "2099-01-15";
const draft = { id: "tnd_1", tenderName: "Haul road repairs", overview: "Grade 14 km", category: "Construction & Civil Works", province: "Limpopo", dueDate: future, dueTime: "15:30", department: "Secret team", documents: ["B-BBEE Certificate"], value: 900000, audience: "big_ecosystem" };

test("a tender closes at South African time", () => {
  expect(closingMoment("2027-01-15", "15:30").toISOString()).toBe("2027-01-15T13:30:00.000Z");
  expect(closingMoment("2027-01-15", "").toISOString()).toBe("2027-01-15T10:00:00.000Z");
});

test("a tender can't be published until suppliers would have what they need", () => {
  expect(publishGaps(draft)).toEqual({});
  expect(Object.keys(publishGaps({}))).toEqual(["tenderName", "overview", "category", "province", "dueDate"]);
  expect(publishGaps({ ...draft, dueDate: "2020-01-01" }).dueDate).toMatch(/still to come/);
  expect(publishGaps({ ...draft, dueDate: "2020-01-01", revisedDueDate: future })).toEqual({});
  expect(publishGaps({ ...draft, respondBy: "portal", respondUrl: "http://x.co.za" }).respondUrl).toBeTruthy();
  expect(publishGaps({ ...draft, packUrl: "javascript:alert(1)" }).packUrl).toBeTruthy();
});

test("suppliers never get the department or the list of who was invited, and the fields match the database rule", () => {
  const out = publicTender(draft, { issuerId: "corp", issuerName: "Example Mining", savedBy: "corp" });
  expect(JSON.stringify(out)).not.toMatch(/Secret team|invited/);
  expect(out).toMatchObject({ issuer_id: "corp", submission_method: "big", status: "published", province: "Limpopo", estimated_value_max: 900000 });
  expect(publicTender({ ...draft, province: "National" }, {}).province).toBeNull();
  const rule = fs.readFileSync("src/firestore.rules", "utf8").split("function tenderFields(d)")[1].split("])")[0];
  [...Object.keys(out), "published_at", "updated_at"].forEach((k) => expect(rule).toContain(`'${k}'`));
});

test("both copies are saved together, and only preferred suppliers are invited", async () => {
  await savePublished({ record: { ...draft, audience: "preferred_suppliers" }, issuerName: "Example Mining", preferredIds: ["s1", "s2"], first: true });
  expect(mockWrites.map(([how, ref]) => `${how} ${ref}`)).toEqual(["set bigPrism/sme1/tenders/tnd_1", "set opportunities/sme1_tnd_1", "set tenderInvites/sme1_tnd_1_s1", "set tenderInvites/sme1_tnd_1_s2"]);
  mockWrites.length = 0;
  await savePublished({ record: draft, issuerName: "Example Mining", first: false });
  expect(mockWrites[1][0]).toBe("update");
  expect(mockWrites[1][2]).not.toHaveProperty("published_at");
});

test("every document a corporate can ask for has a place in My Documents", () => TENDER_DOCUMENTS.forEach((d) => expect(DOCUMENT_SYNC_CONFIG).toHaveProperty([d])));

test("prices are read as rand, or refused", () => {
  [["250 000", 250000], ["R1 250 000,50", 1250000.5], ["1,250,000.50", 1250000.5], ["1250000", 1250000]].forEach(([t, n]) => expect(rand(t)).toBe(n));
  ["", "0", "-5", "about 5m", "1.250.000", "10 - 20"].forEach((t) => expect(rand(t)).toBeNull());
  expect(showRand(1250000)).toBe("R1 250 000");
});

test("free plans see every corporate tender; NGOs only when they earn income", () => {
  const a = (id, corporate) => ({ o: { id, corporate } });
  expect(freePicks([a(1), a(2), a(3), a(4), a(5, true), a(6), a(7, true)]).map((x) => x.o.id)).toEqual([1, 2, 3, 5, 7]);
  expect(mayBidForCorporates({}, false)).toBe(true);
  expect(mayBidForCorporates({}, true)).toBe(false);
  expect(mayBidForCorporates({ earnsIncome: true }, true)).toBe(true);
  expect(howToSubmit({ submission_method: "big" })[0]).toMatch(/Send my bid/);
  expect(isOpen({ type: "tender", status: "published", corporate: true, closing_datetime: new Date(Date.now() - 6e4).toISOString() })).toBe(false);
});

test("the dates of a followed corporate tender stay in the calendar", () => {
  const mine = keepDates({ followed: ["c1"], saved: [], bids: {} }, { id: "c1", corporate: true, type: "tender", title: "Roads", issuer_name: "Example", closing_datetime: new Date(4e12).toISOString() });
  expect(calendarItems([], mine).length).toBeGreaterThan(0);
});

const file = "https://firebasestorage.googleapis.com/v0/b/x/o/bee.pdf";
const tender = { id: "corp_tnd_1", issuer_id: "corp", issuer_name: "Example Mining", title: "Haul road repairs", status: "published", closing_datetime: "2099-01-15T10:00:00.000Z", returnables: ["B-BBEE Certificate", "Tax Clearance Certificate"] };

test("a bid sends the price, message and only documents on file", async () => {
  const sent = jest.fn();
  render(<SendBid tender={tender} profile={{ documents: { bbbeeCert: file } }} company="OceanBlue" onBack={() => {}} onSent={sent} />);
  fireEvent.click(screen.getByText("Send my bid", { selector: "button" }));
  expect(screen.getByRole("alert").textContent).toMatch(/price/);
  expect(mockWrites).toHaveLength(0);
  fireEvent.change(screen.getByLabelText(/total price/), { target: { value: "250 000" } });
  expect(screen.getByLabelText(/Tax Clearance/).disabled).toBe(true);
  await act(async () => { fireEvent.click(screen.getByText("Send my bid", { selector: "button" })); });
  expect(mockWrites[0][1]).toBe("tenderBids/corp_tnd_1_sme1");
  expect(mockWrites[0][2]).toMatchObject({ price: 250000, bidderName: "OceanBlue", issuerId: "corp", documents: [{ label: "B-BBEE Certificate", url: file }] });
  expect(sent).toHaveBeenCalled();
});

test("a bid that wasn't saved says so and stays on screen", async () => {
  mockFail = true;
  jest.spyOn(console, "error").mockImplementation(() => {});
  const sent = jest.fn();
  render(<SendBid tender={tender} profile={{}} company="OceanBlue" onBack={() => {}} onSent={sent} />);
  fireEvent.change(screen.getByLabelText(/total price/), { target: { value: "5" } });
  await act(async () => { fireEvent.click(screen.getByText("Send my bid", { selector: "button" })); });
  expect(screen.getByRole("alert").textContent).toMatch(/wasn't sent/);
  expect(sent).not.toHaveBeenCalled();
});

test("withdrawing asks first, and a closed tender's bid can't be changed", async () => {
  const bid = { tenderId: tender.id, price: 5, issuerName: "Example Mining", sentAt: "2026-12-24T08:00:00.000Z" };
  const { rerender } = render(<SentBid bid={bid} tender={tender} onChange={() => {}} />);
  fireEvent.click(screen.getByText("Withdraw it"));
  expect(mockWrites).toHaveLength(0);
  await act(async () => { fireEvent.click(screen.getByText("Yes, withdraw")); });
  expect(mockWrites[0].slice(0, 2)).toEqual(["delete", "tenderBids/corp_tnd_1_sme1"]);
  rerender(<SentBid bid={bid} tender={{ ...tender, closing_datetime: "2020-01-01T00:00:00Z" }} onChange={() => {}} />);
  expect(screen.queryByText("Change my bid")).toBeNull();
});

test("the form saves a draft with only a name, but publishes only when complete", async () => {
  const onSave = jest.fn(() => Promise.resolve(true)); const onPublish = jest.fn(() => Promise.resolve(true));
  render(<TenderForm shared preferredCount={0} onSave={onSave} onPublish={onPublish} onCancel={() => {}} />);
  fireEvent.change(screen.getByLabelText("Tender name *"), { target: { value: "Roads" } });
  await act(async () => { fireEvent.click(screen.getByText("Publish")); });
  expect(onPublish).not.toHaveBeenCalled();
  expect(screen.getByText("Say what the work is")).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByText("Save as draft")); });
  expect(onSave).toHaveBeenCalledTimes(1);
});

test("nobody is invited by mistake: preferred only, with no preferred suppliers, is stopped; so is a sample or a nameless corporate", async () => {
  const onPublish = jest.fn(() => Promise.resolve(true));
  const go = async (props, tender) => { const { unmount } = render(<TenderForm shared tender={tender} onSave={onPublish} onPublish={onPublish} onCancel={() => {}} {...props} />); await act(async () => { fireEvent.click(screen.getByText("Publish")); }); unmount(); };
  await go({ preferredCount: 0 }, { ...draft, audience: "preferred_suppliers" });
  await go({ preferredCount: null }, { ...draft, audience: "preferred_suppliers" });
  await go({ preferredCount: 3 }, { ...draft, tenderName: "Roads (sample)" });
  await go({ preferredCount: 3, hasName: false }, draft);
  expect(onPublish).not.toHaveBeenCalled();
  await go({ preferredCount: 3 }, { ...draft, audience: "preferred_suppliers" });
  expect(onPublish).toHaveBeenCalledTimes(1);
});

test("a corporate only gets links to files in BIG's storage", () => {
  expect(isBigFile("https://evil.example/firebasestorage.googleapis.com/x")).toBe(false);
  const { container } = render(<BidDetail supplier={{ name: "One", bid: { price: 5, sentAt: "2026-12-24T08:00:00.000Z", documents: [{ label: "Good", url: file }, { label: "Bad", url: "javascript:alert(1)" }] } }} needed={["Good", "Bad"]} onClose={() => {}} />);
  expect([...container.querySelectorAll("a")].map((a) => a.textContent)).toEqual(["Good"]);
  expect(container.textContent).toMatch(/asked for these too: Bad/);
});

test("opening the bids is one change to the suppliers' copy, and nothing else", async () => {
  await openBids("sme1_tnd_1");
  expect(mockWrites).toEqual([["update", "opportunities/sme1_tnd_1", { bids_opened_at: "NOW", updated_at: "NOW", saved_by: "sme1" }]]);
});
