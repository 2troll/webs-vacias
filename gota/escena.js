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
const RADIO = .3, CHOQUE = .78;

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
   return mix(c,vec3(1.,.78,.66),smoothstep(.52,.85,k)*.55*smoothstep(.02,.2,d.y));}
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
  vec3 piel(vec2 q,float k){ // normal del oleaje
   float e=.03+k*.004,a=ola(q);
   vec3 N=normalize(vec3(a-ola(q+vec2(e,0)),e*2.6,a-ola(q+vec2(0,e))));
   float calma=mix(.42,1.,smoothstep(1.,14.,length(q-G.xz)+ojo.y*.8));
   return normalize(mix(vec3(0,1,0),N,calma*(1.-clamp(k*.008,0.,.8))));}
  vec3 agua(vec3 d,vec3 N,float k,float a){
   float F=.03+.97*pow(1.-max(dot(N,-d),0.),5.);
   vec3 R=reflect(d,N);R.y=abs(R.y);
   vec3 c=mix(vec3(.035,.1,.2),vec3(.1,.27,.36),a);
   c=mix(c,cielo(R),clamp(F*1.25+.1,0.,1.));
   c+=vec3(1.,.72,.45)*pow(max(dot(R,SOL),0.),260.)*2.;
   return mix(c,vec3(1.,.67,.5),1.-exp(-k*.012));}
  vec3 mar(vec3 o,vec3 d){
   float k=max(o.y,.001)/max(-d.y,.002);vec2 q=o.xz+d.xz*k,b=q-G.xz;
   vec3 N=piel(q,k);float l=length(b);
   if(T>0.&&l<14.){float g=(choque(l+.02)-choque(l-.02))/.04;N=normalize(N-vec3(b.x,0.,b.y)/(l+.001)*g);}
   return agua(d,N,k,.45);}
  vec3 mundo(vec3 o,vec3 d){
   vec3 c=d.y>0.?cielo(d):mar(o,d);
   float dy=14.-o.y,k=dy/d.y;
   if(dy<0.)c=mix(c,mix(vec3(1.,.69,.52),vec3(.6,.33,.5),exp(-max(k,0.)*.016)),.88*smoothstep(0.,-3.,dy)*step(d.y,0.));
   if(k>0.){vec2 q=o.xz+d.xz*k;q.y-=o.y*.3;float f=fb(q*.13+t*.012),f2=fb(q*.13+t*.012+SOL.xz*.4);
    float den=smoothstep(dy<0.?.24-.1*foco:.4,dy<0.?.52+.16*foco:.74,f)*exp(-k*(dy<0.?.011:.006));
    float luz=clamp(.5+(f-f2)*(dy<0.?4.6:3.6),0.,1.);
    vec3 nb=mix(vec3(.43,.25,.46),vec3(1.,.82,.7),luz)+vec3(1.,.55,.3)*pow(max(dot(d,SOL),0.),6.)*.25;
    c=mix(c,mix(nb,vec3(1.,.69,.55),1.-exp(-k*.0055)),den);}
   float dentro=exp(-pow(dy/2.4,2.));
   if(dentro>.01){vec3 br=mix(vec3(.78,.5,.58),vec3(1.,.85,.75),fb(d.xz*2.+d.y*2.+vec2(0.,o.y*.9)+t*.05)+d.y*.3);c=mix(c,br,dentro*.95);}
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
    nit=mix(9.,1.9,foco);vec3 fo=mundo(o,d);nit=9.;return mix(fo,bo,cob);}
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

// Otras gotas que caen al lado: dan la velocidad
const K = movil ? 90 : 170, g = new THREE.InstancedBufferGeometry();
g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
g.setAttribute('s', new THREE.InstancedBufferAttribute(new Float32Array(K * 4).map(() => Math.random()), 4));
const ul = { corre: { value: 0 }, largo: { value: 0 }, G: u.G, ver: { value: 1 } };
const hilos = new THREE.Mesh(g, new THREE.ShaderMaterial({
  uniforms: ul, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `attribute vec4 s;uniform float corre,largo,ver;uniform vec3 G;varying vec2 v;varying float o;
  void main(){vec3 c=vec3(s.x-.5,fract(s.y+corre*(.6+s.w*.6))-.5,s.z-.5)*vec3(11.,7.,11.);
   float cerca=length(c.xz);c+=G;float L=.026+.09*pow(s.w,9.)+largo*(.5+s.w);
   vec4 a=viewMatrix*vec4(c-vec3(0.,L*.5,0.),1.),b=viewMatrix*vec4(c+vec3(0.,L*.5,0.),1.);
   vec4 p=mix(a,b,position.y);vec2 e=b.xy/-b.z-a.xy/-a.z;e=length(e)<1e-4?vec2(0.,1.):normalize(e);
   float gr=pow(s.w,9.);p.xy+=vec2(-e.y,e.x)*position.x*(.006+.008*s.w+.05*gr);
   v=vec2(position.x,position.y);o=ver*smoothstep(.8,1.5,cerca)*smoothstep(.5,1.4,-p.z)*smoothstep(9.,4.,-p.z)*mix(1.,.45,clamp(largo*1.4,0.,1.))*mix(1.,.4,gr);
   gl_Position=projectionMatrix*p;}`,
  fragmentShader: 'varying vec2 v;varying float o;void main(){float y=v.y*2.-1.;float a=(1.-v.x*v.x)*(1.-y*y);gl_FragColor=vec4(1.,.93,.88,a*o*.62);}',
})); hilos.frustumCulled = false; lluvia.add(hilos);

// Recorrido de cámara: [scroll, giro, elevación, distancia]
const vista = [
  [0, -.45, .08, 1.75], [.16, .95, .55, 1.8], [.3, 2.3, .2, 1.45], [.44, 3.7, -.3, 1.6], [.6, 5.1, -.42, 1.85],
  [CHOQUE, 6.16, .2, 3.3], [.9, 5.75, .27, 3.7], [1, 5.4, .34, 4.6],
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
  const H = 30 * (1 - s * s);
  // el choque corre solo, a cámara lenta, en cuanto la gota toca el agua
  if (H > .02) T = 0; else if (otra) T = 0; else if (dt && !quieto) T += dt * .62; else T = Math.max(.001, (p - CHOQUE) * 28);
  if (dt) { vel += (Math.min(1, Math.abs(antes - H) / dt / 14) - vel) * Math.min(1, dt * 6); corre += dt * (.16 + vel * 1.5); }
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
  ul.corre.value = corre; ul.largo.value = vel * 1.1; ul.ver.value = Math.min(1, Math.max(0, H / 2));
  r.clear(); r.render(esc, cam); if (H > .02) r.render(lluvia, cam);
});
