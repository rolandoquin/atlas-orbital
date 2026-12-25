import json,glob,html,re,os
def limpio(t):
    t=html.unescape(t or ''); t=re.sub(r'<br\s*/?>',' | ',t); t=re.sub(r'<[^>]+>','',t); return re.sub(r'\s+',' ',t.replace('\xa0',' ')).strip()
F={}
for f in glob.glob('/home/claude/fuentes/factbook.json/*/*.json'):
    r=f.split('/')[-2]
    if r in('meta','oceans','world'): continue
    j=json.load(open(f)); F[os.path.basename(f)[:-5]]=j
def g(j,*k):
    o=j
    for x in k:
        if not isinstance(o,dict) or x not in o: return ''
        o=o[x]
    if isinstance(o,dict): o=o.get('text','')
    return limpio(o)
def pre(j,s,k):  # el subcampo más nuevo ("Real GDP per capita 2024")
    o=j.get(s,{}).get(k,{})
    if 'text' in o: return limpio(o['text'])
    L=[(re.search(r'(\d{4})$',x),x) for x in o]; L=[(int(m.group(1)),x) for m,x in L if m]
    for _,x in sorted(L,reverse=True):
        t=limpio(o[x].get('text',''))
        if t and 'NA' not in t[:4]: return t
    return ''
M=json.load(open('/home/claude/s/data/mundo.json'))['paises']; ISO2={p['c']:p for p in M if p.get('c')}
tld={}
for k,j in F.items():
    t=g(j,'Communications','Internet country code'); m=re.search(r'\.([a-z]{2})\b',t); tld[k]=(m.group(1).upper() if m else None)
arreglo={'UK':'GB','EU':None}
C={}
for k,t in tld.items():
    t=arreglo.get(t,t)
    if t in ISO2 and t not in C: C[t]=k
if __name__=='__main__':
    print(len(F),'entradas',len(C),'emparejadas')
    print('sin par en el factbook:',[(p['i'],p['c'],p['n']) for p in M if p.get('c') and p['c'] not in C])
    us=set(C.values()); print('factbook sin usar:',[(k,g(j,'Government','Country name','conventional short form')[:30],tld[k]) for k,j in F.items() if k not in us])
