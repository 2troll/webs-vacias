import * as THREE from 'three';
import { animar, paso, raton, movil, quieto } from '../comun/base.js';

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('escena'), powerPreference: 'high-performance' });
r.autoClear = false;
const esc = new THREE.Scene(), lluvia = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .05, 200);
const V3 = (...a) => new THREE.Vector3(...a);
const u = {
  t: { value: 0 }, T: { value: 0 }, G: { value: V3() }, ojo: { value: V3() }, giro: { value: new THREE.Matrix3() },
  tan: { value: new THREE.Vector2(1, 1) }, sube: { value: .2 }, res: { value: new THREE.Vector2(1, 1) }, vel: { value: 0 }, foco: { value: 0 },
  modo: { value: new THREE.Vector4() }, lado: { value: V3() }, inc: { value: new THREE.Vector2(1, 0) },
};
const RADIO = .24, CHOQUE = .78;

const cuadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: u, depthTest: false, depthWrite: false, defines: { OCT: movil ? 4 : 5, PASOS: movil ? 64 : 96 },
  vertexShader: 'void main(){gl_Position=vec4(position,1.);}',
  fragmentShader: `uniform float t,T,sube,vel,foco;uniform vec4 modo;uniform vec3 lado;uniform vec2 inc;uniform vec3 G,ojo;uniform mat3 giro;uniform vec2 tan,res;
  const vec3 SOL=normalize(vec3(.22,.16,-1.));
  float h(vec2 v){v=fract(v*vec2(123.34,456.21));v+=dot(v,v+45.32);return fract(v.x*v.y);}
  float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float nit=9.; // detalle: bajo = fondo desenfocado, como en una foto macro
  float fb(vec2 v){float s=0.,a=.5;for(int i=0;i<OCT;i++){if(float(i)>=nit){float r=nit-float(i)+1.;if(r<=0.){s+=a*.5;a*=.5;continue;}s+=a*mix(.5,n(v),r);}else s+=a*n(v);v=mat2(1.6,1.2,-1.2,1.6)*v+3.1;a*=.5;}return s;}
  float smin(float a,float b,float k){float e=max(k-abs(a-b),0.)/k;return min(a,b)-e*e*k*.25;}

  vec3 cielo(vec3 d){
   float y=max(d.y,0.),s=max(dot(d,SOL),0.);
   vec3 c=mix(vec3(1.,.66,.45),vec3(.86,.42,.5),smoothstep(0.,.22,y));
   c=mix(c,vec3(.42,.3,.56),smoothstep(.15,.62,y));c=mix(c,vec3(.16,.17,.4),smoothstep(.5,1.,y));
   c=mix(c,c*vec3(.8,.74,.95),.5-.5*dot(normalize(d.xz+1e-4),normalize(SOL.xz)));
   c+=vec3(1.,.62,.32)*pow(s,14.)*.55+vec3(1.,.86,.66)*pow(s,900.)*3.+vec3(1.,.8,.55)*pow(s,120.)*.5;
   float k=fb(d.xz/(y+.14)*.8+vec2(t*.01,0.));
   float k2=fb(d.xz/(y+.14)*.8+vec2(t*.01,0.)+SOL.xz*.22),luz=clamp(.45+(k-k2)*4.,0.,1.);
   vec3 nb=mix(vec3(.1,.105,.19),vec3(.42,.33,.44),luz)+vec3(1.,.5,.26)*(pow(s,5.)*.5+exp(-y*7.)*.22)*(.35+luz);
   c*=mix(vec3(.96,.84,.86),vec3(.4,.4,.55),smoothstep(0.,.5,y));
   c=mix(c,nb,smoothstep(.22,.5,k+y*.12)*smoothstep(.015,.16,y)*.94);
   return mix(c,vec3(.74,.5,.47),exp(-y*26.)*.35);}
  float ola(vec2 q){return fb(q*.34+t*.05)*1.1+fb(q*1.3-t*.09)*.34;}
  // Altura del agua por el choque: cráter que se abre y se cierra, y anillos que se alejan
  float choque(float l){
   if(T<=0.)return 0.;
   float Rc=.3+.62*sqrt(min(T,1.5)),A=.46*sin(3.1416*clamp(T/1.25,0.,1.))*smoothstep(0.,.12,T);
   float s=-A*exp(-pow(l/Rc,4.));
   float fr=T*1.15+.2,e=exp(-T*.16)*smoothstep(7.4,5.2,T);
   float tren=smoothstep(fr+.35,fr-.25,l)*smoothstep(max(0.,fr-3.4),fr-.3,l);
   s+=.062*e*tren*sin((l-fr)*7.5)*smoothstep(.25,.9,T)/(1.+l*.28);
   return s;}
  vec2 aros(vec2 q,float esc,float z){
   vec2 g=q*esc,i=floor(g),f=fract(g)-.5;float a=h(i+z),e=t*(.75+a*.3)+a*17.,c=floor(e),v=e-c;
   vec2 p=f-(vec2(h(i+c*1.7+z),h(i-c*2.3+z+5.))-.5)*.44;float l=length(p),R=v*.27;
   return p/(l+.001)*sin((l-R)*62.)*exp(-pow((l-R)*13.,2.))*(1.-v)*(1.-v)*smoothstep(0.,.06,v);}
  vec3 piel(vec2 q,float k){ // normal del oleaje
   float e=.03+k*.004,a=ola(q);
   vec3 N=normalize(vec3(a-ola(q+vec2(e,0)),e*2.6,a-ola(q+vec2(0,e))));
   float calma=mix(.42,1.,smoothstep(1.,14.,length(q-G.xz)+ojo.y*.8));
   N=mix(vec3(0,1,0),N,calma*(1.-clamp(k*.008,0.,.8)));
   float ll=smoothstep(34.,5.,k);
   if(ll>0.){vec2 w=aros(q,1.15,3.)+aros(q+7.3,1.7,11.)*.8+aros(q*mat2(.8,.6,-.6,.8),2.6,23.)*.6;N.xz-=w*ll*.42;}
   return normalize(N);}
  vec3 agua(vec3 d,vec3 N,float k,float a){
   float F=.03+.97*pow(1.-max(dot(N,-d),0.),5.);
   vec3 R=reflect(d,N);R.y=abs(R.y);
   vec3 c=mix(vec3(.025,.06,.13),vec3(.07,.16,.24),a);
   c=mix(c,cielo(R),clamp(F*1.25+.1,0.,1.));
   c+=vec3(1.,.72,.45)*pow(max(dot(R,SOL),0.),260.)*2.;
   return mix(c,vec3(.76,.52,.48),1.-exp(-k*.014));}
  vec3 mar(vec3 o,vec3 d){
   float k=max(o.y,.001)/max(-d.y,.002);vec2 q=o.xz+d.xz*k,b=q-G.xz;
   vec3 N=piel(q,k);float l=length(b);
   if(T>0.&&l<14.){float g=(choque(l+.02)-choque(l-.02))/.04;N=normalize(N-vec3(b.x,0.,b.y)/(l+.001)*g);}
   return agua(d,N,k,.45);}
  vec3 mundo(vec3 o,vec3 d){
   vec3 c=d.y>0.?cielo(d):mar(o,d);
   return c;}

  // Gota en caída: modos de vibración reales (armónicos de Legendre) sobre la base achatada por el aire
  float gota(vec3 q){
   q.xy=mat2(inc.x,inc.y,-inc.y,inc.x)*q.xy;
   float l=length(q)+1e-5;vec3 m=q/l;float x=m.y,x2=x*x,f=atan(m.z,m.x),s2=1.-x2;
   float P2=1.5*x2-.5,P3=x*(2.5*x2-1.5),P4=4.375*x2*x2-3.75*x2+.375,P5=x*(7.875*x2*x2-8.75*x2+1.875);
   float R=${RADIO.toFixed(2)}*(1.+modo.x*P2+modo.y*P3+modo.z*P4+modo.w*P5+s2*(lado.x*cos(2.*f+lado.z)+lado.y*x*cos(f*2.-lado.z*1.7))+.0025*s2*sin(x*15.-t*8.));
   return (l-R)*.86;}
  // Salpicadura: corona, chorro central y gotas sueltas
  float salpica(vec3 q){
   float l=length(q.xz),y=q.y-choque(l),d=y*.75;
   if(T<.4)d=smin(d,gota(q-vec3(0.,.3-T*2.4,0.)),.1);
   float an=atan(q.z,q.x),S=18.,id=floor(an/6.28318*S+.5),z=h(vec2(id+40.,3.)),fa=(an-id*6.28318/S);
   if(T<1.7){
    float c=clamp(T/1.35,0.,1.),al=.86*sin(3.1416*pow(c,.72))*(.6+.1*sin(an*3.+1.)+.07*sin(an*7.)+(.12+.3*z)*pow(.5+.5*cos(an*S),2.5));
    float rr=.34+.5*sqrt(T)+max(q.y,0.)*(.2+.55*c)+sin(an*7.+q.y*4.)*.018,gr=mix(.05,.016,clamp(q.y/max(al,.01),0.,1.))*smoothstep(1.4,.9,T);
    float pared=max(abs(l-rr)*.8-gr,q.y-al);
    float re=.34+.5*sqrt(T)+al*(.2+.55*c);
    float borde=length(vec2(l-re,q.y-al))-.034*smoothstep(1.4,.8,T)*smoothstep(0.,.2,T);
    d=smin(d,smin(pared,borde,.05),.13);}
   // gotas que saltan del borde, en tiro parabólico
   float g=T-.25-z*.3;
   if(g>0.&&g<1.8){float rx=.72+g*(.55+z*.6),ry=.55+g*(1.15+z*.9)-g*g*1.55;
    vec3 b=vec3(l*cos(fa)-rx,q.y-ry,l*sin(fa)-(z-.5)*.09);d=min(d,(length(b)-(.022+.034*fract(z*7.)))*.8);}
   // chorro que sube cuando se cierra el cráter
   float j=T-1.05;
   if(j>0.&&j<2.1){float H=1.25*sin(3.1416*clamp(j/2.,0.,1.));
    float f=clamp(q.y/max(H,.01),0.,1.),w=(.045+.17*pow(1.-f,3.)+.022*sin(q.y*9.-j*7.)*f)*smoothstep(0.,.45,j);
    d=smin(d,max(l-w,q.y-H),.16);d=smin(d,length(q-vec3(0.,H,0.))-.088*smoothstep(0.,.5,j),.09);}
   float s=T-1.75;
   if(s>0.&&s<1.7){float yy=1.18+s*1.25-s*s*1.32;d=min(d,length(q-vec3(.03*s,yy,0.))-.082*(1.+.1*sin(s*16.)));}
   return d;}
  vec3 nG(vec3 q){vec2 e=vec2(.002,0);return normalize(vec3(gota(q+e.xyy)-gota(q-e.xyy),gota(q+e.yxy)-gota(q-e.yxy),gota(q+e.yyx)-gota(q-e.yyx)));}
  vec3 nS(vec3 q){vec2 e=vec2(.004,0);return normalize(vec3(salpica(q+e.xyy)-salpica(q-e.xyy),salpica(q+e.yxy)-salpica(q-e.yxy),salpica(q+e.yyx)-salpica(q-e.yyx)));}

  vec3 pinta(vec3 o,vec3 d){
   if(T<=0.){
    float cob=0.;vec3 bo=vec3(0.);vec3 c0=o-G;float b=dot(c0,d),R=.46,D=b*b-dot(c0,c0)+R*R;
    if(D>0.){
     float k=-b-sqrt(D),fin=-b+sqrt(D),m=1.,mk=k;
     for(int i=0;i<44;i++){float s=gota(c0+d*k);if(s<m){m=s;mk=k;}if(s<.0006||k>fin)break;k+=s*.9;}
     if(m<.0006){
      vec3 q=c0+d*k,N=nG(q),i1=refract(d,N,.752);
      float w=.02;for(int i=0;i<32;i++){float s=-gota(q+i1*w);if(s<.0006&&w>.03)break;w+=max(s,.002)*.9;}
      vec3 q2=q+i1*w,N2=-nG(q2),i2=refract(i1,N2,1.33);
      if(dot(i2,i2)<.1){vec3 rb=reflect(i1,N2);i2=refract(rb,N2,.752);if(dot(i2,i2)<.1)i2=rb;}
      vec3 a=mundo(G+q2,normalize(i2));
      float F=.02+.98*pow(1.-max(dot(N,-d),0.),5.);
      vec3 R1=reflect(d,N);
      a=a*vec3(.95,.97,1.)+vec3(1.,.8,.6)*pow(max(dot(normalize(i2),SOL),0.),60.)*.8;
      a=mix(a,cielo(vec3(R1.x,abs(R1.y),R1.z)),F);
      a+=vec3(1.,.93,.84)*pow(max(dot(R1,normalize(SOL+vec3(0.,.35,0.))),0.),220.)*2.2;
      a+=vec3(1.,.95,.9)*pow(max(dot(R1,normalize(vec3(-.5,.8,.35))),0.),90.)*.8;
      return a;}
      cob=smoothstep(2.2*tan.y/res.y*mk,0.,m)*.75;vec3 Nb=normalize(c0+d*mk);bo=cielo(vec3(reflect(d,Nb).x,abs(reflect(d,Nb).y),reflect(d,Nb).z))*.8;}
    // sombra y reflejo en el mar justo antes de tocar
    nit=mix(9.,2.8,foco);vec3 fo=mundo(o,d);nit=9.;return mix(fo,bo,cob);}
   // caja alrededor del choque
   vec3 q=o-vec3(G.x,0.,G.z);vec3 iv=1./d,a=(vec3(-2.6,-.6,-2.6)-q)*iv,b=(vec3(2.6,1.75,2.6)-q)*iv,mi=min(a,b),ma=max(a,b);
   float k=max(max(mi.x,mi.y),max(mi.z,0.)),fin=min(ma.x,min(ma.y,ma.z));
   if(k<fin&&T<8.){
    bool toca=false;float s=1.;
    for(int i=0;i<PASOS;i++){s=salpica(q+d*k);if(s<.0012*(1.+k*.4)){toca=true;break;}k+=s*.62;if(k>fin)break;}
    if(!toca&&k<fin&&s<.008)toca=true;
    if(toca){
     vec3 w=q+d*k,N=nS(w);float l=length(w.xz),alt=w.y-choque(l);
     float suelto=smoothstep(.015,.09,alt);
     vec3 pi=piel(w.xz+G.xz,k);N=normalize(N+vec3(pi.x,0.,pi.z)*(1.-suelto)*smoothstep(.4,2.6,l+T*.3));
     float orilla=smoothstep(1.9,2.4,l);
     vec3 mr=agua(d,N,k,.45);
     if(suelto<.01&&orilla>0.)return mix(mr,mundo(o,d),orilla);
     // lámina de agua: deja pasar la luz del cielo
     vec3 rf=normalize(d-N*.42);vec3 R=reflect(d,N);R.y=abs(R.y);
     float F=.04+.96*pow(1.-max(dot(N,-d),0.),4.);
     vec3 lam=mix(mundo(w+vec3(G.x,.02,G.z),rf)*vec3(.86,.93,1.)+vec3(.02,.05,.07),cielo(R),F)+vec3(1.,.88,.72)*pow(max(dot(R,SOL),0.),70.)*1.6+vec3(1.,.95,.9)*pow(max(dot(R,normalize(vec3(-.5,.8,.35))),0.),60.)*.6;
     lam+=vec3(1.,.6,.36)*pow(max(dot(d,SOL),0.),4.)*.12;
     return mix(mr,lam,suelto);}}
   return mundo(o,d);}
  void main(){
   vec2 v=gl_FragCoord.xy/res*2.-1.;
   vec3 d=normalize(giro*vec3(v.x*tan.x,(v.y-sube)*tan.y,-1.));
   vec3 c=pinta(ojo,d);
   v.x*=.9;c*=1.-.13*dot(v,v)*.6;
   c=c/(1.+max(c-.8,0.)*.7);
   c+=(h(gl_FragCoord.xy)-.5)/255.;
   gl_FragColor=vec4(c,1.);}`,
})); cuadro.frustumCulled = false; esc.add(cuadro);

