// Chapter 6 shared pieces: period textures, 1820s figures (soldiers, riders, civilians), a merged-town
// builder that seats every house on the terrain, waving flags, musket smoke and rain.
// Uniform colours and clothing are estimates based on general descriptions of the patriot and
// Peruvian armies of the 1820s; see /capitulo-6/fuentes.
import * as THREE from "three";
import { canvasTexture, rng, billboard, faceCamera } from "@scenes/engine";
import { at, cyl, sph, cap, merge, bar, lathe, clothTexture, faceGeo, beardVariants, variant, hairColor, altWeapon, swordGeo } from "@scenes/figures";

// ---- Textures --------------------------------------------------------------

const noise = (g, w, h, r, n, rgba, s = [1, 4]) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rgba();
    g.fillRect(r() * w, r() * h, s[0] + r() * s[1], s[0] + r() * s[1]);
  }
};

// One bay of a whitewashed facade: 4 m wide, one storey high. Lime plaster with stains, a painted
// plinth (zócalo), a wooden window with a stone sill; every third bay a door (see houseFacade).
export const facadeTex = (seed = 1, { door = false, wood = "#4a3322", plinth = "#6f6a5e", blank = false } = {}) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#f1ece0";
    g.fillRect(0, 0, w, h);
    noise(g, w, h, r, 2500, () => `rgba(${120 + r() * 60},${110 + r() * 50},${90 + r() * 40},${r() * 0.08})`, [2, 10]);
    // Rain streaks and damp near the ground.
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(90,80,60,${0.03 + r() * 0.05})`;
      g.fillRect(r() * w, 0, 2 + r() * 6, h * (0.3 + r() * 0.6));
    }
    const damp = g.createLinearGradient(0, h, 0, h * 0.7);
    damp.addColorStop(0, "rgba(80,70,50,0.35)");
    damp.addColorStop(1, "rgba(80,70,50,0)");
    g.fillStyle = damp;
    g.fillRect(0, h * 0.7, w, h * 0.3);
    g.fillStyle = plinth;
    g.fillRect(0, h * 0.9, w, h * 0.1);
    noise(g, w, h * 0.1, r, 300, () => `rgba(0,0,0,${r() * 0.15})`);
    if (blank) return;
    // Opening.
    const ow = door ? 70 : 56;
    const oh = door ? 150 : 96;
    const ox = (w - ow) / 2;
    const oy = door ? h - oh : 70;
    g.fillStyle = "rgba(60,50,40,0.5)";
    g.fillRect(ox - 6, oy - 6, ow + 12, oh + 10);
    g.fillStyle = wood;
    g.fillRect(ox, oy, ow, oh);
    // Panels / shutters.
    g.strokeStyle = "rgba(0,0,0,0.45)";
    g.lineWidth = 3;
    g.strokeRect(ox + 4, oy + 4, ow / 2 - 6, oh - 8);
    g.strokeRect(ox + ow / 2 + 2, oy + 4, ow / 2 - 6, oh - 8);
    if (!door) {
      // Iron bars (rejas) on ground-floor windows.
      g.strokeStyle = "rgba(20,20,20,0.8)";
      g.lineWidth = 2;
      for (let k = 1; k < 6; k++) {
        g.beginPath();
        g.moveTo(ox + (k * ow) / 6, oy);
        g.lineTo(ox + (k * ow) / 6, oy + oh);
        g.stroke();
      }
      g.fillStyle = "#cfc6b4";
      g.fillRect(ox - 8, oy + oh, ow + 16, 7);
    }
    // Eave shadow.
    const eave = g.createLinearGradient(0, 0, 0, 24);
    eave.addColorStop(0, "rgba(40,30,20,0.55)");
    eave.addColorStop(1, "rgba(40,30,20,0)");
    g.fillStyle = eave;
    g.fillRect(0, 0, w, 24);
  });

// Wooden walls (Guayaquil): painted horizontal boards with a window per bay.
export const boardTex = (seed = 3) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#d9cdb2";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) {
      g.fillStyle = `rgba(${100 + r() * 40},${80 + r() * 30},${50 + r() * 20},${0.08 + r() * 0.1})`;
      g.fillRect(0, y, w, 10);
      g.fillStyle = "rgba(60,45,30,0.35)";
      g.fillRect(0, y + 9, w, 1);
    }
    noise(g, w, h, r, 900, () => `rgba(70,55,40,${r() * 0.12})`, [1, 3]);
    // Tall shuttered opening (a balcony door on upper floors).
    const ow = 64;
    const ox = (w - ow) / 2;
    g.fillStyle = "#3d2a1c";
    g.fillRect(ox, 50, ow, 190);
    g.strokeStyle = "rgba(255,240,210,0.25)";
    g.lineWidth = 2;
    for (let y = 56; y < 236; y += 9) {
      g.beginPath();
      g.moveTo(ox + 4, y);
      g.lineTo(ox + ow - 4, y);
      g.stroke();
    }
    g.fillStyle = "#2a1c12";
    g.fillRect(ox + ow / 2 - 1, 50, 3, 190);
  });

// Clay roof tiles: one texture = 2 x 2 m.
export const tileTex = (seed = 5) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#8d4a2c";
    g.fillRect(0, 0, w, h);
    const rows = 8;
    const cols = 10;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const cx = ((x + (y % 2) * 0.5) * w) / cols;
        const cy = (y * h) / rows;
        const l = 30 + r() * 16;
        const grad = g.createLinearGradient(cx - w / cols / 2, 0, cx + w / cols / 2, 0);
        grad.addColorStop(0, `hsl(${14 + r() * 10}, 45%, ${l - 14}%)`);
        grad.addColorStop(0.5, `hsl(${16 + r() * 10}, 50%, ${l + 6}%)`);
        grad.addColorStop(1, `hsl(${14 + r() * 10}, 45%, ${l - 16}%)`);
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(cx - w / cols / 2 + 1, cy, w / cols - 2, h / rows + 4, 5);
        g.fill();
        g.fillStyle = "rgba(20,10,5,0.35)";
        g.fillRect(cx - w / cols / 2, cy + h / rows - 2, w / cols, 3);
      }
    // Lichen and soot.
    for (let i = 0; i < 160; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(70,80,50,${r() * 0.25})` : `rgba(30,25,20,${r() * 0.2})`;
      g.beginPath();
      g.arc(r() * w, r() * h, 2 + r() * 10, 0, Math.PI * 2);
      g.fill();
    }
  });

export const woodTex = (seed = 7, base = "#5a4030") =>
  canvasTexture(128, 128, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      g.strokeStyle = `rgba(${20 + r() * 40},${10 + r() * 30},0,${r() * 0.3})`;
      g.beginPath();
      const y = r() * h;
      g.moveTo(0, y);
      g.bezierCurveTo(w / 3, y + (r() - 0.5) * 6, (2 * w) / 3, y + (r() - 0.5) * 6, w, y);
      g.stroke();
    }
  });

