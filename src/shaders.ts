/** All scene shaders. Every one writes linear light; post.ts maps it to the screen. */

const HASH = /* glsl */ `
vec3 h3(float n){return fract(sin(vec3(n,n+17.3,n+41.7)*vec3(12.9898,78.233,37.719))*43758.5453);}
`;
const N3 = /* glsl */ `uniform highp sampler3D uNoise;
vec2 nz(vec3 p){return texture(uNoise,p).rg;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
/** Each 4 by 4 block holds sixteen evenly spread offsets. */
float bayer(vec2 p){ivec2 i=ivec2(p)&3;int v[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(v[i.x+i.y*4])+.5)/16.;}
`;
const ND = /* glsl */ `
vec3 gr(vec3 i){vec3 q=fract(i*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yxx)*q.zyx)*2.-1.;}
/** Gradient noise with its slope: x is height, yzw the derivative. */
vec4 nd(vec3 x){vec3 i=floor(x),w=fract(x),u=w*w*w*(w*(w*6.-15.)+10.),du=30.*w*w*(w*(w-2.)+1.);
 vec3 ga=gr(i),gb=gr(i+vec3(1,0,0)),gc=gr(i+vec3(0,1,0)),gd=gr(i+vec3(1,1,0)),ge=gr(i+vec3(0,0,1)),gf=gr(i+vec3(1,0,1)),gg=gr(i+vec3(0,1,1)),gh=gr(i+vec3(1,1,1));
 float va=dot(ga,w),vb=dot(gb,w-vec3(1,0,0)),vc=dot(gc,w-vec3(0,1,0)),vd=dot(gd,w-vec3(1,1,0)),ve=dot(ge,w-vec3(0,0,1)),vf=dot(gf,w-vec3(1,0,1)),vg=dot(gg,w-vec3(0,1,1)),vh=dot(gh,w-vec3(1,1,1));
 return vec4(va+u.x*(vb-va)+u.y*(vc-va)+u.z*(ve-va)+u.x*u.y*(va-vb-vc+vd)+u.y*u.z*(va-vc-ve+vg)+u.z*u.x*(va-vb-ve+vf)+(-va+vb+vc-vd+ve-vf-vg+vh)*u.x*u.y*u.z,
 ga+u.x*(gb-ga)+u.y*(gc-ga)+u.z*(ge-ga)+u.x*u.y*(ga-gb-gc+gd)+u.y*u.z*(ga-gc-ge+gg)+u.z*u.x*(ga-gb-ge+gf)+(-ga+gb+gc-gd+ge-gf-gg+gh)*u.x*u.y*u.z
 +du*(vec3(vb,vc,ve)-va+u.yzx*vec3(va-vb-vc+vd,va-vc-ve+vg,va-vb-ve+vf)+u.zxy*vec3(va-vb-ve+vf,va-vb-vc+vd,va-vc-ve+vg)+u.yzx*u.zxy*(-va+vb+vc-vd+ve-vf-vg+vh)));}
`;
/** Shared color ramp for the CMB: cooler is deep red, hotter is white. */
const RAMP = /* glsl */ `
vec3 cmbRamp(float v){
 vec3 a=vec3(.022,.001,.002),b=vec3(.34,.009,.002),c=vec3(1.,.11,.009),d=vec3(1.,.51,.15),e=vec3(.95,1.05,1.2);
 float x=clamp(v*.5+.5,0.,1.)*4.;
 return x<1.?mix(a,b,x):x<2.?mix(b,c,x-1.):x<3.?mix(c,d,x-2.):mix(d,e,x-3.);}
`;

export const fullVert = /* glsl */ `out vec2 vUv;void main(){vUv=position.xy;gl_Position=vec4(position.xy,1.,1.);}`;
export const copyFrag = /* glsl */ `precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uVol;
// Averaging a 4 by 4 block of texels removes the grain left by the ray march.
void main(){vec2 u=vUv*.5+.5,p=1./vec2(textureSize(uVol,0));vec4 c=vec4(0.);for(int x=0;x<4;x++)for(int y=0;y<4;y++)c+=texture(uVol,u+(vec2(x,y)-1.5)*p);o=c/16.;}`;

/* ---------- Space itself: foam, the first point, inflation ---------- */
export const fabricFrag = /* glsl */ `
precision highp float;in vec2 vUv;out vec4 o;uniform float uAlpha,uAspect,uTime,uFoam,uZoom,uPatch,uSeed,uOffX,uOffY,uRush;
${N3}${HASH}
${ND}vec3 surface(vec2 p){
 float z=uZoom,f=fract(z),b=floor(z);vec3 s=vec3(0.);
 for(int i=0;i<6;i++){float id=float(i)+b,l=float(i)-f,k=exp2(l)*mix(.62,.46,uFoam);
  float w=sin(3.14159*(float(i)+1.-f)/7.);w*=w;
  vec3 off=h3(mod(id,97.))*40.;
  // Ripples churn while small and freeze once they are stretched large.
  float churn=uTime*mix(.05*smoothstep(0.,4.,l+.5),.22,uFoam)*(1.+float(i)*.3);
  vec4 n=nd(vec3(p*k+off.xy+s.yz*.10*uFoam,off.z+churn));
  float amp=w*exp2(-l*mix(1.75,.92,uFoam))*mix(1.7,1.,uFoam);
  // Foam: folding the surface gives rounded cells with sharp seams.
  float sg=n.x>0.?1.:-1.;vec3 fold=vec3(.30-abs(n.x)*1.7,-sg*1.7*n.yz*k),plain=vec3(n.x,n.yz*k);
  s+=mix(plain,fold,uFoam*.8)*amp;}
 return s;}
float grid(vec2 g){vec2 d=abs(fract(g-.5)-.5)/fwidth(g);return 1.-min(min(d.x,d.y)/1.3,1.);}
void main(){
 vec2 p=vUv*vec2(uAspect,1.)-vec2(uOffX,uOffY);
 vec3 sf=surface(p);float h=sf.x;vec2 sl=-sf.yz;
 vec3 n=normalize(vec3(sl*mix(.95,.70,uFoam),1.)),L=normalize(vec3(-.55,.6,.5));
 float df=max(dot(n,L),0.),fr=1.-n.z;
 vec3 R=reflect(vec3(0.,0.,-1.),n);
 float sp=pow(max(dot(R,L),0.),22.),sp2=pow(max(dot(R,normalize(vec3(.8,-.3,.45))),0.),9.);
 // Thin-film color marks slope only. There was no light like this.
 vec3 film=.5+.5*cos(6.2832*(vec3(.02,.30,.55)+h*.55+fr*1.5));
 vec3 c=vec3(.006,.011,.024)*(.4+df*3.)+film*vec3(.16,.32,.66)*smoothstep(.02,.65,fr)*.42+(vec3(.70,.86,1.)*sp*1.1+vec3(.95,.45,.22)*sp2*.16)*mix(.10,1.,uFoam);
 // Once calm: denser places warm, thinner places cool.
 c+=(1.-uFoam)*(vec3(1.,.52,.22)*pow(smoothstep(-.05,.75,h),1.5)*1.0+vec3(.10,.28,.75)*pow(smoothstep(.05,-.75,h),1.2)*.85)*(.55+df*.8);
 c*=.55+.9*smoothstep(-.25,.45,h);
 // A grid that doubles with space makes the stretching visible.
 float f=fract(uZoom),q=exp2(-f);vec2 g=(p+sl*.02)*q*3.2;
 float lines=max(grid(g)*(1.-0.),grid(g*2.)*f);
 c+=vec3(.55,.75,1.)*lines*.30*smoothstep(0.,1.,uZoom)*(.35+df);
 float r=length(p);
 // Our visible universe: a point that inflation carries past the edge of the screen.
 float edge=uPatch*(1.+h*.05),inside=smoothstep(edge*1.02,edge*.97,r),rim=exp(-abs(r-edge)/(.0025+uPatch*.012));
 c=mix(c*mix(1.,.5,smoothstep(.03,.1,uPatch)),c*vec3(1.35,1.12,.85),inside);
 c+=vec3(1.,.72,.40)*rim*1.6*smoothstep(3.5,1.2,uPatch)*step(.03,uPatch);
 if(uRush>.001){
  // Streaks thrown outward by the stretching. They move only as space grows.
  float an=atan(p.y,p.x),lr=log(r+.004);
  for(int i=0;i<3;i++){float fi=float(i);vec2 q=nz(vec3(cos(an)*(.55+fi*.5),sin(an)*(.55+fi*.5),(lr*.055-uZoom*.038)*(1.+fi*.25)+fi*.31));
   float s=pow(q.g,7.)*smoothstep(.03,.5,r);c+=mix(vec3(.45,.68,1.4),vec3(1.5,.75,.32),smoothstep(.42,.62,q.r))*s*uRush*3.4;}
  c+=vec3(.75,.85,1.2)*uRush*.02/(r+.06);}
 float a=atan(p.y,p.x);vec2 ray=nz(vec3(cos(a)*.35,sin(a)*.35,uTime*.012));
 c+=vec3(1.,.84,.62)*uSeed*(.0016/(r*r+.00006)+.030/(r+.03)*(.35+1.5*pow(ray.g,3.)));
 o=vec4(c*uAlpha,1.);
}`;

