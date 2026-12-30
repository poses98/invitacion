"""Da la vuelta a los trazos que la mano escribe al revés y quita los ajustes entre letras que no se notan.
Uso: girar.py entrada.json salida.json"""
import json,sys
d=json.load(open(sys.argv[1],encoding='utf8'))
for c in 'aáàoóògsSdbhfk95GyN0OÓ':
    g=d['glifos'][d['mapa'][c][0]];t=max(g['t'],key=len);k=g['t'].index(t);g['t'][k]=[v for i in range(len(t)-2,-1,-2) for v in t[i:i+2]]
d['kern']={k:v for k,v in d['kern'].items() if abs(v)>=.012}
json.dump(d,open(sys.argv[2],'w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
