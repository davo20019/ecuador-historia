// Real Alto (Chanduy, Santa Elena), Valdivia 3, c. 2500 a. C.
// Sources (see /capitulo-1/fuentes.html#realalto): Lathrap, Marcos & Zeidler 1977; Marcos 1988;
// The Met, "Real Alto". At its largest the village covered about 12.4 ha: 80–100 elliptical houses,
// about 12 x 8 m, in a band around a rectangular central plaza, with two ceremonial mounds facing each
// other across it (the "Charnel House" with burials, and the "Fiesta House" to the east with feasting
// remains). Wall and roof construction, mound height and the exact orientation are estimates.
import * as THREE from "three";
import { SiteLayer, rng, addSun } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import {
  at, cyl, sph, merge, ground3, lowest,
  daubTex, thatchTex, earthTex, clayTex, weaveTex, woodTex,
  personKind, cottonTint, Idle, plantKind, plantKinds, plants, scatter, hearths,
  lazy, keepSeated,
} from "@scenes/ch1-common";

// Coordinates of the site (Wikipedia, from the site records); the plan is centered on it.
export const ORIGIN = [-80.6536, -2.3653];

// Village plan, local meters (+x east, +z south). About 400 x 310 m = 12.4 ha.
const HALF = [155, 200]; // outer half-widths of the house band
const BAND = 46; // depth of the band of houses
const MOUNDS = {
  charnel: { x: -48, z: 0, w: 30, d: 22, h: 2.2, house: [10, 7] },
  fiesta: { x: 48, z: 0, w: 34, d: 24, h: 2.2, house: [14, 9] },
};
// The house shown up close.
const FOCUS_HOUSE = 8;

// Point on a rounded rectangle (superellipse) at angle a, scaled.
const ring = (a, k = 1) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const p = 4;
  const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * HALF[0] * k;
  const z = Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * HALF[1] * k;
  return [x, z];
};

// Fields outside the village (maize and gardens; placement is an estimate): cx, cz, w, d, angle.
const FIELDS = [[300, -60, 140, 220, 0.1], [260, 230, 160, 110, -0.2], [-290, 150, 130, 180, 0.15], [-40, 320, 220, 90, 0.05]];
// Paths out to the fields and toward the shore (estimate).
const PATHS = [[[150, 0], [240, -40], [400, -80], [620, -120]], [[0, 200], [-30, 300], [-60, 700]], [[-150, 40], [-280, 120], [-700, 200]], [[-30, -200], [-10, -420], [40, -800]]];
// Hearths in front of the houses (every sixth house and the focus house) and for the feast.
const homeHearths = (houses) => houses.filter((_, i) => i % 6 === 1 || i === FOCUS_HOUSE).map((hs) => {
  const toC = Math.atan2(-hs.z, -hs.x);
  return [hs.x + Math.cos(toC) * 9 + Math.sin(toC) * 3, hs.z + Math.sin(toC) * 9 - Math.cos(toC) * 3];
});
const FEAST_HEARTHS = [[70, -14], [72, 12], [84, 0], [64, 2]];

// ---- Ground -----------------------------------------------------------------
// One draped mesh for the whole scene, colored in the shader from smooth noise plus soft masks
// painted in local meters (wear, fields, dark soil, ash, shell, plaza). The noise has no repeat, so
// there is no tiling at any distance, and the fine detail fades out with distance (no shimmer).
const GROUND_HALF = 1650; // half-size of the ground mesh, m
const MASK_HALF = 900; // half-size of the mask canvases, m
const LIFT = 1.2; // the scene convention: the period ground sits 1.2 m above groundAt

// Grid axis: 4 m cells over the village, growing to 30 m toward the edge.
function axis() {
  const pos = [0];
  let x = 0;
  let step = 4;
  while (x < GROUND_HALF) {
    if (x >= 320) step = Math.min(30, step * 1.07);
    x = Math.min(GROUND_HALF, x + step);
    pos.push(x);
  }
  return [...pos.slice(1).reverse().map((v) => -v), ...pos];
}

