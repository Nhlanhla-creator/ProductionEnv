import { loadTeam, nameOf } from "../companyMeetings";
import { fromMeetingAction, named } from "../../preview/actionModel";

let mockDocs = {}, mockTeam = [];
jest.mock("../../../firebaseConfig", () => ({ auth: { currentUser: { uid: "me", email: "me@x.co", displayName: "" } }, db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: () => ({}), query: () => ({}), where: () => ({}), onSnapshot: () => () => {}, runTransaction: async () => {},
  doc: (db, path) => path,
  getDoc: async (path) => { if (mockDocs[path] === "refused") throw new Error("refused"); return { exists: () => !!mockDocs[path], data: () => mockDocs[path] }; },
  getDocs: async () => ({ docs: mockTeam.map((x) => ({ id: x.id, data: () => x })) }),
}));
const alone = async () => ({ companyId: null });

test("the signed-in person is listed by name, not by email address", async () => {
  mockDocs = { universalProfiles: { contactDetails: { contactName: "Lindiwe Ndlovu" } }, users: { username: "lindi" } };
  expect(await loadTeam(alone)).toEqual([{ uid: "me", name: "Lindiwe Ndlovu", email: "me@x.co" }]);
  mockDocs = { universalProfiles: "refused", users: { username: "lindi" } };
  expect((await loadTeam(alone))[0].name).toBe("lindi");
});
test("each person is listed once", async () => {
  mockDocs = { universalProfiles: { contactDetails: { contactName: "Lindiwe Ndlovu" } } };
  mockTeam = [{ id: "me", email: "me@x.co" }, { id: "u2", firstName: "Busi", lastName: "Mthembu", email: "b@x.co" }];
  expect((await loadTeam(async () => ({ companyId: "c" }))).map((t) => t.name)).toEqual(["Lindiwe Ndlovu", "Busi Mthembu"]);
  expect(nameOf()).toBe("");
});
test("an owner saved as an email address shows by name", () => {
  expect(named([{ owner: "me@x.co", ownerUid: "me" }, { owner: "Kgomotso" }], [{ uid: "me", name: "Lindiwe Ndlovu" }]).map((a) => a.owner)).toEqual(["Lindiwe Ndlovu", "Kgomotso"]);
});
test("a finished company action is finished in the register, whichever word its record uses", () => {
  const m = { id: "m", title: "RAP" };
  expect(["Done", "completed", "In Progress"].map((status) => fromMeetingAction({ id: "a1", status }, m).status)).toEqual(["done", "done", "open"]);
});