/* ---------- The ripples left by inflation, seen as a landscape ---------- */
export const seedVert = /* glsl */ `
precision highp float;in vec2 position;uniform float uRise,uTime;out vec3 vN,vP;out vec2 vQ;out float vH;
${ND}
void main(){vec2 p=position;vec3 s=vec3(0.);float a=1.,k=.42;
 for(int i=0;i<6;i++){vec4 n=nd(vec3(p*k+float(i)*13.7,3.1+float(i)*5.3+uTime*.012));s+=vec3(n.x,n.yz*k)*a;a*=.47;k*=2.05;}
 s*=1.75*uRise;vH=s.x;vQ=p;vN=normalize(vec3(-s.y,1.,-s.z));
 vec4 m=modelViewMatrix*vec4(p.x,s.x,p.y,1.);vP=m.xyz;gl_Position=projectionMatrix*m;}`;
export const seedFrag = /* glsl */ `
precision highp float;in vec3 vN,vP;in vec2 vQ;in float vH;out vec4 o;uniform float uAlpha,uRise;
float grid(vec2 g){vec2 d=abs(fract(g-.5)-.5)/fwidth(g);float l=1.-min(min(d.x,d.y)/1.2,1.);return l*smoothstep(.45,.1,max(fwidth(g).x,fwidth(g).y));}
void main(){vec3 n=normalize(vN);
 float df=max(dot(n,normalize(vec3(-.55,.45,-.4))),0.),h=vH/max(uRise,.05),hi=smoothstep(.15,.95,h),lo=smoothstep(-.1,-.9,h);
 vec3 c=mix(vec3(.010,.022,.055),vec3(.05,.045,.07),smoothstep(-.7,.4,h))*(.35+1.5*df);
 c+=vec3(.02,.07,.20)*lo*.8;
 // Slightly denser places are drawn warm. These are the seeds.
 c+=vec3(1.,.42,.13)*pow(hi,1.6)*(.35+df*.8)+vec3(2.6,1.5,.7)*pow(hi,5.)*1.1;
 float g=max(grid(vQ*1.6),grid(vQ*6.4)*.28);
 c+=mix(vec3(.24,.42,.85),vec3(2.2,1.2,.55),hi)*g*(.42+.5*df);
 float z=-vP.z;c*=exp(-z*.085)*smoothstep(.4,1.4,z);
 o=vec4(c*uAlpha,uAlpha);}`;

/* ---------- Hot plasma, ray marched ---------- */
export const plasmaFrag = /* glsl */ `
precision highp float;in vec2 vUv;out vec4 o;float sq2(float x){return x*x;}uniform float uAlpha,uAspect,uTime,uExp,uTurb,uSound,uSoundR;uniform vec3 uTint;uniform vec4 uClicks[4];
${N3}${HASH}
void main(){
 vec3 rd=normalize(vec3(vUv*vec2(uAspect,1.)*.62,-1.));
 vec3 rich=pow(uTint,vec3(2.3)),deep=pow(uTint,vec3(3.4))*vec3(.30,.26,.30),hot=mix(rich,vec3(1.),.10);
 vec3 c=vec3(0.);float tr=1.,st=.21,t=.5+st*bayer(gl_FragCoord.xy);
 for(int i=0;i<20;i++){
  vec3 p=rd*t;p.z-=uTime*.05;
  vec2 a=nz(p*.155+vec3(uTime*.006,0.,0.));
  vec2 b=nz(p*.47+(a.r-.5)*1.1+vec3(0.,uTime*.011,0.)),e=nz(p*1.45-(b.r-.5)*.8+vec3(uTime*.013));
  float d=pow(smoothstep(.40,.80,a.r*.55+b.r*.36+e.r*.15),1.6)*1.6+pow(b.g*.72+e.g*.34,7.)*2.1*smoothstep(.36,.66,a.r);
  d*=uTurb;
  float al=1.-exp(-d*st*1.5);
  c+=tr*al*mix(deep,hot*1.9,smoothstep(0.,1.5,d))*(1.+d*d*.9);
  tr*=1.-al*.8;t+=st;
  if(tr<.03)break;}
 c+=tr*deep*.35;
 if(uSound>.001){
  // Sound waves: bright where gas is squeezed, dark where it is thin.
  vec2 q=rd.xy/-rd.z*2.6+(nz(vec3(vUv*.35,uTime*.01)).r-.5)*.30+(nz(vec3(vUv*1.3,uTime*.012)).rg-.5)*.10;float w=0.;
  for(int k=0;k<8;k++){vec3 h=h3(float(k)*3.1+2.);float R=uSoundR*(.75+.5*h.z),x=length(q-(h.xy-.5)*vec2(3.6*uAspect,3.4))-R;
   w+=(exp(-x*x*(x>0.?900.:55.))*1.05-.30*exp(-sq2(x+.17)*70.)-.18*exp(-sq2(x-.16)*70.))*(1.-.24*R)+.5*exp(-sq2(x+R)*26.);}
  for(int k=0;k<4;k++)if(uClicks[k].w>0.){float R=uClicks[k].w*.75,x=length(q-uClicks[k].xy/-uClicks[k].z*2.6)-R;
   w+=(exp(-x*x*(x>0.?1000.:60.))-.35*exp(-sq2(x+.15)*70.))*2.6*exp(-uClicks[k].w*.45)+1.2*exp(-sq2(x+R)*60.)*exp(-uClicks[k].w*2.);}
  c=mix(c,(c*.75+rich*.30)*max(.16,.62+w*1.3)+mix(rich,vec3(1.,.93,.84),.45)*pow(max(w,0.),1.6)*2.6,uSound);}
 o=vec4(c*uExp*uAlpha,1.);
}`;