// Lluvia: 1) hilos rápidos, 2) gotas pequeñas con reflejo que caen al lado, 3) salpicaduras en el mar
const ul = { t: u.t, corre: { value: 0 }, cae: { value: 0 }, largo: { value: 0 }, G: u.G, C: { value: V3() }, giro: u.giro };
const azar = (n, k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k).map(() => Math.random()), k);
function capa(n, vertexShader, fragmentShader, extra = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('s', azar(n, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: ul, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader, fragmentShader, ...extra }));
  m.frustumCulled = false; lluvia.add(m); return m;
}
const hilos = capa(movil ? 1500 : 3600, `attribute vec4 s;uniform float t,largo;uniform vec3 C;varying vec2 v;varying float o;
  void main(){float ve=9.+s.w*5.;vec3 B=vec3(17.,11.,17.);
   vec3 c=(fract(vec3(s.x,s.y-t*ve/B.y,s.z)-C/B)-.5)*B+C;c.x+=(c.y-C.y)*.05;
   float L=.26+.34*s.w+largo*.4;
   vec4 a=viewMatrix*vec4(c,1.),b=viewMatrix*vec4(c+vec3(.05,1.,0.)*L,1.);float z=-a.z;
   vec4 p=mix(a,b,position.y*.5+.5);vec2 e=b.xy/-b.z-a.xy/-a.z;e=length(e)<1e-5?vec2(0.,1.):normalize(e);
   p.xy+=vec2(-e.y,e.x)*position.x*(.0035+.0022*s.w+z*.0006);
   v=position.xy;o=smoothstep(.7,1.6,z)*smoothstep(10.5,5.,z)*step(.02,c.y)*mix(.3,.68,s.w*s.w);
   gl_Position=projectionMatrix*p;if(b.z>-.1||a.z>-.1)gl_Position=vec4(2.);}`,
  'varying vec2 v;varying float o;void main(){float a=(1.-v.x*v.x)*smoothstep(-1.,-.7,v.y)*(1.-smoothstep(-.4,1.,v.y)*.85);gl_FragColor=vec4(1.,.9,.86,a*o);}');
