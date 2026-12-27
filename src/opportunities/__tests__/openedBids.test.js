import { act, renderHook } from "@testing-library/react";
import { useBidsReceived, useMyPublished } from "../corporateTenders";

const mockListeners = [];
jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: { uid: "corp" } }, db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: (_db, name) => name, where: jest.fn(), query: (name) => name,
  onSnapshot: (name, next, error) => { mockListeners.push({ name, next, error }); return () => {}; },
}));
beforeEach(() => { mockListeners.length = 0; });
const latest = (name) => mockListeners.filter((l) => l.name === name).pop();
// As Firestore gives it: a server time that isn't confirmed yet reads as null, unless an estimate is asked for
const tender = (confirmed) => ({ docs: [{ id: "corp_t", data: (o) => ({ status: "closed", bids_opened_at: confirmed || o?.serverTimestamps === "estimate" ? "time" : null }) }] });

test("the bids are asked for only once the database has confirmed they are open", () => {
  const { result } = renderHook(() => { const shown = useMyPublished("corp"); return useBidsReceived("corp", Object.keys(shown).filter((id) => shown[id].opened)); });
  act(() => latest("opportunities").next(tender(false)));
  expect(latest("tenderBids")).toBeUndefined();
  act(() => latest("opportunities").next(tender(true)));
  act(() => latest("tenderBids").next({ docs: [{ id: "corp_t_sme", data: () => ({ price: 5 }) }] }));
  expect(result.current.corp_t).toHaveLength(1);
});

test("bids that couldn't be loaded are told apart from no bids", () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  const onError = jest.fn();
  const { result } = renderHook(() => useBidsReceived("corp", ["corp_t"], onError));
  expect(result.current.corp_t).toBeUndefined();
  act(() => latest("tenderBids").error(new Error("no")));
  expect(result.current.corp_t).toBeNull();
  expect(onError).toHaveBeenCalledTimes(1);
});
