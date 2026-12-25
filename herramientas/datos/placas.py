# Raster de placas de hoy (índice y edad) y rotaciones de cada una hasta 750 Ma. Modelo: Merdith et al. 2021
import pygplates as pg, numpy as np, json, base64, collections, sys
from PIL import Image, ImageDraw
D='/home/claude/fuentes/placas/gplates-web-service/django/GWS/data/deprecated/MODELS/MERDITH2021/'
fc=pg.FeatureCollection(D+'shapes_static_polygons_Merdith_et_al.gpmlz'); rm=pg.RotationModel(D+'1000_0_rotfile_Merdith_et_al.rot')
W,H=2880,1440; pid=np.zeros((H,W),np.int32); edad=np.zeros((H,W),np.float32); w=pg.DateLineWrapper(0.0)
fs=sorted(fc,key=lambda f:-sum(g.get_area() for g in f.get_geometries()))
for f in fs:
    p=f.get_reconstruction_plate_id(); b,e=f.get_valid_time(); b=min(b,4000)
    for g in f.get_geometries():
        for q in w.wrap(g):
            pts=[((a.get_longitude()+180)/360*W,(90-a.get_latitude())/180*H) for a in q.get_exterior_points()]
            if len(pts)<3: continue
            x0=max(0,int(min(a for a,_ in pts))-1); x1=min(W,int(max(a for a,_ in pts))+2); y0=max(0,int(min(b for _,b in pts))-1); y1=min(H,int(max(b for _,b in pts))+2)
            m=Image.new('1',(x1-x0,y1-y0)); ImageDraw.Draw(m).polygon([(a-x0,c-y0) for a,c in pts],fill=1); m=np.array(m); pid[y0:y1,x0:x1][m]=p; edad[y0:y1,x0:x1][m]=b
print('sin placa',(pid==0).mean())
# alturas de hoy desde el relieve del sitio (Mercator): canal azul
r=Image.open('/home/claude/s/t/r0.jpg'); print(r.size); r=np.array(r.convert('L') if r.mode=='L' else r)[...,0] if r.mode!='L' else np.array(r)
h3=r.shape[0]//3; alt=r[2*h3:3*h3]; n=alt.shape[1]
la=90-(np.arange(H)+.5)/H*180; my=.5-np.log(np.tan(np.pi/4+np.clip(la,-84.9,84.9)*np.pi/360))/(2*np.pi); jy=np.clip((my*h3).astype(int),0,h3-1); ix=((np.arange(W)+.5)/W*n).astype(int); A=alt[jy][:,ix].astype(float)
alturas=np.where(A>=128,((A-128)/127)**2*8848,-((128-A)/128)**2*11000)
area=np.cos(np.radians(la))[:,None]*np.ones((1,W)); area/=area.sum()
for t in (0,100,200,250,400): print(t,'cobertura con edad >=',(area*(edad>=t)).sum().round(3),'y sobre -2500 m',(area*((edad>=t)&(alturas>-2500))).sum().round(3))
print('tierra firme de hoy con edad<250:',(area*((edad<250)&(alturas>0))).sum().round(4),' tierra total',(area*(alturas>0)).sum().round(3))
np.savez('/tmp/clio/placas.npz',pid=pid,edad=edad,alturas=alturas.astype(np.float32))
