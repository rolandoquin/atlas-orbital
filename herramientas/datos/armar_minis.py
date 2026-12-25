from PIL import Image; import glob,os
ORD='historia datos tsunami asteroide pangea hielo krakatoa magallanes colon apolo gagarin titanic viento vuelos sismos oceano interior tunel estaciones orbita comparar medir'.split()
D='/home/claude/work/minis/'; hay=[os.path.basename(f)[2:-5] for f in glob.glob(D+'v_*.webp')]; O=[k for k in ORD if k in hay]+sorted(k for k in hay if k not in ORD)
assert len(O)<=30,len(O); W=Image.new('RGB',(2000,1500),(10,16,25))
for i,k in enumerate(O): W.paste(Image.open(D+f'v_{k}.webp').convert('RGB').resize((400,250),Image.LANCZOS),(i%5*400,i//5*250))
W.save('/home/claude/s/t/minis.webp',quality=80,method=6); print(len(O),os.path.getsize('/home/claude/s/t/minis.webp'),O)
import re
f='/home/claude/s/app/indice.js'; s=open(f).read(); s=re.sub(r"\nexport const MINIS = .*","",s).rstrip('\n'); s+="\nexport const MINIS = '"+' '.join(O)+"'.split(' ');\n"; open(f,'w').write(s)
