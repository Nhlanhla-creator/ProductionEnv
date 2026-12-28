// The admin badge says which data the member lists show, and asks before it shows real members (ADM-07, 28 Dec 2026).

let mockSite = "tuts-7ea8c"
jest.mock("firebase/firestore", () => ({ getFirestore: () => "live database" }))
jest.mock("../../../firebaseConfig", () => ({ db: { app: { options: { get projectId() { return mockSite } } } } }))
jest.mock("../../../productionConfig", () => ({ productionApp: { options: { projectId: "production-environment-cf7da" } } }))

let box, root, service
async function show() {
  jest.resetModules()
  const { createRoot: create } = require("react-dom/client")
  const { act: run } = require("react-dom/test-utils")
  const ReactNow = require("react")
  service = require("../../../services/databaseService").default
  const Badge = require("../DatabaseBadge").default
  box = document.createElement("div"); root = create(box)
  await run(async () => { root.render(ReactNow.createElement(Badge)) })
  return { press: () => run(async () => { box.querySelector("button").click() }) }
}
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); mockSite = "tuts-7ea8c"; global.IS_REACT_ACT_ENVIRONMENT = true })

test("a new visit starts on test data, even when an earlier one was left on live", async () => {
  localStorage.setItem("selectedDatabase", "production")
  await show()
  expect(box.textContent).toBe("TEST DATA")
  expect(service.getFirestore()).not.toBe("live database")
})

test("it asks before showing live data, and No changes nothing", async () => {
  const { press } = await show()
  window.confirm = jest.fn(() => false)
  await press()
  expect(window.confirm).toHaveBeenCalledTimes(1)
  expect(box.textContent).toBe("TEST DATA")
  expect(service.getFirestore()).not.toBe("live database")
})

test("Yes shows live data and says so; going back doesn't ask", async () => {
  const { press } = await show()
  window.confirm = jest.fn(() => true)
  await press()
  expect(box.textContent).toBe("LIVE DATA")
  expect(service.getFirestore()).toBe("live database")
  await press()
  expect(box.textContent).toBe("TEST DATA")
  expect(window.confirm).toHaveBeenCalledTimes(1)
})

test("on bigmarketplace.africa it says live data and there is nothing to switch", async () => {
  mockSite = "production-environment-cf7da"
  await show()
  expect(box.textContent).toBe("LIVE DATA")
  expect(box.querySelector("button")).toBeNull()
})
