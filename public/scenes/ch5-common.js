// Chapter 5 (Independencia, 1809–1822): shared textures, figures, flags, musket smoke and
// colonial buildings. Uniform and building details that the sources do not describe are
// estimates; /capitulo-5/fuentes.html lists which is which.
import * as THREE from "three";
import { canvasTexture, rng, billboard, faceCamera } from "@scenes/engine";
import { at, cyl, sph, cap, merge, lathe, bar as fbar, clothTexture, faceGeo, beardVariants, variant, hairColor } from "@scenes/figures";

// ---- Geometry helpers -------------------------------------------------------

const Y = new THREE.Vector3(0, 1, 0);
// A cylinder from point a to point b (local meters).
export function bar(a, b, r0, r1 = r0, seg = 6) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const g = cyl(r1, r0, d.length(), seg);
  const q = new THREE.Quaternion().setFromUnitVectors(Y, d.clone().normalize());
  const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  return g.applyMatrix4(m);
}
export const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => at(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);

// World-space UVs so a texture keeps its real size (meters per repeat) on every wall and roof.
export function worldUV(geo, sx = 1, sy = sx) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i);
    const ny = n.getY(i);
    const nz = n.getZ(i);
    let u;
    let v;
    if (Math.abs(ny) > 0.97) {
      u = p.getX(i);
      v = p.getZ(i);
    } else {
      const l = Math.hypot(nx, nz) || 1;
      u = p.getX(i) * (-nz / l) + p.getZ(i) * (nx / l);
      v = p.getY(i);
      if (Math.abs(ny) > 0.2) v = p.getY(i) / Math.sqrt(1 - ny * ny); // along the slope of a roof
    }
    uv[i * 2] = u / sx;
    uv[i * 2 + 1] = v / sy;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

// ---- Textures ---------------------------------------------------------------

const noise = (g, w, h, n, rgb, aMax, size = 2, seed = 5) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rgb},${r() * aMax})`;
    g.fillRect(r() * w, r() * h, size * (0.5 + r()), size * (0.5 + r()));
  }
};

// Wool broadcloth: white base (tinted per instance), faint twill, seams.
export const woolTexture = () =>
  canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#f4f4f4";
    g.fillRect(0, 0, w, h);
    const r = rng(17);
    for (let y = 0; y < h; y += 2)
      for (let x = (y / 2) % 4; x < w; x += 4) {
        g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.04})`;
        g.fillRect(x, y, 2, 1);
      }
    noise(g, w, h, 900, "0,0,0", 0.08, 2, 21);
    g.fillStyle = "rgba(0,0,0,0.22)";
    g.fillRect(0, h * 0.5, w, 2);
    g.fillRect(w * 0.5, 0, 1, h);
  });

// Whitewashed lime plaster on adobe. Repeats every `span` meters; one texture per storey count.
// Doors, barred windows and wooden balconies follow the usual Quito colonial house (estimate).
export function plasterTexture(storeys = 1, seed = 3) {
  const H = storeys === 1 ? 4.6 : 8.4;
  const tex = canvasTexture(512, storeys === 1 ? 256 : 512, (g, w, h) => {
    const m = h / H; // px per meter
    const r = rng(seed);
    g.fillStyle = "#e9e3d3";
    g.fillRect(0, 0, w, h);
    // Lime wash unevenness and rain streaks.
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${150 + r() * 60},${130 + r() * 50},${100 + r() * 40},${r() * 0.09})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 10 + r() * 50, 6 + r() * 30, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      g.fillStyle = `rgba(90,80,60,${0.04 + r() * 0.06})`;
      g.fillRect(x, r() * h * 0.3, 2 + r() * 3, h * (0.2 + r() * 0.5));
    }
    noise(g, w, h, 4000, "80,70,50", 0.12, 2, seed + 1);
    // Painted plinth (zócalo) at the foot of the wall.
    const plinth = 0.9 * m;
    g.fillStyle = "#6d7d86";
    g.fillRect(0, h - plinth, w, plinth);
    noise(g, w, plinth, 600, "30,30,30", 0.2, 2, seed + 2);
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.fillRect(0, h - plinth - 2, w, 2);
    // Eaves shadow at the top.
    const grad = g.createLinearGradient(0, 0, 0, 0.5 * m);
    grad.addColorStop(0, "rgba(0,0,0,0.45)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, 0.5 * m);
    // Span = 8 m: one door and one window per span on the ground floor.
    const px = w / 8;
    const wood = (x, y, ww, hh, dark = "#3b2618") => {
      g.fillStyle = "#cfc6b0"; // stone or plaster frame
      g.fillRect(x - 0.12 * px, y - 0.12 * m, ww + 0.24 * px, hh + 0.12 * m);
      g.fillStyle = dark;
      g.fillRect(x, y, ww, hh);
      g.strokeStyle = "rgba(0,0,0,0.5)";
      g.lineWidth = 1;
      for (let k = 1; k < 4; k++) {
        g.beginPath();
        g.moveTo(x + (ww * k) / 4, y);
        g.lineTo(x + (ww * k) / 4, y + hh);
        g.stroke();
      }
    };
    const groundTop = h - (storeys === 1 ? H : 4.2) * m;
    // Door (2.8 m) and a barred window.
    wood(1.0 * px, h - 2.8 * m, 1.6 * px, 2.8 * m, "#4a2e1b");
    wood(4.8 * px, h - 2.5 * m, 1.1 * px, 1.2 * m, "#20170f");
    g.strokeStyle = "#111";
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.moveTo(4.8 * px + (k + 0.5) * 0.22 * px, h - 2.5 * m);
      g.lineTo(4.8 * px + (k + 0.5) * 0.22 * px, h - 1.3 * m);
      g.stroke();
    }
    if (storeys === 2) {
      // Upper floor: two windows with wooden balconies.
      for (const bx of [1.2, 4.9]) {
        wood(bx * px, groundTop + 1.0 * m, 1.3 * px, 2.1 * m, "#2a1c12");
        g.fillStyle = "#5a3a22";
        g.fillRect((bx - 0.25) * px, groundTop + 2.4 * m, 1.8 * px, 0.18 * m);
        g.fillStyle = "rgba(60,38,22,0.9)";
        for (let k = 0; k < 9; k++) g.fillRect((bx - 0.2 + k * 0.21) * px, groundTop + 2.4 * m, 0.05 * px, 0.75 * m);
        g.fillRect((bx - 0.25) * px, groundTop + 3.1 * m, 1.8 * px, 0.08 * m);
      }
      // Cornice between floors.
      g.fillStyle = "rgba(0,0,0,0.12)";
      g.fillRect(0, groundTop, w, 0.15 * m);
    }
  });
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.userData = { span: 8, height: H };
  return tex;
}

