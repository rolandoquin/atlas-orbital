#!/usr/bin/env python3
"""Pasa herramientas/gente/*.txt a data/gente.json: personajes, inventos y empresas de cada país.

Uso: python3 herramientas/gente.py
Cada país empieza con =XX (código de dos letras). Después, una línea por dato:
  P nombre;año de nacimiento;tipo;qué hizo;ciudad          I año;invento;quién;ciudad;nota          E empresa;rubro;ciudad
  ~ delante del año quiere decir «aproximado». Tipos: l letras, m música, d deporte, c ciencia, a arte, x cine, h historia, e exploración, p ideas, s causas, n negocios, f ficción.
  Si la ciudad no está en data/cities.csv, escribila con sus coordenadas: Kitty Hawk@36.02,-75.67
Las empresas con ventas (Forbes y Fortune) ya están en data/gente.json y se conservan."""
import csv, re, glob, unicodedata, math, json
from collections import defaultdict
import os
AQUI=os.path.dirname(os.path.abspath(__file__)); RAIZ=os.path.join(AQUI,'..','data','')
def plano(s):
    s=unicodedata.normalize('NFD',s.lower())
    s=''.join(c for c in s if unicodedata.category(c)!='Mn')
    s=s.replace('ı','i').replace('ł','l').replace('ø','o').replace('ß','ss').replace('đ','d').replace('æ','ae')
    return re.sub(r'[^a-z0-9]+',' ',s).strip()
def km(a,b,c,d):
    p=math.pi/180
    h=math.sin((c-a)*p/2)**2+math.cos(a*p)*math.cos(c*p)*math.sin((d-b)*p/2)**2
    return 12742*math.asin(min(1,math.sqrt(h)))
ciud=defaultdict(list)
for r in csv.DictReader(open(RAIZ+'cities.csv',encoding='utf8'),delimiter=';'):
    d=(r['pais'],float(r['lat']),float(r['lon']),int(r['poblacion'] or 0),r['nombre'])
    for n in {plano(r['nombre'])}|{plano(x) for x in (r['alias'] or '').split('|')}:
        if n: ciud[n].append(d)
LUGARES={('CZ','České Budějovice'):(48.97,14.47),
('PY','Luque'):(-25.27,-57.49),('AR','Lanús'):(-34.70,-58.39),('AR','Los Toldos'):(-35.00,-61.03),('AR','Yapeyú'):(-29.47,-56.82),
('BR','Dois Riachos'):(-9.39,-37.10),('US','Hodgenville'):(37.57,-85.74),('MQ','Basse-Pointe'):(14.87,-61.12),('ES','Figueras'):(42.27,2.96),
('ES','Fuente Vaqueros'):(37.22,-3.78),('IT','Asís'):(43.07,12.62),('IE','Clonakilty'):(51.62,-8.87),('DE','Fráncfort del Meno'):(50.11,8.68),
('DE','Hanau'):(50.13,8.92),('DE','Eisleben'):(51.53,11.55),('DE','Tréveris'):(49.76,6.64),('CH','Maienfeld'):(47.01,9.53),('CZ','Husinec'):(49.05,13.99),
('SK','Terchová'):(49.26,19.03),('RO','Onești'):(46.25,26.75),('BG','Sopot'):(42.65,24.75),('GR','Tebas'):(38.32,23.32),('XK','Peja'):(42.66,20.29),
('JP','Oshu'):(39.14,141.14),('BD','Daca'):(23.72,90.41),('SY','Palmira'):(34.55,38.27),('LB','Bsharri'):(34.25,36.01),('IL','Petaj Tikva'):(32.09,34.88),
('PS','Belén'):(31.70,35.20),('YE','Marib'):(15.46,45.33),('KW','Kuwait'):(29.38,47.99),('MM','Bagan'):(21.17,94.86),('MY','Melaka'):(2.19,102.25),
('ID','Jepara'):(-6.59,110.67),('TL','Manatuto'):(-8.51,126.01),('PH','Lapu-Lapu'):(10.31,123.95),('DZ','Cherchell'):(36.61,2.19),('SD','Karima'):(18.55,31.85),
('SO','Zeila'):(11.35,43.47),('TZ','Dar es-Salam'):(-6.80,39.28),('CI','Assinie-Mafia'):(5.13,-3.28),('ST','Trindade'):(0.30,6.68),('IE','Birr'):(53.10,-7.91),
('NL','Midelburgo'):(51.50,3.61),('BE','Lovaina'):(50.88,4.70),('PL','Saint Andrews'):(56.34,-2.80),('GR','Olimpia'):(37.64,21.63),('UA','Mesina'):(38.19,15.55),
('AM','Echmiadzin'):(40.17,44.29),('PY','Hernandarias'):(-25.41,-54.63),('XK','Mitrovica'):(42.89,20.87),('BY','Soligorsk'):(52.79,27.54),
('BY','Novopolotsk'):(55.53,28.65),('BY','Zhodino'):(54.10,28.33),('AD','Escaldes-Engordany'):(42.51,1.54),('BD','Gazipur'):(24.00,90.42),
('IQ','Sulaymaniyah'):(35.56,45.44),('MW','Limbe'):(-15.81,35.05),('FJ','Rakiraki'):(-17.36,178.15),('SB','Noro'):(-8.24,157.20)}
def ubica(lugar,pais):
    """-> (nombre, lat, lon, modo)"""
    if not lugar: return None
    if '@' in lugar:
        n,c=lugar.split('@'); la,lo=map(float,c.split(',')); return (n,la,lo,'mano')
    if (pais,lugar) in LUGARES: return (lugar,*LUGARES[pais,lugar],'mano')
    c=ciud.get(plano(lugar))
    if not c: return (lugar,None,None,'falta')
    mios=[x for x in c if x[0]==pais]
    if mios:
        x=max(mios,key=lambda x:x[3]); return (lugar,x[1],x[2],'pais')
    x=max(c,key=lambda x:x[3]); return (lugar,x[1],x[2],'otro:'+x[0])
