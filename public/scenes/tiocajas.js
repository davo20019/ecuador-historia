// Tiocajas, 1534: Rumiñahui's army meets Benalcázar and his Cañari allies in the páramo south of Riobamba.
// Sources (secondary, see /fuentes): about 12,000 under Rumiñahui (Enciclopedia del Ecuador); 140–200
// Spaniards; Cañari numbers unknown. No clear winner. The exact battlefield is not known.
// Weapons and dress follow what the chroniclers describe for Inca armies in general (slings, star-headed
// maces, spears, small shields; Cañari long hair and hoop crown per Cieza); who carried what here is an estimate.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun } from "@scenes/engine";
import { Crowd, at, cyl, sph, cap, merge, faceGeo, beardVariants, hairColor, altWeapon, swordGeo } from "@scenes/figures";

// The Tiocajas pass, approximate.
export const ORIGIN = [-78.735, -1.97];

// Where the Cañari and the Inca front meet (local meters); the close camera looks here.
const MELEE = [40, -22];

// ---- Geometry helpers ------------------------------------------------------------

// A tapered cylinder from point a to point b.
function bar(a, b, r0, r1 = r0, seg = 5) {
  const A = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(A);
  const L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(...a);
}
const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => at(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
// Two-segment limb through an elbow/knee.
const limb = (a, b, c, r) => [bar(a, b, r * 1.1, r), bar(b, c, r, r * 0.85), at(sph(r * 1.05, 5, 4), ...b)];
const scaled = (list, s) => list.map((g) => g.scale(s, s, s));

// ---- Textures ----------------------------------------------------------------------

const noise = (g, w, h, seed, n = 3000, a = 0.1) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * a})` : `rgba(255,255,255,${r() * a * 0.7})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1);
  }
};
// Plain woven cloth with a darker hem band (tinted per figure).
const weave = (seed) =>
  canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = `rgba(0,0,0,${0.03 + ((y * 7) % 5) * 0.012})`;
      g.fillRect(0, y, w, 1);
    }
    // Warp lines and a woven band of small squares at the waist.
    for (let x = 0; x < w; x += 3) {
      g.fillStyle = `rgba(0,0,0,${0.02 + ((x * 13) % 7) * 0.008})`;
      g.fillRect(x, 0, 1, h);
    }
    noise(g, w, h, seed, 2500, 0.12);
    const r = rng(seed + 1);
    for (let x = 0; x < w; x += 8) {
      g.fillStyle = r() < 0.5 ? "rgba(30,15,10,0.45)" : "rgba(255,240,210,0.4)";
      g.fillRect(x + 1, h * 0.52, 6, 6);
    }
    g.fillStyle = "rgba(40,20,10,0.45)";
    g.fillRect(0, 0, w, h * 0.06);
    g.fillStyle = "rgba(160,40,30,0.35)";
    g.fillRect(0, h * 0.06, w, h * 0.025);
  });
// Black-and-white checkerboard tunic with a red stepped yoke (a known Inca design; its use by these
// troops is an estimate). Cylinder UVs: v = 1 at the top.
const checker = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const n = 10;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        g.fillStyle = (x + y) % 2 ? "#ece4d2" : "#1d1a18";
        g.fillRect((x * w) / n, (y * h) / n, w / n + 1, h / n + 1);
      }
    // Yoke: stepped red V at the neck, front and back.
    g.fillStyle = "#9c2a20";
    for (const cx of [w * 0.25, w * 0.75])
      for (let k = 0; k < 4; k++) g.fillRect(cx - (4 - k) * 9, k * 9, (4 - k) * 18, 9);
    noise(g, w, h, 4, 4000, 0.12);
  });
const skinMat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
const hairMat = () => new THREE.MeshStandardMaterial({ color: 0x120e0b, roughness: 0.75 });
const woodMat = () => new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.85 });
const bronze = () => new THREE.MeshStandardMaterial({ color: 0xa8743c, metalness: 0.85, roughness: 0.42 });
const steel = () => new THREE.MeshStandardMaterial({ color: 0xaab0b8, metalness: 0.9, roughness: 0.33 });
const leather = () => new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.7 });

// ---- Figures (meters, feet at y = 0, facing +z) -------------------------------------