// Barrel roof tiles (teja), 3 m per repeat, weathered.
export const tileTexture = (seed = 9) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#7a3b22";
    g.fillRect(0, 0, w, h);
    const cols = 14;
    const rows = 9;
    const cw = w / cols;
    const rh = h / rows;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const l = 30 + r() * 16;
        const hue = 12 + r() * 12;
        const gx = x * cw;
        const gy = y * rh;
        const grad = g.createLinearGradient(gx, 0, gx + cw, 0);
        grad.addColorStop(0, `hsl(${hue},45%,${l - 12}%)`);
        grad.addColorStop(0.5, `hsl(${hue},48%,${l + 6}%)`);
        grad.addColorStop(1, `hsl(${hue},45%,${l - 14}%)`);
        g.fillStyle = grad;
        g.fillRect(gx + 1, gy, cw - 2, rh + 3);
        g.fillStyle = "rgba(0,0,0,0.35)";
        g.fillRect(gx, gy + rh - 2, cw, 2);
        if (r() < 0.12) {
          g.fillStyle = `rgba(60,70,40,${0.2 + r() * 0.3})`; // moss and lichen
          g.fillRect(gx, gy, cw, rh * r());
        }
      }
    noise(g, w, h, 1500, "20,10,5", 0.18, 2, seed + 3);
  });

// Andesite masonry for church facades and stone walls.
export const stoneTexture = (seed = 4, base = "#8d877c") =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const rh = 18 + r() * 10;
      let x = -r() * 30;
      while (x < w) {
        const bw = 34 + r() * 30;
        g.fillStyle = `hsl(${30 + r() * 20}, ${4 + r() * 6}%, ${45 + r() * 14}%)`;
        g.fillRect(x + 1.5, y + 1.5, bw - 3, rh - 3);
        x += bw;
      }
      y += rh;
    }
    noise(g, w, h, 3000, "30,30,30", 0.15, 2, seed + 7);
  });

// Weathered planks (Guayaquil houses, ships).
export const woodTexture = (seed = 12, base = [92, 64, 40]) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = `rgb(${base})`;
    g.fillRect(0, 0, w, h);
    const n = 12;
    for (let i = 0; i < n; i++) {
      const k = 0.8 + r() * 0.4;
      g.fillStyle = `rgb(${base.map((c) => Math.round(c * k))})`;
      g.fillRect(0, (i * h) / n + 1, w, h / n - 2);
      for (let j = 0; j < 30; j++) {
        g.fillStyle = `rgba(30,20,10,${r() * 0.15})`;
        g.fillRect(r() * w, (i * h) / n + r() * (h / n), 20 + r() * 60, 1);
      }
    }
    noise(g, w, h, 1200, "0,0,0", 0.12, 2, seed + 1);
  });

// ---- Figures ----------------------------------------------------------------

const mats = {};
const mat = (key, make) => (mats[key] ??= make());
const steel = () => mat("steel", () => new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.85, roughness: 0.38 }));
const walnut = () => mat("walnut", () => new THREE.MeshStandardMaterial({ map: woodTexture(31, [88, 52, 30]), roughness: 0.65 }));
const blackLeather = () => mat("black", () => new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.55 }));
const whiteBelt = () => mat("belt", () => new THREE.MeshStandardMaterial({ color: 0xe6e1d2, roughness: 0.8 }));
const brass = () => mat("brass", () => new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.9, roughness: 0.35 }));
const wool = () => mat("wool", () => woolTexture());
const skinMat = () => mat("skin", () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }));

// Low-poly bits: thousands of soldiers can be on screen at once.
const hand = (x, y, z) => at(new THREE.BoxGeometry(0.07, 0.08, 0.07), x, y, z);
const headGeo = (x, y, z) => at(sph(0.098, 6, 4), x, y, z, 0, 0, 0, 1, 1.12, 1);
// Face details for headGeo (brow, nose, ears; eyes and mouth), hair and per-figure facial hair:
// the 1820s soldier mostly clean-shaven or with sideburns, some moustaches (estimate from portraits).
const FACE = { r: [0.098, 0.11, 0.098], jaw: false };
const faceSkin = (y, z) => faceGeo(y, z, { ...FACE, nose: true }).skin;
const facePart = (y, z) => ({ geo: merge(faceGeo(y, z, FACE).dark), mat: mat("faceDark", () => new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.6 })) });
const hairPart = (y, z, styles = ["", "", "sideburns", "mutton", "moustache"]) => ({
  geo: merge([at(cap(0.1), 0, y + 0.03, z - 0.012, 0, 0, 0, 1, 1.05, 1.05), ...beardVariants(y, z, styles, FACE)]),
  mat: mat("hair", () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })),
  color: hairColor,
});

// Musket ~1.45 m (barrel) with a socket bayonet ~0.45 m, oriented from butt to muzzle.
function musket(butt, muzzle, bayonet = true) {
  const a = new THREE.Vector3(...butt);
  const b = new THREE.Vector3(...muzzle);
  const d = b.clone().sub(a).normalize();
  const p = (t) => a.clone().addScaledVector(d, t).toArray();
  const wood = [bar(p(0), p(0.32), 0.045, 0.03, 4), bar(p(0.32), p(1.22), 0.022, 0.018, 4)];
  const metal = [bar(p(0.3), p(1.42), 0.012, 0.011, 3)];
  if (bayonet) metal.push(bar(p(1.38), p(1.86), 0.008, 0.002, 3));
  return { wood, metal };
}

/**
 * Infantry figure. pose: "shoulder" (marching), "aim" (firing), "charge" (bayonets leveled),
 * "rest" (musket grounded). hat: "shako" | "bicorne" | "round".
 * Coat (tint) and trousers (tint2) take per-instance colors from the Crowd options.
 */
