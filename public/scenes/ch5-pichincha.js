// The Battle of Pichincha, 24 May 1822, on the eastern slopes of the volcano above Quito.
// Sequence and times follow Sucre's report of 28 May 1822 (as quoted by the Venezuelan
// presidency's bicentennial dossier, 2022), Manuel Antonio López's memoir and Naranjo Salas
// (2022). Unit strengths follow the order of battle in the Wikipedia article (patriots) and the
// 1,894 royalists most accounts give. The exact positions on the slope are an estimate: the
// field is usually placed around the Cima de la Libertad, at 3,000–3,500 m.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun } from "@scenes/engine";
import { Crowd, merge } from "@scenes/figures";
import { infantryParts, officerParts, horseParts, townsfolkParts, Flag, musketSmoke, fieldGun, redrape, groundPatch, grain, coverGround, fireAtWill, eachShot } from "@scenes/ch5-common";

// Centre of the modelled field: on the slope west of the Cima de la Libertad, about 3,280 m.
export const ORIGIN = [-78.532, -0.217];

const LIFT = 2.4;
const PLIFT = 1.8; // the detailed ground patch over the battlefield
const SIZE = 3600;
const PATCH = [50, -80, 1900]; // centre x, z and size of the detailed patch

// The path the army followed north along the slope (estimate), south to north.
export const TRAIL = [
  [-150, 1700], [-260, 1300], [-360, 900], [-420, 550], [-380, 250], [-300, 20], [-330, -250], [-420, -600], [-480, -1000], [-520, -1500],
];

function pathAt(path, d) {
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = [path[i], path[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L || i === path.length - 2) {
      const t = Math.min(1, Math.max(0, d / L));
      return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dir: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] };
    }
    d -= L;
  }
}
// Distance along the trail of the point nearest to z (the trail runs south to north).
function trailD(z) {
  let d = 0;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [a, b] = [TRAIL[i], TRAIL[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (z <= a[1] && z >= b[1]) return d + ((a[1] - z) / (a[1] - b[1])) * L;
    d += L;
  }
  return d;
}

// ---- Ground -------------------------------------------------------------------

// Shrubby páramo: tussock grass, low shrubs, darker ravines. Quebradas are drawn where the
// terrain suggests them (estimate).
function slopeTex(size, px, { detail = false } = {}) {
  const N = detail ? 2048 : 1024;
  return canvasTexture(N, N, (g, w, h) => {
    const r = rng(detail ? 822 : 524);
    const s = w / size;
    const P = (x, z) => [(x - (detail ? PATCH[0] : 0)) * s + w / 2, (z - (detail ? PATCH[1] : 0)) * s + h / 2];
    g.fillStyle = "#76744a";
    g.fillRect(0, 0, w, h);
    // Large-scale variation: tussock grass (yellowish), scrub (dark green), bare earth.
    const blobs = detail ? 2600 : 2200;
    for (let i = 0; i < blobs; i++) {
      const k = r();
      g.fillStyle = k < 0.4 ? "rgba(140,132,80,0.22)" : k < 0.75 ? "rgba(62,74,40,0.25)" : k < 0.9 ? "rgba(120,104,74,0.22)" : "rgba(92,96,56,0.3)";
      g.beginPath();
      const big = detail ? 3 + r() * 22 : 2 + r() * 9;
      g.ellipse(r() * w, r() * h, big, big * (0.4 + r() * 0.6), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    if (detail) {
      // Tussocks and small herbs.
      const pal = ["#8d8450", "#a09460", "#6f7040", "#5b6436", "#7a6a48", "#b2a46e", "#4f5a30", "#8a7d56"];
      for (let i = 0; i < 160000; i++) {
        g.fillStyle = pal[(r() * pal.length) | 0];
        g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
      }
    }
    // The path, a pale line of trampled earth with a darker wet centre.
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "rgba(146,128,96,0.9)";
    g.lineWidth = 2.4 * s;
    g.beginPath();
    TRAIL.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))));
    g.stroke();
    g.strokeStyle = "rgba(90,74,56,0.6)";
    g.lineWidth = 0.9 * s;
    g.stroke();
    if (!detail) {
      // Toward the city (east): fields and pastures of the ejidos.
      const grad = g.createLinearGradient(...P(900, 0), ...P(1700, 0));
      grad.addColorStop(0, "rgba(104,118,66,0)");
      grad.addColorStop(1, "rgba(104,118,66,0.9)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
    grain(g, w, h, { amount: detail ? 0.16 : 0.14, clump: 1, seed: detail ? 5 : 6 });
  });
}

// ---- Shader ground detail --------------------------------------------------------

// Integer hash and value noise in local meters. The hash works on integer cells, so it stays
// exact kilometres from the origin (a float-fract hash breaks into blocks there).
const NOISE_GLSL = /* glsl */ `
varying vec2 vLocal;
float gHash(vec2 c) {
  uvec2 q = uvec2(ivec2(floor(c)) + ivec2(1048576));
  q *= uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  return float(n) * (1.0 / 4294967295.0);
}
float gNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1, 0)), u.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), u.x), u.y);
}
float gFbm(vec2 p) {
  float s = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { s += a * gNoise(p); p = m * p + 7.1; a *= 0.5; }
  return s / 0.9375;
}
vec3 gLin(vec3 c) { return pow(c, vec3(2.2)); }
// Soft round spots, one candidate per cell of size 1/freq.
float gSpots(vec2 p, float freq, float density, float rad) {
  vec2 c = floor(p * freq); vec2 f = fract(p * freq);
  float h = gHash(c + vec2(17.0, 59.0));
  vec2 o = vec2(gHash(c + vec2(113.0, 7.0)), gHash(c + vec2(31.0, 211.0))) * 0.6 + 0.2;
  float r = rad * (0.6 + 0.8 * gHash(c + vec2(71.0, 3.0)));
  return step(h, density) * smoothstep(r, r * 0.35, length(f - o));
}
float gH; // small relief in meters, for the bump
float gW; // meters per pixel
`;

// The slope's ground colour, made in the shader from the 3D position (triplanar: no stretching
// on steep ground, no repeats): tussock grass from straw to green over several scales, dark shrub
// patches, bare earth and andesite rock where the slope steepens; then the fine tussocks, grain
// and the trodden path drawn sharp from the TRAIL polyline. Every scale fades out with the pixel
// size, so nothing shimmers in the wide views. The painted texture is only read heavily blurred,
// as a large-scale tint (it carries the fields toward the city).
const DETAIL_GLSL = /* glsl */ `
uniform vec2 uTrail[${TRAIL.length}];
varying vec3 vP3;
varying vec3 vN3;
vec3 gTW; // triplanar weights (x: zy plane, y: xz plane, z: xy plane)
float tN(vec3 p, float s, float o) {
  float r = gTW.y * gNoise(p.xz * s + o);
  if (gTW.x > 0.0) r += gTW.x * gNoise(p.zy * s + o + 31.0);
  if (gTW.z > 0.0) r += gTW.z * gNoise(p.xy * s + o + 67.0);
  return r;
}
float tF(vec3 p, float s, float o) {
  float r = gTW.y * gFbm(p.xz * s + o);
  if (gTW.x > 0.0) r += gTW.x * gFbm(p.zy * s + o + 31.0);
  if (gTW.z > 0.0) r += gTW.z * gFbm(p.xy * s + o + 67.0);
  return r;
}
float segD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
vec3 paramoDetail(vec3 tint, vec3 p3, vec3 n) {
  vec2 p = p3.xz;
  n = normalize(n);
  float w = length(fwidth(p3));
  gW = w;
  vec3 tw = pow(abs(n), vec3(6.0));
  tw /= tw.x + tw.y + tw.z;
  tw = max(tw - 0.02, 0.0);
  gTW = tw / (tw.x + tw.y + tw.z);
  float slope = clamp((1.0 - n.y) * 3.2, 0.0, 1.0); // 0 flat, 1 from about 47°
  float aL = 1.0 - smoothstep(30.0, 110.0, w);
  float aM = 1.0 - smoothstep(6.0, 22.0, w);
  float aS = 1.0 - smoothstep(1.2, 4.5, w);
  float aSm = 1.0 - smoothstep(0.25, 1.0, w);
  float aFine = 1.0 - smoothstep(0.05, 0.22, w);
  float aGrain = 1.0 - smoothstep(0.012, 0.05, w);
  float nL = mix(0.5, tF(p3, 0.005, 0.0), aL);
  float nM = mix(0.5, tF(p3, 0.028, 5.0), aM);
  float nS = mix(0.5, tF(p3, 0.15, 9.0), aS);
  float nSm = mix(0.5, tF(p3, 0.7, 13.0), aSm);
  float nFine = mix(0.5, tN(p3, 3.1, 2.0), aFine);
  float nGrain = mix(0.5, tN(p3, 15.0, 0.0) * 0.6 + tN(p3, 37.0, 3.0) * 0.4, aGrain);
  // Tussock grass: straw-coloured pajonal and greener grass, over large and middle scales.
  vec3 straw = gLin(vec3(0.57, 0.51, 0.33));
  vec3 green = gLin(vec3(0.42, 0.43, 0.28));
  vec3 olive = gLin(vec3(0.33, 0.35, 0.22));
  vec3 col = mix(green, straw, smoothstep(0.28, 0.64, nL * 0.55 + nM * 0.45));
  col = mix(col, olive, smoothstep(0.5, 0.72, nM * 0.6 + nS * 0.4) * 0.55);
  col *= (0.8 + 0.4 * nS) * (0.86 + 0.28 * smoothstep(0.25, 0.75, nM));
  // Clumps a few meters across: lighter crowns of pajonal, darker hollows.
  float nT = mix(0.5, tN(p3, 0.45, 21.0), 1.0 - smoothstep(1.5, 5.0, w));
  col *= 0.8 + 0.4 * nT;
  // Shrub patches (chuquiragua, romerillo): dark, in clumps, more on the steeper ground.
  float sh = smoothstep(0.6, 0.7, nS * 0.5 + nSm * 0.2 + nM * 0.3 + slope * 0.1);
  col = mix(col, gLin(vec3(0.21, 0.26, 0.14)) * (0.8 + 0.4 * nSm), sh * 0.8);
  // Bare earth and andesite where the slope steepens.
  float er = smoothstep(0.64, 0.78, nS * 0.55 + nSm * 0.25 + slope * 0.3 + (0.5 - nM) * 0.2);
  col = mix(col, gLin(vec3(0.42, 0.34, 0.25)) * (0.85 + 0.3 * nFine), er * 0.75);
  float rk = smoothstep(0.8, 0.9, nS * 0.25 + nSm * 0.5 + slope * 0.4);
  col = mix(col, gLin(vec3(0.4, 0.38, 0.34)) * (0.75 + 0.45 * nFine), rk * 0.8);
  col *= tint;
  // Tussocks, half a meter across: straw on top, darker and greener between.
  vec3 pw = p3 + (vec3(tN(p3, 0.9, 0.0), 0.0, tN(p3, 0.9, 17.0)) - 0.5) * 0.6 * aSm;
  float tuss = smoothstep(0.42, 0.72, tN(pw, 1.9, 0.0) * 0.55 + tN(pw, 4.3, 7.0) * 0.3 + nSm * 0.15);
  tuss = mix(0.45, tuss, aSm);
  vec3 strawT = col * vec3(1.2, 1.15, 0.92) * (0.85 + 0.3 * nFine);
  vec3 gap = col * vec3(0.76, 0.82, 0.72);
  col = mix(col, mix(gap, strawT, tuss), 0.75 * (1.0 - rk * 0.7));
  col *= 0.82 + 0.36 * nGrain;
  float h = tuss * 0.1 + nSm * 0.06 + rk * 0.12;
  // The path: trampled wet earth, darker along its middle; it thins to a faint line far away.
  float td = 1e9;
  for (int i = 0; i < ${TRAIL.length - 1}; i++) td = min(td, segD(p, uTrail[i], uTrail[i + 1]));
  td += (gNoise(p * 0.6) - 0.5) * 0.7 + (nFine - 0.5) * 0.25;
  float tr = (1.0 - smoothstep(1.2 - w * 0.5, 1.2 + w * 0.5, td)) * (1.0 - smoothstep(6.0, 14.0, w));
  vec3 mud = gLin(vec3(0.5, 0.42, 0.32)) * (0.8 + 0.4 * nSm) * (0.8 + 0.4 * nGrain);
  mud *= mix(0.72, 1.0, smoothstep(0.0, 0.7, td));
  col = mix(col, mud, tr);
  gH = h * (1.0 - tr);
  return col;
}
`;

const BUMP_GLSL = /* glsl */ `
#include <normal_fragment_maps>
{
  float hb = gH * (1.0 - smoothstep(0.02, 0.12, gW)) * 0.8;
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(hb) * r1 + dFdy(hb) * r2);
  normal = normalize(abs(det) * normal - grad);
}`;

const localVarying = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vLocal;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = (modelMatrix * vec4(transformed, 1.0)).xz;");
};