/* ---------- Even glow and the CMB contrast view ---------- */
export const skyFrag = /* glsl */ `
precision highp float;in vec2 vUv;out vec4 o;
uniform vec3 uTint;uniform float uBright,uMap,uContrast,uTime,uAspect,uAlpha,uTextX,uTextY;uniform sampler2D uPatchTex;
${RAMP}
void main(){
 vec2 p=vUv*vec2(uAspect,1.);
 vec3 plain=uTint*uBright,col=plain;
 if(uMap>.001){
  // Keep the sky plain behind the text so it stays readable.
  float keep=mix(1.,smoothstep(uTextX-.25,uTextX+.3,vUv.x),step(-1.,uTextX))*mix(1.,smoothstep(uTextY-.2,uTextY+.2,vUv.y),step(-1.,uTextY));
  vec2 s=p*(1.+.1*dot(p,p))*.36+.5+vec2(uTime*.0012,0.);
  float t=(texture(uPatchTex,s).r-.5)*2.,k=clamp(uContrast,0.,1.);
  vec3 m=cmbRamp(clamp(t*k*1.7,-1.,1.)+mix(.35,0.,k))*mix(uBright,1.05,k);
  col=mix(col,mix(plain,m,smoothstep(0.,.05,k)),uMap*keep);
 }
 o=vec4(col*uAlpha,1.);
}`;

/* ---------- Neutral gas between galaxies, ray marched ---------- */
export const hazeFrag = /* glsl */ `
precision highp float;precision highp sampler3D;in vec2 vUv;out vec4 o;
uniform float uAlpha,uIon,uTime;uniform vec3 uCam;uniform mat4 uInvView,uInvProj;uniform sampler3D uField,uOrder;uniform float uD;
${N3}
void main(){
 vec4 v=uInvProj*vec4(vUv,-1.,1.);vec3 rd=normalize(mat3(uInvView)*(v.xyz/v.w));
 vec3 c=vec3(0.);float tr=1.,st=.0185,t=.03+st*bayer(gl_FragCoord.xy);
 for(int i=0;i<26;i++){
  vec3 q=uCam+rd*t;
  float dl=texture(uField,q).a*uD;vec2 n=nz(q*3.1);
  float ord=texture(uOrder,q).r+(n.r-.5)*.16;
  float neutral=smoothstep(uIon-.02,uIon+.025,ord);
  float dens=clamp(.45+dl*.55,.12,3.)*(.55+n.g*.8);
  float fade=smoothstep(.5,.36,t);
  float x=(ord-uIon)/.022,front=exp(-x*x)*step(.004,uIon);
  float a=1.-exp(-(neutral*dens*13.+front*dens*5.)*st*fade);
  vec3 em=neutral*mix(vec3(.10,.018,.008),vec3(.62,.17,.045),clamp(dens*.6,0.,1.))+front*vec3(1.5,.62,.55)*1.5;
  c+=tr*a*em;c+=tr*(1.-neutral)*fade*dens*vec3(.05,.10,.26)*st*2.2*smoothstep(1.,.55,uIon);
  tr*=1.-a;t+=st;}
 o=vec4(c*uAlpha,mix(1.,tr,uAlpha));
}`;

/* ---------- Distant stars behind close-up scenes ---------- */
export const starfieldFrag = /* glsl */ `
precision highp float;in vec2 vUv;out vec4 o;uniform float uAlpha,uAspect,uTime;${HASH}
void main(){vec2 p=vUv*vec2(uAspect,1.)+vec2(uTime*.0015,0.);vec3 c=vec3(0.);
 for(int l=0;l<3;l++){float s=9.+float(l)*11.;vec2 g=p*s+float(l)*7.3,i=floor(g);vec3 h=h3(dot(i,vec2(1.,57.))+float(l)*331.);
  vec2 d=fract(g)-.5-(h.xy-.5)*.7;float r=dot(d,d),m=pow(h.z,14.)*2.4+.05*step(.6,h.z);
  c+=mix(vec3(1.,.78,.6),vec3(.7,.82,1.),fract(h.z*37.))*m*exp(-r*2600./(1.+m*2.));}
 o=vec4(c*uAlpha,1.);}`;

