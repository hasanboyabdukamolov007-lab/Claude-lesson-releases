"""Bilingual helpers: each helper returns {"uz": ..., "en": ...}."""

def _bi(uz, en):
    return {"uz": uz, "en": en}

# ---- blocks
def H(uz, en): return _bi({"type": "heading", "text": uz}, {"type": "heading", "text": en})
def P(uz, en): return _bi({"type": "paragraph", "text": uz}, {"type": "paragraph", "text": en})
def TIP(uz, en): return _bi({"type": "tip", "text": uz}, {"type": "tip", "text": en})
def CMP(wuz, suz, wen, sen): return _bi({"type": "compare", "weak": wuz, "strong": suz}, {"type": "compare", "weak": wen, "strong": sen})
def L(pairs):
    """pairs: list of (uz, en) or a plain string used for both (code lines)."""
    uz, en = [], []
    for p in pairs:
        if isinstance(p, str): uz.append(p); en.append(p)
        else: uz.append(p[0]); en.append(p[1])
    return _bi({"type": "list", "items": uz}, {"type": "list", "items": en})
def D(layout, items):
    """items: (title_uz, note_uz, title_en, note_en)"""
    return _bi({"type": "diagram", "layout": layout, "items": [{"title": a, "note": b} for a, b, _, _ in items]},
               {"type": "diagram", "layout": layout, "items": [{"title": c, "note": d} for _, _, c, d in items]})

# ---- teach
def T(focus, uz, en): return _bi({"say": uz, "focus": focus}, {"say": en, "focus": focus})

# ---- checks
def _fillwhy(opts, why):
    return [(o[0], o[1], o[2] or why[0], o[3] or why[1]) for o in opts]

def choice(q, opts, answer, why):
    """q=(uz,en); opts=[(uz,en,why_uz,why_en)]; why=(uz,en)"""
    opts = _fillwhy(opts, why)
    return _bi(
        {"kind": "choice", "q": q[0], "options": [o[0] for o in opts], "answer": answer, "why": why[0], "optionWhy": [o[2] for o in opts]},
        {"kind": "choice", "q": q[1], "options": [o[1] for o in opts], "answer": answer, "why": why[1], "optionWhy": [o[3] for o in opts]},
    )

def multi(q, opts, answers, why):
    opts = _fillwhy(opts, why)
    return _bi(
        {"kind": "multi", "q": q[0], "options": [o[0] for o in opts], "answers": answers, "why": why[0], "optionWhy": [o[2] for o in opts]},
        {"kind": "multi", "q": q[1], "options": [o[1] for o in opts], "answers": answers, "why": why[1], "optionWhy": [o[3] for o in opts]},
    )

def order(q, items, why):
    return _bi({"kind": "order", "q": q[0], "items": [i[0] for i in items], "why": why[0]},
               {"kind": "order", "q": q[1], "items": [i[1] for i in items], "why": why[1]})

def fill(q, accept, why, hint=None):
    """accept: list used for both locales (or (uz_list, en_list))."""
    if isinstance(accept, tuple): au, ae = accept
    else: au = ae = accept
    u = {"kind": "fill", "q": q[0], "accept": au, "why": why[0]}
    e = {"kind": "fill", "q": q[1], "accept": ae, "why": why[1]}
    if hint: u["hint"], e["hint"] = hint
    return _bi(u, e)

def lab(q, steps, expect, why, min_chars=120, patterns=None, min_words=None, who="learner"):
    """steps=[(uz,en)]; expect=[(label_uz,label_en,[any...], min?)]; patterns=[(label_uz,label_en,re,flags,min)]"""
    out = {}
    for i, loc in enumerate(("uz", "en")):
        c = {"kind": "lab", "q": q[i], "steps": [s[i] for s in steps], "who": who}
        ex = []
        for e in expect:
            item = {"label": e[i], "any": e[2]}
            if len(e) > 3 and e[3]: item["min"] = e[3]
            ex.append(item)
        c["expect"] = ex
        if patterns:
            ps = []
            for p in patterns:
                item = {"label": p[i], "re": p[2]}
                if p[3]: item["flags"] = p[3]
                if p[4] and p[4] > 1: item["min"] = p[4]
                ps.append(item)
            c["patterns"] = ps
        if min_words: c["minWords"] = min_words
        c["minChars"] = min_chars
        c["why"] = why[i]
        out[loc] = c
    return out

def split(items):
    return [x["uz"] for x in items], [x["en"] for x in items]


def assemble(spec):
    """spec: id, level, order, minutes, rubric, title, goal, practice (uz,en), blocks/teach/checks (bilingual lists)."""
    locs = {}
    for i, loc in enumerate(("uz", "en")):
        locs[loc] = {
            "title": spec["title"][i],
            "goal": spec["goal"][i],
            "blocks": [b[loc] for b in spec["blocks"]],
            "practice": spec["practice"][i],
            "status": "reviewed",
            "teach": [t[loc] for t in spec["teach"]],
            "checks": [c[loc] for c in spec["checks"]],
        }
    return {"id": spec["id"], "level": spec["level"], "order": spec["order"], "minutes": spec["minutes"],
            "rubric": spec["rubric"], "locales": locs}
