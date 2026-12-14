#!/usr/bin/env node
/**
 * Reports banned colours (old sand, beige, yellow and navy values) in the files or folders given.
 * The list lives in src/design/kit.js (BANNED). Usage:
 *   node scripts/check-colours.mjs src/ventures src/design
 * Exits 1 when any banned colour is found, so it can gate a restyled section.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const kit = readFileSync(new URL("../src/design/kit.js", import.meta.url), "utf8");
const listText = kit.slice(kit.indexOf("export const BANNED"), kit.indexOf("];", kit.indexOf("export const BANNED")));
const banned = [...listText.matchAll(/"(#[0-9a-f]{6})"/gi)].map((m) => m[1].toLowerCase());

const files = [];
const walk = (p) => {
  const s = statSync(p);
  if (s.isDirectory()) readdirSync(p).forEach((f) => walk(join(p, f)));
  else if ([".js", ".jsx", ".css"].includes(extname(p)) && !p.endsWith("design/kit.js")) files.push(p);
};
process.argv.slice(2).forEach(walk);

let found = 0;
for (const f of files) {
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    const hits = (line.match(/#[0-9a-f]{6}\b/gi) || []).filter((h) => banned.includes(h.toLowerCase()));
    if (hits.length) {
      found += hits.length;
      console.log(`${f}:${i + 1}  ${[...new Set(hits)].join(", ")}`);
    }
  });
}
console.log(found ? `\n${found} banned colour use(s) in ${files.length} file(s).` : `No banned colours in ${files.length} file(s).`);
process.exit(found ? 1 : 0);
