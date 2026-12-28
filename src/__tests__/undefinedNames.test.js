/**
 * Every name a page uses must exist. A missing one passes the build, then the page opens blank:
 * that happened to every catalyst's My Profile (`blankProfile`) and to the supplier search on new requests, 28 Dec 2026.
 */
import fs from "fs"
import path from "path"

const { parse } = require("@babel/parser")
const traverse = require("@babel/traverse").default

const SRC = path.join(__dirname, "..")
// Old files that no page loads. Don't add to this list: fix the file instead.
const UNUSED = ["smses/MyCustomerMatches/filter-customer.js", "smses/SMSEDashboard/use-profile.js", "utils/migrateUsersToCompanies.js", "utils/profileAccess.js"]
const KNOWN = new Set([
  ...Object.getOwnPropertyNames(globalThis), "arguments", "module", "exports", "require", "process", "fetch",
  "IntersectionObserver", "ResizeObserver", "MediaRecorder", "Notification", "SpeechSynthesisUtterance", "speechSynthesis",
  "TextEncoder", "TextDecoder", "Response", "Request", "crypto", "structuredClone", "matchMedia", "Path2D", "google", "CSS", "ClipboardItem", "BroadcastChannel",
])

const filesIn = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const at = path.join(dir, e.name)
  if (e.isDirectory()) return e.name === "__tests__" ? [] : filesIn(at)
  return /\.jsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [at] : []
})

function missingNames(code) {
  const missing = new Set()
  traverse(parse(code, { sourceType: "module", plugins: ["jsx"], errorRecovery: true }), {
    ReferencedIdentifier(at) {
      const { name } = at.node
      if (at.isJSXIdentifier() && /^[a-z]/.test(name)) return
      if (at.parentPath.isUnaryExpression({ operator: "typeof" })) return
      if (!KNOWN.has(name) && !at.scope.hasBinding(name)) missing.add(name)
    },
  })
  return [...missing]
}

test("the check itself notices a missing name", () => {
  expect(missingNames("const a = 1; export default () => <Card v={a} w={gone} />")).toEqual(["Card", "gone"])
})

test("no file uses a name that isn't defined or imported", () => {
  const found = filesIn(SRC)
    .filter((f) => !UNUSED.includes(path.relative(SRC, f).split(path.sep).join("/")))
    .flatMap((f) => missingNames(fs.readFileSync(f, "utf8")).map((n) => `${path.relative(SRC, f)}: ${n}`))
  expect(found).toEqual([])
}, 120000)