export function infantryParts({ pose = "shoulder", hat = "shako", pack = true, plume = 0xffffff, styles } = {}) {
  const coat = [];
  const trousers = [];
  const skin = [];
  const black = [];
  const belts = [];
  const woods = [];
  const metals = [];
  // Legs and shoes; a slight stride.
  trousers.push(bar([-0.09, 0.08, 0.04], [-0.1, 0.88, 0], 0.06, 0.075, 5), bar([0.09, 0.08, -0.04], [0.1, 0.88, 0], 0.06, 0.075, 5));
  black.push(box(0.1, 0.08, 0.25, -0.09, 0.04, 0.08), box(0.1, 0.08, 0.25, 0.09, 0.04, 0.0));
  // Coat: torso, short skirts behind, collar.
  coat.push(at(cyl(0.165, 0.15, 0.56, 6), 0, 1.15, 0, 0, 0, 0, 1, 1, 0.78));
  coat.push(at(cyl(0.16, 0.2, 0.32, 6, 1), 0, 0.78, -0.05, 0.12, 0, 0, 1, 1, 0.6));
  coat.push(box(0.15, 0.07, 0.13, 0, 1.45, 0));
  // Head.
  skin.push(headGeo(0, 1.57, 0.01), ...faceSkin(1.57, 0.01));
  // Arms by pose. Shoulders at (±0.2, 1.38, 0).
  let gun;
  if (pose === "aim") {
    coat.push(bar([0.2, 1.38, 0], [0.12, 1.36, 0.25], 0.045, 0.05, 4), bar([-0.2, 1.38, 0], [-0.02, 1.33, 0.48], 0.045, 0.05, 4));
    skin.push(hand(0.1, 1.36, 0.28), hand(-0.01, 1.33, 0.5));
    gun = musket([0.1, 1.38, -0.05], [0.0, 1.43, 1.4]);
  } else if (pose === "charge") {
    coat.push(bar([0.2, 1.38, 0], [0.16, 1.05, 0.15], 0.045, 0.05, 4), bar([-0.2, 1.38, 0], [-0.08, 1.15, 0.38], 0.045, 0.05, 4));
    skin.push(hand(0.15, 1.03, 0.17), hand(-0.07, 1.15, 0.4));
    gun = musket([0.18, 0.98, -0.15], [-0.12, 1.3, 1.2]);
  } else if (pose === "rest") {
    coat.push(bar([0.2, 1.38, 0], [0.24, 1.0, 0.06], 0.045, 0.05, 4), bar([-0.2, 1.38, 0], [-0.24, 0.92, 0.02], 0.045, 0.05, 4));
    skin.push(hand(0.25, 0.97, 0.07), hand(-0.24, 0.89, 0.02));
    gun = musket([0.27, 0.02, 0.1], [0.29, 1.47, 0.1], false);
  } else {
    // Shouldered on the left shoulder, held at the butt by the left hand.
    coat.push(bar([0.2, 1.38, 0], [0.24, 0.95, 0.04], 0.045, 0.05, 4), bar([-0.2, 1.38, 0], [-0.23, 1.08, 0.12], 0.045, 0.05, 4));
    skin.push(hand(0.25, 0.92, 0.05), hand(-0.23, 1.04, 0.13));
    gun = musket([-0.23, 1.02, 0.14], [-0.2, 2.42, -0.2], false);
  }
  woods.push(...gun.wood);
  metals.push(...gun.metal);
  // Crossbelts, cartridge box, pack and blanket roll.
  belts.push(box(0.05, 0.66, 0.012, 0, 1.15, 0.125, 0, 0, 0.55), box(0.05, 0.66, 0.012, 0, 1.15, 0.125, 0, 0, -0.55));
  black.push(box(0.2, 0.13, 0.07, 0.05, 0.9, -0.14));
  if (pack) {
    black.push(box(0.3, 0.34, 0.13, 0, 1.18, -0.19));
    belts.push(at(cyl(0.06, 0.06, 0.34, 4), 0, 1.38, -0.19, 0, 0, Math.PI / 2));
  }
  // Headgear.
  if (hat === "shako") {
    black.push(at(cyl(0.11, 0.1, 0.2, 6), 0, 1.74, 0.0), box(0.2, 0.012, 0.09, 0, 1.645, 0.1, -0.25));
  } else if (hat === "bicorne") {
    black.push(at(cyl(0.21, 0.21, 0.04, 8), 0, 1.69, 0, 0, 0, 0, 1, 1, 0.38), at(sph(0.105, 8, 5), 0, 1.7, 0, 0, 0, 0, 1.1, 1.4, 0.55));
  } else {
    black.push(at(cyl(0.2, 0.2, 0.02, 8), 0, 1.66, 0), at(cyl(0.09, 0.1, 0.12, 8), 0, 1.72, 0));
  }
  const parts = [
    { geo: merge(coat), mat: new THREE.MeshStandardMaterial({ map: wool(), roughness: 0.92 }), tint: true },
    { geo: merge(trousers), mat: new THREE.MeshStandardMaterial({ map: wool(), roughness: 0.95 }), tint2: true },
    { geo: merge(skin), mat: skinMat(), skin: true },
    { geo: merge(black), mat: blackLeather() },
    { geo: merge(belts), mat: whiteBelt() },
    { geo: merge(woods), mat: walnut() },
    { geo: merge(metals), mat: steel() },
  ];
  if (hat === "shako") parts.push({ geo: merge([box(0.05, 0.08, 0.05, 0, 1.87, 0.06), box(0.05, 0.05, 0.01, 0, 1.76, 0.105)]), mat: new THREE.MeshStandardMaterial({ color: plume, roughness: 0.7 }) });
  parts.push(hairPart(1.57, 0.01, ...(styles ? [styles] : [])), facePart(1.57, 0.01));
  return parts;
}

// Officer on foot: coat, sash, bicorne, drawn sword.
export function officerParts({ styles } = {}) {
  const p = infantryParts({ pose: "rest", hat: "bicorne", pack: false, styles });
  // Replace the musket with a sword held forward.
  p[5] = { geo: merge([bar([0.25, 0.95, 0.08], [0.25, 0.97, 0.18], 0.02)]), mat: brass() };
  p[6] = { geo: merge([bar([0.25, 0.97, 0.15], [0.3, 1.6, 0.75], 0.012, 0.004, 4)]), mat: steel() };
  p.push({ geo: merge([at(cyl(0.17, 0.17, 0.07, 8), 0, 0.92, 0, 0, 0, 0, 1, 1, 0.8)]), mat: new THREE.MeshStandardMaterial({ color: 0xb02a2a, roughness: 0.8 }) });
  p.push({ geo: merge([box(0.08, 0.03, 0.12, 0.2, 1.43, 0), box(0.08, 0.03, 0.12, -0.2, 1.43, 0)]), mat: brass() });
  return p;
}

// ---- Horse and rider (same build as the horse in figures.js) ------------------
// A horse of about 1.45 m at the withers: barrel, chest and rump, arched neck, head with jowl and
// muzzle, ears, jointed legs (forearm, knee, cannon; gaskin, hock, cannon) and hooves. Crowd rigs
// it as a four-legged animal (legs, head and neck, tail), so legs must stay separate pieces.
// The rider sits on the saddle (seat ~1.5 m); his boots end well above the horse's belly so the
// rig never takes them for legs. Reins run from the bit to the left hand.
const horseCoatTex = () =>
  canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    const r = rng(23);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() < 0.55 ? `rgba(0,0,0,${r() * 0.07})` : `rgba(255,255,255,${r() * 0.07})`;
      g.fillRect(r() * w, r() * h, 1, 2 + r() * 4);
    }
  });
