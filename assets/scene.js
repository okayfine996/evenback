// The Evenback figure: one ray-marched sculpture that the whole page shares.
// Raw WebGL2, no dependencies. site.js owns the state, this file draws it.

const FOCAL = 3.2;
const TARGET = [0.26, 0.86, 0];

const vert = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const frag = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes, uShift;
uniform vec3 uRo, uRight, uUp, uFwd;
uniform vec3 uPelvis, uMid, uChest, uHead, uShoulder, uElbow, uHand, uHip, uKnee, uFoot;
uniform float uBend, uDesk, uPhone, uBuds, uDim, uStool, uTime;
uniform sampler2D uScreen;

const float F = ${FOCAL.toFixed(2)};
#define sat(x) clamp(x, 0., 1.)

float smin(float a, float b, float k){ k *= 4.; float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h*h*k*.25; }
float dot2(vec3 v){ return dot(v, v); }
// Round cone between two points, after Inigo Quilez.
float cone(vec3 p, vec3 a, vec3 b, float r1, float r2){
  vec3 ba = b - a; float l2 = dot(ba, ba), rr = r1 - r2, a2 = l2 - rr*rr, il2 = 1./l2;
  vec3 pa = p - a; float y = dot(pa, ba), z = y - l2, x2 = dot2(pa*l2 - ba*y), y2 = y*y*l2, z2 = z*z*l2;
  float k = sign(rr)*rr*rr*x2;
  if (sign(z)*a2*z2 > k) return sqrt(x2 + z2)*il2 - r2;
  if (sign(y)*a2*y2 < k) return sqrt(x2 + y2)*il2 - r1;
  return (sqrt(x2*a2*il2) + y*rr)*il2 - r1;
}
float box(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }

float slab(vec2 a, float h, vec2 b, float th, float r){ vec2 q = abs(a) - b + r; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; vec2 w = vec2(d, abs(h) - th) + .005; return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - .005; }

float figure(vec3 p){
  vec3 q = vec3(p.xy, abs(p.z));
  vec3 t = vec3(q.xy, q.z*.74);
  float d = smin(cone(t, uPelvis, uMid, .134, .130), cone(t, uMid, uChest, .130, .128), .010);
  d = smin(d, cone(q, uChest, uShoulder, .105, .074), .05);
  float arm = smin(cone(q, uShoulder, uElbow, .070, .058), cone(q, uElbow, uHand, .058, .050), .003);
  q.z = sqrt(p.z*p.z + .0022); // no seam where the thighs meet
  float leg = smin(cone(q, uHip, uKnee, .110, .088), cone(q, uKnee, uFoot, .088, .070), .003);
  d = smin(d, leg, .024);
  return smin(d, arm, .006);
}
float headD(vec3 p){ return length((p - uHead)*vec3(1., .97, 1.03))*.985 - .182; }
float budD(vec3 p){
  vec3 q = vec3(p.xy, abs(p.z)) - uHead - vec3(.012, -.005, .176);
  return smin(length(q*vec3(1., 1., .8)) - .027, cone(q, vec3(.006, -.006, .016), vec3(.030, -.112, .020), .0135, .0115), .006);
}
vec3 dispP(vec3 p){ return p - vec3(1.06, 1.20 - (1. - uDesk)*1.9, 0.); }