export const stoneTex = (seed = 9) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#9a948a";
    g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const rh = 18 + r() * 10;
      let x = -r() * 30;
      while (x < w) {
        const bw = 30 + r() * 30;
        g.fillStyle = `hsl(${30 + r() * 15}, ${6 + r() * 6}%, ${50 + r() * 14}%)`;
        g.fillRect(x + 1.5, y + 1.5, bw - 3, rh - 3);
        x += bw;
      }
      y += rh;
    }
    noise(g, w, h, r, 1500, () => `rgba(40,40,30,${r() * 0.12})`);
  });

// Balcony railing with turned balusters (alpha-tested).
export const railTex = () =>
  canvasTexture(128, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#3b2a1d";
    g.fillRect(0, 0, w, 7);
    g.fillRect(0, h - 6, w, 6);
    for (let x = 4; x < w; x += 10) {
      g.fillRect(x, 6, 4, h - 12);
      g.beginPath();
      g.ellipse(x + 2, h / 2, 4, 7, 0, 0, Math.PI * 2);
      g.fill();
    }
  });

// Flags. Gran Colombia (1821): yellow, blue and red bands; the arms are left out at this size.
// Peru (from 1825): red, white, red vertical bands.
export const flagTex = (kind) =>
  canvasTexture(128, 84, (g, w, h) => {
    if (kind === "peru") {
      ["#c8102e", "#f4f1ea", "#c8102e"].forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect((i * w) / 3, 0, w / 3 + 1, h);
      });
    } else {
      ["#f2c200", "#1d3f95", "#c8202b"].forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(0, (i * h) / 3, w, h / 3 + 1);
      });
    }
    const r = rng(4);
    noise(g, w, h, r, 300, () => `rgba(0,0,0,${r() * 0.08})`, [1, 2]);
  });

// ---- Figures ---------------------------------------------------------------
// Real sizes in meters, around the feet, forward = +z. Parts with `tint` take opts.tint, parts with
// `tint2` opts.tint2 (Crowd); skin parts get a skin tone per instance.

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
const cloth = () => std({ map: clothTexture(), roughness: 0.9 });
const metal = () => std({ color: 0x9da3aa, metalness: 0.85, roughness: 0.35 });

// Head with brow, nose and ears; hair with per-figure facial hair (the 1820s: many clean-shaven,
// sideburns common, some moustaches; estimates from portraits of the period); eyes and mouth.
const FACE = { r: [0.1, 0.115, 0.1], jaw: false };
const head = () => ({
  geo: merge([at(cyl(0.045, 0.05, 0.1, 5), 0, 1.47, 0), at(sph(0.1, 6, 4), 0, 1.57, 0.005, 0, 0, 0, 1, 1.15, 1), ...faceGeo(1.57, 0.005, { ...FACE, nose: true }).skin]),
  mat: std({ color: 0xffffff, roughness: 0.7 }),
  skin: true,
});
const hair = (styles = ["", "", "sideburns", "mutton", "moustache"]) => ({
  geo: merge([at(cap(0.104), 0, 1.6, -0.012), ...beardVariants(1.57, 0.005, styles, FACE)]),
  mat: std({ color: 0xffffff, roughness: 0.95 }),
  color: hairColor,
});
const face = () => ({ geo: merge(faceGeo(1.57, 0.005, FACE).dark), mat: std({ color: 0x1c120d, roughness: 0.6 }) });

/**
 * Infantryman of the 1820s: short-tailed coatee, white crossbelts, trousers, shako, musket with bayonet.
 * pose: "shoulder" (musket on the shoulder) | "aim" (musket levelled forward).
 */
