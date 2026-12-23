/**
 * One-time import of the claude.ai prototype's lesson and UI text into this repo's content files.
 * Usage: npm run content:import -- /path/to/prototype   (the folder holding content.js and i18n.js)
 * The prototype files are plain data assignments; they are evaluated in an empty sandbox with no access to Node.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { LessonSchema, type Block, type Lesson } from "../src/lib/content-schema";

type RawBlock = { h?: string; p?: string; l?: string[]; c?: { b: string; g: string }; tip?: string; g?: { k: "flow" | "grid"; it: [string, string][] } };
type RawLocale = { t: string; goal: string; b: RawBlock[]; pr: string };

const dir = process.argv[2];
if (!dir) throw new Error("Pass the prototype folder: npm run content:import -- <folder>");

const sandbox: Record<string, unknown> = {};
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const file of ["i18n.js", "content.js"]) {
  vm.runInContext(fs.readFileSync(path.join(dir, file), "utf8"), sandbox, { timeout: 2000 });
}
const LIST = sandbox.LIST as [number, string, number, string, string][];
const LS = sandbox.LS as Record<string, { ck: string } & Record<string, RawLocale>>;
const LANGS = sandbox.LANGS as [string, string, string][];
const T = sandbox.T as Record<string, Record<string, string>>;

function block(b: RawBlock): Block {
  if (b.h !== undefined) return { type: "heading", text: b.h };
  if (b.p !== undefined) return { type: "paragraph", text: b.p };
  if (b.l !== undefined) return { type: "list", items: b.l };
  if (b.c !== undefined) return { type: "compare", weak: b.c.b, strong: b.c.g };
  if (b.tip !== undefined) return { type: "tip", text: b.tip };
  if (b.g !== undefined) return { type: "diagram", layout: b.g.k, items: b.g.it.map(([title, note]) => ({ title, note })) };
  throw new Error("Unknown block: " + JSON.stringify(b));
}

const out = path.resolve("content");
fs.mkdirSync(path.join(out, "lessons"), { recursive: true });
fs.mkdirSync(path.join(out, "ui"), { recursive: true });

LIST.forEach(([level, id, minutes], order) => {
  const raw = LS[id];
  if (!raw) throw new Error("Missing lesson body: " + id);
  const locales: Lesson["locales"] = {};
  for (const lang of Object.keys(raw)) {
    if (lang === "ck") continue;
    const l = raw[lang];
    locales[lang] = { title: l.t, goal: l.goal, blocks: l.b.map(block), practice: l.pr, status: "reviewed" };
  }
  const lesson = LessonSchema.parse({ id, level, order, minutes, rubric: raw.ck, locales });
  fs.writeFileSync(path.join(out, "lessons", `${id}.json`), JSON.stringify(lesson, null, 2) + "\n");
});

fs.writeFileSync(
  path.join(out, "languages.json"),
  JSON.stringify(LANGS.map(([code, name, english]) => ({ code, name, english })), null, 2) + "\n",
);
for (const [code, strings] of Object.entries(T)) {
  fs.writeFileSync(path.join(out, "ui", `${code}.json`), JSON.stringify(strings, null, 2) + "\n");
}
console.log(`Imported ${LIST.length} lessons and ${Object.keys(T).length} UI languages into ${out}`);