// x: distance, y: material. 1 figure, 2 studio props, 3 metal, 4 screen, 5 buds
vec2 map(vec3 p){
  vec2 r = vec2(min(figure(p), headD(p)), 1.);
  if (uBuds > .01) { float b = budD(p) + (1. - uBuds)*.05; if (b < r.x) r = vec2(b, 5.); }
  if (uStool > .01) {
    vec3 s = p - vec3(-.01, .22 - (1. - uStool)*.62, 0.);
    vec2 c = vec2(length(s.xz) - .235, abs(s.y) - .215) + .045;
    float d = min(max(c.x, c.y), 0.) + length(max(c, 0.)) - .045;
    if (d < r.x) r = vec2(d, 2.);
  }
  if (uDesk > .01) {
    float off = (1. - uDesk)*1.9;
    float d = box(p - vec3(1.02, .79 - off, 0.), vec3(.42, .022, .80), .02);
    vec3 l = p - vec3(1.10, -off, 0.);
    d = min(d, cone(l, vec3(0., .02, 0.), vec3(0., .78, 0.), .045, .045));
    d = min(d, max(length(l.xz) - .30, abs(l.y - .014) - .012) - .006);
    if (d < r.x) r = vec2(d, 2.);
    vec3 q = dispP(p);
    float m = slab(q.zy, q.x, vec2(.47, .285), .014, .026);
    m = min(m, box(q - vec3(.05, -.30, 0.), vec3(.012, .11, .09), .01));
    m = min(m, box(q - vec3(.03, -.383, 0.), vec3(.10, .008, .11), .007));
    if (m < r.x) r = vec2(m, (q.x < -.012 && abs(q.y) < .273 && abs(q.z) < .458) ? 4. : 3.);
  }
  if (uPhone > .01) {
    vec3 q = p - vec3(.02, 1.02 - (1. - uPhone)*1.9, -.92);
    float d = slab(q.xy, q.z, vec2(.083, .172), .0095, .027);
    d = min(d, cone(q, vec3(0., -.17, 0.), vec3(0., -.99, 0.), .007, .007));
    d = min(d, box(q - vec3(0., -1.005, 0.), vec3(.12, .012, .12), .012));
    if (d < r.x) r = vec2(d, (q.z < -.008 && max(length(max(abs(q.xy) - vec2(.076, .165) + .021, 0.)) - .021, 0.) == 0.) ? 6. : 3.);
  }
  return r;
}
vec3 normal(vec3 p){
  vec2 e = vec2(1., -1.)*.0009;
  return normalize(e.xyy*map(p + e.xyy).x + e.yyx*map(p + e.yyx).x + e.yxy*map(p + e.yxy).x + e.xxx*map(p + e.xxx).x);
}
float shadow(vec3 ro, vec3 rd, float w){
  float res = 1., t = .03;
  for (int i = 0; i < 26; i++) {
    float h = map(ro + rd*t).x;
    res = min(res, h/(w*t));
    t += clamp(h, .025, .22);
    if (res < .004 || t > 2.6) break;
  }
  res = sat(res); return res*res*(3. - 2.*res);
}
float ao(vec3 p, vec3 n){
  float o = 0., s = 1.;
  for (int i = 1; i < 5; i++) { float h = .05*float(i); o += (h - map(p + n*h).x)*s; s *= .72; }
  return sat(1. - 2.1*o);
}
// The studio as the porcelain sees it: two softboxes, a strip light, cobalt walls.
vec3 studio(vec3 d, float rough){
  vec3 c = mix(vec3(.010, .045, .34), vec3(.06, .24, .95), smoothstep(-.7, .9, d.y));
  vec3 a = normalize(vec3(.55, .75, -.55)), u = normalize(cross(a, vec3(0, 1, 0))), v = cross(u, a);
  vec2 q = vec2(dot(d, u), dot(d, v))/max(dot(d, a), .001);
  float w = .05 + rough;
  float k = step(0., dot(d, a))*smoothstep(.55 + w, .55 - w, abs(q.x))*smoothstep(.36 + w, .36 - w, abs(q.y));
  c += k*vec3(5.2, 5.3, 5.5)*(.72 + .28*smoothstep(-.4, .4, q.y));
  vec3 b = normalize(vec3(-.9, .30, .35));
  float s = smoothstep(.90 - rough*.4, .99, dot(normalize(vec3(d.x, d.y*.32, d.z)), normalize(vec3(b.x, b.y*.32, b.z))));
  return c + s*vec3(1.6, 2.5, 4.4);
}
vec3 backdrop(vec2 uv){
  vec2 g = uv - uShift*vec2(1., .6) - vec2(0., .12);
  float glow = exp(-dot(g*vec2(.62, .8), g*vec2(.62, .8))*1.35);
  vec3 c = mix(vec3(.0045, .052, .47), vec3(.008, .088, .66), glow);
  vec3 night = vec3(.0018, .010, .100);
  c = mix(c, night, uDim);
  float l = dot(c, vec3(.25, .55, .2));
  return mix(c, vec3(l*.55, l*.95, l*1.9)*.62, uBend*.62);
}
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }

