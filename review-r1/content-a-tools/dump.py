import json,sys
d=json.load(open(sys.argv[1]))
loc=sys.argv[2]
L=d['locales'][loc]
print(d['id'],d['level'],d['order'],d['minutes'])
if loc=='en': print('RUBRIC:',d['rubric'])
print('TITLE:',L['title']); print('GOAL:',L['goal'])
for i,b in enumerate(L['blocks']):
  t=b['type']
  if t in('heading','paragraph','tip'): print(f'[{i}]{t}: {b["text"]}')
  elif t=='list': print(f'[{i}]list:'); [print('  -',x) for x in b['items']]
  elif t=='compare': print(f'[{i}]compare WEAK: {b["weak"]}\n   STRONG: {b["strong"]}')
  elif t=='diagram': print(f'[{i}]diagram {b["layout"]}: '+' | '.join(x['title']+' / '+x['note'] for x in b['items']))
  else: print(f'[{i}]',b)
print('PRACTICE:',L['practice'])
for i,s in enumerate(L.get('teach',[])): print(f'T{i}(f{s.get("focus")}): {s["say"]}')
for i,c in enumerate(L.get('checks',[])):
  k=c['kind']; print(f'C{i} {k}: {c["q"]}')
  if k in('choice','multi'):
    for j,o in enumerate(c['options']): print(f'   {j}. {o}')
    print('   ANS:',c.get('answer',c.get('answers')))
  if k=='order': [print('   >',x) for x in c['items']]
  if k=='fill': print('   accept:',c['accept'],'hint:',c.get('hint'))
  if k=='lab':
    [print('   step:',x) for x in c['steps']]
    [print('   expect:',e['label'],e['any']) for e in c['expect']]
    print('   minChars',c.get('minChars'))
  print('   WHY:',c['why'])