// Shader ground for a draped mesh. `lod` is the mip level the painted texture is read at (about
// 40 m per texel), so only its large-scale tint is left: no stretched paint on the slopes.
function paramoMaterial(mat, lod) {
  mat.bumpMap = null;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTrail = { value: TRAIL.map(([x, z]) => new THREE.Vector2(x, z)) };
    sh.uniforms.uLod = { value: lod };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLocal;\nvarying vec3 vP3;\nvarying vec3 vN3;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvP3 = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvLocal = vP3.xz;\nvN3 = objectNormal;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uLod;\n" + NOISE_GLSL + DETAIL_GLSL)
      .replace(
        "#include <map_fragment>",
        // Base fill of the painted texture (#76744a) is tint 1.
        `vec3 gTint = clamp(textureLod(map, vMapUv, uLod).rgb / vec3(0.181, 0.175, 0.07), vec3(0.6), vec3(1.5));
        diffuseColor.rgb *= paramoDetail(mix(vec3(1.0), gTint, 0.8), vP3, vN3);`,
      )
      .replace("#include <normal_fragment_maps>", BUMP_GLSL);
  };
  mat.customProgramCacheKey = () => "ch5-paramo2";
  mat.needsUpdate = true;
  return mat;
}

// ---- The valley in 1822 --------------------------------------------------------------