// Andean warrior. pose: "mace" (raised star-headed mace and shield), "sling" (whirling a sling
// overhead), "spear" (spear held upright). canari: long hair and a hoop crown instead of the headband.
function warriorParts({ pose = "mace", tunic, canari = false, s = 0.97 }) {
  const skin = [];
  const cloth = [];
  const dark = [];
  const hair = [];
  const wood = [];
  const metal = [];
  const shield = [];
  const band = [];
  const sling = [];
  // Legs (bare below the tunic), a slight stride; sandals.
  skin.push(bar([-0.08, 0.05, 0.05], [-0.08, 0.62, 0], 0.045, 0.058), bar([0.08, 0.05, -0.06], [0.08, 0.62, 0], 0.045, 0.058));
  dark.push(box(0.09, 0.03, 0.22, -0.08, 0.015, 0.09), box(0.09, 0.03, 0.22, 0.08, 0.015, -0.02));
  // Tunic (uncu), knee length, and its shoulders.
  cloth.push(at(cyl(0.17, 0.25, 0.83, 9), 0, 0.915, 0, 0, 0, 0, 1, 1, 0.72), at(cyl(0.1, 0.19, 0.1, 9), 0, 1.375, 0, 0, 0, 0, 1, 1, 0.78));
  // Neck and head.
  skin.push(at(cyl(0.045, 0.05, 0.1, 6), 0, 1.44, 0), at(sph(0.095, 8, 6), 0, 1.53, 0.005, 0, 0, 0, 1, 1.15, 1), at(sph(0.02, 4, 3), 0, 1.52, 0.1));
  hair.push(at(cap(0.101), 0, 1.545, -0.008, 0, 0, 0, 1, 1.05, 1.03));
  if (canari) {
    // Very long hair gathered behind, and the crown of fine rods "like the rim of a sieve" (Cieza).
    hair.push(bar([0, 1.56, -0.075], [0, 0.98, -0.2], 0.075, 0.035, 6));
    band.push(at(new THREE.CylinderGeometry(0.118, 0.118, 0.075, 12, 1, true), 0, 1.605, 0));
  } else {
    // Braided headband (llawt'u).
    band.push(at(new THREE.TorusGeometry(0.1, 0.014, 4, 10), 0, 1.575, 0, Math.PI / 2));
  }
  const SH = 0.2;
  const SY = 1.36;
  if (pose === "mace") {
    // Right arm raised to strike, left arm holding a small square shield with a cloth skirt.
    skin.push(...limb([SH, SY, 0], [0.31, 1.56, -0.06], [0.26, 1.82, 0.04], 0.04), ...limb([-SH, SY, 0], [-0.27, 1.2, 0.17], [-0.2, 1.24, 0.34], 0.04));
    wood.push(bar([0.26, 1.72, 0.1], [0.22, 2.3, -0.22], 0.016, 0.014));
    metal.push(at(sph(0.05, 6, 5), 0.22, 2.32, -0.23));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      metal.push(at(new THREE.ConeGeometry(0.018, 0.06, 4), 0.22 + Math.cos(a) * 0.055, 2.32, -0.23 + Math.sin(a) * 0.055, 0, -a, -Math.PI / 2));
    }
    shield.push(box(0.36, 0.36, 0.03, -0.2, 1.24, 0.39), box(0.34, 0.24, 0.012, -0.2, 0.94, 0.395));
  } else if (pose === "sling") {
    // Right hand whirls the sling above the head; the left points at the target.
    skin.push(...limb([SH, SY, 0], [0.29, 1.62, 0.0], [0.17, 1.95, 0.0], 0.04), ...limb([-SH, SY, 0], [-0.23, 1.38, 0.24], [-0.16, 1.46, 0.48], 0.04));
    sling.push(bar([0.17, 1.98, 0], [-0.08, 2.04, -0.5], 0.006), bar([0.17, 1.98, 0], [0.05, 2.06, -0.53], 0.006), at(sph(0.04, 5, 4), -0.02, 2.05, -0.53));
    // Bag of stones at the hip.
    dark.push(at(sph(0.08, 6, 5), -0.24, 0.92, 0.05, 0, 0, 0, 1, 1.2, 0.8));
  } else if (pose === "thrust") {
    // Spear levelled with both hands, thrusting forward.
    skin.push(...limb([SH, SY, 0], [0.26, 1.1, -0.05], [0.12, 1.12, 0.12], 0.04), ...limb([-SH, SY, 0], [-0.2, 1.18, 0.22], [-0.04, 1.22, 0.45], 0.04));
    wood.push(bar([0.2, 1.05, -0.6], [-0.1, 1.3, 1.6], 0.017, 0.014));
    metal.push(at(new THREE.ConeGeometry(0.025, 0.2, 4), -0.112, 1.31, 1.7, Math.PI / 2 - 0.11, 0, 0.13));
    shield.push(box(0.3, 0.3, 0.03, -0.31, 1.15, 0.0, 0, Math.PI / 2.2));
  } else {
    // Spear held upright, shield slung on the left arm.
    skin.push(...limb([SH, SY, 0], [0.29, 1.12, 0.1], [0.27, 1.16, 0.26], 0.04), ...limb([-SH, SY, 0], [-0.25, 1.06, 0.06], [-0.24, 0.84, 0.12], 0.04));
    wood.push(bar([0.27, 0.05, 0.3], [0.27, 2.55, 0.18], 0.017, 0.014));
    metal.push(at(new THREE.ConeGeometry(0.025, 0.2, 4), 0.27, 2.64, 0.175));
    shield.push(box(0.32, 0.32, 0.03, -0.3, 1.0, 0.12, 0, Math.PI / 2.4));
  }
  return [
    { geo: merge(scaled(cloth, s)), mat: new THREE.MeshStandardMaterial({ map: tunic, roughness: 0.95 }), tint: true },
    { geo: merge(scaled(skin, s)), mat: skinMat(), skin: true },
    { geo: merge(scaled(hair, s)), mat: hairMat() },
    { geo: merge(scaled(band, s)), mat: new THREE.MeshStandardMaterial({ color: canari ? 0x6e5434 : 0x7a2a1e, roughness: 0.9, side: THREE.DoubleSide }) },
    { geo: merge(scaled(dark, s)), mat: leather() },
    ...(wood.length ? [{ geo: merge(scaled(wood, s)), mat: woodMat() }] : []),
    ...(metal.length ? [{ geo: merge(scaled(metal, s)), mat: bronze() }] : []),
    ...(shield.length ? [{ geo: merge(scaled(shield, s)), mat: new THREE.MeshStandardMaterial({ map: weave(9), roughness: 0.9 }), tint2: true }] : []),
    // The sling turns with the right arm (figures.js rigs parts by bone).
    ...(sling.length ? [{ geo: merge(scaled(sling, s)), mat: new THREE.MeshStandardMaterial({ color: 0x6e5434, roughness: 0.9 }), bone: "armR" }] : []),
  ];
}

