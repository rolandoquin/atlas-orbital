import csv, leer_gente as g
from collections import defaultdict
csv.field_size_limit(10**9)
B='/home/claude/fuentes/celebs/package/data/'
pan={}
for r in csv.DictReader(open(B+'pantheon.tsv',encoding='utf8'),delimiter='\t'): pan[r['en_curid']]=r
es=defaultdict(list)
for r in csv.reader(open(B+'langs/wikilangs.tsv',encoding='utf8'),delimiter='\t'):
    if len(r)>=3 and r[1]=='es' and r[0] in pan: es[g.plano(r[2])].append(r[0]); pan[r[0]]['es']=r[2]
for k,r in pan.items(): es[g.plano(r['name'])].append(k)
import re
def busca(n):
    p=g.plano(n); 
    if p in es: return es[p][0]
    return None
if __name__=='__main__':
    P,I,E,_=g.leer(); ok=no=0; faltan=[]
    for p,v in P.items():
        for x in v:
            k=busca(x['n'])
            if not k: no+=1; faltan.append((p,x)); continue
            ok+=1; r=pan[k]; x['pan']=k
            y=r['birthyear'].strip()
            try: yy=int(float(y))
            except: yy=None
            if yy is not None and x['a'] is not None and abs(yy-x['a'])>(12 if x['ap'] else 0): print('AÑO',p,x['n'],x['a'],'pantheon',yy,r['name'],r['occupation'])
            if x['lu'] and x['lu'][1] is not None and r['LAT'].strip():
                try: d=g.km(x['lu'][1],x['lu'][2],float(r['LAT']),float(r['LON']))
                except: continue
                if d>70: print('LUGAR',p,x['n'],x['lu'],'pantheon',r['birthcity'],r['countryName'],r['LAT'],r['LON'],round(d))
    print(ok,no)