function horseGeo(leftHand) {
  const coat = [];
  const dark = [];
  const tack = [];
  for (const s of [-1, 1]) {
    coat.push(
      fbar([s * 0.15, 1.02, 0.56], [s * 0.15, 0.52, 0.6], 0.078, 0.05, 6, true),
      at(sph(0.055, 5, 4), s * 0.15, 0.52, 0.6),
      fbar([s * 0.15, 0.52, 0.6], [s * 0.15, 0.09, 0.62], 0.04, 0.037, 5, true),
      fbar([s * 0.165, 1.08, -0.55], [s * 0.165, 0.58, -0.72], 0.105, 0.055, 6, true),
      at(sph(0.058, 5, 4), s * 0.165, 0.58, -0.72),
      fbar([s * 0.165, 0.58, -0.72], [s * 0.165, 0.09, -0.64], 0.042, 0.038, 5, true),
    );
    // Hooves, and the ears.
    dark.push(at(cyl(0.045, 0.058, 0.1, 6), s * 0.15, 0.05, 0.62), at(cyl(0.047, 0.06, 0.1, 6), s * 0.165, 0.05, -0.64));
    coat.push(at(new THREE.ConeGeometry(0.03, 0.11, 4), s * 0.05, 1.92, 0.98, 0.15, 0, -s * 0.15));
    // Reins from the bit to the left hand; cheek straps of the bridle.
    tack.push(fbar([s * 0.062, 1.56, 1.36], leftHand, 0.008, 0.008, 3), fbar([s * 0.072, 1.56, 1.36], [s * 0.07, 1.86, 1.04], 0.01, 0.01, 3));
  }
  coat.push(
    at(sph(0.5, 10, 7), 0, 1.12, 0, 0, 0, 0, 0.6, 0.66, 1.45), // barrel
    at(sph(0.36, 8, 6), 0, 1.2, 0.55, 0, 0, 0, 0.85, 0.95, 0.8), // chest and shoulders
    at(sph(0.38, 8, 6), 0, 1.2, -0.55, 0, 0, 0, 0.88, 0.9, 0.85), // rump
    fbar([0, 1.3, 0.64], [0, 1.78, 1.0], 0.2, 0.12, 7), // neck
    fbar([0, 1.84, 1.02], [0, 1.52, 1.42], 0.1, 0.065, 6), // head
    at(sph(0.1, 6, 4), 0, 1.75, 1.09, 0, 0, 0, 0.72, 0.9, 1.0), // jowl
    at(sph(0.075, 6, 4), 0, 1.5, 1.43, 0, 0, 0, 0.9, 1, 1.1), // muzzle
  );
  dark.push(
    at(new THREE.BoxGeometry(0.05, 0.13, 0.58), 0, 1.68, 0.76, -0.9, 0, 0), // mane
    at(new THREE.BoxGeometry(0.04, 0.12, 0.08), 0, 1.86, 1.08, -0.4, 0, 0), // forelock
    fbar([0, 1.33, -0.9], [0, 1.25, -1.04], 0.055, 0.05, 6), // dock
    fbar([0, 1.26, -1.0], [0, 0.66, -1.2], 0.05, 0.1, 6), // tail
  );
  tack.push(
    at(new THREE.BoxGeometry(0.44, 0.1, 0.62), 0, 1.47, -0.05), // saddle
    at(new THREE.BoxGeometry(0.3, 0.12, 0.06), 0, 1.55, 0.24), // pommel
    at(new THREE.BoxGeometry(0.34, 0.1, 0.05), 0, 1.54, -0.33, -0.2, 0, 0), // cantle
    at(new THREE.CylinderGeometry(1, 1, 0.07, 10, 1, true), 0, 1.12, 0.22, Math.PI / 2, 0, 0, 0.3, 1, 0.33), // girth
    at(new THREE.TorusGeometry(0.075, 0.01, 3, 8), 0, 1.55, 1.36, Math.PI / 2 - 0.9, 0, 0, 1, 1.25, 1), // noseband
    at(new THREE.TorusGeometry(0.1, 0.01, 3, 8), 0, 1.84, 1.04, 0, Math.PI / 2, 0, 1, 0.8, 1), // headstall
  );
  return { coat, dark, tack };
}
// Shabraque (saddle cloth) under the saddle, in the rider's uniform colour: a top panel and two
// flaps that follow the barrel down the sides.
const shabraque = () => [
  at(new THREE.BoxGeometry(0.5, 0.025, 0.74), 0, 1.428, -0.08),
  ...[-1, 1].map((s) => at(new THREE.BoxGeometry(0.02, 0.24, 0.66), s * 0.27, 1.33, -0.08, 0, 0, s * 0.42)),
];
// Rider's head at height y (skull centre): neck, skull, jaw, nose; and hair.
const riderHead = (y) => [
  fbar([0, y - 0.15, -0.01], [0, y - 0.05, 0.0], 0.05, 0.046, 6, true),
  at(sph(0.098, 7, 5), 0, y, 0.0, 0, 0, 0, 0.9, 1.08, 1.0),
  at(sph(0.066, 5, 3), 0, y - 0.058, 0.035, 0, 0, 0, 0.92, 0.8, 1.0),
  at(new THREE.ConeGeometry(0.019, 0.045, 4), 0, y - 0.012, 0.1, Math.PI / 2, Math.PI / 4, 0),
  ...faceGeo(y, 0).skin,
];
// Hair (curls at the temples on some) and per-rider facial hair.
const riderHair = (y, styles = ["", "sideburns", "mutton", "moustache"]) => [
  at(cap(0.103), 0, y + 0.006, -0.008, 0, 0, 0, 0.92, 1.04, 1.04),
  ...variant([-1, 1].map((s) => at(sph(1, 4, 2), s * 0.078, y + 0.02, 0.045, 0, 0, 0, 0.022, 0.032, 0.03)), 1, 1, 2),
  ...beardVariants(y, 0, styles),
];
// Seated rider: coat body and sleeves, thighs astride, boots; hands from `hands` [left, right].
// rightElbow lets the right arm reach a lance or a raised sword.
function riderGeo(hands, rightElbow) {
  const elbows = [[-0.235, 1.74, 0.04], rightElbow ?? [0.235, 1.74, 0.04]];
  const body = [lathe([[0.15, 1.5], [0.168, 1.62], [0.172, 1.78], [0.185, 1.9], [0.155, 1.99], [0.07, 2.04]], 8, 0.75)];
  const legs = [];
  const boots = [];
  const skin = [];
  [-1, 1].forEach((s, k) => {
    const sh = [s * 0.19, 1.94, -0.04];
    body.push(fbar(sh, elbows[k], 0.052, 0.046, 6, true), at(sph(0.046, 5, 4), ...elbows[k]), fbar(elbows[k], hands[k], 0.044, 0.037, 6, true));
    skin.push(at(sph(1, 5, 3), ...hands[k], 0, 0, 0, 0.034, 0.045, 0.05));
    legs.push(fbar([s * 0.1, 1.58, -0.02], [s * 0.25, 1.48, 0.3], 0.075, 0.062, 6));
    boots.push(fbar([s * 0.25, 1.5, 0.3], [s * 0.26, 1.08, 0.2], 0.058, 0.05, 6), at(new THREE.BoxGeometry(0.09, 0.07, 0.22), s * 0.26, 1.06, 0.26));
  });
  // Short coat tails over the cantle.
  body.push(at(new THREE.BoxGeometry(0.28, 0.2, 0.04), 0, 1.5, -0.2, 0.5, 0, 0));
  return { body, legs, boots, skin };
}

