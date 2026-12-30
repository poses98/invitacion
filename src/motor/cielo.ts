/* WebGL sin librerías: el cielo vivo, el polvo de luz y la bola de cristal con humo de verdad. */
const V = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`

const COMUN = `precision highp float;
uniform vec2 uRes;uniform vec2 uImg;uniform float uT,uQ,uHumo,uBlanco,uCielo,uDpr;uniform vec3 uBola,uV1,uV2;uniform float uNace;uniform sampler2D uR,uF;
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec4 t=texture2D(uR,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.);return mix(t.r,t.a,f.z);}
vec3 luz(){return mix(mix(vec3(.55,.62,.5),vec3(1.,.13,.07),smoothstep(.15,1.,uHumo)),vec3(.8,.95,.92),uBlanco);}
vec3 cielo(vec2 s){
  float e=max(uRes.x/uImg.x,uRes.y/uImg.y)*mix(1.1,1.03,uQ);
  vec2 g=vec2((s.x-uRes.x*.5)/(uImg.x*e)+.5,s.y/(uImg.y*e));
  float arriba=smoothstep(.24,.5,g.y);
  vec3 w=vec3(g*vec2(3.,4.),uT*.035);
  g+=(vec2(n3(w),n3(w+9.))-.5)*.035*arriba;
  vec3 c=texture2D(uF,vec2(clamp(g.x,0.,1.),1.-clamp(g.y,0.,1.))).rgb;
  c=pow(c,vec3(.94))*mix(1.45,1.2,arriba);
  // Las ventanas titilan un poco, como velas.
  float amb=smoothstep(.12,.4,c.r-c.b);
  c*=1.+amb*.35*(n3(vec3(s*.03/uDpr,uT*1.4))-.4);
  return c*uCielo+vec3(.012,.035,.042)*(1.-uCielo);
}`

const FONDO = COMUN + `
void main(){
  vec2 s=gl_FragCoord.xy;vec3 c=cielo(s);
  // La bola ilumina la noche: primero tenue, roja cuando se llena.
  float d=length(s-uBola.xy)/max(uBola.z,1.),hay=uNace;
  float l=dot(c,vec3(.3,.6,.1));
  vec3 L=luz();
  c+=L*(l*1.5+.03)*exp(-d*.62)*hay*mix(.35,1.5,uHumo);
  c=mix(c,c*vec3(1.5,.62,.6),hay*uHumo*(1.-uBlanco)*.6);
  // Luz de las velas.
  float vv=exp(-length(s-uV1.xy)/uRes.y*5.)*uV1.z+exp(-length(s-uV2.xy)/uRes.y*5.)*uV2.z;
  c+=vec3(1.,.55,.2)*vv*(l*2.2+.075);
  vec2 q=s/uRes-.5;c*=1.-dot(q,q)*.55;
  c+=(texture2D(uR,s/256.).r-.5)/170.;
  gl_FragColor=vec4(c,1.);
}`

const BOLA = COMUN + `
uniform vec2 uTilt;uniform float uGiro,uFrase;
float fbm(vec3 p){return n3(p)*.54+n3(p*2.07+3.1)*.29+n3(p*4.3+7.7)*.17;}
vec3 oro(vec3 N,float h){
  float m=.32+.5*pow(.5+.5*sin(N.x*4.2+N.y*2.+1.9),4.)+.25*pow(max(0.,dot(N,normalize(vec3(-.5,.6,.6)))),12.);
  vec3 c=mix(vec3(.3,.15,.04),vec3(1.,.8,.42),m);
  float filo=smoothstep(.05,.062,abs(h));
  float punto=smoothstep(.35,.0,abs(fract((atan(N.x,N.z))*9.)-.5))*smoothstep(.03,.0,abs(h));
  return c*(1.-.45*punto)+filo*vec3(.22,.15,.06);
}
void main(){
  vec2 p=(gl_FragCoord.xy-uBola.xy)/uBola.z;float r2=dot(p,p),r=sqrt(r2);
  float nace=uNace;
  if(r>1.){float h=exp(-(r-1.)*7.)*.42+exp(-(r-1.)*2.2)*.1;h*=smoothstep(1.9,1.2,r);gl_FragColor=vec4(luz()*h*mix(.55,1.,uHumo)*nace,0.);return;}
  float z=sqrt(1.-r2);vec3 N=vec3(p,z);
  vec3 c=cielo(uBola.xy-p*uBola.z*(1.15+1.5*r2)+vec2(0.,uRes.y*-.12))*vec3(.8,.95,.95)*1.15;
  vec3 eje=normalize(vec3(.26+uTilt.x,.93,.24+uTilt.y));
  vec3 A=vec3(p,-z);float ha=dot(A,eje)+.44;
  c=mix(c,oro(A,ha)*.4,smoothstep(.078,.068,abs(ha))*.85);
  // Humo: se atraviesa la esfera de delante atrás.
  vec3 osc=mix(vec3(.2,.004,.012),vec3(.38,.5,.52),uBlanco),med=mix(vec3(.78,.035,.03),vec3(.78,.88,.88),uBlanco),cla=mix(vec3(1.,.36,.16),vec3(1.),uBlanco);
  float f=uHumo;vec3 H=vec3(0.);float T=1.;
  float j=texture2D(uR,gl_FragCoord.xy/256.).r;
  for(int i=0;i<12;i++){
    float k=(float(i)+j)/12.;vec3 q=vec3(p,mix(z,-z,k));float rr=length(q);
    float a=uGiro+uT*.1+(1.-rr)*(1.6+f);float s=sin(a),o=cos(a);
    vec3 m=vec3(q.x*o-q.z*s,q.y,q.x*s+q.z*o);
    m+=.6*(vec3(n3(m*2.1+uT*.07),n3(m*2.1+5.-uT*.05),n3(m*2.1+11.))-.5);
    float d=fbm(m*3.1+vec3(0.,-uT*.09,0.));d=mix(d,1.-abs(2.*d-1.)*1.5,.34);
    float lo=mix(.86,.43,f);
    float den=smoothstep(lo,lo+.3,d)*f+smoothstep(-.42,-.98,q.y+.25*(d-.5))*smoothstep(.3,.7,d)*(1.-f)*.55;
    den*=smoothstep(1.,.86,rr);
    float al=1.-exp(-den*z*1.25);
    float l=clamp(.42+.5*q.y+.35*q.z-.2*q.x,0.,1.)*smoothstep(.3,.8,d)+.45*exp(-rr*rr*4.)*f;
    vec3 hc=mix(mix(osc,med,smoothstep(.05,.45,l)),cla,smoothstep(.4,1.,l));
    hc=mix(vec3(.5,.66,.64)*(.4+l),hc,max(smoothstep(0.,.35,f),uBlanco));
    H+=T*al*hc;T*=1.-al;
  }
  c=c*T+H;
  c*=1.-uFrase*.42*exp(-pow(length((p-vec2(0.,.1))*vec2(1.,1.25)),2.)*2.2);
  float h=dot(N,eje)+.44;
  c=mix(c,oro(N,h),smoothstep(.08,.07,abs(h)));
  c*=1.-.35*smoothstep(.17,.08,abs(h))*step(.08,abs(h));
  // Cristal: borde, brillo de ventana y reflejo cálido de la ciudad.
  float fr=pow(1.-z,3.);
  c+=fr*(luz()*.55+vec3(.18,.24,.22));c*=1.-.55*smoothstep(.93,1.,r)*(1.-fr*.4);
  float an=atan(p.y,p.x);
  float br=smoothstep(.05,.0,abs(r-.84))*smoothstep(.42,.12,abs(an-2.35));
  float br2=smoothstep(.03,.0,abs(r-.86))*smoothstep(.09,.04,abs(an-1.62));
  c+=(br*.5+br2*.4)*vec3(.95,1.,.94);
  c+=vec3(1.,.62,.25)*.22*smoothstep(.09,.0,abs(r-.9))*smoothstep(.7,.0,abs(an+1.45));
  float al=smoothstep(1.,1.-2.5/uBola.z,r)*nace;
  gl_FragColor=vec4(c*al,al);
}`

// Una vela con forma de cifra: cera con volumen, mecha y llama que se dobla con el aire.
const VELA = COMUN + `
uniform sampler2D uC;uniform vec3 uC0;uniform vec4 uC1;uniform vec2 uM;uniform float uCual,uSale,uDesde;
vec2 forma(vec2 p){vec4 t=texture2D(uC,p/1.5+.5);return uCual<.5?t.rg:t.ba;}
void main(){
  float S=uC0.z,co=cos(uC1.x),si=sin(uC1.x);
  vec2 d=(gl_FragCoord.xy-uC0.xy)/S,p=vec2(d.x*co+d.y*si,-d.x*si+d.y*co);
  float viva=uC1.y,ab=uC1.z;vec4 o=vec4(0.);
  vec2 f=forma(p);
  if(abs(p.x)<.74&&abs(p.y)<.74&&f.x>.01){
    vec2 e=vec2(.009,0.);
    vec2 gr=vec2(forma(p+e).y-forma(p-e).y,forma(p+e.yx).y-forma(p-e.yx).y);
    vec3 N=normalize(vec3(-gr*4.6,.62));
    float dm=length(p-uM);
    float luzL=max(0.,dot(N,normalize(vec3(uM-p+vec2(0.,.22),.35))));
    vec3 cera=vec3(.93,.88,.74)*(.2+.3*max(0.,dot(N,normalize(vec3(-.5,.7,.6)))));
    cera+=vec3(1.,.66,.32)*luzL*exp(-dm*1.7)*1.05*viva;
    cera+=vec3(1.,.42,.12)*exp(-dm*3.6)*1.25*viva; // la cera se enciende por dentro
    cera+=vec3(1.,.9,.7)*pow(max(0.,dot(N,normalize(vec3(-.35,.6,.75)))),26.)*(.16+.35*viva);
    cera+=vec3(.2,.32,.3)*pow(1.-N.z,2.);
    cera*=.94+.12*n3(vec3(p*24.,uCual*9.));
    float a=smoothstep(.35,.62,f.x);o=vec4(cera*a,a);
  }
  // Mecha y llama: siempre hacia arriba, vayan como vayan las velas.
  vec2 m=uC0.xy+S*vec2(uM.x*co-uM.y*si,uM.x*si+uM.y*co);
  vec2 q=(gl_FragCoord.xy-m)/S;
  float y=q.y,me=smoothstep(.013,.008,abs(q.x+.1*uC1.x*y-.12*ab*y))*step(-.03,y)*smoothstep(.085,.075,y);
  o=mix(o,vec4(mix(vec3(.05,.035,.03),vec3(1.,.4,.1),smoothstep(.05,.08,y)*max(viva,exp(-uDesde*1.3))),1.),me);
  y=(y-.035)/(.3*(.35+.65*viva));
  if(viva>.01&&y>-.15&&y<1.4){
    float x=q.x-ab*.17*y*y-(n3(vec3(q.y*7.-uT*2.6,uCual*7.,uT*.9))-.5)*.055*max(y,0.);
    float an=.062*pow(max(0.,1.-y),.72)*smoothstep(-.14,.3,y)*(1.+.07*sin(uT*11.+uCual*4.))*(.55+.45*viva);
    float k=abs(x)/max(an,1e-4);
    float cu=smoothstep(1.05,.55,k)*step(y,1.),nu=smoothstep(.75,.1,k)*smoothstep(1.,.35,y);
    vec3 fc=mix(vec3(1.,.42,.07),vec3(1.,.95,.76),nu);
    fc=mix(vec3(.14,.3,.95),fc,smoothstep(-.05,.26,y));
    float fa=cu*mix(.5,1.,smoothstep(-.05,.25,y))*smoothstep(0.,.2,viva);
    o=vec4(mix(o.rgb,fc*1.12,fa),max(o.a,fa));
  }
  vec2 gl=q-vec2(ab*.05,.14);float G=exp(-dot(gl,gl)*16.)*.34+exp(-length(gl)*3.6)*.2;
  G*=viva*(.93+.07*sin(uT*9.+uCual*3.))*smoothstep(1.,.6,length(gl));
  o.rgb+=vec3(1.,.55,.2)*G;
  // El hilo de humo al apagarse.
  if(uDesde<4.5&&viva<.3&&q.y>.05){
    float h=q.y-.06,w=(n3(vec3(q.y*3.2-uT*.9,uT*.35,uCual*5.))-.5)*.3*h+(sin(q.y*9.-uT*2.2)*.03+ab*.1)*h;
    float an=.008+.045*h,hu=exp(-pow((q.x-w*1.6)/an,2.))*smoothstep(uDesde*.42,uDesde*.42-.25,h)*smoothstep(0.,.05,h)*smoothstep(.85,.3,h);
    hu*=smoothstep(4.5,1.2,uDesde)*.4;o=o*(1.-hu)+vec4(vec3(.72,.8,.78)*hu,hu);
  }
  gl_FragColor=o*uSale;
}`

const VP = `precision highp float;
attribute vec2 aDe,aM;attribute vec4 aS;attribute vec2 aT;
uniform vec2 uRes;uniform float uT,uQ,uE,uDpr,uHumo,uBlanco;uniform vec3 uBola;uniform float uAl;varying vec4 vC;
float s3(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
void main(){
  vec2 P;float al,tam=1.+2.2*aS.w*aS.w;vec3 col=mix(vec3(1.,.72,.3),vec3(1.,.93,.75),aS.z);
  float tw=.6+.4*sin(uT*(1.5+3.*aS.x)+aS.y*40.);
  if(aT.x<0.){ // motas que flotan siempre
    P=aDe*uRes+vec2(sin(uT*.13*(1.+aS.x)+aS.y*20.)*26.,cos(uT*.1*(1.+aS.z)+aS.w*30.)*34.)*uDpr;
    al=.42*tw*s3(uT*.4);
  }else{
    float v=clamp((uE-(aT.x-1.15-.35*aS.x))/1.15,0.,1.),e=s3(v),ar=sin(3.1416*v);
    vec2 d=aM-aDe,n=vec2(-d.y,d.x)/max(length(d),1.);
    P=mix(aDe,aM,e)+n*ar*(aS.y-.5)*uRes.y*.16+vec2(sin(uE*2.+aS.z*9.),cos(uE*1.7+aS.w*9.))*ar*14.*uDpr;
    float ido=max(0.,uE-aT.x);
    al=mix(tw,1.,ar)*(v<1.?1.:exp(-ido*2.6)+step(aS.x,.05)*.55*tw);
    // Hacia la bola, en espiral.
    float b=clamp((uQ-aT.y*.34-.1*aS.y)/.46,0.,1.),g=s3(b);
    if(b>0.){
      float fuera=step(.62,aS.x),an=aS.y*6.283+uT*(.1+.16*aS.z)+(1.-g)*4.2;
      float ra=uBola.z*mix(.35+.5*aS.z,1.16+.42*aS.w*aS.w,fuera);
      vec2 o=vec2(cos(an),sin(an)*mix(1.,.3,fuera*g))*ra*(1.+(1.-g)*1.3);
      float ti=-.27;o=vec2(o.x*cos(ti)-o.y*sin(ti),o.x*sin(ti)+o.y*cos(ti));
      P=mix(P,uBola.xy+o,g);
      float detras=step(0.,sin(an))*step(length(o)/uBola.z,1.)*fuera;
      float fin=mix(0.,.75*tw*(1.-detras),fuera);
      al=mix(max(al,s3(b*6.)),fin,s3((b-.7)/.3));
    }
    col=mix(col,mix(vec3(1.,.42,.22),vec3(.95,1.,.97),uBlanco),uHumo*step(.9,uQ)*.7);
    tam*=1.+.5*ar;
  }
  gl_Position=vec4(P/uRes*2.-1.,0.,1.);gl_PointSize=tam*uDpr*3.4;vC=vec4(col,al*(aT.x<0.?1.:uAl));
}`
const FP = `precision mediump float;varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*9.)+.22*exp(-d*d*2.5)*(1.-d);gl_FragColor=vec4(vC.rgb*max(a,0.)*vC.a,0.);}`
const FL = `precision highp float;uniform vec3 uP;uniform vec2 uRes;void main(){vec2 d=(gl_FragCoord.xy-uP.xy)/uRes.y;float l=dot(d,d);float r=exp(-l*2600.)*.5+exp(-l*180.)*.2;r+=.35*exp(-abs(d.x)*90.)*exp(-abs(d.y)*900.)+.35*exp(-abs(d.y)*90.)*exp(-abs(d.x)*900.);gl_FragColor=vec4(vec3(1.,.82,.48)*r*uP.z,0.);}`

export type Cuadro = {
  t: number; e: number; q: number; bola: [number, number, number]; humo: number; blanco: number; frase: number
  tilt: [number, number]; giro: number; punta: [number, number, number]
  nace: number; motas: number; sale: number; velas: Vela[]
}
/** x, y, tamaño, giro; viva 0..1; aire: hacia dónde se dobla la llama; desde: segundos apagada. */
export type Vela = { x: number; y: number; S: number; a: number; viva: number; aire: number; desde: number }
export type Mota = { de: [number, number]; a: [number, number]; t: number; orden: number }

export function cielo(lienzo: HTMLCanvasElement) {
  const g = lienzo.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' })
  if (!g || !g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT)?.precision) return null
  const prog = (v: string, f: string) => {
    const p = g.createProgram()!
    for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]] as const) {
      const h = g.createShader(t)!; g.shaderSource(h, s); g.compileShader(h); g.attachShader(p, h)
      if (process.env.NODE_ENV !== 'production' && !g.getShaderParameter(h, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(h))
    }
    g.linkProgram(p)
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('WebGL: ' + g.getProgramInfoLog(p))
    const u: Record<string, WebGLUniformLocation | null> = {}
    return { p, u: (n: string) => (n in u ? u[n] : (u[n] = g.getUniformLocation(p, n))), a: (n: string) => g.getAttribLocation(p, n) }
  }
  let pF, pB, pP, pL, pC
  try { pF = prog(V, FONDO); pB = prog(V, BOLA); pP = prog(VP, FP); pL = prog(V, FL); pC = prog(V, VELA) } catch (e) { console.warn(e); return null }
  const quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW)

  // Ruido: el canal alfa es el rojo desplazado, así un solo acceso da dos capas.
  const N = 256, base = new Uint8Array(N * N), dos = new Uint8Array(N * N * 2)
  let x = 1234567
  for (let i = 0; i < N * N; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; base[i] = x & 255 }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { dos[(j * N + i) * 2] = base[j * N + i]; dos[(j * N + i) * 2 + 1] = base[((j + 17) % N) * N + ((i + 37) % N)] }
  const tR = g.createTexture(), tF = g.createTexture()
  g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tR)
  g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE_ALPHA, N, N, 0, g.LUMINANCE_ALPHA, g.UNSIGNED_BYTE, dos)
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR)
  g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, tF)
  g.texImage2D(g.TEXTURE_2D, 0, g.RGB, 1, 1, 0, g.RGB, g.UNSIGNED_BYTE, new Uint8Array([4, 11, 13]))
  for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b)

  // Las cifras de cera: forma y altura (la misma forma, desenfocada).
  const TC = 384, mechas: [number, number][] = []
  function cifras(ds: { d: string; caja: [number, number, number, number] }[]) {
    const c = document.createElement('canvas'); c.width = c.height = TC
    const x = c.getContext('2d', { willReadFrequently: true })!, px = new Uint8Array(TC * TC * 4)
    const difu = (a: Float32Array, r: number) => {
      const b = new Float32Array(a.length)
      for (const [paso, salto] of [[1, TC], [TC, 1]]) {
        for (let l = 0; l < TC; l++) { let s = 0; const o = l * salto
          for (let i = -r; i < TC; i++) { if (i + r < TC) s += a[o + (i + r) * paso]; if (i - r - 1 >= 0) s -= a[o + (i - r - 1) * paso]; if (i >= 0) b[o + i * paso] = s / (2 * r + 1) } }
        a.set(b)
      }
      return a
    }
    ds.forEach(({ d, caja: [cx, cy, cw, ch] }, k) => {
      const e = TC / 1.5 / ch, f = new Path2D(d)
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, TC, TC); x.setTransform(e * 0.92, 0, 0, e * 0.92, TC / 2 - (cx + cw / 2) * e * 0.92, TC / 2 - (cy + ch / 2) * e * 0.92)
      x.lineWidth = ch * 0.105; x.lineJoin = x.lineCap = 'round'; x.fill(f); x.stroke(f)
      const im = x.getImageData(0, 0, TC, TC).data, F = new Float32Array(TC * TC)
      let arriba = -1, sx = 0, n = 0
      for (let i = 0; i < F.length; i++) { F[i] = im[i * 4 + 3] / 255; if (F[i] > 0.5) { const fila = (i / TC) | 0; if (arriba < 0) arriba = fila; if (fila < arriba + 3) { sx += i % TC; n++ } } }
      mechas[k] = [(sx / n / TC - 0.5) * 1.5, (0.5 - (arriba + 2) / TC) * 1.5]
      const A = difu(difu(F.slice(), 8), 8), B = difu(F, 1)
      for (let i = 0; i < F.length; i++) { px[i * 4 + k * 2] = B[i] * 255; px[i * 4 + k * 2 + 1] = Math.max(0, A[i]) * 255 }
    })
    g!.activeTexture(g!.TEXTURE2); g!.bindTexture(g!.TEXTURE_2D, g!.createTexture()); g!.pixelStorei(g!.UNPACK_FLIP_Y_WEBGL, true)
    g!.texImage2D(g!.TEXTURE_2D, 0, g!.RGBA, TC, TC, 0, g!.RGBA, g!.UNSIGNED_BYTE, px); g!.pixelStorei(g!.UNPACK_FLIP_Y_WEBGL, false)
    for (const [a, b] of [[g!.TEXTURE_MIN_FILTER, g!.LINEAR], [g!.TEXTURE_MAG_FILTER, g!.LINEAR], [g!.TEXTURE_WRAP_S, g!.CLAMP_TO_EDGE], [g!.TEXTURE_WRAP_T, g!.CLAMP_TO_EDGE]]) g!.texParameteri(g!.TEXTURE_2D, a, b)
  }

  let img: [number, number] = [1024, 1536], pedida = '', llegada = -1, motas = 0, dpr = 1
  const bufs = g.createBuffer()

  return {
    cifras, mechas,
    /** Pone el fondo; si no llega, lo intenta otras dos veces y avisa. */
    foto(src: string, falla: () => void) {
      pedida = src
      const prueba = (n: number) => {
        const im = new Image()
        im.onload = () => { if (pedida !== src) return; g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, tF); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im); img = [im.naturalWidth, im.naturalHeight]; if (llegada === -1) llegada = -2 }
        im.onerror = () => { if (pedida !== src) return; if (n < 3) setTimeout(() => prueba(n + 1), n * 900); else falla() }
        im.src = n > 1 ? `${src}?${n}` : src
      }
      prueba(1)
    },
    mide(W: number, H: number, d: number) { dpr = d; lienzo.width = Math.round(W * d); lienzo.height = Math.round(H * d); g.viewport(0, 0, lienzo.width, lienzo.height) },
    polvo(ms: Mota[], sueltas: number, az: (i: number, s: number) => number) {
      const f = new Float32Array((ms.length + sueltas) * 10), H = lienzo.height
      ms.forEach((m, i) => f.set([m.de[0] * dpr, H - m.de[1] * dpr, m.a[0] * dpr, H - m.a[1] * dpr, az(i, 1), az(i, 2), az(i, 3), az(i, 4), m.t, m.orden], i * 10))
      for (let i = ms.length; i < ms.length + sueltas; i++) f.set([az(i, 5), az(i, 6), 0, 0, az(i, 1), az(i, 2), az(i, 3), az(i, 4), -1, 0], i * 10)
      motas = ms.length + sueltas
      g.bindBuffer(g.ARRAY_BUFFER, bufs); g.bufferData(g.ARRAY_BUFFER, f, g.STATIC_DRAW)
    },
    pinta(c: Cuadro) {
      const W = lienzo.width, H = lienzo.height, b = [c.bola[0] * dpr, H - c.bola[1] * dpr, c.bola[2] * dpr] as const
      if (llegada === -2) llegada = Math.max(0, c.t)
      const pon = (p: NonNullable<typeof pF>) => {
        g.useProgram(p.p)
        g.uniform2f(p.u('uRes'), W, H); g.uniform2f(p.u('uImg'), img[0], img[1]); g.uniform3f(p.u('uBola'), ...b)
        c.velas.forEach((v, i) => { const [mx, my] = mechas[i] ?? [0, 0], co = Math.cos(v.a), si = Math.sin(v.a); g.uniform3f(p.u(i ? 'uV2' : 'uV1'), (v.x + (mx * co - my * si) * v.S) * dpr, H - (v.y - (mx * si + my * co) * v.S - v.S * 0.14) * dpr, v.viva * c.sale) })
        g.uniform1i(p.u('uC'), 2); g.uniform1i(p.u('uR'), 0); g.uniform1i(p.u('uF'), 1)
        for (const [n, v] of [['uT', c.t], ['uE', c.e], ['uQ', c.q], ['uHumo', c.humo], ['uBlanco', c.blanco], ['uDpr', dpr], ['uGiro', c.giro], ['uFrase', c.frase], ['uNace', c.nace], ['uAl', c.motas], ['uSale', c.sale], ['uCielo', llegada < 0 ? 0 : Math.min(1, (c.t - llegada) / 1.2)]] as const) g.uniform1f(p.u(n), v)
      }
      const pleno = (p: NonNullable<typeof pF>) => { g.bindBuffer(g.ARRAY_BUFFER, quad); const a = p.a('p'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disableVertexAttribArray(a) }
      g.disable(g.BLEND); pon(pF); pleno(pF)
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA)
      if (c.nace > 0.003) {
        const m = b[2] * 1.9; g.enable(g.SCISSOR_TEST); g.scissor(Math.max(0, b[0] - m), Math.max(0, b[1] - m), m * 2, m * 2)
        pon(pB); g.uniform2f(pB.u('uTilt'), c.tilt[0], c.tilt[1]); pleno(pB); g.disable(g.SCISSOR_TEST)
      }
      if (c.sale > 0.003) {
        pon(pC); g.enable(g.SCISSOR_TEST)
        c.velas.forEach((v, i) => {
          const r = v.S * 1.75 * dpr, vx = v.x * dpr, vy = H - v.y * dpr
          g.scissor(Math.max(0, vx - r * 0.8), Math.max(0, vy - r * 0.5), r * 1.6, r * 1.6)
          g.uniform1f(pC.u('uCual'), i); g.uniform1f(pC.u('uDesde'), v.desde); g.uniform2f(pC.u('uM'), ...mechas[i])
          g.uniform3f(pC.u('uC0'), vx, vy, v.S * dpr); g.uniform4f(pC.u('uC1'), v.a, v.viva, v.aire, 0); pleno(pC)
        })
        g.disable(g.SCISSOR_TEST)
      }
      pon(pP); g.bindBuffer(g.ARRAY_BUFFER, bufs)
      const at = [['aDe', 2, 0], ['aM', 2, 8], ['aS', 4, 16], ['aT', 2, 32]] as const
      for (const [n, k, o] of at) { const a = pP.a(n); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, k, g.FLOAT, false, 40, o) }
      g.drawArrays(g.POINTS, 0, motas)
      for (const [n] of at) g.disableVertexAttribArray(pP.a(n))
      if (c.punta[2] > 0.01) { pon(pL); g.uniform3f(pL.u('uP'), c.punta[0] * dpr, H - c.punta[1] * dpr, c.punta[2]); pleno(pL) }
    },
  }
}
export type Cielo = NonNullable<ReturnType<typeof cielo>>
