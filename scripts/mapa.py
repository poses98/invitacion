"""Hace el mapa de tu sitio con datos de OpenStreetMap (ODbL). Solo necesita Python 3, sin instalar nada.

  python scripts/mapa.py --llegada 40.9593,-5.6663 --desde 40.9650,-5.6640 --nombre-desde "la Plaza Mayor" --ciudad Salamanca

Escribe src/datos/mapa.json (lo que se dibuja) y mapa/calles.json.gz (la red de calles para trazar cada ruta).
Con --osm fichero.json usa una descarga ya hecha en vez de pedirla."""
import argparse,gzip,heapq,json,math,urllib.parse,urllib.request
from collections import defaultdict
from pathlib import Path
RAIZ=Path(__file__).resolve().parent.parent
p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
punto=lambda t:tuple(float(v) for v in t.split(','))
p.add_argument('--llegada',type=punto,required=True);p.add_argument('--desde',type=punto,required=True)
p.add_argument('--nombre-desde',required=True);p.add_argument('--ciudad',required=True)
p.add_argument('--radio',type=float,default=4.5,help='kilómetros alrededor (4.5)');p.add_argument('--osm')
a=p.parse_args()
# 1 unidad = 1,584 m. El origen se elige para que la ruta de serie quede en el centro del dibujo (425, 560).
METRO=1.584;la0=(a.llegada[0]+a.desde[0])/2;lo0=(a.llegada[1]+a.desde[1])/2
KX=111320*math.cos(math.radians(la0))/METRO;KY=111320/METRO;LO=lo0-425/KX;LA=la0+560/KY
xy=lambda la,lo:((lo-LO)*KX,(LA-la)*KY)
dla=a.radio/111.32;dlo=dla/math.cos(math.radians(la0));caja=[round(v,4) for v in(la0-dla,lo0-dlo,la0+dla,lo0+dlo)]
Q=f'''[out:json][timeout:90][bbox:{','.join(map(str,caja))}];
(way[highway~"^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|footway|path|steps|primary_link|secondary_link|tertiary_link)$"];
way[waterway=river];way[place=square][name];way[leisure=park][name];way[building=cathedral][name];);out body;>;out skel qt;'''
if a.osm:bruto=Path(a.osm).read_text('utf8')
else:
    r=urllib.request.Request('https://overpass-api.de/api/interpreter',urllib.parse.urlencode({'data':Q}).encode(),{'User-Agent':'map-builder/1.0'})
    bruto=urllib.request.urlopen(r,timeout=100).read().decode('utf8')
E=json.loads(bruto)['elements'];N={e['id']:xy(e['lat'],e['lon']) for e in E if e['type']=='node'}
W=[e for e in E if e['type']=='way' and all(n in N for n in e['nodes'])];tag=lambda w,k:w.get('tags',{}).get(k,'')

def rdp(P,e):
    if len(P)<3:return P
    (x1,y1),(x2,y2)=P[0],P[-1];L=math.hypot(x2-x1,y2-y1)
    D=[abs((x2-x1)*(y1-y)-(x1-x)*(y2-y1))/L if L>1e-6 else math.hypot(x-x1,y-y1) for x,y in P];i=max(range(len(P)),key=D.__getitem__)
    return [P[0],P[-1]] if D[i]<e else rdp(P[:i+1],e)[:-1]+rdp(P[i:],e)
CENTRO=(-420,-140,1270,1260)
def recorta(P,m=0):
    r=[];c=[]
    for q in P:
        if CENTRO[0]-m<q[0]<CENTRO[2]+m and CENTRO[1]-m<q[1]<CENTRO[3]+m:c.append(q)
        else:
            if len(c)>1:r.append(c)
            c=[]
    if len(c)>1:r.append(c)
    return r
d=lambda P,z='':'M'+'L'.join(f'{x:.0f} {y:.0f}' for x,y in P)+z

# La red de calles: solo la parte conectada más grande.
ca=[w for w in W if tag(w,'highway')];uso=defaultdict(int)
for w in ca:
    for i,q in enumerate(w['nodes']):uso[q]+=1+(i in(0,len(w['nodes'])-1))
tr=[]
for w in ca:
    n=w['nodes'];may=int(tag(w,'highway').split('_')[0] in('primary','secondary','tertiary'));ini=0
    for i in range(1,len(n)):
        if uso[n[i]]>1 or i==len(n)-1:tr.append((n[ini],n[i],may,[N[q] for q in n[ini:i+1]]));ini=i
G=defaultdict(list)
for u,v,_,P in tr:
    l=sum(math.dist(*s) for s in zip(P,P[1:]));G[u].append((v,l,P));G[v].append((u,l,P[::-1]))
