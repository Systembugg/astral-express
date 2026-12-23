import * as THREE from 'three';
import { V, Bucket, loft, ring, sweep, tube, latheZ, boxGeo, finishGeo, plain, lerp, smooth, NOISE, canvasTex, rng, damp } from '../core/util.js';
import { coachS, COACH_L, COACHES, LOCO_HALF } from '../core/sim.js';
import { CARS, NAME } from '../config.js';

/* ───────────── materials ───────────── */
// Lacquer, gold and steel pick up the light of the particle wake flowing beneath them.
function wakeLit(mat, U, body, metal) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vUpV;varying vec3 vLp;varying float vS;').replace('#include <project_vertex>', '#include <project_vertex>\nvUpV=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz);vLp=position;vS=length((modelMatrix*vec4(position,1.)).xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vUpV;varying vec3 vLp;varying float vS;uniform float uTime,uEnergy,uScale;${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float smg=vn(vLp*vec3(3.1,3.1,1.3))*.6+vn(vLp*11.)*.4;roughnessFactor=clamp(roughnessFactor+(smg-.5)*${metal ? '.16' : '.10'},.04,1.);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {vec3 vd=normalize(vViewPosition);vec3 R=reflect(-vd,normal);float dn=max(-dot(R,vUpV),0.),df=max(-dot(normal,vUpV),0.);float s=vS/uScale;
         float fl=.55+.9*vn(vec3(vLp.xy*.5,vLp.z*.35+uTime*5.));vec3 wc=mix(vec3(1.,.66,.20),vec3(.50,.36,1.),smoothstep(30.,120.,s+14.*sin(s*.08-uTime*.4)));
         float h=smoothstep(4.6,.2,vLp.y);float fr=${metal ? '.75' : '.045+.75*pow(1.-max(dot(vd,normal),0.),5.)'};
         totalEmissiveRadiance+=wc*fl*uEnergy*h*(pow(dn,1.6)*fr*1.25+df*${body.toFixed(3)});}`);
  }; return mat;
}
export function hullMaterials(U) {
  const P = o => new THREE.MeshPhysicalMaterial(o);
  return {
    black: wakeLit(P({ color: 0x050609, metalness: 0, roughness: .55, specularIntensity: .35, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: .95 }), U, .035, false),
    satin: wakeLit(P({ color: 0x0d0e12, metalness: .7, roughness: .42, envMapIntensity: .9 }), U, .05, false),
    gold: wakeLit(new THREE.MeshStandardMaterial({ color: 0xe9b04a, metalness: 1, roughness: .2, envMapIntensity: 1.35 }), U, .13, true),
    steel: wakeLit(new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 1, roughness: .3, envMapIntensity: 1.1 }), U, .10, true),
    warm: new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 3.3, 1.25) }), cool: new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 6.4, 8.5) }), red: new THREE.MeshBasicMaterial({ color: new THREE.Color(6, .35, .15) }),
  };
}
// Windows: a full parallax-mapped room behind every pane (interior mapping), no geometry.
export function windowMaterial(U) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uSun: { value: V(0, 1, 0) }, uOn: { value: 1 } },
    vertexShader: `attribute vec4 room;attribute vec3 tint;varying vec2 q;varying vec3 vd,vt,vN;varying vec4 vr;void main(){q=uv;vr=room;vt=tint;vec3 cam=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vec3 d=position-cam;float s=sign(normal.x);vd=vec3(-d.z*s,d.y,-d.x*s);vN=normalize((modelMatrix*vec4(normal,0.)).xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 q;varying vec3 vd,vt,vN;varying vec4 vr;uniform float uTime,uOn;${NOISE}
     void main(){vec2 sz=vr.xy;float sd=vr.z;vec3 d=normalize(vd);d.z=max(d.z,.02);vec3 o=vec3((q-.5)*sz,0.);vec3 R=vec3(1.9,1.5,3.6);vec3 c=vec3(0.,.12,0.);
      vec3 t3=(sign(d)*vec3(R.xy,R.z)+vec3(c.xy,0.)-o)/d;t3.z=(R.z-o.z)/d.z;float t=min(t3.x,min(t3.y,t3.z));vec3 p=o+d*t-vec3(c.xy,0.);vec3 col;vec3 wood=vec3(.46,.29,.15);
      if(t==t3.z){vec2 u=p.xy;col=wood*(.75+.4*vn(vec3(u*vec2(2.,14.),sd)));float pan=smoothstep(.03,.0,abs(abs(fract(u.x*.75+sd)-.5)-.38));col*=1.-.45*pan;col=mix(col,vec3(.8,.5,.18),smoothstep(.03,.01,abs(u.y+.35)));
        float px=(h11(sd*3.)-.5)*1.6;vec2 f=abs(u-vec2(px,.35))-vec2(.42,.3);float fr=max(f.x,f.y);col=mix(col,vec3(.75,.48,.16),step(fr,.05));col=mix(col,mix(vec3(.12,.2,.26),vec3(.5,.3,.16),vn(vec3(u*4.,sd*9.))),step(fr,0.));
        float lx=(h11(sd*7.)-.5)*2.2;col+=vec3(1.4,.75,.28)*exp(-14.*dot(u-vec2(lx,.45),u-vec2(lx,.45)))*1.6;}
      else if(t==t3.y){if(d.y>0.){col=vec3(.75,.62,.45);float L=smoothstep(.34,.30,length(vec2(p.x,p.z-1.7)));col+=vec3(3.2,2.1,1.)*L;}else{col=vec3(.30,.16,.08)*(.6+.8*step(.5,fract(p.x*1.5))*.3);}}
      else{col=wood*.8;col=mix(col,vec3(.62,.42,.22),step(fract(p.z*.55),.25));}
      col*=1.25-.22*p.z;vec2 e=(q-.5)*2.;
      // furniture silhouette + curtains, on nearer layers
      vec3 p1=o+d*(1.35/d.z);float seat=step(p1.y,-.32+.10*smoothstep(.55,.35,abs(fract(p1.x*.8+sd)-.5)));float inS=seat*step(abs(p1.x),1.9);
      vec3 p2=o+d*(.12/d.z);float cw=.13+.05*sin(p2.y*3.+sd*5.);float cu=step(sz.x*.5-sz.x*cw*(1.+.35*smoothstep(-.4,.7,p2.y)),abs(p2.x))*step(1.,sz.x);col=mix(col,vec3(.58,.30,.13)*(.45+.55*pow(sin(p2.x*46.)*.5+.5,.7)),cu);
      col*=vt*2.9*uOn;col+=vt*vt*.16*uOn;col=mix(col,vec3(.16,.055,.03)*vt*(.35+1.1*smoothstep(-1.,-.25,p1.y)),inS*(1.-cu)*.92);float gl=pow(1.-abs(d.z),4.);col+=vec3(.25,.33,.5)*gl*.25;float ed=smoothstep(1.,.93,abs(e.x))*smoothstep(1.,.93,abs(e.y));gl_FragColor=vec4(col*mix(.35,1.,ed),1.);}` });
}
export class Panes { // window quads on the hull sides
  constructor() { this.p = []; this.n = []; this.u = []; this.r = []; this.t = []; this.k = 0; }
  add(side, x, y, z, w, h, tint, sl = 0) { const s = side, c = new THREE.Color(tint), sd = (this.k++ * .618) % 1 * 40, hw = w / 2, hh = h / 2; const P = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, -hh], [hw, hh], [-hw, hh]]; for (const [a, b] of P) { this.p.push(s * (x - sl * b), y + b, z - s * a); this.n.push(s, 0, 0); this.u.push(a / w + .5, b / h + .5); this.r.push(w, h, sd, 0); this.t.push(c.r, c.g, c.b); } }
  mesh(mat) { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('room', this.r, 4); f('tint', this.t, 3); return new THREE.Mesh(g, mat); }
}
const T4 = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : s);
const spike = (l = .5, w = .12, t = .06) => { const g = new THREE.OctahedronGeometry(1); g.scale(w, t, l); return plain(g); };
const torusZ = (r, t, z, y = 0, arc = Math.PI * 2, rot = 0) => { const g = new THREE.TorusGeometry(r, t, 10, 80, arc); g.rotateZ(rot); g.translate(0, y, z); return plain(g); };

/* ───────────── locomotive ───────────── */
const BY = 3.62; // boiler axis
export function buildLoco(mats, winMat) {
  const G = new THREE.Group(), b = new Bucket();
  // boiler
  const prof = [[-4.3, 0], [-4.3, 1.72], [-4.05, 1.9], [-3.2, 1.98], [1, 2.06], [5.2, 2.12], [8.6, 2.12], [10.2, 2.02], [11.1, 1.82], [11.7, 1.5], [11.95, 1.28], [11.95, 0]];
  b.add('black', latheZ(prof, 96, .5).translate(0, BY, 0));
  const R = z => { for (let i = 1; i < prof.length - 1; i++) if (z <= prof[i][0]) return lerp(prof[i - 1][1], prof[i][1], (z - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0] || 1)); return 1.3; };
  for (const z of [-3.1, 1.2, 5.4, 9.1]) { const r = R(z); b.add('black', latheZ([[z - .2, r - .02], [z - .16, r + .07], [z + .16, r + .07], [z + .2, r - .02]], 96).translate(0, BY, 0)); b.add('gold', torusZ(r + .065, .035, z - .17, BY)); b.add('gold', torusZ(r + .065, .035, z + .17, BY));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + .26; b.add('gold', spike(.42, .075, .045), T4(Math.cos(a) * (r + .1), BY + Math.sin(a) * (r + .1), z, 0, 0, a - Math.PI / 2)); } }
  b.add('gold', torusZ(1.86, .045, 11.0, BY)); b.add('gold', torusZ(1.52, .05, 11.66, BY));
  // face: filigree dial and faceted crystal
  b.add('satin', latheZ([[11.9, 0], [11.9, 1.46], [12.02, 1.42], [12.08, 1.2], [12.02, 1.05], [12.0, 0]], 80).translate(0, BY, 0)); b.add('gold', torusZ(1.4, .05, 12.04, BY)); b.add('gold', torusZ(1.0, .06, 12.08, BY)); b.add('gold', torusZ(.86, .025, 12.1, BY));
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; b.add('gold', plain(new THREE.SphereGeometry(.036, 10, 8)), T4(Math.cos(a) * 1.2, BY + Math.sin(a) * 1.2, 12.1)); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const k of [-1, 1]) { const g = new THREE.TorusGeometry(.17, .022, 8, 24, 4.2); b.add('gold', plain(g), T4(Math.cos(a + k * .19) * 1.19, BY + Math.sin(a + k * .19) * 1.19, 12.12, 0, 0, a + (k > 0 ? .4 : 2.2))); } b.add('gold', spike(.03, .05, .24), T4(c * 1.27, BY + s * 1.27, 12.12, 0, 0, a - Math.PI / 2)); }
  // crystal
  const cr = new THREE.CylinderGeometry(.42, .42, 1.0, 6, 1), ct = new THREE.ConeGeometry(.42, .62, 6), cb = ct.clone().rotateX(Math.PI); ct.translate(0, .81, 0); cb.translate(0, -.81, 0); const bc = new Bucket(); for (const g of [cr, ct, cb]) { g.scale(1, 1, .62); g.translate(0, BY, 12.18); const n = g.toNonIndexed(); n.computeVertexNormals(); n.deleteAttribute('uv'); bc.add('x', n); }
  const crystal = bc.group({ x: new THREE.MeshPhysicalMaterial({ color: 0xe8f0ff, metalness: .1, roughness: .05, emissive: 0xbfd4ff, emissiveIntensity: .16, clearcoat: 1, envMapIntensity: 2.2, flatShading: true }) }); G.add(crystal);
  // crest cowl, rising from the boiler spine to hood the great lamp
  const cowl = [[-1.2, .22, .05, 5.62], [1.5, .34, .14, 5.78], [4.5, .46, .30, 6.05], [7.2, .60, .46, 6.36], [9.4, .74, .60, 6.68], [11.2, .86, .66, 7.0], [12.6, .92, .52, 7.34], [13.6, .80, .26, 7.62], [14.35, .34, .06, 7.78]];
  b.add('black', loft(cowl.map(([z, w, h, y]) => ring(0, y, z, w, h, 2.4, 40)), { crease: .9 }));
  for (const k of [-1, 1]) { b.add('gold', tube(cowl.map(([z, w, h, y]) => V(k * (w + .01), y - .02, z)), .028, 60, 8)); }
  b.add('gold', tube([V(0, 5.72, -1), V(0, 5.95, 1.5), V(0, 6.38, 4.5), V(0, 6.84, 7.2), V(0, 7.3, 9.4), V(0, 7.68, 11.2), V(0, 7.88, 12.6), V(0, 7.9, 13.6), V(0, 7.82, 14.3)], .035, 70, 8));
  b.add('black', loft([[8.6, .12, .42, 5.98], [10.2, .16, .5, 5.95], [11.6, .15, .62, 5.72], [12.3, .1, .85, 5.3], [12.5, .04, .9, 5.1]].map(([z, w, h, y]) => ring(0, y, z, w, h, 2, 24)))); // neck
  for (const k of [-1, 1]) { b.add('gold', tube([V(k * .5, 5.65, 8.9), V(k * .46, 6.0, 10), V(k * .52, 6.12, 11), V(k * .4, 5.82, 11.9), V(k * .16, 5.2, 12.3)], .05, 40, 8)); b.add('gold', tube([V(k * .85, 5.45, 9.6), V(k * .95, 5.72, 10.6), V(k * .8, 5.98, 11.4), V(k * .55, 6.15, 12.1)], .04, 40, 8)); }
  // great headlamp
  b.add('gold', latheZ([[11.3, 0], [11.35, .34], [11.7, .56], [12.35, .66], [12.9, .69], [12.98, .74], [13.06, .72], [13.06, .60], [12.9, .56]], 48).translate(0, 6.52, 0));
  b.add('gold', torusZ(.4, .02, 13.2, 6.52)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; b.add('gold', boxGeo(1.18, .025, .03, 0, 0, 0), T4(0, 6.52, 13.16, 0, 0, a)); }
  const lens = new THREE.SphereGeometry(.6, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2); lens.rotateX(Math.PI / 2); lens.scale(1, 1, .38); lens.translate(0, 6.52, 12.92); const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.5, 1.4) }); G.add(new THREE.Mesh(lens, lampMat));
  // rear fins and vents
  for (const [z, h, y] of [[-3.2, 1.0, 5.55], [-1.9, .82, 5.55], [-.6, .62, 5.6]]) b.add('black', loft([[-.55, .3, h * .32], [0, .36, h], [.5, .30, h * .95], [.95, .06, h * .55]].map(([dz, w, hh]) => ring(0, y + hh * .5, z + dz, w, hh * .5 + .06, 3.4, 24))));
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) b.add('gold', boxGeo(.03, .03, .42, k * (.62 + .05 * i), 5.62 - i * .05, -2.9 + i * .52));
  // flank lines: long gold rails that swoop down at the nose
  b.both('gold', tube([V(1.55, 2.32, -4), V(1.78, 2.42, -1), V(1.9, 2.5, 3), V(1.95, 2.62, 6), V(1.9, 2.72, 8.2), V(1.72, 2.4, 9.8), V(1.45, 1.95, 11), V(1.0, 1.62, 11.9)], .05, 80, 8)); b.both('gold', tube([V(2.04, 3.0, -2.8), V(2.12, 3.06, 1), V(2.17, 3.1, 5), V(2.12, 3.02, 8), V(1.95, 2.72, 9.6), V(1.62, 2.28, 11.2)], .032, 80, 8));
  // lower chassis fairing
  b.add('black', loft([[-8.2, 1.45, .5, 1.45], [-4, 1.6, .62, 1.55], [2, 1.72, .72, 1.6], [7, 1.75, .8, 1.62], [10.5, 1.5, .7, 1.55], [13, .95, .5, 1.4], [15.6, .3, .2, 1.16]].map(([z, w, h, y]) => ring(0, y, z, w, h, 3, 40)), { crease: .8 }));
  // machinery between boiler and chassis
  const r = rng(4); for (let i = 0; i < 12; i++) { const z = -3.6 + i * .92; b.both('gold', tube([V(1.25, 1.95, z), V(1.55, 2.12, z + .1), V(1.62, 2.4, z + .26), V(1.5, 2.65, z + .4)], .045 + .03 * r(), 14, 8)); if (i % 3 === 0) b.both('steel', plain(new THREE.CylinderGeometry(.16, .16, .6, 20).rotateZ(1.2)), T4(1.5, 2.12, z + .4)); }
  // side leaf fairings that carry the upper lamps
  b.both('black', loft([[-1.2, .05, .05, 1.92, 2.3], [1.2, .24, .34, 2.02, 2.28], [4, .40, .52, 2.18, 2.3], [6.6, .52, .56, 2.42, 2.5], [8.8, .58, .50, 2.64, 2.86], [10.1, .54, .46, 2.74, 3.0], [10.7, .47, .40, 2.76, 3.02]].map(([z, w, h, x, y]) => ring(x, y, z, w, h, 2.2, 32)), { crease: .9 }));
  b.both('black', loft([[8.4, .1, .05, 2.66, 3.36], [9.6, .5, .12, 2.74, 3.44], [10.7, .54, .13, 2.77, 3.46], [11.5, .36, .06, 2.74, 3.42], [11.9, .06, .02, 2.70, 3.38]].map(([z, w, h, x, y]) => ring(x, y, z, w, h, 2, 24)), { crease: .9 })); // eyebrow
  b.both('gold', tube([V(2.0, 2.0, 1.2), V(2.52, 2.02, 4), V(2.92, 2.2, 6.6), V(3.2, 2.6, 8.8), V(3.27, 2.86, 10.2)], .04, 60, 8)); b.both('gold', tube([V(2.12, 2.7, 1.6), V(2.5, 2.8, 4.2), V(2.85, 2.98, 6.6), V(3.14, 3.18, 8.8), V(3.2, 3.24, 10.3)], .028, 60, 8)); b.both('gold', tube([V(2.35, 1.85, 4), V(2.7, 1.9, 6), V(2.95, 2.25, 7.6), V(2.75, 2.42, 8.8)], .035, 40, 8));
  const lamp = (x, y, z, s) => { b.both('gold', latheZ([[-.35, 0], [-.3, .3], [0, .42], [.06, .43], [.08, .36], [.02, .33]], 40), T4(x, y, z, 0, 0, 0, s)); const l = new THREE.SphereGeometry(.34, 28, 16, 0, 6.2832, 0, Math.PI / 2); l.rotateX(Math.PI / 2); l.scale(1, 1, .45); b.both('cool', plain(l), T4(x, y, z, 0, 0, 0, s)); };
  lamp(2.76, 3.02, 10.72, 1.0);
  // lower lamp torpedoes on the wings
  b.both('black', loft([[7.8, .04, .04, 3.0, 1.55], [9.4, .3, .28, 3.08, 1.5], [11.2, .44, .42, 3.2, 1.42], [12.8, .47, .44, 3.3, 1.36], [13.5, .42, .38, 3.33, 1.34]].map(([z, w, h, x, y]) => ring(x, y, z, w, h, 2, 32)), { crease: .9 })); lamp(3.33, 1.34, 13.55, .9);
  b.both('black', loft([[12.2, .1, .03, 3.28, 1.8], [13.2, .42, .08, 3.33, 1.82], [14.0, .38, .07, 3.34, 1.78], [14.6, .05, .02, 3.32, 1.7]].map(([z, w, h, x, y]) => ring(x, y, z, w, h, 2, 20)), { crease: .9 })); b.both('gold', tube([V(3.3, 1.18, 9), V(3.64, 1.12, 11.2), V(3.76, 1.12, 12.8), V(3.72, 1.12, 13.5)], .035, 40, 8));
  // great cow-catcher blades
  const up1 = V(.5, .86, 0); const blade = (pts, w, h, up) => sweep(pts, w, h, { up, seg: 60, n: 20, e: 2.6, crease: .8 });
  b.both('black', blade([V(1.0, 1.3, 7.5), V(1.75, 1.2, 10.5), V(2.55, .82, 13.2), V(3.35, .25, 15.8), V(4.15, -.42, 18.2), V(4.75, -.86, 20)], t => 1.75 * Math.sin(Math.min(1, t * 1.7 + .12) * 1.5) * (1 - t ** 2.3) + .02, t => .24 * (1 - t) + .02, up1));
  b.both('gold', tube([V(2.55, .55, 8.8), V(3.35, .25, 11), V(3.95, -.1, 13.4), V(4.35, -.45, 15.8), V(4.7, -.74, 18.2), V(4.84, -.86, 19.9)], .03, 60, 8));
  b.both('black', blade([V(.4, 1.8, 10.5), V(.85, 1.66, 13), V(1.35, 1.36, 15.4), V(1.75, .98, 17.8), V(2.0, .66, 20)], t => .8 * Math.sin(Math.min(1, t * 1.5 + .2) * 1.55) * (1 - t ** 2.4) + .015, t => .14 * (1 - t) + .015, V(.25, 1, 0)));
  b.both('gold', tube([V(1.16, 1.76, 11.4), V(1.6, 1.56, 13.4), V(1.95, 1.24, 15.6), V(2.06, .94, 17.8), V(2.05, .67, 19.9)], .025, 60, 8));
  b.add('black', loft([[10.5, .3, .8, 1.7], [13, .26, .72, 1.55], [15.4, .18, .5, 1.25], [17.8, .1, .28, .95], [20.4, .02, .04, .72]].map(([z, w, h, y]) => ring(0, y, z, w, h, 1.6, 20)), { crease: .5 })); b.add('gold', tube([V(0, 2.52, 10.8), V(0, 2.3, 13), V(0, 1.77, 15.4), V(0, 1.24, 17.8), V(0, .78, 20.2)], .03, 60, 8));
  // louvre slots in the blades: gold bars over a lit recess
  for (let i = 0; i < 6; i++) { const t = i / 5, z = 12.2 + t * 4.4, x = 2.32 + t * 1.32, y = 1.30 - t * .98, h = .95 - t * .45; const m = T4(x, y, z, .23, .5, -.5); b.both('warm', boxGeo(h * 1.7, .012, .10), m); b.both('gold', boxGeo(h * 1.85, .05, .04), T4(x, y + .01, z + .13, .23, .5, -.5)); b.both('gold', boxGeo(h * 1.85, .05, .04), T4(x, y + .01, z - .13, .23, .5, -.5)); }
  // ribs between prow and wing
  for (let i = 0; i < 9; i++) { const z = 11.4 + i * .72; b.both('gold', tube([V(.12, 1.95 - i * .1, z), V(.8, 1.95 - i * .1, z + .2), V(1.4 + i * .09, 1.35 - i * .07, z + .1), V(1.7 + i * .12, .95 - i * .06, z - .3)], .045, 24, 8)); }
  b.both('warm', boxGeo(.5, .05, 3.4, .62, 1.05, 13.4));
  // bundled exhaust manifolds: run aft, kink down, feed the forward drum
  for (let i = 0; i < 4; i++) { const o = i * .23, y = 1.72 - i * .26; b.both('gold', tube([V(1.95, y + .12, -7.2), V(2.2 + o * .2, y + .1, -4.8), V(2.28 + o * .2, y, -1.6), V(2.3 + o * .2, y - .08, .6 + o), V(2.3 + o * .15, y - .62, 2.2 + o), V(2.25, y - .74 + i * .12, 3.8), V(2.1, .62, 5.0)], .125, 70, 14, .35)); }
  for (const z of [-4.6, -1.9]) b.both('gold', boxGeo(.16, 1.25, .22, 2.32, 1.35, z)); 
  b.both('black', latheZ([[4.2, 0], [4.2, .5], [4.35, .58], [8.3, .56], [8.5, .5], [8.5, 0]], 40).translate(2.05, .55, 0)); b.both('gold', latheZ([[8.4, .4], [8.6, .52], [9.0, .5], [9.6, .66], [9.75, .7], [9.75, .55], [9.3, .3]], 40).translate(2.05, .55, 0)); for (const z of [4.4, 6.3, 8.2]) b.both('gold', plain(new THREE.TorusGeometry(.585, .035, 8, 48)), T4(2.05, .55, z)); b.both('warm', plain(new THREE.CircleGeometry(.5, 32)), T4(2.05, .55, 9.6));
  for (const [dx, dy] of [[-.2, -.3], [.12, -.42], [.38, -.22]]) b.both('steel', latheZ([[9.1, .1], [9.2, .16], [10.3, .16], [10.4, .12]], 20).translate(2.05 + dx, .55 + dy, 0));
  // lift canister
  b.both('gold', plain(new THREE.CylinderGeometry(.42, .5, 1.5, 32)), T4(1.95, .75, -7.1)); b.both('black', plain(new THREE.CylinderGeometry(.52, .52, .3, 32)), T4(1.95, .8, -7.1)); b.both('warm', plain(new THREE.CylinderGeometry(.34, .34, .06, 32)), T4(1.95, -.02, -7.1));
  // cab
  carBody(b, -15, -8.7, { half: 2.24, top: 5.35, clere: false }); const pn = new Panes(); for (const s of [1, -1]) { pn.add(s, 2.27, 3.35, -11.4, 2.5, 1.65, 0xffc978); pn.add(s, 2.27, 3.35, -13.9, .8, 1.65, 0xffc978); frame(b, s, 2.27, 3.35, -11.4, 2.5, 1.65); frame(b, s, 2.27, 3.35, -13.9, .8, 1.65); }
  G.add(pn.mesh(winMat));
  // nameplates
  const nt = canvasTex(1024, 192, (g, w, h) => { g.fillStyle = '#08080a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe9bd'; g.font = '104px Marcellus, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(NAME.replace(' ', '  '), w / 2, h / 2 + 6); }); const nm = new THREE.MeshBasicMaterial({ map: nt, color: 0xffffff }); nm.color.setScalar(1.7);
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .355), nm); m.position.set(s * 2.135, 4.1, 3.3); m.rotation.set(0, s * Math.PI / 2, 0); m.rotation.order = 'YXZ'; m.rotation.x = -.23; G.add(m); for (const dy of [-.22, .22]) b.add('gold', boxGeo(.05, .035, 2.05), T4(s * (2.13 - dy * .23), 4.1 + dy, 3.3)); for (const dz of [-1, 1]) { b.add('gold', boxGeo(.05, .44, .035), T4(s * 2.13, 4.1, 3.3 + dz * 1.03, 0, 0, s * .23)); b.add('gold', spike(.22, .07, .05), T4(s * 2.14, 4.1, 3.3 + dz * 1.2)); } }
  // skeleton for the revolver
  b.add('steel', latheZ([[-9.0, 0], [-9.0, 1.7], [-8.6, 1.95], [-8.4, 1.95], [-8.4, 0]], 64).translate(0, BY - .1, 0)); b.add('satin', latheZ([[-4.7, 0], [-4.7, 1.9], [-4.3, 1.85], [-4.2, 0]], 64).translate(0, BY - .1, 0));
  const body = b.group(mats); G.add(body);
  // the revolver reactor drum – scalloped, glowing core, spins with throttle
  const rv = new Bucket(), D = new THREE.Group(), lob = 8, rr = (z, r) => { const o = []; for (let i = 0; i < 128; i++) { const a = i / 128 * Math.PI * 2, f = Math.pow(Math.abs(Math.sin(a * lob / 2)), .55); o.push(V(Math.cos(a) * r * (.88 + .12 * f), Math.sin(a) * r * (.88 + .12 * f), z)); } return o; };
  rv.add('steel', loft([[-1.8, 1.9], [-1.7, 2.12], [-1.1, 2.16], [-.95, 2.08]].map(([z, q]) => rr(z, q)), { crease: .6 })); rv.add('steel', loft([[.95, 2.08], [1.1, 2.16], [1.6, 2.12], [1.72, 1.9]].map(([z, q]) => rr(z, q)), { crease: .6 }));
  for (let i = 0; i < lob; i++) { const a = (i) / lob * Math.PI * 2; rv.add('steel', boxGeo(.34, .16, 2.1), T4(Math.cos(a) * 1.93, Math.sin(a) * 1.93, 0, 0, 0, a + Math.PI / 2)); rv.add('gold', boxGeo(.05, .05, 2.1), T4(Math.cos(a) * 2.04, Math.sin(a) * 2.04, 0, 0, 0, a)); rv.add('gold', spike(.3, .08, .06), T4(Math.cos(a) * 2.08, Math.sin(a) * 2.08, 1.35, 0, 0, a - Math.PI / 2)); }
  for (const z of [-1.75, -.98, .98, 1.68]) rv.add('gold', torusZ(2.03, .05, z)); D.add(rv.group(mats)); const coreMat = new THREE.ShaderMaterial({ uniforms: { t: mats._U.uTime, e: { value: 1 } }, vertexShader: 'varying vec3 p,n;void main(){p=position;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p,n;uniform float t,e;${NOISE}void main(){float a=atan(p.y,p.x);float f=fbm(vec3(p.xy*1.6,p.z*1.6-t*1.5),4);float bars=.55+.45*step(.12,abs(fract(p.z*1.4)-.5));vec3 c=mix(vec3(1.,.62,.2),vec3(.9,.97,1.),smoothstep(.3,.7,f));gl_FragColor=vec4(c*(.8+2.2*f)*bars*e,1.);}` });
  const core = new THREE.Mesh(latheZ([[-1.0, 1.74], [1.0, 1.74]], 64), coreMat); D.add(core); D.position.set(0, BY - .1, -6.5); G.add(D);
  // volumetric headlight + flare
  const beam = lightCone(mats._U, 0xffb765, 46, .55, 10.5); beam.position.set(0, 6.52, 13.1); beam.rotation.x = -.035; G.add(beam); const small = [2.76, -2.76, 3.33, -3.33].map((x, i) => { const c = lightCone(mats._U, 0xb9d2ff, 11, .28, 1.7, .32); c.position.set(x, i < 2 ? 3.02 : 1.34, i < 2 ? 10.9 : 13.7); G.add(c); return c; });
  const flare = flareMesh(0xffc27a, 5.2); flare.position.set(0, 6.52, 13.35); G.add(flare); const fl = [2.76, -2.76, 3.33, -3.33].map((x, i) => { const f = flareMesh(0xc4d8ff, 1.5); f.position.set(x, i < 2 ? 3.02 : 1.34, i < 2 ? 11.05 : 13.85); G.add(f); return f; });
  G.userData = { drum: D, coreMat, lampMat, beam, small, flare, fl, caps: [] };
  return G;
}
function lightCone(U, c, L, r0, r1, k = 1) {
  const g = new THREE.CylinderGeometry(r1, r0, L, 48, 24, true); g.translate(0, L / 2, 0); g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, L: { value: L }, uTime: U.uTime, k: { value: k } },
    vertexShader: 'varying vec3 p,n,w;void main(){p=position;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying vec3 p,n,w;uniform vec3 c;uniform float L,uTime,k;${NOISE}void main(){float z=p.z/L;float e=pow(abs(dot(normalize(n),normalize(w))),1.7);float d=pow(1.-z,1.9)*.42+exp(-z*16.)*.6;float n=.65+.7*vn(vec3(p.xy*.35,p.z*.12-uTime*1.2));gl_FragColor=vec4(c*e*d*n*k*.62,1.);}` })); m.renderOrder = 8; m.frustumCulled = false; return m;
}
function flareMesh(c, s) { // camera-facing anamorphic flare, fades off-axis
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(c) }, s: { value: s }, k: { value: 1 }, uS: { value: 1 } },
    vertexShader: 'varying vec2 u;varying float f;uniform float s,uS;void main(){u=position.xy*2.;vec4 q=modelViewMatrix*vec4(0.,0.,0.,1.);vec3 fw=normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz);f=smoothstep(-.12,.95,dot(fw,normalize(-q.xyz)));float g=s*uS*(1.+.012*length(q.xyz)/uS);q.xy+=position.xy*vec2(3.4,1.)*g;q.z+=.4*uS;gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec2 u;varying float f;uniform vec3 c;uniform float k;void main(){vec2 q=u*vec2(3.4,1.);float r=length(q);float a=exp(-r*r*26.)*2.6+exp(-r*5.)*.55+exp(-abs(u.y)*46.)*exp(-abs(u.x)*3.6)*.75;float st=pow(max(0.,1.-abs(q.x*q.y)*70.),8.)*exp(-r*3.8)*.35;float e=smoothstep(1.,.6,max(abs(u.x),abs(u.y)));gl_FragColor=vec4((c*(a+st)+vec3(1.)*exp(-r*r*70.)*2.)*f*k*e,1.);}' })); m.renderOrder = 9; m.frustumCulled = false; return m;
}