export function soldierParts({ pose = "shoulder", hat = "shako" } = {}) {
  const aim = pose === "aim";
  const arms = aim
    ? [at(cyl(0.045, 0.05, 0.52, 5), -0.16, 1.28, 0.2, -1.25, 0, -0.35), at(cyl(0.045, 0.05, 0.5, 5), 0.17, 1.27, 0.14, -1.0, 0, 0.3)]
    : [at(cyl(0.045, 0.05, 0.56, 5), -0.24, 1.08, 0, 0, 0, 0.12), at(cyl(0.045, 0.05, 0.5, 5), 0.22, 1.2, 0.05, -0.4, 0, -0.5)];
  const musket = aim
    ? { stock: [at(new THREE.BoxGeometry(0.05, 0.08, 0.5), -0.05, 1.42, 0.12)], barrel: [at(cyl(0.012, 0.014, 1.05, 5), -0.05, 1.45, 0.82, Math.PI / 2), at(cyl(0.006, 0.01, 0.42, 4), -0.05, 1.45, 1.55, Math.PI / 2)] }
    : { stock: [at(new THREE.BoxGeometry(0.05, 0.5, 0.08), 0.24, 1.18, -0.06, 0.18)], barrel: [at(cyl(0.012, 0.014, 1.05, 5), 0.24, 1.92, -0.17, 0.18), at(cyl(0.006, 0.01, 0.42, 4), 0.24, 2.62, -0.3, 0.18)] };
  const hatGeo =
    hat === "shako"
      ? [at(cyl(0.12, 0.105, 0.2, 6), 0, 1.76, 0), at(new THREE.BoxGeometry(0.2, 0.015, 0.09), 0, 1.67, 0.11, 0.25), at(sph(0.03, 5, 4), 0, 1.89, 0.09, 0, 0, 0, 1, 1.8, 1)]
      : [at(cyl(0.1, 0.11, 0.07, 6), 0, 1.68, 0), at(cyl(0.2, 0.2, 0.012, 6), 0, 1.66, 0)];
  return [
    {
      // Coatee (tint): torso, short tails behind, sleeves.
      geo: merge([at(cyl(0.17, 0.18, 0.55, 6), 0, 1.17, 0), at(new THREE.BoxGeometry(0.26, 0.3, 0.05), 0, 0.85, -0.12, 0.15), ...arms]),
      mat: cloth(),
      tint: true,
    },
    {
      // Trousers (tint2).
      geo: merge([at(cyl(0.065, 0.055, 0.86, 5), -0.085, 0.45, 0), at(cyl(0.065, 0.055, 0.86, 5), 0.085, 0.45, 0), at(cyl(0.18, 0.17, 0.12, 6), 0, 0.88, 0)]),
      mat: cloth(),
      tint2: true,
    },
    {
      // White crossbelts and cartridge box strap; black shoes, collar and shako.
      geo: merge([
        at(new THREE.BoxGeometry(0.05, 0.62, 0.02), 0, 1.15, 0.165, 0, 0, 0.55),
        at(new THREE.BoxGeometry(0.05, 0.62, 0.02), 0, 1.15, 0.168, 0, 0, -0.55),
      ]),
      mat: std({ color: 0xe8e2d4 }),
    },
    {
      geo: merge([...hatGeo, at(new THREE.BoxGeometry(0.1, 0.06, 0.22), -0.085, 0.03, 0.04), at(new THREE.BoxGeometry(0.1, 0.06, 0.22), 0.085, 0.03, 0.04), at(new THREE.BoxGeometry(0.28, 0.3, 0.14), 0, 1.15, -0.22)]),
      mat: std({ color: 0x17140f, roughness: 0.6 }),
    },
    { geo: merge(musket.stock), mat: std({ map: woodTex(11), roughness: 0.7 }) },
    { geo: merge(musket.barrel), mat: metal() },
    head(),
    hair(),
    face(),
  ];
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
      bar([s * 0.15, 1.02, 0.56], [s * 0.15, 0.52, 0.6], 0.078, 0.05, 6, true),
      at(sph(0.055, 5, 4), s * 0.15, 0.52, 0.6),
      bar([s * 0.15, 0.52, 0.6], [s * 0.15, 0.09, 0.62], 0.04, 0.037, 5, true),
      bar([s * 0.165, 1.08, -0.55], [s * 0.165, 0.58, -0.72], 0.105, 0.055, 6, true),
      at(sph(0.058, 5, 4), s * 0.165, 0.58, -0.72),
      bar([s * 0.165, 0.58, -0.72], [s * 0.165, 0.09, -0.64], 0.042, 0.038, 5, true),
    );
    // Hooves, and the ears.
    dark.push(at(cyl(0.045, 0.058, 0.1, 6), s * 0.15, 0.05, 0.62), at(cyl(0.047, 0.06, 0.1, 6), s * 0.165, 0.05, -0.64));
    coat.push(at(new THREE.ConeGeometry(0.03, 0.11, 4), s * 0.05, 1.92, 0.98, 0.15, 0, -s * 0.15));
    // Reins from the bit to the left hand; cheek straps of the bridle.
    tack.push(bar([s * 0.062, 1.56, 1.36], leftHand, 0.008, 0.008, 3), bar([s * 0.072, 1.56, 1.36], [s * 0.07, 1.86, 1.04], 0.01, 0.01, 3));
  }
  coat.push(
    at(sph(0.5, 10, 7), 0, 1.12, 0, 0, 0, 0, 0.6, 0.66, 1.45), // barrel
    at(sph(0.36, 8, 6), 0, 1.2, 0.55, 0, 0, 0, 0.85, 0.95, 0.8), // chest and shoulders
    at(sph(0.38, 8, 6), 0, 1.2, -0.55, 0, 0, 0, 0.88, 0.9, 0.85), // rump
    bar([0, 1.3, 0.64], [0, 1.78, 1.0], 0.2, 0.12, 7), // neck
    bar([0, 1.84, 1.02], [0, 1.52, 1.42], 0.1, 0.065, 6), // head
    at(sph(0.1, 6, 4), 0, 1.75, 1.09, 0, 0, 0, 0.72, 0.9, 1.0), // jowl
    at(sph(0.075, 6, 4), 0, 1.5, 1.43, 0, 0, 0, 0.9, 1, 1.1), // muzzle
  );
  dark.push(
    at(new THREE.BoxGeometry(0.05, 0.13, 0.58), 0, 1.68, 0.76, -0.9, 0, 0), // mane
    at(new THREE.BoxGeometry(0.04, 0.12, 0.08), 0, 1.86, 1.08, -0.4, 0, 0), // forelock
    bar([0, 1.33, -0.9], [0, 1.25, -1.04], 0.055, 0.05, 6), // dock
    bar([0, 1.26, -1.0], [0, 0.66, -1.2], 0.05, 0.1, 6), // tail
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
  bar([0, y - 0.15, -0.01], [0, y - 0.05, 0.0], 0.05, 0.046, 6, true),
  at(sph(0.098, 7, 5), 0, y, 0.0, 0, 0, 0, 0.9, 1.08, 1.0),
  at(sph(0.066, 5, 3), 0, y - 0.058, 0.035, 0, 0, 0, 0.92, 0.8, 1.0),
  at(new THREE.ConeGeometry(0.019, 0.045, 4), 0, y - 0.012, 0.1, Math.PI / 2, Math.PI / 4, 0),
  ...faceGeo(y, 0).skin,
];
// Hair, with curls at the temples on some (the romantic fashion), and per-rider facial hair.
const riderHair = (y, styles) => [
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
    body.push(bar(sh, elbows[k], 0.052, 0.046, 6, true), at(sph(0.046, 5, 4), ...elbows[k]), bar(elbows[k], hands[k], 0.044, 0.037, 6, true));
    skin.push(at(sph(1, 5, 3), ...hands[k], 0, 0, 0, 0.034, 0.045, 0.05));
    legs.push(bar([s * 0.1, 1.58, -0.02], [s * 0.25, 1.48, 0.3], 0.075, 0.062, 6));
    boots.push(bar([s * 0.25, 1.5, 0.3], [s * 0.26, 1.08, 0.2], 0.058, 0.05, 6), at(new THREE.BoxGeometry(0.09, 0.07, 0.22), s * 0.26, 1.06, 0.26));
  });
  // Short coat tails over the cantle.
  body.push(at(new THREE.BoxGeometry(0.28, 0.2, 0.04), 0, 1.5, -0.2, 0.5, 0, 0));
  return { body, legs, boots, skin };
}

