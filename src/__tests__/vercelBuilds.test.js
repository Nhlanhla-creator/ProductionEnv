import fs from "fs"
import path from "path"
import * as mm from "minimatch"

// Vercel allows 100 builds a day on the free plan. Only main, and branches named preview/..., may use one.
const match = mm.minimatch || mm.default || mm
const rules = JSON.parse(fs.readFileSync(path.join(process.cwd(), "vercel.json"), "utf8")).git.deploymentEnabled
// Vercel's rule: when several patterns match, one that is true is enough; a branch that matches none is built.
const builds = (branch) => { const hits = Object.keys(rules).filter((p) => match(branch, p)); return !hits.length || hits.some((p) => rules[p]) }

test("the live site is still built from main", () => expect(builds("main")).toBe(true))
test("a branch asks for a preview by its name", () => expect(builds("preview/cmf-documents")).toBe(true))
test.each(["fix/cv-not-checked", "feat/privacy-interns", "claude/some-task-x1", "next", "chore/a/b"])("%s uses no build", (b) => expect(builds(b)).toBe(false))
