import sys,json,re; sys.path.insert(0,'/home/claude/datos'); from nombres_hist import *
j=json.load(open('/tmp/clio/es.json')); W=json.load(open('/home/claude/work/node_modules/world-countries/countries.json')); M=json.load(open('/home/claude/s/data/mundo.json'))['paises']; es={p['c']:p['n'] for p in M if p.get('c')}
mod={w['name']['common']:es[w['cca2']] for w in W if w['cca2'] in es}; mod.update({'Czech Republic':'Chequia','Swaziland':'Esuatini','Macedonia':'Macedonia del Norte','Burma':'Birmania','Ivory Coast':'Costa de Marfil','East Timor':'Timor Oriental','Cape Verde':'Cabo Verde','Netherlands':'Países Bajos'})
t=hazTraduce(mod); n=0
for k in j['es']:
    v=t(k)[0]
    if v!=j['es'][k]: n+=1; print(k,':',j['es'][k],'->',v); g=j['g'][k]; j['g'][k]=v if g==j['es'][k] else g; j['es'][k]=v
j['g']['British Gold Coast']='GBR'; json.dump(j,open('/tmp/clio/es.json','w'),ensure_ascii=False); print(n)