// Horse and rider. tint: coat colour; tint2: the rider's uniform. hat: "shako" | "bicorne" | "tophat";
// lance: a lance (lancers), carried upright with its butt in the bucket by the right stirrup; Crowd
// action 5 lowers it to the charge, 3 thrusts with it. sabre: a sabre in its scabbard at the left
// hip; drawn: a sabre in the right hand (action 1 cuts with it). altSabre (lancers): riders with
// crowd.alt set hold a sabre in the lance hand instead of the lance. beards: facial-hair styles to
// pick from; hair(i, rand): hair colour.
// Part order: 0 horse (tint), 1 mane/tail/hooves, 2 rider's coat (tint2), 3 skin, 4 hat and boots,
// 5 steel, 6 tack; 7 saddle cloth (tint2), 8 hair and facial hair, 9 eyes and mouth.
export function riderParts({ hat = "shako", lance = false, sabre = true, drawn = false, altSabre = false, beards = null, hair = hairColor } = {}) {
  const HY = 2.14; // rider's skull centre
  const lh = [-0.12, 1.66, 0.34];
  const d = new THREE.Vector3(0.01, 1, 0.14).normalize();
  const B = new THREE.Vector3(0.33, 1.0, 0.24);
  const L = (t) => B.clone().addScaledVector(d, t).toArray();
  const rh = lance ? L(0.8) : drawn ? [0.26, 1.93, 0.24] : [0.13, 1.66, 0.34];
  const { coat, dark, tack } = horseGeo(lh);
  const rider = riderGeo([lh, rh], lance ? [0.3, 1.7, 0.08] : drawn ? [0.27, 1.8, 0.06] : null);
  const hatGeo =
    hat === "bicorne"
      ? // Worn crosswise ("en bataille"), as in the portraits of the period.
        [at(cyl(0.21, 0.21, 0.04, 8), 0, HY + 0.1, 0, 0, 0, 0, 1, 1, 0.38), at(sph(0.105, 8, 5), 0, HY + 0.11, 0, 0, 0, 0, 1.1, 1.4, 0.55)]
      : hat === "tophat"
        ? [at(cyl(0.09, 0.1, 0.2, 7), 0, HY + 0.17, -0.005), at(cyl(0.16, 0.16, 0.012, 8), 0, HY + 0.07, -0.005)]
        : [at(cyl(0.118, 0.104, 0.2, 7), 0, HY + 0.14, -0.005), at(new THREE.BoxGeometry(0.2, 0.015, 0.09), 0, HY + 0.05, 0.1, 0.25), at(sph(0.03, 5, 4), 0, HY + 0.27, 0.09, 0, 0, 0, 1, 1.8, 1)];
  const steel = [at(new THREE.BoxGeometry(0.01, 0.01, 0.01), 0, 1.1, 0)];
  // About 3.2 m with its point.
  if (lance) steel.push(...altWeapon([bar(L(0), L(3.0), 0.017, 0.014, 5), at(new THREE.ConeGeometry(0.024, 0.22, 4), ...L(3.1), Math.atan2(d.z, d.y), 0, 0)], false));
  if (drawn) steel.push(bar(rh, [0.32, 2.42, 0.78], 0.012, 0.004, 4));
  if (sabre) steel.push(bar([-0.2, 1.62, -0.04], [-0.3, 1.0, -0.38], 0.02, 0.016, 4));
  beards ??= hat === "shako" ? ["", "sideburns", "mutton", "moustache"] : ["", "", "sideburns", "mutton", "moustache"];
  return [
    { geo: merge(coat), mat: std({ map: horseCoatTex(), roughness: 0.6 }), tint: true },
    { geo: merge(dark), mat: std({ color: 0x15100c, roughness: 0.8 }) },
    { geo: merge([...rider.body, ...rider.legs]), mat: cloth(), tint2: true, rider: true },
    { geo: merge([...riderHead(HY), ...rider.skin]), mat: std({ color: 0xffffff, roughness: 0.7 }), skin: true, rider: true },
    { geo: merge([...hatGeo, ...rider.boots]), mat: std({ color: 0x15120e, roughness: 0.6 }), rider: true },
    { geo: merge(steel), mat: metal(), rider: true },
    { geo: merge(tack), mat: std({ color: 0x3a2314, roughness: 0.65, side: THREE.DoubleSide }) },
    { geo: merge(shabraque()), mat: cloth(), tint2: true },
    { geo: merge(riderHair(HY, beards)), mat: std({ color: 0xffffff, roughness: 0.9 }), color: hair, rider: true },
    { geo: merge(faceGeo(HY, 0).dark), mat: std({ color: 0x1c120d, roughness: 0.6 }), rider: true },
    // Part 10: the sabre of riders with crowd.alt (lancers with altSabre), held up in the lance hand.
    ...(lance && altSabre ? [{ geo: merge(altWeapon(swordGeo(rh, [0.05, 0.84, 0.36]))), mat: metal(), rider: true, bone: "rArmR" }] : []),
  ];
}

// Townsman: frock coat (tint) and trousers (tint2), top hat. poncho: true for a poncho and felt hat.
export function manParts({ poncho = false } = {}) {
  const body = poncho
    ? merge([at(cyl(0.13, 0.42, 0.62, 6), 0, 1.12, 0, 0, 0, 0, 1, 1, 0.75), at(cyl(0.09, 0.13, 0.06, 6), 0, 1.44, 0)])
    : merge([
        at(cyl(0.17, 0.19, 0.55, 6), 0, 1.17, 0),
        at(cyl(0.19, 0.25, 0.42, 6), 0, 0.75, -0.02, 0, 0, 0, 1, 1, 0.9),
        at(cyl(0.045, 0.05, 0.56, 5), -0.23, 1.08, 0, 0, 0, 0.1),
        at(cyl(0.045, 0.05, 0.56, 5), 0.23, 1.08, 0, 0, 0, -0.1),
      ]);
  const hat = poncho
    ? merge([at(cyl(0.1, 0.11, 0.1, 6), 0, 1.69, 0), at(cyl(0.24, 0.24, 0.015, 6), 0, 1.65, 0)])
    : merge([at(cyl(0.09, 0.1, 0.2, 6), 0, 1.75, 0), at(cyl(0.16, 0.16, 0.012, 6), 0, 1.65, 0)]);
  return [
    { geo: body, mat: cloth(), tint: true },
    { geo: merge([at(cyl(0.06, 0.055, 0.86, 5), -0.08, 0.45, 0), at(cyl(0.06, 0.055, 0.86, 5), 0.08, 0.45, 0)]), mat: cloth(), tint2: true },
    { geo: merge([hat, at(new THREE.BoxGeometry(0.1, 0.06, 0.22), -0.08, 0.03, 0.04), at(new THREE.BoxGeometry(0.1, 0.06, 0.22), 0.08, 0.03, 0.04)]), mat: std({ color: poncho ? 0x3e3226 : 0x15120f, roughness: 0.7 }) },
    { geo: merge([at(new THREE.BoxGeometry(0.16, 0.08, 0.04), 0, 1.43, 0.09)]), mat: std({ color: 0xf2efe6 }) },
    head(),
    hair(),
    face(),
  ];
}

// Woman: long full skirt (tint) and a shawl over the shoulders and head (tint2).
export function womanParts() {
  return [
    { geo: merge([at(cyl(0.15, 0.34, 0.95, 6), 0, 0.48, 0), at(cyl(0.13, 0.15, 0.4, 6), 0, 1.15, 0)]), mat: cloth(), tint: true },
    {
      geo: merge([at(cyl(0.12, 0.27, 0.42, 6), 0, 1.22, -0.01), at(sph(0.12, 6, 4), 0, 1.58, -0.02, 0, 0, 0, 1, 1.15, 1)]),
      mat: cloth(),
      tint2: true,
    },
    {
      geo: merge([at(cyl(0.045, 0.05, 0.1, 5), 0, 1.44, 0.02), at(sph(0.095, 6, 4), 0, 1.54, 0.03, 0, 0, 0, 1, 1.15, 1), ...faceGeo(1.54, 0.03, { r: [0.095, 0.109, 0.095], jaw: false, nose: true }).skin]),
      mat: std({ color: 0xffffff, roughness: 0.7 }),
      skin: true,
    },
    { geo: merge(faceGeo(1.54, 0.03, { r: [0.095, 0.109, 0.095], jaw: false }).dark), mat: std({ color: 0x1c120d, roughness: 0.6 }) },
  ];
}

