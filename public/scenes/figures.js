// People and horses as instanced low-poly figures, at real sizes (meters).
// Each kind is a list of parts baked around the figure's feet; all parts share one instance matrix.
// Forward is +z in the geometry; heading rotates about +y.
//
// Motion: every Crowd rigs its parts automatically (built-in kinds and custom parts arrays alike).
// The geometry is split into its separate pieces; each piece is assigned to a bone (legs, arms,
// head, torso; for four-legged animals: four legs, head and neck, tail) from where it sits. A
// vertex shader then swings legs and arms while walking, adds a small idle sway, breathing-like
// shifts and head turns with a per-figure phase, plays a strike / thrust / sling / fire loop for
// figures with crowd.action[i] set, and lays fallen figures out on the ground (arms down or out,
// weapon beside them, varied orientation, following the slope of crowd.ground).
// Opt out with opts.rig = false (whole crowd) or part.rig = false; force a part to a bone with
// part.bone = "torso" | "legL" | "legR" | "armL" | "armR" | "head" (L = the figure's -x side).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canvasTexture, rng } from "@scenes/engine";

export const at = (geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  return geo.clone().applyMatrix4(m);
};
// Low segment counts: thousands of people on screen at once.
export const cyl = (rt, rb, h, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, Math.min(seg, 7), 1);
export const sph = (r, w = 7, h = 5) => new THREE.SphereGeometry(r, Math.min(w, 8), Math.min(h, 6));
export const cap = (r) => new THREE.SphereGeometry(r, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);
// Pieces tagged with variant() keep their tag through merge (untagged pieces get 0 = always shown).
export const merge = (list) => {
  if (list.some((g) => g.attributes.fvar))
    for (const g of list) if (!g.attributes.fvar) g.setAttribute("fvar", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  // Face shading (see faceGeo): pieces without it get none.
  if (list.some((g) => g.attributes.fshade))
    for (const g of list) if (!g.attributes.fshade) g.setAttribute("fshade", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  return mergeGeometries(list);
};
// Per-figure variants: each figure of a Crowd shows one of n alternatives (k = 0..n-1) of group g
// (0..3), picked from its seed; e.g. beard styles. Returns the same geometries, tagged.
export function variant(geos, g, k, n) {
  const code = 1 + k + 8 * n + 64 * g;
  for (const geo of geos) geo.setAttribute("fvar", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(code), 1));
  return geos;
}
// Alternate weapon: pieces shown only on figures with crowd.alt[i] set (alt = true), or only on the
// others (alt = false); e.g. a horseman with a lance, some of them with a sword in hand instead.
export function altWeapon(geos, alt = true) {
  for (const geo of geos) geo.setAttribute("fvar", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(alt ? 300 : 301), 1));
  return geos;
}
// A tapered tube from point a (radius r0) to point b (radius r1). open: no end caps (hidden joints).
export function bar(a, b, r0, r1 = r0, seg = 6, open = false) {
  const A = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(A);
  const L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, open).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(...a);
}
// A turned shape from [[radius, y], ...] (bottom to top), squashed front-to-back by sz.
export function lathe(profile, seg = 8, sz = 1, phiStart = 0, phiLength = Math.PI * 2) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg, phiStart, phiLength);
  if (sz !== 1) g.scale(1, 1, sz);
  return g;
}

// ---- Textures -------------------------------------------------------------

// Checkered livery. Xerez: "a livery of different colours, like a chess board";
// the anonymous Relación (1534): "a livery of white and red squares, like a chess board".
export const checkerTunic = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const n = 8;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        g.fillStyle = (x + y) % 2 ? "#efe7d6" : "#a3251d";
        g.fillRect((x * w) / n, (y * h) / n, w / n, h / n);
      }
  });

// Plain woven cloth with a faint weave, tinted per instance.
export const clothTexture = () =>
  canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.08})`;
      g.fillRect(r() * w, r() * h, 2, 1);
    }
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.fillRect(0, h * 0.94, w, h * 0.06);
  });

// Coarse camelid wool for mantles: heathered, with a woven border band.
const woolTexture = () =>
  canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    const r = rng(17);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() < 0.6 ? `rgba(0,0,0,${r() * 0.12})` : `rgba(255,255,255,${r() * 0.2})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1);
    }
    g.fillStyle = "rgba(60,25,15,0.35)";
    g.fillRect(0, 0, w, h * 0.07);
    g.fillStyle = "rgba(255,235,200,0.25)";
    g.fillRect(0, h * 0.07, w, h * 0.025);
  });

// ---- Kinds ----------------------------------------------------------------
// Proportions for a man of about 1.6 m (Andean) / 1.65 m (Spaniard); estimates for the period.

const MANTLES = [0x6b5843, 0x8a7356, 0x4a3b2e, 0x9c8a6c, 0x5a4636, 0x7a3a2a, 0x3d3a36, 0xb3a184];
const mantleColor = (i, r) => new THREE.Color(MANTLES[(r() * MANTLES.length) | 0]).offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.08);

// Head at height y (center of the skull): skull, jaw, nose, brow ridge and ears; skin.
function headGeo(y, z = 0) {
  return [
    at(sph(0.098, 7, 5), 0, y, z, 0, 0, 0, 0.9, 1.08, 1.0),
    at(sph(0.066, 5, 3), 0, y - 0.058, z + 0.035, 0, 0, 0, 0.92, 0.8, 1.0),
    at(new THREE.ConeGeometry(0.019, 0.045, 4), 0, y - 0.012, z + 0.1, Math.PI / 2, Math.PI / 4, 0),
    ...faceGeo(y, z).skin,
  ];
}

// Face details for a skull centred at (0, y, z) with radii r = [x, y, z], built to read at small
// sizes (a head of 8-30 px): a thin shell over the front of the face carries soft shading (eye
// sockets, under the nose and lower lip, warmer lips and cheeks; attribute fshade, used by Crowd),
// plus a low brow ridge, ears (and a nose when the head has none) in skin; dark: eyes in the shade
// of the brow, eyebrows and the line of the mouth. jaw: the head has the jaw sphere of headGeo.
export function faceGeo(y, z = 0, { r = [0.088, 0.106, 0.098], jaw = true, nose = false } = {}) {
  const [rx, ry, rz] = r;
  const surf = (x, dy) => z + rz * Math.sqrt(Math.max(0.04, 1 - (x / rx) ** 2 - (dy / ry) ** 2));
  // The front of the face: the skull, or the jaw sphere where it stands out.
  const front = (x, dy) => {
    let f = surf(x, dy);
    if (jaw) {
      const u = 1 - (x / 0.0607) ** 2 - ((dy + 0.058) / 0.0528) ** 2;
      if (u > 0) f = Math.max(f, z + 0.035 + 0.066 * Math.sqrt(u));
    }
    return f;
  };
  const ridgeZ = surf(0, 0.028) - 0.004;
  const ridgeF = (x) => ridgeZ + 0.012 * Math.sqrt(Math.max(0, 1 - (x / 0.066) ** 2));
  const skin = [
    faceShell(y, front, rx, ry, jaw),
    at(sph(1, 5, 2), 0, y + 0.028, ridgeZ, 0, 0, 0, 0.066, 0.015, 0.012),
    ...[-1, 1].map((s) => at(sph(1, 4, 2), s * (rx - 0.004), y - 0.01, z - 0.006, 0, s * 0.35, 0, 0.012, 0.03, 0.022)),
  ];
  if (nose) skin.push(at(new THREE.ConeGeometry(0.02, 0.05, 4), 0, y - 0.014, front(0, -0.014) + 0.012, Math.PI / 2, Math.PI / 4, 0));
  const dark = [
    // Eyes, set under the brow.
    ...[-1, 1].map((s) => at(sph(1, 5, 2), s * 0.032, y + 0.005, front(0.032, 0.005) + 0.0012, 0, s * 0.3, 0, 0.016, 0.0085, 0.005)),
    // Eyebrows on the ridge, the outer ends a little lower.
    ...[-1, 1].map((s) => at(sph(1, 5, 2), s * 0.033, y + 0.03, ridgeF(0.033) - 0.002, 0, s * 0.35, -s * 0.14, 0.023, 0.0058, 0.006)),
    // Mouth.
    at(sph(1, 5, 2), 0, y - 0.051, front(0, -0.051) + 0.0012, 0, 0, 0, 0.02, 0.0042, 0.004),
  ];
  return { skin, dark };
}

