/**
 * High dynamic range rendering. Everything is drawn in linear light into a float
 * buffer, bright parts bleed into a soft glow, and one film-like curve maps the
 * result to the screen.
 */
import * as THREE from 'three';

const VERT = 'in vec3 position;out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';

const DOWN = /* glsl */ `precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPix;uniform float uFirst;
vec3 s(vec2 d){vec3 c=min(texture(uTex,vUv+d*uPix).rgb,vec3(60.));
 // Only light brighter than the screen can show spills over.
 if(uFirst>.5){float m=max(c.r,max(c.g,c.b));c*=smoothstep(.75,1.7,m);c/=1.+m*.06;}return c;}
void main(){o=vec4(s(vec2(0))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625,1.);}`;

const UP = /* glsl */ `precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPix;
void main(){vec3 c=texture(uTex,vUv).rgb*4.;for(int x=-1;x<2;x+=2)for(int y=-1;y<2;y+=2)c+=texture(uTex,vUv+vec2(x,y)*uPix).rgb+0.;
 c+=2.*(texture(uTex,vUv+vec2(uPix.x,0.)).rgb+texture(uTex,vUv-vec2(uPix.x,0.)).rgb+texture(uTex,vUv+vec2(0.,uPix.y)).rgb+texture(uTex,vUv-vec2(0.,uPix.y)).rgb);o=vec4(c/16.,1.);}`;

const FINAL = /* glsl */ `precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex,uBloom;uniform float uGlow,uFlash,uTime,uVig;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 vec3 c=texture(uTex,vUv).rgb+texture(uBloom,vUv).rgb*uGlow;
 c=c*(1.+uFlash*7.)+vec3(1.,.97,.92)*uFlash*uFlash;
 vec2 q=vUv-.5;c*=1.-uVig*dot(q,q)*.9;
 // Shoulder on the brightest channel keeps hue, then very bright light burns to white.
 float m=max(c.r,max(c.g,c.b))+1e-6,k=m<.7?m:.7+.3*(1.-exp(-(m-.7)/.55));
 c=c/m*k;c=mix(c,vec3(k),smoothstep(1.2,9.,m)*.85);
 c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
 float g=h(gl_FragCoord.xy+fract(uTime)*91.)-.5;
 o=vec4(c+g*(.011+.012*sqrt(max(c.g,0.))),1.);
}`;

const LEVELS = 6;

export class Post {
  hdr: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private scene = new THREE.Scene();
  private cam = new THREE.Camera();
  private quad: THREE.Mesh;
  private down: THREE.RawShaderMaterial;
  private up: THREE.RawShaderMaterial;
  private final: THREE.RawShaderMaterial;
  glow = 0.9;
  flash = 0;
  vignette = 0.5;

  constructor(private r: THREE.WebGLRenderer, samples: number) {
    const rt = (depth: boolean, s = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: depth, samples: s, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.hdr = rt(true, samples);
    for (let i = 0; i < LEVELS; i++) this.mips.push(rt(false));
    const mat = (f: string, u: Record<string, THREE.IUniform>, add = false) => new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false,
      transparent: add, blending: add ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    const v2 = () => ({ value: new THREE.Vector2() });
    this.down = mat(DOWN, { uTex: { value: null }, uPix: v2(), uFirst: { value: 0 } });
    this.up = mat(UP, { uTex: { value: null }, uPix: v2() }, true);
    this.final = mat(FINAL, { uTex: { value: null }, uBloom: { value: null }, uGlow: { value: 1 }, uFlash: { value: 0 }, uTime: { value: 0 }, uVig: { value: 0 } });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g, this.down);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  resize(w: number, h: number) {
    this.hdr.setSize(w, h);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }

  private pass(m: THREE.RawShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, this.cam);
  }

  finish(time: number) {
    let src = this.hdr;
    this.mips.forEach((m, i) => {
      this.down.uniforms.uTex.value = src.texture;
      this.down.uniforms.uPix.value.set(1 / src.width, 1 / src.height);
      this.down.uniforms.uFirst.value = i ? 0 : 1;
      this.pass(this.down, m);
      src = m;
    });
    for (let i = LEVELS - 1; i > 0; i--) {
      this.up.uniforms.uTex.value = this.mips[i].texture;
      this.up.uniforms.uPix.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      this.pass(this.up, this.mips[i - 1]);
    }
    const u = this.final.uniforms;
    u.uTex.value = this.hdr.texture; u.uBloom.value = this.mips[0].texture;
    u.uGlow.value = this.glow / LEVELS; u.uFlash.value = this.flash; u.uTime.value = time; u.uVig.value = this.vignette;
    this.pass(this.final, null);
  }
}