const gotitas = capa(movil ? 46 : 90, `attribute vec4 s;uniform float t,corre,cae;uniform vec3 C;varying vec2 v;varying float o,k;varying vec3 vd;
  void main(){vec3 B=vec3(9.,6.5,9.);float d=.25+s.w*.9;
   vec3 c=(fract(vec3(s.x,s.y-(t*d*.55+corre*(s.w-.35)+cae*(3.+s.w*2.))/B.y*2.,s.z)-C/B)-.5)*B+C;c.x+=sin(t*.6+s.x*40.)*.05;c.z+=cos(t*.5+s.z*40.)*.05;
   vec4 p=viewMatrix*vec4(c,1.);float z=-p.z,R=.022+.075*pow(s.w,2.2);vd=normalize(c-cameraPosition);
   float w=t*(9.-s.w*3.)+s.y*50.,q=.07*sin(w);p.xy+=position.xy*R*vec2(1.06-q,.94+q)*1.05;
   v=position.xy;k=s.y;o=smoothstep(1.,1.9,z)*smoothstep(8.,5.,z)*step(R,c.y);gl_Position=projectionMatrix*p;}`,
  `varying vec2 v;varying float o,k;varying vec3 vd;uniform mat3 giro;
  vec3 ci(vec3 d){vec3 S=normalize(vec3(.22,.16,-1.));float y=d.y,s=max(dot(d,S),0.);
   vec3 c=y>0.?mix(vec3(1.,.64,.48),vec3(.36,.29,.44),smoothstep(0.,.42,y)):mix(vec3(.8,.54,.5),vec3(.16,.17,.27),smoothstep(0.,-.4,y));
   return c+vec3(1.,.7,.45)*(pow(s,12.)*.5+pow(s,200.)*1.6);}
  void main(){float l=length(v);if(l>1.)discard;float z=sqrt(1.-l*l);
   vec3 n=giro*vec3(v,z);vec3 d=normalize(vd*1.05-n*.0-giro*vec3(v*1.55*(.6+.4*l),0.));
   vec3 c=ci(d);float F=.03+.97*pow(1.-z,4.);vec3 r=reflect(vd,n);c=mix(c,ci(vec3(r.x,abs(r.y),r.z)),F);
   c*=1.-.3*smoothstep(.76,.98,l);c+=vec3(1.,.96,.9)*(smoothstep(.2,.06,length(v-vec2(-.34,.42)))*.9+smoothstep(.3,.05,length((v-vec2(.3,-.55))*vec2(.7,1.4)))*.4);
   gl_FragColor=vec4(c,o*smoothstep(1.,.93,l));}`);
