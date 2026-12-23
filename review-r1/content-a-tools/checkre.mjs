import fs from "node:fs";
const dir = "/home/claude/wt/content-a/content/lessons/";
for (const f of fs.readdirSync(dir)) {
  const d = JSON.parse(fs.readFileSync(dir + f, "utf8"));
  for (const [loc, L] of Object.entries(d.locales)) for (const [i, c] of (L.checks || []).entries())
    for (const p of c.patterns || []) { try { new RegExp(p.re, p.flags ?? ""); } catch (e) { console.log(f, loc, i, p.label, e.message); } }
}
console.log("re check done");
