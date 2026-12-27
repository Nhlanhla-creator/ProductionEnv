/** @jest-environment node */
const { generateKeyPairSync } = require("crypto")
const { connectFirebase, projectName, readSettings } = require("../../../backend/services/firebaseSettings")

// A throwaway key made for this run only.
const pem = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" })
const inFile = pem.replace(/\n/g, "\\n")
const EMAIL = "firebase-adminsdk-x1@tuts-7ea8c.iam.gserviceaccount.com"
const env = (over = {}) => ({ FIREBASE_PROJECT_ID: "tuts-7ea8c", FIREBASE_CLIENT_EMAIL: EMAIL, FIREBASE_PRIVATE_KEY: inFile, ...over })
const said = (over) => readSettings(env(over)).problems.map((p) => `${p.setting} ${p.problem}`)

test("settings pasted as asked are fine", () => {
  expect(readSettings(env())).toMatchObject({ projectId: "tuts-7ea8c", clientEmail: EMAIL, problems: [] })
})

test("quotes, commas, spaces, line names, real line breaks or the whole file don't matter", () => {
  const file = JSON.stringify({ project_id: "tuts-7ea8c", client_email: EMAIL, private_key: pem })
  for (const over of [
    { FIREBASE_PROJECT_ID: ' "tuts-7ea8c", ', FIREBASE_CLIENT_EMAIL: `"${EMAIL}",\n`, FIREBASE_PRIVATE_KEY: `"${inFile}",` },
    { FIREBASE_PROJECT_ID: '"project_id": "tuts-7ea8c",', FIREBASE_CLIENT_EMAIL: `"client_email": "${EMAIL}",`, FIREBASE_PRIVATE_KEY: `"private_key": "${inFile}",` },
    { FIREBASE_PRIVATE_KEY: pem },
    { FIREBASE_PROJECT_ID: file, FIREBASE_CLIENT_EMAIL: file, FIREBASE_PRIVATE_KEY: file },
  ]) {
    const s = readSettings(env(over))
    expect(s.problems).toEqual([])
    expect([s.projectId, s.clientEmail, s.key.trim()]).toEqual(["tuts-7ea8c", EMAIL, pem.trim()])
  }
})

test("each wrong setting is named with what is wrong", () => {
  expect(said({ FIREBASE_PROJECT_ID: "", FIREBASE_CLIENT_EMAIL: "", FIREBASE_PRIVATE_KEY: "" })).toEqual(["FIREBASE_PROJECT_ID is missing", "FIREBASE_CLIENT_EMAIL is missing", "FIREBASE_PRIVATE_KEY is missing"])
  expect(said({ FIREBASE_CLIENT_EMAIL: "someone@gmail.com" })[0]).toMatch(/isn't the client_email/)
  expect(said({ FIREBASE_CLIENT_EMAIL: "x@production-environment-cf7da.iam.gserviceaccount.com" })[0]).toMatch(/different Firebase project/)
  expect(said({ FIREBASE_PRIVATE_KEY: inFile.slice(0, 400) })[0]).toMatch(/cut off/)
  expect(said({ FIREBASE_PRIVATE_KEY: inFile.replace(/^-+BEGIN[^-]+-+/, "") })[0]).toMatch(/BEGIN/)
  expect(said({ FIREBASE_PRIVATE_KEY: inFile.slice(0, 300) + inFile.slice(900) })[0]).toMatch(/can't be read/)
})

test("a problem never repeats any part of a value, and stops the connection", () => {
  const bad = { FIREBASE_PROJECT_ID: "Secret Project!", FIREBASE_CLIENT_EMAIL: "secret@example.com", FIREBASE_PRIVATE_KEY: "secretkey" }
  expect(said(bad)).toHaveLength(3)
  expect(said(bad).join(" ")).not.toMatch(/secret/i)
  expect(connectFirebase(env(bad))).toBe(null)
})

test("the default App Engine account counts as the project's own", () => {
  expect(said({ FIREBASE_CLIENT_EMAIL: "tuts-7ea8c@appspot.gserviceaccount.com" })).toEqual([])
})

test("sign-in uses the cleaned project, and a wrong one is never swapped for the test project", () => {
  expect(projectName({ FIREBASE_PROJECT_ID: '"tuts-7ea8c",' })).toBe("tuts-7ea8c")
  expect(projectName({ FIREBASE_PROJECT_ID: "Wrong One" })).toBe("Wrong One")
  expect(projectName({})).toBe("tuts-7ea8c")
})
