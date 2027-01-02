// Renders the studio images for the site. Usage: swiftc -O render.swift -o render && ./render shots.json outdir [name-filter]
import Foundation
import Metal
import MetalKit
import CoreGraphics
import ImageIO
typealias V3 = SIMD3<Float>; typealias V4 = SIMD4<Float>
struct Prim { var a, b, side, k: V4 }
struct Scene { var ro = V4(), right = V4(), up = V4(), fwd = V4(), sun = V4(), sunCol = V4(), wall = V4(), room = V4(), sky = V4(), win = V4(), winPos = V4(), opt = V4(), opt2 = V4(), lo = V4(), hi = V4(); var size = SIMD4<UInt32>() }
func mix(_ a: V3, _ b: V3, _ t: Float) -> V3 { a + (b - a) * t }
func mix(_ a: Float, _ b: Float, _ t: Float) -> Float { a + (b - a) * t }
func norm(_ a: V3) -> V3 { simd_normalize(a) }
func ik(_ a: V3, _ b: V3, _ l1: Float, _ l2: Float, _ pole: V3) -> (V3, V3) {
  let d = b - a, len = min(simd_length(d), (l1 + l2) * 0.998), u = norm(d), x = (l1*l1 - l2*l2 + len*len) / (2*len), h = max(l1*l1 - x*x, 0).squareRoot()
  return (a + u*x + norm(pole - u*simd_dot(pole, u))*h, a + u*len)
}
func rot(_ v: V3, _ axis: V3, _ a: Float) -> V3 { simd_quatf(angle: a, axis: axis).act(v) }

