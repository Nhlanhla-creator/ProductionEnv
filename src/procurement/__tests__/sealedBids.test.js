import { act, fireEvent, render, screen } from "@testing-library/react";
import ProcurementRequestsPage from "../ProcurementWorkflow/ProcurementRequestsPage";

let mockTender = {};
const mockOpen = jest.fn(() => Promise.resolve(true));
jest.mock("../../firebaseConfig", () => ({ auth: { currentUser: null }, db: {} }));
jest.mock("react-router-dom", () => ({ Link: ({ to, children, ...rest }) => <a href={to} {...rest}>{children}</a>, useNavigate: () => jest.fn() }), { virtual: true });
jest.mock("../hooks/useProcurementTenders", () => ({ useProcurementTenders: () => ({ tenders: [mockTender], shared: true, openTenderBids: mockOpen }), getTodayDateString: () => "2026-12-24" }));
const base = { id: "t", tenderName: "Haul roads", tenderNumber: "T-1", dueDate: "2099-01-15", dueTime: "12:00", publishedAt: "2026-12-24", respondents: [], bidsCount: 0, sealed: true };
const openWindow = () => { render(<ProcurementRequestsPage />); fireEvent.click(screen.getByText("Sealed")); };

test("bids stay sealed while a tender is open", () => {
  mockTender = { ...base, computedStatus: "Open" };
  openWindow();
  expect(screen.getByText(/sealed until the tender closes/)).toBeTruthy();
  expect(screen.queryByText("Open the bids")).toBeNull();
});

test("after closing, the bids open only once the corporate confirms", async () => {
  mockTender = { ...base, computedStatus: "Closed" };
  openWindow();
  fireEvent.click(screen.getByText("Open the bids"));
  expect(mockOpen).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(screen.getByText("Yes, open the bids")); });
  expect(mockOpen).toHaveBeenCalledWith("t");
});

test("once opened, the tender can't be changed or reopened", () => {
  mockTender = { ...base, computedStatus: "Closed", statusOverride: "Closed", sealed: false, opened: true };
  render(<ProcurementRequestsPage />);
  fireEvent.click(screen.getByText("Haul roads"));
  expect(screen.queryByText("Edit")).toBeNull();
  expect(screen.queryByText("Open again")).toBeNull();
  expect(screen.getByText(/can't be changed or opened again/)).toBeTruthy();
});
