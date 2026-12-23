import fs from "fs";
import path from "path";
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import { samplesAllowed } from "../../utils/siteMode";
import { useBuyerProfile } from "../hooks/useBuyerProfile";
import { useESDCohorts } from "../hooks/useESDCohorts";
import { useProcurementInteractions } from "../hooks/useProcurementInteractions";
import { useProcurementMatches } from "../hooks/useProcurementMatches";
import { useProcurementTenders } from "../hooks/useProcurementTenders";
import ProcurementProfileSummary from "../UniversalProfile/ProcurementProfileSummary";

jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: null }, db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn(), doc: jest.fn(), query: jest.fn(), where: jest.fn(), orderBy: jest.fn(), addDoc: jest.fn(), deleteDoc: jest.fn(), onSnapshot: jest.fn(() => () => {}),
  setDoc: jest.fn(), updateDoc: jest.fn(), serverTimestamp: jest.fn(),
  getDoc: () => Promise.resolve({ exists: () => false }),
  getDocs: () => Promise.resolve(Object.assign([], { docs: [], empty: true })),
}));
jest.mock("../../utils/siteMode", () => ({ samplesAllowed: jest.fn() }));
jest.mock("react-router-dom", () => ({ useNavigate: () => jest.fn() }), { virtual: true });

beforeEach(() => localStorage.clear());

const loaded = async (hook) => {
  const r = renderHook(hook);
  await waitFor(() => expect(r.result.current.loading).toBe(false));
  return r.result.current;
};

test("a new buyer's profile is empty, on every site", () => {
  [true, false].forEach((on) => {
    samplesAllowed.mockReturnValue(on);
    const { result } = renderHook(() => useBuyerProfile());
    expect(result.current.profile.organisation).toEqual({});
    expect(result.current.stateInfo.completionPercentage).toBeLessThan(100);
  });
});

test("live site: no sample suppliers, tenders, programmes or requests", async () => {
  samplesAllowed.mockReturnValue(false);
  expect((await loaded(() => useProcurementMatches())).suppliers).toEqual([]);
  expect(renderHook(() => useProcurementTenders()).result.current.tenders).toEqual([]);
  expect(renderHook(() => useESDCohorts()).result.current.cohorts).toEqual([]);
  const i = renderHook(() => useProcurementInteractions()).result.current;
  expect([i.interactions, i.stageDecisions, i.portalHandoffs]).toEqual([[], [], []]);
});

test("test site: every sample says so, and none is marked verified", async () => {
  samplesAllowed.mockReturnValue(true);
  const { suppliers } = await loaded(() => useProcurementMatches());
  expect(suppliers.length).toBeGreaterThan(0);
  suppliers.forEach((s) => { expect(s.name).toMatch(/\(sample\)$/); expect(s.verified).toBe(false); });
  const t = renderHook(() => useProcurementTenders());
  await waitFor(() => expect(t.result.current.tenders[0].bidsCount).toBeGreaterThan(0));
  t.result.current.tenders.forEach((x) => {
    expect(x.tenderName).toMatch(/\(sample\)$/);
    x.respondents.forEach((r) => expect(r.name).toMatch(/\(sample\)$/));
  });
});

test("the profile summary never fills in an answer nobody gave", () => {
  render(<ProcurementProfileSummary profile={{}} stateInfo={{}} onEdit={() => {}} onEditSection={() => {}} />);
  expect(screen.getAllByText("Not provided").length).toBeGreaterThan(5);
  expect(screen.queryByText(/Example Mining|example\.com/)).toBeNull();
});

test("no real company is used as sample data in BIG Prism", () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === "__tests__" ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const hits = walk(path.join(__dirname, "..")).filter((f) => /anglo/i.test(fs.readFileSync(f, "utf8")));
  expect(hits).toEqual([]);
});
