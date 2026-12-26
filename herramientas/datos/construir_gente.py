"""Arma data/gente.json, data/empresas.json y data/famosos.json"""
import json, re, csv, sys, math
from collections import defaultdict, Counter
import cotejar2 as c2, leer_gente as g, empresas_final as ef, empresas_nombres as en, cotejar as co, empresas as em
SALE=sys.argv[1] if len(sys.argv)>1 else '/home/claude/atlas-orbital/data/'
P,I,E,malas=g.leer(); assert not malas,malas
def sector(r):
    if r in en.SECT: return en.SECT[r]
    for pat,s in (('Agua|lectric|Gas|Petr|Combust|nuclear|Carb|Uranio|refiner|Energ|Calefac','e'),('Banco|Pagos|Seguros|dinero|Inversion|Préstamos','f'),('Tecnol|Internet$|Programas|Telef|inform|Correo y tel','t'),('Puerto|Navega|Aerol|Correo|Autos|Tractores|Camiones|cohetes|Transporte|Barcos|Viajes','a'),('Cerve|Ron|Vino|Caf|Té|Azúcar|Aliment|Chocol|Cacao|Pesc|Atún|Salm|Kiwi|Fideos|Brandy|Amargo|mineral|Aceite|Cigarr|Lácteo|Golosinas','b'),('Super|Hotel|Casino|tienda|Comercio|Ropa','c'),('dental|médic|Prótesis','s')):
        if re.search(pat,r): return s
    return 'i'
# ---------- empresas con ranking
R=ef.lista(); cuenta=Counter(); RK=defaultdict(list); GLOBO=[]; vistos=set()
for i,t in enumerate(R):
    n=en.NOM.get(t['n'],(t['n'],'',''))
    if n is None: continue
    nom,rub,sec=n; p=t['p']; s=t['s']
    if t['n'] in en.PAIS: p,c=en.PAIS[t['n']]; s=em.sede(p,c) or s
    if s is None and p=='IE': s=('Dublín',53.33,-6.25)
    if t['n']=='CRH': p='IE'; s=('Dublín',53.33,-6.25)
    if (nom,p) in vistos: continue
    vistos.add((nom,p)); rub=rub or t['r']; sec=sec or sector(rub)
    if rub=='Electricidad y gas': rub='Electricidad y gas'
    d=dict(n=nom,r=rub,s=sec,v=t['v'],p=p,lu=s); RK[p].append(d); cuenta[p]+=1
    if s and (len(GLOBO)<900 or cuenta[p]<=6): GLOBO.append(d)
# ---------- por país
def redondo(v): return round(v/1000,1) if v<100000 else round(v/1000)
def lug(l): return ['',None,None] if not l or l[1] is None else [l[0],round(l[1],2),round(l[2],2)]
ORDEN='lmdcaxhepsnf'
sal={}; mano=[]
paises={p['c'] for p in json.load(open(g.RAIZ+'mundo.json',encoding='utf8'))['paises']}
for p in sorted(paises):
    o={}
    if P.get(p): o['g']=[[x['n'],x['a'] if x['a'] is not None else '',1 if x['ap'] else 0,x['c'],x['q'],*lug(x['lu'])] for x in P[p]]
    if I.get(p): o['i']=[[x['n'],x['a'] if x['a'] is not None else '',1 if x['ap'] else 0,x['q'],x['nota'],*lug(x['lu'])] for x in I[p]]
    rk=RK.get(p,[])[:6 if len(RK.get(p,[]))>=4 else 3]; l=[[d['n'],d['r'],d['s'],redondo(d['v']),*lug(d['lu'])] for d in rk]
    if len(rk)<4 and E.get(p):
        comun={'banco','bank','grupo','group','the','of','de'}; clave=lambda n:frozenset(w for w in g.plano(n).split() if w not in comun)
        ya=[clave(d['n']) for d in rk]
        for x in E[p]:
            c=clave(x['n'])
            if any(c<=y or y<=c for y in ya if y and c): continue
            if len(l)>=7: break
            l.append([x['n'],x['r'],sector(x['r']),0,*lug(x['lu'])]); 
    for x in l:
        if not x[3] and x[5] is not None: mano.append([x[0],x[2],0,p,*x[4:],x[1]])
    if l: o['e']=l
    if o: sal[p]=o
    elif p not in('AQ',): print('sin nada',p,end=' ')
