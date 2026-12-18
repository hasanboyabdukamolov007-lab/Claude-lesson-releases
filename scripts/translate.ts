/**
 * Translates lessons and site strings from English into the other supported languages with Claude.
 * Translations are marked "machine" and the site says so until a person reviews them.
 * A translation is redone when its English source changed (sourceHash).
 *
 *   npm run content:translate                 every language, every lesson
 *   npm run content:translate -- ru ja        only these languages
 *   npm run content:translate -- --dry        list what would be translated, spend nothing
 *
 * Needs credentials: ant auth login   # or set ANTHROPIC_API_KEY
 */
import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { LessonLocaleSchema, LessonSchema } from "../src/lib/content-schema";
import { LOCALES, languages } from "../src/lib/i18n";
import { MODEL } from "../src/lib/claude";
import { sha256 } from "../src/lib/security";

const args = process.argv.slice(2);
const dry = args.includes("--dry");
const only = args.filter((a) => !a.startsWith("--"));
const targets = LOCALES.filter((l) => l !== "en" && l !== "uz" && (!only.length || only.includes(l)));
const names = Object.fromEntries(languages().map((l) => [l.code, l.english]));
const client = dry ? null : new Anthropic();

const Translated = LessonLocaleSchema.omit({ status: true, sourceHash: true });

async function translate<T extends z.ZodType>(schema: T, data: unknown, lang: string, what: string): Promise<z.infer<T>> {
  const res = await client!.beta.messages.parse({
    model: MODEL(),
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: "low", format: betaZodOutputFormat(schema) },
    system: [
      `Translate ${what} for Mahorat, a course on using Claude professionally, from English into ${names[lang]} (${lang}).`,
      "Keep the JSON structure and every field; translate only the text values. Keep product names as they are: Claude, Claude Code, Cowork, Projects, Artifacts, Research, Skills, connectors, plugins, MCP, Anthropic.",
      "Write natural, plain language for working professionals, in the tone of the English text. Prompt examples inside the lesson are translated too, so the learner can use them in their language.",
      "Keep {placeholders} in curly braces unchanged. Keep every focus number in teach exactly as it is.",
    ].join("\n"),
    messages: [{ role: "user", content: JSON.stringify(data) }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error(`no translation (${res.stop_reason})`);
  return res.parsed_output;
}

const dir = path.join(process.cwd(), "content", "lessons");
let todo = 0;
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const p = path.join(dir, file);
  const lesson = LessonSchema.parse(JSON.parse(fs.readFileSync(p, "utf8")));
  const en = lesson.locales.en;
  if (!en) continue;
  const source = { title: en.title, goal: en.goal, blocks: en.blocks, practice: en.practice, ...(en.teach ? { teach: en.teach } : {}) };
  const hash = sha256(JSON.stringify(source));
  for (const lang of targets) {
    const have = lesson.locales[lang];
    if (have && (have.status === "reviewed" || have.sourceHash === hash)) continue;
    todo++;
    if (dry) {
      console.log(`would translate ${lesson.id} -> ${lang}`);
      continue;
    }
    const out = await translate(Translated, source, lang, "one lesson, including what the teacher says in each step (teach)");
    lesson.locales[lang] = LessonLocaleSchema.parse({ ...out, status: "machine", sourceHash: hash });
    fs.writeFileSync(p, JSON.stringify(lesson, null, 2) + "\n");
    console.log(`translated ${lesson.id} -> ${lang}`);
  }
}

// Site strings: fill keys that a language does not have yet.
const uiDir = path.join(process.cwd(), "content", "ui-site");
const enUi = JSON.parse(fs.readFileSync(path.join(uiDir, "en.json"), "utf8")) as Record<string, string>;
for (const lang of targets) {
  const file = path.join(uiDir, `${lang}.json`);
  const have = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>) : {};
  const missing = Object.fromEntries(Object.entries(enUi).filter(([k]) => !(k in have)));
  if (!Object.keys(missing).length) continue;
  todo++;
  if (dry) {
    console.log(`would translate ${Object.keys(missing).length} site strings -> ${lang}`);
    continue;
  }
  const schema = z.object(Object.fromEntries(Object.keys(missing).map((k) => [k, z.string()])));
  const out = await translate(schema, missing, lang, "the interface strings of a website");
  fs.writeFileSync(file, JSON.stringify({ ...have, ...out }, null, 2) + "\n");
  console.log(`translated site strings -> ${lang}`);
}
console.log(dry ? `${todo} item(s) to translate` : "done");