// The shell: a small height field over the face (fronts toward +z), 1.5 mm proud of the face and
// tucked in at the edges; fshade = 1 - the colour it multiplies the skin by.
const FACE_U = [-0.92, -0.62, -0.38, -0.17, 0, 0.17, 0.38, 0.62, 0.92];
const FACE_V = [0.5, 0.27, 0.1, -0.06, -0.23, -0.37, -0.49, -0.6, -0.8];
function faceShell(y, front, rx, ry, jaw) {
  const nu = FACE_U.length;
  const nv = FACE_V.length;
  const pos = new Float32Array(nu * nv * 3);
  const shade = new Float32Array(nu * nv * 3);
  const g = (u, v, a, b, su, sv) => Math.exp(-(((u - a) / su) ** 2 + ((v - b) / sv) ** 2));
  const sm = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const u = FACE_U[i];
      const v = FACE_V[j];
      const x = u * rx;
      const dy = v * ry * (jaw ? 1 : 0.95);
      const edge = Math.max(sm(0.6, 0.92, Math.abs(u)), sm(-0.62, -0.8, v), sm(0.3, 0.5, v));
      const k = (j * nu + i) * 3;
      pos.set([x, y + dy, front(x, dy) + 0.0015 - 0.0055 * edge], k);
      // Shadow in the eye sockets and under the brow, beside and under the nose, under the lower lip.
      let d = 0;
      for (const s of [-1, 1]) d += 0.5 * g(u, v, s * 0.36, 0.1, 0.24, 0.15) + 0.1 * g(u, v, s * 0.2, -0.2, 0.09, 0.15);
      d += 0.24 * g(u, v, 0, -0.37, 0.14, 0.07) + 0.2 * g(u, v, 0, -0.6, 0.2, 0.07) + 0.12 * sm(-0.6, -0.85, v) * (1 - Math.abs(u));
      // Lips a little redder; warmth on the cheeks.
      const L = g(u, v, 0, -0.49, 0.22, 0.06);
      const C = g(Math.abs(u), v, 0.55, -0.22, 0.22, 0.18);
      const m = 1 - Math.min(0.65, d);
      const rgb = [m * (1 - 0.06 * L), m * (1 - 0.3 * L - 0.06 * C), m * (1 - 0.3 * L - 0.1 * C)];
      const fade = 1 - edge;
      shade.set(rgb.map((c) => (1 - c) * fade), k);
    }
  const index = [];
  for (let j = 0; j + 1 < nv; j++)
    for (let i = 0; i + 1 < nu; i++) {
      const a = j * nu + i;
      const b = a + 1;
      const c = a + nu;
      const e = c + 1;
      index.push(a, c, b, b, c, e);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(nu * nv * 2), 2));
  geo.setAttribute("fshade", new THREE.BufferAttribute(shade, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Facial hair styles for a head like faceGeo's: "full" beard, "spade" (pointed), "short" beard,
// "goatee", "moustache", "sideburns", "mutton" (sideburns and moustache). Hair-coloured part.
export function beardGeo(y, z = 0, style = "full", { r = [0.088, 0.106, 0.098], jaw = true } = {}) {
  const [rx, ry, rz] = r;
  const surf = (x, dy) => z + rz * Math.sqrt(Math.max(0.04, 1 - (x / rx) ** 2 - (dy / ry) ** 2));
  const mz = jaw ? z + 0.1 : surf(0, -0.034) + 0.006;
  const tash = () => [-1, 1].map((s) => bar([s * 0.004, y - 0.033, mz], [s * 0.04, y - 0.047, mz - 0.016], 0.009, 0.005, 3, true));
  const burns = () => [-1, 1].map((s) => at(sph(1, 4, 2), s * (rx - 0.012), y - 0.034, z + 0.024, 0, 0, 0, 0.014, 0.042, 0.026));
  const chin = jaw ? [0, y - 0.072, z + 0.045] : [0, y - 0.07, z + 0.018];
  switch (style) {
    case "full":
      return [at(sph(0.07, 6, 4), chin[0], chin[1], chin[2] + 0.004, 0, 0, 0, 1, 0.95, 0.85), ...tash()];
    case "spade":
      return [at(sph(0.064, 6, 3), chin[0], chin[1] + 0.006, chin[2], 0, 0, 0, 1, 0.85, 0.85), at(new THREE.ConeGeometry(0.035, 0.07, 5), 0, chin[1] - 0.06, chin[2] + 0.03, Math.PI - 0.35, 0, 0), ...tash()];
    case "short":
      return [at(sph(0.066, 6, 3), chin[0], chin[1] + 0.008, chin[2], 0, 0, 0, 1, 0.7, 0.82), ...tash()];
    case "goatee":
      return [at(sph(1, 4, 3), 0, y - 0.09, jaw ? z + 0.083 : surf(0, -0.085) - 0.004, 0, 0, 0, 0.022, 0.032, 0.02), ...tash()];
    case "moustache":
      return tash();
    case "sideburns":
      return burns();
    default:
      return [...burns(), ...tash()];
  }
}

// One of several facial-hair styles per figure (variant group g); "" = clean-shaven.
export function beardVariants(y, z, styles, opts = {}, g = 0) {
  return styles.flatMap((st, k) => (st ? variant(beardGeo(y, z, st, opts), g, k, styles.length) : []));
}
// Hair colours: mostly dark brown to black, some chestnut, a few greying (per figure).
export const hairColor = (i, r) => {
  const k = r();
  return new THREE.Color().setHSL(0.07 + r() * 0.03, 0.25 + r() * 0.2, k < 0.55 ? 0.05 + r() * 0.04 : k < 0.85 ? 0.1 + r() * 0.06 : k < 0.94 ? 0.2 + r() * 0.06 : 0.42 + r() * 0.15);
};
const faceDarkMat = () => new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.6 });
// Hair: crown cap and a short bowl at the back (Inca men wore it short with a fringe).
function hairGeo(y, z = 0, long = 0) {
  const back = new THREE.SphereGeometry(0.104, 6, 2, Math.PI, Math.PI, Math.PI / 2, Math.PI * 0.3);
  const out = [at(cap(0.103), 0, y + 0.006, z - 0.004, 0, 0, 0, 0.92, 1.04, 1.04), at(back, 0, y + 0.004, z - 0.004, 0, 0, 0, 0.92, 1.1, 1.04)];
  if (long) out.push(bar([0, y - 0.02, z - 0.07], [0, y - long, z - 0.12], 0.07, 0.045, 6));
  return out;
}

function incaExtras(extras) {
  const out = [];
  if (extras.includes("pike"))
    out.push({
      // Fire-hardened pike without an iron tip, held upright in the right hand (anonymous Relación, 1534).
      geo: merge([bar([0.226, -0.02, 0.075], [0.226, 3.45, 0.04], 0.022, 0.016, 5)]),
      mat: new THREE.MeshStandardMaterial({ color: 0x5b4127, roughness: 0.9 }),
    });
  if (extras.includes("gold"))
    out.push({
      // "Large metal plates, and crowns of gold and silver" (Xerez).
      geo: merge([at(cyl(0.12, 0.12, 0.012, 14), 0, 1.2, 0.152, Math.PI / 2), at(cyl(0.112, 0.105, 0.07, 14, 1), 0, 1.612, 0)]),
      mat: new THREE.MeshStandardMaterial({ color: 0xd9ad45, metalness: 0.7, roughness: 0.3, emissive: 0x3a2808, emissiveIntensity: 0.6 }),
    });
  if (extras.includes("mace")) {
    // Copper and silver hammers (Relación): a star-headed mace carried in the right hand.
    const head = [0.24, 1.32, 0.24];
    out.push({
      geo: merge([
        bar([0.226, 0.72, 0.085], head, 0.014, 0.013, 5),
        at(sph(0.05, 6, 4), ...head),
        ...[0, 1, 2, 3, 4, 5].map((k) => {
          const a = (k / 6) * Math.PI * 2;
          return at(new THREE.ConeGeometry(0.017, 0.05, 4), head[0] + Math.cos(a) * 0.055, head[1], head[2] + Math.sin(a) * 0.055, 0, -a, -Math.PI / 2);
        }),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.4 }),
    });
  }
  if (extras.includes("canari"))
    out.push({
      // Cañari: very long hair and "a circular crown of wands, as fine as those of a sieve" (Cieza).
      geo: merge([
        bar([0, 1.54, -0.075], [0, 0.98, -0.17], 0.075, 0.04, 6),
        at(new THREE.CylinderGeometry(0.112, 0.112, 0.06, 10, 1, true), 0, 1.6, 0),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) =>
          at(cyl(0.006, 0.006, 0.16, 3), Math.cos((k / 8) * Math.PI * 2) * 0.112, 1.68, Math.sin((k / 8) * Math.PI * 2) * 0.112),
        ),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0x1a140f, roughness: 0.9, side: THREE.DoubleSide }),
    });
  if (extras.includes("load"))
    out.push({
      // A bundle carried on the back with a tumpline, for people leaving a city.
      geo: merge([at(new THREE.BoxGeometry(0.38, 0.42, 0.22), 0, 1.13, -0.25, 0.08), at(new THREE.TorusGeometry(0.1, 0.012, 3, 8), 0, 1.36, -0.1, Math.PI / 2 - 0.5)]),
      mat: new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 1 }),
    });
  return out;
}

function incaKind(tunicMap, extras = []) {
  const legs = [-1, 1].map((s) =>
    at(lathe([[0.032, 0.06], [0.056, 0.3], [0.048, 0.44], [0.06, 0.62], [0.07, 0.8]], 6), s * 0.085, 0, 0),
  );
  const feet = [-1, 1].map((s) => at(sph(1, 5, 3), s * 0.085, 0.035, 0.05, 0, 0, 0, 0.045, 0.034, 0.1));
  const arms = [-1, 1].flatMap((s) => [
    bar([s * 0.198, 1.34, -0.01], [s * 0.232, 1.06, -0.02], 0.05, 0.041, 6, true),
    bar([s * 0.233, 1.1, -0.022], [s * 0.224, 0.84, 0.05], 0.041, 0.031, 6, true),
    at(sph(1, 5, 3), s * 0.222, 0.785, 0.065, 0.15, 0, 0, 0.03, 0.058, 0.045),
  ]);
  return [
    ...incaExtras(extras),
    {
      // Unku: a knee-length tunic, sleeveless, sewn up the sides.
      geo: merge([
        lathe([[0.18, 0.53], [0.226, 0.52], [0.205, 0.95], [0.214, 1.2], [0.19, 1.37], [0.1, 1.425], [0.055, 1.43]], 8, 0.66),
      ]),
      mat: new THREE.MeshStandardMaterial({ map: tunicMap, roughness: 0.95 }),
      tint: true,
    },
    {
      // Skin: legs, feet, arms, hands, neck and head.
      geo: merge([...legs, ...feet, ...arms, bar([0, 1.4, 0], [0, 1.5, 0.005], 0.05, 0.046, 6, true), ...headGeo(1.535, 0.005)]),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }),
      skin: true,
    },
    {
      // Short black hair, cut with a fringe as the chroniclers describe for Inca men; a few wear
      // it a little longer at the back.
      geo: merge([...hairGeo(1.535, 0.005), ...variant([bar([0, 1.5, -0.075], [0, 1.43, -0.1], 0.07, 0.06, 6)], 1, 1, 3)]),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
      color: (i, r) => new THREE.Color().setHSL(0.07, 0.2, 0.05 + r() * 0.04),
    },
    {
      // Llautu headband.
      geo: merge([at(new THREE.TorusGeometry(0.1, 0.012, 3, 8), 0, 1.565, 0.005, Math.PI / 2, 0, 0, 0.92, 1.04, 1)]),
      mat: new THREE.MeshStandardMaterial({ color: 0x7a1f1a, roughness: 0.9 }),
    },
    {
      // Yacolla: a wool mantle over the shoulders, open at the front; and the sandals (usuta).
      geo: merge([lathe([[0.232, 0.98], [0.234, 1.2], [0.2, 1.37], [0.11, 1.43]], 8, 0.72, Math.PI * 0.42, Math.PI * 1.16)]),
      mat: new THREE.MeshStandardMaterial({ map: woolTexture(), roughness: 1, side: THREE.DoubleSide }),
      color: mantleColor,
    },
    {
      geo: merge([-1, 1].map((s) => at(new THREE.BoxGeometry(0.095, 0.018, 0.25), s * 0.085, 0.009, 0.045))),
      mat: new THREE.MeshStandardMaterial({ color: 0x5a4330, roughness: 0.9 }),
    },
    // Eyes and mouth.
    { geo: merge(faceGeo(1.535, 0.005).dark), mat: faceDarkMat() },
  ];
}