/// bend: slouch 0...1, stand 0...1, reach 0...1, lookYaw/lookPitch in degrees, desk: hands on the keyboard.
func figure(_ g: (String) -> Float) -> [Prim] {
  var P: [Prim] = []
  func add(_ kind: Float, _ a: V3, _ r1: Float, _ b: V3, _ r2: Float, side: V3 = V3(0,0,1), squash: Float = 1, bulge: Float = 0, round: Float = 0.01) {
    let bound = simd_length(b - a)/2 + max(r1, r2)*max(abs(squash), 1) + bulge + 0.03
    P.append(Prim(a: V4(a, r1), b: V4(b, r2), side: V4(side, squash), k: V4(kind, bulge, round, bound)))
  }
  func ball(_ c: V3, _ r: Float) { add(0, c, r, c, r) }
  let b = g("bend"), s = g("stand"), reach = g("reach"), desk = g("desk") * (1 - s), z = V3(0,0,1)
  let P0 = mix(V3(0.050, 0.560, 0), V3(0.345, 0.945, 0), s) + V3(0, 0, 0)
  let arc = sin(s * .pi)
  let lean = arc * 0.10
  let waist = P0 + V3(-0.012 - 0.050*b + lean*0.5, 0.150 - 0.012*b, 0)
  let neck = P0 + V3(0.000 + 0.205*b + lean*2.2, 0.490 - 0.085*b - lean*0.35, 0)
  let up = norm(neck - waist), fwd = V3(up.y, -up.x, 0)
  // Pelvis, waist ball, rib cage
  let pu = norm(waist - P0)
  add(1, P0 - pu*0.088, 0.092, P0 + pu*0.080, 0.088, squash: 1.52, bulge: 0.012, round: 0.050)
  ball(waist - pu*0.006, 0.083)
  add(1, waist + up*0.046, 0.072, neck - up*0.022, 0.082, squash: 1.74, bulge: 0.020, round: 0.050)
  // Neck and head. The head stays level with the screen while the back rounds.
  var hu = norm(mix(up, V3(0,1,0), 0.55 + 0.25*b)); let yaw = g("lookYaw") * .pi/180, pitch = g("lookPitch") * .pi/180
  let headBase = neck + norm(up + V3(0.10 + 0.9*b, 0, 0))*(0.012 + 0.036*b)
  hu = rot(hu, z, pitch); var hs = V3(0,0,1); hu = rot(hu, V3(0,1,0), yaw); hs = rot(hs, V3(0,1,0), yaw)
  let nz = rot(V3(0,0,1), V3(1,0,0), g("tilt") * .pi/180); hu = rot(hu, V3(1,0,0), g("tilt") * .pi/180); hs = norm(hs + nz - V3(0,0,1))
  add(1, neck - up*0.030, 0.040, headBase + hu*0.020, 0.036, round: 0.008)
  let hf = simd_cross(hu, hs), chin = headBase + hu*0.018 + hf*0.016
  add(2, chin, 0.099, chin + hu*0.240, 0.084, side: hs)
  let headMid = chin + hu*0.120
  for m: Float in [1, -1] {
    let side = V3(0, 0, m)
    // Legs
    let hip = P0 + V3(0.020, -0.030, 0.088*m), ankle = mix(V3(0.430, 0.085, 0.100*m), V3(0.345, 0.085, 0.090*m), s)
    let (knee, an) = ik(hip, ankle, 0.420, 0.425, V3(1, 0.35, 0))
    ball(hip, 0.066)
    let tu = norm(knee - hip), su = norm(an - knee)
    add(1, hip + tu*0.040, 0.066, knee - tu*0.040, 0.046, bulge: 0.008, round: 0.018); ball(knee, 0.044)
    add(1, knee + su*0.038, 0.046, an - su*0.030, 0.029, bulge: 0.010, round: 0.014); ball(an, 0.028)
    add(1, an + V3(-0.055, -0.052, 0), 0.032, an + V3(0.165, -0.060, 0.012*m), 0.024, side: side, squash: 1.35, bulge: 0.006, round: 0.022)
    // Arms
    let sh = neck - up*0.070 + fwd*(0.004 + 0.030*b) + V3(0, 0.045*reach, (0.196 - 0.012*b)*m)
    let lap = P0 + V3(0.315 + 0.02*b, 0.118, 0.105*m), keys = V3(0.470, 0.786, 0.095*m), rest = sh + V3(0.045, -0.520, 0.050*m)
    let out = sh + V3(0.16, 0.10, 0.48*m), top = sh + V3(0.02, 0.52, 0.085*m)
    var want = mix(mix(lap, keys, desk), rest, s)
    want = reach < 0.5 ? mix(want, out, reach*2) : mix(out, top, reach*2 - 1)
    let pole = simd_length(V3(0,0,0)) + 0 == 0 ? norm(mix(V3(-0.55, -1, 0.42*m), V3(-0.2, 0.15, 1.0*m), min(reach*1.3, 1))) : V3(0,1,0)
    let (el, wr) = ik(sh, want, 0.275, 0.255, pole); let au = norm(el - sh), fu = norm(wr - el)
    ball(sh, 0.050)
    add(1, sh + au*0.030, 0.045, el - au*0.030, 0.034, bulge: 0.006, round: 0.014); ball(el, 0.033)
    add(1, el + fu*0.028, 0.034, wr - fu*0.022, 0.022, bulge: 0.007, round: 0.010); ball(wr, 0.021)
    var hd = mix(mix(norm(V3(1, -0.28, -0.12*m)), norm(V3(1, -0.16, -0.03*m)), desk), norm(V3(0.10, -1, 0)), s); hd = norm(mix(hd, fu, min(reach*2, 1)))
    let hs = mix(z, V3(1,0,0), s * (1 - min(reach*2, 1)) * 0.85)
    add(1, wr + hd*0.012, 0.014, wr + hd*0.160, 0.008, side: hs, squash: 2.2, bulge: 0.007, round: 0.007)
    let th = norm(hd + hs * (-0.75*m) * (s > 0.5 && reach < 0.3 ? -1*m : 1))
    add(1, wr + hd*0.030 + hs*(-0.018*m), 0.010, wr + hd*0.030 + th*0.075, 0.007, round: 0.006)
    if g("buds") > 0.5 {
      let e = headMid + hs * 0 + simd_cross(hu, hf) * 0 - hu*0.012 + hf*0.004, ear = e + (m > 0 ? 1 : -1) * norm(hsOf(hu, hf)) * 0.088
      let o = norm(hsOf(hu, hf)) * m
      P.append(Prim(a: V4(ear, 0.0145), b: V4(ear, 0.0145), side: V4(0,0,1,-1), k: V4(0, 0, 0, 0.05)))
      let s0 = ear + o*0.006 + hf*0.004, s1 = s0 - hu*0.043 + hf*0.006
      P.append(Prim(a: V4(s0, 0.0062), b: V4(s1, 0.0056), side: V4(0,0,1,-1), k: V4(1, 0, 0.0052, 0.05)))
    }
  }
  return P
}
func hsOf(_ u: V3, _ f: V3) -> V3 { simd_cross(f, u) }