// Common colour pickers.
export const hsl = (h, s, l) => new THREE.Color().setHSL(h, s, l);
export const pick = (r, list) => list[(r() * list.length) | 0];
export const civilianCoat = (i, r) => pick(r, [hsl(0.6, 0.25, 0.14 + r() * 0.08), hsl(0.07, 0.3, 0.16 + r() * 0.1), hsl(0.3, 0.12, 0.15 + r() * 0.06), hsl(0, 0, 0.1 + r() * 0.08)]);
export const civilianTrousers = (i, r) => pick(r, [hsl(0.1, 0.15, 0.7 + r() * 0.15), hsl(0.08, 0.2, 0.3 + r() * 0.15), hsl(0, 0, 0.12)]);
export const ponchoColor = (i, r) => pick(r, [hsl(0.0, 0.5, 0.3 + r() * 0.1), hsl(0.62, 0.35, 0.25 + r() * 0.1), hsl(0.08, 0.35, 0.3 + r() * 0.15), hsl(0.1, 0.1, 0.55 + r() * 0.2)]);
export const skirtColor = (i, r) => pick(r, [hsl(0.0, 0.5, 0.3 + r() * 0.1), hsl(0.62, 0.4, 0.25 + r() * 0.1), hsl(0.33, 0.3, 0.25 + r() * 0.1), hsl(0.1, 0.4, 0.35 + r() * 0.15), hsl(0.9, 0.35, 0.3 + r() * 0.1)]);
export const shawlColor = (i, r) => pick(r, [hsl(0.0, 0.0, 0.12 + r() * 0.1), hsl(0.6, 0.3, 0.2 + r() * 0.1), hsl(0.08, 0.3, 0.6 + r() * 0.2), hsl(0.0, 0.45, 0.3)]);
export const horseColor = (i, r) => hsl(0.06, 0.45 + r() * 0.2, [0.1, 0.16, 0.22, 0.3, 0.45, 0.7][(r() * 6) | 0]);

// ---- Town builder ------------------------------------------------------------
// Every house is built once into a few merged meshes (one per material). Each vertex remembers its
// lot; seat() moves every lot to the lowest ground under its footprint. Walls run 8 m below grade
// so steep streets never show a gap.

const FOUND = 8;

export class Town {
  constructor() {
    this.buf = {};
    this.lots = [];
  }

  lot(x, z, hw, hd, rot) {
    this.lots.push({ x, z, hw, hd, rot });
    return this.lots.length - 1;
  }

  // Append a (possibly indexed) geometry to material bucket `key`, in the frame of `lot`.
  add(key, geo, lot, color = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const b = (this.buf[key] ??= { pos: [], nor: [], uv: [], col: [], lot: [] });
    const p = g.attributes.position.array;
    const n = g.attributes.normal?.array;
    const uv = g.attributes.uv?.array;
    for (let i = 0; i < p.length / 3; i++) {
      b.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      if (n) b.nor.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
      else b.nor.push(0, 1, 0);
      b.uv.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0);
      b.col.push(...color);
      b.lot.push(lot);
    }
  }

  // Box with UVs in world units (texture repeats every uU x uV meters), bottom at y0, placed and rotated.
  box(key, lot, { x, z, w, d, y0 = -FOUND, h, rot = 0, uU = 4, uV = 3.8, color, vOff = 0 }) {
    const g = new THREE.BoxGeometry(w, h - y0, d);
    const uv = g.attributes.uv;
    // Faces: +x, -x, +y, -y, +z, -z; 4 vertices each.
    const dims = [[d, h - y0], [d, h - y0], [w, d], [w, d], [w, h - y0], [w, h - y0]];
    for (let f = 0; f < 6; f++)
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        const side = f !== 2 && f !== 3;
        uv.setXY(i, (uv.getX(i) * dims[f][0]) / uU, side ? (uv.getY(i) * dims[f][1] + y0 - vOff) / uV : (uv.getY(i) * dims[f][1]) / uU);
      }
    g.translate(0, (h + y0) / 2, 0);
    g.rotateY(rot);
    g.translate(x, 0, z);
    this.add(key, g, lot, color);
  }

  // Hip roof over a w x d rectangle at height h (eaves overhang o), ridge along the longer side.
  hipRoof(key, lot, { x, z, w, d, h, rot = 0, o = 0.7, pitch = 0.5, color }) {
    const W = w + 2 * o;
    const D = d + 2 * o;
    const swap = D > W;
    const L = swap ? D : W; // along ridge
    const S = swap ? W : D; // across
    const rise = (S / 2) * pitch;
    const r = (L - S) / 2;
    // In a frame with ridge along local x.
    const A = [-L / 2, 0, -S / 2], B = [L / 2, 0, -S / 2], C = [L / 2, 0, S / 2], Dd = [-L / 2, 0, S / 2];
    const R1 = [-r, rise, 0], R2 = [r, rise, 0];
    const faces = [[A, R1, R2, B], [C, R2, R1, Dd], [B, R2, C], [Dd, R1, A]];
    const pos = [];
    const uvs = [];
    const slope = Math.hypot(S / 2, rise);
    for (const f of faces) {
      // Planar UV: u along the eave, v up the slope (2 m per texture).
      const e0 = f[0];
      const e1 = f[f.length - 1];
      const ex = [e1[0] - e0[0], e1[2] - e0[2]];
      const el = Math.hypot(...ex);
      const ux = [ex[0] / el, ex[1] / el];
      const uvOf = (p) => [((p[0] - e0[0]) * ux[0] + (p[2] - e0[2]) * ux[1]) / 2, ((p[1] / rise) * slope) / 2];
      const tris = f.length === 4 ? [[f[0], f[3], f[2]], [f[0], f[2], f[1]]] : [[f[0], f[2], f[1]]];
      for (const t of tris)
        for (const p of t) {
          pos.push(p[0], p[1], p[2]);
          uvs.push(...uvOf(p));
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    // Make sure every face points outward/up.
    const n = g.attributes.normal;
    if (n.getY(0) < 0) {
      for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
      for (let i = 0; i < uvs.length; i += 6) for (let k = 0; k < 2; k++) [uvs[i + 2 + k], uvs[i + 4 + k]] = [uvs[i + 4 + k], uvs[i + 2 + k]];
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      g.computeVertexNormals();
    }
    if (swap) g.rotateY(Math.PI / 2);
    g.rotateY(rot);
    g.translate(x, h, z);
    this.add(key, g, lot, color);
  }

  // Any geometry, already in local lot-relative position.
  geo(key, lot, geo, color) {
    this.add(key, geo, lot, color);
  }

  // Build meshes. mats: { key: material }.
  finish(parent, mats) {
    this.meshes = {};
    for (const [key, b] of Object.entries(this.buf)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
      g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
      const mesh = new THREE.Mesh(g, mats[key]);
      mesh.userData.baseY = Float32Array.from(b.pos.filter((_, i) => i % 3 === 1));
      mesh.userData.lot = Int32Array.from(b.lot);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      parent.add(mesh);
      this.meshes[key] = mesh;
    }
    return this.meshes;
  }

  // Seat every lot on the lowest ground under its footprint (+ lift). Returns true when all known.
  seat(site, lift = 1.0) {
    let ok = true;
    const ys = this.lots.map((l) => {
      const c = Math.cos(l.rot);
      const s = Math.sin(l.rot);
      let m = Infinity;
      for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const lx = a * l.hw;
        const lz = b * l.hd;
        const y = site.groundAt(l.x + lx * c + lz * s, l.z - lx * s + lz * c);
        if (y == null) ok = false;
        else m = Math.min(m, y);
      }
      return m === Infinity ? 0 : m + lift;
    });
    for (const mesh of Object.values(this.meshes)) {
      const p = mesh.geometry.attributes.position;
      const { baseY, lot } = mesh.userData;
      for (let i = 0; i < p.count; i++) p.setY(i, baseY[i] + ys[lot[i]]);
      p.needsUpdate = true;
      mesh.geometry.computeBoundingSphere();
    }
    this.lotY = ys;
    return ok;
  }
}