// Spanish foot soldier: brimmed helmet, doublet, puffed breeches, hose and boots, sword raised,
// round shield (rodela). Dress and arms not described for Tiocajas: estimate.
function spaniardParts() {
  const coat = [];
  const hose = [];
  const skin = [];
  const dark = [];
  const metal = [];
  const shield = [];
  dark.push(bar([-0.09, 0.0, 0.05], [-0.09, 0.42, 0.01], 0.06, 0.055), bar([0.09, 0.0, -0.05], [0.09, 0.42, 0], 0.06, 0.055));
  dark.push(box(0.1, 0.06, 0.24, -0.09, 0.03, 0.09), box(0.1, 0.06, 0.24, 0.09, 0.03, -0.01));
  hose.push(bar([-0.09, 0.4, 0.01], [-0.09, 0.72, 0], 0.055, 0.065), bar([0.09, 0.4, 0], [0.09, 0.72, 0], 0.055, 0.065));
  coat.push(at(cyl(0.2, 0.17, 0.26, 9), 0, 0.8, 0, 0, 0, 0, 1, 1, 0.85)); // breeches
  coat.push(at(cyl(0.17, 0.15, 0.5, 9), 0, 1.15, 0, 0, 0, 0, 1, 1, 0.78), at(cyl(0.08, 0.17, 0.08, 9), 0, 1.42, 0, 0, 0, 0, 1, 1, 0.8));
  skin.push(at(cyl(0.045, 0.05, 0.08, 6), 0, 1.48, 0), at(sph(0.095, 8, 6), 0, 1.57, 0.005, 0, 0, 0, 1, 1.12, 1));
  // Face, and a beard per man (full, pointed or short; a few only a moustache).
  const TF = { r: [0.095, 0.106, 0.095], jaw: false };
  skin.push(...faceGeo(1.57, 0.005, { ...TF, nose: true }).skin);
  const face = faceGeo(1.57, 0.005, TF).dark;
  const beard = beardVariants(1.57, 0.005, ["full", "full", "spade", "short", "goatee", "moustache"], TF);
  // Sword arm raised, shield arm forward.
  coat.push(...limb([0.2, 1.38, 0], [0.32, 1.56, -0.04], [0.27, 1.8, 0.06], 0.042), ...limb([-0.2, 1.38, 0], [-0.27, 1.2, 0.16], [-0.18, 1.22, 0.3], 0.042));
  metal.push(bar([0.27, 1.82, 0.06], [0.2, 2.62, -0.22], 0.014, 0.006, 4), box(0.2, 0.025, 0.025, 0.27, 1.8, 0.06, 0, 0, 0.3));
  metal.push(at(cap(0.13), 0, 1.62, 0, 0, 0, 0, 1, 1.15, 1.05), at(cyl(0.21, 0.21, 0.014, 14), 0, 1.62, 0));
  shield.push(at(cyl(0.27, 0.27, 0.035, 14), -0.18, 1.2, 0.36, Math.PI / 2), at(sph(0.06, 6, 4), -0.18, 1.2, 0.39));
  return [
    { geo: merge(coat), mat: new THREE.MeshStandardMaterial({ map: weave(21), roughness: 0.85 }), tint: true },
    { geo: merge(hose), mat: new THREE.MeshStandardMaterial({ map: weave(22), roughness: 0.9 }), tint2: true },
    { geo: merge(skin), mat: skinMat(), skin: true },
    { geo: merge(dark), mat: leather() },
    { geo: merge(metal), mat: steel() },
    { geo: merge(shield), mat: new THREE.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.7, metalness: 0.15 }) },
    { geo: merge(beard), mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), color: hairColor },
    { geo: merge(face), mat: new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.6 }) },
  ];
}

