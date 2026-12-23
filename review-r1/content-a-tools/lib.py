import json, os, re
ROOT = "/home/claude/wt/content-a/content/lessons"
A = "[ʻʼ‘’'`]?"  # any apostrophe, optional

def load(i):
    return json.load(open(os.path.join(ROOT, i + ".json"), encoding="utf8"))

def save(d):
    p = os.path.join(ROOT, d["id"] + ".json")
    with open(p, "w", encoding="utf8") as f:
        json.dump(d, f, ensure_ascii=False, indent=2)
        f.write("\n")

def ch(q, options, answer, why, optionWhy):
    assert len(options) == len(optionWhy), q
    assert 0 <= answer < len(options)
    return {"kind": "choice", "q": q, "options": options, "answer": answer, "why": why, "optionWhy": optionWhy}

def mu(q, options, answers, why, optionWhy):
    assert len(options) == len(optionWhy), q
    return {"kind": "multi", "q": q, "options": options, "answers": answers, "why": why, "optionWhy": optionWhy}

def order(q, items, why):
    return {"kind": "order", "q": q, "items": items, "why": why}

def fill(q, accept, why, hint=None):
    d = {"kind": "fill", "q": q, "accept": accept, "why": why}
    if hint: d["hint"] = hint
    return d

def lab(q, steps, expect, why, patterns=None, minWords=None, minChars=80, who="learner"):
    d = {"kind": "lab", "q": q, "steps": steps, "expect": expect, "minChars": minChars, "why": why, "who": who}
    if patterns: d["patterns"] = patterns
    if minWords: d["minWords"] = minWords
    for p in patterns or []:
        re.compile(p["re"].replace("\\p{L}", "a"))
    return d

def ex(label, any_, mn=None):
    d = {"label": label, "any": any_}
    if mn: d["min"] = mn
    return d

def pat(label, r, flags="iu", mn=None):
    d = {"label": label, "re": r, "flags": flags}
    if mn: d["min"] = mn
    return d

def teach(steps):
    return [{"say": s, "focus": f} for f, s in steps]

def setblock(loc, i, **kw):
    b = loc["blocks"][i]
    for k, v in kw.items():
        assert k in b, (i, k, b)
        b[k] = v

def U(s):
    """uz text: o'/g' -> ʻ, other ' -> ʼ, ~ -> ʼ (tutuq after o/g, e.g. Pro~ga)."""
    if isinstance(s, list):
        return [U(x) for x in s]
    s = re.sub(r"([oOgG])'", lambda m: m.group(1) + "ʻ", s)
    s = s.replace("'", "ʼ").replace("~", "ʼ")
    return s