vec3 screenCol(vec3 q, float n){
  vec2 uv = vec2(q.z/.916 + .5, .5 - q.y/.546);
  // Same curve as the app: nothing below 0.3, then it follows the posture.
  float b = smoothstep(.16, 1., uBend);
  vec3 c = vec3(0.);
  for (int i = 0; i < 20; i++) {
    float fi = float(i), r = sqrt((fi + .5)/20.)*b*.075, a = fi*2.39996 + n*6.283*step(.01, b);
    c += textureLod(uScreen, uv + r*vec2(cos(a), sin(a)*1.65), b*4.6).rgb;
  }
  c = pow(c/20., vec3(2.2));
  return mix(c, vec3(.55, .62, .74), b*.10)*1.05;
}

vec3 shade(vec3 p, vec3 rd, float m, vec3 back, float n0){
  if (m == 4.) {
    vec3 c = screenCol(dispP(p), n0);
    float f = pow(1. - sat(-dot(rd, vec3(-1., 0., 0.))*-1.), 5.);
    return c + f*.05;
  }
  vec3 n = normal(p), key = normalize(vec3(.55, .78, -.52));
  float nv = sat(-dot(n, rd)), fr = pow(1. - nv, 5.);
  if (m == 6.) return vec3(.002, .006, .03) + studio(reflect(rd, n), .08)*(.04 + .5*fr);
  float occ = ao(p, n), sh = shadow(p + n*.006, key, .17);
  float nl = dot(n, key);
  vec3 alb = vec3(.93, .93, .925); float gloss = .62, rough = .035;
  if (m == 2.) { alb = vec3(.030, .135, .74); gloss = .10; rough = .5; }
  if (m == 3.) { alb = vec3(.50, .54, .62); gloss = .5; rough = .22; }
  // Wrapped light, with the shadow side picking up blue from the room.
  float wrap = sat((nl + .22)/1.22); wrap *= wrap*(1.25 - .25*wrap);
  vec3 col = alb*wrap*mix(.06, 1., sh)*vec3(1.06, 1.0, .94)*1.42;
  col += alb*mix(vec3(.008, .075, .62), vec3(.09, .27, .86), n.y*.5 + .5)*occ*.62;
  col += alb*vec3(.02, .10, .55)*sat(-n.y)*occ*.5;
  col += alb*vec3(.10, .28, .85)*pow(sat(dot(n, normalize(vec3(-.9, .28, .40)))), 2.)*occ*.75;
  // Light from the display falls on whoever sits in front of it.
  if (uDesk > .01) { vec3 l = vec3(1.02, 1.2, 0.) - p; col += alb*vec3(.55, .72, 1.)*sat(dot(n, normalize(l)))/(1. + dot(l, l)*5.)*uDesk*.55; }
  col += studio(reflect(rd, n), rough)*(.048 + gloss*fr)*mix(.2, 1., occ)*mix(.35, 1., sh)*1.1;
  col *= mix(1., .55, uDim);
  return col;
}

vec2 hitBox(vec3 ro, vec3 rd, vec3 lo, vec3 hi){
  vec3 a = (lo - ro)/rd, b = (hi - ro)/rd, n = min(a, b), f = max(a, b);
  return vec2(max(max(n.x, n.y), n.z), min(min(f.x, f.y), f.z));
}

