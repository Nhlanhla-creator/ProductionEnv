import fs from "fs";
import path from "path";

// A cap table is saved under the company's own id, with no smeId field. A page that searches the
// collection finds nothing, and the stricter Firestore rules refuse the search.
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(path.join(dir, e.name)) : /\.jsx?$/.test(e.name) && !dir.includes("__tests__") ? [path.join(dir, e.name)] : []);

test("cap tables are read by company id, never searched", () => {
  const searching = files("src").filter((f) => /collection\(\s*db\s*,\s*["']cap-table["']/.test(fs.readFileSync(f, "utf8")));
  expect(searching).toEqual([]);
});