/// What the display shows: a wallpaper and a document, without words so it suits every language.
func screenImage() -> CGImage {
  let W = 2048, H = 1172, cs = CGColorSpace(name: CGColorSpace.sRGB)!
  let c = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  func col(_ h: Int, _ a: CGFloat = 1) -> CGColor { CGColor(srgbRed: CGFloat(h >> 16 & 255)/255, green: CGFloat(h >> 8 & 255)/255, blue: CGFloat(h & 255)/255, alpha: a) }
  c.translateBy(x: 0, y: CGFloat(H)); c.scaleBy(x: 1, y: -1)
  let gr = CGGradient(colorsSpace: cs, colors: [col(0x8fd0ff), col(0x2b86ff), col(0x0a3fc4)] as CFArray, locations: [0, 0.55, 1])!
  c.drawLinearGradient(gr, start: .zero, end: CGPoint(x: 1100, y: H), options: [.drawsAfterEndLocation])
  c.setFillColor(col(0xffffff, 0.14)); c.addEllipse(in: CGRect(x: 1180, y: 380, width: 1500, height: 1500)); c.fillPath(); c.addEllipse(in: CGRect(x: -700, y: 620, width: 1500, height: 1500)); c.fillPath()
  c.setFillColor(col(0xffffff, 0.45)); c.fill(CGRect(x: 0, y: 0, width: W, height: 40))
  func rr(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat, _ f: CGColor) { c.setFillColor(f); c.addPath(CGPath(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerWidth: min(r, w/2, h/2), cornerHeight: min(r, w/2, h/2), transform: nil)); c.fillPath() }
  c.saveGState(); c.setShadow(offset: CGSize(width: 0, height: -24), blur: 60, color: col(0x001a55, 0.45)); rr(250, 110, 1550, 960, 26, col(0xfbfcfe)); c.restoreGState()
  rr(250, 110, 360, 960, 26, col(0xe6edf6)); c.setFillColor(col(0xe6edf6)); c.fill(CGRect(x: 560, y: 110, width: 50, height: 960))
  for (i, h) in [0xff5f57, 0xfebc2e, 0x28c840].enumerated() { rr(286 + CGFloat(i)*38, 142, 22, 22, 11, col(h)) }
  var seed: UInt64 = 7; func r() -> CGFloat { seed = seed &* 6364136223846793005 &+ 1442695040888963407; return CGFloat(seed >> 40) / CGFloat(1 << 24) }
  for i in 0..<9 { if i == 2 { rr(272, 214 + CGFloat(i)*58, 316, 46, 10, col(0x2b7bff)) }; rr(292, 228 + CGFloat(i)*58, 120 + r()*130, 15, 7, i == 2 ? col(0xffffff) : col(0x7f8ca3)) }
  rr(690, 196, 560, 40, 10, col(0x18243d)); rr(690, 262, 300, 17, 8, col(0x98a3b5))
  rr(690, 322, 560, 300, 14, col(0xbcd9f7)); rr(690, 482, 560, 140, 14, col(0x5b9bea)); c.setFillColor(col(0xfff3d6)); c.fillEllipse(in: CGRect(x: 1080, y: 362, width: 84, height: 84))
  func para(_ x: CGFloat, _ y0: CGFloat, _ w: CGFloat, _ n: Int) { for l in 0..<n { var xx = x; let end = x + (l % 5 == 4 ? w*0.55 : w); while xx < end - 24 { let ww = min(24 + r()*84, end - xx); rr(xx, y0 + CGFloat(l)*33, ww, 13, 6, col(0x56627a)); xx += ww + 12 } } }
  para(690, 664, 560, 11); para(1310, 204, 420, 25)
  return c.makeImage()!
}