/* ---------- Matter: one cast of particles from quarks to atoms ---------- */
export const matterVert = /* glsl */ `
precision highp float;uniform float uTime,uPx,uKind,uSpread,uAlpha,uHad,uFuse,uBind,uAnn,uHiggs,uScale,uSolid;in float aId;out vec3 vCol;out float vA,vSoft,vGlass,vHot;
${HASH}
vec3 roam(float id,float rate){float t=uTime*rate+id*3.17,f=fract(t);f=f*f*(3.-2.*f);return mix(h3(floor(t)+id*1.917),h3(floor(t)+1.+id*1.917),f)-.5;}
mat3 rot(float a,float b){float c=cos(a),s=sin(a),d=cos(b),e=sin(b);return mat3(c,s*e,-s*d,0.,d,e,s,-c*e,c*d);}
vec3 home(float n){return (h3(n*.731+.5)-.5)*vec3(uSpread,8.4,9.5);}
vec3 tetra(float k){return k<.5?vec3(1,1,1):k<1.5?vec3(-1,-1,1):k<2.5?vec3(-1,1,-1):vec3(1,-1,-1);}
float fused(float g){float s=h3(g+77.).x;return smoothstep(s*.7,s*.7+.3,uFuse);}
// Sixteen nucleons per group: two neutrons and two protons become helium, twelve protons stay hydrogen.
vec3 nucleon(float n){float g=floor(n/16.),k=n-g*16.;vec3 p=home(n)+roam(n,.13)*.7;
 if(k<3.5){float f=fused(g);vec3 c=home(g*16.)+roam(g*16.,.13)*.7;
  p=mix(p,c+rot(uTime*.5+g,uTime*.37+g*2.)*tetra(k)*.075*uScale,f);}
 return p;}
void main(){
 float id=aId;vec3 p;float sz;vGlass=0.;vHot=0.;vA=uAlpha;
 if(uKind<.5){ // quarks
  float n=floor(id/3.),j=id-n*3.,s=h3(n+31.).x,b=smoothstep(s*.65,s*.65+.35,uHad);
  float w=uTime*(2.3+s)+j*2.0944;
  vec3 bound=nucleon(n)+rot(n,uTime*.6+n)*vec3(cos(w),sin(w),0.)*.080*uScale;
  // Without mass they race; the Higgs field slows them.
  vec3 fr=home(id+900.)+roam(id+900.,mix(1.5,.42,uHiggs))*mix(3.4,2.,uHiggs);
  p=mix(fr,bound,b);sz=mix(.088,.056*uScale,b);
  vCol=j<.5?vec3(1.,.16,.10):j<1.5?vec3(.16,.85,.30):vec3(.14,.34,1.);
  vA*=1.-uSolid;
 }else if(uKind<1.5){ // protons and neutrons
  float g=floor(id/16.),k=id-g*16.,s=h3(id+31.).x,b=smoothstep(s*.65+.12,s*.65+.42,uHad);
  p=nucleon(id);sz=.155*uScale;vA*=b;vGlass=1.-uSolid;
  vCol=k<1.5?vec3(.42,.52,.66):vec3(1.,.30,.10);
  if(k<3.5){float f=fused(g);vHot=exp(-pow((f-.9)/.12,2.))*3.;}
 }else if(uKind<2.5){ // electrons, one for each proton
  float g=floor(id/14.),k=id-g*14.+2.,n=g*16.+k,at=h3(id+99.).x,b=smoothstep(at*.75,at*.75+.25,uBind);
  bool he=k<3.5;vec3 c=he?home(g*16.)+roam(g*16.,.13)*.7:nucleon(n);
  float a=uTime*(2.+at*2.)+id;
  vec3 orbit=rot(id,id*2.3)*vec3(cos(a),sin(a),0.)*(he?.2:.17);
  p=mix(home(id+3000.)+roam(id+3000.,.8)*2.8,c+orbit,b);sz=.034;vCol=vec3(.75,.88,1.)*1.8;
 }else{ // matter and antimatter meeting
  float m=floor(id/2.),sg=id-m*2.<.5?1.:-1.,s=h3(m+5.).x*.8;
  float a=clamp((uAnn-s)/.16,0.,1.),gap=1.-a*a;
  vec3 d=normalize(h3(m+8.)-.5);
  p=home(m+5000.)+roam(m+5000.,.1)*.5+rot(uTime*.8*a,m)*d*sg*(gap*.95+.0);
  float gone=clamp((uAnn-s-.16)/.05,0.,1.);
  sz=.155*uScale*(1.+gone*2.2);vHot=smoothstep(.8,1.,a)*(1.-gone)*14.;vA*=1.-gone;
  vCol=sg>0.?vec3(1.,.30,.10):vec3(.45,.12,1.);if(gone>=1.)sz=0.;
 }
 vec4 v=viewMatrix*vec4(p,1.);
 float z=-v.z,blur=clamp(abs(z-5.6)/5.6-.18,0.,1.)*.05+smoothstep(2.6,.9,z)*.22;
 float grow=1.+blur/max(sz,.01);
 vSoft=clamp(blur/max(sz,.01),0.,3.);
 vA*=(uKind<.5?smoothstep(1.7,2.8,z):smoothstep(.35,1.1,z))/(1.+vSoft*vSoft*.8)*exp(-max(z-6.,0.)*.17);
 gl_Position=projectionMatrix*v;
 gl_PointSize=sz<=0.?0.:max(1.6,sz*grow*uPx/z);
 if(vA<.003)gl_Position=vec4(2.,2.,2.,1.);
}`;
export const matterFrag = /* glsl */ `
precision highp float;in vec3 vCol;in float vA,vSoft,vGlass,vHot;out vec4 o;
void main(){vec2 c=gl_PointCoord*2.-1.;float r2=dot(c,c);if(r2>1.)discard;
 float nz=sqrt(1.-r2);vec3 n=vec3(c.x,-c.y,nz);
 float key=max(dot(n,normalize(vec3(-.5,.7,.6))),0.),rim=pow(1.-nz,2.4),sp=pow(max(dot(n,normalize(vec3(-.35,.55,1.))),0.),34.);
 vec3 solid=vCol*(.10+.75*key)+vCol*rim*1.5+vec3(1.)*sp*.55;
 vec3 glass=vCol*(.05+rim*2.2)+vec3(1.)*sp*.8;
 vec3 col=mix(solid,glass,vGlass)+vec3(1.,.86,.7)*vHot*nz;
 float edge=smoothstep(1.,mix(.86,0.,clamp(vSoft,0.,1.)),r2);
 float a=edge*vA*mix(1.,clamp(.08+rim*1.6+sp,0.,1.),vGlass);
 o=vec4(col,clamp(a+vHot*.2*edge*vA,0.,1.));}`;

/** Light rays and other fast particles. uFree is the share that moves in straight lines. */
export const rayVert = /* glsl */ `
precision highp float;uniform float uTime,uFree,uSpread,uAspect,uAlpha,uSpeed,uWidth,uStyle,uSlow;in vec2 position;in vec2 aSeg;out float vA,vY;out vec3 vCol;
${HASH}
vec3 path(float id,float t,float free){
 float n=floor(t);vec3 hm=(h3(id+.7)-.5)*vec3(uSpread,8.,8.);
 vec3 z=hm+(mix(h3(n+id*37.),h3(n+1.+id*37.),t-n)-.5)*3.;
 vec3 d=normalize(h3(id+7.)-.5);d.z*=.35;
 return free>.5?hm+d*(fract(t*.085+id*.37)-.5)*24.:z;}
void main(){
 float id=aSeg.x,free=step(h3(id+3.).y*.8+.1,uFree);
 float t=uTime*1.5*uSpeed+id*5.3,dt=mix(.075,.12*uSlow,free);
 float t0=t-aSeg.y*dt,t1=t0-dt;
 float wrap=free*step(.5,abs(fract(t0*.085+id*.37)-fract(t1*.085+id*.37)));
 vec4 a=projectionMatrix*viewMatrix*vec4(path(id,t0,free),1.),b=projectionMatrix*viewMatrix*vec4(path(id,t1,free),1.);
 vec2 A=a.xy/a.w*vec2(uAspect,1.),B=b.xy/b.w*vec2(uAspect,1.),d=normalize(A-B+1e-6),n=vec2(-d.y,d.x);
 vec4 q=position.x<.5?a:b;float k=(aSeg.y+position.x)/10.;
 float w=(.016/q.w*(1.-k)+.0013)*uWidth;
 q.xy+=(n*position.y*w+d*(.5-position.x)*w*.8)/vec2(uAspect,1.)*q.w;
 gl_Position=q;vY=position.y;
 float u=fract(t*.085+id*.37),edge=smoothstep(0.,.1,u)*smoothstep(1.,.9,u);
 vA=uAlpha*(1.-k)*(1.-k)*mix(1.,edge,free)*step(.5,min(a.w,b.w))*(1.-wrap);
 vec3 h=h3(id+60.);
 vCol=uStyle<.5?vec3(1.9,1.65,1.25):uStyle<1.5?mix(vec3(.25,1.5,1.3),vec3(.5,.8,1.9),h.x):(h.x<.34?vec3(4.2,.9,.4):h.x<.67?vec3(.6,3.2,1.2):vec3(.6,1.2,4.6));
}`;
export const rayFrag = /* glsl */ `precision highp float;in float vA,vY;in vec3 vCol;out vec4 o;void main(){o=vec4(vCol*vA*smoothstep(1.,.1,abs(vY)),1.);}`;