/* ───────────── coaches ───────────── */
function section(half, top, clere) { // right half of the shell profile, bottom → crown
  const p = [[0, .62], [half - .75, .62], [half - .2, .82], [half, 1.2], [half + .05, 1.7], [half + .03, 2.4], [half, 4.25], [half + .1, 4.38], [half + .1, 4.5], [half - .04, 4.62]];
  if (clere) p.push([half - .35, 4.95], [half - .85, 5.15], [half - .95, 5.2], [half - .98, 5.55], [half - .9, 5.66], [half - 1.3, 5.84], [0, 5.95]); else p.push([half - .3, 5.0], [half - .85, top], [half - 1.5, top + .2], [0, top + .28]); return p;
}
function carBody(b, z0, z1, { half = 2.2, top = 5.2, clere = true, mat = 'black' } = {}) {
  const pr = section(half, top, clere), full = [...pr.map(([x, y]) => [x, y]), ...pr.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  const at = (z, s) => full.map(([x, y]) => V(x * s, lerp(3, y, s), z)); b.add(mat, loft([at(z0, .95), at(z0 + .28, 1), at(z1 - .28, 1), at(z1, .95)], { crease: .42 }));
  const L = z1 - z0 - .4, zc = (z0 + z1) / 2; for (const s of [1, -1]) { b.add('gold', boxGeo(.04, .05, L, s * (half + .065), 1.72, zc)); b.add('gold', boxGeo(.04, .03, L, s * (half + .055), 1.88, zc)); b.add('gold', boxGeo(.05, .05, L, s * (half + .13), 4.44, zc)); b.add('gold', boxGeo(.04, .03, L, s * (half - .02), 1.18, zc)); if (clere) b.add('gold', boxGeo(.03, .04, L, s * (half - .95), 5.57, zc)); }
}
function frame(b, s, x, y, z, w, h) { // gilded window surround
  const t = .07, o = .06; for (const k of [-1, 1]) { b.add('gold', boxGeo(o, t, w + t * 2, s * (x + .02), y + k * (h / 2 + t / 2), z)); b.add('gold', boxGeo(o, h, t, s * (x + .02), y, z + k * (w / 2 + t / 2))); b.add('black', boxGeo(o * 1.2, .06, w + .42, s * (x + .015), y + k * (h / 2 + .16), z)); }
  b.add('gold', spike(.14, .07, .05), T4(s * (x + .04), y + h / 2 + .16, z)); if (w > 1.2) b.add('gold', boxGeo(.03, .028, w, s * (x + .02), y + h * .28, z));
}
const LAYOUT = { // window rhythm per coach: [z, w, h, y?]
  std: [[-9.3, .5], [-7.4, 1.7], [-4.95, 1.7], [-2.5, 1.7], [0, 1.7], [2.5, 1.7], [4.95, 1.7], [7.4, 1.7], [9.3, .5]], wide: [[-8.6, 2.6], [-5.2, 2.9], [-1.75, 2.9], [1.75, 2.9], [5.2, 2.9], [8.6, 2.6]],
  small: [[-9, .6], [-6.6, 1.1], [-5, 1.1], [-2.6, 1.1], [-1, 1.1], [1, 1.1], [2.6, 1.1], [5, 1.1], [6.6, 1.1], [9, .6]], slit: [[-9, .4], [-7, .4], [-5, .4], [-3, .4], [-1, .4], [1, .4], [3, .4], [5, .4], [7, .4], [9, .4]], none: [[-9.4, .5], [9.4, .5]] };
export const EXT_LAYOUT = { parlor: 'wide', dining: 'std', cabins: 'small', suite: 'std', observatory: 'wide', cinema: 'none', onsen: 'wide', library: 'std', club: 'slit', garage: 'none' };
export function buildCoach(i, mats, winMat) {
  const G = new THREE.Group(), b = new Bucket(), id = CARS[i].id, H = COACH_L / 2, half = 2.2, last = i === COACHES, dome = id === 'observatory' || id === 'onsen'; const r = rng(100 + i);
  carBody(b, -H, H, { half, clere: !dome, top: 5.05 });
  const pn = new Panes(), lay = LAYOUT[EXT_LAYOUT[id]], wy = 3.12, wh = 1.55, tint = CARS[i].tint;
  for (const s of [1, -1]) { for (const [z, w] of lay) { pn.add(s, half + .035, wy, z, w, wh, tint); frame(b, s, half + .035, wy, z, w, wh); }
    for (let k = 0; k < lay.length - 1; k++) { const [a, aw] = lay[k], [c, cw] = lay[k + 1], z = ((a + aw / 2) + (c - cw / 2)) / 2; if (c - a > 4) continue; b.add('black', boxGeo(.1, 2.5, .22, s * (half + .06), 3.05, z)); b.add('gold', boxGeo(.03, 2.4, .035, s * (half + .115), 3.05, z)); b.add('gold', spike(.16, .1, .05), T4(s * (half + .13), 4.22, z, 0, 0, 0)); }
    if (id === 'cinema' || id === 'garage') { for (let k = 0; k < 4; k++) { const z = -6.4 + k * 4.27; for (const kz of [-1, 1]) b.add('gold', boxGeo(.035, 1.9, .035, s * (half + .06), 3.05, z + kz * 1.75)); for (const ky of [-1, 1]) b.add('gold', boxGeo(.035, .035, 3.5, s * (half + .06), 3.05 + ky * .95, z)); if (id === 'garage') for (let q = 0; q < 7; q++) b.add('satin', boxGeo(.05, .16, 3.35, s * (half + .055), 2.3 + q * .25, z)); else b.add('gold', spike(.5, .5, .05), T4(s * (half + .06), 3.05, z)); } }
    // skirt pods: levitators glowing at the belly
    for (const z of [-7.6, 7.6]) { b.add('black', loft([[-2.1, .05, .05], [-1.2, .34, .28], [0, .42, .34], [1.2, .34, .28], [2.1, .05, .05]].map(([dz, w, h]) => ring(s * 1.75, .55, z + dz, w, h, 2.3, 24)), { crease: .8 })); b.add('gold', tube([V(s * 2.05, .56, z - 1.8), V(s * 2.2, .56, z), V(s * 2.05, .56, z + 1.8)], .03, 24, 8)); b.add('warm', boxGeo(.34, .03, 1.7, s * 1.75, .2, z)); for (const q of [-.55, 0, .55]) b.add('gold', plain(new THREE.TorusGeometry(.4, .028, 8, 32)), T4(s * 1.75, .55, z + q, 0, 0, 0, V(1.05, .88, 1))); }
    b.add('gold', tube([V(s * 1.2, .5, -10), V(s * 1.45, .42, -5.4), V(s * 1.45, .4, 0), V(s * 1.45, .42, 5.4), V(s * 1.2, .5, 10)], .075, 60, 10)); b.add('steel', tube([V(s * .95, .5, -10), V(s * 1.1, .36, -5), V(s * 1.1, .34, 5), V(s * .95, .5, 10)], .06, 60, 8)); b.add('satin', boxGeo(.7, .42, 3.4, s * .85, .44, -1.5 + r() * 3));
  }
  // roof
  if (!dome) { for (let k = 0; k < 9; k++) { const z = -8.8 + k * 2.2; for (const s of [1, -1]) b.add('gold', boxGeo(.02, .16, .9, s * 1.235, 5.38, z)); if (k % 2) b.add('satin', loft([[-.6, .2, .04], [-.4, .34, .14], [.4, .34, .14], [.6, .2, .04]].map(([dz, w, h]) => ring(0, 5.98, z + dz, w, h, 3, 20)))); } b.add('gold', tube([V(0, 5.9, -10.7), V(0, 6.0, -9), V(0, 6.0, 9), V(0, 5.9, 10.7)], .025, 20, 6)); }
  else { // glass canopy
    const gl = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2); gl.scale(1.82, 1.55, 7.6); gl.translate(0, 5.0, 0); const gm = new THREE.Mesh(gl, new THREE.MeshPhysicalMaterial({ color: 0x8fb6e8, metalness: 0, roughness: .03, transparent: true, opacity: .2, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false })); gm.renderOrder = 3; gm.userData.glass = true; G.add(gm);
    for (let k = -4; k <= 4; k++) { const z = k * 1.6, f = Math.sqrt(1 - (z / 7.6) ** 2), g = new THREE.TorusGeometry(1, .032 / f, 8, 48, Math.PI); g.scale(1.83 * f, 1.56 * f, 1); g.translate(0, 5.0, z); b.add('gold', plain(g)); } for (const a of [.55, 1.1, 1.5708, 2.04, 2.59]) { const pts = []; for (let k = 0; k <= 24; k++) { const t = -1 + k / 12, f = Math.sqrt(Math.max(0, 1 - t * t)); pts.push(V(Math.cos(a) * 1.83 * f, 5.0 + Math.sin(a) * 1.56 * f, t * 7.6)); } b.add('gold', tube(pts, .025, 60, 6)); } const g = new THREE.TorusGeometry(1, .05, 8, 90); g.rotateX(Math.PI / 2); g.scale(1.86, 1, 7.7); g.translate(0, 5.06, 0); b.add('gold', plain(g)); const fl = new THREE.CircleGeometry(1, 48); fl.rotateX(-Math.PI / 2); fl.scale(1.8, 1, 7.5); const fm = new THREE.Mesh(fl, new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(.55) })); fm.position.y = 5.03; fm.userData.cap = true; G.add(fm); }
  const caps = new Bucket(); // end bulkheads + bellows – hidden while you are inside
  for (const s of [1, -1]) { if (last && s < 0) continue; caps.add('satin', boxGeo(2.0, 3.0, .9, 0, 2.75, s * (H + .32))); for (let k = 0; k < 4; k++) caps.add('black', boxGeo(2.3 - k * .06, 3.25 - k * .06, .08, 0, 2.75, s * (H + .1 + k * .19))); }
  if (last) { // tail: rounded lantern stern
    const t = [[-H - .05, 1], [-H - .7, .9], [-H - 1.3, .62], [-H - 1.6, .2]], pr = section(half, 5.05, false), full = [...pr, ...pr.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; b.add('black', loft(t.map(([z, s]) => full.map(([x, y]) => V(x * s, lerp(2.9, y, s), z))), { crease: .5 }));
    for (const s of [1, -1]) { b.add('red', plain(new THREE.SphereGeometry(.2, 20, 14)), T4(s * 1.5, 3.9, -H - .85, 0, 0, 0, V(1, 1, .5))); b.add('gold', plain(new THREE.TorusGeometry(.22, .035, 8, 32)), T4(s * 1.5, 3.9, -H - .88)); b.add('red', plain(new THREE.SphereGeometry(.12, 16, 10)), T4(s * 1.55, 1.7, -H - .8)); } b.add('warm', plain(new THREE.CircleGeometry(.5, 40)), T4(0, 3.3, -H - 1.62, 0, Math.PI, 0)); b.add('gold', plain(new THREE.TorusGeometry(.56, .06, 10, 48)), T4(0, 3.3, -H - 1.6)); }
  // number plate
  const nt = canvasTex(512, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffdf9e'; g.font = '56px Marcellus, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(CARS[i].name, w / 2, h / 2 + 3); }), nm = new THREE.MeshBasicMaterial({ map: nt, transparent: true, color: new THREE.Color(1.5, 1.5, 1.5), depthWrite: false });
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .356), nm); m.position.set(s * (half + .13), 2.08, -.9); m.rotation.y = s * Math.PI / 2; G.add(m); }
  G.add(b.group(mats)); const C = caps.group(mats); G.add(C); const P = pn.mesh(winMat); G.add(P); G.userData = { caps: C, half }; return G;
}

