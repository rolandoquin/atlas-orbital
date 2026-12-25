# Arma data/fichas.json: líderes, gobierno y cifras de cada país, con su puesto en el mundo
import sys,re,json,collections
sys.path.insert(0,'/home/claude/datos')
from leer import *; from trad1 import *; from trad2 import *
C['PS']='we'
W={w['cca2']:w for w in json.load(open('/home/claude/work/node_modules/world-countries/countries.json'))}
P={}
for p in M:
    if p.get('c') and (p['c'] not in P or (p.get('p') or 0)>(P[p['c']].get('p') or 0)): P[p['c']]=p
# ---- líderes
L={}
for l in open('/home/claude/datos/lideres.txt'):
    l=l.strip()
    if not l or l[0]=='#': continue
    c,*r=l.split('|'); L[c]=[x.split(';') for x in r]
MULT={'trillion':1e12,'billion':1e9,'million':1e6}
def cifra(t):
    t=re.sub(r'^\((\d{4} est\.)\)\s*(.*)',r'\2 (\1)',t or '')
    m=re.search(r'(-)?\$?\s?(-)?([\d,]*\.?\d+)\s*(trillion|billion|million)?',t or '')
    if not m or 'NA' in (t or '')[:4]: return None
    v=float(m[3].replace(',',''))*MULT.get(m[4],1); v=-v if (m[1] or m[2]) else v
    a=re.findall(r'\((?:FY)?(?:\d{4}[-/])?(\d{4}|\d{2})\s*(?:est\.)?\)?',t); an=None
    if a: an=int(a[0]); an=an+2000 if an<100 else an
    return v,an
def cif(c,s,k,q=None):
    j=F[C[c]]; t=g(j,s,k,q) if q else (g(j,s,k) or pre(j,s,k)); return cifra(t)
def sumado(c):
    o=F[C[c]].get('Energy',{}).get('Electricity generation sources',{}); r=0; hay=False; an=None
    for k,x in o.items():
        if not isinstance(x,dict): continue
        z=cifra(limpio(x.get('text','')))
        if z:
            hay=True; an=z[1] or an
            if k in('hydroelectricity','wind','solar','geothermal','biomass and waste','tide and wave'): r+=z[0]
    return (min(100,round(r,1)),an) if hay else None
IND_={
 'pib':lambda c:cif(c,'Economy','GDP (official exchange rate)'),
 'ppa':lambda c:cif(c,'Economy','Real GDP per capita'),
 'cre':lambda c:cif(c,'Economy','Real GDP growth rate'),
 'inf':lambda c:cif(c,'Economy','Inflation rate (consumer prices)'),
 'des':lambda c:cif(c,'Economy','Unemployment rate'),
 'gin':lambda c:cif(c,'Economy','Gini Index coefficient - distribution of family income'),
 'exp':lambda c:cif(c,'Economy','Exports'),
 'mil':lambda c:cif(c,'Military and Security','Military expenditures'),
 'vid':lambda c:cif(c,'People and Society','Life expectancy at birth','total population'),
 'fec':lambda c:cif(c,'People and Society','Total fertility rate'),
 'eda':lambda c:cif(c,'People and Society','Median age','total'),
 'dem':lambda c:cif(c,'People and Society','Population growth rate'),
 'inm':lambda c:cif(c,'People and Society','Infant mortality rate','total'),
 'med':lambda c:cif(c,'People and Society','Physician density'),
 'urb':lambda c:cif(c,'People and Society','Urbanization','urban population'),
 'alf':lambda c:cif(c,'People and Society','Literacy','total population'),
 'red':lambda c:cif(c,'Communications','Internet users','percent of population'),
 'bos':lambda c:cif(c,'Geography','Land use','forest'),
 'co2':lambda c:cif(c,'Environment','Carbon dioxide emissions','total emissions'),
 'ren':sumado,
 'cos':lambda c:cif(c,'Geography','Coastline'),
 'aer':lambda c:cif(c,'Transportation','Airports'),
 'pat':lambda c:(lambda z:z and (z[0],None))(cif(c,'Government','National heritage','total World Heritage Sites')),
}
MES={m:i+1 for i,m in enumerate('January February March April May June July August September October November December'.split())}
MS='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()
def indep(c):
    if c in IND: return IND[c]
    t=g(F[C[c]],'Government','Independence'); m=re.match(r'(\d{1,2}) (\w+) (\d{4}) \((?:from )?([^);]*)',t)
    if not m or m[2] not in MES: return None
    de=m[4].strip().replace('from ',''); r=f"{m[1]} de {MS[MES[m[2]]-1]} de {m[3]}"
    if de in DE: r+=', '+DE[de]
    else: falta['indep'][de+' '+c]+=1
    return r