/* ---------- Matter on large scales ---------- */
export const MAX_STARS = 28;
export const gasVert = /* glsl */ `
precision highp float;precision highp sampler3D;
uniform sampler3D uField;uniform float uD,uPx,uTime,uAspect,uLensR,uLensOn,uAll,uGas,uLit,uAlpha,uWeb,uStretch;uniform vec3 uCam;uniform vec2 uLens;
uniform vec4 uStars[${MAX_STARS}];in vec3 aQ;out vec3 vC;
void main(){
 vec4 f=texture(uField,aQ);
 vec3 rel=fract(aQ+f.xyz*uD-uCam+.5)-.5;
 float R=length(rel);rel*=uStretch;
 vec4 m=viewMatrix*vec4(rel,0.);m.w=1.;
 gl_Position=projectionMatrix*m;
 float dens=clamp(1./max(.1,1.-f.w*uD*.8),.3,8.);
 float fade=smoothstep(.5,.28,R)*smoothstep(.012,.05,-m.z);
 float big;vec3 c;
 if(uWeb>.5){
  float s=fract(sin(dot(aQ,vec3(127.1,311.7,74.7)))*43758.5),knot=smoothstep(2.2,7.,dens);
  c=mix(vec3(.035,.045,.16),vec3(.42,.16,.34),smoothstep(.6,2.4,dens))*(.35+.5*dens);
  c=mix(c,vec3(2.2,1.25,.55),knot*.75);
  float gal=step(.985-.05*knot,s)*smoothstep(1.,2.6,dens);
  c+=gal*mix(vec3(.6,.9,2.6),vec3(3.2,1.9,.9),fract(s*913.))*(1.2+knot*2.5);
  big=mix(.0011,.0020,knot)+gal*.0022;
 }else{
  vec2 s=gl_Position.xy/gl_Position.w*vec2(uAspect,1.);
  float lens=max(uAll,uLensOn*smoothstep(uLensR,uLensR*.72,length(s-uLens)));
  vec3 radio=mix(vec3(.012,.13,.16),vec3(.40,1.05,.78),smoothstep(.8,3.,dens))*(.32+.3*dens*dens);
  float ion=0.;vec3 lit=vec3(0.);
  for(int i=0;i<${MAX_STARS};i++){
   if(uStars[i].w<=0.)continue;
   vec3 d=rel-uStars[i].xyz;d-=floor(d+.5);float r=length(d),b=uStars[i].w;
   ion=max(ion,smoothstep(b,b*.9,r));
   lit+=vec3(.36,.52,1.)*b*b*.000175/(r*r*r*8.+.00010);}
  vec3 vis=mix(vec3(.013,.019,.052),vec3(.036,.027,.060),smoothstep(.6,4.,dens))*(.25+.35*dens*dens)*uLit+min(lit,vec3(1.6))*(.3+.5*dens)*uLit;
  c=mix(vis,radio*(1.-ion*.94)+lit*.35,lens);
  big=mix(.0015,.0026,clamp(dens*.3,0.,1.));
 }
 vC=c*fade*uGas*uAlpha;
 float px=big*uPx/-m.z;gl_PointSize=clamp(px,1.,11.);vC*=min(1.,px*px);
 if(max(vC.r,max(vC.g,vC.b))<.0008)gl_Position=vec4(2.,2.,2.,1.);
}`;
export const gasFrag = /* glsl */ `precision highp float;in vec3 vC;out vec4 o;void main(){vec2 c=gl_PointCoord*2.-1.;float r=dot(c,c);if(r>1.)discard;o=vec4(vC*(1.-r)*(1.-r)*1.5,1.);}`;

export const starVert = /* glsl */ `
precision highp float;uniform vec4 uStars[${MAX_STARS}];uniform vec4 uGlow[${MAX_STARS}];in vec2 position;out vec2 vP;flat out vec4 vG;flat out float vB;
void main(){vec4 s=uStars[gl_InstanceID];vG=uGlow[gl_InstanceID];vP=position*1.25;vB=s.w;
 vec4 m=viewMatrix*vec4(s.xyz,0.);m.w=1.;m.xy+=vP*max(s.w,.0001);
 gl_Position=s.w>0.?projectionMatrix*m:vec4(2.,2.,2.,1.);}`;
export const starFrag = /* glsl */ `
precision highp float;in vec2 vP;flat in vec4 vG;flat in float vB;uniform float uTime,uAlpha,uShell;out vec4 o;
${N3}
void main(){float r=length(vP);if(r>1.25)discard;
 float px=vB*r,rim=smoothstep(1.22,.5,r);
 float core=.0000060/(px*px+.00000045),halo=.00042/(px+.0035)*smoothstep(1.,0.,r);
 vec2 n=nz(vec3(vP*.22,vG.w*.37+uTime*.006)),n2=nz(vec3(vP*.6,vG.w*.71-uTime*.008));
 float rough=(n.r-.5)*.62+(n2.r-.5)*.2,e=r-(.86+rough*.55);
 float wisps=.45+1.3*pow(n2.g,2.);
 float shell=exp(-e*e*(e>0.?170.:26.))*.115*wisps+smoothstep(.1,-.8,e)*.012*wisps;
 vec3 c=vec3(.80,.89,1.)*core*rim+vec3(.30,.46,1.)*halo+mix(vec3(.95,.22,.42),vec3(.30,.34,1.),smoothstep(.95,.35,r))*shell*uShell;
 c+=vec3(1.)*vG.y*2.5*exp(-px*px*9000.);
 o=vec4(c*vG.x*uAlpha,1.);}`;

/* ---------- Galaxies ---------- */
const ARMS = /* glsl */ `
float arm(float r,float th,float wind){return th-wind*log(max(r,.02));}
`;
export const discGalVert = /* glsl */ `out vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,0.,position.y,1.);}`;
export const discGalFrag = /* glsl */ `
precision highp float;in vec2 vP;out vec4 o;uniform float uAlpha,uIrr,uTime,uSeedG;${N3}${ARMS}
void main(){float r=length(vP);if(r>1.)discard;
 float th=atan(vP.y,vP.x)+uTime*.012;
 vec2 q=vec2(cos(th),sin(th))*r;
 vec2 n=nz(vec3(q*.55+uSeedG,uSeedG*.37)),m=nz(vec3(q*1.7,uSeedG+.2)),k=nz(vec3(q*4.3,uSeedG+.6));
 float a=arm(r,th,3.4)+(n.r-.5)*1.5;
 float s4=.5+.5*cos(a*2.),s=pow(s4,2.2)*.8+pow(.5+.5*cos(a*4.+1.),3.)*.25;
 float disc=exp(-r*3.9)*smoothstep(1.,.62,r);
 vec2 b=mat2(cos(.55),-sin(.55),sin(.55),cos(.55))*vP;float bar=exp(-(b.x*b.x*22.+b.y*b.y*190.)),bulge=exp(-r*r*95.);
 float lane=pow(.5+.5*cos(a*2.+.95),7.)*smoothstep(.07,.2,r)*smoothstep(.85,.4,r)*smoothstep(.25,.75,m.g*.7+k.g*.4);
 vec3 blue=vec3(.34,.50,1.),gold=vec3(1.,.66,.34);
 vec3 c=mix(gold,blue,smoothstep(.10,.42,r))*disc*(.16+1.7*s*(.35+1.2*m.r*k.g))+gold*(bar*.32+bulge*1.1);
 float clump=smoothstep(.62,.9,m.g)*s*disc;c+=vec3(1.4,.35,.55)*clump*1.1;
 c*=1.-.82*lane;
 // Young galaxies: small, clumpy, blue, with no settled shape.
 vec2 u=q*(1.+(n.r-.5)*2.4);float ru=length(u*vec2(1.,1.5));
 float cl=pow(clamp(m.r*1.25+k.r*.45-.45,0.,1.),2.6)*9.;
 vec3 y=(vec3(.40,.58,1.)*cl+vec3(.95,.35,.55)*pow(k.g,5.)*.5+vec3(.7,.8,1.)*.25)*exp(-ru*ru*13.)*.95;
 c=mix(c,y,uIrr);
 float al=mix(lane*.75*disc*3.,0.,uIrr);
 o=vec4(c*uAlpha*1.6,clamp(al,0.,.8)*uAlpha);}`;