print()
json.dump({'al':'diciembre de 2026','p':sal},open(SALE+'gente.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
json.dump([[d['n'],d['s'],redondo(d['v']),d['p'],d['lu'][0],round(d['lu'][1],2),round(d['lu'][2],2),d['r']] for d in GLOBO]+mano,open(SALE+'empresas.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
# ---------- famosos en el globo
FUERA={'PORNOGRAPHIC ACTOR','EXTREMIST','MAFIOSO','COMPANION','PIRATE','INSPIRATION','OCCULTIST','BULLFIGHTER','GAMER','POKER PLAYER'}
MODERNOS={'POLITICIAN','MILITARY PERSONNEL','PUBLIC WORKER','DIPLOMAT','JUDGE','NOBLEMAN','LAWYER'}
OF={'ACTOR':('Actor','Actriz','x'),'ARCHITECT':('Arquitecto','Arquitecta','a'),'ARTIST':('Artista','Artista','a'),'COMEDIAN':('Comediante','Comediante','x'),'COMIC ARTIST':('Dibujante','Dibujante','a'),'COMPOSER':('Compositor','Compositora','m'),'CONDUCTOR':('Director de orquesta','Directora de orquesta','m'),'DANCER':('Bailarín','Bailarina','a'),'DESIGNER':('Diseñador','Diseñadora','a'),'FASHION DESIGNER':('Diseñador de moda','Diseñadora de moda','a'),'FILM DIRECTOR':('Director de cine','Directora de cine','x'),'GAME DESIGNER':('Creador de videojuegos','Creadora de videojuegos','c'),'MUSICIAN':('Músico','Música','m'),'PAINTER':('Pintor','Pintora','a'),'PHOTOGRAPHER':('Fotógrafo','Fotógrafa','a'),'SCULPTOR':('Escultor','Escultora','a'),'SINGER':('Cantante','Cantante','m'),'BUSINESSPERSON':('Empresario','Empresaria','n'),'LAWYER':('Abogado','Abogada','h'),'PRODUCER':('Productor','Productora','x'),'ASTRONAUT':('Astronauta','Astronauta','e'),'EXPLORER':('Explorador','Exploradora','e'),'CRITIC':('Crítico','Crítica','l'),'HISTORIAN':('Historiador','Historiadora','l'),'JOURNALIST':('Periodista','Periodista','l'),'LINGUIST':('Lingüista','Lingüista','l'),'PHILOSOPHER':('Filósofo','Filósofa','p'),'WRITER':('Escritor','Escritora','l'),'DIPLOMAT':('Diplomático','Diplomática','h'),'JUDGE':('Juez','Jueza','h'),'MILITARY PERSONNEL':('Militar','Militar','h'),'NOBLEMAN':('Noble','Noble','h'),'PILOT':('Piloto','Piloto','e'),'POLITICIAN':('Gobernante','Gobernante','h'),'PUBLIC WORKER':('Funcionario','Funcionaria','h'),'RELIGIOUS FIGURE':('Religioso','Religiosa','p'),'CELEBRITY':('Celebridad','Celebridad','x'),'CHEF':('Cocinero','Cocinera','n'),'MAGICIAN':('Mago','Maga','x'),'MODEL':('Modelo','Modelo','x'),'PRESENTER':('Presentador','Presentadora','x'),'SOCIAL ACTIVIST':('Activista','Activista','s'),'ANTHROPOLOGIST':('Antropólogo','Antropóloga','c'),'ARCHAEOLOGIST':('Arqueólogo','Arqueóloga','c'),'ASTRONOMER':('Astrónomo','Astrónoma','c'),'BIOLOGIST':('Biólogo','Bióloga','c'),'CHEMIST':('Químico','Química','c'),'COMPUTER SCIENTIST':('Informático','Informática','c'),'ECONOMIST':('Economista','Economista','c'),'ENGINEER':('Ingeniero','Ingeniera','c'),'GEOGRAPHER':('Geógrafo','Geógrafa','c'),'GEOLOGIST':('Geólogo','Geóloga','c'),'INVENTOR':('Inventor','Inventora','c'),'MATHEMATICIAN':('Matemático','Matemática','c'),'PHYSICIAN':('Médico','Médica','c'),'PHYSICIST':('Físico','Física','c'),'POLITICAL SCIENTIST':('Politólogo','Politóloga','c'),'PSYCHOLOGIST':('Psicólogo','Psicóloga','c'),'SOCIOLOGIST':('Sociólogo','Socióloga','c'),'STATISTICIAN':('Estadístico','Estadística','c'),'AMERICAN FOOTBALL PLAYER':('Jugador de fútbol americano','Jugadora de fútbol americano','d'),'ATHLETE':('Atleta','Atleta','d'),'BASEBALL PLAYER':('Beisbolista','Beisbolista','d'),'BASKETBALL PLAYER':('Basquetbolista','Basquetbolista','d'),'BOXER':('Boxeador','Boxeadora','d'),'CHESSMASTER':('Ajedrecista','Ajedrecista','d'),'COACH':('Entrenador','Entrenadora','d'),'CRICKETER':('Jugador de críquet','Jugadora de críquet','d'),'CYCLIST':('Ciclista','Ciclista','d'),'GOLFER':('Golfista','Golfista','d'),'GYMNAST':('Gimnasta','Gimnasta','d'),'HOCKEY PLAYER':('Jugador de hockey','Jugadora de hockey','d'),'MARTIAL ARTS':('Luchador','Luchadora','d'),'MOUNTAINEER':('Montañista','Montañista','e'),'RACECAR DRIVER':('Piloto de carreras','Piloto de carreras','d'),'REFEREE':('Árbitro','Árbitra','d'),'SKATER':('Patinador','Patinadora','d'),'SKIER':('Esquiador','Esquiadora','d'),'SNOOKER':('Jugador de billar','Jugadora de billar','d'),'SOCCER PLAYER':('Futbolista','Futbolista','d'),'SWIMMER':('Nadador','Nadadora','d'),'TENNIS PLAYER':('Tenista','Tenista','d'),'WRESTLER':('Luchador','Luchadora','d'),'RACING DRIVER':('Piloto de carreras','Piloto de carreras','d'),'CHESS PLAYER':('Ajedrecista','Ajedrecista','d'),'HANDBALL PLAYER':('Jugador de handball','Jugadora de handball','d'),'FENCER':('Esgrimista','Esgrimista','d'),'VOLLEYBALL PLAYER':('Voleibolista','Voleibolista','d'),'BADMINTON PLAYER':('Jugador de bádminton','Jugadora de bádminton','d'),'TABLE TENNIS PLAYER':('Jugador de tenis de mesa','Jugadora de tenis de mesa','d'),'YOUTUBER':('Youtuber','Youtuber','x'),'RUGBY PLAYER':('Jugador de rugby','Jugadora de rugby','d'),'GO PLAYER':('Jugador de go','Jugadora de go','d')}
LO=list(OF)
GRUPO={'c':'c','l':'l','p':'l','m':'m','a':'a','x':'a','d':'d','h':'h','s':'h','e':'e','n':'n'}

NO={'Josef Mengele','Albert Speer','Leni Riefenstahl','Karl Haushofer','Harold Shipman','Jim Jones','Charles Manson','Shoko Asahara','Ayman al-Zawahiri','Chris Benoit','Jimmy Savile','Rolf Harris','Gary Glitter','Harvey Weinstein','Bill Cosby','R. Kelly','Varg Vikernes','Theodore Kaczynski','Ted Kaczynski','Oscar Pistorius','Roman Polanski','Woody Allen','Kevin Spacey','O. J. Simpson','David Irving','Alfred Rosenberg','Hanna Reitsch','Trofim Lysenko','Houston Stewart Chamberlain','Rudolf Höss','Klaus Barbie','Robert Faurisson','Marc Dutroux','Issei Sagawa','Phil Spector','Ian Watkins','Danny Masterson','Sean Combs','Diddy','Armin Meiwes','L. Ron Hubbard','Sun Myung Moon','Heinrich Harrer','Jerry Sandusky','Larry Nassar','Dominique Strauss-Kahn','Jacob Zuma','Mike Tyson','Dieudonné M\'bala M\'bala','Gérard Depardieu','Tariq Ramadan','Chris Brown (American entertainer)','Chris Brown','Dani Alves','Robinho','Marilyn Manson','Till Lindemann','Gilles de Rais','Elizabeth Báthory','Vlad III the Impaler','Trofim Lysenko','Ernst Rüdin','Carl Clauberg','Shiro Ishii','Karl Brandt','Eugen Fischer','Wernher von Braun','Fritz Haber','Kathleen MacKinnon'}
NO-={'Mike Tyson','Wernher von Braun','Fritz Haber','Kathleen MacKinnon','Heinrich Harrer','Vlad III the Impaler'}
NO|={'Mike Tyson'}
ISO={}
for r in co.pan.values():
    if r['countryCode'].strip() and r['countryName'].strip(): ISO.setdefault(r['countryName'].strip().lower(),r['countryCode'].strip())
ISO.update({'gabon':'GA','myanmar (burma)':'MM','fiji':'FJ','dominica':'DM','niger':'NE','macao':'MO','grenada':'GD','belize':'BZ','marshall islands':'MH','palau':'PW','tuvalu':'TV','antarctica':'AQ','falkland islands (islas malvinas)':'FK','san marino':'SM','papua new guinea':'PG','united states':'US','united kingdom':'GB','russia':'RU','south korea':'KR','north korea':'KP','czechia':'CZ','czech republic':'CZ','slovakia':'SK','north macedonia':'MK','democratic republic of the congo':'CD','republic of the congo':'CG',"côte d'ivoire":'CI','ivory coast':'CI','timor-leste':'TL','iran':'IR','iraq':'IQ','syria':'SY','vietnam':'VN','laos':'LA','moldova':'MD','tanzania':'TZ','venezuela':'VE','bolivia':'BO','palestine':'PS','state of palestine':'PS','taiwan':'TW','eswatini':'SZ','cape verde':'CV','cabo verde':'CV','kosovo':'XK','burma':'MM','myanmar':'MM','hong kong':'HK','macau':'MO','puerto rico':'PR','greenland':'GL','faroe islands':'FO','isle of man':'IM','jersey':'JE','guernsey':'GG','gibraltar':'GI','bermuda':'BM','réunion':'RE','guadeloupe':'GP','martinique':'MQ','french guiana':'GF','new caledonia':'NC','french polynesia':'PF','curaçao':'CW','aruba':'AW','guam':'GU','the gambia':'GM','gambia':'GM','the bahamas':'BS','bahamas':'BS','são tomé and príncipe':'ST','micronesia':'FM','federated states of micronesia':'FM','ireland':'IE','brunei':'BN','antigua and barbuda':'AG','saint kitts and nevis':'KN','saint lucia':'LC','saint vincent and the grenadines':'VC','trinidad and tobago':'TT','bosnia and herzegovina':'BA','vatican city':'VA','south sudan':'SS','åland islands':'AX','western sahara':'EH','mayotte':'YT','american samoa':'AS','united states virgin islands':'VI','u.s. virgin islands':'VI','british virgin islands':'VG','cayman islands':'KY','anguilla':'AI','montserrat':'MS','saint helena':'SH','falkland islands':'FK','cook islands':'CK','niue':'NU','northern mariana islands':'MP','turks and caicos islands':'TC','sint maarten':'SX'})
sincod=Counter()
def codigo(r):
    c=ISO.get((r['bplace_country'] or '').strip().lower(),''); 
    if not c and r['bplace_country']: sincod[r['bplace_country']]+=1
    return c
P2=c2.porw                                 # Pantheon 2.0 por número de artículo
cur={}                                     # frase propia para quien está en la lista elegida a mano
for p,v in P.items():
    for x in v:
        if x['c']=='f': continue
        x['pan']=co.busca(x['n']); r,m=c2.busca(x)
        if m in('pan','nombre') or (m=='año+apellido' and r and x['n'] not in {'Marina Núñez del Prado','Gastón Acurio','Salvador Moncada','Anderson Peters','Isabel la Católica','Joseph Calleja','Morris Chang','Shohei Ohtani','Mandukhai Khatun','Badr Shakir al-Sayyab','Souad Al-Sabah','Bella Bellow','Flora Gomes','Hendrik Witbooi'}): x['k']=r['wp_id']
        elif m in('AÑO','AÑO?') and g.plano(r['name'])==g.plano(x['n']): x['k']=r['wp_id']
        else: x['k']=x['pan']
        if x['k'] and x['k'] not in cur: cur[x['k']]=x
def limpia(n): return re.sub(r'\s*\([^)]*\)','',n).strip()
CI=[r for r in csv.DictReader(open(g.RAIZ+'cities.csv',encoding='utf8'),delimiter=';')]
rej=defaultdict(list)
for r in CI: la,lo=float(r['lat']),float(r['lon']); rej[int(la//1),int(lo//1)].append((la,lo,int(r['poblacion'] or 0),r['nombre'],r['pais']))
def cerca(la,lo):
    m=None
    for i in (-1,0,1):
        for j in (-1,0,1):
            for c in rej.get((int(la//1)+i,int(lo//1)+j),()):
                d=g.km(la,lo,c[0],c[1]); R0=22 if c[2]>4e6 else 14 if c[2]>1e6 else 7 if c[2]>2e5 else 4
                if d<=R0 and (m is None or c[2]>m[0]): m=(c[2],c)
    return m and m[1]
PAISES_EN={r['bplace_country'] for r in c2.R}|{r['countryName'].title() for r in co.pan.values()}|{'Other','Unknown','Mesopotamia','Mediterranean Sea','Castile and León','Great Britain','Soviet Union','Ottoman Empire','Holy Roman Empire','Prussia','Bohemia','Bavaria','Sicily','Crete','Scotland','England','Wales','Northern Ireland','Siberia','Persia','Judea','Galilee','Normandy','Brittany','Provence','Burgundy','Tuscany','Lombardy','Catalonia','Andalusia'}
sitios={}; fijo=set(); fuera=Counter(); nn=0
def suma(la,lo,nombre,pais,per,propio=False):
    c=cerca(la,lo); k=(c[3],c[4],round(c[0],1)) if c else (nombre,pais,round(la,1),round(lo,1))
    if k not in sitios: sitios[k]=[c[3] if c else nombre,c[4] if c else pais,round(c[0] if c else la,2),round(c[1] if c else lo,2),[]]
    sitios[k][4].append(per)
    if propio and nombre and k not in fijo and (not c or c[2]<3e5): sitios[k][0]=nombre; fijo.add(k)
usados=set(); ELEG={}
for k,r in co.pan.items():                 # primero, las 11.341 personas de la versión 1, que tienen nombre en español
    ELEG[k]=dict(n=limpia(r.get('es') or r['name']),en=r['name'],oc=r['occupation'],y=int(r['birthyear']) if r['birthyear'].strip().lstrip('-').isdigit() else None,f=r['gender']=='Female',la=r['LAT'],lo=r['LON'],c=r['birthcity'].strip().strip('"') or r['countryName'].title(),cc=r['countryCode'],h=float(r['HPI'])*3.2)
porp=Counter(); 
def vale(r): return r['y'] and r['y']>=1800 and r['bplace_lat'] and r['occupation'] in OF and r['occupation'] not in FUERA and r['occupation'] not in MODERNOS and r['name'] not in NO and r['is_group']!='TRUE'
CUPO={'SOCCER PLAYER':450,'ACTOR':600,'SINGER':450,'MUSICIAN':300,'WRITER':600,'ATHLETE':150,'BASKETBALL PLAYER':110,'TENNIS PLAYER':70,'CYCLIST':60,'FILM DIRECTOR':200,'PAINTER':250,'COMPOSER':160,'WRESTLER':25,'RACING DRIVER':60,'RELIGIOUS FIGURE':50,'INVENTOR':400,'PHYSICIST':260,'CHEMIST':220,'BIOLOGIST':200,'MATHEMATICIAN':220,'ASTRONOMER':140,'ASTRONAUT':150,'EXPLORER':200,'SKIER':50,'HANDBALL PLAYER':15,'FENCER':20,'VOLLEYBALL PLAYER':15,'BADMINTON PLAYER':20,'TABLE TENNIS PLAYER':15,'SKATER':60,'SWIMMER':70,'HOCKEY PLAYER':50,'COACH':40,'REFEREE':10,'ENGINEER':200,'PHYSICIAN':180}
usa=Counter(); nac=Counter(); nuevos2=0
for r in sorted(c2.R,key=lambda r:-float(r['hpi'] or 0)):
    k=r['wp_id']
    if k in ELEG or not vale(r): continue
    p=r['bplace_country']; oc=r['occupation']
    if usa[oc]>=CUPO.get(oc,110) and nac[p]>=(16 if oc in('SOCCER PLAYER','ACTOR','ATHLETE') else 28): continue
    usa[oc]+=1; nac[p]+=1; nuevos2+=1
    ELEG[k]=dict(n=limpia(r['name']),en=r['name'],oc=oc,y=r['y'],f=r['gender']=='F',la=r['bplace_lat'],lo=r['bplace_lon'],c=r['bplace_name'].split(',')[0],cc=codigo(r),h=float(r['hpi']))
for k in cur:
    if k not in ELEG and k in P2:
        r=P2[k]; ELEG[k]=dict(n=r['name'],en=r['name'],oc=r['occupation'],y=r['y'],f=r['gender']=='F',la=r['bplace_lat'],lo=r['bplace_lon'],c=r['bplace_name'].split(',')[0],cc=codigo(r),h=float(r['hpi'] or 30))
for k,r in ELEG.items():
    oc=r['oc']; y=r['y']; x=cur.get(k)
    if oc in FUERA and not x: fuera[oc]+=1; continue
    if r['en'] in NO: fuera['nombre']+=1; continue
    if not x and (y is None or y>=1820) and oc in MODERNOS: fuera['gob. modernos']+=1; continue
    r2=P2.get(k)
    if r2 and not x and r2['occupation'] in (MODERNOS|FUERA)-{'NOBLEMAN','LAWYER'} and (y or 0)>=1820: fuera['gob. modernos']+=1; continue
    h=float(r2['hpi']) if r2 and r2['hpi'] else min(r['h'],100)
    if x and x['lu'] and x['lu'][1] is not None: la,lo=x['lu'][1],x['lu'][2]
    elif r['la'].strip(): la,lo=float(r['la']),float(r['lo'])
    elif r2 and r2['bplace_lat']: la,lo=float(r2['bplace_lat']),float(r2['bplace_lon'])
    else: fuera['sin lugar']+=1; continue
    if abs(la)<.01 and abs(lo)<.01: fuera['0,0']+=1; continue
    if not (x and x['lu'] and x['lu'][1] is not None) and r['c'] in PAISES_EN: fuera['solo país']+=1; continue
    b=x['a'] if x and x['a'] is not None else y if y is not None else (r2 or {}).get('y')
    d='' if not r2 else r2['dy'] if r2['dy'] is not None else 0 if r2['alive']=='TRUE' and (b or 0)>1915 else ''
    if d not in('',0) and b is not None and not 0<=d-b<=125: d=''
    if oc not in OF: oc='WRITER' if not x else {'h':'POLITICIAN'}.get(x['c'],'WRITER')
    per=[x['n'] if x else r['n'],b if b is not None else '',d,LO.index(oc)+(100 if r['f'] else 0),round(h)]
    if x: per+=[x['q'],x['c']]
    suma(la,lo,(x and x['lu'] and x['lu'][0]) or r['c'],r['cc'],per,bool(x and x['lu'])); usados.add(k); nn+=1
prop=0
for p,v in P.items():
    for x in v:
        if x['c']=='f' or x.get('k') in usados or not x['lu'] or x['lu'][1] is None or 'Nació en' in x['q']: continue
        if x.get('k'): usados.add(x['k'])
        suma(x['lu'][1],x['lu'][2],x['lu'][0],p,[x['n'],x['a'] if x['a'] is not None else '','',-1,55,x['q'],x['c']],True); prop+=1
L=list(sitios.values())
for s in L:                                # la misma persona, repetida con otro número de artículo
    vis={}; 
    for q in sorted(s[4],key=lambda q:-len(q)):
        c=(g.plano(q[0]),q[1])
        if c not in vis: vis[c]=q
    s[4]=list(vis.values())
rep={}
for s in L:
    for q in list(s[4]):
        c=(g.plano(q[0]),q[1])
        if c in rep and q[1]!='':
            o,z=rep[c]
            if len(q)>len(z): o[4].remove(z); rep[c]=(s,q)
            else: s[4].remove(q)
        else: rep[c]=(s,q)
L=[s for s in L if s[4]]
for s in L: s[4].sort(key=lambda q:-(q[4]+(8 if len(q)>5 else 0)))
L.sort(key=lambda s:-(s[4][0][4]+(8 if len(s[4][0])>5 else 0)))
json.dump({'o':[[a,b,c] for a,b,c in OF.values()],'l':L},open(SALE+'famosos.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print('sin código',sincod.most_common(30),sum(1 for q in L if not q[1])); print('Pantheon',nn,'nuevos',nuevos2,'propios',prop,'sitios',len(L),dict(fuera))
print([ (s[0],s[1],len(s[4]),s[4][0][0]) for s in L[:30]])
import os,gzip
for f in ('gente.json','empresas.json','famosos.json'): b=open(SALE+f,'rb').read(); print(f,len(b),len(gzip.compress(b)))
