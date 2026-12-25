import pygplates as pg, numpy as np, json, base64
from PIL import Image
D='/home/claude/fuentes/placas/gplates-web-service/django/GWS/data/deprecated/MODELS/MERDITH2021/'; rm=pg.RotationModel(D+'1000_0_rotfile_Merdith_et_al.rot')
z=np.load('/tmp/clio/placas.npz'); pid,edad,alt=z['pid'],z['edad'],z['alturas']; H,W=pid.shape
cont=((edad>=20)&(alt>-2300))|((edad>=300)&(alt>-3600)); cont&=~((edad<130)&(alt<-900))
la=90-(np.arange(H)+.5)/H*180; area=np.cos(np.radians(la))[:,None]*np.ones((1,W)); area=area/area.sum()*510e6
T=np.arange(0,751,10); ids=[p for p in np.unique(pid[cont])]; A={p:area[cont&(pid==p)].sum() for p in ids}
def quat(p,t):
    r=rm.get_rotation(float(t),int(p)); a,b,g=r.get_lat_lon_euler_pole_and_angle_degrees(); a,b,g=np.radians([a,b,g]); s=np.sin(g/2); x,y,zz=np.cos(a)*np.cos(b),np.cos(a)*np.sin(b),np.sin(a); return np.array([x*s,y*s,zz*s,np.cos(g/2)])
Q={p:np.array([quat(p,t) for t in T]) for p in ids}
for p in Q:                                             # signo continuo para interpolar bien
    for i in range(1,len(T)):
        if (Q[p][i]*Q[p][i-1]).sum()<0: Q[p][i]*=-1
def dif(a,b,m): d=np.abs((Q[a][:m]*Q[b][:m]).sum(1)).clip(0,1); return np.degrees(2*np.arccos(d))
orden=sorted(ids,key=lambda p:-A[p]); rep=[]; de={}
for p in orden:
    e=np.median(edad[cont&(pid==p)]); m=int(np.searchsorted(T,min(e,750)))+1; b=None
    for r in rep:
        d=dif(p,r,m).max()
        if b is None or d<b[0]: b=(d,r)
    tol=.8 if A[p]>60000 else 3 if A[p]>15000 else 9
    if b and b[0]<tol: de[p]=b[1]
    elif A[p]<9000: de[p]=b[1] if b and b[0]<25 else None
    else: rep.append(p); de[p]=p
rep=[r for r in rep]; print('placas con corteza',len(ids),'quedan',len(rep)); ix={r:i+1 for i,r in enumerate(rep)}
I=np.zeros((H,W),np.uint8)
for p in ids:
    if de[p]: I[cont&(pid==p)]=ix[de[p]]
E=np.clip(np.round(edad/4),0,255).astype(np.uint8); E[I==0]=0
# huecos dentro de los continentes: toman la placa de la corteza vieja más cercana
from scipy import ndimage as nd
viejo=(I>0)&(E>=75); tierra=alt>-150; hueco=tierra&~viejo; et,n=nd.label(hueco,structure=np.ones((3,3))); ar=nd.sum(area,et,range(1,n+1)); dil=nd.find_objects(et); d,(iy,ix2)=nd.distance_transform_edt(~viejo,return_indices=True); k=0
for i,sl in enumerate(dil):
    y0,y1,x0,x1=max(0,sl[0].start-2),sl[0].stop+2,max(0,sl[1].start-2),sl[1].stop+2; m=et[y0:y1,x0:x1]==i+1; b=nd.binary_dilation(m,iterations=2)&~m
    if b.sum()==0: continue
    f=viejo[y0:y1,x0:x1][b].mean()
    if f>.62 and ar[i]<900000: yy,xx=np.nonzero(m); yy+=y0; xx+=x0; I[yy,xx]=I[iy[yy,xx],ix2[yy,xx]]; E[yy,xx]=E[iy[yy,xx],ix2[yy,xx]]; k+=1
print('huecos rellenados',k,'de',n)
# un punto de cada dos: 1440 x 720 conservando la mayoría
I2=I; E2=E; S=np.dstack([I2,E2,np.zeros_like(I2)])
Image.fromarray(S).save('/tmp/clio/placas.webp',lossless=True,quality=100,method=6); import os; print('imagen',os.path.getsize('/tmp/clio/placas.webp'))
q=np.array([Q[r] for r in rep]); b=np.round(q*32767).astype('<i2'); print(b.shape,b.nbytes)
# del marco geográfico (x: lon 0, y: 90 E, z: norte) al del globo (x: lon 0, y: norte, z: 90 O)
g=np.stack([q[...,0],q[...,2],-q[...,1],q[...,3]],-1); b=np.round(g*32767).astype('<i2')
json.dump({'t':[0,750,10],'n':len(rep),'q':base64.b64encode(b.tobytes()).decode()},open('/tmp/clio/placas.json','w')); print(os.path.getsize('/tmp/clio/placas.json'))
np.savez('/tmp/clio/placas2.npz',I=I2,E=E2,Q=q,rep=np.array(rep))
# comprobación: dónde estaban algunas ciudades
def paleo(lat,lon,t):
    y=int((90-lat)/180*1440); x=int((lon+180)/360*2880); i=I2[y,x]; 
    if not i: return None
    k=t/10; a=int(k); f=k-a; qa,qb=q[i-1][a],q[i-1][min(a+1,len(T)-1)]; r=qa*(1-f)+qb*f; r/=np.linalg.norm(r); la,lo=np.radians([lat,lon]); v=np.array([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)]); u,w=r[:3],r[3]; v2=v+2*np.cross(u,np.cross(u,v)+w*v); return round(float(np.degrees(np.arcsin(v2[2]))),1),round(float(np.degrees(np.arctan2(v2[1],v2[0]))),1)
for n,la_,lo_ in (('Asunción',-25.3,-57.6),('Luanda',-8.8,13.3),('Recife',-8.05,-35),('Madrid',40.4,-3.7),('Nueva York',40.8,-74),('Delhi',28.6,77.2),('Pekín',39.9,116.4),('Sídney',-33.8,151),('Yucatán',21.3,-89.5)): print(n,[paleo(la_,lo_,t) for t in (0,66,130,250,450,650)])
