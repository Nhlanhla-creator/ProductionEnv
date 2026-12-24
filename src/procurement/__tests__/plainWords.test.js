import fs from "fs";
import path from "path";
import { render, screen } from "@testing-library/react";
import { day, dayAndTime, say } from "../data/words";
import { ourName } from "../hooks/useOurName";
import { withPortalFromSettings } from "../hooks/useBuyerProfile";
import PortalRegistrationModal from "../StageGate/PortalRegistrationModal";
import ProcurementRequestsPage from "../ProcurementWorkflow/ProcurementRequestsPage";

let mockTenders = [];
jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: null }, db: {} }));
jest.mock("react-router-dom", () => ({ Link: ({ to, children, ...rest }) => <a href={to} {...rest}>{children}</a>, useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../hooks/useProcurementTenders", () => ({ useProcurementTenders: () => ({ tenders: mockTenders }), getTodayDateString: () => "2026-12-24" }));

test("dates read 27 Dec 2026, and a missing or broken one says so", () => {
  expect(day("2026-12-27")).toBe("27 Dec 2026");
  expect(day("2026-01-01")).toBe("1 Jan 2026");
  expect(day(new Date(2026, 11, 5, 9, 3))).toBe("5 Dec 2026");
  expect(dayAndTime(new Date(2026, 11, 5, 9, 3).toISOString())).toBe("5 Dec 2026, 09:03");
  ["", null, undefined, "soon", "2026-13-40"].forEach((v) => expect(day(v, "—")).toBe("—"));
});

test("saved values show in plain words; people's own words stay as typed", () => {
  expect(say("Portal Submission")).toBe("Registering with us");
  expect(say("Our own wording")).toBe("Our own wording");
  expect(say("constructor")).toBe("constructor");
  expect(say(undefined)).toBeUndefined();
});

test("every choice the pop-ups save has plain words", () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  const lists = [
    ["ESDCohorts/CohortDetailView.js", "NO_PROGRESSION_REASONS"], ["ESDCohorts/AddMemberModal.js", "FIVE_C_CONSTRAINTS"],
    ["ESDCohorts/NewInterventionModal.js", "GAP_TEMPLATES"], ["ESDCohorts/NewInterventionModal.js", "FUNDING_SOURCES"],
    ["Interactions/RFIDialogModal.js", "RFI_TYPES"], ["StageGate/StageDecisionModal.js", "GATE_TYPES"],
    ["StageGate/StageDecisionModal.js", "REJECTION_CODES"], ["StageGate/PortalRegistrationModal.js", "HANDOFF_STATUSES"],
  ];
  lists.forEach(([file, name]) => {
    const values = read(file).split(`const ${name} = [`)[1].split("\n]")[0].match(/"[^"]+"/g).map((v) => v.slice(1, -1));
    expect(values.length).toBeGreaterThan(3);
    values.forEach((v) => expect([v, say(v)]).not.toEqual([v, v]));
  });
});

test("the menu and header show the organisation, or the name chosen at sign-up, never User", () => {
  expect(ourName({ organisation: { tradingName: "Example Mining", registeredName: "Example Mining (Pty) Ltd" } }, { username: "thandi" })).toBe("Example Mining");
  expect(ourName({ organisation: {} }, { username: " Corporate Test " })).toBe("Corporate Test");
  expect(ourName(undefined, null)).toBeNull();
});

test("an address saved only in Settings moves to the profile, and never replaces the profile's own", () => {
  const old = { portalUrl: "https://old.example.com", registrationInstructions: "Please register your organisation on our sourcing portal using..." };
  expect(withPortalFromSettings(undefined, old).currentEnvironment.portalUrl).toBe("https://old.example.com");
  expect(withPortalFromSettings(undefined, old).demandContext).toEqual({});
  const own = { currentEnvironment: { portalUrl: "https://new.example.com" } };
  expect(withPortalFromSettings(own, old)).toBe(own);
  const cleared = { currentEnvironment: { portalUrl: "" } };
  expect(withPortalFromSettings(cleared, old)).toBe(cleared);
  expect(withPortalFromSettings(undefined, undefined)).toBeUndefined();
});

test("registering a supplier shows the profile's address, with nowhere else to type one", () => {
  const { container, rerender } = render(<PortalRegistrationModal isOpen supplier={{ id: "s1", name: "One" }} buyerProfile={{ currentEnvironment: { portalUrl: "https://new.example.com" } }} onClose={() => {}} onSaveHandoff={() => {}} />);
  expect(screen.getByText("https://new.example.com").closest("a").href).toBe("https://new.example.com/");
  expect(container.querySelector('input[type="url"]')).toBeNull();
  rerender(<PortalRegistrationModal isOpen supplier={{ id: "s1", name: "One" }} buyerProfile={{}} onClose={() => {}} onSaveHandoff={() => {}} />);
  expect(screen.getByText("Add it in our profile").getAttribute("href")).toBe("/procurement/profile");
});

test("each tender value carries its label for the phone card, with plain dates", () => {
  mockTenders = [{ id: "t", tenderName: "Haul road repairs", tenderNumber: "RFP-1", department: "Mining", dueDate: "2026-12-27", revisedDueDate: "2027-01-10", computedStatus: "Open", bidsCount: 0, respondents: [] }];
  const { container } = render(<ProcurementRequestsPage />);
  const cells = Object.fromEntries([...container.querySelectorAll("td[data-label]")].map((td) => [td.dataset.label, td.textContent.trim()]));
  expect(cells).toMatchObject({ Number: "RFP-1", Department: "Mining", Briefing: "—", Closes: "27 Dec 2026", "New closing date": "10 Jan 2027", Status: "Open" });
  expect(container.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
});