let args = CommandLine.arguments
let root = URL(fileURLWithPath: args[0]).deletingLastPathComponent()
let spec = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: args[1]))) as! [String: Any]
let outDir = URL(fileURLWithPath: args[2]), filter = args.count > 3 ? args[3] : ""
let scale = Float(ProcessInfo.processInfo.environment["SCALE"] ?? "1")!, sppMul = Float(ProcessInfo.processInfo.environment["SPP"] ?? "1")!
let dev = MTLCreateSystemDefaultDevice()!, queue = dev.makeCommandQueue()!
let lib = try dev.makeLibrary(source: String(contentsOf: root.appendingPathComponent("shader.metal"), encoding: .utf8), options: nil)
func pipe(_ n: String) -> MTLComputePipelineState { try! dev.makeComputePipelineState(function: lib.makeFunction(name: n)!) }
let pTrace = pipe("trace"), pDemod = pipe("demod"), pAtrous = pipe("atrous"), pFinish = pipe("finish")
let screen = try MTKTextureLoader(device: dev).newTexture(cgImage: screenImage(), options: [.generateMipmaps: true, .allocateMipmaps: true, .SRGB: true])
func texture(_ w: Int, _ h: Int, _ f: MTLPixelFormat = .rgba32Float) -> MTLTexture { let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: f, width: w, height: h, mipmapped: false); d.usage = [.shaderRead, .shaderWrite]; d.storageMode = .shared; return dev.makeTexture(descriptor: d)! }

