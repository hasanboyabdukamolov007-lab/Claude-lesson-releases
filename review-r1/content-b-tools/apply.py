import json, re, sys, importlib, os
sys.path.insert(0, os.path.dirname(__file__))
from common import assemble
WT = "/home/claude/wt/content-b"
LES = WT + "/content/lessons/"

TERMS = r"(tool|toollar|connector|connectorlar|skill|skilllar|input|diff|sandbox|workflow|prompt|promptlar|commit|token|tokenlar|agent|plugin|artifact|server|deploy|eval|log|webhook|endpoint|subagent|cron|timer|schema|bot|script|skript|tag|test|backup|rollback|hosting|repo|README|issue)"
def uzfix(s):
    s = re.sub(r"([oOgG])\u2018", lambda m: m.group(1) + "\u02bb", s)
    s = s.replace("\u2019", "\u02bc")
    s = re.sub(r"\b" + TERMS + r"\u02bc(?=[a-zʻ])", lambda m: m.group(1), s, flags=re.I)
    return s

def walk(x, f, key=None):
    if isinstance(x, str): return x if key == "re" else f(x)
    if isinstance(x, list): return [walk(v, f, key) for v in x]
    if isinstance(x, dict): return {k: walk(v, f, k) for k, v in x.items()}
    return x

MODULES = sys.argv[1:] or [m[2:-3] for m in sorted(os.listdir(os.path.dirname(__file__))) if m.startswith("l_") and m.endswith(".py")]
for name in MODULES:
    mod = importlib.import_module("l_" + name.replace("-", "_"))
    if hasattr(mod, "lesson"):
        data = assemble(mod.lesson())
    else:
        data = mod.patch(json.load(open(LES + name + ".json")))
    data["locales"]["uz"] = walk(data["locales"]["uz"], uzfix)
    left = [m for m in re.findall(r".{0,15}\u2018.{0,5}", json.dumps(data["locales"]["uz"], ensure_ascii=False))]
    if left: print(name, "left ‘:", left[:5])
    with open(LES + data["id"] + ".json", "w", encoding="utf8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2); fh.write("\n")
    print("wrote", data["id"], data["order"])
