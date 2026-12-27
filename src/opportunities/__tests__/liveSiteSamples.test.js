import { renderHook, waitFor } from "@testing-library/react";
import { useRecords } from "../engine";
import { useFundingData } from "../../funding/sme/fundingData";

let mockAllowed = true;
jest.mock("../../utils/siteMode", () => ({ samplesAllowed: () => mockAllowed, isLocalDev: () => false, devBypassOn: () => false }));
jest.mock("../../firebaseConfig", () => ({ auth: {}, db: {} }));
jest.mock("../../services/settingsSync", () => ({ PERSON: "p", linkSetting: () => () => {}, saveSetting: () => {} }));
jest.mock("firebase/auth", () => ({ onAuthStateChanged: (_a, f) => { f(null); return () => {}; }, getAuth: () => ({}) }));
jest.mock("../../funding/services/fundingRequestService", () => ({ listMyRequests: async () => [] }));

test("the live site shows no sample tenders, calls, events or funders; the test site does", async () => {
  mockAllowed = false;
  expect(renderHook(() => useRecords()).result.current).toEqual([]);
  const live = renderHook(() => useFundingData());
  await waitFor(() => expect(live.result.current.loading).toBe(false));
  expect(live.result.current).toMatchObject({ matches: [], sampleMatches: false, scoreInfo: null, closedCount: 0 });
  mockAllowed = true;
  expect(renderHook(() => useRecords()).result.current.length).toBeGreaterThan(10);
  const demo = renderHook(() => useFundingData());
  await waitFor(() => expect(demo.result.current.matches?.length).toBeGreaterThan(0));
});
