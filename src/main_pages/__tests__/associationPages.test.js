// ASC-11: the public pages for associations promise only what works today (product owner, 28 Dec 2026).
import fs from "fs"
import path from "path"

test.each(["HowItWorksAssociations.js", "Solutions/SolutionsAssociations.js"])("%s promises nothing that isn't built", (file) => {
  const page = fs.readFileSync(path.join(__dirname, "..", file), "utf8")
  expect(page).not.toMatch(/trusted by|leading associations|\/5 rating|renewal|committee|approval workflow|multi-factor|online applications|fees & billing/i)
})
