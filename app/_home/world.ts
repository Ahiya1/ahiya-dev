import type { Lang } from "./copy";
import { CARD, drawCards } from "./cards";
import { CH, CW, drawAtlas, drawChat, drawMorning, drawTalk, LETTER, talkStep } from "./textures";

/* One set of sheets plays every scene: chat windows, then finished pages,
   then birds. Hand-written WebGL2, no dependencies. Scroll chooses the scene,
   real time keeps it alive, and one press turns night into morning. */
export type World = { press(): void; answer(text: string, done: string): void; peek(): void; example(): void; rewind(on: boolean): void; destroy(): void };
type Hooks = { pass(): void; step(n: number): void };


const SHEETS = 156;
const STRIDE = 15;
const TAU = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => { const k = clamp(v); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/* x y z, rx ry rz, w h, page, bird, crumple, card, fade */
type Pose = number[];
type Env = { t: number; n: number; since: number; pressed: boolean; gone: number; narrow: boolean; rtl: boolean; exT: number };
type Form = (i: number, e: Env) => Pose;

/* Held upright: the world has the whole screen until the words rise and push it up. Must match home.module.css. */
export const UPRIGHT = "(max-width: 820px) and (orientation: portrait)";

/* Four Sundays, big enough to read. The rest wait behind them. */
const field: Form = (i, { t, since, narrow, rtl }) => {
  const s = i % 4, seen = i > 0 && i < 5;
  const side = (s % 2 ? 1 : -1) * (rtl ? -1 : 1), w = narrow ? 2.95 : 2.5;
  const x = side * w * 0.55, y = (s > 1 ? -1 : 1) * w * 0.68;
  const k = ease((since - s * 0.14) / 0.7);
  return [x, y + Math.sin(t * 0.5 + s) * 0.04, seen ? 0 : -2, 0, -0.07 * side + Math.sin(t * 0.3 + s) * 0.03 + k * TAU, 0, w, w * 1.25, k, 0, 0, 0, +seen];
};

const hero: Form = (i, e) => {
  if (i === 0) {
    const w = e.narrow ? 5.9 : 4.3;
    return [0, 0, 0.6, Math.sin(e.t * 0.35) * 0.03, (e.narrow ? -0.05 : -0.13) + Math.sin(e.t * 0.27) * 0.04, 0, w, w * 1.25, 0, 0, 0, 0, 1];
  }
  const p = field(i, e);
  return [p[0] * 2.4, p[1] * 2.4, -26 - rnd(i, 2) * 8, 0, 0, 0, p[6], p[7], p[8], 0, 0, 0, 0];
};

const card = (x: number, y: number, z: number, rz: number, w: number, kind: number, fade: number, ry = 0): Pose => [x, y, z, 0, ry, rz, w, w * 1.25, 1, 0, 0, kind, fade];
const none = (i: number): Pose => card((rnd(i, 3) - 0.5) * 3, (rnd(i, 4) - 0.5) * 3, -4, 0, 0.6, 0, 0);

/* Three branch files, and the numbers copied between them, become one weekly report. */
const act = (i: number, T: number, t: number): Pose => {
  const at = [[0, 0], [-1.45, 1.45], [1.5, 1.05], [-0.1, -1.6]], k = ease((T - 2 - i * 0.12) / 0.9);
  if (i > 0 && i < 4) return card(mix(at[i][0] + Math.sin(t * 0.6 + i * 2) * 0.12, 0, k), mix(at[i][1] + Math.cos(t * 0.5 + i) * 0.12, 0, k), -0.2 * i, mix([0, 0.16, -0.13, 0.07][i] + Math.sin(t * 0.7 + i) * 0.04, 0, k), 2.2, CARD.file + i - 1, 1 - ease((T - 2.9) / 0.4));
  if (i > 3 && i < 13) {
    const u = (t * 0.55 + rnd(i, 5)) % 1, a = at[1 + (i % 3)], b = at[1 + ((i + 1) % 3)], g = ease(u);
    return card(mix(a[0], b[0], g), mix(a[1], b[1], g) + Math.sin(u * 3.14) * 0.5, 0.5, Math.sin(u * 6) * 0.3, 0.42, CARD.file + (i % 3), Math.min(1, u * 8, (1 - u) * 8) * (1 - ease((T - 1.8) / 0.5)));
  }
  if (i === 13) { const g = ease((T - 2.6) / 0.9); return card(0, Math.sin(t * 0.5) * 0.06, 0.4, 0, mix(2.2, 4, g), 0, clamp((T - 2.6) * 4), (1 - g) * -3.1 - 0.1); }
  return none(i);
};
/* Pass from one printed thing to another by turning it over. */
const turnTo = (a: Pose, b: Pose, m: number) => {
  const p = a.map((v, q) => mix(v, b[q], m));
  p[11] = m < 0.5 ? a[11] : b[11];
  if (a[11] !== b[11] && a[12] > 0.1 && b[12] > 0.1) p[4] += m * TAU;
  return p;
};
const small = (p: Pose, narrow: boolean, side: number, phone = 1.1) => {
  const s = narrow ? phone : 1;
  p[0] *= s * side; p[1] = p[1] * s; p[6] *= s; p[7] *= s;
  return p;
};
const cases: Form = (i, { t, exT, narrow, rtl }) => {
  const m = ease((exT - rnd(i, 9) * 0.15) / 0.55), b = act(i, exT, t);
  return small(m < 1 ? turnTo(act(i, 99, t), b, m) : b, narrow, rtl ? -1 : 1, 1.2);
};

/* The three steps, as the conversation they really are. */
const how: Form = (i, e) => (i ? none(i) : hero(0, e));

/* What stays: the system, the page that explains it, and a report every week. */
const keep: Form = (i, { t, narrow, rtl }) => {
  const f = Math.sin(t * 0.5) * 0.05;
  let p = none(i);
  if (i === 1) p = card(-0.5, -1 + f, 0.6, -0.03, 3.1, CARD.system, 1, 0.08);
  if (i === 2) p = card(1.75, -1.5 - f, 1, 0.1, 1.9, CARD.note, 1, -0.1);
  if (i === 4 || i === 8 || i === 12) {
    const u = (t * 0.13 + i / 12) % 1, g = ease(u / 0.55);
    p = card(-0.5 + g * 0.5, mix(-0.6, 2.1, g) + Math.max(0, u - 0.7) * 3, mix(0.2, -0.6, g), g * -0.05, 2.3, 0, clamp(u * 9) * clamp((1 - u) * 5));
  }
  return small(p, narrow, rtl ? -1 : 1);
};

/* The staircase that runs itself. */
const helix: Form = (i, { t, n }) => {
  const u = (i / n + t * 0.018) % 1, a = u * TAU * 3.2 + t * 0.08, r = 2.5 - 0.35 * Math.cos(u * TAU);
  return [Math.sin(a) * r, 3.7 - u * 7.4, Math.cos(a) * r - 0.6, -0.12, a, 0.09, 0.66, 0.83, 1, 0, 0, 0, clamp(u * 12) * clamp((1 - u) * 12)];
};

const press: Form = (i, e) => {
  const a = field(i, e);
  if (!e.pressed) return a;
  const k = ease((e.since - 0.9 - Math.hypot(a[0], a[1]) * 0.18) / 1.7);
  if (k <= 0) return a;
  const b = helix(i, e);
  if (i === 0) b[12] = 0; // the real StatViz page waits for its own scene
  b[4] = a[4] + Math.atan2(Math.sin(b[4] - a[4]), Math.cos(b[4] - a[4]));
  return k >= 1 ? b : a.map((v, q) => mix(v, b[q], k));
};

/* One real page, close enough to read. Everything else steps out of the way. */
const page: Form = (i, e) => {
  const { t, narrow } = e;
  if (i === 0) {
    const w = narrow ? 6.2 : 5.3;
    return [0, (narrow ? 0 : -0.35) + Math.sin(t * 0.4) * 0.05, 0.8, 0, -0.1 + Math.sin(t * 0.22) * 0.05, 0, w, w * 1.414, 1, 0, 0, 0, 1];
  }
  const p = helix(i, e);
  return [p[0] * 2.6, p[1] * 1.5, -16 + p[2], p[3], p[4], p[5], p[6], p[7], 1, 0, 0, 0, 0];
};

/* Finished pages rise off the sand and become birds. */
const lift: Form = (i, { t, n }) => {
  const u = (i / n + t * 0.02) % 1, b = ease((u - 0.22) / 0.2), s = rnd(i, 6) - 0.5;
  return [mix(-1.6, 6.5, u ** 1.3) + s * 1.6, -2.3 + Math.sin(u * 2.2) * 4.6 + s * 1.3, -1 + (rnd(i, 7) - 0.5) * 5 - u * 2,
    mix(Math.sin(t + i) * 0.7 - 0.5, -1.05, b), mix(Math.cos(t * 0.8 + i) * 0.8, 0.15, b), mix(s * 2, -1.35, b),
    mix(0.55, 0.85, b), mix(0.69, 0.5, b), 1, b, 0, 0, clamp(u * 9) * clamp((1 - u) * 7)];
};

/* The last Sunday. One window, one question. Answer it and it flies off with the rest. */
const birds: Form = (i, { t, gone, narrow }) => {
  if (i === 0) {
    const k = ease((gone - 1.7) / 1.3), away = Math.max(0, gone - 2.4), go = away * away * 0.55;
    const w = narrow ? 5.7 : 4.1, up = narrow ? 0 : 0.1;
    return [go * 1.5, up + Math.sin(t * 0.5) * 0.06 + go * 0.75, 0.6 - go * 1.2,
      mix(Math.sin(t * 0.35) * 0.04, -1.0, k), mix(-0.1 + Math.sin(t * 0.27) * 0.04, 0.15, k), mix(0, -1.25, k),
      mix(w, 2.6, k), mix(w * (narrow ? 1.25 / LETTER : 1.25), 1.6, k), 0, k, 0, 0, clamp((7 - go) * 0.6)];
  }
  const crowd = i % 9 === 0 ? 1 : i % 3 ? 0 : clamp((gone - 2.2 - rnd(i, 15) * 1.8) * 1.2);
  const d = rnd(i, 7), x = ((rnd(i, 6) + t * (0.012 + d * 0.012)) % 1) * 17 - 8.5;
  return [x, 0.1 + rnd(i, 8) * 3.3 + Math.sin(t * 0.5 + i) * 0.15 + x * 0.09, -10 + d * 8.5, -1.05, 0.15, -1.4 + Math.sin(t * 0.4 + i) * 0.08, 0.62 + d * 0.3, 0.38 + d * 0.16, 1, 1, 0, 0, crowd * clamp((8.5 - Math.abs(x)) * 1.2)];
};

/* What comes after: nobody presses anything. Files arrive, reports go out to everyone. */
const OUT = [[-1.75, 1.9], [0, 2.35], [1.75, 1.9]];
const grow: Form = (i, { t, narrow, rtl }) => {
  let p = none(i);
  if (i === 1) p = card(0, -0.85 + Math.sin(t * 0.5) * 0.05, 0.6, 0, 2.7, CARD.auto, 1, -0.06);
  if (i > 1 && i < 8) {
    const u = (t * 0.16 + (i - 2) / 6) % 1, g = ease(u), from = i % 2 ? 1 : -1;
    p = card(mix(from * 3, 0, g), mix(-2.3 + (i % 3) * 0.9, -0.75, g), mix(1.1, 0.3, g), from * (1 - g) * 0.25, mix(1.05, 0.7, g), CARD.file + (i % 3), Math.min(1, u * 7, (1 - u) * 7));
  }
  if (i > 7 && i < 14) {
    const u = (t * 0.12 + (i - 8) / 6) % 1, g = ease(u / 0.5), to = OUT[i % 3];
    p = card(to[0] * g, mix(-0.4, to[1], g) + Math.max(0, u - 0.6) * 1.2, mix(0.2, -0.5, g), -to[0] * g * 0.06, 1.5, 0, Math.min(1, u * 7, (1 - u) * 4));
  }
  return small(p, narrow, rtl ? -1 : 1);
};

const FORMS: Record<string, Form> = { hero, cases, how, keep, grow, field: press, page, lift, birds };

/* On a phone: how far each picture reaches below its middle, so the words can carry it on their edge. */
const REACH: Record<string, (e: Env) => number> = {
  hero: () => 3.7, how: () => 3.7, cases: () => 3.5, keep: () => 3.3, grow: () => 2.9, page: () => 4.5, lift: () => 2.6,
  field: (e) => (e.pressed ? mix(3.9, 3.4, ease((e.since - 0.9) / 1.7)) : 3.9),
  birds: (e) => mix(3, 1.4, ease((e.gone - 1.7) / 1.3)),
};

const SKY = `
uniform vec2 uRes; uniform float uDay, uDawn, uTime, uFloor; uniform vec2 uGlow;
float ridge(float x, float l){
  float a = sin(x*(1.7+l*.5)+l*2.4+uTime*.006*(l+1.)), b = sin(x*(3.9-l*.6)+l*5.1);
  return (.30-l*.095) + (1.-abs(a))*.10 - .04 + b*.012;
}
vec3 sky(vec2 p){
  float asp = uRes.x/uRes.y; vec2 q = vec2(p.x*asp, p.y);
  vec3 night = vec3(.066,.062,.058) + vec3(.045,.075,.052)*exp(-3.2*dot((p-uGlow)*vec2(asp,1.),(p-uGlow)*vec2(asp,1.)));
  vec3 day = vec3(.867,.851,.804);
  p.y = (p.y-uFloor)/(1.-uFloor); asp /= 1.-uFloor; q = vec2(p.x*asp, p.y);
  vec3 dawn = mix(vec3(.965,.80,.62), vec3(.80,.845,.82), smoothstep(.22,.9,p.y));
  vec2 sun = vec2(uGlow.x*asp, .47); float d = length(q-sun);
  dawn += vec3(.12,.07,.0)*exp(-d*2.6);
  dawn = mix(dawn, vec3(1.,.93,.79), smoothstep(.10,.066,d)*.85);
  for(float l=0.; l<3.; l++){
    float h = ridge(q.x,l), lean = q.x+max(0.,h-p.y)*(1.1-l*.2), slope = ridge(lean+.012,l)-ridge(lean,l);
    vec3 lit = mix(vec3(.88,.70,.52), vec3(.79,.61,.43), l*.5), shade = mix(vec3(.80,.63,.49), vec3(.67,.50,.36), l*.5);
    vec3 sand = mix(shade, lit, smoothstep(-.0022,.0018,slope));
    sand = mix(sand, vec3(.90,.76,.60), smoothstep(.0,.25,h-p.y)*.5);
    /* Morning haze: the farther the ridge, the more of it is air. */
    sand = mix(sand, vec3(.955,.82,.665), (.62-l*.24)*smoothstep(.30,.0,h-p.y));
    float soft = .006-l*.0022;
    dawn = mix(dawn, sand, smoothstep(soft,-soft,p.y-h));
  }
  return mix(night, mix(day, dawn, uDawn), uDay);
}`;

const SKY_VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., .9999, 1.); }`;
const SKY_FS = `#version 300 es
precision highp float; out vec4 o; ${SKY}
void main(){ vec3 c = sky(gl_FragCoord.xy/uRes); c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.; o = vec4(c,1.); }`;

const VS = `#version 300 es
layout(location=0) in vec2 q;
layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec4 c; layout(location=4) in vec3 d;
uniform float uTime, uDist, uAsp; uniform vec2 uShift, uLook;
out vec2 uv; out vec3 view; out vec4 vc; flat out vec3 vd; 
mat3 rx(float t){float s=sin(t),k=cos(t);return mat3(1,0,0,0,k,s,0,-s,k);}
mat3 ry(float t){float s=sin(t),k=cos(t);return mat3(k,0,-s,0,1,0,s,0,k);}
mat3 rz(float t){float s=sin(t),k=cos(t);return mat3(k,s,0,-s,k,0,0,0,1);}
float fold(vec2 p){
  float h=0.; vec2 e=p*2.3;
  for(int i=0;i<4;i++){ h += abs(fract(dot(e,vec2(.73,.41))+.13*float(i))-.5)-.25; e = mat2(.62,1.25,-1.25,.62)*e+.37; }
  return h;
}
void main(){
  uv = vec2(q.x+.5, .5-q.y); vc = c; vd = d;
  float w = b.w, h = d.z; vec3 p = vec3(q.x*w, q.y*h, 0.);
  /* Crumple: pulled in, folded sharp. */
  p.xy *= 1.-c.z*(.36+.2*fold(q.yx+3.)); p.z += c.z*(fold(q)*1.5+fold(q*1.7+8.)*.7)*w*.55 - c.z*dot(q,q)*w*.7;
  /* Bird: a span that tapers, swept back, beating. */
  float s = abs(q.x)*2., beat = sin(uTime*(5.+c.w*2.5)+c.w*40.)*.65+.2;
  vec3 f = vec3(q.x*w*(1.-.12*abs(beat)), (q.y*(1.-s*.88)*(s<.08?1.5:1.)-s*s*.35)*h, sin(s*1.5)*beat*w*.42);
  p = mix(p, f, c.y);
  /* A little paper softness. */
  p.z += (1.-c.y)*(1.-c.z)*sin(q.x*3.+uTime*.8+c.w*20.)*.02*w;
  p = ry(b.y)*rx(b.x)*rz(b.z)*p + a.xyz;
  p = rx(uLook.y)*ry(uLook.x)*p;
  p.z -= uDist; view = p;
  float F = 2.747;
  gl_Position = vec4(p.x*F/uAsp + uShift.x*-p.z, p.y*F + (uShift.y+a.w)*-p.z, (-p.z*1.002-.2), -p.z);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 uv; in vec3 view; in vec4 vc; flat in vec3 vd; out vec4 o;
uniform sampler2D uAtlas, uLive, uReal, uCards; uniform float uDist, uScrim; ${SKY}
void main(){
  float live = floor(vd.y*.1), fade = vd.y-live*10.;
  if(fade<.02) discard;
  vec2 t = clamp(uv,.004,.996); float col = floor(vc.w*3.999);
  vec2 dx = dFdx(uv), dy = dFdy(uv), k = vec2(.25,.5);
  vec3 chat = textureGrad(uAtlas, vec2((t.x+col)*.25, t.y*.5), dx*k, dy*k).rgb;
  if(live>.5) chat = texture(uLive, t).rgb;
  vec3 page = textureGrad(uAtlas, vec2((t.x+col)*.25, t.y*.5+.5), dx*k, dy*k).rgb;
  if(live>.5) page = texture(uReal, t).rgb;
  if(vd.x>.5){ float n = floor(vd.x+.5)-1.; page = textureGrad(uCards, (t+vec2(mod(n,4.),floor(n/4.)))*vec2(.25,1./3.), dx*vec2(.25,1./3.), dy*vec2(.25,1./3.)).rgb; }
  vec3 c = mix(chat, page, smoothstep(.35,.65,vc.x));
  c = mix(c, vec3(.93,.915,.87), max(vc.y, vc.z*(1.-smoothstep(.0,.25,vc.x))));
  vec3 n = normalize(cross(dFdx(view),dFdy(view))); if(n.z<0.) n=-n;
  float l = .52 + .5*max(0.,dot(n, normalize(vec3(-.45,.65,.62))));
  float paper = max(smoothstep(.35,.65,vc.x), max(vc.y,vc.z));
  l = mix(l, .95, min(1.,vc.z*1.35));
  if(live>.5) l = mix(l, .955, (1.-vc.y)*.8);
  c *= mix(1., l*1.04, paper);
  vec2 e = min(uv,1.-uv); vec2 fw = fwidth(uv)*1.3;
  float edge = 1.-min(smoothstep(0.,fw.x,e.x), smoothstep(0.,fw.y,e.y));
  c = mix(c, mix(vec3(.45,.47,.43), c*.62, paper), edge*.75*(1.-vc.y));
  vec2 p = gl_FragCoord.xy/uRes;
  float fog = smoothstep(uDist+2.5, uDist+24., -view.z);
  float scrim = abs(uScrim)*(1.-smoothstep(.41,.52,uScrim<0.?1.-p.x:p.x));
  o = vec4(mix(c, sky(p), max(fog, scrim)), fade);
}`;

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); return null; }
  const cache: Record<string, WebGLUniformLocation | null> = {};
  return { p, u: (n: string) => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n))) };
}

export function createWorld(canvas: HTMLCanvasElement, hooks: Hooks, lang: Lang): World | null {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!gl) return null;
  const sky = program(gl, SKY_VS, SKY_FS), sheet = program(gl, VS, FS);
  if (!sky || !sheet) return null;

  const scenes = [...document.querySelectorAll<HTMLElement>("[data-scene]")];
  const HOW = scenes.findIndex((e) => e.dataset.scene === "how");
  const PRESS = scenes.findIndex((e) => e.dataset.scene === "field");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const data = new Float32Array(SHEETS * STRIDE);
  const inst = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);

  /* A fine mesh for the one page we look at closely, a light one for the crowd. */
  const mesh = (nx: number, ny: number) => {
    const v: number[] = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const a = x / nx - 0.5, b = (x + 1) / nx - 0.5, c = y / ny - 0.5, d = (y + 1) / ny - 0.5;
      v.push(a, c, b, c, b, d, a, c, b, d, a, d);
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return { vao, count: v.length / 2 };
  };
  const bindInstances = (vao: WebGLVertexArrayObject | null, first: number) => {
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    [4, 4, 4, 3].forEach((size, k) => {
      gl.enableVertexAttribArray(k + 1);
      gl.vertexAttribPointer(k + 1, size, gl.FLOAT, false, STRIDE * 4, (first * STRIDE + k * 4) * 4);
      gl.vertexAttribDivisor(k + 1, 1);
    });
  };
  const fine = mesh(34, 42), light = mesh(8, 3), empty = gl.createVertexArray();
  bindInstances(fine.vao, 0);
  bindInstances(light.vao, 1);

  const live = document.createElement("canvas");
  live.width = CW; live.height = CH;
  const lc = live.getContext("2d")!;
  const tex = [0, 1, 2, 3].map(() => gl.createTexture());
  const upload = (unit: number, src: HTMLCanvasElement | HTMLImageElement) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex[unit]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  const font = getComputedStyle(document.body).fontFamily;
  const real = new Image();
  const print = () => { upload(0, drawAtlas(font, lang)); upload(3, drawCards(font, lang)); upload(2, real.width ? real : live); drawChat(lc, 6, font, lang); upload(1, live); };
  print();
  let alive = true;
  real.src = "/statviz/page.jpg";
  Promise.allSettled([document.fonts.ready, real.decode()]).then(() => {
    if (alive) { print(); printed = "stale"; if (still.matches) frame(performance.now()); }
  });

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  let W = 0, H = 0, narrow = false, raf = 0, last = 0, t = 3, at = -1, chatAt = 0;
  let exAt = 0, howAt = -1, step = 0;
  let printed = "", seen = false, morning = false, answeredAt = -1, reply = "", done = "";
  let pressedAt = -1, pressedWall = 0, nightWall = -1e9, rewinding = false, mx = 0, my = 0, lx = 0, ly = 0, wasY = scrollY;

  /* The canvas is as tall as the screen without browser bars. The gap above the words is measured with them. */
  let tall = 0, sharp = 1.75, slow = 0;
  const upright = matchMedia(UPRIGHT), probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
  document.body.append(probe);
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, sharp);
    W = canvas.clientWidth; H = canvas.clientHeight; narrow = upright.matches;
    tall = probe.offsetHeight || H;
    const w = Math.round(W * d), h = Math.round(H * d);
    /* Phone browser bars come and go while scrolling. Only a real change may clear the picture. */
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, w, h);
  };
  /* A phone that cannot keep up gets fewer pixels, not fewer frames. */
  const pace = (ms: number) => {
    slow = ms > 40 && ms < 400 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 30 && sharp > 1) { sharp = sharp > 1.3 ? 1.25 : 1; slow = 0; size(); }
  };

  /* Phone: a picture floats mid-screen, then rides up on the top edge of its words. */
  const tops: number[] = [], ends: number[] = [];
  const float = (k: number, half: number) => {
    const edge = 40, rest = Math.max(tall * 0.5, k ? ends[k - 1] + edge + half : 0);
    return Math.min(rest, tops[k] - edge - half);
  };

  const where = () => {
    const line = innerHeight * 0.5;
    /* On narrow screens a scene belongs to the open gap above its words. */
    const mid = scenes.map((el, k) => {
      const r = el.getBoundingClientRect();
      if (!narrow) return r.top + r.height / 2;
      const w = el.firstElementChild!.getBoundingClientRect();
      tops[k] = w.top; ends[k] = w.bottom;
      return k ? w.top + innerHeight * 0.05 : r.top + r.height / 2;
    });
    if (line <= mid[0]) return 0;
    for (let k = 0; k < mid.length - 1; k++) if (line < mid[k + 1]) return k + (line - mid[k]) / (mid[k + 1] - mid[k]);
    return mid.length - 1;
  };

  const render = () => {
    const pressed = pressedAt >= 0, since = pressed ? (still.matches ? 99 : t - pressedAt) : -1;
    const n = SHEETS, gone = answeredAt < 0 ? 0 : still.matches ? 9 : t - answeredAt, env: Env = { t, n, since, pressed, gone, narrow, rtl: lang === "he", exT: still.matches ? 99 : t - exAt };
    const k = Math.min(Math.floor(at), scenes.length - 1), frac = at - k;
    const nameA = scenes[k].dataset.scene!, nameB = scenes[Math.min(k + 1, scenes.length - 1)].dataset.scene!;
    const A = FORMS[nameA], B = FORMS[nameB];
    const asp = W / H, side = lang === "he" ? -1 : 1, shiftX = narrow ? 0 : 0.42 * side;
    const dist = narrow ? Math.max(10, 20.5 / Math.max(asp * 2, 0.8)) : Math.max(10, 17.5 / asp);
    /* Where each picture is on the screen, from -1 at the bottom to 1 at the top. */
    const up = (j: number, name: string) => (narrow ? 1 - (2 * float(j, (REACH[name](env) * 2.747 / dist) * (H / 2))) / H : 0);
    const upA = up(k, nameA), upB = up(Math.min(k + 1, scenes.length - 1), nameB);
    /* Over the desert the words have nothing behind them, so the letter waits until they are gone. */
    const begin = nameA === "lift" ? 0.38 : 0.08;
    for (let i = 0; i < n; i++) {
      const m = nameA === nameB ? 0 : narrow ? ease((frac - begin - rnd(i, 9) * 0.12) / 0.24) : ease((frac - 0.22 - rnd(i, 9) * 0.2) / 0.34);
      let p = m < 1 ? A(i, env) : B(i, env);
      if (m > 0 && m < 1) {
        const b = B(i, env), arc = Math.sin(m * Math.PI);
        b[4] = p[4] + Math.atan2(Math.sin(b[4] - p[4]), Math.cos(b[4] - p[4]));
        p = turnTo(p, b, m);
        const swirl = nameA === "hero" ? 0 : arc;
        p[0] += swirl * (rnd(i, 10) - 0.5) * 2.4; p[1] += swirl * (rnd(i, 11) - 0.5) * 2; p[2] += swirl * (rnd(i, 12) - 0.3) * 2.6;
        p[3] += swirl * (rnd(i, 13) - 0.5) * 2; p[5] += swirl * (rnd(i, 14) - 0.5) * 2;
      }
      if (p[12] <= 0.002) p[6] = p[7] = 0; // nothing to draw
      data.set([p[0], p[1], p[2], mix(upA, upB, m), p[3], p[4], p[5], p[6], p[8], p[9], p[10], (i % 4 + 0.5) / 4, p[11], Math.min(p[12], 0.999) + (i === 0 ? 10 : 0), p[7]], i * STRIDE);
    }

    const dawnOf = (name: string) => (name === "lift" || name === "birds" ? 1 : 0);
    /* Real time, so the background keeps up with the text on a slow machine. */
    const day = pressed ? (still.matches ? 1 : ease((performance.now() - pressedWall) / 1300)) : still.matches ? 0 : 1 - ease((performance.now() - nightWall) / 1300), dawn = mix(dawnOf(nameA), dawnOf(nameB), narrow ? ease((frac - 0.38) / 0.3) : ease((frac - 0.25) / 0.4));
    const env2 = (P: NonNullable<typeof sky>) => {
      gl.useProgram(P.p);
      gl.uniform2f(P.u("uRes"), canvas.width, canvas.height);
      gl.uniform1f(P.u("uDay"), day); gl.uniform1f(P.u("uDawn"), dawn); gl.uniform1f(P.u("uTime"), t); gl.uniform1f(P.u("uFloor"), narrow ? 1 - (0.6 * tall) / H : 0);
      gl.uniform2f(P.u("uGlow"), 0.5 + shiftX / 2, 0.5 + mix(upA, upB, ease((frac - 0.08) / 0.34)) / 2);
    };
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    env2(sky);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    env2(sheet);
    gl.uniform1i(sheet.u("uAtlas"), 0); gl.uniform1i(sheet.u("uLive"), 1); gl.uniform1i(sheet.u("uReal"), 2); gl.uniform1i(sheet.u("uCards"), 3);
    gl.uniform1f(sheet.u("uDist"), dist); gl.uniform1f(sheet.u("uAsp"), asp);
    gl.uniform1f(sheet.u("uScrim"), narrow ? 0 : side);
    gl.uniform2f(sheet.u("uShift"), shiftX, 0);
    gl.uniform2f(sheet.u("uLook"), lx * 0.16, ly * 0.09);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * STRIDE);
    gl.bindVertexArray(fine.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, fine.count, 1);
    gl.bindVertexArray(light.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, light.count, n - 1);
  };

  /* Swap what the living window shows once its first conversation is far behind. */
    const sunday = () => {
    morning = at > scenes.length - 2.5;
    const state = morning ? "m" + seen + reply + (answeredAt >= 0 && (still.matches || t - answeredAt > 0.7) ? "!" : "") : "";
    if (state === printed) return;
    printed = state;
    if (morning) drawMorning(lc, reply, state.endsWith("!") ? done : "", seen, font, lang, narrow); else drawChat(lc, t, font, lang);
    upload(1, live);
  };

  const talk = (T: number) => {
    drawTalk(lc, T, font, lang); upload(1, live); printed = "talk";
    const now = talkStep(T, lang);
    if (now !== step) { step = now; hooks.step(now); }
  };

  function frame(now: number) {
    pace(now - last);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const target = where();
    if (rewinding && at < scenes.length - 2) { answeredAt = -1; reply = ""; seen = false; }
    if (pressedAt < 0 && !rewinding && target > PRESS + 0.5) hooks.pass();
    if (still.matches) { at = Math.round(target); if (at === HOW) talk(99); else sunday(); render(); return; }
    t += dt;
    at = at < 0 ? target : at + (target - at) * (1 - Math.exp(-dt * 6));
    /* On a phone there is no pointer. The paper leans with the scroll instead. */
    if (narrow) { my = dt > 0 ? Math.max(-2.2, Math.min(2.2, ((scrollY - wasY) / innerHeight / dt) * 1.1)) : 0; mx = Math.sin(t * 0.3) * 0.5; }
    wasY = scrollY;
    lx += (mx - lx) * dt * 3; ly += (my - ly) * dt * 3;
    /* The conversation starts when the visitor gets to it, and starts over if they come back. */
    if (Math.abs(at - HOW) < (narrow ? 0.62 : 0.45)) { if (howAt < 0) howAt = t; } else if (Math.abs(at - HOW) > 0.9) howAt = -1;
    if (Math.abs(at - HOW) < 1 && t - chatAt > 0.05) { chatAt = t; talk(howAt < 0 ? 0 : t - howAt); }
    if (at < 1 && t - chatAt > 0.07) { chatAt = t; drawChat(lc, t, font, lang); upload(1, live); }
    if (Math.abs(at - HOW) >= 1) sunday();
    render();
    raf = requestAnimationFrame(frame);
  }
  const start = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); };
  const poke = () => { if (still.matches) frame(performance.now()); };
  const onSize = () => { size(); poke(); };
  const onMove = (e: PointerEvent) => { if (e.pointerType === "mouse") { mx = (e.clientX / innerWidth) * 2 - 1; my = (e.clientY / innerHeight) * 2 - 1; } };

  size(); start();
  addEventListener("resize", onSize);
  addEventListener("scroll", poke, { passive: true });
  addEventListener("pointermove", onMove, { passive: true });
  still.addEventListener("change", start);

  return {
    press() { if (pressedAt < 0) { pressedAt = t; pressedWall = performance.now(); poke(); } },
    example() { exAt = t; poke(); },
    /* Back to the first night. The answered window comes back only once it is out of sight. */
    rewind(on) { rewinding = on; if (on) { pressedAt = -1; nightWall = performance.now(); } else { answeredAt = -1; reply = ""; seen = false; } poke(); },
    peek() { seen = true; poke(); },
    answer(text, last) { if (answeredAt < 0) { answeredAt = t; reply = text; done = last; poke(); } },
    destroy() {
      alive = false;
      probe.remove();
      cancelAnimationFrame(raf);
      removeEventListener("resize", onSize);
      removeEventListener("scroll", poke);
      removeEventListener("pointermove", onMove);
      still.removeEventListener("change", start);
    },
  };
}