// Beyond the modelled slope the map imagery shows modern Quito. Cover the basin out to the
// horizon with period land: a patchwork of fields and pastures with hedges, a few farmsteads,
// scrub on the steep sides and ravines, páramo grass high up. All estimates (see fuentes).
// The colonial city itself is drawn by the Quito scene (ch5-quito.js): a hole is left there.
const FAR_HALF = 18000;
// Where the Quito scene's ground is (its ORIGIN and ground centre, in this scene's frame).
const QUITO_GC = [(-78.5121 - ORIGIN[0]) * 111320 * Math.cos((ORIGIN[1] * Math.PI) / 180) - 250, (ORIGIN[1] + 0.22011) * 111320 + 350];
const FAR_GLSL = /* glsl */ `
uniform float uAlt0;
uniform vec3 uFog;
uniform vec2 uFogRange;
uniform vec2 uQuito;
varying float vUp;
varying float vAlt;
vec4 valley(vec2 p) {
  float w = length(fwidth(p));
  // Fields in strips, turned a little from place to place.
  float ang = (gFbm(p * 0.00025) - 0.5) * 1.6 + 0.35;
  vec2 q = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * p;
  float rowH = 70.0 + 50.0 * gHash(vec2(floor(q.y / 120.0), 5.0));
  float row = floor(q.y / rowH);
  float cw = 90.0 + 110.0 * gHash(vec2(row, 7.0));
  float off = gHash(vec2(row, 3.0)) * cw;
  float cx = floor((q.x + off) / cw);
  vec2 id = vec2(cx, row);
  vec2 f = vec2(fract((q.x + off) / cw) * cw, fract(q.y / rowH) * rowH);
  float edge = min(min(f.x, cw - f.x), min(f.y, rowH - f.y));
  float k = gHash(id + vec2(91.0, 17.0));
  float flat_ = smoothstep(0.93, 0.985, vUp);
  // Pastures (more of them on the flat valley floor, the old ejidos), cereals, maize, ploughed land.
  vec3 c;
  if (k < 0.3 + 0.25 * flat_) c = mix(vec3(0.44, 0.47, 0.3), vec3(0.38, 0.43, 0.26), gHash(id + 3.0));
  else if (k < 0.62) c = mix(vec3(0.62, 0.57, 0.35), vec3(0.55, 0.52, 0.32), gHash(id + 5.0));
  else if (k < 0.8) c = vec3(0.36, 0.41, 0.24);
  else if (k < 0.92) c = mix(vec3(0.46, 0.37, 0.28), vec3(0.40, 0.33, 0.26), gHash(id + 9.0));
  else c = vec3(0.52, 0.5, 0.36);
  c = gLin(c) * (0.88 + 0.24 * gFbm(p * 0.02 + id));
  vec3 mean = gLin(vec3(0.45, 0.47, 0.29)) * (0.9 + 0.2 * gFbm(p * 0.0015));
  c = mix(c, mean, smoothstep(25.0, 110.0, w));
  // Hedges and lines of trees between plots, with gaps.
  float hedgeW = 2.2 * step(0.22, gNoise(vec2(q.x * 0.03, q.y * 0.03) + id));
  float hedge = (1.0 - smoothstep(hedgeW - w * 0.5, hedgeW + w * 0.5, edge)) * step(0.01, hedgeW);
  hedge = mix(hedge, 0.07, smoothstep(6.0, 30.0, w));
  c = mix(c, gLin(vec3(0.2, 0.25, 0.14)), hedge * 0.85);
  // A farmstead in a few plots: a roof and a yard of bare earth.
  if (gHash(id + vec2(41.0, 13.0)) < 0.06 && w < 30.0) {
    vec2 hc = vec2(cw, rowH) * (0.3 + 0.4 * vec2(gHash(id + 1.0), gHash(id + 2.0)));
    vec2 d = abs(f - hc);
    float yard = 1.0 - smoothstep(14.0 - w, 16.0 + w, length(d));
    float roof = (1.0 - smoothstep(7.0 - w * 0.5, 7.0 + w * 0.5, d.x)) * (1.0 - smoothstep(3.5 - w * 0.5, 3.5 + w * 0.5, d.y));
    float fa = 1.0 - smoothstep(10.0, 30.0, w);
    c = mix(c, gLin(vec3(0.5, 0.44, 0.34)), yard * 0.55 * fa);
    c = mix(c, gLin(gHash(id + 4.0) < 0.4 ? vec3(0.5, 0.3, 0.22) : vec3(0.42, 0.38, 0.3)), roof * fa);
  }
  // Steep sides and ravines: scrub; high up: páramo grass.
  vec3 scrub = gLin(vec3(0.3, 0.34, 0.2)) * (0.85 + 0.3 * gFbm(p * 0.03));
  c = mix(c, scrub, 1.0 - smoothstep(0.8, 0.9, vUp));
  vec3 paramo = gLin(vec3(0.53, 0.5, 0.33)) * (0.85 + 0.3 * gFbm(p * 0.01));
  c = mix(c, paramo, smoothstep(3150.0, 3400.0, vAlt));
  // Leave the modelled slope and the colonial city to their own grounds; fade at the far edge.
  float a = smoothstep(1100.0, 1650.0, length(p)) * smoothstep(1300.0, 1800.0, length(p - uQuito));
  a *= 1.0 - smoothstep(${(FAR_HALF * 0.8).toFixed(1)}, ${(FAR_HALF * 0.97).toFixed(1)}, max(abs(p.x), abs(p.y)));
  return vec4(c, a);
}
`;

function farGround(site) {
  // Grid lines 50 m apart near the battlefield, opening out to 400 m toward the horizon.
  const half = [0];
  for (let x = 0, step = 50; x < FAR_HALF; ) {
    if (x >= 2500) step = Math.min(400, step * 1.06);
    x = Math.min(FAR_HALF, x + step);
    half.push(x);
  }
  const xs = [...half.slice(1).reverse().map((v) => -v), ...half];
  const n = xs.length;
  const geo = new THREE.BufferGeometry();
  const P = new Float32Array(n * n * 3);
  const N = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      P[(j * n + i) * 3] = xs[i];
      P[(j * n + i) * 3 + 2] = xs[j];
      N[(j * n + i) * 3 + 1] = 1;
    }
  const idx = new Uint32Array((n - 1) * (n - 1) * 6);
  for (let j = 0, t = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++, t += 6) {
      const a = j * n + i;
      idx.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], t);
    }
  geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  const uniforms = {
    uAlt0: { value: 0 },
    uFog: { value: new THREE.Color(0xdfe9f3) },
    uFogRange: { value: new THREE.Vector2(5000, 22000) },
    uQuito: { value: new THREE.Vector2(...QUITO_GC) },
    uPull: { value: 2.5e-6 },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    localVarying(sh);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uAlt0;\nuniform float uPull;\nvarying float vUp;\nvarying float vAlt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvUp = normal.y;\nvAlt = uAlt0 + transformed.y;")
      // Pull each vertex toward the eye along its own ray: the same place on screen, but nearer
      // in depth (by uPull × distance²), so the coarse mesh never sinks under the finer terrain
      // between its vertices.
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        { float dd = length(mvPosition.xyz); mvPosition.xyz *= 1.0 - clamp(uPull * dd, 0.0, 0.3); gl_Position = projectionMatrix * mvPosition; }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\n" + NOISE_GLSL + FAR_GLSL)
      .replace("#include <map_fragment>", "vec4 vc = valley(vLocal);\ndiffuseColor.rgb *= vc.rgb;\ndiffuseColor.a *= vc.a;")
      .replace(
        "#include <colorspace_fragment>",
        `#include <colorspace_fragment>
        { float fd = length(vViewPosition); gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, smoothstep(uFogRange.x, uFogRange.y, fd) * 0.85); }`,
      );
  };
  mat.customProgramCacheKey = () => "ch5-valley";
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = -2;
  site.root.add(mesh);
  const pos = geo.attributes.position;
  const ys = new Float32Array(pos.count);
  return {
    mesh,
    uniforms,
    drape() {
      const t0 = performance.now();
      uniforms.uAlt0.value = site.altitude ?? 0;
      let miss = 0;
      for (let i = 0; i < pos.count; i++) {
        const v = site.groundAt(pos.getX(i), pos.getZ(i));
        ys[i] = v == null ? NaN : v;
        if (v == null) miss++;
      }
      // Fill holes (terrain not loaded there) from neighbours.
      for (let pass = 0; pass < 8 && miss; pass++) {
        miss = 0;
        for (let i = 0; i < pos.count; i++) {
          if (!Number.isNaN(ys[i])) continue;
          const a = i % n, b = (i / n) | 0;
          let s = 0, c = 0;
          for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const aa = a + da, bb = b + db;
            if (aa < 0 || bb < 0 || aa >= n || bb >= n) continue;
            const y = ys[bb * n + aa];
            if (!Number.isNaN(y)) (s += y), c++;
          }
          if (c) ys[i] = s / c;
          else miss++;
        }
      }
      for (let i = 0; i < pos.count; i++) pos.setY(i, (Number.isNaN(ys[i]) ? -3000 : ys[i]) + 4);
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      this.ms = performance.now() - t0;
    },
  };
}

