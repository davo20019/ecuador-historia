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
export const merge = (list) => mergeGeometries(list);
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

// Head at height y (center of the skull): skull, jaw, nose; skin.
function headGeo(y, z = 0) {
  return [
    at(sph(0.098, 7, 5), 0, y, z, 0, 0, 0, 0.9, 1.08, 1.0),
    at(sph(0.066, 5, 3), 0, y - 0.058, z + 0.035, 0, 0, 0, 0.92, 0.8, 1.0),
    at(new THREE.ConeGeometry(0.019, 0.045, 4), 0, y - 0.012, z + 0.1, Math.PI / 2, Math.PI / 4, 0),
  ];
}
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
      // Short black hair, cut with a fringe as the chroniclers describe for Inca men.
      geo: merge(hairGeo(1.535, 0.005)),
      mat: new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.9 }),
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
      mat: new THREE.MeshStandardMaterial({ color: 0xc89a7a, roughness: 0.7 }),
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
      // Hair and a full beard.
      geo: merge([...hairGeo(1.585, 0.005), at(sph(0.07, 6, 4), 0, 1.522, 0.042, 0, 0, 0, 1, 0.95, 0.85)]),
      mat: new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.9 }),
    },
  ];
}

// Horse (a smaller Andalusian-type mount, ~1.45 m at the withers) with a rider and lance.
// Part order kept: 0 coat (tint), 1 mane/tail/hooves, 2 rider's clothes (tint2), 3 skin, 4 steel, 5 tack.
function horseKind() {
  const legs = [];
  const hooves = [];
  for (const s of [-1, 1]) {
    // Fore: forearm, knee, cannon. Hind: gaskin, hock, cannon.
    legs.push(bar([s * 0.15, 1.02, 0.56], [s * 0.15, 0.52, 0.6], 0.078, 0.05, 6, true), at(sph(0.055, 5, 4), s * 0.15, 0.52, 0.6), bar([s * 0.15, 0.52, 0.6], [s * 0.15, 0.09, 0.62], 0.04, 0.037, 5, true));
    legs.push(bar([s * 0.165, 1.08, -0.55], [s * 0.165, 0.58, -0.72], 0.105, 0.055, 6, true), at(sph(0.058, 5, 4), s * 0.165, 0.58, -0.72), bar([s * 0.165, 0.58, -0.72], [s * 0.165, 0.09, -0.64], 0.042, 0.038, 5, true));
    hooves.push(at(cyl(0.045, 0.058, 0.1, 6), s * 0.15, 0.05, 0.62), at(cyl(0.047, 0.06, 0.1, 6), s * 0.165, 0.05, -0.64));
  }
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
      // Mane, tail, hooves; the rider's boots.
      geo: merge([
        at(new THREE.BoxGeometry(0.05, 0.13, 0.58), 0, 1.68, 0.76, -0.9, 0, 0),
        bar([0, 1.3, -0.98], [0, 0.7, -1.18], 0.045, 0.09, 6),
        ...hooves,
        ...[-1, 1].flatMap((s) => [bar([s * 0.25, 1.47, 0.3], [s * 0.26, 1.08, 0.2], 0.056, 0.05, 6), at(new THREE.BoxGeometry(0.09, 0.07, 0.22), s * 0.26, 1.06, 0.26)]),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.8 }),
    },
    {
      // Rider: doublet, thighs astride, arms forward to the reins.
      geo: merge([
        lathe([[0.15, 1.5], [0.168, 1.62], [0.172, 1.78], [0.185, 1.9], [0.155, 1.99], [0.07, 2.04]], 8, 0.75),
        ...[-1, 1].flatMap((s) => [
          bar([s * 0.1, 1.58, -0.02], [s * 0.25, 1.48, 0.3], 0.075, 0.062, 6),
          bar([s * 0.19, 1.94, -0.04], [s * 0.235, 1.74, 0.04], 0.052, 0.046, 6, true),
          at(sph(0.046, 5, 4), s * 0.235, 1.74, 0.04),
          bar([s * 0.235, 1.74, 0.04], [s * 0.15, 1.64, 0.3], 0.044, 0.037, 6, true),
        ]),
      ]),
      mat: new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.85 }),
      tint2: true,
    },
    {
      geo: merge([bar([0, 2.0, -0.01], [0, 2.09, 0.0], 0.05, 0.046, 6, true), ...headGeo(2.14, 0.0), ...[-1, 1].map((s) => at(sph(0.045, 5, 4), s * 0.145, 1.63, 0.34))]),
      mat: new THREE.MeshStandardMaterial({ color: 0xc89a7a, roughness: 0.7 }),
    },
    {
      // Helmet and a lance held forward.
      geo: merge([
        at(cap(0.112), 0, 2.155, -0.005, 0, 0, 0, 1, 1.35, 1.12),
        at(cyl(0.165, 0.165, 0.012, 12), 0, 2.155, -0.005, 0, 0, 0, 1, 1, 1.12),
        bar([0.27, 1.72, -0.85], [0.3, 2.12, 2.5], 0.022, 0.016, 6),
        at(new THREE.ConeGeometry(0.026, 0.2, 4), 0.302, 2.135, 2.65, Math.PI / 2 - 0.12, 0, 0),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.85, roughness: 0.35 }),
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
  ];
}

// ---- Rigging --------------------------------------------------------------