export const townMaterials = () => {
  const tiles = tileTex();
  const facade = facadeTex(1);
  const rail = railTex();
  return {
    wall: new THREE.MeshStandardMaterial({ map: facade, vertexColors: true, roughness: 0.95 }),
    door: new THREE.MeshStandardMaterial({ map: facadeTex(2, { door: true }), vertexColors: true, roughness: 0.95 }),
    roof: new THREE.MeshStandardMaterial({ map: tiles, vertexColors: true, roughness: 0.85 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTex(3), vertexColors: true, roughness: 0.8 }),
    boards: new THREE.MeshStandardMaterial({ map: boardTex(), vertexColors: true, roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneTex(), vertexColors: true, roughness: 0.95 }),
    plain: new THREE.MeshStandardMaterial({ map: facadeTex(4, { blank: true, plinth: "#cfc8b8" }), vertexColors: true, roughness: 0.9 }),
    lime: new THREE.MeshStandardMaterial({ map: facadeTex(5, { blank: true }), vertexColors: true, roughness: 0.92 }),
    rail: new THREE.MeshStandardMaterial({ map: rail, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.8 }),
  };
};

// Pale limewash tints, with the odd ochre or blue house (estimate).
export const washColor = (r) =>
  r() < 0.7 ? [0.95 + r() * 0.05, 0.93 + r() * 0.05, 0.88 + r() * 0.06] : pick(r, [[0.95, 0.85, 0.65], [0.85, 0.88, 0.92], [0.93, 0.8, 0.7]]);
export const roofColor = (r) => {
  const k = 0.75 + r() * 0.3;
  return [k, k * (0.92 + r() * 0.1), k * (0.9 + r() * 0.1)];
};

// A colonial house: one or two storeys, hip roof of tile, an optional wooden balcony on the street side
// (local +z after rotation). frontZ is the side facing the street.
export function house(town, r, { x, z, w, d, rot, storeys = 1, balcony = false }) {
  const lot = town.lot(x, z, w / 2, d / 2, rot);
  const h = storeys === 2 ? 7.2 : 4.2 + r() * 0.6;
  const col = washColor(r);
  // Facade with a door on the street side: draw the front wall as a separate slab with the door texture.
  town.box("wall", lot, { x, z, w, d, h, rot, uV: storeys === 2 ? 3.6 : h, color: col });
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const fx = x + (d / 2 + 0.03) * s;
  const fz = z + (d / 2 + 0.03) * c;
  const dw = 4;
  town.box("door", lot, { x: fx + (r() - 0.5) * (w - dw) * c, z: fz - (r() - 0.5) * (w - dw) * s, w: dw, d: 0.06, y0: -0.6, vOff: 0, h: storeys === 2 ? 3.6 : h, uV: storeys === 2 ? 3.6 : h, rot, color: col });
  town.hipRoof("roof", lot, { x, z, w, d, h, rot, pitch: 0.55 + r() * 0.15, color: roofColor(r) });
  if (storeys === 2 && balcony) {
    const bw = Math.min(w - 1, 3 + r() * 6);
    const bx = x + (d / 2 + 0.55) * s;
    const bz = z + (d / 2 + 0.55) * c;
    town.box("wood", lot, { x: bx, z: bz, w: bw, d: 1.1, y0: 3.7, h: 3.85, rot, uU: 1, uV: 1 });
    town.box("rail", lot, { x: bx + 0.54 * s, z: bz + 0.54 * c, w: bw, d: 0.04, y0: 3.85, h: 4.85, rot, uU: 1.2, uV: 1, vOff: 3.85 });
    town.box("wood", lot, { x: bx, z: bz, w: bw + 0.3, d: 1.3, y0: 6.6, h: 6.7, rot, uU: 1, uV: 1 });
  }
  return { lot, h };
}