// ---- Scene ------------------------------------------------------------------------

export function pichinchaLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch5-pichincha",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      api.site = site;
      api.light = addSun(site, { azimuth: 62, elevation: 40, color: 0xfff1da, intensity: 2.4, range: 500 });
      const t0 = performance.now();
      const ground = coverGround(site, SIZE, slopeTex(SIZE), { segments: 260, lift: LIFT });
      const patch = groundPatch(site, PATCH[0], PATCH[1], PATCH[2], slopeTex(PATCH[2], 0, { detail: true }), { segments: 200, lift: PLIFT });
      // Fine detail in the shader (no tiling), and the valley around out to the horizon.
      paramoMaterial(ground.mesh.material, 3.6);
      paramoMaterial(patch.mesh.material, 5.6);
      const far = farGround(site);
      api.far = far;
      // People and things stand on the patch surface (or on the terrain outside it).
      // Surface of the coarse ground (bilinear over its grid), to stand on where it is above the patch.
      const gpos = ground.mesh.geometry.attributes.position;
      const GSEG = 260;
      const gcell = SIZE / GSEG;
      const coarseAt = (x, z) => {
        const fx = (x + SIZE / 2) / gcell;
        const fz = (z + SIZE / 2) / gcell;
        if (fx < 0 || fz < 0 || fx >= GSEG || fz >= GSEG) return null;
        const i = fx | 0;
        const j = fz | 0;
        const tx = fx - i;
        const tz = fz - j;
        const H = (a, b) => gpos.getY(b * (GSEG + 1) + a);
        return (H(i, j) * (1 - tx) + H(i + 1, j) * tx) * (1 - tz) + (H(i, j + 1) * (1 - tx) + H(i + 1, j + 1) * tx) * tz;
      };
      const ground3 = (x, z) => {
        const p = patch.heightAt(x, z);
        const c = coarseAt(x, z);
        if (p == null) return c ?? (site.groundAt(x, z) ?? 0) + LIFT;
        return c != null && c > p ? c : p;
      };
      api.ground3 = ground3;

      // Vegetation: low shrubs and tussocks; small trees in the ravines (estimate).
      const rand = rng(2405);
      // A shrub: three lumpy blobs. Tussock: a tuft of blades.
      const blob = (r0, x, y, z) => {
        const g = new THREE.IcosahedronGeometry(r0, 2);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const k = 0.88 + rand() * 0.24;
          p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * 0.8 + y, p.getZ(i) * k + z);
        }
        g.deleteAttribute("uv");
        return g;
      };
      const shrubGeo = merge([blob(0.6, 0, 0.45, 0), blob(0.45, 0.45, 0.35, 0.15), blob(0.4, -0.3, 0.3, -0.35)]);
      shrubGeo.computeVertexNormals();
      const bushes = new THREE.InstancedMesh(shrubGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 5200);
      // Tussock: a tuft of thin blades, one triangle each, lit like the ground under them.
      const tuftGeo = (() => {
        const br = rng(5);
        const P = [];
        const N = [];
        const K = [];
        for (let k = 0; k < 26; k++) {
          const a = br() * Math.PI * 2;
          const lean = 0.25 + br() * 0.85;
          const L = 0.22 + br() * 0.38;
          const bx = Math.cos(a) * 0.1 * Math.sqrt(br());
          const bz = Math.sin(a) * 0.1 * Math.sqrt(br());
          const tx = bx + Math.cos(a) * Math.sin(lean) * L;
          const tz = bz + Math.sin(a) * Math.sin(lean) * L;
          const ty = Math.cos(lean) * L;
          const px = -Math.sin(a) * 0.016;
          const pz = Math.cos(a) * 0.016;
          P.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, ty, tz);
          N.push(0, 1, 0, 0, 1, 0, Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3);
          const tip = 0.85 + br() * 0.25;
          K.push(0.62, 0.68, 0.56, 0.62, 0.68, 0.56, tip, tip * 0.97, tip * 0.8);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(K, 3));
        return g;
      })();
      // Close views (march, crisis, albion): dense tussocks and stones around and in front of the
      // camera, so the ground there is not a smooth painted sheet.
      const NEAR = [[-421, 632], [-58, 72], [-240, -214]];
      const NT = 14000;
      const NF = 8000; // scattered over the rest of the patch
      const tuftMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
      // Both faces of a blade lit the same (three flips the normal on back faces).
      // They shrink away from 160 to 300 m from the eye: far off they only made pale speckle.
      tuftMat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          { vec4 io = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); transformed *= 1.0 - smoothstep(160.0, 300.0, length(io.xyz)); }`,
        );
        sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);");
      };
      tuftMat.customProgramCacheKey = () => "ch5-tuft";
      const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, NF + NEAR.length * NT);
      const trailDist = (x, z) => {
        let d = Infinity;
        for (let i = 0; i < TRAIL.length - 1; i++) {
          const [[ax, az], [bx, bz]] = [TRAIL[i], TRAIL[i + 1]];
          const ex = bx - ax, ez = bz - az;
          const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
          d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
        }
        return d;
      };
      // A point in a disc, denser toward the middle, off the path.
      const nearPoint = (c, R) => {
        for (;;) {
          const a = rand() * Math.PI * 2;
          const d = R * Math.sqrt(rand());
          const x = c[0] + Math.cos(a) * d;
          const z = c[1] + Math.sin(a) * d;
          if (trailDist(x, z) > 1.5) return [x, z];
        }
      };
      const sgeo = new THREE.IcosahedronGeometry(1, 1);
      {
        const sp = sgeo.attributes.position;
        const sr = rng(77);
        for (let i = 0; i < sp.count; i++) {
          const k = 0.8 + sr() * 0.35;
          sp.setXYZ(i, sp.getX(i) * k, sp.getY(i) * k * 0.6, sp.getZ(i) * k);
        }
        sgeo.deleteAttribute("uv");
        sgeo.computeVertexNormals();
      }
      const stones = new THREE.InstancedMesh(sgeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), NEAR.length * 1400 + 3000);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      let nb = 0;
      for (let i = 0; i < bushes.count; i++) {
        const near = i < 3600;
        const x = near ? PATCH[0] + (rand() - 0.5) * PATCH[2] : (rand() - 0.5) * SIZE * 0.8;
        const z = near ? PATCH[1] + (rand() - 0.5) * PATCH[2] : (rand() - 0.5) * SIZE * 0.8;
        if (x > 1300) continue;
        const sc = 0.4 + rand() * 0.9;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28);
        m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(sc * (1 + rand() * 0.5), sc * (0.7 + rand() * 0.5), sc));
        bushes.setMatrixAt(nb, m);
        bushes.setColorAt(nb, new THREE.Color().setHSL(0.2 + rand() * 0.08, 0.3 + rand() * 0.2, 0.12 + rand() * 0.08));
        nb++;
      }
      bushes.count = nb;
      // Denser around the places the cameras look at.
      const SPOTS = [[-45, 40], [-250, -215], [-390, 620], [20, 0]];
      for (let i = 0; i < tufts.count; i++) {
        let x, z;
        if (i >= NF) [x, z] = nearPoint(NEAR[((i - NF) / NT) | 0], 85);
        else {
          const spot = SPOTS[i % 4];
          const near = i < NF / 2;
          x = near ? spot[0] + (rand() - 0.5) * 260 : PATCH[0] + (rand() - 0.5) * PATCH[2];
          z = near ? spot[1] + (rand() - 0.5) * 260 : PATCH[1] + (rand() - 0.5) * PATCH[2];
        }
        const sc = 0.6 + rand() * 0.8;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28);
        m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(sc, sc * (0.7 + rand() * 0.6), sc));
        tufts.setMatrixAt(i, m);
        tufts.setColorAt(i, new THREE.Color().setHSL(0.1 + rand() * 0.07, 0.25 + rand() * 0.2, 0.3 + rand() * 0.13));
      }
      // Andesite stones, half buried.
      for (let i = 0; i < stones.count; i++) {
        const k = i < NEAR.length * 1400 ? (i / 1400) | 0 : -1;
        const [x, z] = k >= 0 ? nearPoint(NEAR[k], 90) : [PATCH[0] + (rand() - 0.5) * PATCH[2] * 0.7, PATCH[1] + (rand() - 0.5) * PATCH[2] * 0.7];
        const sc = rand() < 0.92 ? 0.05 + rand() * 0.12 : 0.18 + rand() * 0.22;
        q.setFromEuler(new THREE.Euler(rand() * 0.5, rand() * 6.28, rand() * 0.5));
        m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(sc * (0.8 + rand() * 0.6), sc, sc * (0.8 + rand() * 0.6)));
        stones.setMatrixAt(i, m);
        stones.setColorAt(i, new THREE.Color().setHSL(0.07 + rand() * 0.05, 0.08 + rand() * 0.08, 0.2 + rand() * 0.12));
      }
      stones.frustumCulled = false;
      stones.castShadow = stones.receiveShadow = true;
      site.root.add(stones);
      bushes.frustumCulled = tufts.frustumCulled = false;
      bushes.castShadow = true;
      bushes.receiveShadow = tufts.receiveShadow = true;
      site.root.add(bushes, tufts);

      // Middle distance of the close views: bigger tussock clumps over the slope in front of each
      // camera, out to ~400 m, so the ground there has relief and does not read as a painted sheet.
      // They shrink away between 170 and 320 m from the eye (no shimmer in the wide views).
      const MID_VIEWS = [[-242, -216, -100], [-56, 78, -148], [-421, 638, -150], [-315, 60, -60]];
      const MID_N = 13000;
      const midGeo = (() => {
        const br = rng(91);
        const P = [];
        const N = [];
        const K = [];
        for (let k = 0; k < 14; k++) {
          const a = br() * Math.PI * 2;
          const lean = 0.2 + br() * 0.9;
          const L = 0.28 + br() * 0.3;
          const bx = Math.cos(a) * 0.12 * Math.sqrt(br());
          const bz = Math.sin(a) * 0.12 * Math.sqrt(br());
          const tx = bx + Math.cos(a) * Math.sin(lean) * L;
          const tz = bz + Math.sin(a) * Math.sin(lean) * L;
          const ty = Math.cos(lean) * L;
          const px = -Math.sin(a) * 0.035;
          const pz = Math.cos(a) * 0.035;
          P.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, ty, tz);
          N.push(0, 1, 0, 0, 1, 0, Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3);
          const tip = 0.72 + br() * 0.2;
          K.push(0.5, 0.55, 0.46, 0.5, 0.55, 0.46, tip, tip * 0.95, tip * 0.75);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(K, 3));
        return g;
      })();
      const midMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
      midMat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          { vec4 io = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); transformed *= 1.0 - smoothstep(170.0, 320.0, length(io.xyz)); }`,
        );
        sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);");
      };
      midMat.customProgramCacheKey = () => "ch5-midtuft";
      const midTufts = new THREE.InstancedMesh(midGeo, midMat, MID_VIEWS.length * MID_N);
      {
        let k = 0;
        for (const [cx, cz, bearing] of MID_VIEWS) {
          const b = (bearing * Math.PI) / 180;
          const fx = Math.sin(b);
          const fz = -Math.cos(b);
          for (let i = 0; i < MID_N; i++) {
            let x, z;
            for (;;) {
              // Ahead of the view centre, spreading out with distance (the view widens).
              const d = -40 + 440 * Math.pow(rand(), 0.8);
              const lat = (rand() - 0.5) * 2 * (60 + Math.max(0, d) * 0.9);
              x = cx + fx * d - fz * lat;
              z = cz + fz * d + fx * lat;
              if (trailDist(x, z) > 1.8) break;
            }
            const sc = 0.9 + rand() * 0.9;
            q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28);
            m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(sc * (0.9 + rand() * 0.4), sc * (0.6 + rand() * 0.5), sc));
            midTufts.setMatrixAt(k, m);
            midTufts.setColorAt(k, new THREE.Color().setHSL(0.11 + rand() * 0.06, 0.3 + rand() * 0.15, 0.17 + rand() * 0.09));
            k++;
          }
        }
      }
      midTufts.frustumCulled = false;
      midTufts.receiveShadow = true;
      site.root.add(midTufts);

      // Seat instances on the terrain; hide those whose ground is not loaded yet.
      const seat = (mesh, off) => {
        const v = new THREE.Vector3();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          v.setFromMatrixPosition(m);
          // On whichever ground surface is on top there (the coarse ground rises above the faded
          // edge of the patch).
          const y = site.groundAt(v.x, v.z) == null ? null : ground3(v.x, v.z);
          m.elements[13] = y == null ? -5000 : y + off;
          mesh.setMatrixAt(i, m);
        }
        mesh.instanceMatrix.needsUpdate = true;
      };
      seat(bushes, 0);
      seat(tufts, 0);
      seat(midTufts, 0);
      seat(stones, 0);
      // The coarse ground sinks under the detailed patch, so it never rises through it and hides
      // the lower half of the figures standing on the patch.
      const sinkUnder = () => {
        const pos = ground.mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i) - PATCH[0], pos.getZ(i) - PATCH[1]) < PATCH[2] * 0.34) pos.setY(i, pos.getY(i) - 8);
        pos.needsUpdate = true;
      };
      redrape(site, () => {
        ground.drape();
        sinkUnder();
        patch.drape();
        seat(bushes, -0.25);
        seat(tufts, -0.1);
        seat(midTufts, -0.1);
        seat(stones, -0.06);
        far.drape();
      });

      // ---- Armies ----
      const C = {};
      const mk = (key, parts, n, tint, tint2, seed = 1) => {
        const c = new Crowd(site.root, parts, n, { seed: seed + n, tint, tint2 });
        c.ground = ground3;
        C[key] = c;
        return c;
      };
      // Per-man variation: dye lots, fading and wear after weeks of campaign.
      const col = (h, s, l) => (i, r) => new THREE.Color().setHSL(h + (r() - 0.5) * 0.02, s * (0.75 + r() * 0.35), l * (0.8 + r() * 0.35));
      // Uniform colours: estimates (see fuentes). Colombian line: dark blue coats, white trousers.
      // Albion: red coats in the British manner. Peruvian division: lighter blue. Royalists:
      // undyed grey-white coats and blue trousers, to tell the sides apart.
      const COL = col(0.62, 0.45, 0.2);
      const WHITE = (i, r) => new THREE.Color().setHSL(0.09 + r() * 0.03, 0.08 + r() * 0.12, 0.6 + r() * 0.2);
      const RED = col(0.99, 0.7, 0.3);
      const PERU = col(0.58, 0.45, 0.33);
      const ROY = col(0.1, 0.1, 0.72);
      const ROY2 = col(0.6, 0.35, 0.25);
      const aim = (plume) => infantryParts({ pose: "aim", hat: "shako", plume });
      const shoulder = (plume) => infantryParts({ pose: "shoulder", hat: "shako", plume });
      const charge = (plume) => infantryParts({ pose: "charge", hat: "shako", plume });
      // Whole armies in column (night march, dawn).
      mk("patCol", shoulder(0xffffff), 2971, (i, r) => (i < 1100 ? COL(i, r) : i < 1530 ? RED(i, r) : PERU(i, r)), WHITE, 3);
      mk("royCol", shoulder(0xc0302a), 1894, ROY, ROY2, 4);
      // Battalions in action (Wikipedia order of battle; one figure per man).
      mk("paya", aim(0xffffff), 140, COL, WHITE, 5);
      mk("payaRes", charge(0xffffff), 300, COL, WHITE, 6);
      mk("yaguachi", aim(0xffffff), 260, COL, WHITE, 7);
      mk("magdalena", charge(0xffffff), 314, COL, WHITE, 8);
      mk("albion", aim(0xffffff), 433, RED, WHITE, 9);
      mk("trujillo", aim(0xffffff), 573, PERU, WHITE, 10);
      mk("piura", shoulder(0xffffff), 453, PERU, WHITE, 11);
      mk("cadiz", aim(0xc0302a), 650, ROY, ROY2, 12);
      mk("constitucion", aim(0xc0302a), 650, ROY, ROY2, 13);
      mk("aragon", charge(0xc0302a), 594, ROY, ROY2, 14);
      mk("royFlee", shoulder(0xc0302a), 900, ROY, ROY2, 15);
      // Men reloading in the firing lines (musket grounded, ramming): a share of each line.
      mk("patLoad", infantryParts({ pose: "rest", hat: "shako", plume: 0xffffff }), 160, COL, WHITE, 22);
      mk("lancers", horseParts({ rider: "lancer" }), 60, (i, r) => new THREE.Color().setHSL(0.07, 0.4, [0.12, 0.2, 0.28, 0.4][i % 4]), COL, 16);
      mk("lancersFoot", charge(0xffffff), 120, COL, WHITE, 17);
      mk("patOfficers", horseParts({ rider: "officer" }), 6, (i, r) => new THREE.Color().setHSL(0.07, 0.35, [0.1, 0.22, 0.32][i % 3]), col(0.62, 0.5, 0.17), 18);
      mk("royOfficers", horseParts({ rider: "officer" }), 4, (i, r) => new THREE.Color().setHSL(0.07, 0.35, [0.1, 0.22][i % 2]), ROY, 19);
      mk("footOfficers", officerParts(), 24, COL, WHITE, 20);
      // Calderón was 17: his own figure, clean-shaven (the shared officer figure draws random facial hair).
      mk("calderon", officerParts({ styles: [""] }), 1, COL, WHITE, 22);
      // Quiteño porters from Chillogallo carrying ammunition and baggage (Naranjo 2022).
      mk("porters", townsfolkParts({ load: true }), 160, (i, r) => new THREE.Color().setHSL([0.02, 0.08, 0.6, 0.12][i % 4], 0.25 + r() * 0.2, 0.2 + r() * 0.2), (i, r) => new THREE.Color().setHSL(0.08, 0.15, 0.1 + r() * 0.1), 21);
      api.C = C;

      // Two patriot guns brought up during the fight (number: estimate).
      api.guns = [fieldGun(), fieldGun()];
      for (const gun of api.guns) site.root.add(gun);

      // Colours carried with the battalions.
      api.flags = [
        new Flag(site.root, "colombia", { crowd: C.paya, index: 6 }), // Lt. Manuel Antonio López, Paya's standard-bearer
        new Flag(site.root, "colombia", { crowd: C.yaguachi, index: 3 }),
        new Flag(site.root, "colombia", { crowd: C.albion, index: 5 }),
        new Flag(site.root, "colombia", { crowd: C.magdalena, index: 3 }),
        new Flag(site.root, "peru", { crowd: C.trujillo, index: 5 }),
        new Flag(site.root, "burgundy", { crowd: C.cadiz, index: 4 }),
        new Flag(site.root, "burgundy", { crowd: C.constitucion, index: 4 }),
        new Flag(site.root, "burgundy", { crowd: C.aragon, index: 4 }),
        new Flag(site.root, "colombia", { crowd: C.patCol, index: 30 }),
        new Flag(site.root, "burgundy", { crowd: C.royCol, index: 10 }),
      ];
      api.smoke = musketSmoke(site, site.root, 420);
      api.smoke.setWind(-0.2, 0.7);

      // Night drizzle (Sucre: "una llovizna"): short streaks around the focus.
      const NR = 5000;
      const rainGeo = new THREE.BufferGeometry();
      const rp = new Float32Array(NR * 6);
      rainGeo.setAttribute("position", new THREE.BufferAttribute(rp, 3));
      const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x9aa6b8, transparent: true, opacity: 0.35 }));
      rain.frustumCulled = false;
      site.root.add(rain);
      const drops = Array.from({ length: NR }, () => [Math.random(), Math.random(), Math.random()]);
      api.rain = rain;
      api.rainFocus = [-380, 600];

      site.onUpdate((dt) => {
        for (const c of Object.values(C)) if (c.meshes[0].visible) c.update(dt);
        api.smoke.update(dt);
        for (const f of api.flags) f.update(dt, ground3);
        if (rain.visible) {
          const [fx, fz] = api.rainFocus;
          const gy = ground3(fx, fz);
          for (let i = 0; i < NR; i++) {
            const d = drops[i];
            d[1] -= dt * 0.35;
            if (d[1] < 0) d[1] += 1;
            const x = fx + (d[0] - 0.5) * 220;
            const z = fz + (d[2] - 0.5) * 220;
            const y = gy + d[1] * 60;
            rp.set([x, y, z, x - 0.2, y - 1.4, z + 0.1], i * 6);
          }
          rainGeo.attributes.position.needsUpdate = true;
        }
        api.tick?.(dt);
      });

      api.ready = true;
      api.buildMs = performance.now() - t0;
      setPhase(api.pending ?? "march");
    },
  });

  // Sun on 24 May 1822 at Quito (declination about +21°): about 25° high in the ENE at 8:00,
  // 45° at 9:30, 68° near noon. The night of the march had no moon after about 9 pm (a crescent
  // three days old, set early in the evening) and was overcast with drizzle: the night light here
  // is a cold, dim fill from the overcast sky, brighter than it was, so the march can be seen.
  const LIGHTS = {
    night: { az: 40, el: 55, color: 0x9fb0d8, sun: 0.5, hemi: 2.3, sky: 0x7383b8, gnd: 0x34343c, exposure: 1.55, fog: 0x4a3a40, fogRange: [1500, 9000] },
    h8: { az: 67, el: 25, color: 0xffe3bd, sun: 2.8, hemi: 1.9, sky: 0xd2dcf2, gnd: 0x6a5a40, exposure: 1.25 },
    h930: { az: 59, el: 45, color: 0xfff1dc, sun: 2.5, hemi: 1.0, exposure: 1.0 },
    h12: { az: 13, el: 68, color: 0xfff6ea, sun: 2.5, hemi: 1.05, exposure: 1.0 },
  };
  function setLight(name, focus) {
    const L = LIGHTS[name];
    const { sun, hemi } = api.light;
    const az = (L.az * Math.PI) / 180;
    const el = (L.el * Math.PI) / 180;
    sun.target.position.set(focus[0], 0, focus[1]);
    sun.position.set(focus[0] + Math.sin(az) * Math.cos(el) * 700, Math.sin(el) * 700, focus[1] - Math.cos(az) * Math.cos(el) * 700);
    sun.color.set(L.color);
    sun.intensity = L.sun;
    hemi.intensity = L.hemi;
    hemi.color.set(L.sky ?? 0xbfd4ff);
    hemi.groundColor.set(L.gnd ?? 0x5a4630);
    api.site.renderer.toneMappingExposure = L.exposure;
    // The valley fades into the map's own haze (story.js skies: day / night fog colours).
    api.far.uniforms.uFog.value.set(L.fog ?? 0xdfe9f3);
    api.far.uniforms.uFogRange.value.set(...(L.fogRange ?? [4000, 20000]));
  }

  const WEST = -Math.PI / 2;
  const EAST = Math.PI / 2;

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    api.tick = null;
    const r = rng(phase.length * 13 + 7);
    const { C } = api;
    const g3 = api.ground3;
    const used = new Set();
    C.patLoad.__n = 0;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      c.fallen.fill(0);
      c.y.fill(0);
      c.action.fill(0);
      for (let i = 0; i < c.count; i++) c.place(i, 0, 0, 0);
    }
    api.smoke.clear();
    api.rain.visible = false;
    for (const gun of api.guns) gun.visible = false;

    // A line of `n` men from instance `from`, centred at (cx, cz), facing `h`, `ranks` deep.
    // Lines bend a little and are never perfectly straight.
    const line = (c, from, n, cx, cz, h, ranks = 2, gap = 0.7) => {
      used.add(c);
      const cols = Math.ceil(n / ranks);
      const fx = Math.sin(h);
      const fz = Math.cos(h);
      const rx = Math.cos(h);
      const rz = -Math.sin(h);
      const bend = (r() - 0.5) * 0.004;
      for (let k = 0; k < n; k++) {
        const a = ((k % cols) - cols / 2) * gap + (r() - 0.5) * 0.25;
        const b = Math.floor(k / cols) * 1.0 + (r() - 0.5) * 0.3 + bend * a * a;
        const i = from + k;
        c.visible[i] = 1;
        c.place(i, cx + rx * a - fx * b, cz + rz * a - fz * b, h + (r() - 0.5) * 0.25);
      }
    };
    // A column on the trail: n men, three abreast, head at trail distance d0, walking north.
    const column = (c, from, n, d0, speed = 0, abreast = 3, rowGap = 1.4) => {
      used.add(c);
      for (let k = 0; k < n; k++) {
        const i = from + k;
        const d = d0 - Math.floor(k / abreast) * rowGap - (r() < 0.04 ? r() * 6 : 0);
        const { p, dir } = pathAt(TRAIL, Math.max(0, d));
        const s = ((k % abreast) - (abreast - 1) / 2) * 0.8 + (r() - 0.5) * 0.3;
        c.visible[i] = 1;
        c.place(i, p[0] + dir[1] * s, p[1] - dir[0] * s, Math.atan2(dir[0], dir[1]));
        if (speed) {
          const ahead = pathAt(TRAIL, d + 200);
          c.route(i, [[ahead.p[0] + dir[1] * s, ahead.p[1] - dir[0] * s]], speed, 0);
        }
      }
    };
    // Hand a share of a line over to men reloading (patLoad), in the same places.
    const loading = (c, from, n, frac) => {
      const L = C.patLoad;
      used.add(L);
      let j = L.__n ?? 0;
      for (let k = 0; k < n && j < L.count; k++) {
        const i = from + k;
        if (!c.visible[i] || c.fallen[i] || r() > frac) continue;
        c.visible[i] = 0;
        L.visible[j] = 1;
        L.place(j, c.x[i], c.z[i], c.heading[i]);
        j++;
      }
      L.__n = j;
    };
    const fall = (c, from, n, p) => {
      for (let k = 0; k < n; k++) if (r() < p) c.fallen[from + k] = 1;
    };
    const advance = (c, from, n, dx, dz, speed = 1.2, delay = 0) => {
      for (let k = 0; k < n; k++) {
        const i = from + k;
        c.moveTo(i, c.x[i] + dx + (r() - 0.5) * 2, c.z[i] + dz + (r() - 0.5) * 2, speed * (0.85 + r() * 0.3), delay + r() * 1.5);
      }
    };
    const firing = [];
    // Men in the front ranks fire at will (recoil, figures.js action 2), about `rate` shots a second;
    // each shot's smoke comes from the man whose musket kicked.
    const fire = (c, rate, front = 0.5) => {
      firing.push(c);
      fireAtWill(c, rate, 0, Math.round(c.count * front), r);
    };
    const startTick = (extra) => {
      let acc = 0;
      api.tick = (dt) => {
        for (const c of firing)
          eachShot(c, (i) => {
            if (c.moving[i] && c.delay[i] <= 0 && c.speed[i] > 1.5) return;
            const h = c.heading[i];
            api.smoke.fire(c.x[i] + Math.sin(h) * 1.4, g3(c.x[i], c.z[i]) + 1.45, c.z[i] + Math.cos(h) * 1.4, Math.sin(h), Math.cos(h));
          });
        acc += dt;
        extra?.(acc, dt);
      };
    };
    const officer = (c, i, x, z, h) => {
      used.add(c);
      c.visible[i] = 1;
      c.place(i, x, z, h);
    };

    if (phase === "march") {
      // Night of 23–24 May: the army climbs in the dark and the drizzle, Alto Magdalena ahead,
      // then Trujillo and Piura, then Paya, Yaguachi and Albion with the ammunition, horses and guns last.
      setLight("night", [-380, 700]);
      api.rain.visible = true;
      api.rainFocus = [-430, 650];
      column(C.patCol, 0, 2971, trailD(150), 1.0);
      column(C.porters, 0, 160, trailD(1150), 1.0, 2);
      officer(C.patOfficers, 0, ...pathAt(TRAIL, trailD(300)).p, Math.PI);
    } else if (phase === "dawn") {
      // About 8:00: the head of the army halts on the slope at about 3,500 m; Quito sees it,
      // and Aymerich sends his battalions up from the city.
      setLight("h8", [200, 0]);
      // Halted to regroup: the battalions close up on the path, six or seven abreast.
      column(C.patCol, 0, 2971, trailD(-150), 0, 7, 0.95);
      column(C.porters, 0, 160, trailD(300), 0, 4, 1.2);
      officer(C.patOfficers, 0, -330, 40, EAST);
      officer(C.patOfficers, 1, -335, 46, EAST);
      // Royalist columns climbing the ravines from the city (east, lower).
      used.add(C.royCol);
      const lanes = [[-60, 960], [70, 1040], [200, 990]];
      for (let k = 0; k < C.royCol.count; k++) {
        const lane = lanes[k % 3];
        const row = Math.floor(k / 9);
        const x = lane[1] + row * 1.5 + (r() - 0.5) * 0.6;
        const z = lane[0] + ((k % 9) / 3 - 1) * 0.9 + Math.sin(row / 20) * 6;
        C.royCol.visible[k] = 1;
        C.royCol.place(k, x, z, WEST);
        C.royCol.moveTo(k, x - 120, z, 0.6, 0);
      }
      officer(C.royOfficers, 0, 1080, 60, WEST);
      officer(C.royOfficers, 1, 900, -170, WEST);
    } else {
      // Fighting phases share a layout: patriot line on the upper slope (x < 0) facing east,
      // royalists coming up from the east and facing west.
      const crisis = phase === "crisis";
      const late = phase === "albion" || phase === "rout";
      // Paya's leading company first met the royalists at 9:30 (Sucre).
      if (phase === "contact") {
        setLight("h930", [0, 0]);
        line(C.paya, 0, 120, -55, -10, EAST, 2);
        line(C.trujillo, 0, 573, -95, 40, EAST, 3);
        advance(C.trujillo, 0, 573, 25, -5, 1.1, 2);
        line(C.yaguachi, 0, 260, -210, 160, EAST, 3);
        line(C.piura, 0, 453, -240, 260, EAST, 4);
        line(C.payaRes, 0, 300, -190, -40, EAST, 4);
        line(C.cadiz, 0, 650, 95, -50, WEST, 6);
        line(C.constitucion, 0, 650, 110, 60, WEST, 6);
        line(C.aragon, 0, 594, 330, 30, WEST, 8);
        fire(C.paya, 9, 0.5);
        fire(C.cadiz, 12, 0.34);
        fire(C.constitucion, 10, 0.34);
        fire(C.trujillo, 6, 0.34);
        officer(C.patOfficers, 0, -260, 20, EAST);
        officer(C.royOfficers, 0, 260, -20, WEST);
        let done = false;
        startTick((t) => {
          if (!done && t > 6) {
            done = true;
            fall(C.paya, 0, 120, 0.12);
          }
        });
      } else if (crisis) {
        // Trujillo gives way and Piura leaves the field; Yaguachi comes in beside Paya; the
        // reserve company of Paya charges with the bayonet when the cartridges run out.
        setLight("h930", [-40, 40]);
        line(C.paya, 0, 120, -50, -10, EAST, 2);
        fall(C.paya, 0, 120, 0.22);
        line(C.yaguachi, 0, 260, -45, 72, EAST, 3, 0.65);
        fall(C.yaguachi, 0, 260, 0.1);
        loading(C.yaguachi, 0, 260, 0.3);
        line(C.trujillo, 0, 573, -80, 150, EAST, 3);
        for (let i = 0; i < 573; i++) {
          C.trujillo.heading[i] = WEST + (r() - 0.5) * 0.8;
          C.trujillo.moveTo(i, -380 + (r() - 0.5) * 80, 420 + r() * 200, 1.6 + r(), r() * 3);
        }
        line(C.piura, 0, 453, -300, 330, WEST, 4);
        advance(C.piura, 0, 453, -60, 260, 1.3, 1);
        line(C.payaRes, 0, 300, -104, 12, EAST, 3);
        advance(C.payaRes, 0, 300, 90, 0, 2.2, 2);
        line(C.lancersFoot, 0, 120, -110, 45, EAST, 2);
        line(C.cadiz, 0, 650, 55, -35, WEST, 6);
        line(C.constitucion, 0, 650, 60, 65, WEST, 6);
        fall(C.cadiz, 0, 200, 0.1);
        fall(C.constitucion, 0, 200, 0.12);
        line(C.aragon, 0, 594, 330, 30, WEST, 8);
        fire(C.paya, 4, 0.5);
        fire(C.yaguachi, 5, 0.5);
        fire(C.cadiz, 14, 0.34);
        fire(C.constitucion, 14, 0.34);
        // Lt. Abdón Calderón, 3rd company of Yaguachi: four wounds, stayed in the fight (Sucre).
        // His place in the line is an estimate: at the north end, in front of his company.
        line(C.calderon, 0, 1, -41, 50, EAST, 1);
        line(C.footOfficers, 1, 3, -48, -5, EAST, 1);
        const [g1, g2] = api.guns;
        for (const [gun, z] of [[g1, 30], [g2, 44]]) {
          gun.visible = true;
          gun.position.set(-75, g3(-75, z) - 0.1, z);
          gun.rotation.y = EAST;
        }
        officer(C.patOfficers, 0, -200, 30, EAST);
        officer(C.royOfficers, 0, 200, -10, WEST);
        let gunT = 0;
        startTick((t, dt) => {
          gunT += dt;
          if (gunT > 3.5) {
            gunT = 0;
            for (const gun of api.guns) api.smoke.fire(gun.position.x + 1.5, gun.position.y + 0.9, gun.position.z, 1, 0), api.smoke.fire(gun.position.x + 3, gun.position.y + 1, gun.position.z, 1, 0);
          }
        });
      } else if (late) {
        // The Aragón climbs on the north to get above and behind the patriot line; the Albion,
        // coming up last with the ammunition, attacks it from higher ground; the Magdalena joins.
        const rout = phase === "rout";
        setLight(rout ? "h12" : "h930", rout ? [300, 0] : [-250, -220]);
        line(C.paya, 0, 120, -40, -10, EAST, 2);
        fall(C.paya, 0, 120, 0.25);
        line(C.yaguachi, 0, 260, -35, 70, EAST, 2);
        fall(C.yaguachi, 0, 260, 0.18);
        if (phase === "albion") loading(C.yaguachi, 0, 260, 0.25);
        line(C.payaRes, 0, 300, 30, 0, EAST, 3);
        fall(C.payaRes, 0, 300, 0.08);
        line(C.calderon, 0, 1, -31, 50, EAST, 1);
        C.calderon.fallen[0] = 1; // Calderón, wounded a fourth time, fell at the end of the fight (López)
        if (!rout) {
          line(C.aragon, 0, 594, -205, -230, WEST * 1.08, 5, 0.65);
          advance(C.aragon, 0, 594, -10, 2, 0.5, 0);
          line(C.albion, 0, 433, -290, -205, EAST * 1.1, 3, 0.65);
          advance(C.albion, 0, 433, 28, -3, 1.0, 1);
          line(C.magdalena, 0, 314, -260, -420, Math.PI * 0.9, 3, 0.65);
          advance(C.magdalena, 0, 314, 30, 120, 2.0, 3);
          line(C.cadiz, 0, 650, 70, -35, WEST, 6);
          line(C.constitucion, 0, 650, 75, 65, WEST, 6);
          fall(C.cadiz, 0, 220, 0.16);
          fall(C.constitucion, 0, 220, 0.18);
          fire(C.albion, 16, 0.5);
          fire(C.aragon, 4, 0.3);
          fire(C.cadiz, 6, 0.3);
          fire(C.yaguachi, 4, 0.5);
          let stage = 0;
          startTick((t) => {
            // The Aragón's leading companies fall under the Albion's fire.
            if (stage === 0 && t > 5) (stage = 1), fall(C.aragon, 0, 594, 0.12);
            if (stage === 1 && t > 10) (stage = 2), fall(C.aragon, 0, 594, 0.08);
          });
          officer(C.patOfficers, 0, -350, -170, EAST);
          officer(C.patOfficers, 1, -150, 60, EAST);
        } else {
          // Midday: the royalist line breaks and runs down to the city; the patriots follow.
          line(C.cadiz, 0, 650, 120, -35, WEST, 6);
          line(C.constitucion, 0, 650, 125, 65, WEST, 6);
          line(C.aragon, 0, 594, -200, -230, EAST, 5);
          for (const [c, p] of [[C.cadiz, 0.22], [C.constitucion, 0.22], [C.aragon, 0.24]]) {
            fall(c, 0, c.count, p);
            for (let i = 0; i < c.count; i++) {
              if (c.fallen[i]) continue;
              if (r() < 0.25) {
                c.visible[i] = 0; // taken prisoner or already gone
                continue;
              }
              c.heading[i] = EAST;
              c.x[i] += 30 + r() * 60;
              c.route(i, [[c.x[i] + 260 + r() * 200, c.z[i] + (r() - 0.5) * 120], [1400 + r() * 300, c.z[i] * 0.5 + (r() - 0.5) * 300]], 2.2 + r() * 1.4, r() * 2);
            }
          }
          line(C.albion, 0, 433, -300, -190, EAST, 3);
          fall(C.albion, 0, 433, 0.06);
          advance(C.albion, 0, 433, 380, 120, 1.6, 2);
          line(C.magdalena, 0, 314, -60, -120, EAST, 3);
          advance(C.magdalena, 0, 314, 520, 40, 2.2, 1);
          advance(C.payaRes, 0, 300, 300, 0, 1.8, 3);
          for (let i = 0; i < C.yaguachi.count; i++) if (!C.yaguachi.fallen[i] && r() < 0.5) C.yaguachi.moveTo(i, C.yaguachi.x[i] + 200, C.yaguachi.z[i], 1.5, 3 + r() * 3);
          fire(C.albion, 3, 0.4);
          startTick();
          officer(C.patOfficers, 0, -60, 20, EAST);
          officer(C.patOfficers, 1, -66, 26, EAST);
        }
      }
    }
    for (const c of Object.values(C)) {
      const on = used.has(c);
      for (const mesh of c.meshes) mesh.visible = on;
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
