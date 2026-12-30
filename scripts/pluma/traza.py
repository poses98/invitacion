import sys,json,math,numpy as np
from scipy import ndimage as nd
from skimage.morphology import skeletonize
from collections import defaultdict
import heapq
def grafo(sk):
    P=set(map(tuple,np.argwhere(sk)))
    def vec(p):
        y,x=p; r=[]
        for dy,dx in((0,1),(1,0),(0,-1),(-1,0)):
            q=(y+dy,x+dx)
            if q in P:r.append(q)
        for dy,dx in((1,1),(1,-1),(-1,1),(-1,-1)):
            q=(y+dy,x+dx)
            if q in P and (y+dy,x) not in P and (y,x+dx) not in P:r.append(q)
        return r
    V={p:vec(p) for p in P}
    return P,V
def aristas(sk):
    P,V=grafo(sk)
    if not P:return [],{}
    nod=[p for p in P if len(V[p])!=2]
    # agrupa nodos contiguos
    gid={};G=[]
    for p in nod:
        if p in gid or len(V[p])<3:continue
        st=[p];gid[p]=len(G);g=[p]
        while st:
            a=st.pop()
            for q in V[a]:
                if q not in gid and len(V[q])>2:gid[q]=len(G);g.append(q);st.append(q)
        G.append(tuple(np.mean(g,0)))
    for p in nod:
        if p not in gid:gid[p]=len(G);G.append(tuple(map(float,p)))
    if not nod:
        p=min(P,key=lambda q:q[0]-q[1]*.6);gid[p]=0;G.append(tuple(map(float,p)))
    E=[];vis=set()
    for p in list(gid):
        for q in V[p]:
            if q in gid and gid[q]==gid[p]:continue
            if (p,q) in vis:continue
            cam=[p,q];vis.add((p,q))
            while cam[-1] not in gid:
                sig=[r for r in V[cam[-1]] if r!=cam[-2]]
                if not sig:break
                cam.append(sig[0])
            if cam[-1] in gid:
                vis.add((cam[-1],cam[-2]))
                E.append((gid[p],gid[cam[-1]],[G[gid[p]]]+[tuple(map(float,c)) for c in cam[1:-1]]+[G[gid[cam[-1]]]]))
    return E,dict(enumerate(G))
L=lambda c:sum(math.dist(a,b) for a,b in zip(c,c[1:]))
def poda(E,G,mn):
    while 1:
        g=defaultdict(int)
        for a,b,_ in E:g[a]+=1;g[b]+=1
        cand=[e for e in E if L(e[2])<mn and (g[e[0]]==1)!=(g[e[1]]==1)]
        if not cand or len(E)==1:break
        E=[e for e in E if e is not min(cand,key=lambda e:L(e[2]))]
        E=funde(E)
    return funde(E)
def funde(E):
    while 1:
        inc=defaultdict(list)
        for i,(a,b,_) in enumerate(E):inc[a].append(i);inc[b].append(i)
        h=None
        for n,l in inc.items():
            if len(l)==2 and l[0]!=l[1]:h=(n,l);break
        if not h:return E
        n,(i,j)=h;a=E[i];b=E[j]
        ca=a[2] if a[1]==n else a[2][::-1]; na=a[0] if a[1]==n else a[1]
        cb=b[2] if b[0]==n else b[2][::-1]; nb=b[1] if b[0]==n else b[0]
        E=[e for k,e in enumerate(E) if k not in(i,j)]+[(na,nb,ca+cb[1:])]
def dirr(c,l=9):
    # dirección al salir
    i=1;s=0
    while i<len(c)-1 and s<l:s+=math.dist(c[i-1],c[i]);i+=1
    v=(c[i][0]-c[0][0],c[i][1]-c[0][1]);n=math.hypot(*v) or 1
    return v[0]/n,v[1]/n
def recorre(E,G,xh,ret=.75):
    inc=defaultdict(list)
    for i,(a,b,_) in enumerate(E):inc[a].append(i);inc[b].append(i)
    falta=set(range(len(E)));tr=[]
    while falta:
        ends=[n for n in inc if sum((E[i][0]==n)+(E[i][1]==n) for i in inc[n] if i in falta)//1%2==1 and any(i in falta for i in inc[n])]
        ends=ends or [n for n in inc if any(i in falta for i in inc[n])]
        n=min(ends,key=lambda n:G[n][1]+.45*G[n][0])
        cam=[G[n]];
        while 1:
            op=[]
            for i in set(inc[n]):
                if i not in falta:continue
                for s in (0,1):
                    if E[i][s]==n:op.append((i,E[i][1-s],E[i][2] if s==0 else E[i][2][::-1]))
            if op:
                if len(cam)>3:
                    v=dirr(cam[::-1]);v=(-v[0],-v[1])
                    op.sort(key=lambda o:-(v[0]*dirr(o[2])[0]+v[1]*dirr(o[2])[1]))
                else: op.sort(key=lambda o:-dirr(o[2])[0]-.2*dirr(o[2])[1])
                i,n,c=op[0];falta.discard(i);cam+=c[1:];continue
            if not falta:break
            # repasar un trazo ya hecho, como hace la mano, si está cerca
            D={n:(0,[G[n]])};pq=[(0,n)];mejor=None;done=set()
            while pq:
                dd,a=heapq.heappop(pq)
                if a in done:continue
                done.add(a)
                if a!=n and any(i in falta for i in inc[a]):mejor=a;break
                for i in inc[a]:
                    for s in(0,1):
                        if E[i][s]==a:
                            b=E[i][1-s];c=E[i][2] if s==0 else E[i][2][::-1];nd_=dd+L(c)
                            if b not in D or nd_<D[b][0]:D[b]=(nd_,D[a][1]+c[1:]);heapq.heappush(pq,(nd_,b))
            if mejor is None or D[mejor][0]>ret*xh:break
            cam+=D[mejor][1][1:];n=mejor
        tr.append(cam)
    return tr
def suaviza(c,dt,paso):
    c=np.array(c)
    if len(c)>5:
        q=nd.gaussian_filter1d(c,3,axis=0,mode='nearest');q[0]=c[0];q[-1]=c[-1];c=q
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]
    n=max(2,int(s[-1]/paso)+1);t=np.linspace(0,s[-1],n)
    y=np.interp(t,s,c[:,0]);x=np.interp(t,s,c[:,1])
    w=nd.map_coordinates(dt,[y,x],order=1)
    if len(w)>4:w=nd.gaussian_filter1d(w,1.2,mode='nearest')
    return np.c_[x,y,w]