// Galloping horse (about 1.45 m at the withers) with an armed rider, lance couched.
export function horsemanParts() {
  const coat = [];
  const dark = [];
  const tack = [];
  const rider = [];
  const hose = [];
  const skin = [];
  const metal = [];
  const wood = [];
  coat.push(at(sph(0.5, 10, 8), 0, 1.2, 0, 0, 0, 0, 0.56, 0.6, 1.25)); // barrel
  coat.push(at(sph(0.42, 8, 6), 0, 1.24, 0.5, 0, 0, 0, 0.6, 0.72, 0.62)); // chest
  coat.push(at(sph(0.44, 8, 6), 0, 1.28, -0.5, 0, 0, 0, 0.66, 0.72, 0.7)); // quarters
  coat.push(bar([0, 1.4, 0.62], [0, 1.88, 1.0], 0.19, 0.12, 7)); // neck
  coat.push(bar([0, 1.98, 1.0], [0, 1.66, 1.42], 0.1, 0.065, 6)); // head
  coat.push(at(new THREE.ConeGeometry(0.03, 0.1, 4), -0.05, 2.05, 0.98), at(new THREE.ConeGeometry(0.03, 0.1, 4), 0.05, 2.05, 0.98));
  // Legs in a gallop: one fore reaching, one folded; hinds pushing.
  coat.push(...limb([-0.15, 1.05, 0.55], [-0.15, 0.62, 0.82], [-0.15, 0.12, 0.95], 0.06));
  coat.push(...limb([0.15, 1.05, 0.5], [0.15, 0.68, 0.62], [0.15, 0.55, 0.35], 0.06));
  coat.push(...limb([-0.16, 1.15, -0.55], [-0.16, 0.7, -0.62], [-0.16, 0.18, -1.0], 0.07));
  coat.push(...limb([0.16, 1.15, -0.55], [0.16, 0.66, -0.45], [0.16, 0.3, -0.75], 0.07));
  dark.push(at(cyl(0.065, 0.07, 0.09, 6), -0.15, 0.08, 0.96), at(cyl(0.065, 0.07, 0.09, 6), 0.15, 0.52, 0.33), at(cyl(0.07, 0.075, 0.09, 6), -0.16, 0.14, -1.01), at(cyl(0.07, 0.075, 0.09, 6), 0.16, 0.26, -0.76));
  dark.push(bar([0, 1.36, -0.98], [0, 0.95, -1.35], 0.06, 0.11, 6), box(0.05, 0.12, 0.62, 0, 1.86, 0.78, -0.88)); // tail, mane
  tack.push(at(cyl(0.34, 0.34, 0.07, 8), 0, 1.58, -0.05, 0, 0, 0, 0.72, 1, 1.05), box(0.5, 0.02, 0.62, 0, 1.55, -0.05), bar([0, 1.8, 1.3], [-0.2, 1.62, 0.6], 0.008), bar([0, 1.8, 1.3], [0.2, 1.62, 0.6], 0.008));
  // Rider.
  hose.push(...limb([-0.12, 1.66, -0.02], [-0.3, 1.58, 0.25], [-0.3, 1.18, 0.18], 0.06), ...limb([0.12, 1.66, -0.02], [0.3, 1.58, 0.25], [0.3, 1.18, 0.18], 0.06));
  const boots = [box(0.11, 0.3, 0.13, -0.3, 1.18, 0.2), box(0.11, 0.3, 0.13, 0.3, 1.18, 0.2)];
  rider.push(at(cyl(0.16, 0.17, 0.52, 8), 0, 1.92, -0.05, 0.12, 0, 0, 1, 1, 0.8), at(cyl(0.08, 0.16, 0.08, 8), 0, 2.2, -0.02, 0.12, 0, 0, 1, 1, 0.8));
  rider.push(...limb([0.2, 2.15, -0.02], [0.3, 1.92, -0.15], [0.33, 1.92, 0.16], 0.042), ...limb([-0.2, 2.15, -0.02], [-0.25, 1.95, 0.15], [-0.12, 1.85, 0.35], 0.042));
  const TF = { r: [0.095, 0.106, 0.095], jaw: false };
  skin.push(at(sph(0.095, 8, 6), 0, 2.36, 0.02, 0, 0, 0, 1, 1.12, 1), ...faceGeo(2.36, 0.02, { ...TF, nose: true }).skin);
  const beard = beardVariants(2.36, 0.02, ["full", "spade", "short", "short", "goatee", "moustache"], TF);
  metal.push(at(cap(0.13), 0, 2.41, 0.01, 0, 0, 0, 1, 1.15, 1.05), at(cyl(0.21, 0.21, 0.014, 14), 0, 2.41, 0.01));
  // Lance couched under the right arm, pointing ahead along the right of the horse's neck; some
  // riders (crowd.alt) hold a sword instead.
  wood.push(...altWeapon([bar([0.37, 1.98, -1.0], [0.35, 2.08, 2.6], 0.024, 0.018, 6)], false));
  const point = altWeapon([at(new THREE.ConeGeometry(0.03, 0.25, 4), 0.35, 2.085, 2.72, Math.PI / 2)], false);
  const sword = altWeapon(swordGeo([0.33, 1.92, 0.16], [0.05, 0.9, 0.42]));
  return [
    { geo: merge(coat), mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), tint: true },
    { geo: merge(dark), mat: new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.75 }) },
    { geo: merge(tack), mat: new THREE.MeshStandardMaterial({ color: 0x3a2314, roughness: 0.6 }) },
    { geo: merge(rider), mat: new THREE.MeshStandardMaterial({ map: weave(31), roughness: 0.85 }), tint2: true, rider: true },
    { geo: merge(hose), mat: new THREE.MeshStandardMaterial({ map: weave(32), color: 0x8a7a66, roughness: 0.9 }), rider: true },
    { geo: merge(skin), mat: skinMat(), skin: true, rider: true },
    { geo: merge(metal), mat: steel(), rider: true },
    { geo: merge(wood), mat: woodMat(), rider: true, bone: "rTorso" },
    { geo: merge(boots), mat: new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.75 }), rider: true },
    { geo: merge(beard), mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), color: hairColor, rider: true },
    { geo: merge(faceGeo(2.36, 0.02, TF).dark), mat: new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.6 }), rider: true },
    // Appended parts (scenes index the ones above): the lance point (rides with the lance) and the sword.
    { geo: merge(point), mat: steel(), rider: true, bone: "rTorso" },
    { geo: merge(sword), mat: steel(), rider: true, bone: "rArmR" },
  ];
}

// ---- Ground ------------------------------------------------------------------------