// Horse (about 1.45 m at the withers) with a rider in uniform.
// rider: "officer" (bicorne, sword raised) or "lancer" (shako, lance upright) or "dragoon" (helmet, sabre).
// Part order kept: horse (tint), mane/tail/hooves, tack, coat (tint2), breeches, boots and hats, skin, steel;
// then saddle cloth (tint2), hair and facial hair, eyes and mouth. Rider parts are flagged rider (Crowd
// gives them the rider's bones: crowd.action 1 cuts with the blade, 5 couches the lance, 3 thrusts).
export function horseParts({ rider = "officer" } = {}) {
  const HY = 2.14;
  const lh = [-0.12, 1.66, 0.34];
  const lancer = rider === "lancer";
  // Right hand: on the lance (upright, butt resting by the right boot) or raising the blade.
  const rh = lancer ? [0.28, 1.82, 0.04] : [0.26, 1.93, 0.24];
  const { coat, dark, tack } = horseGeo(lh);
  const man = riderGeo([lh, rh], lancer ? [0.27, 1.72, -0.1] : [0.27, 1.8, 0.06]);
  const hats = [];
  const metal = [at(new THREE.BoxGeometry(0.01, 0.01, 0.01), 0, 1.1, 0)];
  if (rider === "officer") {
    hats.push(at(cyl(0.21, 0.21, 0.04, 8), 0, HY + 0.1, 0, 0, 0, 0, 1, 1, 0.38), at(sph(0.105, 8, 5), 0, HY + 0.11, 0, 0, 0, 0, 1.1, 1.4, 0.55));
    metal.push(fbar(rh, [0.32, 2.42, 0.78], 0.012, 0.004, 4));
  } else if (lancer) {
    hats.push(at(cyl(0.11, 0.1, 0.2, 8), 0, HY + 0.14, -0.005), box(0.2, 0.012, 0.09, 0, HY + 0.05, 0.1, -0.25));
    const d = new THREE.Vector3(0.012, 1, 0.3).normalize();
    const p = (t) => [rh[0] + d.x * t, rh[1] + d.y * t, rh[2] + d.z * t];
    metal.push(fbar(p(-0.55), p(2.25), 0.016, 0.014, 5), at(new THREE.ConeGeometry(0.022, 0.2, 4), ...p(2.35), Math.atan2(d.z, d.y), 0, 0));
  } else {
    hats.push(at(cyl(0.11, 0.115, 0.17, 8), 0, HY + 0.13, -0.005), at(cap(0.11), 0, HY + 0.215, -0.005));
    metal.push(fbar(rh, [0.3, 2.5, 0.75], 0.013, 0.005, 4));
  }
  // Scabbard at the left hip.
  metal.push(fbar([-0.2, 1.62, -0.04], [-0.3, 1.0, -0.38], 0.02, 0.016, 4));
  return [
    { geo: merge(coat), mat: mat("horseCoat", () => new THREE.MeshStandardMaterial({ map: horseCoatTex(), roughness: 0.6 })), tint: true },
    { geo: merge(dark), mat: mat("horseDark", () => new THREE.MeshStandardMaterial({ color: 0x17120e, roughness: 0.8 })) },
    { geo: merge(tack), mat: mat("tack", () => new THREE.MeshStandardMaterial({ color: 0x3c2414, roughness: 0.6, side: THREE.DoubleSide })) },
    { geo: merge(man.body), mat: new THREE.MeshStandardMaterial({ map: wool(), roughness: 0.9 }), tint2: true, rider: true },
    { geo: merge(man.legs), mat: new THREE.MeshStandardMaterial({ map: wool(), color: 0xe8e4da, roughness: 0.9 }), rider: true },
    { geo: merge([...man.boots, ...hats]), mat: blackLeather(), rider: true },
    { geo: merge([...riderHead(HY), ...man.skin]), mat: skinMat(), skin: true, rider: true },
    { geo: merge(metal), mat: steel(), rider: true },
    { geo: merge(shabraque()), mat: new THREE.MeshStandardMaterial({ map: wool(), roughness: 0.9 }), tint2: true },
    { geo: merge(riderHair(HY)), mat: mat("hair", () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })), color: hairColor, rider: true },
    { geo: merge(faceGeo(HY, 0).dark), mat: mat("faceDark", () => new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.6 })), rider: true },
  ];
}

// Townspeople, early 19th century: men in a cape or poncho and a brimmed hat; women in a long
// skirt with a shawl (estimate from period costume prints; the sources do not describe the crowd).
export function townsfolkParts({ women = false, load = false } = {}) {
  const cloth = [];
  const dark = [];
  const TF = { r: [0.095, 0.106, 0.095], jaw: false };
  const skin = [at(sph(0.095, 6, 4), 0, 1.53, 0.01, 0, 0, 0, 1, 1.12, 1), ...faceGeo(1.53, 0.01, { ...TF, nose: true }).skin];
  if (women) {
    cloth.push(at(cyl(0.13, 0.32, 0.95, 8), 0, 0.5, 0), at(cyl(0.16, 0.2, 0.5, 8), 0, 1.18, 0, 0, 0, 0, 1, 1, 0.8));
    dark.push(at(cyl(0.13, 0.25, 0.62, 8), 0, 1.3, -0.02, 0, 0, 0, 1, 1, 0.85), at(cap(0.105), 0, 1.56, -0.01, 0, 0, 0, 1, 1.15, 1.05));
  } else {
    dark.push(bar([-0.09, 0.05, 0.03], [-0.1, 0.85, 0], 0.055, 0.07), bar([0.09, 0.05, -0.03], [0.1, 0.85, 0], 0.055, 0.07));
    cloth.push(at(cyl(0.12, 0.36, 0.75, 8), 0, 1.07, 0, 0, 0, 0, 1, 1, 0.8));
    dark.push(at(cyl(0.21, 0.21, 0.02, 8), 0, 1.64, 0), at(cyl(0.09, 0.1, 0.11, 8), 0, 1.7, 0));
  }
  if (load) dark.push(box(0.4, 0.45, 0.28, 0, 1.15, -0.27));
  return [
    { geo: merge(cloth), mat: new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.95 }), tint: true },
    { geo: merge(dark), mat: new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.95 }), tint2: true },
    { geo: merge(skin), mat: skinMat(), skin: true },
    { geo: merge(faceGeo(1.53, 0.01, TF).dark), mat: mat("faceDark", () => new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.6 })) },
    ...(women ? [] : [{ geo: merge(beardVariants(1.53, 0.01, ["", "", "sideburns", "moustache", "short", "mutton"], TF)), mat: mat("hair", () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })), color: hairColor }]),
  ];
}

// Small field gun on a two-wheeled carriage.
export function fieldGun() {
  const g = new THREE.Group();
  const w = new THREE.MeshStandardMaterial({ map: woodTexture(44, [70, 60, 45]), roughness: 0.8 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x6b5a3a, metalness: 0.8, roughness: 0.45 });
  for (const s of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 16), w);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(s * 0.5, 0.58, 0);
    g.add(wheel);
  }
  const trail = new THREE.Mesh(box(0.25, 0.18, 2.0, 0, 0.45, -0.9, -0.25), w);
  const barrel = new THREE.Mesh(bar([0, 0.8, -0.3], [0, 0.88, 1.2], 0.12, 0.08, 10), bronze);
  g.add(trail, barrel);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

// ---- Flags ------------------------------------------------------------------

