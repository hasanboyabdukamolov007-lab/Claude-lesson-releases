import json,sys
def dump(f,loc='en',teach=False):
    d=json.load(open(f)); L=d['locales'][loc]
    print(f"### {d['id']} L{d['level']} o{d['order']} {d['minutes']}min | {L['title']}\nGOAL: {L['goal']}")
    for i,b in enumerate(L['blocks']):
        t=b['type']
        if t in('heading','paragraph','tip'): print(f"[{i}]{t}: {b['text']}")
        elif t=='list': print(f"[{i}]list: "+" | ".join(b['items']))
        elif t=='compare': print(f"[{i}]cmp W: {b['weak']} || S: {b['strong']}")
        elif t=='diagram': print(f"[{i}]diag: "+" | ".join(x['title']+': '+x['note'] for x in b['items']))
        else: print(f"[{i}]{t}")
    print("PRACTICE:",L['practice'])
    for i,c in enumerate(L.get('checks',[])):
        print(f"C{i} {c['kind']}: {c['q']}")
        for k in('options','items','steps','accept'):
            if k in c: print("   ",k, c[k])
        for k in ('answer','answers','expect','minChars'):
            if k in c: print("   ",k,c[k])
        print("    why:",c['why'])
    if teach:
        for s in L.get('teach',[]): print(f"  T({s.get('focus')}): {s['say']}")
for f in sys.argv[2:]: dump(f, sys.argv[1], True); print()