const paramoTex = (n, seed, dense, big = true) =>
  canvasTexture(n, n, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#857f52";
    g.fillRect(0, 0, w, h);
    // Large patches: yellow ichu, darker wet ground, bare earth.
    for (let i = 0; i < 700; i++) {
      const k = r();
      g.fillStyle = k < 0.45 ? "rgba(150,138,84,0.12)" : k < 0.75 ? "rgba(70,74,44,0.12)" : "rgba(112,96,70,0.12)";
      g.beginPath();
      g.ellipse(r() * w, r() * h, 20 + r() * 90, 10 + r() * 50, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // Tussocks (ichu) and herbs.
    const pal = ["#9c9260", "#b0a46c", "#7a7446", "#626338", "#8c7c56", "#c2b47e", "#55583a", "#a39a6a"];
    for (let i = 0; i < dense; i++) {
      g.fillStyle = pal[(r() * pal.length) | 0];
      g.globalAlpha = 0.4 + r() * 0.5;
      const d = big ? 1 + r() * 2.5 : 0.6 + r() * 0.8;
      g.fillRect(r() * w, r() * h, d, d);
    }
    g.globalAlpha = 1;
  });

// Highest terrain within r of (x, z), so the period ground is never under the terrain.
function coverAt(site, x, z, r) {
  let y = null;
  for (const [dx, dz] of [[0, 0], [r, r], [-r, -r], [r, -r], [-r, r]]) {
    const v = site.groundAt(x + dx, z + dz);
    if (v != null && (y == null || v > y)) y = v;
  }
  return y;
}

// A square of period ground centred at (cx, cz), fading at its edges; heightAt gives its surface.
function cover(site, cx, cz, size, map, { segments = 160, lift = 1.2, fade = 0.34, order = 0, under = null } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const alpha = canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, w * fade, w / 2, h / 2, w * 0.5);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, alphaMap: alpha, transparent: true, roughness: 1, depthWrite: false }));
  mesh.receiveShadow = true;
  mesh.renderOrder = order;
  site.root.add(mesh);
  const cell = size / segments;
  const n = segments + 1;
  const pos = geo.attributes.position;
  let ok = false;
  return {
    mesh,
    drape() {
      ok = true;
      for (let i = 0; i < pos.count; i++) {
        const y = coverAt(site, pos.getX(i), pos.getZ(i), cell / 2);
        if (y == null) ok = false;
        // Sink under a finer ground laid on top, so this coarse one never covers what stands on it.
        const sink = under && Math.hypot(pos.getX(i) - under[0], pos.getZ(i) - under[1]) < under[2] ? 6 : 0;
        pos.setY(i, (y ?? 0) + lift - sink);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      return ok;
    },
    heightAt(x, z) {
      if (!ok) return null;
      const fx = (x - cx + size / 2) / cell;
      const fz = (z - cz + size / 2) / cell;
      if (fx < 0 || fz < 0 || fx >= segments || fz >= segments) return null;
      const i = fx | 0;
      const j = fz | 0;
      const tx = fx - i;
      const tz = fz - j;
      const H = (a, b) => pos.getY(b * n + a);
      return (H(i, j) * (1 - tx) + H(i + 1, j) * tx) * (1 - tz) + (H(i, j + 1) * (1 - tx) + H(i + 1, j + 1) * tx) * tz;
    },
  };
}

// ---- Scene -------------------------------------------------------------------------