// A church: nave with a gable roof, a facade, towers with domed caps, optional dome over the crossing.
// The nave runs along local +z (the facade is at +z, toward the plaza).
export function church(town, { x, z, rot, len, wid, h, towers = 1, dome = false, color = [0.97, 0.95, 0.9] }) {
  const lot = town.lot(x, z, wid / 2 + 3, len / 2 + 3, rot);
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  town.box("lime", lot, { x, z, w: wid, d: len, h, rot, uU: 5, uV: h, color });
  // Gable roof: a hip roof with a very long ridge reads as a gable at this size.
  town.hipRoof("roof", lot, { x, z, w: wid, d: len, h, rot, pitch: 0.6, o: 0.5 });
  // Facade wall, higher than the nave.
  const [fx, fz] = P(0, len / 2 + 0.6);
  town.box("plain", lot, { x: fx, z: fz, w: wid + 2, d: 1.2, h: h + 6, rot, uU: 6, uV: h + 6, color });
  town.box("door", lot, { x: P(0, len / 2 + 1.25)[0], z: P(0, len / 2 + 1.25)[1], w: 5, d: 0.08, y0: -0.6, vOff: 0, h: 7, uV: 7, rot, color });
  const tw = 6.5;
  const tH = h + 16;
  const tPos = towers === 2 ? [-(wid / 2 + tw / 2 - 1), wid / 2 + tw / 2 - 1] : towers === 1 ? [wid / 2 + tw / 2 - 1] : [];
  for (const lx of tPos) {
    const [tx, tz] = P(lx, len / 2 - tw / 2 + 1.2);
    town.box("lime", lot, { x: tx, z: tz, w: tw, d: tw, h: tH, rot, uU: tw, uV: tH, color });
    // Belfry with arched openings (dark band) and a cap.
    town.box("plain", lot, { x: tx, z: tz, w: tw - 1.2, d: tw - 1.2, y0: tH, h: tH + 5, rot, color: [0.25, 0.22, 0.2] });
    town.box("plain", lot, { x: tx, z: tz, w: tw - 0.6, d: tw - 0.6, y0: tH + 4.4, h: tH + 5.2, rot, color });
    const capG = new THREE.SphereGeometry(tw / 2 - 0.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(tx, tH + 5.1, tz);
    town.geo("plain", lot, capG, color);
    town.geo("plain", lot, new THREE.CylinderGeometry(0.05, 0.12, 2.4, 5).translate(tx, tH + 5.1 + tw / 2 + 0.6, tz), [0.3, 0.3, 0.3]);
  }
  if (dome) {
    const [dx, dz] = P(0, -len / 4);
    town.geo("plain", lot, new THREE.CylinderGeometry(wid / 2.6, wid / 2.6, 5, 16).translate(dx, h + 2.5, dz), color);
    town.geo("roof", lot, new THREE.SphereGeometry(wid / 2.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(dx, h + 5, dz), [0.75, 0.85, 0.85]);
  }
  return lot;
}

// A long two-storey building with a ground-floor arcade (portal) on its front (+z) side.
export function arcade(town, { x, z, rot, len, dep, h = 8.5, color = [0.97, 0.96, 0.92], arches = true }) {
  const lot = town.lot(x, z, len / 2, dep / 2 + 3, rot);
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  town.box("wall", lot, { x, z, w: len, d: dep, h, rot, uV: h / 2, color });
  town.hipRoof("roof", lot, { x, z, w: len, d: dep + 3.5, h, rot, pitch: 0.45 });
  if (arches) {
    const n = Math.round(len / 4.5);
    for (let i = 0; i < n; i++) {
      const [px, pz] = P(-len / 2 + (i + 0.5) * (len / n), dep / 2 + 3);
      town.box("plain", lot, { x: px, z: pz, w: 0.8, d: 0.8, y0: -1, h: 4.2, rot, color });
    }
    const [bx, bz] = P(0, dep / 2 + 3);
    town.box("plain", lot, { x: bx, z: bz, w: len, d: 0.9, y0: 3.8, h: 4.6, rot, color });
    town.box("rail", lot, { x: bx, z: bz, w: len, d: 0.04, y0: 4.6, h: 5.6, rot, uU: 1.2, uV: 1, vOff: 4.6 });
  }
  return lot;
}

// ---- Flags -----------------------------------------------------------------
// Waving cloth on a pole. Each flag stands at a fixed point or follows a crowd member (a colour bearer).
export class Flags {
  constructor(site, parent) {
    this.site = site;
    this.items = [];
    this.group = new THREE.Group();
    parent.add(this.group);
    this.t = 0;
    site.onUpdate((dt) => this.update(dt));
  }
  add(tex, { x = 0, z = 0, pole = 3.2, w = 1.6, h = 1.05, follow = null, y = 0 } = {}) {
    const geo = new THREE.PlaneGeometry(w, h, 10, 4).translate(w / 2, 0, 0);
    const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 }));
    cloth.castShadow = true;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, pole, 5).translate(0, pole / 2, 0), new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.8 }));
    const g = new THREE.Group();
    cloth.position.y = pole - h / 2 - 0.05;
    g.add(stick, cloth);
    this.group.add(g);
    const base = Float32Array.from(geo.attributes.position.array);
    const item = { g, cloth, base, x, z, y, follow, w, phase: Math.random() * 6 };
    this.items.push(item);
    return item;
  }
  update(dt) {
    this.t += dt;
    for (const it of this.items) {
      let { x, z } = it;
      let vis = this.group.visible;
      if (it.follow) {
        const [c, i, dx = 0.3] = it.follow;
        // Beside the bearer's right hand: local -x (Crowd draws figures mirrored in x).
        x = c.x[i] - Math.cos(c.heading[i]) * dx;
        z = c.z[i] + Math.sin(c.heading[i]) * dx;
        vis = !!c.visible[i] && !c.fallen[i];
      }
      it.g.visible = vis;
      if (!vis) continue;
      it.g.position.set(x, (this.site.groundAt(x, z) ?? 0) + 1.2 + it.y, z);
      const p = it.cloth.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const bx = it.base[k * 3];
        const f = bx / it.w;
        p.setZ(k, Math.sin(this.t * 4 + it.phase - bx * 3) * 0.18 * f);
        p.setY(k, it.base[k * 3 + 1] - f * f * 0.12);
      }
      p.needsUpdate = true;
      it.cloth.geometry.computeVertexNormals();
      // Fly downwind.
      it.cloth.rotation.y = 0.6;
    }
  }
}