export const FLAGS = {
  // Gran Colombia, Congress of Cúcuta (1821): yellow, blue and red. Arms omitted.
  colombia: (g, w, h) => ["#f4c400", "#1e3f8f", "#c2262e"].forEach((c, i) => ((g.fillStyle = c), g.fillRect(0, (i * h) / 3, w, h / 3 + 1))),
  // Spanish army colors: the red saltire of Burgundy on white.
  burgundy: (g, w, h) => {
    g.fillStyle = "#f1ece0";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b3202a";
    g.lineWidth = h * 0.16;
    g.lineCap = "butt";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, h);
    g.moveTo(w, 0);
    g.lineTo(0, h);
    g.stroke();
  },
  // Peru, decree of 15 March 1822: red, white, red horizontal with a sun (simplified).
  peru: (g, w, h) => {
    ["#c8202a", "#f2efe6", "#c8202a"].forEach((c, i) => ((g.fillStyle = c), g.fillRect(0, (i * h) / 3, w, h / 3 + 1)));
    g.fillStyle = "#d7a21e";
    g.beginPath();
    g.arc(w / 2, h / 2, h * 0.12, 0, Math.PI * 2);
    g.fill();
  },
  // Guayaquil, 1820: five stripes, sky blue and white, three white stars on the middle stripe.
  guayaquil: (g, w, h) => {
    ["#4fa3dc", "#f4f4f4", "#4fa3dc", "#f4f4f4", "#4fa3dc"].forEach((c, i) => ((g.fillStyle = c), g.fillRect(0, (i * h) / 5, w, h / 5 + 1)));
    g.fillStyle = "#fff";
    for (const k of [0.3, 0.5, 0.7]) star(g, w * k, h / 2, h * 0.07);
  },
};
function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.42 : r;
    g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.fill();
}

// A cloth flag on a pole that ripples in the wind. Follows instance `index` of `crowd` if given.
export class Flag {
  constructor(parent, kind, { w = 1.6, h = 1.1, pole = 3.2, crowd = null, index = 0, side = 0.3 } = {}) {
    this.group = new THREE.Group();
    const tex = canvasTexture(256, 176, FLAGS[kind]);
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    this.geo = new THREE.PlaneGeometry(w, h, 14, 6);
    this.geo.translate(w / 2, pole - h / 2, 0);
    this.base = this.geo.attributes.position.array.slice();
    this.cloth = new THREE.Mesh(this.geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 }));
    this.cloth.castShadow = true;
    const staff = new THREE.Mesh(cyl(0.02, 0.025, pole + 0.2, 6), walnut());
    staff.position.y = (pole + 0.2) / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 6), brass());
    tip.position.y = pole + 0.28;
    this.group.add(this.cloth, staff, tip);
    parent.add(this.group);
    Object.assign(this, { w, crowd, index, side, t: Math.random() * 10, wind: -Math.PI / 2 });
  }
  update(dt, ground) {
    this.t += dt;
    const p = this.geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = this.base[i * 3];
      const f = x / this.w;
      p.setZ(i, Math.sin(x * 2.4 - this.t * 5) * 0.12 * f + Math.sin(x * 5 - this.t * 7.3) * 0.04 * f);
      p.setY(i, this.base[i * 3 + 1] - f * f * 0.12);
    }
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
    if (this.crowd) {
      const c = this.crowd;
      const i = this.index;
      // Local -x is the bearer's right (Crowd draws figures mirrored in x).
      const x = c.x[i] - Math.cos(c.heading[i]) * this.side;
      const z = c.z[i] + Math.sin(c.heading[i]) * this.side;
      this.group.position.set(x, ground(x, z) + c.y[i] + (c.fallen[i] ? -3 : 0.9), z);
      this.group.visible = !!c.visible[i] && !c.fallen[i];
    }
    this.group.rotation.y = this.wind;
  }
}

// ---- Musket smoke -----------------------------------------------------------

