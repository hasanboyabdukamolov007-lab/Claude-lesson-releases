import type { CODE_LANGS } from "@/lib/content-schema";

export type CodeLang = (typeof CODE_LANGS)[number];
/** A token class: k keyword, s string, c comment, n number or literal, p property (JSON key), f flag, m command, v variable. "" is plain text. */
export type Tok = "" | "k" | "s" | "c" | "n" | "p" | "f" | "m" | "v";
export type Token = [Tok, string];

/** What each language is called on the code panel's header when no file name is given. */
export const LANG_LABEL: Record<CodeLang, string> = {
  bash: "Bash",
  powershell: "PowerShell",
  json: "JSON",
  js: "JavaScript",
  ts: "TypeScript",
  py: "Python",
  http: "HTTP",
  yaml: "YAML",
  md: "Markdown",
  text: "",
};

/** Commands typed into a terminal (shown with a terminal icon), as opposed to files. */
export const isShell = (lang: CodeLang) => lang === "bash" || lang === "powershell";

const JS_KW = new Set(
  "import from export default const let var function return async await if else for of in while new class extends try catch finally throw typeof instanceof switch case break continue type interface as".split(" "),
);
const JS_LIT = new Set(["true", "false", "null", "undefined", "this"]);
const PY_KW = new Set("import from as def return async await if elif else for in while class try except finally raise with lambda pass not and or is yield global".split(" "));
const PY_LIT = new Set(["True", "False", "None", "self"]);
const PS_KW = new Set("if else elseif foreach for while function param return try catch finally throw".split(" "));
const SH_KW = new Set("if then else fi for do done while case esac function export".split(" "));

type Rule = [Tok | "word", RegExp];
// Every rule is a sticky regex with no nested quantifiers, so a scan is linear in the length of the code.
const STR_D: Rule = ["s", /"(?:[^"\\\n]|\\.)*"?/y];
const STR_S: Rule = ["s", /'(?:[^'\\\n]|\\.)*'?/y];
const STR_B: Rule = ["s", /`(?:[^`\\]|\\.)*`?/y];
const NUM: Rule = ["n", /\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b/y];
const WORD: Rule = ["word", /[A-Za-z_$][\w$]*/y];
const HASH_C: Rule = ["c", /#[^\n]*/y];

const RULES: Record<CodeLang, Rule[]> = {
  js: [["c", /\/\/[^\n]*/y], ["c", /\/\*[\s\S]*?(?:\*\/|$)/y], STR_D, STR_S, STR_B, NUM, WORD],
  ts: [["c", /\/\/[^\n]*/y], ["c", /\/\*[\s\S]*?(?:\*\/|$)/y], STR_D, STR_S, STR_B, NUM, WORD],
  py: [HASH_C, ["s", /"""[\s\S]*?(?:"""|$)/y], STR_D, STR_S, NUM, WORD],
  json: [["p", /"(?:[^"\\\n]|\\.)*"(?=[ \t]*:)/y], STR_D, ["n", /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/y], ["n", /\b(?:true|false|null)\b/y]],
  bash: [HASH_C, STR_D, STR_S, ["v", /\$\{?[A-Za-z_][\w]*\}?/y], ["f", /(?<![\w-])--?[A-Za-z][\w-]*/y], WORD],
  powershell: [HASH_C, STR_D, STR_S, ["v", /\$(?:env:)?[A-Za-z_][\w]*/y], ["f", /(?<![\w-])-[A-Za-z][\w-]*/y], WORD],
  yaml: [HASH_C, ["p", /[A-Za-z_][\w.-]*(?=[ \t]*:(?:[ \t]|$))/my], STR_D, STR_S, NUM],
  http: [["k", /^(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/my], ["p", /^[A-Za-z][\w-]*(?=:[ \t])/my], STR_D, NUM],
  md: [["k", /^#{1,6}[ \t][^\n]*/my], ["s", /`[^`\n]*`/y], ["c", /^>[^\n]*/my]],
  text: [],
};

function wordClass(lang: CodeLang, w: string, atLineStart: boolean): Tok {
  switch (lang) {
    case "js":
    case "ts":
      return JS_KW.has(w) ? "k" : JS_LIT.has(w) ? "n" : "";
    case "py":
      return PY_KW.has(w) ? "k" : PY_LIT.has(w) ? "n" : "";
    case "bash":
      return SH_KW.has(w) ? "k" : atLineStart ? "m" : "";
    case "powershell":
      return PS_KW.has(w.toLowerCase()) ? "k" : atLineStart ? "m" : "";
    default:
      return "";
  }
}

/**
 * Splits code into coloured tokens for a calm, light syntax colouring: comments, strings, numbers, keywords,
 * JSON keys, and for shell commands the command and its flags. Unknown text stays plain.
 */
export function highlight(code: string, lang: CodeLang): Token[] {
  const rules = RULES[lang] ?? [];
  const out: Token[] = [];
  const push = (t: Tok, v: string) => {
    const last = out[out.length - 1];
    if (last && last[0] === t) last[1] += v;
    else out.push([t, v]);
  };
  let i = 0;
  let lineStart = true; // no word yet on this line (for shell commands)
  while (i < code.length) {
    let hit = false;
    for (const [t, re] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (!m || m.index !== i || !m[0]) continue;
      if (t === "word") {
        push(wordClass(lang, m[0], lineStart), m[0]);
        lineStart = false;
      } else {
        push(t, m[0]);
        if (t !== "c") lineStart = false;
      }
      i += m[0].length;
      hit = true;
      break;
    }
    if (hit) continue;
    const ch = code[i];
    if (ch === "\n") lineStart = true;
    else if (!/[ \t]/.test(ch) && ch !== "|" && ch !== ";" && ch !== "&") {
      if (ch !== "." && ch !== "\\" && ch !== "/" && ch !== ":") lineStart = false;
    } else if (ch === "|" || ch === ";" || ch === "&") lineStart = true;
    push("", ch);
    i++;
  }
  return out;
}