// ---- Smoke -----------------------------------------------------------------
// Musket and cannon smoke: grey-white puffs that swell, drift downwind and fade; a short flash.
export class Smoke {
  constructor(site, parent, { n = 400, wind = [1.2, -0.4] } = {}) {
    const tex = canvasTexture(64, 64, (g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grad.addColorStop(0, "rgba(235,232,225,0.9)");
      grad.addColorStop(0.55, "rgba(215,212,205,0.45)");
      grad.addColorStop(1, "rgba(200,198,192,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    });
    const flashTex = canvasTexture(32, 32, (g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grad.addColorStop(0, "rgba(255,230,160,1)");
      grad.addColorStop(1, "rgba(255,140,40,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    });
    this.group = new THREE.Group();
    parent.add(this.group);
    this.p = [];
    for (let i = 0; i < n; i++) {
      const s = billboard(tex, { opacity: 0 });
      s.visible = false;
      this.group.add(s);
      this.p.push({ s, life: 1, dur: 1, x: 0, y: 0, z: 0, size: 1 });
    }
    this.flashes = [];
    for (let i = 0; i < 60; i++) {
      const f = billboard(flashTex, { blending: THREE.AdditiveBlending });
      f.visible = false;
      this.group.add(f);
      this.flashes.push({ s: f, life: 1 });
    }
    this.k = 0;
    this.kf = 0;
    this.wind = wind;
    site.onUpdate((dt) => {
      faceCamera(site, this.group);
      for (const q of this.p) {
        if (q.life >= 1) continue;
        q.life += dt / q.dur;
        if (q.life >= 1) {
          q.s.visible = false;
          continue;
        }
        const L = q.life;
        q.s.position.set(q.x + this.wind[0] * L * q.dur, q.y + L * 3, q.z + this.wind[1] * L * q.dur);
        const sc = q.size * (0.6 + L * 2.2);
        q.s.scale.set(sc, sc, 1);
        q.s.material.opacity = 0.75 * Math.min(1, L * 8) * (1 - L);
      }
      for (const f of this.flashes) {
        if (f.life >= 1) continue;
        f.life += dt / 0.12;
        f.s.visible = f.life < 1;
      }
    });
  }
  puff(x, y, z, size = 1.6, dur = 6) {
    const q = this.p[this.k++ % this.p.length];
    Object.assign(q, { x, y, z, size, dur, life: 0 });
    q.s.visible = true;
    q.s.material.opacity = 0;
    q.s.position.set(x, y, z);
  }
  flash(x, y, z, size = 1.2) {
    const f = this.flashes[this.kf++ % this.flashes.length];
    f.life = 0;
    f.s.visible = true;
    f.s.position.set(x, y, z);
    f.s.scale.set(size, size, 1);
  }
  clear() {
    for (const q of this.p) {
      q.life = 1;
      q.s.visible = false;
    }
  }
}

// Line-segment rain around a moving center.
export function rain(site, parent, { n = 4000, r = 160, top = 70 } = {}) {
  const pos = new Float32Array(n * 6);
  const R = rng(77);
  const seeds = [];
  for (let i = 0; i < n; i++) seeds.push([(R() - 0.5) * 2 * r, R() * top, (R() - 0.5) * 2 * r]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xaab4c0, transparent: true, opacity: 0.35 }));
  lines.frustumCulled = false;
  parent.add(lines);
  const api = { lines, center: [0, 0], on: false };
  lines.visible = false;
  site.onUpdate((dt) => {
    lines.visible = api.on;
    if (!api.on) return;
    const gy = site.groundAt(api.center[0], api.center[1]) ?? 0;
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      s[1] -= dt * 9;
      if (s[1] < -10) s[1] += top;
      const x = api.center[0] + s[0];
      const z = api.center[1] + s[2];
      const y = gy + s[1];
      pos.set([x, y, z, x + 0.15, y + 1.1, z + 0.05], i * 6);
    }
    geo.attributes.position.needsUpdate = true;
  });
  return api;
}

// Warm window/torch glows for night scenes.
export function glows(site, parent, points, { color = "rgba(255,190,110,1)", size = 3 } = {}) {
  const tex = canvasTexture(64, 64, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, color);
    grad.addColorStop(0.3, color.replace(",1)", ",0.45)"));
    grad.addColorStop(1, color.replace(",1)", ",0)"));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const group = new THREE.Group();
  parent.add(group);
  const items = points.map(([x, z, y = 3, s = size]) => {
    const b = billboard(tex, { blending: THREE.AdditiveBlending });
    b.scale.set(s, s, 1);
    group.add(b);
    return { b, x, z, y, s, t: Math.random() * 9 };
  });
  site.onUpdate((dt) => {
    if (!group.visible) return;
    faceCamera(site, group);
    for (const it of items) {
      it.t += dt;
      const f = 0.9 + Math.sin(it.t * 7) * 0.06;
      it.b.position.set(it.x, (site.groundAt(it.x, it.z) ?? 0) + 1.2 + it.y, it.z);
      it.b.scale.set(it.s * f, it.s * f, 1);
    }
  });
  return group;
}

// Seat a crowd on the draped ground.
export const onGround = (site, extra = 1.2) => (x, z) => (site.groundAt(x, z) ?? 0) + extra;

// Build a site's scene only the first time it is shown, so the page does not hold every scene's
// geometry and textures on the GPU at once.
// story.js calls site.prebuild() for the next panels' sites while the reader is on the current
// one, so the build (textures, geometry) does not freeze the flight into the scene. Everything a
// build does with the terrain already copes with it not being loaded yet.
export function lazyBuild(site, build) {
  let built = false;
  const run = () => {
    if (built) return;
    built = true;
    build(site);
    if (site.altitude != null) site.onAltitude?.();
  };
  site.prebuild = run;
  site.onUpdate(run);
}

// keepDraped stops once every sample was available, but finer terrain tiles keep arriving after that
// and the real terrain can then poke through the period ground. Re-drape after each camera move
// (and a few times right after the site is built) while this site is in view.
export function keepRedraping(site, drape) {
  const near = () => {
    const c = site.map.getCenter();
    return Math.abs(c.lng - site.lngLat[0]) < 0.08 && Math.abs(c.lat - site.lngLat[1]) < 0.08 && site.map.getZoom() > 13;
  };
  const run = () => near() && site.altitude != null && drape();
  site.map.on("moveend", () => {
    setTimeout(run, 1500);
    setTimeout(run, 5000);
  });
  for (const s of [1, 3, 6, 10]) setTimeout(run, s * 1000);
}

// Drape the period ground using the highest terrain around each vertex (not just at it), so narrow
// bumps in the elevation data (often modern buildings) do not poke through between vertices.
export function maxDrape(site, ground, spacing, lift = 1.8) {
  const geo = ground.mesh.geometry;
  const h = spacing * 0.5;
  const offs = [[0, 0], [h, h], [-h, h], [h, -h], [-h, -h]];
  return () => {
    const pos = geo.attributes.position;
    let ok = true;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let m = -Infinity;
      for (const [dx, dz] of offs) {
        const y = site.groundAt(x + dx, z + dz);
        if (y == null) ok = false;
        else if (y > m) m = y;
      }
      pos.setY(i, (m === -Infinity ? 0 : m) + lift);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return ok;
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

// A big painted texture made on a background thread, so building a scene ahead of the reader never
// freezes the page. `draw(g, w, h)` must be self-contained: it may use rng() and the plain values
// passed in `consts` (it is sent to the worker as source text). Until the painting arrives the
// texture is a plain `base` colour. Browsers without OffscreenCanvas paint on the page as before.
export function workerTexture(w, h, draw, consts = {}, { base = [122, 124, 76] } = {}) {
  if (typeof OffscreenCanvas === "undefined" || typeof Worker === "undefined") return canvasTexture(w, h, draw);
  const half = innerWidth <= 640 && w * h > 1024 * 1024;
  // Raw pixels (not an ImageBitmap): handing them over costs nothing on the page.
  const t = new THREE.DataTexture(new Uint8Array([...base, 255]), 1, 1);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  const set = (data, width, height) => {
    // A new source, so three allocates a texture of the new size.
    t.source = new THREE.Source({ data, width, height });
    t.needsUpdate = true;
  };
  const src = `const rng = ${rng.toString()};
${Object.entries(consts).map(([k, v]) => `const ${k} = ${JSON.stringify(v)};`).join("\n")}
const draw = ${draw.toString()};
const c = new OffscreenCanvas(${w}, ${h});
draw(c.getContext("2d"), ${w}, ${h});
// Rows bottom-up (as WebGL uploads a canvas) and halved on phones, as canvasTexture does.
const ow = ${half ? w >> 1 : w}, oh = ${half ? h >> 1 : h};
const o = new OffscreenCanvas(ow, oh);
const og = o.getContext("2d", { willReadFrequently: true });
og.translate(0, oh);
og.scale(1, -1);
og.drawImage(c, 0, 0, ow, oh);
const px = og.getImageData(0, 0, ow, oh).data;
postMessage({ px, ow, oh }, [px.buffer]);`;
  const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
  const worker = new Worker(url);
  worker.onmessage = (e) => {
    worker.terminate();
    URL.revokeObjectURL(url);
    set(new Uint8Array(e.data.px.buffer), e.data.ow, e.data.oh);
  };
  worker.onerror = () => {
    worker.terminate();
    const img = canvasTexture(w, h, draw).image;
    const f = document.createElement("canvas");
    f.width = img.width;
    f.height = img.height;
    const fg = f.getContext("2d");
    fg.translate(0, f.height);
    fg.scale(1, -1);
    fg.drawImage(img, 0, 0);
    set(new Uint8Array(fg.getImageData(0, 0, f.width, f.height).data.buffer), f.width, f.height);
  };
  return t;
}