def fiesta(c):
    t=g(F[C[c]],'Government','National holiday'); m=re.search(r', (\d{1,2}) (\w+)\b',t)
    return f"{m[1]} de {MS[MES[m[2]]-1]}" if m and m[2] in MES else None
falta=collections.defaultdict(collections.Counter)
def lista(t,D,n,k):
    t=re.sub(r'\([^)]*\)','',re.split(r'\bnote\b|\|',t)[0]); o=[]
    for x in re.split(r'[,;]',t):
        x=x.strip().strip('.').strip()
        if not x: continue
        y=D.get(x) or D.get(x.lower())
        if not y: falta[k][x]+=1; continue
        if y not in o: o.append(y)
    return o[:n]
# nombres de países de la fuente a código
EN={}
for c,w in W.items(): EN[w['name']['common']]=c; EN[w['name']['official']]=c
for a in 'USA=US;US=US;UK=GB;UAE=AE;Turkey (Turkiye)=TR;Turkey=TR;Turkiye=TR;Burma=MM;Cote d\'Ivoire=CI;Cote dIvoire=CI;Côte d’Ivoire=CI;Congo, Democratic Republic of the=CD;Democratic Republic of the Congo=CD;DRC=CD;Congo, Republic of the=CG;Republic of the Congo=CG;Czechia=CZ;Czech Republic=CZ;Swaziland=SZ;Eswatini=SZ;North Macedonia=MK;Macedonia=MK;Cabo Verde=CV;Cape Verde=CV;The Gambia=GM;Gambia, The=GM;Gambia=GM;Bahamas, The=BS;The Bahamas=BS;Bahamas=BS;Korea, South=KR;South Korea=KR;Korea, North=KP;North Korea=KP;Curacao=CW;Timor-Leste=TL;Sao Tome and Principe=ST;Micronesia, Federated States of=FM;Holy See (Vatican City)=VA;Hong Kong=HK;Macau=MO;Saint Vincent and the Grenadines=VC;Saint Kitts and Nevis=KN;Saint Lucia=LC;Trinidad and Tobago=TT;Antigua and Barbuda=AG;Virgin Islands=VI;British Virgin Islands=VG;Laos=LA;Palestine=PS;West Bank=PS;Gaza Strip=PS;West Bank and Gaza Strip=PS;Falkland Islands (Islas Malvinas)=FK;Falkland Islands=FK;Reunion=RE;Netherlands Antilles=CW;Saint Martin=MF;Sint Maarten=SX;Somaliland=SO;Taiwan=TW;Kosovo=XK;Wallis and Futuna=WF;French Polynesia=PF;Bosnia and Herzegovina=BA;Papua New Guinea=PG;Marshall Islands=MH;Solomon Islands=SB;Cook Islands=CK;Cayman Islands=KY;Turks and Caicos Islands=TC;Saint Barthelemy=BL;Faroe Islands=FO;Guinea-Bissau=GW;Korea=KR;Russia=RU;S. Korea=KR;N. Korea=KP;NZ=NZ;Antigua & Barbuda=AG;Bosnia & Herzegovina=BA;Trinidad & Tobago=TT;St. Vincent & the Grenadines=VC;St. Lucia=LC;St. Kitts & Nevis=KN'.split(';'):
    k,v=a.rsplit('=',1); EN[k]=v