const chispas = capa(movil ? 420 : 1100, `attribute vec4 s;uniform float t;uniform vec3 C;varying vec2 v;varying float o;
  float h(float n){return fract(sin(n)*43758.5453);}
  void main(){float g=floor(float(gl_InstanceID)/5.),e=t*(1.3+h(g)*.6)+h(g*3.1)*9.,c=floor(e),f=e-c,T=f*.55;
   vec2 q=(vec2(h(g*1.7+c*.37),h(g*2.9+c*.73))-.5)*15.;vec2 L=floor(C.xz);
   float a=s.x*6.283,r=(.12+s.y*.28)*T*2.;vec3 p=vec3(q.x+L.x+cos(a)*r,0.,q.y+L.y+sin(a)*r);
   p.y=(.7+s.z*.75)*T-2.6*T*T;
   vec4 m=viewMatrix*vec4(p,1.);float z=-m.z;m.xy+=position.xy*(.005+.008*s.w);v=position.xy;
   o=step(0.,p.y)*smoothstep(.6,1.4,z)*smoothstep(13.,5.,z);gl_Position=projectionMatrix*m;}`,
  'varying vec2 v;varying float o;void main(){float l=dot(v,v);if(l>1.)discard;gl_FragColor=vec4(mix(vec3(1.,.84,.74),vec3(.4,.34,.45),smoothstep(.4,-.6,v.y)),o*(1.-l*l)*.7);}');

