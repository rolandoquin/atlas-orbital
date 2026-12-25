# Hielo de los últimos 80.000 años (Gowan y otros, 2021) -> distancia al borde, en franjas norte y sur
import numpy as np, glob, os
from PIL import Image, ImageDraw
from scipy import ndimage as nd
B='/home/claude/fuentes/hielo/icesheet/global/'; T=[int(2500*i) for i in range(33)]; N=1400; K=N/2/62  # azimutal equidistante: 62 grados de radio
def lee(f):
    P=[]; cur=[]; agujero=False
    for l in open(f,errors='ignore'):
        if l.startswith('>'):
            if len(cur)>3: P.append((cur,agujero))
            cur=[]; agujero=False
        elif l.startswith('#'):
            if '@H' in l: agujero=True
        else:
            a=l.split()
            if len(a)>=2: cur.append((float(a[0]),float(a[1])))
    if len(cur)>3: P.append((cur,agujero))
    return P
def mascara(t,sur):
    im=Image.new('1',(N,N)); d=ImageDraw.Draw(im)
    for r in ('Patagonia','Antarctica') if sur else ('North_America','Eurasia'):
        f=B+f'{r}/margins/{t}.gmt'
        if not os.path.exists(f): print('falta',f); continue
        P=lee(f)
        for hueco in (False,True):
            for p,h in P:
                if h!=hueco: continue
                a=np.array(p); lat=-a[:,1] if sur else a[:,1]; rr=(90-lat)*K; lo=np.radians(a[:,0]); d.polygon(list(zip(N/2+rr*np.sin(lo),N/2-rr*np.cos(lo))),fill=0 if hueco else 1)
    return np.array(im)
W,H=720,120; tiles=[]
la=90-(np.arange(H)+.5)/H*60; lo=np.radians(-180+(np.arange(W)+.5)/W*360); rr=(90-la)[:,None]*K; X=N/2+rr*np.sin(lo)[None]; Y=N/2-rr*np.cos(lo)[None]
for t in T:
    fr=[]
    for sur in (False,True):
        m=mascara(t,sur)
        if sur: # la Antártida llega al polo: si el polígono no lo cubre, se completa
            c=nd.label(~m)[0]; k=c[N//2,N//2]
            if k: 
                z=c==k
                if z.sum()<N*N*.30 and not z[0].any(): m=m|z
        s=(nd.distance_transform_edt(m)-nd.distance_transform_edt(~m))/K; v=nd.map_coordinates(s,[Y,X],order=1,mode='nearest'); 
        if sur: v=v[::-1]
        fr.append(v)
        if t in (0,10000,20000,40000): print(t,'sur' if sur else 'norte','cubre',round(m.sum()/K/K*(111.2**2)/1e6*.93,1),'M km2 aprox')
    a=np.vstack(fr); tiles.append(np.clip(128+a/6*127,0,255).astype(np.uint8))
S=np.zeros((9*2*H,4*W),np.uint8)+0
for i,a in enumerate(tiles): S[i//4*2*H:(i//4+1)*2*H,i%4*W:(i%4+1)*W]=a
Image.fromarray(S).save('/home/claude/s/t/hielo.jpg',quality=82); print(S.shape,os.path.getsize('/home/claude/s/t/hielo.jpg'))
Image.fromarray(np.vstack([(tiles[i]>128).astype(np.uint8)*255 for i in (0,4,6,8,16)])).save('/home/claude/work/shots/hielo_prueba.png')
