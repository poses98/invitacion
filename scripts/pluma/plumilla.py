"""Charm (OFL) -> contornos + trazo central en orden de escritura. Uso: plumilla.py Charm.ttf salida.json [hoja.png]. Necesita: pip install uharfbuzz fonttools pillow numpy scipy scikit-image"""
# -*- coding: utf-8 -*-
import sys,json,warnings;warnings.filterwarnings('ignore')
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from traza import *
from PIL import ImageFont
F=sys.argv[1];tt=TTFont(F);gs=tt.getGlyphSet();U=tt['head'].unitsPerEm;orden=tt.getGlyphOrder()
face=hb.Face(hb.Blob.from_file_path(F));font=hb.Font(face)
def forma(t):
    b=hb.Buffer();b.add_str(t);b.guess_segment_properties();hb.shape(font,b,{'kern':True,'liga':False});x=0;r=[]
    for i,p in zip(b.glyph_infos,b.glyph_positions):r.append((orden[i.codepoint],round((x+p.x_offset)/U,4)));x+=p.x_advance
    return r,round(x/U,4)
PX=300
from fontTools.pens.basePen import BasePen
from PIL import Image,ImageDraw
class Pol(BasePen):
    def __init__(s,g):super().__init__(g);s.c=[]
    def _moveTo(s,p):s.c.append([p])
    def _lineTo(s,p):s.c[-1].append(p)
    def _curveToOne(s,a,b,c):
        p=s.c[-1][-1]
        for i in range(1,13):
            t=i/12;s.c[-1].append(tuple((1-t)**3*p[k]+3*(1-t)**2*t*a[k]+3*(1-t)*t*t*b[k]+t**3*c[k] for k in(0,1)))
glifos={}
def glifo(n):
    if n in glifos:return
    sp=SVGPathPen(gs,ntos=lambda v:str(round(v)));gs[n].draw(TransformPen(sp,(1000/U,0,0,-1000/U,0,0)))
    q=Pol(gs);gs[n].draw(q);e=PX/U;O=150;W,H=700,800;Y0=480
    m=np.zeros((H,W),int)
    for c in q.c:
        im=Image.new('1',(W,H));ImageDraw.Draw(im).polygon([(O+x*e,Y0-y*e) for x,y in c],fill=1)
        a=sum(x1*y2-x2*y1 for (x1,y1),(x2,y2) in zip(c,c[1:]+c[:1]));m+=np.asarray(im).astype(int)*(1 if a>0 else -1)
    m=m!=0;lab,k=nd.label(m,np.ones((3,3)));dt=nd.distance_transform_edt(m);T=[]
    for i,sl in sorted(enumerate(nd.find_objects(lab),1),key=lambda s:-(s[1][0].stop-s[1][0].start)):
        c=np.pad(lab[sl]==i,2);w=dt[sl][lab[sl]==i].max();oy,ox=sl[0].start-2,sl[1].start-2
        E,G=aristas(skeletonize(c));E=poda(E,G,w*1.5) if E else []
        if not E or sum(L(e[2]) for e in E)<8:
            cy,cx=nd.center_of_mass(c);T.append([[cx+ox-w*.6,cy+oy],[cx+ox+w*.6,cy+oy]]);continue
        for t in recorre(E,G,140):T.append(suaviza([(y+oy,x+ox) for y,x in t],dt,9)[:,:2].tolist())
    glifos[n]=dict(d=sp.getCommands(),g=round(float(dt.max())/PX*1000*3.1),t=[[round((v-(O if j%2==0 else Y0))/PX*1000) for j,v in enumerate(np.ravel(t))] for t in T])
LETRAS="ABCDEFGHIJKLMNOPQRSTUVWXYZÁÉÍÓÚÜÑÇabcdefghijklmnopqrstuvwxyzáéíóúüñçàèòï0123456789.,:;¡!¿?-'()&"
mapa={}
for c in LETRAS+' ':
    r,w=forma(c);mapa[c]=[r[0][0],w];glifo(r[0][0])
# Los pares que la fuente junta o separa (p. ej. «To»).
kern={a+b:k for a in LETRAS for b in LETRAS if abs(k:=round(forma(a+b)[1]-mapa[a][1]-mapa[b][1],3))>.004}
out=dict(mapa=mapa,kern=kern,glifos=glifos)
json.dump(out,open(sys.argv[2],'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print(len(glifos),'glifos',len(kern),'pares')
# comprobación visual
im=Image.new('RGB',(1600,1900),'white');d=ImageDraw.Draw(im);x=20;y=120
import colorsys
for n,g in glifos.items():
    if x>1450:x=20;y+=210
    for t in g['t']:
        P=[(x+30+t[i]*.15,y+t[i+1]*.15) for i in range(0,len(t),2)]
        for i in range(len(P)-1):d.line([P[i],P[i+1]],fill=tuple(int(255*v) for v in colorsys.hsv_to_rgb(.7*i/len(P),1,.85)),width=4)
        d.ellipse([P[0][0]-5,P[0][1]-5,P[0][0]+5,P[0][1]+5],fill='red')
    x+=130
im.save(sys.argv[3]) if len(sys.argv)>3 else None