def socios(c,q):
    t=re.sub(r'note:.*|\|.*','',g(F[C[c]],'Economy',q)); o=[]
    for m in re.finditer(r'([A-Z][^\d%]*?)\s+(\d+(?:\.\d+)?)%',t):
        n=m[1].strip(' ,;'); k=EN.get(n)
        if not k or k not in P: falta['socios'][n]+=1; continue
        o.append([k,round(float(m[2]))])
    return o[:5]
def relig(c):
    t=re.split(r'\((?:19|20)\d\d(?:-\d\d(?:\d\d)?)? est\.\)',g(F[C[c]],'People and Society','Religions'))[0]; t=re.sub(r'\([^)]*\)','',t); o={}
    for x in re.split(r'[,;|]',t):
        m=re.match(r'\s*(?:[Aa]bout |approximately |predominantly )?([A-Za-z][A-Za-z /\'-]*?)\s*(?:~|<|>|less than |more than )?(\d+(?:\.\d+)?)(?:\s*-\s*\d+(?:\.\d+)?)?%',x)
        if not m: continue
        n=m[1].strip()
        if n.lower() in('none','unaffiliated','other','unspecified','no religion','atheist','agnostic','agnostic/atheist','none/unspecified','no response','non-religious','other christian','other or none','none or unspecified','no religious affiliation','non-believers','other religions','unknown','other'):
            if n.lower() in('none','unaffiliated','no religion','non-religious','no religious affiliation','non-believers'): o['sin religión']=o.get('sin religión',0)+float(m[2])
            continue
        y=REL.get(n) or REL.get(n[0].upper()+n[1:])
        if not y: falta['relig'][n]+=1; continue
        o[y]=o.get(y,0)+float(m[2])
    r=sorted(o.items(),key=lambda x:-x[1])[:3]
    return [[k,round(v)] for k,v in r if v>=1]
IZQ=set('GB IE MT CY IN PK BD LK NP BT MV TH MY SG BN ID TL JP HK MO AU NZ PG SB FJ KI TV NR TO WS CK NU PN NF ZA LS SZ NA BW ZW ZM MW MZ TZ KE UG MU SC SH JM BS BB TT GD LC VC DM AG KN KY BM TC VG VI AI MS GY SR FK JE GG IM'.split())
due={t:s for s,l in SOB.items() for t in l.split()}
ESP={'GB':'Reino Unido','US':'Estados Unidos','FR':'Francia','NL':'Países Bajos','DK':'Dinamarca','FI':'Finlandia','NO':'Noruega','CN':'China','AU':'Australia'}
try:
    from ofi import OFI
