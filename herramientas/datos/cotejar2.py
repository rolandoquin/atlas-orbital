import csv, leer_gente as g, cotejar as co
from collections import defaultdict
R=list(csv.DictReader(open('/home/claude/fuentes/pant2/person_2020_update.csv',encoding='utf8')))
def yr(x):
    try: return int(float(x))
    except: return None
for r in R: r['y']=yr(r['birthyear']); r['dy']=yr(r['deathyear']); r['t']=set(w for w in g.plano(r['name']+' '+r['slug'].replace('_',' ')).split() if len(w)>2)
porn=defaultdict(list); port=defaultdict(list); porw={r['wp_id']:r for r in R}
for r in R:
    porn[g.plano(r['name'])].append(r)
    for w in r['t']: port[w].append(r)
OTRO={'Papa Francisco':1687680,'Vere Cornwall Bird':395100,'Isabel II':12153654,'Erasmo de Róterdam':10152,'Constantino el Grande':7236,'Margarita II':58925,'Vasili Kandinski':33820,'Solimán el Magnífico':26992,'Rainiero III':154987,'Buda':3395,'Ferdousí':193580,'Rey Husein':80608,'Rey Abdulaziz':184236,'Sultán Qabus':393569,'Ahmed bin Hasher':914996,'Serguéi Paradzhánov':841521,'Nezamí Ganyaví':433760,'Rama V':202262,'Lalisa Manobal':59226766,'San Agustín':2030,'Mohamed V':208567,'Ahmed Gurey':1594914,'Aníbal Barca':13959,'San Nicolás':54938,'Isabel la Católica':23909513,'Ciro el Grande':800012,'San Patricio':8161655,'Alisher Navoi':1633378,'Omar al-Mujtar':1136889,'Adonis':333126}
def busca(x,umbral=2):
    """-> (registro, modo)"""
    n=g.plano(x['n']); y=x['a']
    if x['n'] in OTRO: return porw[str(OTRO[x['n']])],'pan'
    if x.get('pan') and x['pan'] in porw: return porw[x['pan']],'pan'
    c=porn.get(n,[])
    if c:
        m=[r for r in c if r['y'] is not None and y is not None and abs(r['y']-y)<=(12 if x['ap'] else 1)]
        return (m or c)[0],'nombre' if m or y is None else 'AÑO'
    ws=[w for w in n.split() if len(w)>2 and w not in('del','los','las','san','von','van','the','rey','reina','papa','emir','ibn','bin','sultan','princesa')]
    v=defaultdict(int)
    for w in ws:
        for r in port.get(w,()): v[r['id']]+=1
    por={r['id']:r for w in ws for r in port.get(w,())}
    if y is not None:
        m=[por[i] for i,k in v.items() if por[i]['y'] is not None and abs(por[i]['y']-y)<=(12 if x['ap'] else 0) and (k>=2 or (k>=1 and len(port[max((w for w in ws if w in por[i]['t']),key=len)])<40))]
        if m: m.sort(key=lambda r:-v[r['id']]); return m[0],'año+apellido'
    m=[por[i] for i,k in v.items() if k>=2 and k>=len(ws)*.67]
    if m: m.sort(key=lambda r:-float(r['hpi'] or 0)); return m[0],'AÑO?'
    return None,''
if __name__=='__main__':
    P,I,E,_=g.leer(); n=0; no=[]
    for p,v in P.items():
        for x in v:
            if x['c']=='f': continue
            k=co.busca(x['n']); x['pan']=k
            r,m=busca(x)
            if not r: no.append((p,x['n'],x['a'])); continue
            n+=1
            if m in('AÑO','AÑO?'): print(m,p,x['n'],x['a'],'·',r['name'],r['y'],r['occupation'],r['bplace_name'],r['bplace_country'])
            elif m=='año+apellido': print('  ~',p,x['n'],'=',r['name'],r['y'],r['occupation'],r['bplace_country'])
            elif m=='pan' and r['y'] is not None and x['a'] is not None and abs(r['y']-x['a'])>(12 if x['ap'] else 0): print('PAN',p,x['n'],x['a'],r['y'])
            if m!='AÑO' and m!='AÑO?' and x['lu'] and x['lu'][1] is not None and r['bplace_lat']:
                d=g.km(x['lu'][1],x['lu'][2],float(r['bplace_lat']),float(r['bplace_lon']))
                if d>60: print('LUGAR',p,x['n'],x['lu'][0],'·',r['bplace_name'],r['bplace_country'],round(d),'km')
    print(n,len(no)); print('; '.join(f'{a} {b} {c}' for a,b,c in no))