// Part order is kept from the first version (scenes index meshes): 0 doublet and breeches (tint),
// 1 hose and boots, 2 skin, 3 steel helmet and sword, then hair and beard.
function spaniardFootKind() {
  const boots = [-1, 1].flatMap((s) => [
    at(lathe([[0.043, 0.05], [0.058, 0.32], [0.064, 0.46], [0.074, 0.5], [0.066, 0.53]], 6), s * 0.09, 0, 0),
    at(sph(1, 5, 3), s * 0.09, 0.045, 0.055, 0, 0, 0, 0.05, 0.045, 0.125),
    bar([s * 0.09, 0.48, 0], [s * 0.095, 0.84, 0], 0.058, 0.072, 6, true),
  ]);
  // Puffed breeches (gregüescos) and a belt.
  boots.push(lathe([[0.12, 0.6], [0.17, 0.63], [0.196, 0.76], [0.178, 0.9], [0.16, 0.95]], 8, 0.82), at(cyl(0.163, 0.163, 0.035, 8), 0, 0.95, 0, 0, 0, 0, 1, 1, 0.72));
  const sleeves = [-1, 1].flatMap((s) => [
    bar([s * 0.2, 1.39, -0.01], [s * 0.24, 1.11, -0.02], 0.054, 0.046, 6, true),
    bar([s * 0.241, 1.15, -0.022], [s * 0.232, 0.89, 0.05], 0.046, 0.037, 6, true),
  ]);
  const hands = [-1, 1].map((s) => at(sph(1, 5, 3), s * 0.23, 0.835, 0.065, 0.15, 0, 0, 0.032, 0.058, 0.046));
  return [
    {
      // Doublet with short skirts and sleeves.
      geo: merge([
        lathe([[0.165, 0.88], [0.186, 0.915], [0.158, 0.99], [0.192, 1.24], [0.198, 1.36], [0.11, 1.46], [0.06, 1.49]], 8, 0.7),
        ...sleeves,
      ]),
      mat: new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.85 }),
      tint: true,
    },
    {
      // Breeches, hose and boots.
      geo: merge(boots),
      mat: new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.8 }),
    },
    {
      geo: merge([bar([0, 1.45, 0], [0, 1.54, 0.005], 0.05, 0.046, 6, true), ...headGeo(1.585, 0.005), ...hands]),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }),
      skin: true,
      color: iberianSkin,
    },
    {
      // Steel cabasset (a high crown with a narrow brim) and a sword hanging at the left hip.
      geo: merge([
        at(cap(0.112), 0, 1.6, 0.0, 0, 0, 0, 1, 1.35, 1.12),
        at(cyl(0.165, 0.165, 0.012, 12), 0, 1.6, 0.0, 0, 0, 0, 1, 1, 1.12),
        at(new THREE.ConeGeometry(0.016, 0.05, 4), 0, 1.775, -0.01),
        bar([-0.15, 1.04, -0.06], [-0.22, 0.2, -0.2], 0.02, 0.015, 4),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.85, roughness: 0.35 }),
    },
    {
      // Hair and beard: in the 1530s most Spaniards went bearded (full, pointed or trimmed short),
      // a few only with a moustache; colour varies per man.
      geo: merge([...hairGeo(1.585, 0.005), ...beardVariants(1.585, 0.005, ["full", "full", "spade", "short", "short", "goatee", "moustache"])]),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
      color: hairColor,
    },
    // Eyes and mouth.
    { geo: merge(faceGeo(1.585, 0.005).dark), mat: faceDarkMat() },
  ];
}

// Horse (a smaller Andalusian-type mount, ~1.45 m at the withers) with a rider and lance.
// Part order kept: 0 coat (tint), 1 mane/tail/hooves, 2 rider's clothes (tint2), 3 skin, 4 steel, 5 tack;
// then 6 boots, 7 hair and beard, 8 eyes and mouth. Parts flagged rider get the rider's bones.
// The lance is carried upright, its butt by the right stirrup; crowd.action 5 (couch) or 3 (thrust)
// lowers it to the charge. Riders with crowd.alt set carry a sword in that hand instead of the lance
// (crowd.action 1 cuts with it); part 9.
function horseKind() {
  const legs = [];
  const hooves = [];
  for (const s of [-1, 1]) {
    // Fore: forearm, knee, cannon. Hind: gaskin, hock, cannon.
    legs.push(bar([s * 0.15, 1.02, 0.56], [s * 0.15, 0.52, 0.6], 0.078, 0.05, 6, true), at(sph(0.055, 5, 4), s * 0.15, 0.52, 0.6), bar([s * 0.15, 0.52, 0.6], [s * 0.15, 0.09, 0.62], 0.04, 0.037, 5, true));
    legs.push(bar([s * 0.165, 1.08, -0.55], [s * 0.165, 0.58, -0.72], 0.105, 0.055, 6, true), at(sph(0.058, 5, 4), s * 0.165, 0.58, -0.72), bar([s * 0.165, 0.58, -0.72], [s * 0.165, 0.09, -0.64], 0.042, 0.038, 5, true));
    hooves.push(at(cyl(0.045, 0.058, 0.1, 6), s * 0.15, 0.05, 0.62), at(cyl(0.047, 0.06, 0.1, 6), s * 0.165, 0.05, -0.64));
  }
  // Lance, about 3.3 m: butt by the right stirrup, held upright in the right hand.
  const d = new THREE.Vector3(0.01, 1, 0.12).normalize();
  const B = new THREE.Vector3(0.31, 1.02, 0.2);
  const L = (t) => B.clone().addScaledVector(d, t).toArray();
  const rh = L(0.78);
  const hands = [[-0.145, 1.63, 0.34], rh];
  const elbows = [[-0.235, 1.74, 0.04], [0.3, 1.7, 0.06]];
  const HY = 2.14;
  return [
    {
      geo: merge([
        at(sph(0.5, 10, 7), 0, 1.12, 0, 0, 0, 0, 0.6, 0.66, 1.45),
        at(sph(0.36, 8, 6), 0, 1.2, 0.55, 0, 0, 0, 0.85, 0.95, 0.8),
        at(sph(0.38, 8, 6), 0, 1.2, -0.55, 0, 0, 0, 0.88, 0.9, 0.85),
        bar([0, 1.3, 0.64], [0, 1.78, 1.0], 0.2, 0.12, 7),
        bar([0, 1.84, 1.02], [0, 1.52, 1.42], 0.1, 0.065, 6),
        at(sph(0.075, 6, 4), 0, 1.5, 1.43, 0, 0, 0, 0.9, 1, 1.1),
        at(new THREE.ConeGeometry(0.03, 0.11, 4), -0.05, 1.92, 0.98),
        at(new THREE.ConeGeometry(0.03, 0.11, 4), 0.05, 1.92, 0.98),
        ...legs,
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
      tint: true,
    },
    {
      // Mane, tail, hooves.
      geo: merge([at(new THREE.BoxGeometry(0.05, 0.13, 0.58), 0, 1.68, 0.76, -0.9, 0, 0), bar([0, 1.3, -0.98], [0, 0.7, -1.18], 0.045, 0.09, 6), ...hooves]),
      mat: new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.8 }),
    },
    {
      // Rider: doublet, thighs astride, left hand to the reins, right hand on the lance.
      geo: merge([
        lathe([[0.15, 1.5], [0.168, 1.62], [0.172, 1.78], [0.185, 1.9], [0.155, 1.99], [0.07, 2.04]], 8, 0.75),
        ...[-1, 1].flatMap((s, k) => [
          bar([s * 0.1, 1.58, -0.02], [s * 0.25, 1.48, 0.3], 0.075, 0.062, 6),
          bar([s * 0.19, 1.94, -0.04], elbows[k], 0.052, 0.046, 6, true),
          at(sph(0.046, 5, 4), ...elbows[k]),
          bar(elbows[k], hands[k], 0.044, 0.037, 6, true),
        ]),
      ]),
      mat: new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.85 }),
      tint2: true,
      rider: true,
    },
    {
      geo: merge([bar([0, 2.0, -0.01], [0, 2.09, 0.0], 0.05, 0.046, 6, true), ...headGeo(HY, 0.0), ...hands.map((h) => at(sph(0.045, 5, 4), ...h))]),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }),
      skin: true,
      color: iberianSkin,
      rider: true,
    },
    {
      // Helmet and lance.
      geo: merge([
        at(cap(0.112), 0, HY + 0.015, -0.005, 0, 0, 0, 1, 1.35, 1.12),
        at(cyl(0.165, 0.165, 0.012, 12), 0, HY + 0.015, -0.005, 0, 0, 0, 1, 1, 1.12),
        ...altWeapon([bar(L(0), L(3.15), 0.02, 0.016, 6), at(new THREE.ConeGeometry(0.026, 0.2, 4), ...L(3.25), Math.atan2(d.z, d.y), 0, 0)], false),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.85, roughness: 0.35 }),
      rider: true,
    },
    {
      // Saddle, saddle cloth and reins.
      geo: merge([
        at(new THREE.BoxGeometry(0.44, 0.1, 0.62), 0, 1.47, -0.05),
        at(new THREE.BoxGeometry(0.66, 0.03, 0.7), 0, 1.4, -0.08, 0, 0, 0),
        at(new THREE.BoxGeometry(0.3, 0.12, 0.06), 0, 1.55, 0.24),
        bar([0, 1.6, 1.32], [-0.14, 1.64, 0.34], 0.008, 0.008, 3),
        bar([0, 1.6, 1.32], [0.14, 1.64, 0.34], 0.008, 0.008, 3),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0x3a2314, roughness: 0.65 }),
    },
    {
      // The rider's boots.
      geo: merge([-1, 1].flatMap((s) => [bar([s * 0.25, 1.47, 0.3], [s * 0.26, 1.08, 0.2], 0.056, 0.05, 6), at(new THREE.BoxGeometry(0.09, 0.07, 0.22), s * 0.26, 1.06, 0.26)])),
      mat: new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.8 }),
      rider: true,
    },
    {
      // Beard under the helmet (most of the horsemen of the 1530s wore one).
      geo: merge(beardVariants(HY, 0, ["full", "spade", "short", "short", "goatee", "moustache"])),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
      color: hairColor,
      rider: true,
    },
    { geo: merge(faceGeo(HY, 0).dark), mat: faceDarkMat(), rider: true },
    {
      // The sword (riders with crowd.alt): a straight double-edged blade of about 85 cm, cross guard
      // and pommel, held up and a little forward. Steel like the helmet.
      geo: merge(altWeapon(swordGeo(rh, [0.04, 0.92, 0.38]))),
      mat: new THREE.MeshStandardMaterial({ color: 0xc4c8ce, metalness: 0.85, roughness: 0.3 }),
      rider: true,
      bone: "rArmR",
    },
  ];
}

