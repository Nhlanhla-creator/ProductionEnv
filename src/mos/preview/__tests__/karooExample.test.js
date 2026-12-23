import { KAROO_DIVS, withExampleName } from "../karoo";

const saved = (prefix) => Object.entries(KAROO_DIVS).map(([id, d]) => ({
  id, name: d.name.replace("Karoo Ridge", prefix), sites: d.sites, contracts: [{ id: "c1", name: `Work for ${prefix} Mining`, client: `${prefix} Mining` }],
}));

test("a setup saved under the example's old name opens with the new one", () => {
  const out = withExampleName("setup:divisions", saved("Oldname"));
  expect(out.map((d) => d.name)).toEqual(Object.values(KAROO_DIVS).map((d) => d.name));
  expect(JSON.stringify(out)).not.toContain("Oldname");
  expect(out[0].contracts[0].client).toBe("Karoo Ridge Mining");
  expect(out[0].sites).toEqual(KAROO_DIVS.k1.sites);
});

test("every other record is left alone", () => {
  const now = saved("Karoo Ridge");
  expect(withExampleName("setup:divisions", now)).toBe(now);
  const own = [{ id: "d1", name: "Oldname Mining", sites: [] }];
  expect(withExampleName("setup:divisions", own)).toBe(own);
  const renamed = saved("Oldname"); renamed[1].name = "My own division";
  expect(withExampleName("setup:divisions", renamed)).toBe(renamed);
  const other = saved("Oldname");
  expect(withExampleName("risk:register", other)).toBe(other);
});