def anio(t):
    t=t.strip()
    if not t: return None,False
    ap=t.startswith('~'); return int(t.lstrip('~')),ap
def leer():
    P=defaultdict(list);I=defaultdict(list);E=defaultdict(list);malas=[]
    for f in sorted(glob.glob(os.path.join(AQUI,'gente','*.txt'))):
        pais=None
        for k,l in enumerate(open(f,encoding='utf8'),1):
            l=l.rstrip('\n')
            if not l.strip() or l.startswith('#'): continue
            if l[0]=='=': pais=l[1:].strip(); continue
            t,resto=l[0],l[2:].split(';')
            dn=f'{os.path.basename(f)}:{k}'
            if t=='P':
                if len(resto) not in (4,5): malas.append((dn,l)); continue
                n,a,c,q=[x.strip() for x in resto[:4]]; lu=resto[4].strip() if len(resto)>4 else ''
                if c not in 'lmdcaxhepsnf' or not q or not n: malas.append((dn,l)); continue
                y,ap=anio(a); P[pais].append(dict(n=n,a=y,ap=ap,c=c,q=q,lu=ubica(lu,pais),dn=dn))
            elif t=='I':
                if len(resto) not in (4,5): malas.append((dn,l)); continue
                a,n,q,lu=[x.strip() for x in resto[:4]]; nota=resto[4].strip() if len(resto)>4 else ''
                y,ap=anio(a); I[pais].append(dict(n=n,a=y,ap=ap,q=q,lu=ubica(lu,pais),nota=nota,dn=dn))
            elif t=='E':
                if len(resto) not in (3,4): malas.append((dn,l)); continue
                n,r,lu=[x.strip() for x in resto[:3]]
                E[pais].append(dict(n=n,r=r,lu=ubica(lu,pais),dn=dn))
            else: malas.append((dn,l))
    return P,I,E,malas
def sector(r):
    if r in ('Autos','Aerolínea','Trenes'): return 'a'
    for pat,x in (('Agua|lectric|Gas|Petr|Combust|nuclear|Carb|Uranio|refiner|Energ|Calefac','e'),('Banco|Pagos|Seguros|dinero|Inversion|Préstamos|Finanz','f'),('Tecnol|Internet$|Programas|Telef|inform|Correo y tel|Chips|Electrónica','t'),('Puerto|Navega|Aerol|Correo|Autos|Tractores|Camiones|cohetes|Transporte|Barcos|Viajes','a'),('Cerve|Ron|Vino|Bebid|Caf|Té|Azúcar|Aliment|Chocol|Cacao|Pesc|Atún|Salm|Kiwi|Fideos|Brandy|Amargo|mineral|Aceite|Cigarr|Lácteo|Golosinas','b'),('Super|Hotel|Casino|tienda|Comercio|Ropa','c'),('dental|médic|Prótesis|Medic|Salud','s')):
        if re.search(pat,r): return x
    return 'i'
lug=lambda l:['',None,None] if not l or l[1] is None else [l[0],round(l[1],2),round(l[2],2)]
if __name__=='__main__':
    P,I,E,malas=leer(); F=RAIZ+'gente.json'; J=json.load(open(F,encoding='utf8'))
    for m in malas: print('No entiendo esta línea:',*m)
    for X in (P,I,E):
        for v in X.values():
            for x in v:
                if x['lu'] and x['lu'][3]=='falta': print('No encuentro la ciudad:',x['lu'][0],'de',x['n'],x['dn'])
    comun={'banco','bank','grupo','group','the','of','de'}; clave=lambda n:frozenset(w for w in plano(n).split() if w not in comun)
    for p in sorted({*P,*I,*E,*J['p']}):
        o={}; a=lambda x:[x['a'] if x['a'] is not None else '',1 if x['ap'] else 0]
        if P.get(p): o['g']=[[x['n'],*a(x),x['c'],x['q'],*lug(x['lu'])] for x in P[p]]
        if I.get(p): o['i']=[[x['n'],*a(x),x['q'],x['nota'],*lug(x['lu'])] for x in I[p]]
        l=[x for x in J['p'].get(p,{}).get('e',[]) if x[3]]; ya=[clave(x[0]) for x in l]
        if len(l)<4:
            for x in E.get(p,[]):
                c=clave(x['n'])
                if len(l)<7 and not any(c<=y or y<=c for y in ya if y and c): l.append([x['n'],x['r'],sector(x['r']),0,*lug(x['lu'])])
        if l: o['e']=l
        if o: J['p'][p]=o
    json.dump(J,open(F,'w',encoding='utf8'),ensure_ascii=False,separators=(',',':')); print('data/gente.json listo:',sum(map(len,P.values())),'personajes y',sum(map(len,I.values())),'inventos')
