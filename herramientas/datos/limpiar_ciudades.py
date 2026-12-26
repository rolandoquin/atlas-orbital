"""Saca de data/cities.csv las ciudades repetidas con dos nombres (Copenhague y Copenhagen). El nombre que se va queda como alias, para buscarlo."""
import csv, sys, difflib
import leer_gente as g
from collections import defaultdict
sale=sys.argv[1]; F=g.RAIZ+'cities.csv'
R=list(csv.DictReader(open(F,encoding='utf8'),delimiter=';')); campos=list(R[0].keys())
q0={'city','si','shi','ciudad','cidade','de','municipality','al','el','an','ad','ash','as','at','ar','branch','qu'}
limpia=lambda n:' '.join(w for w in g.plano(n).split() if w not in q0) or g.plano(n)
for i,r in enumerate(R): r['i']=i; r['la']=float(r['lat']); r['lo']=float(r['lon']); r['p']=int(r['poblacion'] or 0); r['N']=[limpia(x) for x in [r['nombre'],*r['alias'].split('|')] if x]; r['fuera']=False
B=defaultdict(list)
for r in R: B[int(r['la']*5//1),int(r['lo']*5//1)].append(r)
def igual(a,b): return max(1.0 if x==y or (len(x)>3 and x in y.split()) or (len(y)>3 and y in x.split()) else difflib.SequenceMatcher(None,x,y).ratio() for x in a for y in b)
n=0; ej=[]
for r in R:
    if r['fuera'] or r['p']<15000: continue
    for a in (-1,0,1):
        for b in (-1,0,1):
            for q in B.get((int(r['la']*5//1)+a,int(r['lo']*5//1)+b),()):
                if q['i']<=r['i'] or q['fuera'] or q['pais']!=r['pais'] or q['p']<15000 or q['capital']: continue
                d=g.km(r['la'],r['lo'],q['la'],q['lo']); m,M=min(r['p'],q['p']),max(r['p'],q['p'])
                if d>9: continue
                s=igual(r['N'],q['N'])
                if (m>=M*.4 and (d<.75 or d<1.5 and s>=.45)) or (s>=.74 and (d<3.5 or m>=M*.3) and d<9):
                    q['fuera']=True; n+=1; al=[x for x in r['alias'].split('|') if x]
                    if g.plano(q['nombre']) not in {g.plano(x) for x in al+[r['nombre']]}: al.append(q['nombre'])
                    r['alias']='|'.join(al); 
                    if r['p']>120000: ej.append(f"{r['nombre']}←{q['nombre']} {d:.1f} {s:.2f}")
for r in R:
    if r['nombre']=='Kyiv (Kiev)': r['nombre']='Kiev'; r['alias']='Kyiv'
    if r['nombre']=='Basrah': r['nombre']='Basora'; r['alias']='Basrah'
w=csv.DictWriter(open(sale,'w',encoding='utf8',newline=''),campos,delimiter=';',lineterminator='\n'); w.writeheader()
for r in R:
    if not r['fuera']: w.writerow({k:r[k] for k in campos})
print(n,'repetidas de',len(R)); print('; '.join(ej[:260]))