export class Train {
  constructor(sim, streamU) {
    this.sim = sim; this.group = new THREE.Group(); const U = { uTime: streamU.uTime, uEnergy: streamU.uEnergy, uScale: streamU.uScale };
    const mats = this.mats = hullMaterials(U); mats._U = U; this.win = windowMaterial(U); this.lampOn = true; this.lampK = 1; this.spin = 0;
    this.cars = []; const L = buildLoco(mats, this.win); L.matrixAutoUpdate = false; this.loco = L; this.cars.push(L); this.group.add(L);
    for (let i = 1; i <= COACHES; i++) { const c = buildCoach(i, mats, this.win); this.cars.push(c); this.group.add(c); }
  }
  setEnv(t) { for (const k of ['black', 'satin', 'gold', 'steel']) { this.mats[k].envMap = t; this.mats[k].needsUpdate = true; } this.group.traverse(o => { if (o.isMesh && o.material.isMeshPhysicalMaterial && !o.material.envMap) { o.material.envMap = t; o.material.needsUpdate = true; } else if (o.isMesh && o.material.isMeshPhysicalMaterial) o.material.envMap = t; }); this.env = t; }
  setEnvRotation(e) { this.group.traverse(o => { if (o.isMesh && o.material.envMapRotation) o.material.envMapRotation.copy(e); }); }
  update(dt) {
    const s = this.sim; this.cars.forEach((c, i) => s.coach(coachS(i), i ? COACH_L / 2 : LOCO_HALF - 1, c)); const d = this.loco.userData; this.spin += dt * (.25 + s.speed * .035 + s.warp * 9 + (s.charge || 0) * 6); d.drum.rotation.z = this.spin; d.coreMat.uniforms.e.value = .75 + s.speed / 90 + s.boost * .6 + (s.charge || 0) * 3 + s.warp * 2;
    this.lampK = damp(this.lampK, this.lampOn ? 1 : 0, 7, dt); const k = this.lampK, fl = .96 + .04 * Math.sin(s.time * 23); d.beam.material.uniforms.k.value = k * fl; d.beam.visible = k > .01; d.flare.material.uniforms.k.value = k * fl; d.lampMat.color.setRGB(5 * k + .25, 3.5 * k + .16, 1.4 * k + .06); d.small.forEach(c => { c.material.uniforms.k.value = .32 * k; }); d.fl.forEach(f => { f.material.uniforms.k.value = .8 * k; }); this.mats.cool.color.setRGB(.15 + 5.4 * k, .18 + 6.2 * k, .22 + 8.2 * k);
  }
  flareScale(s) { const d = this.loco.userData; d.flare.material.uniforms.uS.value = s; d.fl.forEach(f => f.material.uniforms.uS.value = s); }
}