// Recorrido de cámara: [scroll, giro, elevación, distancia]
const vista = [
  [0, -.4, -.02, 3.7], [.16, .95, .5, 3.6], [.3, 2.3, .16, 3.0], [.44, 3.7, -.22, 3.1], [.6, 5.1, -.3, 3.3],
  [CHOQUE, 6.16, .17, 4.3], [.9, 5.75, .2, 4.6], [1, 5.4, .24, 5.4],
];
function camara(p) {
  let i = 0; while (i < vista.length - 2 && p > vista[i + 1][0]) i++;
  const a = vista[i], b = vista[i + 1], z = vista[i - 1] || a, y = vista[i + 2] || b, k = Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0]))), h = b[0] - a[0];
  return [1, 2, 3].map(j => {
    const m1 = (b[j] - z[j]) / (b[0] - z[0] || 1) * h, m2 = (y[j] - a[j]) / (y[0] - a[0] || 1) * h, k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * b[j] + (k3 - k2) * m2;
  });
}
let ronda = 0, T = 0, otra = 0, antes = 30, vel = 0, corre = 0, alto = false; const m4 = new THREE.Matrix4();
animar(r, (w, a, dpr) => {
  u.res.value.set(w * dpr, a * dpr); alto = w < a; const ty = alto ? .6 : .46;
  u.tan.value.set(ty * w / a, ty); cam.fov = Math.atan(ty) * 2 * 180 / Math.PI; cam.aspect = w / a; cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[9] = -u.sube.value; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}, (t, dt) => {
  const p = paso.p, s = Math.min(1, p / CHOQUE);
  // caída libre: la altura baja con el cuadrado del recorrido
  const H = 11.5 * (1 - s * s);
  // el choque corre solo, a cámara lenta, en cuanto la gota toca el agua
  if (H > .02) T = 0; else if (otra) T = 0; else if (dt && !quieto) T += dt * .62; else T = Math.max(.001, (p - CHOQUE) * 28);
  if (dt) { vel += (Math.min(1, Math.abs(antes - H) / dt / 6) - vel) * Math.min(1, dt * 6); corre += dt * vel * 3; if (H < .02) ul.cae.value += dt; }
  antes = H;
  // cuando el mar se calma cae otra gota
  let Hg = H;
  if (H > .02) otra = 0;
  else if (T > 7.4 || otra) { otra += dt * .62; Hg = 7 - 4.9 * otra * otra; if (Hg <= .02) { otra = 0; T = .001; Hg = 0; } else T = 0; }
  // vibración: alterna alargada y aplastada, y la velocidad la aplasta por debajo
  const lat = .75 + .25 * Math.sin(t * .4), w = t * 3.1;
  u.modo.value.set(-.085 - vel * .07 + Math.cos(w) * .085 * lat, .03 + vel * .035 + Math.sin(w * 1.94 + .6) * .032, .008 + Math.cos(w * 2.9 + 1) * .011, Math.sin(w * 3.9) * .003);
  u.lado.value.set(Math.sin(w * .97 + 2) * .038, Math.cos(w * 1.6) * .03, t * .5);
  const ang = Math.sin(t * .9) * .1 + Math.sin(t * 1.7) * .05; u.inc.value.set(Math.cos(ang), Math.sin(ang));
  u.foco.value = Math.min(1, Math.max(0, (H - .5) / 5));
  u.t.value = t; u.T.value = T; u.vel.value = vel; u.G.value.set(0, Hg + RADIO, 0);
  let [az, el, di] = camara(p);
  // además del scroll, la cámara da vueltas sola alrededor de la gota
  const libre = 1 - Math.min(1, Math.max(0, (p - .45) / .27)), sua = libre * libre * (3 - 2 * libre);
  if (libre === 1) { ronda += dt * .2; if (ronda > Math.PI) ronda -= 2 * Math.PI; }
  az += ronda * sua + (1 - sua) * Math.sin(t * .17) * .42 + raton.sx * .3;
  el += Math.sin(t * .27) * .1 * (.35 + .65 * sua) - raton.sy * .14; di *= 1 + Math.sin(t * .21 + 1) * .07; if (alto) di *= 1.45;
  const F = V3(0, H + RADIO, 0); if (H < .02) F.y = RADIO + .1;
  // la gota se balancea dentro del cuadro: la cámara la persigue con algo de retraso
  const bal = Math.min(1, H / 3);
  F.x += (Math.sin(t * .83) * .05 + Math.sin(t * 1.9) * .015) * bal; F.y += (Math.sin(t * .67 + 2) * .06 + vel * .16) * bal; F.z += Math.cos(t * .74) * .05 * bal;
  cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(di).add(F);
  cam.position.y = Math.max(cam.position.y, .42);
  // el agua sacude un poco la cámara al recibir el golpe
  if (T > 0 && T < .6) cam.position.y += Math.sin(T * 60) * .012 * (1 - T / .6);
  const lad = (.06 + Math.sin(t * .37) * .05) * sua + Math.sin(t * .19) * .02; cam.up.set(Math.cos(az) * lad, 1, -Math.sin(az) * lad); cam.lookAt(F); cam.updateMatrixWorld();
  u.ojo.value.copy(cam.position); u.giro.value.setFromMatrix4(m4.extractRotation(cam.matrixWorld));
  ul.corre.value = corre; ul.largo.value = vel; ul.C.value.copy(F); chispas.visible = cam.position.y < 9;
  r.clear(); r.render(esc, cam); r.render(lluvia, cam);
});