// White powder smoke that hangs and drifts, with a brief flash at the muzzle.
export function musketSmoke(site, parent, n = 260) {
  const group = new THREE.Group();
  parent.add(group);
  const tex = canvasTexture(64, 64, (g, w, h) => {
    const r = rng(77);
    for (let k = 0; k < 7; k++) {
      const x = w / 2 + (r() - 0.5) * w * 0.4;
      const y = h / 2 + (r() - 0.5) * h * 0.4;
      const grad = g.createRadialGradient(x, y, 0, x, y, w * 0.32);
      grad.addColorStop(0, "rgba(236,234,228,0.55)");
      grad.addColorStop(1, "rgba(236,234,228,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
  });
  const flashTex = canvasTexture(32, 32, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(255,240,180,1)");
    grad.addColorStop(0.4, "rgba(255,170,60,0.7)");
    grad.addColorStop(1, "rgba(255,120,20,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const s = billboard(tex, { opacity: 0 });
    s.visible = false;
    s.renderOrder = 10; // after the transparent ground
    group.add(s);
    puffs.push({ s, life: 0, vx: 0, vy: 0, vz: 0, size: 1 });
  }
  const flashes = [];
  for (let i = 0; i < 40; i++) {
    const f = billboard(flashTex, { blending: THREE.AdditiveBlending });
    f.visible = false;
    f.renderOrder = 11;
    group.add(f);
    flashes.push({ f, life: 0 });
  }
  let k = 0;
  let kf = 0;
  let wind = [0.6, 0.0];
  return {
    group,
    setWind(x, z) {
      wind = [x, z];
    },
    fire(x, y, z, dx, dz) {
      const fl = flashes[kf++ % flashes.length];
      fl.f.visible = true;
      fl.life = 0.12;
      fl.f.position.set(x + dx * 0.4, y, z + dz * 0.4);
      fl.f.scale.set(0.9, 0.9, 1);
      for (let i = 0; i < 2; i++) {
        const p = puffs[k++ % puffs.length];
        p.s.visible = true;
        p.life = 1;
        p.size = 0.8 + Math.random() * 0.6;
        p.s.position.set(x + dx * 0.5, y, z + dz * 0.5);
        p.vx = dx * (2 + Math.random() * 2);
        p.vy = 0.15 + Math.random() * 0.2;
        p.vz = dz * (2 + Math.random() * 2);
      }
    },
    clear() {
      for (const p of puffs) p.s.visible = false;
    },
    update(dt) {
      if (!group.visible) return;
      faceCamera(site, group);
      for (const fl of flashes) {
        if (!fl.f.visible) continue;
        fl.life -= dt;
        if (fl.life <= 0) fl.f.visible = false;
      }
      for (const p of puffs) {
        if (!p.s.visible) continue;
        p.life -= dt * 0.09;
        if (p.life <= 0) {
          p.s.visible = false;
          continue;
        }
        p.vx += (wind[0] - p.vx) * dt * 0.8;
        p.vz += (wind[1] - p.vz) * dt * 0.8;
        p.s.position.x += p.vx * dt;
        p.s.position.y += p.vy * dt;
        p.s.position.z += p.vz * dt;
        const sc = (1.6 + (1 - p.life) * 10) * p.size;
        p.s.scale.set(sc, sc * 0.8, 1);
        p.s.material.opacity = Math.min(1, p.life * 1.6) * 0.5;
      }
    },
  };
}

// ---- Colonial buildings -----------------------------------------------------

// A gable roof (ridge along local x) over a w × d footprint, eaves overhanging.
export function gableRoof(w, d, pitch = 0.5, over = 0.6) {
  const hw = w / 2 + over;
  const hd = d / 2 + over;
  const rise = (d / 2) * pitch;
  const v = [
    // two slopes
    -hw, 0, hd, hw, 0, hd, hw, rise, 0, -hw, 0, hd, hw, rise, 0, -hw, rise, 0,
    hw, 0, -hd, -hw, 0, -hd, -hw, rise, 0, hw, 0, -hd, -hw, rise, 0, hw, rise, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
// Gable ends (plastered triangles).
export function gableEnds(w, d, pitch = 0.5) {
  const hw = w / 2;
  const hd = d / 2;
  const rise = hd * pitch;
  const v = [-hw, 0, hd, -hw, 0, -hd, -hw, rise, 0, hw, 0, -hd, hw, 0, hd, hw, rise, 0];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Builds merged meshes for a list of house lots, seated on the terrain.
 * lot: { x, z, w, d, rot, storeys }  (w along the street, d deep; rot about y)
 * Returns { group, rebuild(groundAt) }; rebuild seats each lot on the lowest corner of its
 * footprint, with walls running 8 m below grade, and drops lots on very steep ground.
 */
export function houseBlocks(parent, lots, { wall1, wall2, roof, maxSlope = 7, lift = 1.2, seat = "min" } = {}) {
  const group = new THREE.Group();
  parent.add(group);
  const mWall1 = new THREE.MeshStandardMaterial({ map: wall1, roughness: 0.95 });
  const mWall2 = new THREE.MeshStandardMaterial({ map: wall2, roughness: 0.95 });
  const mRoof = new THREE.MeshStandardMaterial({ map: roof, roughness: 0.85, side: THREE.DoubleSide });
  const meshes = [];
  const rebuild = (groundAt) => {
    for (const m of meshes) {
      group.remove(m);
      m.geometry.dispose();
    }
    meshes.length = 0;
    const w1 = [];
    const w2 = [];
    const rf = [];
    let ok = true;
    for (const L of lots) {
      const c = Math.cos(L.rot);
      const s = Math.sin(L.rot);
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => {
        const lx = (a * L.w) / 2;
        const lz = (b * L.d) / 2;
        return [L.x + lx * c + lz * s, L.z - lx * s + lz * c];
      });
      const ys = pts.map(([x, z]) => groundAt(x, z));
      if (ys.some((y) => y == null)) {
        ok = false;
        continue;
      }
      const lo0 = Math.min(...ys);
      const hi = Math.max(...ys);
      if (hi - lo0 > (L.maxSlope ?? maxSlope)) continue;
      // "mid": houses on a slope are cut halfway into it, as stepped colonial houses were.
      const lo = seat === "mid" ? (lo0 + hi) / 2 : lo0;
      const H = L.storeys === 2 ? 7.6 : 4.2;
      const base = lo + lift;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(L.x, base, L.z),
        new THREE.Quaternion().setFromAxisAngle(Y, L.rot),
        new THREE.Vector3(1, 1, 1),
      );
      const walls = new THREE.BoxGeometry(L.w, H + 8, L.d).translate(0, (H + 8) / 2 - 8, 0);
      walls.deleteAttribute("uv");
      walls.applyMatrix4(m);
      const ends = gableEnds(L.w, L.d, L.pitch ?? 0.45).translate(0, H, 0).applyMatrix4(m);
      (L.storeys === 2 ? w2 : w1).push(walls.toNonIndexed(), ends);
      rf.push(gableRoof(L.w, L.d, L.pitch ?? 0.45, 0.7).translate(0, H - 0.05, 0).applyMatrix4(m));
    }
    const add = (list, material, sx, sy) => {
      if (!list.length) return;
      const geo = worldUV(merge(list.map((g) => (g.index ? g.toNonIndexed() : g))), sx, sy);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      meshes.push(mesh);
    };
    // Wall textures repeat every 8 m along the street; v is height in storeys (from the base).
    add(w1, mWall1, 8, 4.6);
    add(w2, mWall2, 8, 8.4);
    add(rf, mRoof, 3, 3);
    // v must start at the foot of each wall: shift by its base height.
    for (const mesh of meshes) {
      if (mesh.material === mRoof) continue;
      fixWallV(mesh.geometry, mesh.material === mWall2 ? 8.4 : 4.6);
    }
    return ok;
  };
  return { group, rebuild };
}

// worldUV puts v = world y / H; walls start at different heights. Re-base each triangle's v so
// that 0 is its own wall foot (the lowest vertex of the box + 8 m of foundation).
function fixWallV(geo, H) {
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i += 36 + 6) {
    // Boxes (36 verts) followed by gable ends (6 verts), in the order they were pushed.
    let lo = Infinity;
    for (let j = 0; j < 36 && i + j < p.count; j++) lo = Math.min(lo, p.getY(i + j));
    const foot = lo + 8;
    for (let j = 0; j < 36 && i + j < p.count; j++) uv.setY(i + j, (p.getY(i + j) - foot) / H);
    // Gable triangles: a plain band of plaster.
    for (let j = 36; j < 42 && i + j < p.count; j++) uv.setY(i + j, H > 6 ? 0.58 : 0.8);
  }
  uv.needsUpdate = true;
}

// A plain textured box helper for landmarks (walls running deep into the ground).
export function solid(w, h, d, material, deep = 8) {
  const g = new THREE.BoxGeometry(w, h + deep, d).translate(0, (h + deep) / 2 - deep, 0);
  const m = new THREE.Mesh(worldUV(g, 4, 4), material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Torches and lanterns: warm glowing quads.
export function glows(site, parent, points, { size = 2.2, color = "255,170,80", ground = null } = {}) {
  const group = new THREE.Group();
  parent.add(group);
  const tex = canvasTexture(32, 32, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, `rgba(255,240,200,1)`);
    grad.addColorStop(0.3, `rgba(${color},0.6)`);
    grad.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const items = points.map((p) => {
    const b = billboard(tex, { blending: THREE.AdditiveBlending });
    b.renderOrder = 11;
    b.scale.set(size, size, 1);
    group.add(b);
    return { b, p, t: Math.random() * 10 };
  });
  site.onUpdate((dt) => {
    if (!group.visible) return;
    faceCamera(site, group);
    for (const it of items) {
      it.t += dt;
      const y = (ground ? ground(it.p[0], it.p[1]) : site.groundAt(it.p[0], it.p[1]) ?? 0) + (it.p[2] ?? 2.5);
      it.b.position.set(it.p[0], y, it.p[1]);
      const f = 1 + Math.sin(it.t * 11) * 0.08;
      it.b.scale.set(size * f, size * f, 1);
    }
  });
  return group;
}

// Re-seat the scene on the terrain after every camera move. MapLibre loads finer terrain tiles
// near the camera as it moves, so heights sampled from an earlier view can leave the modern
// satellite ground poking through. `fn(final)` returns a number summarising the sampled heights
// (or null while tiles are missing); heavy work (rebuilding houses) can be skipped when unchanged.
export function redrape(site, fn, { minZoom = 13, radius = 0.06 } = {}) {
  let timer = 0;
  const run = () => {
    if (site.altitude == null || site.map.getZoom() < minZoom) return;
    const c = site.map.getCenter();
    if (Math.abs(c.lng - site.lngLat[0]) > radius || Math.abs(c.lat - site.lngLat[1]) > radius) return;
    fn();
  };
  const later = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  };
  site.onAltitude = run;
  site.map.on("moveend", () => later(1200));
  // Finer terrain tiles keep arriving after the camera stops: re-seat when they do.
  site.map.on("sourcedata", (e) => {
    if (e.sourceId === "dem" && e.tile && !site.map.isMoving()) later(700);
  });
}

// A high-resolution square of period ground centred at local (cx, cz), draped like drapedGround
// and fading at its edges into the wider ground under it.
export function groundPatch(site, cx, cz, size, map, { segments = 120, lift = 1.3 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const alpha = canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, w * 0.36, w / 2, h / 2, w * 0.5);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, alphaMap: alpha, transparent: true, roughness: 1, depthWrite: false }));
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  site.root.add(mesh);
  const cell = size / segments;
  const n = segments + 1;
  const pos = geo.attributes.position;
  let ready = false;
  return {
    mesh,
    // Each vertex takes the highest terrain within half a cell, so no terrain pokes through.
    drape() {
      for (let i = 0; i < pos.count; i++) {
        const y = coverAt(site, pos.getX(i), pos.getZ(i), cell / 2);
        pos.setY(i, (y ?? 0) + lift);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      ready = true;
    },
    // Height of the patch surface at a local point (bilinear), or null outside / before draping.
    heightAt(x, z) {
      if (!ready) return null;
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

// Cobbles / paving drawn into a canvas region: (x, y, w, h) in px, `cell` in px.
export function paving(g, x, y, w, h, { cell = 5, base = "#9c9382", seed = 3, mortar = "rgba(40,35,28,0.35)", light = 42, vary = 10 } = {}) {
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  const pal = Array.from({ length: 16 }, () => `hsl(${30 + r() * 15}, ${6 + r() * 8}%, ${light + (r() - 0.5) * vary}%)`);
  let row = 0;
  for (let yy = y; yy < y + h; yy += cell, row++) {
    const off = row % 2 ? cell / 2 : 0;
    for (let xx = x - off; xx < x + w; xx += cell) {
      g.fillStyle = pal[(r() * 16) | 0];
      g.fillRect(xx + 0.6, yy + 0.6, cell - 1.2, cell - 1.2);
    }
  }
  g.fillStyle = mortar;
  for (let k = 0; k < (w * h) / 40; k++) g.fillRect(x + r() * w, y + r() * h, 1, 1);
}

// Per-pixel grain over whatever is drawn in the canvas: multiplies each pixel by a random factor,
// in small clumps, so grass and earth do not look like flat paint. Fast (ImageData).
export function grain(g, w, h, { amount = 0.35, clump = 2, seed = 1, tint = [1, 1, 1] } = {}) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const r = rng(seed);
  const cw = Math.ceil(w / clump);
  const field = new Float32Array(cw * Math.ceil(h / clump));
  for (let i = 0; i < field.length; i++) field[i] = 1 + (r() - 0.5) * 2 * amount;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const f = field[((y / clump) | 0) * cw + ((x / clump) | 0)] * (1 + (r() - 0.5) * amount * 0.4);
      const k = (y * w + x) * 4;
      d[k] = Math.min(255, d[k] * f * tint[0]);
      d[k + 1] = Math.min(255, d[k + 1] * f * tint[1]);
      d[k + 2] = Math.min(255, d[k + 2] * f * tint[2]);
    }
  g.putImageData(img, 0, 0);
}

// Like engine.drapedGround, but each vertex takes the highest of several terrain samples around
// it, so bumps in the terrain between vertices (and coarser terrain far from the camera) do not
// poke through the period ground. `cx, cz` move its centre.
// Highest terrain around (x, z) within `r` meters: what the period ground covers there.
export function coverAt(site, x, z, r) {
  let y = null;
  for (const [dx, dz] of [[0, 0], [r, r], [-r, -r], [r, -r], [-r, r]]) {
    const v = site.groundAt(x + dx, z + dz);
    if (v != null && (y == null || v > y)) y = v;
  }
  return y;
}

export function coverGround(site, size, map, { segments = 200, lift = 1.5, cx = 0, cz = 0, fade = 0.32 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const alpha = canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, w * fade, w / 2, h / 2, w * 0.5);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });
  // No depth writes: where two sites' grounds overlap, the one drawn later must not be hidden
  // behind the faded edge of the other. Terrain depth still hides what is behind hills.
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, alphaMap: alpha, transparent: true, roughness: 1, depthWrite: false }));
  mesh.receiveShadow = true;
  mesh.renderOrder = -1;
  site.root.add(mesh);
  const step = (size / segments) * 0.5;
  const offs = [[0, 0], [step, step], [-step, -step], [step, -step], [-step, step]];
  return {
    mesh,
    drape() {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        let y = -Infinity;
        for (const [dx, dz] of offs) {
          const v = site.groundAt(x + dx, z + dz);
          if (v != null && v > y) y = v;
        }
        pos.setY(i, (y === -Infinity ? 0 : y) + lift);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

// ---- Musket fire --------------------------------------------------------------
// Crowd action 2 (figures.js) plays a recoil once per cycle of fract(t * 0.23 + seed) per man,
// each on his own phase, so men fire at will rather than all at once. fireAtWill picks about
// rate / 0.23 men among instances [from, from + n) so the line fires ~rate shots a second, and
// clears the action for everyone else; eachShot calls fn(i) on the frame a man's recoil starts,
// so the smoke and flash come out of the musket that kicked.
const FIRE_HZ = 0.23;
const shotPhase = (c, i) => {
  const ph = c.phase[i];
  const x = ((c.t + ph * 9) % 1000) * FIRE_HZ + ph;
  return x - Math.floor(x);
};
export function fireAtWill(c, rate, from = 0, n = c.count - from, rand = Math.random) {
  c.action.fill(0);
  if (!rate) return;
  const p = Math.min(1, rate / FIRE_HZ / Math.max(1, n));
  for (let k = 0; k < n; k++) if (rand() < p) c.action[from + k] = 2;
}
export function eachShot(c, fn) {
  const prev = (c.__shot ??= new Float32Array(c.count).fill(-1));
  for (let i = 0; i < c.count; i++) {
    if (c.action[i] !== 2) {
      prev[i] = -1;
      continue;
    }
    const u = shotPhase(c, i);
    if (prev[i] >= 0 && u < prev[i] - 0.5 && c.visible[i] && !c.fallen[i]) fn(i);
    prev[i] = u;
  }
}