export const starsGalVert = /* glsl */ `
precision highp float;in vec4 aG;in float aS;uniform float uPx,uTime,uIrr,uAlpha,uSeedG;out vec3 vC;${HASH}
void main(){
 float r=aG.x,th=aG.y-uTime*.012;
 vec3 p=vec3(r*cos(th),aG.z,r*sin(th));
 float cl=floor(aS*11.);vec3 c0=(h3(cl+uSeedG*31.)-.5)*vec3(.62,.34,.62)*sqrt(h3(cl+3.).x)*1.5;
 vec3 y=c0+(vec3(aG.x*cos(aG.y),aG.z*3.,aG.x*sin(aG.y)))*mix(.15,.62,step(.72,fract(aS*37.)));
 p=mix(p,y,uIrr);
 vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
 float b=pow(fract(aS*91.7),18.)*7.+.22,h=fract(aS*413.3);
 vec3 col=mix(mix(vec3(1.,.62,.32),vec3(1.,.85,.66),h),mix(vec3(.45,.62,1.),vec3(.85,.92,1.),h),smoothstep(.1,.4,r)*step(.35,h));
 col=mix(col,vec3(1.8,.4,.7),step(.985,h)*smoothstep(.12,.25,r));
 col=mix(col,mix(vec3(.5,.68,1.),vec3(1.),h),uIrr);
 float px=(.0022+.0035*min(b,3.))*uPx/-m.z;gl_PointSize=clamp(px,1.,12.);
 vC=col*b*min(1.,px*px)*uAlpha*aG.w*mix(1.,mix(.30,1.,smoothstep(.06,.24,r)),1.-uIrr);}`;

/** One young galaxy up close: lumps of new stars in torn gas. Lumps match the star points. */
export const youngFrag = /* glsl */ `
precision highp float;in vec2 vUv;out vec4 o;uniform float uAlpha,uTime;uniform vec4 uHero;uniform vec3 uEye;uniform mat3 uHeroRot;uniform mat4 uGView,uGProj;
${N3}${HASH}
void main(){vec4 v=uGProj*vec4(vUv,-1.,1.);vec3 rd=normalize(mat3(uGView)*(v.xyz/v.w));
 vec3 ro=uHeroRot*(uEye-uHero.xyz)/uHero.w;rd=uHeroRot*rd;
 float b=dot(ro,rd),q=dot(ro,ro)-.92,h=b*b-q;vec3 c=vec3(0.);float tr=1.;
 if(h>0.){h=sqrt(h);float t=max(-b-h,0.),st=(2.*h)/30.;t+=st*bayer(gl_FragCoord.xy);
  for(int i=0;i<30;i++){vec3 p=ro+rd*t;
   vec2 a=nz(p*.42+.17),e=nz(p*1.25+(a.r-.5)*.7),f=nz(p*3.4+(e.r-.5)*.5);
   vec3 w=p+(vec3(a.r,e.r,a.g)-.5)*.30;float l=0.;
   for(int k=0;k<11;k++){float s=float(k);vec3 cc=(h3(s+uHero.w*0.+31.)-.5)*vec3(.62,.34,.62)*sqrt(h3(s+3.).x)*1.5;
    vec3 d=w-cc;float r2=dot(d,d);float hs=h3(s+9.).y;l+=exp(-r2*(150.+420.*hs))*(.35+hs);}
   float env=exp(-dot(w*vec3(1.,1.7,1.),w*vec3(1.,1.7,1.))*6.5);
   float gas=env*(pow(e.g*.62+f.g*.42,4.)*3.+.25*smoothstep(.45,.7,e.r)),dust=env*pow(smoothstep(.50,.74,a.r*.5+e.r*.3+f.r*.2),1.5)*9.;
   l*=.35+1.5*f.g*e.g;vec3 em=vec3(.28,.48,1.)*l*3.0+vec3(1.2,1.35,1.7)*l*l*6.+mix(vec3(.95,.20,.34),vec3(.16,.30,.9),smoothstep(.40,.60,e.r))*gas*1.15;
   float al=1.-exp(-(dust+l*1.2+gas*.5)*st*2.3);
   c+=tr*em*st*2.6;tr*=1.-al;t+=st;}}
 o=vec4(c*uAlpha,mix(1.,tr,uAlpha));}`;

/* ---------- The solar system ---------- */
/** The cloud that becomes the Sun: dark dust, faint glow, a warm heart. */
export const nebulaFrag = /* glsl */ `
precision highp float;in vec2 vUv;out vec4 o;uniform float uAlpha,uAspect,uTime,uDisc,uOffX,uOffY;${N3}
void main(){vec2 p=vUv*vec2(uAspect,1.)-vec2(uOffX,uOffY-.02);
 float sq=mix(1.,.30,smoothstep(0.,.55,uDisc)),fall=mix(1.,.62,smoothstep(0.,.5,uDisc));
 vec3 c=vec3(0.);float tr=1.,st=.115,t=-1.1+st*bayer(gl_FragCoord.xy);
 float tw=uDisc*3.2;
 for(int i=0;i<20;i++){vec3 q=vec3(p.x,p.y/sq,t)/fall;float R=length(q);
  float an=tw*exp(-R*1.3);q.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*q.xz;
  vec2 a=nz(q*.19+vec3(.2,uTime*.0025,.1)),b=nz(q*.52+(a.r-.5)*.8),e=nz(q*1.35+(b.r-.5)*.6);
  float Rn=R+(a.r-.5)*1.7+(b.r-.5)*.5;float d=pow(smoothstep(.40,.74,a.r*.42+b.r*.36+e.r*.26),1.5)*smoothstep(1.15,.2,Rn)*5.2+exp(-R*R*14.)*2.2;
  float al=1.-exp(-d*st*4.6);
  vec3 em=mix(vec3(.50,.10,.09),vec3(.07,.17,.46),smoothstep(.42,.60,a.g*.5+b.r*.5))*(.10+2.0*pow(e.g*.6+b.g*.5,3.))+vec3(1.5,.62,.22)*exp(-R*R*7.)*(.35+uDisc*2.4);
  c+=tr*al*em;tr*=1.-al;t+=st;}
 float g=uAlpha*(1.-smoothstep(.30,.62,uDisc));
 o=vec4(c*1.7*g,mix(1.,tr,g));}`;