export function tiocajasLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-tiocajas",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      // Overcast páramo light.
      const { sun, hemi } = addSun(site, { azimuth: 120, elevation: 40, color: 0xf2f2ff, intensity: 2.1, range: 450 });
      hemi.intensity = 1.0;
      api.sun = sun;
      api.site = site;
      const wide = cover(site, 0, 0, 2400, paramoTex(2048, 61, 400000, false), { segments: 220, lift: 1.2, fade: 0.32, order: -1, under: [MELEE[0], MELEE[1], 520 * 0.34] });
      const near = cover(site, MELEE[0], MELEE[1], 520, paramoTex(2048, 62, 900000), { segments: 200, lift: 1.25, fade: 0.36, order: 1 });
      // Fine grass relief so the ground is not smeared up close.
      near.mesh.material.bumpMap = canvasTexture(256, 256, (g, w, h) => {
        const r = rng(91);
        g.fillStyle = "#808080";
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 9000; i++) {
          const v = (r() * 255) | 0;
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 4);
        }
      }, { srgb: false, repeat: [520 / 5, 520 / 5] });
      near.mesh.material.bumpScale = 3;
      const ground3 = (x, z) => near.heightAt(x, z) ?? wide.heightAt(x, z) ?? (site.groundAt(x, z) ?? 0) + 1.2;
      api.ground3 = ground3;

      // Ichu tussocks around the meeting point.
      const blades = [];
      const br = rng(5);
      for (let k = 0; k < 16; k++) {
        const a = br() * Math.PI * 2;
        const lean = 0.15 + br() * 0.55;
        const L = 0.4 + br() * 0.35;
        blades.push(new THREE.ConeGeometry(0.014, L, 3, 1).translate(0, L / 2, 0).rotateZ(Math.cos(a) * lean).rotateX(Math.sin(a) * lean).translate(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06));
      }
      const tufts = new THREE.InstancedMesh(merge(blades), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), 9000);
      tufts.frustumCulled = false;
      tufts.receiveShadow = true;
      const tr = rng(77);
      const TP = [];
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      for (let i = 0; i < tufts.count; i++) {
        const x = MELEE[0] + (tr() - 0.5) * 360;
        const z = MELEE[1] + (tr() - 0.5) * 300;
        const sc = 0.5 + tr() * 0.7;
        TP.push([x, z, sc, tr() * 6.28]);
        tufts.setColorAt(i, new THREE.Color().setHSL(0.11 + tr() * 0.04, 0.3 + tr() * 0.2, 0.42 + tr() * 0.2));
      }
      site.root.add(tufts);
      const seatTufts = () => {
        for (let i = 0; i < TP.length; i++) {
          const [x, z, sc, a] = TP[i];
          const y = near.heightAt(x, z);
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
          m4.compose(new THREE.Vector3(x, y == null ? -5000 : y - 0.08, z), q, new THREE.Vector3(sc, sc * (0.7 + (i % 5) * 0.12), sc));
          tufts.setMatrixAt(i, m4);
        }
        tufts.instanceMatrix.needsUpdate = true;
      };

      // Rumiñahui's army, holding the high ground to the north. Each figure stands for about two
      // warriors: 1,500 slingers in front, 800 with maces, 4,500 with spears behind.
      const plain = weave(3);
      // Natural dyes and undyed wool/cotton: reds, browns, ochres, creams, a few dark indigo.
      const TUNICS = [[0.01, 0.45, 0.26], [0.03, 0.35, 0.2], [0.07, 0.3, 0.26], [0.1, 0.35, 0.36], [0.11, 0.18, 0.5], [0.64, 0.25, 0.16], [0.0, 0.5, 0.2], [0.08, 0.1, 0.12]];
      const tunicTint = (i, r) => {
        const [h, sa, l] = TUNICS[(r() * TUNICS.length) | 0];
        return new THREE.Color().setHSL(h + (r() - 0.5) * 0.02, sa * (0.8 + r() * 0.4), l * (0.85 + r() * 0.3));
      };
      const shieldTint = (i, r) => new THREE.Color().setHSL([0.0, 0.03, 0.08, 0.12, 0.1][(r() * 5) | 0], 0.25 + r() * 0.3, [0.2, 0.3, 0.55][(r() * 3) | 0]);
      const inca = new Crowd(site.root, warriorParts({ pose: "spear", tunic: plain }), 4500, { seed: 31, tint: tunicTint, tint2: shieldTint });
      const slingers = new Crowd(site.root, warriorParts({ pose: "sling", tunic: plain }), 1500, { seed: 36, tint: tunicTint });
      const chk = checker();
      const chkTint = (i, r) => new THREE.Color().setHSL(0.08, 0.1, 0.82 + r() * 0.18);
      const maces = new Crowd(site.root, warriorParts({ pose: "mace", tunic: chk }), 500, { seed: 32, tint: chkTint, tint2: shieldTint });
      const spears = new Crowd(site.root, warriorParts({ pose: "thrust", tunic: chk }), 300, { seed: 37, tint: chkTint, tint2: shieldTint });
      // Benalcázar's force and the Cañari.
      const doublet = (i, r) => new THREE.Color().setHSL([0.05, 0.08, 0.0, 0.6, 0.1][(r() * 5) | 0], 0.15 + r() * 0.35, 0.16 + r() * 0.26);
      const horses = new Crowd(site.root, horsemanParts(), 60, {
        seed: 33,
        gait: 10,
        tint: (i, r) => new THREE.Color().setHSL(0.06 + r() * 0.02, 0.45 + r() * 0.2, [0.1, 0.17, 0.24, 0.3, 0.55][(r() * 5) | 0]),
        tint2: doublet,
      });
      const foot = new Crowd(site.root, spaniardParts(), 80, { seed: 34, tint: doublet, tint2: (i, r) => new THREE.Color().setHSL(0.07, 0.2, 0.15 + r() * 0.2) });
      const CAN = [[0.09, 0.3, 0.3], [0.07, 0.35, 0.22], [0.11, 0.25, 0.5], [0.04, 0.4, 0.2], [0.1, 0.12, 0.14], [0.12, 0.35, 0.36]];
      const canTint = (i, r) => {
        const [h, sa, l] = CAN[(r() * CAN.length) | 0];
        return new THREE.Color().setHSL(h + (r() - 0.5) * 0.02, sa * (0.8 + r() * 0.4), l * (0.85 + r() * 0.3));
      };
      const canari = new Crowd(site.root, warriorParts({ pose: "mace", tunic: weave(5), canari: true }), 900, { seed: 35, tint: canTint, tint2: shieldTint });
      const canari2 = new Crowd(site.root, warriorParts({ pose: "thrust", tunic: weave(6), canari: true }), 600, { seed: 38, tint: canTint, tint2: shieldTint });
      const crowds = { inca, slingers, maces, spears, horses, foot, canari, canari2 };
      for (const c of Object.values(crowds)) {
        c.ground = ground3;
        site.onUpdate((dt) => c.update(dt));
      }
      api.crowds = crowds;

      // Soft contact shadows under the figures near the camera (the big crowds cast none).
      const near3 = [maces, spears, canari, canari2, foot, horses];
      const NSH = near3.reduce((a, c) => a + c.count, 0);
      const blob = canvasTexture(64, 64, (g, w, h) => {
        const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        gr.addColorStop(0, "rgba(0,0,0,0.55)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
      }, { srgb: false });
      const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }), NSH);
      shadows.frustumCulled = false;
      shadows.renderOrder = 2;
      site.root.add(shadows);
      const sm = new THREE.Matrix4();
      const sq = new THREE.Quaternion();
      const sp = new THREE.Vector3();
      const ss = new THREE.Vector3();
      const Y = new THREE.Vector3(0, 1, 0);
      site.onUpdate(() => {
        let k = 0;
        for (const c of near3) {
          const big = c === horses ? 2.2 : 1;
          for (let i = 0; i < c.count; i++, k++) {
            const v = c.visible[i] ? 1 : 0;
            if (c.fallen[i]) {
              // A lying figure: a long soft shadow under its body.
              const L = c.lying(i);
              sq.setFromAxisAngle(Y, L.angle);
              sp.set(L.x, ground3(L.x, L.z) + 0.04, L.z);
              ss.set(0.8 * big * v, 1, 2 * big * v);
            } else {
              sq.setFromAxisAngle(Y, c.heading[i]);
              sp.set(c.x[i], ground3(c.x[i], c.z[i]) + 0.04, c.z[i]);
              ss.set(0.9 * big * v, 1, 0.9 * big * v);
            }
            sm.compose(sp, sq, ss);
            shadows.setMatrixAt(k, sm);
          }
        }
        shadows.instanceMatrix.needsUpdate = true;
      });

      // Sling stones: small dark stones on ballistic arcs.
      const NS = 500;
      const stones = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 5, 4), new THREE.MeshStandardMaterial({ color: 0x3a3530, roughness: 0.8 }), NS);
      stones.frustumCulled = false;
      site.root.add(stones);
      const S = Array.from({ length: NS }, () => ({ t: 1, x0: 0, z0: 0, x1: 0, z1: 0, dur: 1 }));
      const m = new THREE.Matrix4();
      api.throwing = false;
      site.onUpdate((dt) => {
        for (let i = 0; i < NS; i++) {
          const s = S[i];
          s.t += dt / s.dur;
          if (s.t >= 1) {
            if (!api.throwing) {
              m.makeScale(0, 0, 0);
              stones.setMatrixAt(i, m);
              continue;
            }
            // A slinger throws at the Cañari or the horsemen.
            const a = (Math.random() * slingers.count) | 0;
            const b = (Math.random() * (canari.count + horses.count)) | 0; // Cañari with maces, or horsemen
            const tgt = b < canari.count ? [canari.x[b], canari.z[b] + 10] : [horses.x[b - canari.count], horses.z[b - canari.count]];
            Object.assign(s, { t: Math.random() * 0.2, x0: slingers.x[a], z0: slingers.z[a], x1: tgt[0] + (Math.random() - 0.5) * 10, z1: tgt[1] + (Math.random() - 0.5) * 10 });
            s.dur = Math.max(0.5, Math.hypot(s.x1 - s.x0, s.z1 - s.z0) / 35);
          }
          const x = s.x0 + (s.x1 - s.x0) * s.t;
          const z = s.z0 + (s.z1 - s.z0) * s.t;
          const d = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
          const y = ground3(x, z) + 2 + Math.sin(Math.PI * s.t) * d * 0.25;
          m.makeTranslation(x, y, z);
          stones.setMatrixAt(i, m);
        }
        stones.instanceMatrix.needsUpdate = true;
        api.tick?.(dt);
      });

      // Drape when terrain tiles arrive; re-seat tussocks.
      const drape = () => {
        const a = wide.drape();
        const b = near.drape();
        seatTufts();
        return a && b;
      };
      // Fit only while the view is near the battlefield, and once per burst of terrain tiles: each
      // fit takes ~0.1 s, so fitting on every tile froze the page while the chapter loaded.
      const inView = () => {
        const c = site.map.getCenter();
        return site.map.getZoom() >= 13 && Math.abs(c.lng - ORIGIN[0]) <= 0.06 && Math.abs(c.lat - ORIGIN[1]) <= 0.06;
      };
      let ok = false;
      let timer = null;
      const later = (ms) => {
        clearTimeout(timer);
        timer = setTimeout(() => inView() && (ok = drape()), ms);
      };
      if (inView()) ok = drape();
      site.map.on("sourcedata", (e) => {
        if (e.sourceId === "dem" && e.tile && inView()) later(300);
      });
      site.map.on("moveend", () => !ok && inView() && later(300));
      site.onAltitude = () => later(50);
      api.ready = true;
      setPhase(api.pending ?? "lines");
    },
  });

  // Inca line across the pass to the north (z < 0), the Spaniards and Cañari to the south.
  // Heading 0 faces south (+z), PI faces north.
  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    api.tick = null;
    const rand = rng(9);
    const { inca, slingers, maces, spears, horses, foot, canari, canari2 } = api.crowds;
    // Several crowds (different weapons) mixed in one formation: member k -> [crowd, index].
    const mix = (...cs) => {
      const out = [];
      const k = cs.map(() => 0);
      const total = cs.reduce((a, c) => a + c.count, 0);
      for (let n = 0; n < total; n++) {
        let best = 0;
        for (let j = 1; j < cs.length; j++) if (k[j] / cs[j].count < k[best] / cs[best].count) best = j;
        out.push([cs[best], k[best]++]);
      }
      return out;
    };
    const block = (g, cx, cz, width, spacing, south) => {
      const cols = Math.ceil(width / spacing);
      g.forEach(([c, i], n) => {
        const col = n % cols;
        const row = Math.floor(n / cols);
        c.visible[i] = 1;
        c.fallen[i] = 0;
        c.place(i, cx - width / 2 + col * spacing + (rand() - 0.5) * 0.6, cz + row * spacing * (south ? -1 : 1) + (rand() - 0.5) * 0.6, (south ? 0 : Math.PI) + (rand() - 0.5) * 0.3);
      });
    };
    const front = mix(maces, spears);
    const allies = mix(canari, canari2);
    const B = phase === "battle";
    // Lines: the armies face each other across the pass. Battle: already in contact.
    block(front, B ? MELEE[0] - 20 : 0, B ? MELEE[1] - 5 : -75, 200, 1.2, true);
    block(mix(slingers), 0, B ? MELEE[1] - 22 : -82, 320, 1.2, true);
    block(mix(inca), 0, B ? MELEE[1] - 40 : -90, 320, 1.2, true);
    block(allies, B ? MELEE[0] - 66 : -40, B ? MELEE[1] + 4 : 80, B ? 160 : 200, 1.2, false);
    block(mix(foot), B ? MELEE[0] - 90 : 150, B ? MELEE[1] + 14 : 85, 50, 1.5, false);
    block(mix(horses), 150, 110, 70, 3.5, false);
    api.throwing = false;
    // Idle in the lines; in battle the front ranks strike and thrust, slingers whirl.
    const act = (c, a) => c.action.fill(B ? a : 0);
    act(maces, 1);
    act(canari, 1);
    act(foot, 1);
    act(spears, 3);
    act(canari2, 3);
    act(slingers, 4);
    // Horsemen: lance couched in the charge, thrusting at the Inca line; about one in four with the
    // sword, cutting (estimate), each on his own beat.
    act(horses, 3);
    for (let i = 0; i < horses.count; i++) {
      horses.alt[i] = i % 4 === 1 ? 1 : 0;
      if (B && horses.alt[i]) horses.action[i] = 1;
    }
    // Shadows sharp around the camera's focus.
    const sh = api.sun.shadow.camera;
    const focus = phase === "battle" ? MELEE : [0, 0];
    const R = phase === "battle" ? 90 : 450;
    Object.assign(sh, { left: -R, right: R, top: R, bottom: -R });
    sh.updateProjectionMatrix();
    api.sun.target.position.set(focus[0], 0, focus[1]);
    api.sun.position.set(focus[0] + 0.663 * 600, 0.643 * 600, focus[1] + 0.383 * 600);
    if (phase !== "battle") return;

    api.throwing = true;
    // The Cañari and the mace-bearers close and fight hand to hand.
    const meetZ = (x) => MELEE[1] + Math.sin(x / 23) * 3;
    allies.forEach(([c, i], n) => {
      const x = c.x[i] + (rand() - 0.5) * 4;
      const row = Math.floor(n / 134);
      c.moveTo(i, x, meetZ(x) + 1.2 + row * 1.5 + rand() * 1.5, 1.8, rand() * 1.5);
      if (rand() < 0.06) setTimeout(() => api.phase === "battle" && (c.fallen[i] = 1), (6 + rand() * 12) * 1000);
    });
    front.forEach(([c, i], n) => {
      const x = c.x[i] + (rand() - 0.5) * 4;
      const row = Math.floor(n / 167);
      c.moveTo(i, x, meetZ(x) - 0.6 - row * 1.5 - rand() * 1.5, 1.8, rand() * 1.5);
      if (rand() < 0.08) setTimeout(() => api.phase === "battle" && (c.fallen[i] = 1), (6 + rand() * 14) * 1000);
    });
    // The slingers, behind the front ranks, throw over them (see the stones above).
    // Cavalry charges the Inca right beside the melee, wheels, and charges again.
    for (let i = 0; i < horses.count; i++) {
      const tx = MELEE[0] + 32 + (rand() - 0.5) * 24;
      // Start mid-charge, already close to the Inca line.
      horses.place(i, tx + (rand() - 0.5) * 20, MELEE[1] + 20 + rand() * 25, Math.PI);
      horses.route(i, [[tx, MELEE[1] - 16 - rand() * 10], [tx + 4 + rand() * 16, MELEE[1] + 30], [tx + (rand() - 0.5) * 20, MELEE[1] - 16 - rand() * 10], [tx + 4 + rand() * 16, MELEE[1] + 32], [tx, MELEE[1] - 16 - rand() * 10]], 6 + rand() * 2, rand() * 2);
    }
    // Spanish foot come up on the Cañari right.
    for (let i = 0; i < foot.count; i++) foot.moveTo(i, foot.x[i] + (rand() - 0.5) * 3, MELEE[1] + 3 + Math.floor(i / 33) * 1.5 + rand(), 1.5, rand() * 2);
    // Fighters in contact shift, step in and back: the line is never still.
    let acc = 0;
    api.tick = (dt) => {
      acc += dt;
      while (acc > 0.08) {
        acc -= 0.08;
        for (const [c, face] of [[maces, 0], [spears, 0], [canari, Math.PI], [canari2, Math.PI]]) {
          const i = (Math.random() * c.count) | 0;
          if (c.fallen[i] || c.delay[i] > 0) continue;
          if (!c.moving[i]) {
            const z = c.z[i] + (face ? -1 : 1) * (Math.random() - 0.4) * 1.2;
            c.moveTo(i, c.x[i] + (Math.random() - 0.5) * 1.2, z, 0.9 + Math.random(), 0);
          }
        }
        // Turn back toward the enemy once they stop.
        for (const [c, face] of [[maces, 0], [spears, 0], [canari, Math.PI], [canari2, Math.PI]])
          for (let k = 0; k < 25; k++) {
            const i = (Math.random() * c.count) | 0;
            if (!c.moving[i]) c.heading[i] = face + (Math.random() - 0.5) * 0.5;
          }
      }
    };
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