func render(_ name: String, _ v: [String: Any]) {
  func f(_ k: String, _ d: Float = 0) -> Float { (v[k] as? NSNumber)?.floatValue ?? d }
  func v3(_ k: String, _ d: V3) -> V3 { guard let a = v[k] as? [NSNumber] else { return d }; return V3(a[0].floatValue, a[1].floatValue, a[2].floatValue) }
  let t0 = Date(), W = Int(f("w", 1920)*scale), H = Int(f("h", 1200)*scale)
  let yaw = f("yaw") * .pi/180, pitch = f("pitch") * .pi/180, dist = f("dist", 4), tgt = v3("target", V3(0.3, 0.8, 0))
  let ro = tgt + V3(cos(pitch)*sin(yaw), sin(pitch), cos(pitch)*cos(yaw))*dist, fw = norm(tgt - ro), ri = norm(simd_cross(fw, V3(0,1,0))), u = simd_cross(ri, fw)
  let sy = f("sunYaw")*Float.pi/180, sp = f("sunPitch", 35)*Float.pi/180, wy = f("wallYaw", f("yaw"))*Float.pi/180
  var S = Scene(); S.ro = V4(ro, f("focal", 3.2)); S.right = V4(ri, f("sx")); S.up = V4(u, f("sy")); S.fwd = V4(fw, f("aperture", 0.008))
  S.sun = V4(cos(sp)*sin(sy), sin(sp), cos(sp)*cos(sy), f("soft", 0.02)); S.sunCol = V4(v3("sunCol", V3(2.1, 1.95, 1.72))*f("sunGain", 1), 0)
  S.wall = V4(sin(wy), cos(wy), f("wallDist", 1.9), f("fillet", 0.7)); S.room = V4(v3("room", V3(0.66, 0.755, 0.86)), 0); S.sky = V4(v3("sky", V3(0.50, 0.58, 0.70)), f("softbox", 1.3))
  S.win = V4(f("winW", 0.9), f("winH", 1.25), f("panesX", 2), f("panesY", 3))
  S.winPos = V4(v3("winAt", V3(0.3, 1.0, 0)) + V3(S.sun.x, S.sun.y, S.sun.z)*f("winDist", 4), 0)
  let blur = max(0, min(1, (f("bend") - 0.12)/0.88)); S.opt = V4(f("desk"), f("stool", 1), f("phone"), blur*blur*(3 - 2*blur))
  let prims = figure { k in f(k) }
  var lo = V3(repeating: 9), hi = V3(repeating: -9); for p in prims { let c = (p.a + p.b)*0.5, r = p.k.w, q = V3(c.x, c.y, c.z); lo = simd_min(lo, q - r); hi = simd_max(hi, q + r) }
  S.lo = V4(lo, 0); S.hi = V4(hi, 0); S.opt2 = V4(f("focus", dist), 1, Float(prims.count), 0); S.size = SIMD4(UInt32(W), UInt32(H), 0, 0)
  let acc = texture(W, H), aux = texture(W, H), alb = texture(W, H), a = texture(W, H), b = texture(W, H), g = texture(W, H), out = texture(W, H, .rgba8Unorm)
  let pb = dev.makeBuffer(bytes: prims, length: MemoryLayout<Prim>.stride*prims.count)!, tg = MTLSize(width: 8, height: 8, depth: 1)
  let spp = UInt32(max(1, f("spp", 64)*sppMul)), band = 200
  // Short command buffers keep the rest of the system responsive.
  for s in 0..<spp { let cb = queue.makeCommandBuffer()!
    for y in stride(from: 0, to: H, by: band) { let e = cb.makeComputeCommandEncoder()!; e.setComputePipelineState(pTrace); [acc, aux, alb, screen].enumerated().forEach { e.setTexture($1, index: $0) }
      e.setBytes(&S, length: MemoryLayout<Scene>.stride, index: 0); e.setBuffer(pb, offset: 0, index: 1); var n = s, yy = UInt32(y); e.setBytes(&n, length: 4, index: 2); e.setBytes(&yy, length: 4, index: 3)
      e.dispatchThreads(MTLSize(width: W, height: band, depth: 1), threadsPerThreadgroup: tg); e.endEncoding() }
    cb.commit(); cb.waitUntilCompleted(); if let er = cb.error { print("GPU", er); exit(1) } }
  let cb = queue.makeCommandBuffer()!
  func run(_ p: MTLComputePipelineState, _ t: [MTLTexture], _ k: SIMD2<Float>? = nil) { let e = cb.makeComputeCommandEncoder()!; e.setComputePipelineState(p); t.enumerated().forEach { e.setTexture($1, index: $0) }; if var k { e.setBytes(&k, length: 8, index: 0) }; e.dispatchThreads(MTLSize(width: W, height: H, depth: 1), threadsPerThreadgroup: tg); e.endEncoding() }
  run(pDemod, [acc, aux, alb, a, g]); var x = a, y = b
  for i in 0..<5 { run(pAtrous, [x, y, g, alb], SIMD2(Float(1 << i), f("denoise", 0.42) * pow(0.72, Float(i)))); swap(&x, &y) }
  run(pFinish, [x, alb, out]); cb.commit(); cb.waitUntilCompleted()
  var px = [UInt8](repeating: 0, count: W*H*4); out.getBytes(&px, bytesPerRow: W*4, from: MTLRegionMake2D(0, 0, W, H), mipmapLevel: 0)
  let c = CGContext(data: &px, width: W, height: H, bitsPerComponent: 8, bytesPerRow: W*4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
  let d = CGImageDestinationCreateWithURL(outDir.appendingPathComponent(name + ".png") as CFURL, "public.png" as CFString, 1, nil)!; CGImageDestinationAddImage(d, c.makeImage()!, nil); CGImageDestinationFinalize(d)
  print(name, "\(W)x\(H)", spp, String(format: "%.1fs", Date().timeIntervalSince(t0))); fflush(stdout)
}
// A shot is a still, or a sequence when it has "keys": [[t, {values}], ...] and "frames".
let base = spec["base"] as! [String: Any]
for (name, any) in (spec["shots"] as! [String: [String: Any]]).sorted(by: { $0.key < $1.key }) where filter.isEmpty || filter.split(separator: ",").contains(where: { name == $0 }) {
  let shot = base.merging(any) { $1 }
  guard let keys = shot["keys"] as? [[Any]], let n = (shot["frames"] as? NSNumber)?.intValue else { render(name, shot); continue }
  let only = ProcessInfo.processInfo.environment["ONLY"].map { $0.split(separator: ",").compactMap { Int($0) } }
  for i in 0..<n where only == nil || only!.contains(i) {
    let t = Float(i)/Float(n - 1); var v = shot
    for (ka, kb) in zip(keys, keys.dropFirst()) { let ta = (ka[0] as! NSNumber).floatValue, tb = (kb[0] as! NSNumber).floatValue; guard t >= ta - 1e-5, t <= tb + 1e-5 else { continue }
      var e = (t - ta)/max(tb - ta, 1e-5); if shot["ease"] as? Bool ?? false { e = e*e*(3 - 2*e) }
      let A = ka[1] as! [String: NSNumber], B = kb[1] as! [String: NSNumber]; for k in A.keys { v[k] = NSNumber(value: mix(A[k]!.floatValue, (B[k] ?? A[k]!).floatValue, e)) } }
    render(name + String(format: "-%02d", i), v)
  }
}