// A sword in the hand at h, its blade along dir (|dir| = blade length): grip, cross guard, blade,
// pommel. For riders' parts (rig to the right arm).
export function swordGeo(h, dir) {
  const H = new THREE.Vector3(...h);
  const D = new THREE.Vector3(...dir);
  const u = D.clone().normalize();
  const p = (t) => H.clone().addScaledVector(u, t).toArray();
  const side = new THREE.Vector3(1, 0, 0).cross(u).normalize();
  const g0 = H.clone().addScaledVector(u, 0.07);
  return [
    bar(p(-0.1), p(0.06), 0.014, 0.013, 4),
    bar(g0.clone().addScaledVector(side, -0.08).toArray(), g0.clone().addScaledVector(side, 0.08).toArray(), 0.009, 0.009, 4),
    bar(p(0.07), p(0.07 + D.length()), 0.016, 0.004, 4),
    at(sph(0.022, 5, 3), ...p(-0.11)),
  ];
}

// ---- Rigging --------------------------------------------------------------

const BONE = { none: 0, torso: 1, legL: 2, legR: 3, armL: 4, armR: 5, head: 6, qFL: 7, qFR: 8, qBL: 9, qBR: 10, qHead: 11, qTail: 12, qBody: 13,
  rTorso: 14, rArmR: 15, rArmL: 16, rLeg: 17, rProp: 18 };