export const dustVert = /* glsl */ `
precision highp float;in vec4 aG;in float aS;uniform float uPx,uTime,uDisc,uClear,uAlpha;out vec3 vC;${HASH}
void main(){
 float r=aG.x,w=.55*pow(r,-1.5)*.35;
 float th=aG.y+uTime*w*uDisc+uDisc*3.*pow(r,-.5);
 vec3 d=vec3(r*cos(th),aG.z*r*mix(1.,.5,uClear),r*sin(th));
 vec3 h=h3(aS*977.)-.5;vec3 cloud=normalize(h+1e-4)*pow(fract(aS*57.3),.42)*4.6;cloud.y*=.8;
 float sw=uDisc*2.4;cloud.xz=mat2(cos(sw),-sin(sw),sin(sw),cos(sw))*cloud.xz;
 float k=smoothstep(0.,1.,clamp(uDisc*1.7-fract(aS*13.7)*.7,0.,1.));
 vec3 p=mix(cloud,d,k);
 vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
 float R=length(p),L=1./(R*R*1.6+.25);
 float belt=smoothstep(.12,.0,abs(r-1.92))+smoothstep(.25,.0,abs(r-4.1));
 vec3 c=mix(vec3(.42,.17,.07),vec3(1.,.62,.30),clamp(L,0.,1.))*(L*smoothstep(.1,.8,uDisc)*1.3+.05);
 float hide=smoothstep(.12,.5,uDisc);vec3 neb=.35*mix(vec3(.55,.16,.20),vec3(.18,.30,.62),fract(aS*31.))*.5/(.35+R*R*.16)+vec3(1.,.55,.25)*.9*exp(-R*1.3)*(uDisc+.25);c=mix(neb,c,smoothstep(.15,.75,k*uDisc*1.6));
 float px=(.006+.010*pow(fract(aS*71.),8.)+.016*(1.-smoothstep(.1,.6,uDisc)))*uPx/-m.z;gl_PointSize=clamp(px,1.,9.);
 vC=c*min(1.,px*px)*uAlpha*mix(1.,.05+belt*.5,uClear);}`;
export const gasDiscFrag = /* glsl */ `
precision highp float;in vec2 vP;out vec4 o;uniform float uAlpha,uDisc,uClear,uTime;uniform float uPlanets[8];${N3}
void main(){float r=length(vP)*5.2;if(r>5.2)discard;float th=atan(vP.y,vP.x);
 float w=uTime*.10*pow(max(r,.3),-1.5)+3.*pow(max(r,.3),-.5);vec2 q=vec2(cos(th+w),sin(th+w))*r;
 vec2 n=nz(vec3(q*.16,.3)),m=nz(vec3(q*.55,.7)),f=nz(vec3(r*.9,.1,.4));
 float d=exp(-r*.55)*smoothstep(.22,.55,r)*smoothstep(5.2,3.2,r)*(.35+1.1*n.r+.9*pow(m.g,2.))*(.55+.9*f.r);
 for(int i=0;i<8;i++){float x=(r-uPlanets[i])/(.05+.055*uPlanets[i]*(i>3&&i<5?1.8:1.));d*=1.-.88*exp(-x*x)*smoothstep(.45,.95,uDisc);}
 float L=1./(r*r*.9+.18);
 vec3 c=mix(vec3(.34,.09,.03),vec3(1.,.55,.20),clamp(L*1.3,0.,1.))*d*(min(L,1.6)*1.5+.22);
 float g=uAlpha*smoothstep(.45,.9,uDisc)*(1.-uClear);
 o=vec4(c*g*1.5,clamp(d*.9,0.,.7)*g);}`;
export const sunVert = /* glsl */ `uniform float uR;out vec2 vP;void main(){vP=position.xy*6.;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=vP*uR;gl_Position=projectionMatrix*m;}`;
export const sunFrag = /* glsl */ `
precision highp float;in vec2 vP;out vec4 o;uniform float uAlpha,uTime,uOn;${N3}
void main(){float r=length(vP);vec3 c=vec3(0.);float a=0.;
 if(r<1.){float z=sqrt(1.-r*r);vec3 n=vec3(vP,z);vec2 g=nz(n*.55+vec3(uTime*.008,0.,0.)),h=nz(n*1.7+vec3(0.,uTime*.012,0.));
  c=mix(vec3(1.,.42,.10),vec3(1.,.80,.46),z)*(2.2+3.2*pow(h.g,2.)+1.8*g.r)*(.35+.65*z);a=1.;}
 float k=max(r-1.,0.);float ang=atan(vP.y,vP.x);vec2 w=nz(vec3(cos(ang)*.3,sin(ang)*.3,r*.06-uTime*.01));
 c+=(1.-a)*vec3(1.,.55,.22)*(1.6*exp(-k*4.5)*(.6+.9*w.r)+.16/(k*k*2.+.35))*smoothstep(6.,2.5,r);
 o=vec4(c*uAlpha*uOn,a*uAlpha*uOn);}`;
export const planetVert = /* glsl */ `
precision highp float;in vec2 position;uniform vec4 uPl[8];out vec2 vP;flat out vec3 vL;flat out int vI;
void main(){vec4 s=uPl[gl_InstanceID];vP=position;vI=gl_InstanceID;vec4 m=modelViewMatrix*vec4(s.xyz,1.);vL=normalize(mat3(modelViewMatrix)*(-s.xyz));m.xy+=position*s.w;gl_Position=projectionMatrix*m;}`;
export const planetFrag = /* glsl */ `
precision highp float;in vec2 vP;flat in vec3 vL;flat in int vI;out vec4 o;uniform float uAlpha,uDisc;
void main(){float r=dot(vP,vP);if(r>1.)discard;vec3 n=vec3(vP,sqrt(1.-r));
 vec3 b=vI==0?vec3(.45,.40,.36):vI==1?vec3(.95,.78,.48):vI==2?vec3(.22,.45,.95):vI==3?vec3(.85,.32,.14):vI==4?vec3(.85,.62,.42):vI==5?vec3(.92,.78,.50):vI==6?vec3(.50,.80,.86):vec3(.22,.38,.95);
 if(vI==4||vI==5)b*=.75+.35*sin(n.y*17.);
 float d=max(dot(n,vL),0.);o=vec4(b*(d*1.5+.015),smoothstep(1.,.86,r)*uAlpha*smoothstep(.55,.95,uDisc));}`;

