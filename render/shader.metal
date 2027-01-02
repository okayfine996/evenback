// A small path tracer for the Evenback studio. Distances in metres, +x is where the figure looks.
#include <metal_stdlib>
using namespace metal;
struct Prim { float4 a, b, side, k; };            // a.xyz r1 | b.xyz r2 | side.xyz squash | kind, bulge, round, material
struct Scene {
  float4 ro, right, up, fwd;                      // ro.w focal | right.w shiftX | up.w shiftY | fwd.w aperture
  float4 sun, sunCol, wall, room, sky, win;       // sun.w spread | wall: normal xz, distance, fillet | win: half width, half height, panes x, panes y
  float4 winPos, opt, opt2;                       // winPos.xyz, blind | desk, stool, phone, screen blur | focus distance, seed, prim count, frame
  float4 figLo, figHi;
  uint4 size;
};
struct Hit { float d; float m; };
constant float PI = 3.14159265;

static uint pcg(thread uint &s){ s = s*747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s)*277803737u; return (w >> 22u) ^ w; }
static float rnd(thread uint &s){ return float(pcg(s) >> 8)*(1./16777216.); }
static float h31(float3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y)*p.z); }
static float noise(float3 p){
  float3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  float4 a = float4(h31(i), h31(i + float3(1,0,0)), h31(i + float3(0,1,0)), h31(i + float3(1,1,0)));
  float4 b = float4(h31(i + float3(0,0,1)), h31(i + float3(1,0,1)), h31(i + float3(0,1,1)), h31(i + float3(1,1,1)));
  float4 c = mix(a, b, f.z); float2 d = mix(c.xy, c.zw, f.y); return mix(d.x, d.y, f.x);
}
static float box(float3 p, float3 b, float r){ float3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
static float cyl(float3 p, float r, float h, float e){ float2 q = float2(length(p.xz) - r, abs(p.y) - h) + e; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - e; }
static float cap(float3 p, float3 a, float3 b, float r1, float r2){ float3 pa = p - a, ba = b - a; float h = saturate(dot(pa, ba)/dot(ba, ba)); return length(pa - ba*h) - mix(r1, r2, h); }
// Rounded plate: thin in x, outline in the other two.
static float plate(float2 o, float h, float2 b, float t, float r, float e){ float2 q = abs(o) - b + r; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; float2 w = float2(d, abs(h) - t) + e; return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - e; }

static float prim(float3 p, constant Prim &c, thread float3 &l){
  if (c.k.x < .5) { l = p - c.a.xyz; return length(l) - c.a.w; }
  float3 ba = c.b.xyz - c.a.xyz; float L = length(ba); float3 u = ba/L, s = normalize(c.side.xyz - u*dot(c.side.xyz, u)), w = cross(u, s);
  float3 q = p - c.a.xyz;
  if (c.k.x < 1.5) {
    float h = dot(q, u), t = saturate(h/L), R = mix(c.a.w, c.b.w, t) + c.k.y*4.*t*(1. - t), e = c.k.z;
    float2 v = float2(dot(q, w), dot(q, s)); l = float3(v.x, h, v.y);
    float sq = c.side.w, rr = length(float2(v.x, v.y/sq));
    float g = rr > 1e-4 ? length(float2(v.x, v.y/(sq*sq)))/rr : 1.;
    float2 k = float2((rr - R)/max(g, .55) + e, abs(h - L*.5) - L*.5 + e);
    return (min(max(k.x, k.y), 0.) + length(max(k, 0.)) - e)*.86;
  }
  // Head: an egg along u, narrower at the chin, with a brow plane and a nose ridge facing w.
  q = p - (c.a.xyz + c.b.xyz)*.5; float3 v = float3(dot(q, w), dot(q, u), dot(q, s)); l = v;
  float H = L*.5, y = v.y/H, tp = 1. + .15*y - .05*y*y; float3 r = float3(c.a.w*tp, H, c.b.w*tp);
  float k0 = length(v/r), k1 = length(v/(r*r)); float d = k0*(k0 - 1.)/max(k1, 1e-4);
  float n = cap(v, float3(c.a.w*.90, H*.20, 0.), float3(c.a.w*1.04, -H*.24, 0.), .006, .015);
  float k = max(.030 - abs(d - n), 0.)/.030; d = min(d, n) - k*k*.030*.25;
  return d*.82;
}
static Hit figure(float3 p, constant Scene &S, constant Prim *P, thread float3 &l, thread float &id){
  Hit h = {1e5, 1.}; float3 q; int n = int(S.opt2.z);
  float3 b = max(max(S.figLo.xyz - p, p - S.figHi.xyz), 0.); float bd = length(b); if (bd > .12) return {bd + .02, 1.};
  for (int i = 0; i < n; i++) {
    // Skip anything that cannot be the closest.
    float3 m = (P[i].a.xyz + P[i].b.xyz)*.5; if (length(p - m) - P[i].k.w > h.d) continue;
    float d = prim(p, P[i], q); if (d < h.d) { h.d = d; h.m = P[i].side.w < 0. ? 5. : 1.; l = q; id = float(i); }
  }
  return h;
}
constant float3 DISP = float3(.98, 1.185, 0.);
static Hit props(float3 p, constant Scene &S){
  Hit r = {1e5, 0.}; float d;
  if (S.opt.y > .5) {
    float3 q = p - float3(.03, 0., 0.); float b = length(q - float3(0., .24, 0.)) - .36;
    if (b > .15) { r.d = b; } else {
      d = cyl(q - float3(0., .425, 0.), .190, .042, .034); if (d < r.d) r = {d, 6.};
      d = cyl(q - float3(0., .376, 0.), .150, .006, .003); d = min(d, cyl(q - float3(0., .2, 0.), .020, .18, .002)); d = min(d, cyl(q - float3(0., .009, 0.), .185, .007, .005));
      if (d < r.d) r = {d, 3.};
    }
  }
  if (S.opt.x > .5) {
    float b = box(p - float3(.92, .70, 0.), float3(.50, .80, .82), 0.);
    if (b > .15) { if (b < r.d) r = {b, 2.}; }
    else {
      d = plate(p.xz - float2(.86, 0.), p.y - .722, float2(.34, .72), .0125, .045, .004); if (d < r.d) r = {d, 2.};
      float3 q = float3(p.x - .86, p.y, abs(p.z));
      d = cap(q, float3(-.24, .01, .62), float3(-.20, .71, .56), .010, .015); d = min(d, cap(q, float3(.24, .01, .62), float3(.20, .71, .56), .010, .015));
      q = p - DISP; float m = plate(q.zy, q.x, float2(.365, .212), .009, .016, .003);
      m = min(m, box(q - float3(.045, -.27, 0.), float3(.006, .19, .075), .005)); m = min(m, box(q - float3(.005, -.446, 0.), float3(.085, .004, .085), .003));
      m = min(m, plate(p.xz - float2(.63, 0.), p.y - .741, float2(.058, .145), .0055, .012, .003));
      d = min(d, m); if (d < r.d) r = {d, (q.x < -.0078 && abs(q.y) < .205 && abs(q.z) < .358) ? 4. : 3.};
      // Keys sit just proud of the keyboard.
      float2 kq = p.xz - float2(.63, 0.); if (abs(kq.x) < .049 && abs(kq.y) < .136) { float2 c = float2(.0196, .0192); float2 kk = (fract(kq/c + .5) - .5)*c; d = box(float3(kk.x, p.y - .7478, kk.y), float3(.0082, .0016, .0080), .0012); if (d < r.d) r = {d, 5.}; }
      q = p - float3(.70, .735, -.36); d = max(cyl(q - float3(0., .045, 0.), .040, .045, .004), -cyl(q - float3(0., .056, 0.), .0355, .045, .004));
      float2 to = float2(length((q - float3(0., .046, -.046)).yz) - .024, q.x); d = min(d, max(length(to) - .0055, .034 - length(q.xz))); if (d < r.d) r = {d, 7.};
      d = cyl(q - float3(0., .070, 0.), .0355, .002, .0005); if (d < r.d) r = {d, 9.};
    }
  }
  if (S.opt.z > .5) {
    float3 q = (p - float3(.16, 1.00, -.86))*float3(1., 1., -1.); d = plate(q.xy, q.z, float2(.0375, .0775), .0041, .012, .002);
    d = min(d, plate(q.xy - float2(-.016, .054), q.z + .0045, float2(.0165, .0165), .0022, .008, .001)); float ph = d;
    float2 l1 = q.xy - float2(-.022, .061), l2 = q.xy - float2(-.010, .046); bool lens = q.z < -.006 && min(length(l1), length(l2)) < .0062;
    bool glass = q.z > .0035 && all(abs(q.xy) < float2(.0348, .0748));
    if (ph < r.d) r = {ph, (lens || glass) ? 8. : 3.};
    d = cap(q, float3(0., -.085, .0), float3(0., -1.0, .0), .0055, .0055); d = min(d, box(q - float3(0., -.083, .0), float3(.022, .010, .011), .003));
    d = min(d, cyl(q - float3(0., -1.008, 0.), .10, .010, .004)); if (d < r.d) r = {d, 3.};
  }
  return r;
}
static Hit map(float3 p, constant Scene &S, constant Prim *P){ float3 l; float id; Hit a = figure(p, S, P, l, id), b = props(p, S); return a.d < b.d ? a : b; }
static float3 nrm(float3 p, constant Scene &S, constant Prim *P){
  const float2 e = float2(1., -1.)*.00035;
  return normalize(e.xyy*map(p + e.xyy, S, P).d + e.yyx*map(p + e.yyx, S, P).d + e.yxy*map(p + e.yxy, S, P).d + e.xxx*map(p + e.xxx, S, P).d);
}
// Floor and wall joined by a curve, like a photo studio. The wall is a plane with normal (wall.x, wall.y) in xz.
static float cove(float3 ro, float3 rd, constant Scene &S, thread float3 &n){
  float2 w = S.wall.xy; float D = S.wall.z, R = S.wall.w; float best = 1e5;
  float a = dot(ro.xz, w) + D, da = dot(rd.xz, w);
  if (rd.y < 0.) { float t = -ro.y/rd.y; if (t > 0. && a + da*t > R) { best = t; n = float3(0., 1., 0.); } }
  if (da < 0.) { float t = -a/da; if (t > 0. && ro.y + rd.y*t > R && t < best) { best = t; n = float3(w.x, 0., w.y); } }
  float2 o = float2(a - R, ro.y - R), d = float2(da, rd.y); float A = dot(d, d), B = dot(o, d), C = dot(o, o) - R*R, q = B*B - A*C;
  if (q > 0.) { float t = (-B + sqrt(q))/A; float2 h = o + d*t; if (t > 1e-3 && h.x < 0. && h.y < 0. && t < best) { best = t; float2 m = -h/R; n = normalize(float3(w.x*m.x, m.y, w.y*m.x)); } }
  return best;
}
static bool march(float3 ro, float3 rd, float tmax, constant Scene &S, constant Prim *P, thread float &t){
  float3 lo = float3(-.62, -.01, -1.0), hi = float3(1.42, 2.25, .86), a = (lo - ro)/rd, b = (hi - ro)/rd, mn = min(a, b), mx = max(a, b);
  t = max(max(mn.x, max(mn.y, mn.z)), .0015); float e = min(min(mx.x, min(mx.y, mx.z)), tmax);
  for (int i = 0; i < 150 && t < e; i++) { float d = map(ro + rd*t, S, P).d; if (d < .00022 + t*.00006) return true; t += d; }
  return false;
}
static float3 cone(float3 d, float spread, thread uint &s){ float3 u = normalize(cross(d, float3(.3, 1., .1))), v = cross(d, u); float r = sqrt(rnd(s))*spread, a = rnd(s)*2.*PI; return normalize(d + (u*cos(a) + v*sin(a))*r); }
static float3 hemi(float3 n, thread uint &s){ float z = 1. - 2.*rnd(s), a = rnd(s)*2.*PI, r = sqrt(max(0., 1. - z*z)); return normalize(n + float3(r*cos(a), r*sin(a), z)*.999); }
// Sun through a paned window: where the ray to the sun crosses the window decides what gets through.
static float window(float3 p, float3 d, constant Scene &S){
  if (S.win.x <= 0.) return 1.;
  float3 n = S.sun.xyz; float t = dot(S.winPos.xyz - p, n)/max(dot(d, n), .01); if (t < 0.) return 0.;
  float3 q = p + d*t - S.winPos.xyz, u = normalize(cross(float3(0., 1., 0.), n)), v = cross(n, u); float2 k = float2(dot(q, u), dot(q, v))/S.win.xy;
  if (any(abs(k) > 1.)) return 0.;
  float2 f = abs(fract((k*.5 + .5)*S.win.zw) - .5)*2., bar = 1. - .060/(S.win.xy/S.win.zw);
  return f.x < bar.x && f.y < bar.y ? 1. : 0.;
}
static float3 sky(float3 d, constant Scene &S){
  float3 c = S.sky.xyz*(.62 + .38*d.y);
  // A tall, soft window on the sun's side and a weak fill opposite give the wood its shape.
  float3 w = normalize(float3(S.sun.x, .35, S.sun.z)); float k = smoothstep(.55, .95, dot(d, w)); c += S.sky.w*k*float3(1., .985, .96);
  return c;
}
static float3 wood(float3 l, float id, thread float &rough){
  float s = fract(id*.618)*7.; float3 q = l*float3(1., .16, 1.) + float3(.035 + .01*s, s, .05 - .012*s);
  float wob = noise(q*26.)*.014 + noise(q*9. + 4.)*.03; float r = length(q.xz) + wob;
  float ring = fract(r*64. + s); ring = smoothstep(0., .75, ring)*smoothstep(1., .86, ring);
  float fib = noise(float3(l.x*900., l.y*22., l.z*900.) + s), fleck = smoothstep(.72, .9, noise(float3(l.x*420., l.y*60., l.z*420.)));
  float3 c = mix(float3(.66, .395, .185), float3(.45, .235, .10), ring*.44); c *= .93 + .11*fib; c *= 1. - .13*fleck; c *= .94 + .12*fract(id*.37);
  rough = .30 + .12*fib; return c;
}
struct Mat { float3 alb; float rough, spec, metal; float3 emit; };

kernel void trace(texture2d<float, access::read_write> acc [[texture(0)]], texture2d<float, access::read_write> aux [[texture(1)]], texture2d<float, access::read_write> alb0 [[texture(2)]],
  texture2d<float> tex [[texture(3)]], constant Scene &S [[buffer(0)]], constant Prim *P [[buffer(1)]], constant uint &pass [[buffer(2)]], constant uint &y0 [[buffer(3)]], uint2 gid0 [[thread_position_in_grid]]){
  uint2 gid = gid0 + uint2(0, y0); if (gid.y >= S.size.y) return;
  constexpr sampler sm(filter::linear, mip_filter::linear, address::clamp_to_edge);
  uint s = (gid.x*1973u + gid.y*9277u + pass*26699u) | 1u; s ^= uint(S.opt2.y)*7919u; pcg(s); pcg(s);
  float2 j = float2(rnd(s) + rnd(s), rnd(s) + rnd(s)) - 1.; // tent filter
  float2 uv = (2.*(float2(gid) + .5 + j*.85) - float2(S.size.xy))/float(S.size.y); uv.y = -uv.y; uv -= float2(S.right.w, S.up.w);
  float3 rd = normalize(uv.x*S.right.xyz + uv.y*S.up.xyz + S.ro.w*S.fwd.xyz), ro = S.ro.xyz;
  float fd = S.opt2.x/dot(rd, S.fwd.xyz), a = rnd(s)*2.*PI, rr = sqrt(rnd(s))*S.fwd.w; float3 lens = (S.right.xyz*cos(a) + S.up.xyz*sin(a))*rr;
  float3 foc = ro + rd*fd; ro += lens; rd = normalize(foc - ro);
  float3 L = 0., T = 1., A0 = 1., N0 = 0.; float Z0 = 20.; 
  for (int b = 0; b < 5; b++) {
    float3 n; float tc = cove(ro, rd, S, n), t; bool hit = march(ro, rd, tc, S, P, t);
    if (!hit && tc > 1e4) { float3 c = sky(rd, S); L += T*(b == 0 ? c : min(c, 6.)); break; }
    float3 p; Mat m = {S.room.xyz, .6, .0, 0., 0.};
    if (!hit) { p = ro + rd*tc; t = tc; }
    else {
      p = ro + rd*t; n = nrm(p, S, P); float3 l; float id = 0.; Hit f = figure(p, S, P, l, id), g = props(p, S); float k = f.d < g.d ? f.m : g.m;
      if (k < 1.5) { m.alb = wood(l, id, m.rough); m.spec = .045; }
      else if (k < 2.5) m = {float3(.80, .825, .85), .28, .04, 0., 0.};
      else if (k < 3.5) m = {float3(.74, .76, .79), .24, 1., 1., 0.};
      else if (k < 4.5) { float3 q = p - DISP; float2 st = float2(q.z/.716 + .5, .5 - q.y/.41); float bl = S.opt.w; float3 c = 0.;
        if (bl < .004) c = tex.sample(sm, st, level(0.)).rgb; else { for (int i = 0; i < 12; i++) { float r1 = sqrt(rnd(s))*bl*.085, a1 = rnd(s)*2.*PI; c += tex.sample(sm, st + r1*float2(cos(a1), sin(a1)*1.75), level(bl*3.2)).rgb; } c /= 12.; c = mix(c, float3(.72, .78, .86), bl*.16); }
        m = {float3(.01), .12, .04, 0., c*1.45}; }
      else if (k < 5.5) m = {float3(.86, .865, .87), .16, .045, 0., 0.};
      else if (k < 6.5) { float we = noise(float3(p*520.)); m = {float3(.022, .105, .46)*(.78 + .44*we), .8, .02, 0., 0.}; n = normalize(n + .16*(float3(noise(p*700.), noise(p*700. + 9.), noise(p*700. + 21.)) - .5)); }
      else if (k < 7.5) m = {float3(.030, .135, .56), .14, .05, 0., 0.};
      else if (k < 8.5) m = {float3(.006, .008, .012), .05, .05, 0., 0.};
      else m = {float3(.055, .024, .010), .08, .04, 0., 0.};
    }
    if (dot(n, rd) > 0.) n = -n;
    bool scr = m.emit.x + m.emit.y + m.emit.z > 0.;
    if (b == 0) { A0 = scr ? m.emit + .02 : m.metal > .5 ? float3(1.) : max(m.alb, .10); N0 = n; Z0 = t; }
    L += T*m.emit;
    float nv = saturate(-dot(n, rd)), fr = pow(1. - nv, 5.); float F = m.metal > .5 ? 1. : m.spec > 0. ? m.spec + (1. - m.spec)*fr*(1. - m.rough*.7) : 0.;
    float3 o = p + n*.0012, sd = cone(S.sun.xyz, S.sun.w, s); float nl = dot(n, sd);
    if (nl > 0. && S.sunCol.x > 0.) {
      float w = window(p, sd, S); float ts; float3 nn;
      if (w > 0. && !march(o, sd, 1e4, S, P, ts) && cove(o, sd, S, nn) > 1e4) {
        float3 h = normalize(sd - rd); float al = m.rough*m.rough, nh = saturate(dot(n, h)), dd = nh*nh*(al*al - 1.) + 1., D = al*al/(PI*dd*dd), V = .25/max(mix(nl*nv, 1., al*.5), .05);
        float3 f = m.metal > .5 ? m.alb*D*V*nl : m.alb*nl*(1. - F) + F*min(D*V*nl, 12.);
        L += T*S.sunCol.xyz*min(f, 8.);
      }
    }
    float ps = m.metal > .5 ? 1. : F > 0. ? clamp(F, .12, .9) : 0.;
    if (rnd(s) < ps) { float3 r = reflect(rd, n); float al = m.rough*m.rough; rd = normalize(r + (hemi(float3(0.), s))*al*.9*sqrt(rnd(s))); if (dot(rd, n) <= 0.) rd = normalize(r); T *= (m.metal > .5 ? m.alb : float3(F))/ps; }
    else { rd = hemi(n, s); T *= m.alb*(1. - F)/(1. - ps); }
    ro = p + n*.0012;
    if (b > 1) { float q = max(T.x, max(T.y, T.z)); if (rnd(s) > q) break; T /= max(q, .05); }
  }
  L = min(L, 24.); if (any(isnan(L))) L = 0.;
  acc.write(acc.read(gid) + float4(L, 1.), gid); aux.write(aux.read(gid) + float4(N0, Z0), gid); alb0.write(alb0.read(gid) + float4(A0, 1.), gid);
}
kernel void demod(texture2d<float, access::read> acc [[texture(0)]], texture2d<float, access::read> aux [[texture(1)]], texture2d<float, access::read> alb [[texture(2)]], texture2d<float, access::write> out [[texture(3)]], texture2d<float, access::write> g [[texture(4)]], uint2 i [[thread_position_in_grid]]){
  float4 a = acc.read(i), b = alb.read(i); out.write(float4(a.rgb/a.w/max(b.rgb/b.w, .01), 1.), i); g.write(aux.read(i)/a.w, i);
}
// Edge-aware blur, steered by surface direction, distance and brightness.
kernel void atrous(texture2d<float, access::read> in [[texture(0)]], texture2d<float, access::write> out [[texture(1)]], texture2d<float, access::read> g [[texture(2)]], texture2d<float, access::read> alb [[texture(3)]], constant float2 &k [[buffer(0)]], uint2 i [[thread_position_in_grid]]){
  const float w[3] = {.375, .25, .0625}; int st = int(k.x); float4 c = in.read(i), gc = g.read(i); float3 ac = alb.read(i).rgb/alb.read(i).w; float3 sum = 0.; float W = 0.; int2 sz = int2(in.get_width(), in.get_height());
  float lc = dot(c.rgb, float3(.3, .5, .2));
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    int2 q = clamp(int2(i) + int2(x, y)*st, int2(0), sz - 1); float4 v = in.read(uint2(q)), gg = g.read(uint2(q)); float4 aa = alb.read(uint2(q));
    float dn = length(gg.xyz - gc.xyz), dz = abs(gg.w - gc.w)/max(gc.w, .1), dl = abs(dot(v.rgb, float3(.3, .5, .2)) - lc)/(lc + .15), da = length(aa.rgb/aa.w - ac);
    float e = w[abs(x)]*w[abs(y)]*exp(-dn*dn*60. - dz*dz*900. - dl*dl/(k.y*k.y) - da*da*6.); sum += v.rgb*e; W += e;
  }
  out.write(float4(sum/W, 1.), i);
}
static float3 tone(float3 x){ // Gentle shoulder that leaves midtones alone
  float3 a = x*.86; return select(a, .70 + .30*(1. - exp(-(a - .70)/.30)), a > .70);
}
kernel void finish(texture2d<float, access::read> in [[texture(0)]], texture2d<float, access::read> alb [[texture(1)]], texture2d<float, access::write> out [[texture(2)]], uint2 i [[thread_position_in_grid]]){
  float4 a = alb.read(i); float3 c = tone(in.read(i).rgb*max(a.rgb/a.w, .01));
  c = select(1.055*pow(c, 1./2.4) - .055, c*12.92, c < .0031308); float d = (h31(float3(float2(i), 1.)) - .5)/255.; out.write(float4(saturate(c + d), 1.), i);
}