except ImportError: OFI={}
S={}
for c,p in P.items():
    e={}; w=W.get(c); en=C.get(c)
    if c in L: e['l']=L[c]
    elif c in due and c not in('FK','GS'): e['de']=due[c]
    if w:
        o=w.get('translations',{}).get('spa',{}).get('official')
        if c in L and OFI.get(c,o) and OFI.get(c,o)!=p['n']: e['o']=OFI.get(c,o)
        idd=w.get('idd') or {}; suf=idd.get('suffixes') or []
        if idd.get('root'): e['tel']=idd['root']+(suf[0] if len(suf)==1 else '')
        if w.get('tld'): e['dom']=w['tld'][0]
    if c not in('AQ','BV','HM','TF','GS','UM','IO'): e['man']=1 if c in IZQ else 0
    if en:
        j=F[en]
        t=g(j,'Government','Government type')
        go=GOBC.get(c) or GOB.get(t) or ('Monarquía parlamentaria de la Commonwealth' if 'Commonwealth realm' in t else 'Monarquía constitucional federal' if c=='BE' else 'Monarquía constitucional parlamentaria' if c=='NL' else None)
        if c in L and go: e['g']=go
        elif c in L: falta['gob'][c+' '+t]+=1
        i=c in L and indep(c)
        if i: e['in']=i
        f=c in L and fiesta(c)
        if f: e['fi']=f
        d={}
        for k,fn in IND_.items():
            try: z=fn(c)
            except Exception as x: print('error',c,k,x); z=None
            if z and z[0] is not None: d[k]=[round(z[0],3) if abs(z[0])<1e5 else round(z[0]),z[1]]
        e['d']=d
        h=g(j,'Geography','Elevation','highest point'); m=re.search(r'([\d,]{2,})(?=\s*m\b|\s*$)',h)
        if not m: m=re.search(r'([\d,]+)\s*m\b',h)
        if m and (c in ALTO or c in L): e['al']=[ALTO.get(c,''),int(m[1].replace(',',''))]
        r=lista(g(j,'Geography','Natural resources'),REC,7,'rec')
        if r: e['re']=r
        r=lista(g(j,'Economy','Exports - commodities'),EXP,5,'exp')
        if r: e['ve']=r
        r=socios(c,'Exports - partners')
        if r: e['so']=r
        r=relig(c)
        if r: e['rel']=r
    if c in SIM and SIM[c]!='no tiene': e['si']=SIM[c]
    S[c]=e
MALOS={('KP','mil'),('UA','dem'),('UA','cre')}
for c,v in {'NG':[['musulmanes',54],['cristianos',46]],'SM':[['católicos',97]],'UY':[['sin religión',47],['católicos',37],['protestantes',5]]}.items(): S[c]['rel']=v
IND.update({'TW':'Se gobierna por separado desde 1949','PS':'15 de noviembre de 1988, proclamación del Estado','EH':'27 de febrero de 1976, proclamación de la República Saharaui'})
for c in('TW','PS','EH'): S[c]['in']=IND[c]
for c,e in S.items():
    p=P[c]; d=e.setdefault('d',{})
    for k in list(d):
        v,a=d[k]
        if (c,k) in MALOS or (a and (a<2012 or a>2026)) and k!='pat': del d[k]; continue
        d[k]=[int(v) if float(v).is_integer() else v,a or 0]
    if d.get('co2') and (p.get('p') or 0)>500: d['cop']=[round(d['co2'][0]/(p.get('p') or 0),2 if d['co2'][0]/(p.get('p') or 0)<10 else 1),d['co2'][1]]
    if (p.get('p') or 0)>0: d['pob']=[(p.get('p') or 0),(p.get('y') or 0)]
    if (p.get('a') or 0)>0: d['sup']=[(p.get('a') or 0),0]
    if (p.get('a') or 0)>0 and (p.get('p') or 0)>0: d['den']=[round((p.get('p') or 0)/(p.get('a') or 0),1),(p.get('y') or 0)]
KS=['pob','sup','den']+list(IND_)+['cop']; TOT={}
for k in KS:
    v=sorted(((e['d'][k][0],c) for c,e in S.items() if 'l' in e and c!='EH' and k in e['d']),reverse=True); TOT[k]=len(v); ant=None
    for i,(x,c) in enumerate(v):
        r=ant[1] if ant and ant[0]==x else i+1; ant=(x,r); S[c]['d'][k].append(r)
if __name__=='__main__':
    for k,v in falta.items(): print(k,len(v),sum(v.values()))
    O={'al':'24 de diciembre de 2026','n':TOT,'f':S}
    t=json.dumps(O,ensure_ascii=False,separators=(',',':')); open('/home/claude/s/data/fichas.json','w').write(t); print(len(t.encode()),TOT)
    print(json.dumps(S['PY'],ensure_ascii=False))
    for k in KS:
        v=sorted((e['d'][k][0],c,e['d'][k][1]) for c,e in S.items() if k in e['d']); print(k,v[:3],v[-3:])
