import * as THREE from 'three';
import { animar, paso, raton, movil } from '../comun/base.js';

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('escena'), powerPreference: 'high-performance' });
const esc = new THREE.Scene(), cam = new THREE.Camera();
const u = { t: { value: 0 }, p: { value: 0 }, m: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2(1, 1) } };
esc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: u, depthTest: false, defines: { OCT: movil ? 4 : 5 },
  vertexShader: 'void main(){gl_Position=vec4(position,1.);}',
  fragmentShader: `uniform float t,p;uniform vec2 m,res;
  float h(vec2 v){v=fract(v*vec2(123.34,456.21));v+=dot(v,v+45.32);return fract(v.x*v.y);}
  float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float fb(vec2 v){float s=0.,a=.5;for(int i=0;i<OCT;i++){s+=a*n(v);v=mat2(1.6,1.2,-1.2,1.6)*v+3.1;a*=.5;}return s;}
  const vec3 SOL=normalize(vec3(.22,.16,-1.));
  vec3 cielo(vec3 d){
   float y=max(d.y,0.),s=max(dot(d,SOL),0.);
   vec3 c=mix(vec3(1.,.66,.45),vec3(.86,.42,.5),smoothstep(0.,.22,y));
   c=mix(c,vec3(.42,.3,.56),smoothstep(.15,.62,y));c=mix(c,vec3(.16,.17,.4),smoothstep(.5,1.,y));
   c+=vec3(1.,.62,.32)*pow(s,14.)*.55+vec3(1.,.86,.66)*pow(s,900.)*3.+vec3(1.,.8,.55)*pow(s,120.)*.5;
   float k=fb(d.xz/(y+.14)*.8+vec2(t*.01,0.));
   c=mix(c,vec3(1.,.78,.66),smoothstep(.52,.85,k)*.55*smoothstep(.02,.2,d.y));return c;}
  // altura de la cámara sobre el mar: baja con el scroll
  float alto(){return mix(30.,1.15,smoothstep(0.,.86,p));}
  float anillo(vec2 q){float T=max(0.,p-.88)*30.,l=length(q),s=0.;
   for(int i=0;i<3;i++){float R=T*2.2-float(i)*1.1;s+=sin((l-R)*6.)*exp(-pow((l-R)*1.5,2.))*step(0.,R)/(1.+l*.35);}return s*step(.001,T);}
  float ola(vec2 q){float s=fb(q*.34+t*.05)*1.1+fb(q*1.3-t*.09)*.34;return s;}
  vec3 mar(vec3 o,vec3 d){
   float k=o.y/max(-d.y,.002);vec2 q=o.xz+d.xz*k;float e=.03+k*.004;
   float a=ola(q),an=anillo(q-vec2(0.,-6.2));
   vec3 N=normalize(vec3(a-ola(q+vec2(e,0)),e*2.6,a-ola(q+vec2(0,e))));
   vec2 g=vec2(anillo(q+vec2(.03,6.2))-an,anillo(q+vec2(0.,6.23))-an)/.03;
   N=normalize(N-vec3(g.x,0.,g.y)*.15);
   N=normalize(mix(N,vec3(0,1,0),clamp(k*.008,0.,.8)));
   float F=.04+.96*pow(1.-max(dot(N,-d),0.),5.);
   vec3 R=reflect(d,N);R.y=abs(R.y);
   vec3 c=mix(vec3(.035,.1,.2),vec3(.1,.27,.36),smoothstep(.35,.9,a*.75));
   c=mix(c,cielo(R),clamp(F*1.25+.1,0.,1.));
   c+=vec3(1.,.72,.45)*pow(max(dot(R,SOL),0.),260.)*2.;
   return mix(c,vec3(1.,.67,.5),1.-exp(-k*.012));}
  vec3 mundo(vec3 o,vec3 d){
   vec3 c=d.y>0.?cielo(d):mar(o,d);
   // mar de nubes a 14 m: se ve desde arriba, se atraviesa, y queda encima
   float dy=14.-o.y,k=dy/d.y;
   if(k>0.){vec2 q=o.xz+d.xz*k;q.y-=o.y*.3;float f=fb(q*.13+t*.012),f2=fb(q*.13+t*.012+SOL.xz*.4);
    float den=smoothstep(dy<0.?.2:.44,dy<0.?.42:.8,f)*exp(-k*(dy<0.?.0025:.006));
    float luz=clamp(.5+(f-f2)*(dy<0.?5.5:3.2),0.,1.);
    vec3 nb=mix(vec3(.43,.25,.46),vec3(1.,.82,.7),luz)+vec3(1.,.55,.3)*pow(max(dot(d,SOL),0.),6.)*.25;
    c=mix(c,mix(nb,vec3(1.,.69,.55),1.-exp(-k*.0055)),den);}
   float dentro=exp(-pow(dy/3.6,2.));
   vec3 br=mix(vec3(.84,.55,.6),vec3(1.,.85,.75),fb(d.xy*2.6+vec2(0.,o.y*.5)+t*.05)+d.y*.35);
   return mix(c,br,dentro*.93);}
  void main(){
   vec2 v=(gl_FragCoord.xy*2.-res)/min(res.x,res.y);v.y-=.0;
   float baja=mix(-.2,-.34,smoothstep(.55,.95,p))+m.y*.05;
   vec3 o=vec3(0.,alto(),0.),d=normalize(vec3(v.x+m.x*.12,v.y,-1.75));
   float ca=cos(baja),sa=sin(baja);d=vec3(d.x,ca*d.y-sa*d.z*-1.,ca*d.z-sa*d.y*-1.);
   d=normalize(d);
   vec3 c=mundo(o,d);
   // la gota
   float cae=smoothstep(.78,.88,p);
   vec2 q=v-vec2(m.x*.04,.27+sin(t*.8)*.012-cae*cae*.86);
   float est=1.+.1*sin(t*2.1)*.35+smoothstep(.2,.8,p)*.1;q.y/=est;q.x*=est;
   float R=.27*(1.-cae*.72);
   float pu=smoothstep(-.1,1.5,q.y/R);q.x*=1.+pu*pu*2.2+pu*.25;q.y/=1.+pu*.42;
   float l=length(q)/R;
   if(l<1.&&p<.885){
    float z=sqrt(1.-l*l);vec3 N=vec3(q/R,z);
    N.xy+=.05*vec2(sin(q.y*30.+t*2.),cos(q.x*26.-t*1.7))*z;N=normalize(N);
    vec3 rf=refract(vec3(0,0,-1),N,.75);
    vec3 dd=normalize(vec3(-q/R*1.15+rf.xy*.6+vec2(m.x*.12,.12),-1.1));
    vec3 a=mundo(o,dd);
    float ab=.03*l;a.r=mix(a.r,mundo(o,normalize(dd+vec3(ab,ab,0.))).r,.8);
    float F=pow(1.-z,2.6);vec3 rx=reflect(vec3(0,0,-1),N);
    a=a*(1.04-.55*pow(l,7.))+cielo(normalize(rx+vec3(0,.3,0)))*F*.75;
    a+=vec3(1.,.95,.88)*(smoothstep(.17,.05,length((q/R-vec2(-.36,.44))*vec2(1.,1.6)))*.95+smoothstep(.9,1.,max(dot(N,normalize(vec3(.62,-.5,.6))),0.))*.5);
    c=mix(c,a,smoothstep(1.,1.-3./(R*min(res.x,res.y)),l));}
   c*=1.-.16*dot(v*.5,v*.5);
   c=c/(1.+max(c-.8,0.)*.7);
   c+=(h(gl_FragCoord.xy)-.5)/255.;
   gl_FragColor=vec4(c,1.);}`,
})));
animar(r, (w, a, dpr) => u.res.value.set(w * dpr, a * dpr), t => {
  u.t.value = t; u.p.value = paso.p; u.m.value.set(raton.sx, raton.sy); r.render(esc, cam);
});