// Split a geometry into its separate pieces (connected through triangles or shared positions).
function pieces(geo) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (a) => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];
    return a;
  };
  const join = (a, b) => {
    a = find(a);
    b = find(b);
    if (a !== b) parent[a] = b;
  };
  const idx = geo.index;
  if (idx) for (let t = 0; t + 2 < idx.count; t += 3) join(idx.getX(t), idx.getX(t + 1)), join(idx.getX(t), idx.getX(t + 2));
  else for (let t = 0; t + 2 < n; t += 3) join(t, t + 1), join(t, t + 2);
  const weld = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 500)},${Math.round(pos.getY(i) * 500)},${Math.round(pos.getZ(i) * 500)}`;
    const j = weld.get(k);
    if (j === undefined) weld.set(k, i);
    else join(i, j);
  }
  const groups = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    let g = groups.get(r);
    if (!g) groups.set(r, (g = []));
    g.push(i);
  }
  return [...groups.values()].map((v) => {
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    const cen = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (const i of v) {
      p.fromBufferAttribute(pos, i);
      min.min(p);
      max.max(p);
      cen.add(p);
    }
    cen.multiplyScalar(1 / v.length);
    // Main axis: the farthest vertex from the center, then the farthest from that one.
    let A = cen.clone();
    let best = -1;
    for (const i of v) {
      p.fromBufferAttribute(pos, i);
      const d = p.distanceToSquared(cen);
      if (d > best) (best = d), A.copy(p);
    }
    const B = A.clone();
    best = -1;
    for (const i of v) {
      p.fromBufferAttribute(pos, i);
      const d = p.distanceToSquared(A);
      if (d > best) (best = d), B.copy(p);
    }
    const line = new THREE.Line3(A, B);
    let thick = 0;
    const q = new THREE.Vector3();
    for (const i of v) {
      p.fromBufferAttribute(pos, i);
      line.closestPointToPoint(p, true, q);
      thick = Math.max(thick, q.distanceTo(p));
    }
    const len = A.distanceTo(B);
    const fv = geo.attributes.fvar;
    return { v, min, max, cen, A, B, len, thick, long: len > 0.9 && thick < 0.09, size: max.clone().sub(min), alt: !!fv && fv.getX(v[0]) === 300 };
  });
}

// A part with skin-colored material, when the scene did not flag it as skin.
const hsl = {};
const skinLike = (m) => !!m && !Array.isArray(m) && !m.map && m.color && (m.color.getHSL(hsl), hsl.h > 0.02 && hsl.h < 0.11 && hsl.s > 0.15 && hsl.s < 0.7 && hsl.l > 0.25 && hsl.l < 0.8) && !(m.metalness > 0.3);
const segDist = (p, A, B) => new THREE.Line3(A, B).closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p);

// Assign every vertex of every part to a bone. Returns { type, H, ..., attrs: [{ rigB, rigP, rigF }] per part }.
function rigParts(parts) {
  const all = [];
  parts.forEach((p, pi) => {
    if (p.rig === false || !p.geo?.attributes?.position) return;
    for (const c of pieces(p.geo)) {
      c.part = pi;
      c.skin = !!p.skin || skinLike(p.mat);
      c.force = p.bone != null ? (typeof p.bone === "number" ? p.bone : BONE[p.bone]) : null;
      c.rider = !!p.rider;
      all.push(c);
    }
  });
  const main = all.filter((c) => !c.long);
  if (!main.length) return { type: "rigid" };
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity);
  const hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const c of main) lo.min(c.min), hi.max(c.max);
  const ySpan = hi.y - Math.max(0, lo.y);
  const zSpan = hi.z - lo.z;
  // Four-legged: thin pieces low down, spread from front to back.
  const lowThin = main.filter((c) => c.max.y < 0.62 * hi.y && c.thick < 0.16 && c.len > 0.18);
  let zs = 0;
  if (lowThin.length) zs = Math.max(...lowThin.map((c) => c.cen.z)) - Math.min(...lowThin.map((c) => c.cen.z));
  const quad = zs > 0.32 && zSpan > 0.6 && zSpan > 0.5 * ySpan;

  const out = parts.map((p) => {
    const n = p.geo?.attributes?.position?.count ?? 0;
    const o = { rigB: new Float32Array(n * 4), rigP: new Float32Array(n * 3), rigF: new Float32Array(n * 3), rigQ: new Float32Array(n * 4), n };
    // Per-figure variants (see variant()).
    const fv = p.geo?.attributes?.fvar;
    if (fv && p.rig !== false) for (let i = 0; i < n; i++) o.rigQ[i * 4 + 3] = fv.getX(i);
    return o;
  });
  const pos = (c) => parts[c.part].geo.attributes.position;
  const setV = (c, i, bone, w, piv, restA = 0, hold = 0, fall = null) => {
    const o = out[c.part];
    o.rigB.set([bone, w, restA, hold], i * 4);
    o.rigP.set([piv.x, piv.y, piv.z], i * 3);
    if (fall) o.rigF.set([fall.x, fall.y, fall.z], i * 3);
  };
  const tmp = new THREE.Vector3();

  if (quad) {
    let body = main[0];
    const vol = (c) => c.size.x * c.size.y * c.size.z;
    for (const c of main) if (vol(c) > vol(body)) body = c;
    const belly = body.min.y;
    const bz0 = body.min.z;
    const bz1 = body.max.z;
    const bcz = body.cen.z;
    const cand = main.filter((c) => c !== body && !c.rider && c.cen.y < belly + 0.12 && Math.abs(c.cen.x) > 0.03 && c.max.y < body.max.y && c.force == null);
    // Chains of overlapping pieces (thigh + cannon + hoof).
    const ch = cand.map((c, k) => k);
    const f = (k) => (ch[k] === k ? k : (ch[k] = f(ch[k])));
    const m = 0.012;
    for (let a = 0; a < cand.length; a++)
      for (let b = a + 1; b < cand.length; b++) {
        const A = cand[a];
        const B = cand[b];
        if (A.min.x - m <= B.max.x && B.min.x - m <= A.max.x && A.min.y - m <= B.max.y && B.min.y - m <= A.max.y && A.min.z - m <= B.max.z && B.min.z - m <= A.max.z) ch[f(a)] = f(b);
      }
    const chains = new Map();
    cand.forEach((c, k) => {
      const r = f(k);
      if (!chains.has(r)) chains.set(r, []);
      chains.get(r).push(c);
    });
    const legs = [...chains.values()].filter((list) => Math.min(...list.map((c) => c.min.y)) < 0.25 * belly + 0.05 && list.some((c) => c.thick < 0.16));
    if (legs.length < 3 || legs.length > 6) return { type: "rigid" };
    const used = new Set();
    for (const list of legs) {
      let n = 0;
      let cx = 0;
      let cz = 0;
      let top = null;
      for (const c of list) {
        const P = pos(c);
        for (const i of c.v) {
          tmp.fromBufferAttribute(P, i);
          cx += tmp.x;
          cz += tmp.z;
          n++;
          if (!top || tmp.y > top.y) top = tmp.clone();
        }
      }
      cx /= n;
      cz /= n;
      const bone = (cz > bcz ? BONE.qFL : BONE.qBL) + (cx > 0 ? 1 : 0);
      for (const c of list) {
        used.add(c);
        for (const i of c.v) setV(c, i, bone, 1, top);
      }
    }
    // Lance points and other small pieces at the end of a long prop stay with the body.
    for (const c of main) if (c.len < 0.35 && !c.rider && all.some((p) => p.long && !p.rider && (c.cen.distanceTo(p.A) < 0.16 || c.cen.distanceTo(p.B) < 0.16))) used.add(c);
    const headC = main.filter((c) => !used.has(c) && c !== body && !c.rider && c.cen.z > bz1 - 0.15 && c.cen.y > belly && c.force == null);
    const tailC = main.filter((c) => !used.has(c) && c !== body && !c.rider && c.cen.z < bz0 + 0.12 && c.cen.y > belly - 0.15 && c.max.y < body.max.y + 0.2 && c.force == null);
    const extreme = (list, key, sign) => {
      let best = null;
      for (const c of list) {
        const P = pos(c);
        for (const i of c.v) {
          tmp.fromBufferAttribute(P, i);
          if (!best || sign * tmp[key] > sign * best[key]) best = tmp.clone();
        }
      }
      return best;
    };
    if (headC.length) {
      const piv = extreme(headC, "z", -1);
      piv.x = 0;
      for (const c of headC) {
        used.add(c);
        for (const i of c.v) setV(c, i, BONE.qHead, 1, piv);
      }
    }
    if (tailC.length) {
      const piv = extreme(tailC, "y", 1);
      for (const c of tailC) {
        used.add(c);
        for (const i of c.v) setV(c, i, BONE.qTail, 1, piv);
      }
    }
    const half = Math.max(-body.min.x, body.max.x);
    const rider = rigRider(all.filter((c) => c.rider), pos, out, half * 0.85);
    for (const c of all) if (!used.has(c) && !c.rider) for (const i of c.v) setV(c, i, BONE.qBody, 0, tmp.set(0, 0, 0));
    return { type: "quad", out, half, len: bz1 - bz0, H: hi.y, rider };
  }

  // Upright figure.
  const center = main.filter((c) => Math.abs(c.cen.x) < 0.06);
  const skinC = center.filter((c) => c.skin);
  const H = Math.max(...(skinC.length ? skinC : center.length ? center : main).map((c) => c.max.y));
  if (!(H > 0.6 && H < 2.6) || hi.x - lo.x > 1.6) return { type: "rigid" };
  const s = H / 1.62;
  const hipY = 0.53 * H;
  const shY = 0.83 * H;
  const neckY = 0.885 * H;
  const headC = new THREE.Vector3(0, H - 0.1 * s, 0);
  const crossing = (c) => c.min.x < -0.07 * s && c.max.x > 0.07 * s;
  const bone = new Map();
  for (const c of all) {
    if (c.force != null) bone.set(c, c.force);
    else if (c.long) continue;
    else if (c.cen.distanceTo(headC) < 0.2 * s && c.len < 0.45 * s) bone.set(c, BONE.head);
    else if (c.cen.y < hipY && c.min.y < 0.36 * H && !crossing(c) && Math.abs(c.cen.x) > 0.025 * s && Math.abs(c.cen.x) < 0.16 * s) bone.set(c, c.cen.x < 0 ? BONE.legL : BONE.legR);
    else if (Math.abs(c.cen.x) > 0.07 * s && !crossing(c) && c.cen.y > 0.38 * H && c.cen.z > -0.07 * s) bone.set(c, c.cen.x < 0 ? BONE.armL : BONE.armR);
    else bone.set(c, BONE.torso);
  }
  const armV = { [BONE.armL]: [], [BONE.armR]: [] };
  for (const c of all)
    if (bone.get(c) === BONE.armL || bone.get(c) === BONE.armR) {
      const P = pos(c);
      for (let k = 0; k < c.v.length; k += 3) armV[bone.get(c)].push(new THREE.Vector3().fromBufferAttribute(P, c.v[k]));
    }
  // Long props (pikes, spears, lances): held if they pass through a hand, else fixed to the torso.
  const hold = { [BONE.armL]: 0, [BONE.armR]: 0 };
  const props = [];
  for (const c of all) {
    if (!c.long || bone.has(c)) continue;
    let b = BONE.torso;
    for (const side of [BONE.armL, BONE.armR]) {
      if (Math.sign(c.cen.x) !== (side === BONE.armL ? -1 : 1) && Math.abs(c.cen.x) > 0.03) continue;
      if (armV[side].some((p) => segDist(p, c.A, c.B) < 0.1 * s)) {
        b = side;
        hold[side] = 1;
        break;
      }
    }
    bone.set(c, b);
    props.push(c);
  }
  // Small pieces at a prop's ends (spear points, butt caps) move with it.
  for (const c of all) {
    const b = bone.get(c);
    if (c.long || c.len > 0.35 || b === BONE.head || b === BONE.legL || b === BONE.legR || c.force != null) continue;
    for (const p of props) {
      if ((b === BONE.armL || b === BONE.armR) && bone.get(p) === BONE.torso) continue;
      if (c.cen.distanceTo(p.A) < 0.14 || c.cen.distanceTo(p.B) < 0.14) bone.set(c, bone.get(p));
    }
  }
  // Shoulders, the arm's rest direction, and the turn that lays it down beside the body.
  const shoulder = {};
  const restA = {};
  const fall = {};
  for (const side of [BONE.armL, BONE.armR]) {
    const sd = side === BONE.armL ? -1 : 1;
    shoulder[side] = new THREE.Vector3(sd * 0.185 * s, shY, 0);
    const d = new THREE.Vector3();
    let n = 0;
    for (const c of all)
      if (bone.get(c) === side && !c.long) {
        const P = pos(c);
        for (const i of c.v) d.add(tmp.fromBufferAttribute(P, i)), n++;
      }
    if (!n) {
      restA[side] = 0;
      fall[side] = new THREE.Vector3();
      continue;
    }
    d.multiplyScalar(1 / n).sub(shoulder[side]);
    restA[side] = Math.atan2(-d.z, -d.y);
    d.normalize();
    const down = new THREE.Vector3(0, -1, 0);
    const axis = new THREE.Vector3().crossVectors(d, down);
    const ang = Math.acos(THREE.MathUtils.clamp(d.dot(down), -1, 1));
    fall[side] = axis.lengthSq() > 1e-8 ? axis.normalize().multiplyScalar(ang) : new THREE.Vector3(ang > 1 ? ang : 0, 0, 0);
  }
  const legX = { [BONE.legL]: [], [BONE.legR]: [] };
  for (const c of all) if (bone.get(c) === BONE.legL || bone.get(c) === BONE.legR) if (!c.long && c.len < 1.2) legX[bone.get(c)].push(c.cen.x);
  const hip = {};
  for (const side of [BONE.legL, BONE.legR]) {
    const xs = legX[side];
    hip[side] = new THREE.Vector3(xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : (side === BONE.legL ? -0.085 : 0.085) * s, hipY, 0);
  }
  const neck = new THREE.Vector3(0, neckY, 0);
  let front = 0.12 * s;
  let back = 0.12 * s;
  for (const c of all) {
    const b = bone.get(c);
    if (b === BONE.legL || b === BONE.legR) {
      for (const i of c.v) setV(c, i, b, 1, hip[b]);
    } else if (b === BONE.armL || b === BONE.armR) {
      for (const i of c.v) setV(c, i, b, 1, shoulder[b], restA[b], hold[b], fall[b]);
    } else if (b === BONE.head) {
      for (const i of c.v) setV(c, i, b, 1, neck);
    } else {
      const P = pos(c);
      const cloth = crossing(c) && !c.long;
      if (cloth && c.cen.y > hipY && c.cen.y < shY) (front = Math.max(front, c.max.z)), (back = Math.max(back, -c.min.z));
      for (const i of c.v) {
        tmp.fromBufferAttribute(P, i);
        const hw = c.long ? 0 : THREE.MathUtils.smoothstep(tmp.y, neckY - 0.03 * s, neckY + 0.07 * s);
        const lw = cloth && tmp.y < hipY ? THREE.MathUtils.clamp((hipY - tmp.y) / (0.45 * hipY), 0, 1) * THREE.MathUtils.clamp(Math.abs(tmp.x) / (0.1 * s), 0, 1) * 0.7 : 0;
        if (hw > 0.01) setV(c, i, BONE.head, hw, neck);
        else if (lw > 0.01) setV(c, i, tmp.x < 0 ? BONE.legL : BONE.legR, lw, hip[tmp.x < 0 ? BONE.legL : BONE.legR]);
        else setV(c, i, BONE.torso, 0, neck);
      }
    }
  }
  return { type: "human", out, H, s, front: Math.min(front, 0.22 * s), back: Math.min(back, 0.22 * s) };
}

// A rider on a four-legged animal (pieces of parts flagged rider): torso and head, right and left
// arm, legs, and a long prop (lance) held in the right hand. Pivots come from the rider's head.
// rigB = (bone, couch angle of the prop, side, holds a lance), rigP = pivot, rigF = shoulder,
// rigQ = (seat y, seat z, the animal's lift when lying, variant).
function rigRider(list, pos, out, lift) {
  if (!list.length) return null;
  const tmp = new THREE.Vector3();
  const solid = list.filter((c) => !c.long);
  if (!solid.length) return null;
  const skinR = solid.filter((c) => c.skin);
  const top = (skinR.length ? skinR : solid).reduce((a, c) => (c.max.y > a.max.y ? c : a));
  const hc = top.cen.clone().setX(0);
  if (!skinR.length) hc.y -= 0.12;
  const seat = new THREE.Vector3(0, hc.y - 0.62, hc.z - 0.05);
  const sh = { [BONE.rArmL]: new THREE.Vector3(-0.19, hc.y - 0.2, hc.z - 0.04), [BONE.rArmR]: new THREE.Vector3(0.19, hc.y - 0.2, hc.z - 0.04) };
  const bone = new Map();
  for (const c of solid) {
    const crossing = c.min.x < -0.05 && c.max.x > 0.05;
    if (c.force != null && c.force >= BONE.rTorso) bone.set(c, c.force);
    else if (c.cen.distanceTo(hc) < 0.17) bone.set(c, BONE.rTorso);
    else if (c.cen.y < seat.y + 0.1 && Math.abs(c.cen.x) > 0.08 && c.cen.z > hc.z - 0.15 && !crossing) bone.set(c, BONE.rLeg);
    else if (Math.abs(c.cen.x) > 0.08 && !crossing && c.cen.y >= seat.y + 0.1 && c.cen.y < hc.y + 0.1) bone.set(c, c.cen.x < 0 ? BONE.rArmL : BONE.rArmR);
    else bone.set(c, BONE.rTorso);
  }
  // The right hand: the right-arm point farthest from the shoulder.
  let hand = null;
  let far = -1;
  for (const c of solid)
    if (bone.get(c) === BONE.rArmR && !c.alt) {
      const P = pos(c);
      for (const i of c.v) {
        const dd = tmp.fromBufferAttribute(P, i).distanceTo(sh[BONE.rArmR]);
        if (dd > far) (far = dd), (hand = tmp.clone());
      }
    }
  let lance = 0;
  let grip = null;
  let couch = 0;
  const props = [];
  for (const c of list) {
    if (!c.long) continue;
    if (c.force != null && c.force >= BONE.rTorso) {
      bone.set(c, c.force);
      continue;
    }
    if (c.alt) {
      // An alternate weapon (a sword instead of the lance) moves with the right arm.
      bone.set(c, BONE.rArmR);
      continue;
    }
    const line = new THREE.Line3(c.A, c.B);
    const q = hand ? line.closestPointToPoint(hand, true, new THREE.Vector3()) : null;
    if (q && q.distanceTo(hand) < 0.2) {
      bone.set(c, BONE.rProp);
      props.push(c);
      if (!grip) {
        grip = q;
        lance = 1;
        // Tip: the end farther from the hand. Couch: turn it to point ahead, a little below level.
        const tip = c.A.distanceTo(q) > c.B.distanceTo(q) ? c.A : c.B;
        const d = tip.clone().sub(q);
        couch = Math.PI / 2 + 0.05 - Math.atan2(d.z, d.y);
      }
    } else bone.set(c, BONE.rTorso);
  }
  // Lance points and butts go with the lance.
  for (const c of solid) if (c.len < 0.35 && !c.alt && bone.get(c) === BONE.rTorso && c.cen.distanceTo(hc) > 0.3 && props.some((p) => c.cen.distanceTo(p.A) < 0.2 || c.cen.distanceTo(p.B) < 0.2)) bone.set(c, BONE.rProp);
  const hip = (x) => new THREE.Vector3(Math.sign(x) * 0.1, seat.y + 0.04, seat.z + 0.03);
  // The right arm's rest angle from hanging straight down (forward positive).
  const restA = hand ? Math.atan2(hand.z - sh[BONE.rArmR].z, sh[BONE.rArmR].y - hand.y) : 1;
  for (const c of list) {
    const b = bone.get(c);
    const o = out[c.part];
    const P = pos(c);
    for (const i of c.v) {
      tmp.fromBufferAttribute(P, i);
      const piv = b === BONE.rArmL || b === BONE.rArmR ? sh[b] : b === BONE.rProp ? grip : b === BONE.rLeg ? hip(tmp.x) : seat;
      const f = b === BONE.rArmL ? sh[BONE.rArmL] : sh[BONE.rArmR];
      o.rigB.set([b, b === BONE.rProp ? couch : b === BONE.rArmR ? restA : 0, b === BONE.rArmL ? -1 : 1, lance], i * 4);
      o.rigP.set([piv.x, piv.y, piv.z], i * 3);
      o.rigF.set([f.x, f.y, f.z], i * 3);
      o.rigQ[i * 4] = seat.y;
      o.rigQ[i * 4 + 1] = seat.z;
      o.rigQ[i * 4 + 2] = lift;
    }
  }
  return { lance, seat, head: hc };
}

// Vertex shader: bone turns about their pivots, then whole-body sway. Runs before instanceMatrix.
const RIG_GLSL = /* glsl */ `
attribute vec4 rigB;
attribute vec3 rigP;
attribute vec3 rigF;
attribute vec4 rigQ;
attribute vec4 crowdA;
attribute float crowdB;
attribute vec3 fshade;
varying vec3 vFshade;
mat3 crX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 crY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 crZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
mat3 crAxis(vec3 v) {
  float a = length(v);
  if (a < 1e-4) return mat3(1.);
  vec3 k = v / a; float c = cos(a), s = sin(a), t = 1. - c;
  return mat3(t*k.x*k.x + c, t*k.x*k.y + s*k.z, t*k.x*k.z - s*k.y,
              t*k.x*k.y - s*k.z, t*k.y*k.y + c, t*k.y*k.z + s*k.x,
              t*k.x*k.z + s*k.y, t*k.y*k.z - s*k.x, t*k.z*k.z + c);
}
float crH(float x) { return fract(sin(x * 127.1 + 3.7) * 43758.5453); }
// Rider on a horse: lean with the gallop, sabre cut / lance couched and thrust; thrown off and
// lying beside the horse when it falls.
void crowdRider(int b, inout vec3 p, inout vec3 nrm, float seed, float t, float stride, float walk, float fc, float act) {
  vec3 seatP = vec3(0., rigQ.x, rigQ.y);
  vec3 shP = rigF;
  // A figure with its alternate weapon (crowd.alt) has no lance in hand.
  float lance = rigB.w * (crowdA.z > 31.5 ? 0. : 1.);
  if (fc < 0.5) {
    float couch = clamp(fc / 0.4, 0., 1.);
    float c = fract(t * 0.5 + seed);
    float armA = 0., armZ = 0., push = 0., leanZ = 0.;
    float leanX = walk * (0.05 + 0.035 * sin(stride * 2.));
    bool cut = act > 0.5 && act < 1.5 && lance < 0.5;
    bool thrust = (act > 2.5 && act < 3.5) || (act > 0.5 && act < 1.5 && lance > 0.5);
    float k = smoothstep(0., 0.1, c) * (1. - smoothstep(0.2, 0.55, c));
    if (cut) {
      // Raise the blade over the head, cut down and across, recover.
      float restA = b == 15 ? rigB.y : 1.;
      float up = restA - 2.8, hit = restA - 0.35;
      float A = c < 0.35 ? up * smoothstep(0., 0.35, c) : (c < 0.47 ? mix(up, hit, smoothstep(0.35, 0.47, c)) : mix(hit, 0., smoothstep(0.47, 1., c)));
      armA = A;
      armZ = -0.4 * smoothstep(0., 0.3, c) * (1. - smoothstep(0.45, 0.8, c));
      float blow = smoothstep(0.36, 0.47, c) * (1. - smoothstep(0.5, 0.85, c));
      leanX += 0.2 * blow;
      leanZ = -0.14 * blow;
    } else if (lance > 0.5) {
      // Lance lowered under the arm; thrust: arm and lance driven forward, body behind them. The arm
      // comes out a little from the body so the lance runs along the right of the horse's neck.
      armA = 0.28 * couch;
      armZ = 0.12 * couch;
      leanX += 0.07 * couch;
      if (thrust) { push = 0.45 * k * couch; leanX += 0.12 * k; }
    } else if (thrust) {
      armA = -0.9 * k; push = 0.3 * k; leanX += 0.1 * k;
    }
    if (b == 18) { mat3 C = crX((rigB.y - 0.35) * couch); p = C * (p - rigP) + rigP; nrm = C * nrm; }
    if (b == 15 || b == 18) { mat3 R = crZ(armZ) * crX(armA); p = R * (p - shP) + shP; nrm = R * nrm; p.z += push; }
    else if (b == 16) { mat3 R = crX(sin(stride) * 0.06 * walk); p = R * (p - shP) + shP; nrm = R * nrm; }
    if (b != 17) { mat3 Lm = crZ(leanZ) * crX(leanX); p = Lm * (p - seatP) + seatP; nrm = Lm * nrm; }
    return;
  }
  // Fallen: the horse lies on its side (rolled about z by sgn * 90 deg, lifted by rigQ.z); the rider
  // lies on the ground beside its back, curled on his side, limbs loose, the lance flat beside him.
  float sgn = fc > 1.5 ? 1. : -1.;
  vec3 q = p;
  if (b == 17) {
    vec3 hp = vec3(rigP.x * 0.35, rigP.y, rigP.z);
    q.x = hp.x + (q.x - rigP.x) * 0.6;
    mat3 R = crX(0.7 + 0.5 * crH(seed * 2.3));
    q = R * (q - hp) + hp;
  } else if (b == 15 || b == 16 || b == 18) {
    float sd = b == 16 ? -1. : 1.;
    mat3 R = crZ(sd * (0.15 + 0.7 * crH(seed * 3.1 + sd))) * crX(-0.4 + 0.9 * crH(seed * 4.3 + sd));
    q = R * (q - shP) + shP;
  }
  float roll = (crH(seed * 6.1) > 0.5 ? 1. : -1.) * (1.35 + 0.4 * crH(seed * 8.3));
  // Roughly along the horse, head forward or back.
  float yaw = (crH(seed * 9.7) > 0.5 ? 1.5708 : -1.5708) + (crH(seed * 3.9) - 0.5) * 1.3;
  mat3 Rb = crY(yaw) * crZ(roll);
  q = Rb * (q - seatP);
  // Where he lies (from Crowd.update: stride = distance out + 4 * across, walk = ground height there).
  float zi = floor(stride / 4.);
  q += vec3(-sgn * (stride - 4. * zi), 0.2, zi * 0.1 - 0.9);
  if (b == 18) q.y = 0.04;
  q.y = max(q.y, 0.02);
  if (b == 15 || b == 16) q.y = min(q.y, 0.3);
  q.y += walk - rigQ.z;
  mat3 U = crZ(-sgn * 1.5708);
  p = U * q;
  nrm = U * Rb * nrm;
}
void crowdRig(inout vec3 p, inout vec3 nrm) {
  // Per-figure variants: hide the pieces of the alternatives this figure did not get.
  float vc = rigQ.w;
  if (vc > 299.5) {
    // Alternate weapon (300: only with crowd.alt set; 301: only without).
    if ((vc < 300.5) != (crowdA.z > 31.5)) { p = vec3(0., -50., 0.); return; }
  } else if (vc > 0.5) {
    float vg = floor(vc / 64. + 0.001);
    float vr = vc - vg * 64.;
    float vn = floor(vr / 8. + 0.001);
    float vk = vr - vn * 8. - 1.;
    if (abs(floor(crH(crowdB * (1.37 + vg * 0.71) + 4.1) * vn) - vk) > 0.5) { p = vec3(0., -50., 0.); return; }
  }
  int b = int(rigB.x + 0.5);
  if (b == 0) return;
  float w = rigB.y;
  float seed = crowdB;
  float t = crowdA.w;
  float stride = crowdA.x;
  float walk = mod(crowdA.z, 4.) > 0.5 ? 0. : crowdA.y;
  float fc = mod(crowdA.z, 4.);            // 0 standing, 1 lying face down, 2 face up (or on a side); + 0.4 * lance couched
  float act = floor(mod(crowdA.z, 32.) / 4. + 0.01);  // 1 strike, 2 fire, 3 thrust, 4 sling, 5 couch lance (riders); + 32: alternate weapon
  if (b >= 14) { crowdRider(b, p, nrm, seed, t, crowdA.x, crowdA.y, fc, act); return; }
  float fallen = fc > 0.5 ? 1. : 0.;
  float gside = fc > 1.5 ? -1. : 1.;        // which way (local z) the ground is when lying
  vec3 piv = rigP;
  mat3 R = mat3(1.);
  float still = 1. - min(walk, 1.);
  if (b <= 6) {
    float sd = (b == 2 || b == 4) ? -1. : 1.;
    if (b == 2 || b == 3) {
      float a = -sd * sin(stride) * 0.42 * walk;
      R = fallen > 0.5 ? crZ(sd * (0.05 + 0.16 * crH(seed + sd)) * w) * crX(-gside * 0.12 * w) : crX(a * w);
    } else if (b == 4 || b == 5) {
      float restA = rigB.z, hold = rigB.w;
      if (fallen > 0.5) {
        float spread = hold > 0.5 ? 0.08 + 0.2 * crH(seed * 3.1 + sd) : 0.2 + 1.15 * crH(seed * 3.1 + sd);
        // Lay the arm (and anything in the hand) flat beside the body, then down onto the ground.
        mat3 R1 = crZ(sd * spread) * crAxis(rigF);
        mat3 T = crX(-gside * 0.2);
        vec3 q = R1 * (p - piv);
        q.z *= 0.25;
        p = T * q + piv;
        nrm = T * R1 * nrm;
      } else {
        float a = sd * sin(stride) * 0.36 * walk * (1. - 0.8 * hold) * max(cos(restA), 0.);
        a += sin(t * 0.8 + sd * 1.7) * 0.035 * still;
        if (act > 0.5) {
          float c = fract(t * 0.42 + seed);
          if (act < 1.5 && (b == 5 || hold > 0.5)) {
            // Strike: raise, smash down, recover.
            float A = c < 0.4 ? -2.5 * smoothstep(0., 0.4, c) : (c < 0.5 ? mix(-2.5, -0.55, smoothstep(0.4, 0.5, c)) : mix(-0.55, 0., smoothstep(0.5, 1., c)));
            a = (A - restA) * (b == 5 ? 1. : 0.6);
          } else if (act > 2.5 && act < 3.5) {
            // Thrust: both hands drive the weapon forward and draw it back.
            float k = smoothstep(0., 0.1, c) * (1. - smoothstep(0.18, 0.55, c));
            p.z += 0.3 * k;
            a += -0.15 * k;
          } else if (act > 3.5 && act < 4.5 && b == 5) {
            // Sling: the raised hand whirls about the shoulder.
            R = crY(t * 11.);
          }
        }
        R = R * crX(a);
      }
    } else {
      float yaw = (sin(t * 0.21) * 0.5 + sin(t * 0.57 + 1.3) * 0.22) * (1. - 0.6 * min(walk, 1.));
      float nod = sin(t * 0.33) * 0.05 + walk * sin(stride * 2.) * 0.025;
      if (fallen > 0.5) { yaw = (crH(seed * 5.) > 0.5 ? 1. : -1.) * (0.4 + 0.5 * crH(seed * 7.)); nod = 0.; }
      R = crY(yaw * w) * crX(nod * w);
    }
    p = R * (p - piv) + piv;
    nrm = R * nrm;
    if (fallen < 0.5) {
      // Weight shifts and breathing sway about the feet; lean into the walk or the blow.
      float c = fract(t * 0.42 + seed);
      float blow = act > 0.5 && act < 1.5 ? smoothstep(0.38, 0.48, c) * (1. - smoothstep(0.5, 0.8, c)) * 0.12 : 0.;
      float kick = act > 1.5 && act < 2.5 ? exp(-fract(t * 0.23 + seed) * 14.) * 0.09 : 0.;
      mat3 G = crZ(sin(t * 0.5) * 0.014 * still) * crX(walk * 0.06 + blow - kick + sin(t * 0.37) * 0.012 * still);
      p = G * p;
      nrm = G * nrm;
    }
  } else {
    if (b >= 7 && b <= 10) {
      float ph = (b == 7 || b == 10) ? 0. : 3.14159;
      float frontLeg = b <= 8 ? 1. : 0.;
      float a = -sin(stride + ph) * 0.5 * walk;
      if (fallen > 0.5) a = (frontLeg > 0.5 ? -0.5 : 0.45) + (crH(seed + float(b)) - 0.5) * 0.5;
      R = crX(a);
    } else if (b == 11) {
      float nod = walk * sin(stride * 2.) * 0.07 + still * (sin(t * 0.19) * 0.13 + 0.04);
      float yaw = still * sin(t * 0.13 + 1.) * 0.2;
      if (fallen > 0.5) { nod = 0.25; yaw = 0.3; }
      R = crY(yaw) * crX(nod);
    } else if (b == 12) {
      R = crY(sin(t * 1.7) * 0.25 * still) * crX(-walk * 0.35);
    }
    p = R * (p - piv) + piv;
    nrm = R * nrm;
  }
}
`;

// For a plain mesh (not a Crowd) whose geometry has faceGeo's shading shell: apply its shading.
export function shadeFaces(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = function (sh, r) {
    prev?.call(this, sh, r);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 fshade;\nvarying vec3 vFshade;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFshade = fshade;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFshade;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 1. - vFshade;");
  };
  mat.customProgramCacheKey = () => "faceshade1";
  return mat;
}

const patched = new WeakSet();
function patchMaterial(mat) {
  if (!mat || patched.has(mat)) return mat;
  patched.add(mat);
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = function (sh, r) {
    prev?.call(this, sh, r);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\n" + RIG_GLSL)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvFshade = fshade;\nvec3 crowdP = vec3( position );\ncrowdRig( crowdP, objectNormal );\n#define CROWD_P")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n#ifdef CROWD_P\ntransformed = crowdP;\n#else\nvFshade = fshade;\n{ vec3 crowdN = vec3( 0., 1., 0. ); crowdRig( transformed, crowdN ); }\n#endif",
      );
    // Face shading (faceGeo): darken the skin colour where the shell says so.
    if (sh.fragmentShader.includes("#include <color_fragment>"))
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vFshade;")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 1. - vFshade;");
  };
  mat.customProgramCacheKey = () => "crowdrig4|" + (prevKey && prev ? prevKey() : "");
  mat.needsUpdate = true;
  return mat;
}

// Skin tones for figures flagged skin (light brown to dark brown, a few lighter or darker); scenes can
// pass opts.skin(i, rand) instead.
export const skinTone = (r) => {
  const k = r();
  const l = 0.3 + r() * 0.11 + (k < 0.1 ? -0.05 : k > 0.92 ? 0.07 : 0);
  return new THREE.Color().setHSL(0.058 + r() * 0.03, 0.34 + r() * 0.14, l);
};
// Iberian skin for the built-in Spaniards (lighter, weathered).
const iberianSkin = (i, r) => new THREE.Color().setHSL(0.055 + r() * 0.025, 0.36 + r() * 0.12, 0.5 + r() * 0.12);

// ---- Crowd ----------------------------------------------------------------

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpQ2 = new THREE.Quaternion();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3(1, 1, 1);
const up = new THREE.Vector3(0, 1, 0);
const side = new THREE.Vector3(1, 0, 0);
const fwd = new THREE.Vector3(0, 0, 1);
const frac = (x) => x - Math.floor(x);
// Without the rig (no shader), keep only the first alternative of each variant group.
function firstVariants(src) {
  const geo = src.clone();
  const fv = geo.attributes.fvar;
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const c = fv.getX(i);
    if (c > 0.5 && c !== 301 && (c === 300 || (c - 1) % 8 !== 0)) P.setXYZ(i, 0, -50, 0);
  }
  return geo;
}

export class Crowd {
  /**
   * kind: "inca" | "spaniard" | "horse", or an array of parts for a custom figure:
   *   [{ geo, mat, tint?: true, tint2?: true, skin?: true, rig?: false, bone?: "armR"... }]
   *   (build geo with at/cyl/sph/cap/merge/bar/lathe, in meters around the feet, forward = +z).
   *   Parts with tint take opts.tint(i, rand) colors.
   * opts.tunic: texture for Inca tunics; opts.tint(i, r) -> THREE.Color; opts.tint2 for riders;
   * opts.rig = false: no limb motion; opts.action: default crowd.action for every figure
   * (0 none, 1 strike, 2 fire, 3 thrust, 4 sling; riders: 1 sabre cut, 3 lance thrust, 5 lance
   * couched for the charge; 0 = lance carried upright).
   * Horses with riders (parts flagged rider: true): the rider strikes from the saddle, and when the
   * horse falls he is thrown and lies on the ground beside it.
   * crowd.alt[i] = 1 shows the figure's alternate weapon (pieces tagged with altWeapon) instead of
   * its main one, e.g. a sword instead of the lance; with action 1 the rider cuts with it.
   * opts.skin(i, rand): skin colours for parts flagged skin (default skinTone).
   * Figures are drawn mirrored in x (opts.mirror = false to opt out): the local frame (x east, y up,
   * z south) has +x on a figure's left, so without it the "right hand" (+x) would be the left one.
   * Anything placed beside a figure's right hand goes at local -x rotated by the heading.
   */
  constructor(parent, kind, count, opts = {}) {
    this.count = count;
    const r = rng(opts.seed ?? 11);
    this.mirror = opts.mirror !== false;
    const parts = Array.isArray(kind)
      ? kind
      : kind === "inca" ? incaKind(opts.tunic ?? clothTexture(), opts.extras) : kind === "spaniard" ? spaniardFootKind(opts) : horseKind(opts);
    const f = () => new Float32Array(count);
    Object.assign(this, {
      x: f(), z: f(), y: f(), heading: f(), tx: f(), tz: f(), speed: f(), delay: f(), phase: f(), stride: f(), walk: f(),
      fallen: new Uint8Array(count), visible: new Uint8Array(count).fill(1), moving: new Uint8Array(count),
      action: new Uint8Array(count).fill(opts.action ?? 0),
      alt: new Uint8Array(count),
      pose: f(),
      queue: new Array(count).fill(null),
    });
    const rig = opts.rig === false ? { type: "rigid" } : rigParts(parts);
    this.rig = rig;
    this.animA = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.animB = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
    const depthMat = rig.type !== "rigid" && count <= 200 ? patchMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })) : null;
    this.meshes = parts.map((p, k) => {
      let geo = p.geo;
      if (rig.type !== "rigid") {
        // A light copy that shares the part's buffers, plus the rig and per-figure attributes.
        geo = new THREE.BufferGeometry();
        geo.index = p.geo.index;
        for (const name in p.geo.attributes) geo.setAttribute(name, p.geo.attributes[name]);
        for (const g of p.geo.groups) geo.addGroup(g.start, g.count, g.materialIndex);
        const o = rig.out[k];
        geo.setAttribute("rigB", new THREE.BufferAttribute(o.rigB, 4));
        geo.setAttribute("rigP", new THREE.BufferAttribute(o.rigP, 3));
        geo.setAttribute("rigF", new THREE.BufferAttribute(o.rigF, 3));
        geo.setAttribute("rigQ", new THREE.BufferAttribute(o.rigQ, 4));
        geo.setAttribute("crowdA", this.animA);
        geo.setAttribute("crowdB", this.animB);
        if (Array.isArray(p.mat)) p.mat.forEach(patchMaterial);
        else patchMaterial(p.mat);
      }
      else if (p.geo?.attributes?.fvar) geo = firstVariants(p.geo);
      const mesh = new THREE.InstancedMesh(geo, p.mat, count);
      // Shadows only for small groups (horses, riders): a crowd of thousands would double the cost.
      mesh.castShadow = count <= 200;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      if (depthMat) mesh.customDepthMaterial = depthMat;
      if (p.tint || p.tint2 || p.skin || p.color) {
        for (let i = 0; i < count; i++) {
          const c = p.skin
            ? (p.color?.(i, r) ?? opts.skin?.(i, r) ?? skinTone(r))
            : p.color
              ? p.color(i, r)
              : p.tint2
                ? (opts.tint2?.(i, r) ?? new THREE.Color(0x333333))
                : (opts.tint?.(i, r) ?? new THREE.Color(0xffffff));
          mesh.setColorAt(i, c);
        }
      }
      // Mirrored (see update): the geometry's +x is the figure's right hand.
      if (this.mirror) mesh.scale.x = -1;
      parent.add(mesh);
      return mesh;
    });
    for (let i = 0; i < count; i++) this.phase[i] = r() * Math.PI * 2;
    this.animB.array.set(this.phase);
    this.t = 0;
    this.ground = null; // (x, z) -> y
    this.gait = opts.gait ?? (kind === "horse" ? 9 : 7);
  }

  place(i, x, z, heading = 0) {
    this.x[i] = this.tx[i] = x;
    this.z[i] = this.tz[i] = z;
    this.heading[i] = heading;
    this.moving[i] = 0;
  }

  // Walk through waypoints [[x, z], ...].
  route(i, pts, speed = 1.3, delay = 0) {
    const [first, ...rest] = pts;
    this.moveTo(i, first[0], first[1], speed, delay);
    this.queue[i] = rest.length ? rest : null;
  }

  moveTo(i, x, z, speed = 1.3, delay = 0) {
    this.queue[i] = null;
    this.tx[i] = x;
    this.tz[i] = z;
    this.speed[i] = speed;
    this.delay[i] = delay;
    this.moving[i] = 1;
  }

  // Where a fallen figure lies: { x, z } at the middle of its body, angle = its heading on the ground.
  lying(i) {
    const ph = this.phase[i];
    if (this.rig.type === "human") {
      const hd = this.heading[i] + Math.sin(ph * 13.7) * 1.1;
      const f = (frac(ph * 7.31) > 0.5 ? -1 : 1) * 0.42 * this.rig.H;
      return { x: this.x[i] + Math.sin(hd) * f, z: this.z[i] + Math.cos(hd) * f, angle: hd };
    }
    if (this.rig.type === "quad") return { x: this.x[i], z: this.z[i], angle: this.heading[i] + Math.sin(ph * 13.7) * 0.6 };
    return { x: this.x[i] + Math.sin(this.heading[i]) * 0.8, z: this.z[i] + Math.cos(this.heading[i]) * 0.8, angle: this.heading[i] };
  }

  update(dt) {
    this.t += dt;
    const n = this.count;
    const A = this.animA.array;
    const type = this.rig.type;
    const tw = Math.min(1, dt * 5);
    for (let i = 0; i < n; i++) {
      let walking = false;
      if (this.moving[i]) {
        if (this.delay[i] > 0) this.delay[i] -= dt;
        else {
          const dx = this.tx[i] - this.x[i];
          const dz = this.tz[i] - this.z[i];
          const d = Math.hypot(dx, dz);
          const step = this.speed[i] * dt;
          if (d <= step) {
            this.x[i] = this.tx[i];
            this.z[i] = this.tz[i];
            const q = this.queue[i];
            if (q && q.length) {
              const [nx, nz] = q.shift();
              this.tx[i] = nx;
              this.tz[i] = nz;
              walking = true;
            } else this.moving[i] = 0;
          } else {
            this.x[i] += (dx / d) * step;
            this.z[i] += (dz / d) * step;
            const target = Math.atan2(dx, dz);
            let dh = target - this.heading[i];
            dh = Math.atan2(Math.sin(dh), Math.cos(dh));
            this.heading[i] += dh * Math.min(1, dt * 6);
            walking = true;
          }
        }
      }
      const fallen = this.fallen[i];
      const sp = walking ? this.speed[i] / 1.3 : 0;
      this.walk[i] += ((fallen ? 0 : Math.min(1.2, sp)) - this.walk[i]) * tw;
      if (walking) this.stride[i] += dt * this.gait * Math.sqrt(Math.min(6, Math.max(0.3, sp)));
      const x = this.x[i];
      const z = this.z[i];
      const gy = this.ground ? this.ground(x, z) : 0;
      const ph = this.phase[i];
      // Which way a fallen figure lies: face down or up (people), on either side (animals).
      const up2 = frac(ph * 7.31) > 0.5;
      let lift = 0;
      if (fallen && type === "human") {
        const H = this.rig.H;
        const hd = this.heading[i] + Math.sin(ph * 13.7) * 1.1;
        const sx = Math.sin(hd) * (up2 ? -1 : 1);
        const sz = Math.cos(hd) * (up2 ? -1 : 1);
        const L = 0.8 * H;
        const g2 = this.ground ? this.ground(x + sx * L, z + sz * L) : gy;
        const tilt = Math.max(-0.6, Math.min(0.6, Math.atan2(g2 - gy, L)));
        tmpQ.setFromAxisAngle(up, hd);
        tmpQ.multiply(tmpQ2.setFromAxisAngle(side, (up2 ? -1 : 1) * (Math.PI / 2 - tilt)));
        lift = (up2 ? this.rig.back : this.rig.front) * 0.75;
      } else if (fallen && type === "quad") {
        tmpQ.setFromAxisAngle(up, this.heading[i] + Math.sin(ph * 13.7) * 0.6);
        tmpQ.multiply(tmpQ2.setFromAxisAngle(fwd, (up2 ? 1 : -1) * (this.mirror ? -1 : 1) * Math.PI / 2));
        lift = this.rig.half * 0.85;
      } else {
        tmpQ.setFromAxisAngle(up, this.heading[i]);
        if (fallen) {
          tmpQ.multiply(tmpQ2.setFromAxisAngle(side, Math.PI / 2));
          lift = 0.15;
        }
      }
      const w = this.walk[i];
      const bob = fallen ? 0 : w * Math.abs(Math.cos(this.stride[i])) * (type === "quad" ? 0.06 : 0.04) - w * 0.02;
      tmpP.set(x, gy + this.y[i] + bob + lift, z);
      const s = this.visible[i] ? 1 : 0;
      tmpS.set(s, s, s);
      tmpM.compose(tmpP, tmpQ, tmpS);
      if (this.mirror) {
        // The meshes are scaled by -1 in x (so three.js keeps the faces' winding right); instance
        // matrix S M S, so the world sees M applied to the geometry mirrored in x.
        const e = tmpM.elements;
        e[1] = -e[1];
        e[2] = -e[2];
        e[4] = -e[4];
        e[8] = -e[8];
        e[12] = -e[12];
      }
      for (const m of this.meshes) m.setMatrixAt(i, tmpM);
      const k = i * 4;
      A[k] = this.stride[i];
      A[k + 1] = w;
      if (fallen && this.rig.rider) {
        // A thrown rider lies beside the horse's back: distance out, along, and the ground there.
        const D = 1.9 + 0.8 * frac(ph * 5.31);
        const zq = Math.round(frac(ph * 4.13) * 18);
        const hd = this.heading[i] + Math.sin(ph * 13.7) * 0.6;
        const lx = -(up2 ? 1 : -1) * (this.mirror ? -1 : 1) * D;
        const lz = zq * 0.1 - 0.9;
        const gr = this.ground ? this.ground(x + lx * Math.cos(hd) + lz * Math.sin(hd), z - lx * Math.sin(hd) + lz * Math.cos(hd)) : gy;
        A[k] = D + 4 * zq;
        A[k + 1] = Math.max(-1.5, Math.min(1.5, gr - gy));
      }
      // Riders: the lance comes down to the charge (action 1, 3, 5) over about a second.
      let couch = 0;
      if (this.rig.rider && !fallen) {
        const a = this.action[i];
        this.pose[i] += ((a === 1 || a === 3 || a === 5 ? 1 : 0) - this.pose[i]) * Math.min(1, dt * 1.8);
        couch = 0.4 * this.pose[i];
      }
      A[k + 2] = (fallen ? (up2 ? 2 : 1) : 0) + 4 * (fallen ? 0 : this.action[i]) + couch + (this.alt[i] ? 32 : 0);
      A[k + 3] = (this.t + ph * 9) % 1000;
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
    this.animA.needsUpdate = true;
  }
}