visto=set();mejor=[]
for s in G:
    if s in visto:continue
    pila=[s];visto.add(s);g=[]
    while pila:
        u=pila.pop();g.append(u)
        for v,*_ in G[u]:
            if v not in visto:visto.add(v);pila.append(v)
    if len(g)>len(mejor):mejor=g
ok=set(mejor);tr=[t for t in tr if t[0] in ok and t[0]!=t[1]]
ids={q:i for i,q in enumerate(sorted({q for t in tr for q in t[:2]},key=lambda q:(round(N[q][0]/40),N[q][1])))};nud=[0]*(2*len(ids))
for q,i in ids.items():nud[2*i],nud[2*i+1]=round(N[q][0]),round(N[q][1])
ar=[]
for u,v,m,P in tr:
    x,y=nud[2*ids[u]],nud[2*ids[u]+1];r=[ids[u],ids[v],m]
    for px,py in rdp(P,1.5)[1:-1]:px,py=round(px),round(py);r+=[px-x,py-y];x,y=px,py
    ar.append(r)
rio=[[v for q in rdp([N[q] for q in w['nodes']],2) for v in(round(q[0]),round(q[1]))] for w in W if tag(w,'waterway')]
b=gzip.compress(json.dumps(dict(nudos=nud,aristas=ar,rio=rio),separators=(',',':')).encode(),9,mtime=0)

# La ruta de serie, por el camino más corto.
fin,ini=xy(*a.llegada),xy(*a.desde);cerca=lambda q:min(ids,key=lambda n:math.dist(N[n],q));s,g=cerca(ini),cerca(fin)
D={s:0};de={};H=[(0,s)]
while H:
    w,u=heapq.heappop(H)
    if u==g:break
    if w>D[u]:continue
    for v,l,P in G[u]:
        if w+l<D.get(v,1e18):D[v]=w+l;de[v]=(u,P);heapq.heappush(H,(w+l,v))
R=[];u=g
while u!=s:v,P=de[u];R=P[:-1]+R;u=v
R=rdp(R+[N[g]],2)+[fin];metros=sum(math.dist(*q) for q in zip(R,R[1:]))*METRO

med=[];fi=[]
for w in ca:
    P=[N[q] for q in w['nodes']];h=tag(w,'highway').split('_')[0]
    if h in('footway','path','steps') or tag(w,'area')=='yes' or P[0]==P[-1]:continue
    (med if h in('primary','secondary','tertiary') else fi).extend(d(rdp(c,1.6)) for c in recorta(P))
area=lambda P:abs(sum(x1*y2-x2*y1 for(x1,y1),(x2,y2) in zip(P,P[1:]+P[:1])))/2
zonas=[];rot=[]
for w in W:
    P=[N[q] for q in w['nodes']]
    if tag(w,'highway') or tag(w,'waterway') or len(P)<4:continue
    x,y=sum(q[0] for q in P[:-1])/(len(P)-1),sum(q[1] for q in P[:-1])/(len(P)-1)
    if not(CENTRO[0]<x<CENTRO[2] and CENTRO[1]<y<CENTRO[3]):continue
    if not tag(w,'place'):zonas.append(d(rdp(P,1.5),'Z'))
    if len(tag(w,'name'))<26:rot.append((area(P)*(6 if tag(w,'building') else 4 if tag(w,'place') else 1),tag(w,'name'),round(x),round(y)))
# Los rótulos más grandes, sin que se pisen entre ellos ni con el sitio.
ro=[]
for _,t,x,y in sorted(rot,reverse=True):
    if all(abs(x-X)>(len(t)+len(T))*5+10 or abs(y-Y)>34 for T,X,Y in ro) and not(abs(x-fin[0])<250 and -45<y-fin[1]<200) and t not in[r[0] for r in ro]:ro.append((t,x,y))
    if len(ro)==9:break
m=dict(ciudad=a.ciudad,desde=a.nombre_desde,metros=round(metros),origen=dict(lo=LO,la=LA,kx=KX,ky=KY,metro=METRO),caja=caja,llegada=[round(v) for v in fin],lugar=list(a.llegada),ruta=[[round(v) for v in q] for q in R],
    medias=''.join(med),finas=''.join(fi),rio=''.join(d(rdp(c,1.2)) for w in W if tag(w,'waterway') for c in recorta([N[q] for q in w['nodes']],200)),zonas=zonas,rotulos=[dict(t=t,x=x,y=y) for t,x,y in ro])
(RAIZ/'mapa').mkdir(exist_ok=True);(RAIZ/'mapa/calles.json.gz').write_bytes(b);(RAIZ/'src/datos').mkdir(parents=True,exist_ok=True)
(RAIZ/'src/datos/mapa.json').write_text(json.dumps(m,ensure_ascii=False,separators=(',',':')),'utf8')
print(f'{len(ids)} cruces, {len(ar)} calles, {len(b)//1024} KB · ruta de {round(metros)} m · rótulos: '+', '.join(r[0] for r in ro))