const BONE = { none: 0, torso: 1, legL: 2, legR: 3, armL: 4, armR: 5, head: 6, qFL: 7, qFR: 8, qBL: 9, qBR: 10, qHead: 11, qTail: 12, qBody: 13 };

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
    return { v, min, max, cen, A, B, len, thick, long: len > 0.9 && thick < 0.09, size: max.clone().sub(min) };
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
    return { rigB: new Float32Array(n * 4), rigP: new Float32Array(n * 3), rigF: new Float32Array(n * 3), n };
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
    const cand = main.filter((c) => c !== body && c.cen.y < belly + 0.12 && Math.abs(c.cen.x) > 0.03 && c.max.y < body.max.y && c.force == null);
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
    for (const c of main) if (c.len < 0.35 && all.some((p) => p.long && (c.cen.distanceTo(p.A) < 0.16 || c.cen.distanceTo(p.B) < 0.16))) used.add(c);
    const headC = main.filter((c) => !used.has(c) && c !== body && c.cen.z > bz1 - 0.15 && c.cen.y > belly && c.force == null);
    const tailC = main.filter((c) => !used.has(c) && c !== body && c.cen.z < bz0 + 0.12 && c.cen.y > belly - 0.15 && c.max.y < body.max.y + 0.2 && c.force == null);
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
    for (const c of all) if (!used.has(c)) for (const i of c.v) setV(c, i, BONE.qBody, 0, tmp.set(0, 0, 0));
    return { type: "quad", out, half: Math.max(-body.min.x, body.max.x), len: bz1 - bz0, H: hi.y };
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

// Vertex shader: bone turns about their pivots, then whole-body sway. Runs before instanceMatrix.
const RIG_GLSL = /* glsl */ `
attribute vec4 rigB;
attribute vec3 rigP;
attribute vec3 rigF;
attribute vec4 crowdA;
attribute float crowdB;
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
void crowdRig(inout vec3 p, inout vec3 nrm) {
  int b = int(rigB.x + 0.5);
  if (b == 0) return;
  float w = rigB.y;
  float seed = crowdB;
  float t = crowdA.w;
  float stride = crowdA.x;
  float walk = crowdA.y;
  float fc = mod(crowdA.z, 4.);            // 0 standing, 1 lying face down, 2 face up (or on a side)
  float act = floor(crowdA.z / 4. + 0.01);  // 1 strike, 2 fire, 3 thrust, 4 sling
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
          } else if (act > 3.5 && b == 5) {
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
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvec3 crowdP = vec3( position );\ncrowdRig( crowdP, objectNormal );\n#define CROWD_P")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n#ifdef CROWD_P\ntransformed = crowdP;\n#else\n{ vec3 crowdN = vec3( 0., 1., 0. ); crowdRig( transformed, crowdN ); }\n#endif",
      );
  };
  mat.customProgramCacheKey = () => "crowdrig2|" + (prevKey && prev ? prevKey() : "");
  mat.needsUpdate = true;
  return mat;
}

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

export class Crowd {
  /**
   * kind: "inca" | "spaniard" | "horse", or an array of parts for a custom figure:
   *   [{ geo, mat, tint?: true, tint2?: true, skin?: true, rig?: false, bone?: "armR"... }]
   *   (build geo with at/cyl/sph/cap/merge/bar/lathe, in meters around the feet, forward = +z).
   *   Parts with tint take opts.tint(i, rand) colors.
   * opts.tunic: texture for Inca tunics; opts.tint(i, r) -> THREE.Color; opts.tint2 for riders;
   * opts.rig = false: no limb motion; opts.action: default crowd.action for every figure
   * (0 none, 1 strike, 2 fire, 3 thrust, 4 sling).
   */
  constructor(parent, kind, count, opts = {}) {
    this.count = count;
    const r = rng(opts.seed ?? 11);
    const parts = Array.isArray(kind)
      ? kind
      : kind === "inca" ? incaKind(opts.tunic ?? clothTexture(), opts.extras) : kind === "spaniard" ? spaniardFootKind(opts) : horseKind();
    const f = () => new Float32Array(count);
    Object.assign(this, {
      x: f(), z: f(), y: f(), heading: f(), tx: f(), tz: f(), speed: f(), delay: f(), phase: f(), stride: f(), walk: f(),
      fallen: new Uint8Array(count), visible: new Uint8Array(count).fill(1), moving: new Uint8Array(count),
      action: new Uint8Array(count).fill(opts.action ?? 0),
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
        geo.setAttribute("crowdA", this.animA);
        geo.setAttribute("crowdB", this.animB);
        if (Array.isArray(p.mat)) p.mat.forEach(patchMaterial);
        else patchMaterial(p.mat);
      }
      const mesh = new THREE.InstancedMesh(geo, p.mat, count);
      // Shadows only for small groups (horses, riders): a crowd of thousands would double the cost.
      mesh.castShadow = count <= 200;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      if (depthMat) mesh.customDepthMaterial = depthMat;
      if (p.tint || p.tint2 || p.skin || p.color) {
        for (let i = 0; i < count; i++) {
          const c = p.skin
            ? new THREE.Color().setHSL(0.07 + r() * 0.02, 0.38 + r() * 0.1, 0.33 + r() * 0.08)
            : p.color
              ? p.color(i, r)
              : p.tint2
                ? (opts.tint2?.(i, r) ?? new THREE.Color(0x333333))
                : (opts.tint?.(i, r) ?? new THREE.Color(0xffffff));
          mesh.setColorAt(i, c);
        }
      }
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
        tmpQ.multiply(tmpQ2.setFromAxisAngle(fwd, (up2 ? 1 : -1) * Math.PI / 2));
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
      for (const m of this.meshes) m.setMatrixAt(i, tmpM);
      const k = i * 4;
      A[k] = this.stride[i];
      A[k + 1] = w;
      A[k + 2] = (fallen ? (up2 ? 2 : 1) : 0) + 4 * (fallen ? 0 : this.action[i]);
      A[k + 3] = (this.t + ph * 9) % 1000;
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
    this.animA.needsUpdate = true;
  }
}