void main(){
  vec2 uv = (2.*gl_FragCoord.xy - uRes)/uRes.y, sv = uv - uShift;
  vec3 rd = normalize(sv.x*uRight + sv.y*uUp + F*uFwd), ro = uRo;
  float px = 2./(uRes.y*F), n0 = hash(gl_FragCoord.xy);
  vec3 back = backdrop(uv), col = back;

  float tf = rd.y < -.0001 ? -ro.y/rd.y : 1e5;
  if (tf < 1e4) {
    vec3 p = ro + rd*tf;
    float r = length(p.xz - vec2(.35, 0.));
    float near = smoothstep(2.3, .2, r);
    if (near > .001) {
      vec3 key = normalize(vec3(.55, .78, -.52));
      float sh = shadow(p + vec3(0., .003, 0.), key, .24), o = ao(p, vec3(0., 1., 0.));
      float k = mix(1., mix(.34, 1., sh)*mix(.45, 1., o), near);
      vec3 lit = back*(1. + .18*near*near);
      col = lit*k;
      // Polished floor: a faint, fading reflection.
      vec3 rr = normalize(reflect(rd, vec3(0., 1., 0.)) + (vec3(n0, hash(gl_FragCoord.yx + 7.), hash(gl_FragCoord.xy + 31.)) - .5)*vec3(.16, .04, .16)); float t = .02; bool hit = false;
      if (r < 1.5) {
        for (int i = 0; i < 30; i++) { float h = map(p + rr*t).x; if (h < .004) { hit = true; break; } t += h; if (t > 1.1) break; }
        if (hit) col += vec3(.10, .17, .38)*exp(-t*6.5)*.95*(.3 + pow(1. - sat(rr.y), 3.))*mix(1., .4, uDim);
      }
    }
  }

  vec2 b = hitBox(ro, rd, vec3(-.55, -.02, -1.08), vec3(1.5, 2.55, .86));
  if (b.y > max(b.x, 0.)) {
    float t = max(b.x, 0.), end = min(b.y, tf), best = 1e5, bt = t; vec2 h;
    bool hit = false;
    for (int i = 0; i < 90; i++) {
      h = map(ro + rd*t); float e = h.x/(px*t);
      if (e < best) { best = e; bt = t; }
      if (e < .35) { hit = true; break; }
      t += h.x*.96; if (t > end) break;
    }
    float a = hit ? 1. : sat(1.25 - best);
    if (a > 0. && bt < end) { vec3 p = ro + rd*bt; col = mix(col, shade(p, rd, map(p).y, back, n0), a); }
  }
  col = min((1. - exp(-col*1.28))*1.055, 1.);
  col = pow(col, vec3(1./2.2));
  outColor = vec4(col + (n0 - .5)/200., 1.);
}`;

// What the figure is looking at: a plain document, drawn once.
function screenTexture(copy) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1220;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 900, 1220);
  sky.addColorStop(0, '#7cc4ff'); sky.addColorStop(.55, '#2f7bf6'); sky.addColorStop(1, '#0b3ecb');
  g.fillStyle = sky; g.fillRect(0, 0, 2048, 1220);
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, 2048, 46);
  const font = (w, s) => `${w} ${s}px -apple-system, system-ui, sans-serif`;
  g.shadowColor = 'rgba(0,20,90,.45)'; g.shadowBlur = 70; g.shadowOffsetY = 30;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(330, 130, 1390, 1180, 30); g.fill();
  g.shadowColor = 'transparent';
  ['#ff5f57', '#febc2e', '#28c840'].forEach((f, i) => { g.fillStyle = f; g.beginPath(); g.arc(384 + i * 42, 184, 13, 0, 7); g.fill(); });
  g.fillStyle = '#10204a'; g.font = font(700, 84); g.fillText(copy[0], 440, 350);
  g.fillStyle = '#3b4868'; g.font = font(400, 45);
  // Wrap to the page: by word, or by character where words have no spaces.
  let y = 460; const cjk = /^(ja|zh)/.test(document.documentElement.lang);
  for (const l of copy.slice(1)) {
    let line = '';
    for (const w of cjk ? l : l.split(/(?<= )/)) {
      if (g.measureText(line + w).width > 1180 && !/[，。、：？]/.test(w)) { g.fillText(line, 440, y); y += 74; line = ''; }
      line += w;
    }
    g.fillText(line, 440, y); y += l ? 74 : 40;
  }
  return c;
}

const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, s) => a.map(v => v * s), dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
const norm = a => mul(a, 1 / (Math.hypot(...a) || 1));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Two-bone reach: where the elbow goes when shoulder and hand are known.
function bendJoint(a, b, l1, l2, pole) {
  const d = sub(b, a), len = Math.min(Math.hypot(...d), (l1 + l2) * .999), u = norm(d);
  const x = (l1*l1 - l2*l2 + len*len) / (2*len), h = Math.sqrt(Math.max(l1*l1 - x*x, 0));
  const side = norm(sub(pole, mul(u, dot(pole, u))));
  return [add(add(a, mul(u, x)), mul(side, h)), add(a, mul(u, len))];
}

/** Body joints for a posture. Forward is +x, up is +y; the far side mirrors in z. */
export function pose({ bend: b, stand: s, reach, desk, breath = 0 }) {
  const up = .40 * s, fx = .20 * s;
  const at = (x, y, z = 0) => [x + fx, y + up, z];
  const pelvis = at(0, .595), mid = at(-.035 - .078*b, .87 - .055*b + breath*.3);
  const chest = at(.0 + .10*b, 1.115 - .095*b + breath), head = at(.055 + .285*b, 1.482 - .215*b + breath*1.2);
  const shoulder = [chest[0] + .015 + .03*b, chest[1] + .005 - .01*b + .055*reach, .215 - .012*b - .01*reach];
  const hip = [pelvis[0] + .02, pelvis[1] - .015, .105];
  const knee = mix([.485, .575, .115], [.235, .52, .105], s), foot = mix([.485, .078, .115], [.20, .078, .105], s);
  const lap = at(.350 + .06*b, .738 + .01*b, .190), rest = [shoulder[0] + .03, shoulder[1] - .555, .262], type = [.70, .875, .16];
  const top = [shoulder[0] + .02, shoulder[1] + .52, .40];
  let want = mix(mix(lap, type, desk*(1 - s)), rest, s);
  const out = [shoulder[0] + .18, shoulder[1] + .1, .62];
  want = reach < .5 ? mix(want, out, reach*2) : mix(out, top, reach*2 - 1);
  const [elbow, hand] = bendJoint(shoulder, want, .295, .285, [-.55, -1 + reach*1.1, .62 - .4*s + reach*(.6 + .4*s)]);
  return { pelvis, mid, chest, head, shoulder, elbow, hand, hip, knee, foot };
}

export function createScene(canvas, screenCopy) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  const fs = sh(gl.FRAGMENT_SHADER, frag);
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert)); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, screenTexture(screenCopy));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const cache = {}, u = n => cache[n] ??= gl.getUniformLocation(prog, n);

  let cam = null;
  return {
    resize(scale) {
      const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    },
    draw(s, joints) {
      const tgt = [TARGET[0] + s.tx, TARGET[1] + s.ty, 0], cp = Math.cos(s.pitch);
      const ro = add(tgt, mul([cp*Math.sin(s.yaw), Math.sin(s.pitch), cp*Math.cos(s.yaw)], s.dist));
      const fwd = norm(sub(tgt, ro)), right = norm(cross(fwd, [0, 1, 0])), upv = cross(right, fwd);
      cam = { ro, fwd, right, up: upv, sx: s.sx, sy: s.sy };
      gl.uniform2f(u('uRes'), canvas.width, canvas.height); gl.uniform2f(u('uShift'), s.sx, s.sy);
      gl.uniform3fv(u('uRo'), ro); gl.uniform3fv(u('uRight'), right); gl.uniform3fv(u('uUp'), upv); gl.uniform3fv(u('uFwd'), fwd);
      for (const k in joints) gl.uniform3fv(u('u' + k[0].toUpperCase() + k.slice(1)), joints[k]);
      for (const k of ['bend', 'desk', 'phone', 'buds', 'dim', 'stool']) gl.uniform1f(u('u' + k[0].toUpperCase() + k.slice(1)), s[k]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    /** World point to CSS pixels inside the canvas. */
    project(p) {
      const v = sub(p, cam.ro), z = dot(v, cam.fwd), h = canvas.clientHeight / 2;
      return [canvas.clientWidth/2 + (dot(v, cam.right)*FOCAL/z + cam.sx)*h, h - (dot(v, cam.up)*FOCAL/z + cam.sy)*h];
    },
  };
}