export const earthFrag = /* glsl */ `
precision highp float;in vec2 vUv;out vec4 o;uniform float uAlpha,uAspect,uTime,uTurn,uOffX,uOffY;${N3}
void main(){vec2 p=vUv*vec2(uAspect,1.)-vec2(uOffX,uOffY);float R=.74,r=length(p)/R;
 vec3 L=normalize(vec3(mix(-.95,-.45,uTurn),.42,mix(.10,.62,uTurn)));vec3 c=vec3(0.);float a=0.;
 float sun=max(dot(normalize(vec3(p,.0)+1e-5),normalize(vec3(L.xy,0.))),0.);
 if(r<1.){vec3 n=vec3(p/R,sqrt(1.-r*r));
  float t=uTime*.018+uTurn*1.2;mat3 rt=mat3(cos(t),0.,sin(t),0.,1.,0.,-sin(t),0.,cos(t));
  vec3 g=rt*(mat3(.92,.39,0.,-.39,.92,0.,0.,0.,1.)*n);
  vec2 l1=nz(g*.16+.31),l2=nz(g*.55+.7),l3=nz(g*1.9);
  float land=l1.r*.70+l2.r*.30+(l3.r-.5)*.10,mask=smoothstep(.515,.53,land);
  float lat=abs(g.y),dry=smoothstep(.10,.32,lat)*smoothstep(.62,.40,lat);
  vec3 grd=mix(vec3(.035,.085,.022),vec3(.30,.19,.085),clamp(dry*1.1*l2.g+(l3.r-.5),0.,1.));grd=mix(grd,vec3(.10,.075,.05),smoothstep(.6,.72,land));
  float ice=smoothstep(.80,.88,lat+(l2.r-.5)*.25);
  vec3 sea=mix(vec3(.004,.018,.060),vec3(.010,.075,.115),smoothstep(.45,.515,land));
  vec3 s=mix(mix(sea,grd,mask),vec3(.75,.80,.85),ice);
  vec3 cg=g+(nz(g*.35+uTime*.0006).r-.5)*.55;
  float cv=smoothstep(.50,.72,nz(cg*vec3(.30,.62,.30)+uTime*.0009).r*.62+nz(cg*1.25).r*.30+nz(cg*3.4).g*.12);
  float d=dot(n,L),day=smoothstep(-.10,.26,d);
  vec3 H=normalize(L+vec3(0.,0.,1.));float gl=pow(max(dot(n,H),0.),70.)*(1.-mask)*(1.-ice)*(1.-cv);
  c=s*max(d,0.)*3.3+vec3(1.,.82,.58)*gl*1.4;
  c=mix(c,vec3(1.)*(max(d,0.)*2.2+.01),cv*.93);
  float fres=pow(1.-n.z,2.6);c+=mix(vec3(.9,.32,.12),vec3(.16,.42,1.),smoothstep(-.05,.35,d))*day*(fres*1.6+.045);
  c*=mix(.0,1.,smoothstep(-.16,.03,d))*1.;a=1.-smoothstep(.994,1.,r);c*=a;}
 float k=max(r-1.,0.);c+=(1.-a)*mix(vec3(.10,.32,1.),vec3(.35,.6,1.),exp(-k*60.))*exp(-k*26.)*pow(smoothstep(-.35,.95,dot(normalize(vec3(p,.35)),L)),1.6)*1.9;
 o=vec4(c*uAlpha,a*uAlpha);}`;

/* ---------- The bell ---------- */
export const bellVert = /* glsl */ `out vec3 vN,vV;out vec2 vS;in vec2 aS;void main(){vS=aS;vec4 m=modelViewMatrix*vec4(position,1.);vV=-m.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*m;}`;
export const bellFrag = /* glsl */ `
precision highp float;in vec3 vN,vV;in vec2 vS;out vec4 o;uniform float uRings[17];uniform float uNow,uAlpha,uTime;uniform vec3 uNowCol;
${N3}
float line(float d,float w){return smoothstep(w*1.5,w*.3,abs(d));}
void main(){
 float u=vS.x,th=vS.y,fr=1.-abs(dot(normalize(vN),normalize(vV)));
 float du=fwidth(u),g=0.;
 for(int i=0;i<17;i++)g=max(g,line(u-uRings[i],du*1.1)*(uRings[i]>.2?1.:.45));
 float k=th*20.,lg=line(fract(k+.5)-.5,fwidth(k)*.8),late=smoothstep(.225,.26,u);
 vec3 c=vec3(.60,.70,.92)*(max(g*.42,lg*.10)*late+pow(fr,2.6)*.30*late);
 float early=1.-smoothstep(.218,.226,u);
 vec3 q=vec3(u*7.,cos(th*6.2832)*.42,sin(th*6.2832)*.42);vec2 n=nz(q-vec3(uTime*.02,0.,0.)),n2=nz(q*2.7);
 vec3 heat=u<.12?mix(vec3(.55,.72,1.),vec3(1.,.95,.9),smoothstep(.03,.12,u)):mix(vec3(1.,.95,.9),vec3(1.,.33,.07),smoothstep(.12,.225,u));
 c+=heat*early*(.10+2.4*pow(n.r,3.)+1.1*pow(n2.g,4.)+.9*pow(fr,1.6))*1.1;
 float nd=u-uNow;c+=uNowCol*(line(nd,du*1.8)*2.4+exp(-nd*nd*9000.)*.5);
 o=vec4(c*uAlpha,1.);
}`;
export const discVert = /* glsl */ `out vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const discFrag = /* glsl */ `
precision highp float;in vec2 vP;out vec4 o;uniform sampler2D uPatchTex;uniform float uAlpha;${RAMP}
void main(){float r=length(vP);if(r>1.)discard;float t=(texture(uPatchTex,vP*.36+.5).r-.5)*2.;
 o=vec4(cmbRamp(t*1.7)*.8,uAlpha*smoothstep(1.,.985,r));}`;
export const galVert = /* glsl */ `
precision highp float;in vec4 aA;in vec4 aB;uniform float uPx,uTime,uAlpha;out vec3 vC;out vec4 vR;out float vG;
void main(){vec4 m=modelViewMatrix*vec4(aA.xyz,1.);gl_Position=projectionMatrix*m;
 float u=aB.x;vG=aB.w;gl_PointSize=clamp(aA.w*uPx/-m.z,1.3,90.);
 float faint=min(1.,aA.w*uPx/-m.z/1.3),a=aB.y*6.2832;vR=vec4(cos(a),sin(a),.25+.7*fract(aB.y*7.),aB.z);
 vec3 c=mix(vec3(.24,.44,1.),mix(vec3(1.,.90,.80),vec3(1.,.55,.22),step(.55,aB.z)),smoothstep(.4,.95,u)*.85);
 vC=c*faint*uAlpha*smoothstep(.12,.5,-m.z)*mix(1.,.72+.28*sin(uTime*1.3+aB.y*60.),1.-vG)*1.5;}`;
export const galFrag = /* glsl */ `
precision highp float;in vec3 vC;in vec4 vR;in float vG;out vec4 o;
void main(){vec2 c=gl_PointCoord*2.-1.;float r0=length(c);if(r0>1.)discard;
 float v;if(vG<.5){v=exp(-r0*r0*9.)*1.6+.15*exp(-r0*3.)*(1.-r0);}
 else{vec2 p=vec2(c.x*vR.x+c.y*vR.y,-c.x*vR.y+c.y*vR.x);p.y/=vR.z;float r=length(p);
  float arm=.55+.45*sin(2.*atan(p.y,p.x)+9.*log(r+.06));
  v=exp(-r*r*40.)*2.6+exp(-r*4.6)*mix(.85,arm*1.2,step(.4,vR.w)*smoothstep(.08,.3,r))*smoothstep(1.,.5,r0);}
 o=vec4(vC*v,1.);}`;