// Soft masks, painted with stacked strokes and gradients (no canvas filters).
function groundMasks(houses) {
  const W = 2048;
  const P = (x, z) => [(x / (2 * MASK_HALF) + 0.5) * W, (z / (2 * MASK_HALF) + 0.5) * W];
  const S = (m) => (m / (2 * MASK_HALF)) * W;
  const layer = (draw) => {
    const c = document.createElement("canvas");
    c.width = c.height = W;
    const g = c.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, W);
    g.fillStyle = g.strokeStyle = "#fff";
    g.lineCap = g.lineJoin = "round";
    draw(g);
    return g.getImageData(0, 0, W, W).data;
  };
  const r = rng(808);
  const spot = (g, x, z, rad, a, ry = rad, rot = 0) => {
    const [px, py] = P(x, z);
    g.save();
    g.translate(px, py);
    g.rotate(rot);
    g.scale(1, ry / rad);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, S(rad));
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(0.5, `rgba(255,255,255,${a * 0.7})`);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(-S(rad), -S(rad), S(rad) * 2, S(rad) * 2);
    g.restore();
  };
  const shape = (g, k, a) => {
    g.globalAlpha = a;
    g.beginPath();
    for (let i = 0; i <= 96; i++) g.lineTo(...P(...ring((i / 96) * Math.PI * 2, k)));
    g.fill();
    g.globalAlpha = 1;
  };
  // A soft line: a few strokes of decreasing width.
  const line = (g, pts, width, a) => {
    for (const [f, al] of [[2.6, 0.18], [1.6, 0.3], [1, 0.55]]) {
      g.globalAlpha = a * al;
      g.lineWidth = S(width * f);
      g.beginPath();
      pts.forEach(([x, z], i) => g.lineTo(...P(x, z)));
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  // Wandering polyline through the given points.
  const wander = (pts, step = 12, amp = 3) => {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const nx = -(z1 - z0);
        const nz = x1 - x0;
        const l = Math.hypot(nx, nz) || 1;
        const j = k === 0 ? 0 : (r() - 0.5) * amp;
        out.push([x0 + (x1 - x0) * t + (nx / l) * j, z0 + (z1 - z0) * t + (nz / l) * j]);
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  };
  const door = (hs, d, side = 0) => {
    const toC = Math.atan2(-hs.z, -hs.x);
    return [hs.x + Math.cos(toC) * d - Math.sin(toC) * side, hs.z + Math.sin(toC) * d + Math.cos(toC) * side];
  };
  const hearthPts = [...homeHearths(houses), ...FEAST_HEARTHS];

  // R: wear (trodden, packed earth).
  const wear = layer((g) => {
    for (const [k, a] of [[0.83, 0.2], [0.8, 0.25], [0.77, 0.3]]) shape(g, k, a);
    for (const hs of houses) spot(g, ...door(hs, 3), 13, 0.75, 10, -Math.atan2(-hs.z, -hs.x));
    // Paths from door to door along the band, and from each door out to the plaza.
    const inner = houses.filter((_, i) => i % 2 === 0).map((hs) => door(hs, 9));
    const outer = houses.filter((_, i) => i % 2 === 1).map((hs) => door(hs, 7));
    for (const ring2 of [inner, outer]) line(g, wander([...ring2, ring2[0]], 10, 2.5), 2.6, 0.8);
    houses.forEach((hs, i) => {
      if (i % 3 === 0) line(g, wander([door(hs, 5), door(hs, 30 + r() * 10, (r() - 0.5) * 8)], 8, 2), 1.8, 0.6);
    });
    for (const m of Object.values(MOUNDS)) spot(g, m.x, m.z, m.w * 0.95, 0.9, m.d * 0.95);
    for (const p of PATHS) line(g, wander(p, 14, 6), 2.2, 0.9);
  });
  // G: tilled fields, as a few plots of different ages in each area.
  const fields = layer((g) => {
    for (const [cx, cz, fw, fd, ang] of FIELDS)
      for (let k = 0; k < 4; k++) {
        const ox = (r() - 0.5) * fw * 0.5;
        const oz = (r() - 0.5) * fd * 0.5;
        const w = fw * (0.45 + r() * 0.2);
        const d = fd * (0.45 + r() * 0.2);
        const a = 0.45 + r() * 0.5;
        g.save();
        g.translate(...P(cx + ox, cz + oz));
        g.rotate(ang + (r() - 0.5) * 0.2);
        for (const [f, al] of [[1.08, 0.25], [1.0, 0.35], [0.92, 0.4]]) {
          g.globalAlpha = a * al;
          g.beginPath();
          for (let i = 0; i < 8; i++) {
            const t = (i / 8) * Math.PI * 2 + Math.PI / 8;
            g.lineTo(Math.sign(Math.cos(t)) * S(w / 2) * f + (r() - 0.5) * S(6), Math.sign(Math.sin(t)) * S(d / 2) * f + (r() - 0.5) * S(6));
          }
          g.fill();
        }
        g.restore();
      }
  });
  // B: dark, organic soil and refuse around the houses, heavier behind them (estimate).
  const dark = layer((g) => {
    for (const [k, a] of [[1.08, 0.12], [1.02, 0.12]]) shape(g, k, a);
    for (const hs of houses) {
      spot(g, ...door(hs, 0), 11, 0.5, 9, -Math.atan2(-hs.z, -hs.x));
      spot(g, ...door(hs, 7, (r() - 0.5) * 4), 5 + r() * 2, 0.35);
      spot(g, ...door(hs, -9, (r() - 0.5) * 6), 6 + r() * 4, 0.55);
    }
  });
  const ash = layer((g) => {
    for (const [x, z] of hearthPts) {
      spot(g, x, z, 3.2, 0.5);
      spot(g, x, z, 1.4, 1);
    }
  });
  const shell = layer((g) => {
    for (const [k, a] of [[1.06, 0.1], [0.98, 0.15]]) shape(g, k, a);
    for (const hs of houses) {
      spot(g, ...door(hs, -9, (r() - 0.5) * 6), 7, 0.8);
      spot(g, ...door(hs, 6), 6, 0.35);
    }
  });
  const plaza = layer((g) => {
    for (const [k, a] of [[0.8, 0.3], [0.77, 0.35], [0.74, 0.35]]) shape(g, k, a);
  });
  const pack = (a, b, c) => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = W;
    const g = cv.getContext("2d");
    const img = g.createImageData(W, W);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = a[i];
      img.data[i + 1] = b[i];
      img.data[i + 2] = c[i];
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return [pack(wear, fields, dark), pack(ash, shell, plaza)];
}

const GROUND_GLSL = /* glsl */ `
uniform sampler2D uMaskA;
uniform sampler2D uMaskB;
varying vec2 vLocal;
float gHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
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
// Scattered small spots (pebbles, shell): one candidate per cell of size 1/freq.
float gSpots(vec2 p, float freq, float density, float rad) {
  vec2 c = floor(p * freq); vec2 f = fract(p * freq);
  float h = gHash(c + 3.7);
  vec2 o = vec2(gHash(c + 11.3), gHash(c + 29.1)) * 0.7 + 0.15;
  float r = rad * (0.6 + 0.8 * gHash(c + 51.7));
  return step(h, density) * smoothstep(r, r * 0.55, length((f - o) * vec2(1.0, 1.0 + 0.6 * gHash(c + 7.9))));
}
float gH; // small-scale relief in meters, for the bump in normal_fragment_maps
float gW; // meters per pixel
vec4 groundColor(vec2 p) {
  float w = length(fwidth(p)); // meters per pixel
  gW = w;
  float aMid = 1.0 - smoothstep(1.5, 6.0, w);
  float aSm = 1.0 - smoothstep(0.35, 1.4, w);
  float aFine = 1.0 - smoothstep(0.06, 0.3, w);
  float aGrain = 1.0 - smoothstep(0.015, 0.07, w);
  vec2 warp = vec2(gFbm(p * 0.05), gFbm(p * 0.05 + 31.0)) - 0.5;
  vec2 q = p + warp * 7.0;
  vec2 muv = vec2(q.x / ${(2 * MASK_HALF).toFixed(1)} + 0.5, 0.5 - q.y / ${(2 * MASK_HALF).toFixed(1)});
  vec3 mA = texture2D(uMaskA, muv).rgb; // wear, field, dark soil
  vec3 mB = texture2D(uMaskB, muv).rgb; // ash, shell, plaza
  float nLow = gFbm(p * 0.006);
  float nMid = mix(0.5, gFbm(p * 0.045 + 5.0), aMid);
  float nSm = mix(0.5, gFbm(p * 0.33 + 9.0), aSm);
  float nFine = mix(0.5, gFbm(p * 2.2), aFine);
  float nGrain = mix(0.5, gNoise(p * 13.0), aGrain);
  float nGrain2 = mix(0.5, gNoise(p * 37.0 + 3.0), aGrain);

  // Dry coastal scrub: bare tan soil between clumps of straw-colored and grey-green grass.
  vec3 soil = mix(gLin(vec3(0.62, 0.52, 0.38)), gLin(vec3(0.56, 0.45, 0.33)), smoothstep(0.3, 0.7, nLow));
  vec3 straw = gLin(vec3(0.67, 0.61, 0.43));
  vec3 sage = gLin(vec3(0.46, 0.46, 0.31));
  float grass = smoothstep(0.3, 0.72, nMid * 0.5 + nSm * 0.5 + (nLow - 0.5) * 0.15);
  // Up close the grass breaks into separate tufts with soil between them.
  float tuft = gSpots(p, 1.6, 0.85, 0.42) * 0.6 + gSpots(p + 5.3, 3.1, 0.7, 0.4) * 0.4;
  grass = mix(grass, grass * smoothstep(0.1, 0.5, tuft + grass * 0.35), aFine);
  vec3 col = mix(soil, mix(straw, sage, smoothstep(0.35, 0.75, nSm * 0.5 + nFine * 0.5)), grass * 0.85);
  col *= 0.9 + 0.2 * nFine;
  float h = grass * 0.03 * nFine;

  // Tilled fields: brown loose soil.
  // Tilled fields: loose brown soil heaped in rows of hills, with weeds coming back in the older
  // plots (lower mask values).
  float fld = smoothstep(0.25, 0.7, mA.g + (nMid - 0.5) * 0.3);
  float rowsA = 1.0 - smoothstep(0.08, 0.3, w);
  float rows = sin((p.y + p.x * 0.08 + (nSm - 0.5) * 1.2) * 6.2832 / 1.1) * 0.5 + 0.5;
  vec3 tilled = gLin(vec3(0.57, 0.46, 0.33)) * (0.9 + 0.2 * nSm) * mix(1.0, 0.82 + 0.3 * rows, rowsA);
  tilled = mix(tilled, mix(straw, sage, nFine), smoothstep(0.5, 0.9, nSm * 0.3 + nMid * 0.4 + (1.0 - mA.g) * 0.5) * 0.7);
  col = mix(col, tilled, fld);

  // Trodden, packed earth: lighter and smoother in the plaza and on the paths, darker around the
  // houses, with a few surviving tufts where feet pass less often.
  float wr = mA.r + (nMid - 0.5) * 0.3 + (nSm - 0.5) * 0.35;
  float wear = smoothstep(0.2, 0.7, wr);
  vec3 packed = mix(gLin(vec3(0.60, 0.50, 0.37)), gLin(vec3(0.71, 0.63, 0.49)), clamp(mB.b + smoothstep(0.75, 1.0, mA.r) * 0.5, 0.0, 1.0));
  packed *= (0.9 + 0.16 * nMid) * (0.88 + 0.14 * nSm + 0.1 * nFine);
  float keep = (1.0 - smoothstep(0.3, 0.9, wr)) * aFine * gSpots(p + 2.1, 1.3, 0.5, 0.35);
  col = mix(col, packed, wear * (1.0 - keep * 0.8));
  h = mix(h, 0.02 * nFine, wear);

  // Dark soil with refuse around the houses.
  float dk = smoothstep(0.12, 0.75, mA.b + (nSm - 0.5) * 0.4 + (nFine - 0.5) * 0.2);
  col = mix(col, gLin(vec3(0.40, 0.33, 0.26)) * (0.85 + 0.3 * nFine), dk * 0.85);

  // Ash and charcoal at the hearths.
  float ash = smoothstep(0.1, 0.7, mB.r + (nFine - 0.5) * 0.3);
  col = mix(col, gLin(vec3(0.55, 0.53, 0.50)) * (0.9 + 0.2 * nGrain), ash * 0.8);
  col = mix(col, gLin(vec3(0.16, 0.14, 0.12)), smoothstep(0.85, 1.0, mB.r) * 0.8);

  // Close up: shell fragments in the refuse, small stones on the trodden earth.
  float sh = gSpots(p, 4.0, mB.g * 0.6, 0.1) * aFine;
  col = mix(col, gLin(vec3(0.88, 0.85, 0.78)), sh * 0.85);
  float pb = gSpots(p + 17.0, 6.0, 0.05 + wear * 0.12, 0.14) * aFine;
  col = mix(col, gLin(vec3(0.47, 0.43, 0.38)) * (0.75 + 0.5 * gHash(floor((p + 17.0) * 6.0))), pb * 0.75);
  col *= (0.92 + 0.16 * nGrain) * (0.95 + 0.1 * nGrain2);
  h += (nGrain - 0.5) * 0.006 + (nGrain2 - 0.5) * 0.003;
  gH = h;

  // Fade out toward the edge of the mesh, into the map imagery.
  float d = length(p);
  float a = 1.0 - smoothstep(${(GROUND_HALF * 0.72).toFixed(1)}, ${(GROUND_HALF * 0.97).toFixed(1)}, d);
  return vec4(col, a);
}
`;

// MeshStandardMaterial colored by groundColor() at the local position (also used for the mounds,
// so their earth matches the plaza around them), with a small bump from the same noise.
function groundMaterial(maskA, maskB, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, ...opts });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uMaskA = { value: maskA };
    sh.uniforms.uMaskB = { value: maskB };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vLocal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = (modelMatrix * vec4(position, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\n" + GROUND_GLSL)
      .replace("#include <map_fragment>", "vec4 gc = groundColor(vLocal);\ndiffuseColor.rgb *= gc.rgb;\ndiffuseColor.a *= gc.a;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          float hb = gH * (1.0 - smoothstep(0.03, 0.2, gW)) * 2.5;
          vec3 sx = dFdx(-vViewPosition);
          vec3 sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal);
          vec3 r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(hb) * r1 + dFdy(hb) * r2);
          normal = normalize(abs(det) * normal - grad);
        }`,
      );
  };
  return mat;
}

function villageGround(site, houses) {
  const xs = axis();
  const n = xs.length;
  // Cell index lookup in 1 m steps.
  const lut = new Int32Array(2 * GROUND_HALF + 1);
  for (let m = 0, i = 0; m <= 2 * GROUND_HALF; m++) {
    while (i < n - 2 && xs[i + 1] <= m - GROUND_HALF) i++;
    lut[m] = i;
  }
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * n * 3);
  const nor = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3;
      pos[k] = xs[i];
      pos[k + 2] = xs[j];
      nor[k + 1] = 1;
    }
  const idx = new Uint32Array((n - 1) * (n - 1) * 6);
  let t = 0;
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      idx.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], t);
      t += 6;
    }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), GROUND_HALF * 1.5);

  const [maskA, maskB] = groundMasks(houses);
  const mat = groundMaterial(maskA, maskB, { transparent: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  site.root.add(mesh);

  // site.groundAt becomes the surface of this mesh (minus LIFT), so everything seated with the
  // usual +1.2 stands exactly on it. Each vertex takes the highest terrain around it, so the map's
  // own terrain never shows through.
  const raw = site.groundAt.bind(site);
  const hgt = new Float32Array(n * n);
  let ready = false;
  site.groundAt = (x, z) => {
    if (!ready || Math.abs(x) >= GROUND_HALF || Math.abs(z) >= GROUND_HALF) return raw(x, z);
    const i = lut[Math.floor(x + GROUND_HALF)];
    const j = lut[Math.floor(z + GROUND_HALF)];
    const u = (x - xs[i]) / (xs[i + 1] - xs[i]);
    const v = (z - xs[j]) / (xs[j + 1] - xs[j]);
    const h = (a, b) => hgt[b * n + a];
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v - LIFT;
  };
  const drape = () => {
    let ok = true;
    for (let j = 0; j < n; j++) {
      const cz = (xs[Math.min(n - 1, j + 1)] - xs[Math.max(0, j - 1)]) / 4;
      for (let i = 0; i < n; i++) {
        const cx = (xs[Math.min(n - 1, i + 1)] - xs[Math.max(0, i - 1)]) / 4;
        const x = xs[i];
        const z = xs[j];
        let y = -Infinity;
        const s = cx > 5 ? [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
        for (const [a, b] of s) {
          const e = raw(x + a * cx, z + b * cz);
          if (e == null) ok = false;
          else if (e > y) y = e;
        }
        if (y === -Infinity) y = 0;
        y += LIFT + 0.12 + cx * 0.01;
        hgt[j * n + i] = y;
        pos[(j * n + i) * 3 + 1] = y;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    ready = true;
    return ok;
  };
  return { mesh, drape, maskA, maskB };
}


// Houses along the band, long axis along it, doors toward the plaza.
function layoutHouses(rand) {
  const out = [];
  const N = 92;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (rand() - 0.5) * 0.02;
    const k = i % 2 ? 0.96 : 0.86;
    const [x, z] = ring(a, k + (rand() - 0.5) * 0.03);
    const [x2, z2] = ring(a + 0.01, k);
    const rot = Math.atan2(x2 - x, z2 - z); // tangent
    out.push({ x, z, rot, s: 0.92 + rand() * 0.16 });
  }
  return out;
}

// One elliptical house: daub walls on posts and a high thatched roof with eaves (shape: estimate
// after the excavated post-hole plans; Lathrap's reconstructions show a tall thatch roof). The roof
// is hipped over the ellipse, rising to a short ridge along the long axis, with uneven thatch.
function roofGeo(a, b, ridge, rise, y0, segA = 48, segT = 12) {
  const r = rng(61);
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segT; i++) {
    const t = i / segT;
    // Slightly convex: the thatch bellies out a little on its way to the ridge.
    const s = Math.pow(1 - Math.pow(t, 1.4), 0.8);
    const y = y0 + rise * t;
    for (let k = 0; k <= segA; k++) {
      const th = (k / segA) * Math.PI * 2;
      const bump = i === 0 || i === segT || k === segA ? 1 : 1 + (r() - 0.5) * 0.03;
      const x = a * s * Math.cos(th) * bump;
      const z = (ridge + (b - ridge) * s) * Math.sin(th) * bump;
      pos.push(x, y, z);
      uv.push((k / segA) * 16, t * 3.2);
    }
  }
  const row = segA + 1;
  for (let i = 0; i < segT; i++)
    for (let k = 0; k < segA; k++) {
      const p0 = i * row + k;
      idx.push(p0, p0 + row, p0 + 1, p0 + 1, p0 + row, p0 + row + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Weld the normals across the seam so it does not show as a crease.
  const n = g.attributes.normal;
  for (let i = 0; i <= segT; i++) {
    const a0 = i * row;
    const a1 = a0 + segA;
    const v = new THREE.Vector3(n.getX(a0) + n.getX(a1), n.getY(a0) + n.getY(a1), n.getZ(a0) + n.getZ(a1)).normalize();
    n.setXYZ(a0, v.x, v.y, v.z);
    n.setXYZ(a1, v.x, v.y, v.z);
  }
  return g;
}
// The hanging edge of the thatch: a short skirt with a ragged hem.
function fringeGeo(a, b, y0, depth, seg = 96) {
  const r = rng(62);
  const pos = [];
  const uv = [];
  const idx = [];
  for (let k = 0; k <= seg; k++) {
    const th = (k / seg) * Math.PI * 2;
    const c = Math.cos(th);
    const sn = Math.sin(th);
    const d = depth * (0.7 + (k === seg ? 0.3 : r() * 0.6));
    pos.push(a * c, y0, b * sn, a * c * 1.02, y0 - d, b * sn * 1.02);
    uv.push((k / seg) * 32, 0, (k / seg) * 32, 0.5);
  }
  for (let k = 0; k < seg; k++) {
    const p0 = k * 2;
    idx.push(p0, p0 + 2, p0 + 1, p0 + 1, p0 + 2, p0 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function houseGeos() {
  const H = 2.0;
  const walls = new THREE.CylinderGeometry(1, 1, H + 8, 40, 1, true).translate(0, (H - 8) / 2, 0).scale(4, 1, 6);
  // Roof of about 4.5 m over 2 m walls, overhanging them by about 0.6 m.
  const roof = roofGeo(4.6, 6.6, 1.4, 4.5, H - 0.1);
  const fringe = fringeGeo(4.6, 6.6, H - 0.1, 0.35);
  // Ridge cap: a bundle of thatch along the ridge.
  const cap = new THREE.CylinderGeometry(0.2, 0.2, 2.5, 8, 1).rotateX(Math.PI / 2).translate(0, H - 0.1 + 4.5 - 0.08, 0);
  // Door opening on the side facing the plaza (+x local), a dark recess, and its frame posts.
  const door = new THREE.BoxGeometry(0.3, 1.7, 1.05).translate(3.9, 0.85, 0);
  const posts = merge([
    at(cyl(0.07, 0.08, 2.0, 6), 3.98, 1.0, -0.62),
    at(cyl(0.07, 0.08, 2.0, 6), 3.98, 1.0, 0.62),
    at(cyl(0.06, 0.06, 1.4, 6), 3.98, 1.95, 0, Math.PI / 2),
  ]);
  return { walls, roof: merge([roof, fringe, cap]), door, posts, H };
}

// A closed-top body of revolution over an ellipse, from a profile of [radius, y] (bottom to top),
// wound so the faces point outward. The flat top keeps straight-up normals.
function ringsGeo(prof, a, b, seg = 56) {
  const pos = [];
  const idx = [];
  for (const [r, y] of prof)
    for (let k = 0; k <= seg; k++) {
      const th = (k / seg) * Math.PI * 2;
      pos.push(a * r * Math.cos(th), y, b * r * Math.sin(th));
    }
  const row = seg + 1;
  for (let i = 0; i < prof.length - 1; i++)
    for (let k = 0; k < seg; k++) {
      const p0 = i * row + k;
      idx.push(p0, p0 + row, p0 + 1, p0 + 1, p0 + row, p0 + row + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const top = prof[prof.length - 1][1];
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) if (Math.abs(g.attributes.position.getY(i) - top) < 1e-4 && i >= (prof.length - 2) * row) n.setXYZ(i, 0, 1, 0);
  return g;
}

function mound(m, mats) {
  const g = new THREE.Group();
  // Truncated elliptical earth platform; it continues 8 m below to hide slopes.
  const geo = ringsGeo([[1.04, -8], [1.0, 0], [0.97, m.h * 0.3], [0.88, m.h * 0.85], [0.85, m.h], [0.55, m.h], [0, m.h]], m.w / 2, m.d / 2);
  const body = new THREE.Mesh(geo, mats.mound);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  // Steps cut into the side facing the plaza center.
  const dir = m.x < 0 ? 1 : -1;
  for (let k = 0; k < 4; k++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(2.2, (m.h * (k + 1)) / 4, 3), mats.mound);
    st.position.set(dir * (m.w / 2 - 1 - k * 1.1), (m.h * (k + 1)) / 8, 0);
    st.castShadow = st.receiveShadow = true;
    g.add(st);
  }
  // The building on top.
  const [hw, hd] = m.house;
  const hg = houseGeos();
  const sx = hd / 8;
  const sz = hw / 12;
  const house = new THREE.Group();
  for (const [geo, mat] of [[hg.walls, mats.daub], [hg.roof, mats.thatch], [hg.door, mats.dark], [hg.posts, mats.wood]]) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    house.add(mesh);
  }
  house.scale.set(sx, 1, sz);
  house.position.y = m.h;
  house.rotation.y = dir > 0 ? 0 : Math.PI;
  g.add(house);
  g.position.set(m.x, 0, m.z);
  return g;
}

export function realAltoLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-realalto",
    lngLat: ORIGIN,
    minZoom: 12,
    build: lazy((site) => {
      const rand = rng(2500);
      // Late-morning coastal sun from the east-northeast, hazy.
      const { sun, hemi } = addSun(site, { azimuth: 75, elevation: 42, color: 0xfff1da, intensity: 2.3, range: 320 });
      hemi.intensity = 1.1;
      api.sun = sun;
      const houses = layoutHouses(rand);
      api.houses = houses;
      const ground = villageGround(site, houses);

      const mats = {
        daub: new THREE.MeshStandardMaterial({ map: daubTex(5, "#a8916f", [6, 1]), roughness: 1, side: THREE.DoubleSide }),
        thatch: new THREE.MeshStandardMaterial({ map: thatchTex(9, 42, 50), roughness: 1, side: THREE.DoubleSide }),
        dark: new THREE.MeshStandardMaterial({ color: 0x1a120b, roughness: 1 }),
        wood: new THREE.MeshStandardMaterial({ map: woodTex(4), roughness: 0.9 }),
        mound: groundMaterial(ground.maskA, ground.maskB),
      };

      // Instanced houses.
      const hg = houseGeos();
      const parts = [[hg.walls, mats.daub], [hg.roof, mats.thatch], [hg.door, mats.dark], [hg.posts, mats.wood]];
      const hMeshes = parts.map(([geo, mat]) => {
        const m = new THREE.InstancedMesh(geo, mat, houses.length);
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        site.root.add(m);
        return m;
      });
      // Per-house tint so the thatch and clay vary.
      houses.forEach((hs, i) => {
        hMeshes[0].setColorAt(i, new THREE.Color().setHSL(0.08, 0.1 + rand() * 0.1, 0.78 + rand() * 0.2));
        hMeshes[1].setColorAt(i, new THREE.Color().setHSL(0.1 + rand() * 0.03, 0.15 + rand() * 0.15, 0.7 + rand() * 0.3));
        hMeshes[2].setColorAt(i, new THREE.Color(0xffffff));
        hMeshes[3].setColorAt(i, new THREE.Color(0xffffff));
      });
      const seatHouses = () => {
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        let ok = true;
        houses.forEach((hs, i) => {
          // Local +x of the house faces the plaza: rotate so it points toward the center.
          const toC = Math.atan2(-hs.z, -hs.x);
          const yaw = -toC;
          const pts = [-5, 5].flatMap((d) => [[hs.x + Math.cos(toC) * d, hs.z + Math.sin(toC) * d], [hs.x - Math.sin(toC) * d, hs.z + Math.cos(toC) * d]]);
          const lo = lowest(site, pts);
          ok &&= lo.ok;
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
          m4.compose(new THREE.Vector3(hs.x, lo.y + 1.1, hs.z), q, new THREE.Vector3(hs.s, 1, hs.s));
          for (const m of hMeshes) m.setMatrixAt(i, m4);
          hs.y = lo.y + 1.1;
          hs.yaw = yaw;
          hs.toC = toC;
        });
        for (const m of hMeshes) m.instanceMatrix.needsUpdate = true;
        return ok;
      };

      const moundObjs = Object.values(MOUNDS).map((m) => {
        const g = mound(m, mats);
        site.root.add(g);
        return { g, m };
      });

      // Vegetation: dry forest beyond the fields, scattered trees and shrubs, maize in the fields.
      const outside = ([x, z]) => {
        const ax = Math.abs(x) / (HALF[0] * 1.25);
        const az = Math.abs(z) / (HALF[1] * 1.25);
        return Math.pow(ax, 4) + Math.pow(az, 4) > 1;
      };
      const inField = ([x, z]) =>
        FIELDS.some(([cx, cz, fw, fd]) => Math.abs(x - cx) < fw / 2 && Math.abs(z - cz) < fd / 2);
      const treePts = scatter(rand, 1700, (r) => [(r() - 0.5) * 2000, (r() - 0.5) * 2000], (p) => outside(p) && !inField(p) && Math.hypot(...p) < 1000);
      // Dry coastal forest (estimate, see fuentes): algarrobos, palo santo, ceibos, muyuyo shrubs and
      // candelabro cactus. Several grown individuals per species; near trees cast shadows.
      const olive = (r) => new THREE.Color().setHSL(0.19 + r() * 0.07, 0.25 + r() * 0.18, 0.32 + r() * 0.1);
      const greyGreen = (r) => new THREE.Color().setHSL(0.16 + r() * 0.08, 0.18 + r() * 0.15, 0.42 + r() * 0.12);
      const species = { algarrobo: [], paloSanto: [], ceibo: [], muyuyo: [], cactus: [] };
      treePts.forEach((p, i) => {
        const u = (i * 0.6180339) % 1;
        const k = u < 0.42 ? "algarrobo" : u < 0.58 ? "paloSanto" : u < 0.64 ? "ceibo" : u < 0.93 ? "muyuyo" : "cactus";
        const s = { algarrobo: 0.75 + rand() * 0.6, paloSanto: 0.8 + rand() * 0.5, ceibo: 0.75 + rand() * 0.4, muyuyo: 0.7 + rand() * 0.7, cactus: 0.7 + rand() * 0.5 }[k];
        species[k].push({ x: p[0], z: p[1], s, rot: rand() * 6.3, color: k === "paloSanto" || k === "ceibo" ? greyGreen(rand) : olive(rand) });
      });
      const near = (it) => Math.hypot(it.x, it.z) < 650;
      const vege = [];
      for (const [k, list] of Object.entries(species)) {
        const kinds = plantKinds(k, 3 + k.length, k === "cactus" ? 2 : 4);
        vege.push(plants(site, site.root, kinds, list.filter(near), { shadow: k !== "muyuyo" }));
        vege.push(plants(site, site.root, kinds, list.filter((it) => !near(it)), { shadow: false }));
      }
      // Maize hills in the field nearest the camera views (Pearsall: maize at Real Alto; layout estimate).
      const maizePts = [];
      for (let x = 240; x < 370; x += 2.4) for (let z = -160; z < 40; z += 2.4) if (rand() < 0.8) maizePts.push({ x: x + rand() * 0.6, z: z + rand() * 0.6, s: 0.8 + rand() * 0.35, rot: rand() * 6.3, color: new THREE.Color().setHSL(0.2 + rand() * 0.05, 0.4, 0.3 + rand() * 0.1) });
      vege.push(plants(site, site.root, plantKind("maize", 9), maizePts, { shadow: false, sink: 0.1 }));

      // A few trees left standing inside the village for shade (estimate).
      vege.push(plants(site, site.root, plantKinds("algarrobo", 11, 3), houses.filter((_, i) => i % 9 === 3).map((hs) => {
        const toC = Math.atan2(-hs.z, -hs.x);
        return { x: hs.x - Math.cos(toC) * 16, z: hs.z - Math.sin(toC) * 16, s: 1.1, rot: rand() * 6, color: olive(rand) };
      })));

      // Pots, grinding stones and the close-up workplace in front of the focus house.
      const potMat = new THREE.MeshStandardMaterial({ map: clayTex(3, "#8a4e30"), roughness: 0.85 });
      const potGeo = merge([at(sph(0.22, 10, 8), 0, 0.2, 0, 0, 0, 0, 1, 0.85, 1), at(cyl(0.12, 0.15, 0.1, 10), 0, 0.4, 0)]);
      const NP = 140;
      const pots = new THREE.InstancedMesh(potGeo, potMat, NP);
      pots.castShadow = true;
      site.root.add(pots);
      const potPts = [];
      houses.forEach((hs, i) => {
        const n = i === FOCUS_HOUSE ? 6 : 1 + ((rand() * 2) | 0);
        for (let k = 0; k < n && potPts.length < NP; k++) {
          const toC = Math.atan2(-hs.z, -hs.x);
          const d = 6 + rand() * 2;
          const side = (rand() - 0.5) * 4;
          potPts.push([hs.x + Math.cos(toC) * d - Math.sin(toC) * side, hs.z + Math.sin(toC) * d + Math.cos(toC) * side, 0.7 + rand() * 0.6]);
        }
      });
      pots.count = potPts.length;
      // A mat with figurines and fresh pots at the focus house (the small female figurines of Valdivia).
      const matMesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 1.1), new THREE.MeshStandardMaterial({ map: weaveTex(31, 0), color: 0xc8b48a, roughness: 1 }));
      matMesh.receiveShadow = true;
      site.root.add(matMesh);
      const figGeo = merge([at(cyl(0.025, 0.03, 0.09, 6), 0, 0.045, 0), at(sph(0.022, 6, 5), 0, 0.11, 0), at(sph(0.03, 6, 4), 0, 0.13, -0.01, 0, 0, 0, 1.3, 0.6, 1)]);
      const figs = new THREE.InstancedMesh(figGeo, new THREE.MeshStandardMaterial({ map: clayTex(8, "#b88a64"), roughness: 0.8 }), 9);
      figs.castShadow = true;
      site.root.add(figs);

      const seatProps = () => {
        const m4 = new THREE.Matrix4();
        potPts.forEach(([x, z, s], i) => {
          m4.compose(new THREE.Vector3(x, (site.groundAt(x, z) ?? 0) + 1.15, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
          pots.setMatrixAt(i, m4);
        });
        pots.instanceMatrix.needsUpdate = true;
        const hs = houses[FOCUS_HOUSE];
        const toC = Math.atan2(-hs.z, -hs.x);
        const mx = hs.x + Math.cos(toC) * 7.2;
        const mz = hs.z + Math.sin(toC) * 7.2;
        const my = (site.groundAt(mx, mz) ?? 0) + 1.22;
        matMesh.position.set(mx, my, mz);
        matMesh.rotation.y = -toC;
        for (let i = 0; i < 9; i++) {
          const u = (i % 3) - 1;
          const v = ((i / 3) | 0) - 1;
          const fx = mx + Math.cos(toC) * v * 0.3 - Math.sin(toC) * u * 0.4;
          const fz = mz + Math.sin(toC) * v * 0.3 + Math.cos(toC) * u * 0.4;
          m4.compose(new THREE.Vector3(fx, my + 0.02, fz), new THREE.Quaternion(), new THREE.Vector3(1.6, 1.6, 1.6));
          figs.setMatrixAt(i, m4);
        }
        figs.instanceMatrix.needsUpdate = true;
        api.focus = { x: mx, z: mz, toC };
      };

      // People. Clothing is not known for Valdivia; the figurines show women with elaborate hair and
      // little or no clothing. The model uses cotton loincloths and wrap skirts (estimate).
      const g3 = ground3(site);
      const women = new Crowd(site.root, personKind({ sex: "f", h: 1.5, garment: "skirt", hair: "bun", seed: 3 }), 190, { seed: 41, tint: cottonTint });
      const potters = new Crowd(site.root, personKind({ sex: "f", h: 1.5, garment: "skirt", hair: "long", extras: ["pot"], seed: 4 }), 40, { seed: 42, tint: cottonTint });
      const men = new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "tied", seed: 5 }), 190, { seed: 43, tint: cottonTint });
      const carriers = new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "long", extras: ["basket"], seed: 6 }), 40, { seed: 44, tint: cottonTint });
      const kids = new Crowd(site.root, personKind({ sex: "m", h: 1.1, garment: "none", hair: "short", seed: 7 }), 60, { seed: 45, tint: cottonTint });
      const crowds = { women, potters, men, carriers, kids };
      api.idles = {};
      for (const [k, c] of Object.entries(crowds)) {
        c.ground = g3;
        const idle = new Idle(c, k.length * 13);
        api.idles[k] = idle;
        site.onUpdate((dt) => {
          idle.update(dt);
          c.update(dt);
        });
      }
      api.crowds = crowds;

      // Cooking fires in front of some houses and, for the feast, by the Fiesta House mound.
      api.homeFires = hearths(site, homeHearths(houses), { height: 16 });
      api.feastFires = hearths(site, FEAST_HEARTHS, { height: 26 });

      keepSeated(site, () => {
        const ok = ground.drape();
        seatHouses();
        for (const { g, m } of moundObjs) g.position.y = lowest(site, [[m.x - m.w / 2, m.z], [m.x + m.w / 2, m.z], [m.x, m.z - m.d / 2], [m.x, m.z + m.d / 2]]).y + 1.1;
        for (const v of vege) v.seat();
        seatProps();
        return ok;
      });
      seatHouses();
      seatProps();
      api.ready = true;
      setPhase(api.pending ?? "aldea");
    }),
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(31);
    const { women, potters, men, carriers, kids } = api.crowds;
    const houses = api.houses;
    for (const idle of Object.values(api.idles)) idle.clear();
    api.feastFires.visible = phase === "plaza";
    api.homeFires.visible = phase !== "plaza";
    const yard = (hs, d, side) => {
      const toC = Math.atan2(-hs.z, -hs.x);
      return [hs.x + Math.cos(toC) * d - Math.sin(toC) * side, hs.z + Math.sin(toC) * d + Math.cos(toC) * side, toC];
    };

    if (phase === "plaza") {
      // A gathering at the Fiesta House mound: feasting remains were found there (illustration).
      const all = [women, men, kids, potters, carriers];
      let k = 0;
      for (const c of all)
        for (let i = 0; i < c.count; i++, k++) {
          const a = (rand() - 0.5) * Math.PI * 1.5 + (rand() < 0.3 ? Math.PI : 0);
          const d = 20 + Math.sqrt(rand()) * 40;
          const x = MOUNDS.fiesta.x + 6 + Math.cos(a) * d * 0.9;
          const z = MOUNDS.fiesta.z + Math.sin(a) * d * 0.8;
          if (Math.abs(x - MOUNDS.fiesta.x) < 19 && Math.abs(z) < 14) {
            i--;
            k--;
            continue;
          }
          c.place(i, x, z, 0);
          api.idles[Object.keys(api.crowds).find((n) => api.crowds[n] === c)].set(i, x, z, 1.5, 0.5, [MOUNDS.fiesta.x, MOUNDS.fiesta.z]);
        }
      return;
    }

    // Daily life: people at their houses, potters and carriers on the paths.
    const spread = (c, name, d0, d1, radius) => {
      for (let i = 0; i < c.count; i++) {
        const hs = houses[(rand() * houses.length) | 0];
        const [x, z, toC] = yard(hs, d0 + rand() * (d1 - d0), (rand() - 0.5) * 8);
        c.place(i, x, z, rand() * 6.3);
        api.idles[name].set(i, x, z, radius, 0.6, rand() < 0.5 ? [hs.x, hs.z] : null);
      }
    };
    spread(women, "women", 5, 12, 3);
    spread(men, "men", 5, 18, 5);
    spread(kids, "kids", 8, 30, 10);
    // Carriers walk between the fields and the houses.
    for (let i = 0; i < carriers.count; i++) {
      const hs = houses[(rand() * houses.length) | 0];
      const [x, z] = yard(hs, 8, 0);
      carriers.place(i, 300 + (rand() - 0.5) * 100, -60 + (rand() - 0.5) * 180, 0);
      carriers.route(i, [[200, -30 + (rand() - 0.5) * 20], [x, z], [300 + (rand() - 0.5) * 100, -60 + (rand() - 0.5) * 180]], 1.1 + rand() * 0.3, rand() * 30);
    }
    for (let i = 0; i < potters.count; i++) {
      const hs = houses[(rand() * houses.length) | 0];
      const [x, z] = yard(hs, 7, (rand() - 0.5) * 6);
      potters.place(i, x, z, rand() * 6.3);
      api.idles.potters.set(i, x, z, 12, 0.7);
    }
    if (phase === "casa" && api.focus) {
      // Close-up: a household working in front of its house; potters at the mat.
      const { x, z, toC } = api.focus;
      const ring2 = (n, r0, c, name, off = 0) => {
        for (let i = 0; i < n; i++) {
          const a = toC + Math.PI / 2 + off + (i / n) * Math.PI * 1.4;
          const px = x + Math.cos(a) * r0;
          const pz = z + Math.sin(a) * r0;
          c.place(i, px, pz, 0);
          api.idles[name].set(i, px, pz, 0.4, 0.3, [x, z]);
        }
      };
      ring2(4, 1.4, women, "women");
      ring2(2, 2.6, men, "men", 0.4);
      ring2(3, 3.2, kids, "kids", -0.3);
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
