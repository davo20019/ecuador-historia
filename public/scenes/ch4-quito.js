// Spanish Quito, 1534–1765, built over the Inca town under Pichincha.
// Street grid and landmark positions follow today's historic center (the colonial grid survives):
// Plaza Grande, San Francisco, the cathedral, La Compañía, La Merced, San Agustín, Santa Bárbara, etc.
// Juan y Ulloa (Relación histórica, 1748, written from their stay in 1736–1744): the four sides of the
// main square hold the cathedral, the bishop's palace, the town hall (cabildo) and the Audiencia
// palace, with a fountain in the middle; the city stands on ravines (quebradas) and "great part of the
// buildings stand upon arches"; only the four streets leaving the square are straight and broad;
// houses of adobe, "seldom without a balcony toward the street". Everything else is an estimate
// (see /capitulo-4/fuentes).
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped, smokeColumns, billboard, faceCamera } from "@scenes/engine";
import { Crowd, at, cyl, merge } from "@scenes/figures";
import {
  Batch, buildingMaterials, colonialHouse, church, aimSun, torches, treeMeshes, glowTex, stoneTex,
  indioKind, indiaKind, mestizoKind, caballeroKind, damaKind, frailKind, oidorKind, vecino16Kind, arcabuceroKind, soldado18Kind, mulaKind,
  matteGround, watchDrape,
} from "@scenes/ch4-kit";

// Center of Plaza Grande (Plaza Mayor).
export const ORIGIN = [-78.51208, -0.22008];

// The grid is turned about 32° from north. u runs along the streets toward azimuth 122° (ESE),
// v along azimuth 32° (NNE). Measured from today's streets (Chile, García Moreno, Venezuela).
const A1 = [0.848, 0.53];
const A2 = [0.53, -0.848];
export const W = (u, v) => [A1[0] * u + A2[0] * v, A1[1] * u + A2[1] * v];
// Where a few people stand talking in the "calle" close view (u, v).
export const CALLE_TALK = [-80, 201.2];
const YU = Math.atan2(A1[0], A1[1]); // facing +u
const YV = Math.atan2(A2[0], A2[1]); // facing +v
const BU = 92; // block pitch along u (m), measured on Plaza Grande
const BV = 80; // block pitch along v
const ST = 9; // street width (estimate)
// Grid coordinates of a world point (inverse of W).
const UV = (x, z) => [A1[0] * x + A1[1] * z, A2[0] * x + A2[1] * z];

// Landmarks: [u, v] from today's positions (OpenStreetMap).
const LM = {
  sanFrancisco: [-300, -226], // church; its plaza lies to the ESE
  sfPlaza: [-228, -226],
  compania: [-125, -172],
  cathedral: [0, -82],
  palace: [-92, 0],
  bishop: [0, 82],
  cabildo: [92, 0],
  merced: [-279, 85],
  sanAgustin: [175, 65],
  concepcion: [-60, 76],
  carmenBajo: [96, 252],
  santaCatalina: [242, -95],
  santaClara: [-291, -416],
  santoDomingo: [446, -236],
  santaBarbara: [20, 380],
  estanco: [-31, 318], // "en la plazuela de Santa Bárbara"; which house is not recorded
};
// Quebrada de Jerusalén (Ullaguanga-huayco), filled in the 20th century under today's Av. 24 de Mayo.
// West part follows the avenue; the eastern course is an estimate.
const RAVINE = [[-470, -585], [-390, -579], [-300, -574], [-179, -565], [10, -565], [150, -585], [300, -625]];

const SIZE = 2400;
// The period ground floats this far above the terrain: MapLibre's rendered terrain mesh is coarser
// than the elevation samples, so a smaller lift lets the modern imagery poke through on curved ground.
const LIFT = 9;

function distToRavine(u, v) {
  let best = 1e9;
  for (let i = 0; i < RAVINE.length - 1; i++) {
    const [a, b] = [RAVINE[i], RAVINE[i + 1]];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(u - a[0] - dx * t, v - a[1] - dy * t));
  }
  return best;
}

// Era extents (estimates): the 1530s–50s town around the two plazas; by the 1590s a few blocks more;
// by the 1740s the grid plus irregular barrios (Juan y Ulloa's plan shows the grid with irregular edges).
const ERA = {
  1550: { r: 250, thatch: 0.75, two: 0.05 },
  1592: { r: 430, thatch: 0.2, two: 0.35 },
  1740: { r: 660, thatch: 0.04, two: 0.55 },
};
function cityR(u, v) {
  return Math.hypot((u + 40) / 1.0, (v + 70) / 1.08);
}

// Cells reserved for plazas and convents. Value: what stands there.
function reserved(i, j) {
  const key = `${i},${j}`;
  return {
    "0,0": "plaza", "-1,0": "palace", "0,-1": "cathedral", "0,1": "bishop", "1,0": "cabildo",
    "-1,-2": "compania", "-3,1": "merced", "2,1": "sanAgustin", "-1,1": "concepcion", "1,3": "carmenBajo",
    "3,-1": "santaCatalina", "-3,-5": "santaClara", "5,-3": "santoDomingo", "0,4": "plazuela", "0,5": "santaBarbara",
  }[key];
}
const inSF = (u, v) => u > -390 && u < -195 && v > -300 && v < -150;

// ---- Ground ------------------------------------------------------------------

function groundTexture(era) {
  const C = 2048;
  const px = (x) => ((x + SIZE / 2) / SIZE) * C;
  return canvasTexture(C, C, (g) => {
    const r = rng(era);
    // Fields and pasture around the town (chacras, ejidos): irregular plots.
    g.fillStyle = "#6f7448";
    g.fillRect(0, 0, C, C);
    const pal = ["#7d7f4c", "#6a7040", "#8a8456", "#7a6c4a", "#5f6a3c", "#91865c", "#727a46"];
    for (let i = 0; i < 1800; i++) {
      g.save();
      g.translate(r() * C, r() * C);
      g.rotate(-0.56 + (r() - 0.5) * 0.4);
      g.fillStyle = pal[(r() * pal.length) | 0];
      g.globalAlpha = 0.75;
      g.fillRect(-15 - r() * 25, -10 - r() * 15, 30 + r() * 50, 20 + r() * 30);
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 40000; i++) {
      g.fillStyle = `rgba(40,45,20,${r() * 0.12})`;
      g.fillRect(r() * C, r() * C, 2, 2);
    }
    // Town ground: packed earth, blocks with gardens (huertas) inside.
    const R = ERA[era].r;
    const poly = (pts, fill, stroke, lw) => {
      g.beginPath();
      pts.forEach(([u, v], k) => {
        const [x, z] = W(u, v);
        k ? g.lineTo(px(x), px(z)) : g.moveTo(px(x), px(z));
      });
      g.closePath();
      if (fill) {
        g.fillStyle = fill;
        g.fill();
      }
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = lw;
        g.stroke();
      }
    };
    for (let i = -9; i <= 9; i++)
      for (let j = -10; j <= 9; j++) {
        const u = i * BU, v = j * BV;
        const d = cityR(u, v);
        if (d > R + 60) continue;
        const hu = BU / 2, hv = BV / 2;
        // Streets: earth, lighter and dusty.
        poly([[u - hu, v - hv], [u + hu, v - hv], [u + hu, v + hv], [u - hu, v + hv]], "#a48f70");
        const res = reserved(i, j);
        const ins = (BU - ST) / 2, insv = (BV - ST) / 2;
        const open = res === "plaza" || res === "plazuela";
        poly([[u - ins, v - insv], [u + ins, v - insv], [u + ins, v + insv], [u - ins, v + insv]], open ? "#a3896a" : "#857559");
        if (!open)
          for (let k = 0; k < 14; k++) {
            const a = (r() - 0.5) * ins * 1.4, b = (r() - 0.5) * insv * 1.4;
            poly([[u + a - 5, v + b - 4], [u + a + 5, v + b - 4], [u + a + 5, v + b + 4], [u + a - 5, v + b + 4]], r() < 0.45 ? "#5f6c3a" : r() < 0.7 ? "#7a6a4a" : "#93805e");
          }
      }
    // San Francisco plaza and atrium.
    poly([[-262, -282], [-196, -282], [-196, -170], [-262, -170]], "#a28c6c");
    // Wheel-less town: footpaths and the royal roads north (to Pasto) and south (to Latacunga).
    g.strokeStyle = "rgba(150,128,96,0.9)";
    g.lineWidth = (8 / SIZE) * C;
    for (const path of [[[0, 0], [0, 600], [40, 1100], [120, 1500]], [[-228, -226], [-200, -700], [-120, -1100], [-60, -1500]]]) {
      g.beginPath();
      path.forEach(([u, v], k) => {
        const [x, z] = W(u, v);
        k ? g.lineTo(px(x), px(z)) : g.moveTo(px(x), px(z));
      });
      g.stroke();
    }
    // Ravine rim: dark scrub (the opening itself is cut out of the ground mesh).
    g.strokeStyle = "#3e4a2a";
    g.lineWidth = (44 / SIZE) * C;
    g.lineJoin = g.lineCap = "round";
    g.beginPath();
    RAVINE.forEach(([u, v], k) => {
      const [x, z] = W(u, v);
      k ? g.lineTo(px(x), px(z)) : g.moveTo(px(x), px(z));
    });
    g.stroke();
    // Grain.
    for (let i = 0; i < 60000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "50,40,30" : "220,210,190"},${r() * 0.06})`;
      g.fillRect(r() * C, r() * C, 2, 2);
    }
  });
}

// Alpha for the ground: radial fade at the edge and a hole over the ravine (drawn separately below).
function groundAlpha() {
  const C = 1024;
  const px = (x) => ((x + SIZE / 2) / SIZE) * C;
  return canvasTexture(C, C, (g) => {
    const grad = g.createRadialGradient(C / 2, C / 2, C * 0.34, C / 2, C / 2, C * 0.5);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, C, C);
    g.strokeStyle = "#000";
    g.lineWidth = (26 / SIZE) * C;
    g.lineJoin = g.lineCap = "round";
    g.beginPath();
    RAVINE.forEach(([u, v], k) => {
      const [x, z] = W(u, v);
      k ? g.lineTo(px(x), px(z)) : g.moveTo(px(x), px(z));
    });
    g.stroke();
  }, { srgb: false });
}

// The ravine: the modern street is filled, so its depth cannot come from the terrain. It is drawn as
// a trench seen through a cut in the period ground, rendered before the rest without a depth test
// (only its far wall and floor face the camera). Depth 20 m and width 26 m are estimates.
function ravineMesh(site) {
  const wallTex = canvasTexture(1024, 512, (g, w, h) => {
    const r = rng(12);
    // Layers of volcanic ash and earth (cangahua), darker toward the bottom.
    for (let y = 0; y < h; y += 4) {
      const t = y / h;
      g.fillStyle = `hsl(${30 + Math.sin(y * 0.05) * 6}, ${18 + r() * 8}%, ${40 - t * 22 + Math.sin(y * 0.11) * 4}%)`;
      g.fillRect(0, y, w, 4);
    }
    for (let i = 0; i < 7000; i++) {
      const y = r() * h;
      g.fillStyle = `hsla(${25 + r() * 20}, ${10 + r() * 20}%, ${(45 - (y / h) * 25) * (0.7 + r() * 0.5)}%, 0.6)`;
      g.fillRect(r() * w, y, 3 + r() * 10, 2 + r() * 4);
    }
    // Scrub and grass hanging from the rim and on ledges.
    for (let i = 0; i < 4200; i++) {
      const y = Math.pow(r(), 2.2) * h * 0.85;
      g.fillStyle = `hsla(${80 + r() * 40}, ${30 + r() * 25}%, ${16 + r() * 22}%, 0.85)`;
      g.fillRect(r() * w, y, 3 + r() * 6, 3 + r() * 9);
    }
    // Stretches of stone arches and vaults carrying buildings over the ravine (Juan y Ulloa).
    for (let k = 0; k < 1; k++) {
      const x0 = 520 + r() * 100;
      g.fillStyle = "#7a766c";
      g.fillRect(x0, 0, 230, h * 0.86);
      g.fillStyle = "rgba(40,36,30,0.25)";
      for (let y = 0; y < h * 0.86; y += 14) g.fillRect(x0, y, 230, 2);
      g.fillStyle = "#15120f";
      for (let a = 0; a < 3; a++) {
        g.beginPath();
        g.moveTo(x0 + 14 + a * 72, h * 0.86);
        g.lineTo(x0 + 14 + a * 72, h * 0.45);
        g.arc(x0 + 44 + a * 72, h * 0.45, 30, Math.PI, 0);
        g.lineTo(x0 + 74 + a * 72, h * 0.86);
        g.fill();
      }
    }
    const grad = g.createLinearGradient(0, h * 0.5, 0, h);
    grad.addColorStop(0, "rgba(10,8,6,0)");
    grad.addColorStop(1, "rgba(10,8,6,0.55)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  // Texture v=1 at the rim (canvas top).
  wallTex.wrapT = THREE.ClampToEdgeWrapping;
  const floorTex = canvasTexture(256, 256, (g, w, h) => {
    const r = rng(13);
    g.fillStyle = "#3f4a2c";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) {
      g.fillStyle = `hsla(${70 + r() * 50}, ${25 + r() * 25}%, ${14 + r() * 22}%, 0.8)`;
      g.fillRect(r() * w, r() * h, 3 + r() * 5, 3 + r() * 5);
    }
    g.fillStyle = "rgba(90,110,120,0.8)";
    g.fillRect(w * 0.45, 0, w * 0.1, h);
  });
  const DEPTH = 20, HALF = 13, FLOOR = 4;
  const pos = [], uv = [], fpos = [], fuv = [];
  let run = 0;
  // Sample the path finely.
  const pts = [];
  for (let i = 0; i < RAVINE.length - 1; i++)
    for (let k = 0; k < 10; k++) {
      const t = k / 10;
      pts.push([RAVINE[i][0] + (RAVINE[i + 1][0] - RAVINE[i][0]) * t, RAVINE[i][1] + (RAVINE[i + 1][1] - RAVINE[i][1]) * t]);
    }
  pts.push(RAVINE[RAVINE.length - 1]);
  const W3 = pts.map(([u, v]) => W(u, v));
  const ys = [];
  const build = () => {
    pos.length = uv.length = fpos.length = fuv.length = 0;
    run = 0;
    let ok = true;
    for (let i = 0; i < W3.length - 1; i++) {
      const [ax, az] = W3[i], [bx, bz] = W3[i + 1];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      const nx = -dz / L, nz = dx / L;
      const ga = site.groundAt(ax, az), gb = site.groundAt(bx, bz);
      if (ga == null || gb == null) ok = false;
      const ya = (ga ?? 0) + LIFT, yb = (gb ?? 0) + LIFT;
      for (const s of [1, -1]) {
        const tA = [ax + nx * HALF * s, ya, az + nz * HALF * s], tB = [bx + nx * HALF * s, yb, bz + nz * HALF * s];
        const fA = [ax + nx * FLOOR * s, ya - DEPTH, az + nz * FLOOR * s], fB = [bx + nx * FLOOR * s, yb - DEPTH, bz + nz * FLOOR * s];
        // Inward-facing wall quads (both sides; back-face culling keeps only the far one).
        const quad = s > 0 ? [tA, fA, fB, tA, fB, tB] : [tA, tB, fB, tA, fB, fA];
        const q = s > 0 ? [[run, 1], [run, 0], [run + L, 0], [run, 1], [run + L, 0], [run + L, 1]] : [[run, 1], [run + L, 1], [run + L, 0], [run, 1], [run + L, 0], [run, 0]];
        for (const p of quad) pos.push(...p);
        for (const t of q) uv.push(t[0] / 70, t[1]);
      }
      const f = [[ax + nx * FLOOR, ya - DEPTH, az + nz * FLOOR], [ax - nx * FLOOR, ya - DEPTH, az - nz * FLOOR], [bx - nx * FLOOR, yb - DEPTH, bz - nz * FLOOR], [bx + nx * FLOOR, yb - DEPTH, bz + nz * FLOOR]];
      for (const k of [0, 2, 1, 0, 3, 2]) fpos.push(...f[k]);
      for (const k of [0, 2, 1, 0, 3, 2]) fuv.push(k === 0 || k === 3 ? 0 : 1, (run + (k >= 2 ? L : 0)) / 20);
      run += L;
    }
    return ok;
  };
  build();
  const mk = (p, u, map) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: 1, depthTest: false, side: THREE.DoubleSide }));
    m.renderOrder = -10;
    m.frustumCulled = false;
    return m;
  };
  const group = new THREE.Group();
  site.root.add(group);
  let walls = null, floor = null;
  return {
    group,
    drape() {
      const ok = build();
      if (walls) group.remove(walls, floor);
      walls = mk(pos, uv, wallTex);
      floor = mk(fpos, fuv, floorTex);
      floor.renderOrder = -11;
      group.add(floor, walls);
      return ok;
    },
  };
}

// ---- Buildings -----------------------------------------------------------------

const C = (h, s, l) => new THREE.Color().setHSL(h, s, l);

function houseColor(rand) {
  // Whitewash, some ochre and pale washes (estimate).
  const t = rand();
  return t < 0.7 ? C(0.1, 0.1, 0.9 + rand() * 0.06) : t < 0.88 ? C(0.11, 0.35, 0.8) : C(0.07, 0.25, 0.82);
}

// Houses of one era; landmarks per era.
function buildEra(site, era, mats, rand, parts) {
  const b = new Batch();
  const E = ERA[era];
  const gr = (x, z) => (site.groundAt(x, z) ?? 0) + LIFT;
  const patios = [];
  const roof = () => (rand() < E.thatch ? "thatch" : "teja");
  for (let i = -9; i <= 9; i++)
    for (let j = -10; j <= 9; j++) {
      const u0 = i * BU, v0 = j * BV;
      const d = cityR(u0, v0);
      if (d > E.r) continue;
      if (reserved(i, j)) continue;
      const edge = d > E.r - 120;
      // Lots front onto the two long sides of the block; outer blocks are patchy.
      const ins = (BU - ST) / 2, insv = (BV - ST) / 2;
      for (const side of [1, -1]) {
        let s = -ins;
        while (s < ins - 6) {
          const Wl = Math.min(ins - s, (era === 1550 ? 14 : 11) + rand() * 9);
          if (Wl < 7) break;
          const lu = u0 + s + Wl / 2;
          const lv = v0 + side * insv;
          s += Wl;
          if (inSF(lu, lv)) continue;
          if (Math.min(distToRavine(lu, lv), distToRavine(lu, lv - side * 17), distToRavine(lu, lv - side * insv), distToRavine(lu - Wl / 2, lv - side * 17), distToRavine(lu + Wl / 2, lv - side * 17)) < 22) continue;
          if (edge && rand() < 0.45) continue;
          if (era === 1550 && rand() < 0.35) continue;
          const [x, z] = W(lu, lv);
          const two = !edge && rand() < E.two;
          colonialHouse(b, {
            x, z, yaw: side > 0 ? YV : YV + Math.PI, W: Wl - 0.4, Dp: insv - 1,
            ground: gr, storeys: two ? 2 : 1, color: houseColor(rand), roof: roof(), sideRange: rand() < 0.5 ? 1 : -1, rand,
          });
          if (rand() < 0.35) {
            const [px, pz] = W(lu + (rand() - 0.5) * 4, lv - side * (insv * 0.55));
            patios.push([px, pz]);
          }
        }
      }
    }

  // ---- Landmarks ----
  const cell = (k) => {
    const [u, v] = LM[k];
    return W(u, v);
  };
  const wallW = C(0.1, 0.08, 0.92);
  // Plaza Mayor buildings. Two storeys with arcades on the plaza (estimate); the Audiencia palace
  // on the west side, the cathedral on the south, bishop's palace north, cabildo east (Juan y Ulloa).
  const civic = (k, yaw, len, h, arcade) => {
    const [x, z] = cell(k);
    // Fronts sit on the street line around the plaza (half a block in).
    const fy = yaw;
    const cy = Math.cos(fy), sy = Math.sin(fy);
    const P = (lx, lz) => [x + lx * cy + lz * sy, z - lx * sy + lz * cy];
    const inset = (k === "palace" || k === "cabildo" ? BU : BV) / 2 - ST / 2;
    const [fx, fz] = P(0, inset - 7);
    const base = Math.min(gr(...P(-len / 2, inset)), gr(...P(len / 2, inset)));
    b.box("plaster", { x: fx, y: base - 8, z: fz, w: len, h: h + 8, d: 14, yaw: fy, color: wallW, tv: 8, vOff: -8 });
    b.gable("teja", "plaster", { x: fx, y: base + h, z: fz, L: len, D: 14, yaw: fy, o: 0.9, color: C(0.04, 0.4, 0.5), endColor: wallW });
    if (arcade) {
      // Ground-floor arcade (portal) of stone piers and a gallery above.
      const n = Math.floor(len / 4.2);
      for (let a = 0; a <= n; a++) {
        const [ax, az] = P(-len / 2 + (a * len) / n, inset + 3.2);
        b.box("stoneLight", { x: ax, y: base - 2, z: az, w: 0.7, h: 6.2, d: 0.7, yaw: fy });
      }
      const [gx, gz] = P(0, inset + 1.6);
      b.box("stoneLight", { x: gx, y: base + 4.2, z: gz, w: len, h: 0.5, d: 3.9, yaw: fy });
      b.floor("paving", { x: gx, y: base + 0.06, z: gz, w: len, d: 3.6, yaw: fy, tu: 3, tv: 3 });
      b.gable("teja", null, { x: gx, y: base + h - 0.4, z: gz, L: len, D: 3.6, yaw: fy, rise: 0.6, o: 0.3, color: C(0.04, 0.4, 0.48) });
      for (let a = 0; a < n; a++) {
        const [ax, az] = P(-len / 2 + ((a + 0.5) * len) / n, inset + 0.04);
        b.quad(a % 3 === 1 ? "door" : "win", { x: ax, y: base + (a % 3 === 1 ? 0 : 1), z: az, w: a % 3 === 1 ? 2.2 : 1.1, h: a % 3 === 1 ? 3 : 1.5, yaw: fy });
        b.quad("shutter", { x: ax, y: base + 4.9, z: az, w: 1.1, h: 2.0, yaw: fy });
      }
    } else {
      for (let a = 0; a < Math.floor(len / 5); a++) {
        const [ax, az] = P(-len / 2 + (a + 0.5) * 5, inset + 0.04);
        b.quad("win", { x: ax, y: base + 1.1, z: az, w: 1.1, h: 1.5, yaw: fy });
        b.quad("shutter", { x: ax, y: base + 4.6, z: az, w: 1.1, h: 2.0, yaw: fy });
      }
      const [dx, dz] = P(0, inset + 0.05);
      b.quad("door", { x: dx, y: base, z: dz, w: 3, h: 4, yaw: fy });
    }
    // Back ranges around a courtyard.
    for (const [lx, lz, w, d2] of [[0, inset - 70 + 7, len, 12], [-len / 2 + 6, inset - 40, 12, 46], [len / 2 - 6, inset - 40, 12, 46]]) {
      if (k === "palace" || k === "cabildo") if (lz < -BU / 2 + 6) continue;
      const [bx, bz] = P(lx, Math.max(lz, -(k === "palace" || k === "cabildo" ? BU : BV) / 2 + 12));
      const bb = gr(bx, bz);
      b.box("plaster", { x: bx, y: bb - 8, z: bz, w, h: h - 1 + 8, d: d2, yaw: fy, color: wallW, tv: 8, vOff: -8 });
      b.gable("teja", "plaster", w > d2 ? { x: bx, y: bb + h - 1, z: bz, L: w, D: d2, yaw: fy, color: C(0.04, 0.4, 0.46), endColor: wallW } : { x: bx, y: bb + h - 1, z: bz, L: d2, D: w, yaw: fy + Math.PI / 2, color: C(0.04, 0.4, 0.46) });
    }
  };
  const early = era === 1550;
  civic("palace", YU, 80, early ? 4.2 : 8, !early);
  civic("bishop", YV + Math.PI, 72, early ? 4.2 : 8, !early);
  civic("cabildo", YU + Math.PI, 80, early ? 4.2 : 8, !early);

  // Cathedral: long side on the plaza (as today), with a raised atrium and steps (estimate of form).
  {
    const [x, z] = cell("cathedral");
    const yaw = YV; // long side faces the plaza (+v)
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const P = (lx, lz) => [x + lx * cy + lz * sy, z - lx * sy + lz * cy];
    const [nx, nz] = P(0, 10);
    const base = gr(nx, nz);
    if (early) {
      // The first church (iglesia mayor) of the 1530s–50s: adobe and thatch (estimate).
      b.box("plaster", { x: nx, y: base - 7, z: nz, w: 40, h: 13, d: 12, yaw, color: wallW, tv: 8, vOff: -7 });
      b.gable("thatch", "plaster", { x: nx, y: base + 6, z: nz, L: 40, D: 12, yaw, color: C(0.1, 0.3, 0.55), endColor: wallW });
    } else {
      b.box("plaster", { x: nx, y: base - 8, z: nz, w: 74, h: 22, d: 26, yaw, color: wallW, tv: 8, vOff: -8 });
      b.gable("teja", null, { x: nx, y: base + 14, z: nz, L: 74, D: 26, yaw, rise: 7, color: C(0.04, 0.42, 0.5) });
      const [ax, az] = P(0, 26);
      b.box("stoneLight", { x: ax, y: base - 6, z: az, w: 58, h: 8.2, d: 6, yaw });
      for (let s = 0; s < 4; s++) {
        const [sx, sz] = P(0, 29.5 + s * 0.6);
        b.box("stoneLight", { x: sx, y: base - 6, z: sz, w: 10, h: 8.2 - (s + 1) * 0.5, d: 0.6, yaw });
      }
      const [dx, dz] = P(0, 23.05);
      b.quad("door", { x: dx, y: base + 2.2, z: dz, w: 3.4, h: 5.2, yaw });
      for (const ox of [-24, -12, 12, 24]) {
        const [wx, wz] = P(ox, 23.05);
        b.quad("win", { x: wx, y: base + 9, z: wz, w: 1.6, h: 2.4, yaw });
      }
      // Bell tower at the west corner.
      const [tx, tz] = P(-40, 14);
      b.box("plaster", { x: tx, y: base - 8, z: tz, w: 8, h: 34, d: 8, yaw, color: wallW, vOff: -8 });
      b.pyramid("teja", { x: tx, y: base + 26, z: tz, w: 8.4, h: 5, yaw, color: C(0.04, 0.4, 0.5) });
      for (let k = 0; k < 4; k++) {
        const a = yaw + (k * Math.PI) / 2;
        b.quad("dark", { x: tx + Math.sin(a) * 4.03, y: base + 20, z: tz + Math.cos(a) * 4.03, w: 3.4, h: 3.6, yaw: a, color: C(0, 0, 0.08) });
      }
    }
  }

  // The fountain in the middle of the square (Juan y Ulloa: "an elegant fountain").
  if (era === 1740) {
    const g0 = gr(0, 0);
    b.geo("stoneLight", new THREE.CylinderGeometry(4.2, 4.4, 0.8, 16).translate(0, 0.4, 0), { x: 0, y: g0 - 0.3, z: 0 });
    b.geo("stoneLight", new THREE.CylinderGeometry(0.5, 0.7, 2.6, 8).translate(0, 1.3, 0), { x: 0, y: g0, z: 0 });
    b.geo("stoneLight", new THREE.CylinderGeometry(1.6, 0.6, 0.5, 12).translate(0, 0.25, 0), { x: 0, y: g0 + 2.1, z: 0 });
  }

  // Churches and convents (positions sourced; forms estimated). Founding before the era or not shown.
  const churches = [
    ["compania", 1605, { yaw: YV + Math.PI, L: 58, W: 26, H: 17, towers: 0, dome: true, front: "stone" }],
    ["merced", 1540, { yaw: YU, L: 56, W: 22, H: 15, towers: 1, towerH: 30, dome: true }],
    ["sanAgustin", 1573, { yaw: YV + Math.PI, L: 54, W: 20, H: 14, towers: 1, towerH: 27 }],
    ["concepcion", 1577, { yaw: YU, L: 40, W: 14, H: 12, towers: 0 }],
    ["carmenBajo", 1669, { yaw: YV + Math.PI, L: 36, W: 13, H: 11, towers: 0 }],
    ["santaCatalina", 1592, { yaw: YU + Math.PI, L: 40, W: 14, H: 12, towers: 1, towerH: 20 }],
    ["santaClara", 1596, { yaw: YV, L: 40, W: 14, H: 12, towers: 1, towerH: 20 }],
    ["santoDomingo", 1581, { yaw: YU + Math.PI, L: 62, W: 24, H: 16, towers: 1, towerH: 30 }],
    ["santaBarbara", 1560, { yaw: YV + Math.PI, L: 34, W: 12, H: 10, towers: 1, towerH: 18, front: "plaster" }],
  ];
  for (const [k, year, o] of churches) {
    if (year > era) continue;
    const [u, v] = LM[k];
    // Place the church front on the block's street line, with a cloister behind it.
    const [x, z] = W(u, v);
    const base = gr(x, z);
    church(b, { x, z, base, rand, ...o });
    if (!early && k !== "santaBarbara") {
      const cy2 = Math.cos(o.yaw), sy2 = Math.sin(o.yaw);
      const P = (lx, lz) => [x + lx * cy2 + lz * sy2, z - lx * sy2 + lz * cy2];
      const side = o.W / 2 + 18;
      for (const [lx, lz, w, d2, yr] of [[side, -6, 30, 9, 0], [side, -o.L + 8, 30, 9, 0], [side + 10.5, -o.L / 2 - 1, 9, o.L - 23, 1]]) {
        const [cx, cz] = P(lx, lz);
        const cb = gr(cx, cz);
        b.box("plaster", { x: cx, y: cb - 8, z: cz, w, h: 15, d: d2, yaw: o.yaw, color: wallW, tv: 8, vOff: -8 });
        b.gable("teja", "plaster", yr ? { x: cx, y: cb + 7, z: cz, L: d2, D: w, yaw: o.yaw + Math.PI / 2, color: C(0.04, 0.38, 0.5) } : { x: cx, y: cb + 7, z: cz, L: w, D: d2, yaw: o.yaw, color: C(0.04, 0.38, 0.5), endColor: wallW });
      }
      const [cx, cz] = P(side - 3, -o.L / 2);
      b.floor("patio", { x: cx, y: gr(cx, cz) + 0.08, z: cz, w: 24, d: o.L - 24, yaw: o.yaw });
      patios.push([cx, cz]);
    }
  }

  // The estanco house on the west side of the plazuela of Santa Bárbara (which house it was: estimate).
  if (era === 1740) {
    const [x, z] = W(-22, 318);
    colonialHouse(b, { x, z, yaw: YU, W: 18, Dp: 18, ground: gr, storeys: 2, color: C(0.1, 0.1, 0.9), roof: "teja", sideRange: 1, rand });
  }

  // Stone bridges where the streets cross the ravine (Juan y Ulloa: buildings and streets on arches).
  // Arch size and form are estimates.
  {
    const shape = new THREE.Shape([new THREE.Vector2(-18, -22), new THREE.Vector2(18, -22), new THREE.Vector2(18, 0.6), new THREE.Vector2(-18, 0.6)]);
    const hole = new THREE.Path();
    hole.moveTo(-8, -22);
    hole.lineTo(8, -22);
    hole.lineTo(8, -10);
    hole.absarc(0, -10, 8, 0, Math.PI, false);
    hole.lineTo(-8, -22);
    shape.holes.push(hole);
    const bgeo = new THREE.ExtrudeGeometry(shape, { depth: 7, bevelEnabled: false }).translate(0, 0, -3.5);
    const uv = bgeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
    for (let k = -6; k <= 4; k++) {
      const u = BU / 2 + k * BU;
      if (u < RAVINE[0][0] + 20 || u > RAVINE[RAVINE.length - 1][0] - 20) continue;
      if (cityR(u, -575) > E.r + 60) continue;
      // Ravine centerline v at this u.
      let v = -570;
      for (let i = 0; i < RAVINE.length - 1; i++)
        if (u >= RAVINE[i][0] && u <= RAVINE[i + 1][0]) v = RAVINE[i][1] + ((u - RAVINE[i][0]) / (RAVINE[i + 1][0] - RAVINE[i][0])) * (RAVINE[i + 1][1] - RAVINE[i][1]);
      const [x, z] = W(u, v);
      const [x1, z1] = W(u, v - 20), [x2, z2] = W(u, v + 20);
      const top = (gr(x1, z1) + gr(x2, z2)) / 2;
      b.geo("stone", bgeo.clone(), { x, y: top - 0.4, z, yaw: YU });
      b.floor("paving", { x, y: top + 0.25, z, w: 36, d: 6.6, yaw: YU, tu: 3, tv: 3 });
    }
  }

  // Market stalls in San Francisco plaza (the indigenous market, tianguez; layout estimated).
  if (era === 1740) {
    for (let k = 0; k < 46; k++) {
      const [x, z] = W(-240 + (rand() - 0.5) * 40, -226 + (rand() - 0.5) * 90);
      const g0 = gr(x, z);
      const yaw = YU + (rand() - 0.5) * 0.3;
      // Awning of matting on four poles over a low table of goods.
      for (const [px, pz] of [[-1.2, -1], [1.2, -1], [-1.2, 1], [1.2, 1]]) {
        const cx = x + px * Math.cos(yaw) + pz * Math.sin(yaw), cz = z - px * Math.sin(yaw) + pz * Math.cos(yaw);
        b.box("wood", { x: cx, y: g0, z: cz, w: 0.09, h: 2.1, d: 0.09, yaw, tu: 2, tv: 2 });
      }
      b.gable("thatch", null, { x, y: g0 + 2.1, z, L: 2.8, D: 2.4, yaw, rise: 0.35, o: 0.15, color: C(0.11, 0.3, 0.75 + rand() * 0.2) });
      b.box("wood", { x, y: g0, z, w: 1.8, h: 0.6, d: 0.9, yaw, tu: 2, tv: 2 });
      b.floor("patio", { x, y: g0 + 0.62, z, w: 1.7, d: 0.8, yaw, color: [C(0.08, 0.6, 0.45), C(0.25, 0.5, 0.4), C(0.12, 0.7, 0.55), C(0.0, 0.5, 0.45)][(rand() * 4) | 0] });
    }
  }
  parts.patios = patios;
  return b;
}

// San Francisco: church, atrium and convent. Begun in the 1530s–50s; the traditional completion date
// of the church (1581, Ortigueira) is disputed by Webster (2012). Towers fell in the 1868 earthquake,
// so their height here is an estimate. Built as walls (not a solid box) so the roof can come off for
// the cutaway of the interior.
function sanFrancisco(site, mats, stage) {
  const b = new Batch();
  const roofB = new Batch();
  const inB = new Batch();
  const gr = (x, z) => (site.groundAt(x, z) ?? 0) + LIFT;
  const yaw = YU; // front faces ESE onto its plaza
  const [x0, z0] = W(-268, -226); // middle of the front
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const P = (lx, lz) => [x0 + lx * cy + lz * sy, z0 - lx * sy + lz * cy];
  const L = 64, WD = 30, H = 17, T = 1.6;
  const base = gr(...P(0, -L / 2)) + 1.8;
  const wallCol = C(0.1, 0.08, 0.93);
  const built = stage === "building" ? 0.45 : 1;
  const Hb = H * built;
  // Nave walls.
  // The SSW side wall and its buttresses go with the roof, so the cutaway opens the nave to the camera.
  const cutB = stage === "building" ? b : roofB;
  for (const [lx, lz, w, d] of [[-WD / 2, -L / 2, T, L], [WD / 2, -L / 2, T, L], [0, -L + T / 2, WD, T]]) {
    const [x, z] = P(lx, lz);
    (lx < 0 ? cutB : b).box("plaster", { x, y: base - 10, z, w, h: Hb + 10, d, yaw, color: wallCol, tv: 8, vOff: -10 });
  }
  // Buttresses.
  for (let i = 1; i < 7; i++)
    for (const s of [-1, 1]) {
      const [x, z] = P(s * (WD / 2 + 1.2), -i * 9);
      (s < 0 ? cutB : b).box("stone", { x, y: base - 10, z, w: 1.8, h: Hb * 0.85 + 10, d: 2, yaw });
    }
  // Stone front with portal and two towers.
  const [fx, fz] = P(0, 0);
  b.box("stoneLight", { x: fx, y: base - 10, z: fz, w: WD + 2, h: (H + 6) * built + 10, d: 2.2, yaw, vOff: -10 });
  if (built === 1) {
    const [dx, dz] = P(0, 1.15);
    b.quad("door", { x: dx, y: base, z: dz, w: 4.2, h: 7, yaw });
    b.quad("win", { x: dx, y: base + 11, z: dz, w: 3, h: 3.6, yaw });
    // Pilasters on the front.
    for (const ox of [-8, -4, 4, 8]) {
      const [px, pz] = P(ox, 1.3);
      b.box("stone", { x: px, y: base, z: pz, w: 0.9, h: 15, d: 0.5, yaw });
    }
    for (const s of [-1, 1]) {
      const [tx, tz] = P(s * (WD / 2 + 4.6), -3.4);
      const TH = 34;
      b.box("stoneLight", { x: tx, y: base - 10, z: tz, w: 9, h: TH + 10, d: 9, yaw, vOff: -10 });
      for (let k = 0; k < 4; k++) {
        const a = yaw + (k * Math.PI) / 2;
        b.quad("dark", { x: tx + Math.sin(a) * 4.53, y: base + TH - 7, z: tz + Math.cos(a) * 4.53, w: 3.6, h: 4.6, yaw: a, color: C(0, 0, 0.07) });
      }
      b.box("stoneLight", { x: tx, y: base + TH, z: tz, w: 9.8, h: 0.8, d: 9.8, yaw });
      b.pyramid("teja", { x: tx, y: base + TH + 0.8, z: tz, w: 8.6, h: 6, yaw, color: C(0.04, 0.35, 0.5) });
    }
    // Side chapels on the atrium (Cantuña to one side, San Buenaventura to the other).
    for (const s of [-1, 1]) {
      const [cx, cz] = P(s * 34, -12);
      b.box("plaster", { x: cx, y: base - 10, z: cz, w: 14, h: 22, d: 24, yaw, color: wallCol, tv: 8, vOff: -10 });
      b.gable("teja", "plaster", { x: cx, y: base + 12, z: cz, L: 24, D: 14, yaw: yaw + Math.PI / 2, color: C(0.04, 0.38, 0.5) });
      const [dx2, dz2] = P(s * 34, 0.05);
      b.quad("door", { x: dx2, y: base, z: dz2, w: 2.4, h: 4, yaw });
    }
    // Roof (removable).
    const [rx, rz] = P(0, -L / 2);
    roofB.gable("teja", null, { x: rx, y: base + H, z: rz, L, D: WD + T, yaw: yaw + Math.PI / 2, rise: 7, o: 0.8, color: C(0.04, 0.4, 0.5) });
    // Convent: the main cloister beside the church (two-storey ranges around a large patio).
    for (const [lx, lz, w, d] of [[WD / 2 + 30, -2, 50, 10], [WD / 2 + 30, -60, 50, 10], [WD / 2 + 50, -31, 10, 48], [WD / 2 + 10, -31, 10, 48]]) {
      const [cx, cz] = P(lx, lz);
      const cb = gr(cx, cz);
      b.box("plaster", { x: cx, y: cb - 10, z: cz, w, h: 19, d, yaw, color: wallCol, tv: 8, vOff: -10 });
      b.gable("teja", "plaster", w > d ? { x: cx, y: cb + 9, z: cz, L: w, D: d, yaw, color: C(0.04, 0.38, 0.5), endColor: wallCol } : { x: cx, y: cb + 9, z: cz, L: d, D: w, yaw: yaw + Math.PI / 2, color: C(0.04, 0.38, 0.5) });
    }
    const [px, pz] = P(WD / 2 + 30, -31);
    b.floor("patio", { x: px, y: gr(px, pz) + 0.1, z: pz, w: 30, d: 48, yaw });
    // Atrium: a raised stone platform across the front with a stair down to the plaza (estimate).
    const [ax, az] = P(0, 8);
    b.box("stone", { x: ax, y: base - 10, z: az, w: 108, h: 10, d: 14, yaw });
    b.floor("paving", { x: ax, y: base + 0.02, z: az, w: 108, d: 14, yaw, tu: 3, tv: 3 });
    for (let s = 0; s < 6; s++) {
      const r = 6 + s * 1.1;
      const g = new THREE.CylinderGeometry(r, r, 1.8 - s * 0.3, 24, 1, false, -Math.PI / 2, Math.PI).translate(0, (1.8 - s * 0.3) / 2, 0);
      const [sx, sz] = P(0, 15);
      b.geo("stoneLight", g, { x: sx, y: base - 1.8, z: sz, yaw });
    }
    // Stub of the removed wall (1 m high) so the cut reads as a section.
    {
      const [x, z] = P(-WD / 2, -L / 2);
      inB.box("plaster", { x, y: base - 10, z, w: T, h: 11, d: L, yaw, color: wallCol, tv: 8, vOff: -10 });
    }
    // Interior: floor, two arcades of piers, gilded altarpiece at the head (west end) and side altars.
    const [ix, iz] = P(0, -L / 2);
    inB.floor("paving", { x: ix, y: base + 0.05, z: iz, w: WD - T, d: L - 2, yaw, tu: 2, tv: 2, color: C(0.08, 0.2, 0.7) });
    for (let i = 1; i < 9; i++)
      for (const s of [-1, 1]) {
        const [cx, cz] = P(s * 5.2, -i * 6.8);
        inB.box("plaster", { x: cx, y: base, z: cz, w: 1.4, h: H - 2, d: 1.4, yaw, color: C(0.1, 0.1, 0.85), tv: 8 });
        inB.box("gold", { x: cx, y: base + H - 4, z: cz, w: 1.6, h: 1.2, d: 1.6, yaw });
      }
    // Retablo mayor: gilded carved wood, tiers of niches (form estimated).
    const [gx, gz] = P(0, -L + 2.2);
    inB.box("gold", { x: gx, y: base, z: gz, w: 11, h: 14, d: 1.4, yaw, tu: 2, tv: 2 });
    for (let k = 0; k < 3; k++) {
      const [nx, nz] = P(-3.5 + k * 3.5, -L + 2.95);
      inB.quad("dark", { x: nx, y: base + 4.2, z: nz, w: 1.8, h: 2.8, yaw, color: C(0.0, 0.5, 0.12) });
      inB.quad("dark", { x: nx, y: base + 8.6, z: nz, w: 1.6, h: 2.4, yaw, color: C(0.0, 0.5, 0.12) });
    }
    // Side altars along the walls.
    for (let i = 1; i < 6; i++)
      for (const s of [-1, 1]) {
        const [ax2, az2] = P(s * (WD / 2 - 1.4), -8 - i * 9);
        inB.box("gold", { x: ax2, y: base, z: az2, w: 1.0, h: 7, d: 4.4, yaw, tu: 2, tv: 2 });
      }
  } else {
    // Under construction: scaffolding poles along the walls (estimate).
    for (let i = 0; i < 18; i++)
      for (const s of [-1, 1]) {
        const [px, pz] = P(s * (WD / 2 + 2.2), -2 - i * 3.6);
        b.box("wood", { x: px, y: base - 1, z: pz, w: 0.18, h: Hb + 4, d: 0.18, yaw, tu: 2, tv: 2 });
      }
    for (let k = 0; k < 3; k++)
      for (const s of [-1, 1]) {
        const [px, pz] = P(s * (WD / 2 + 2.2), -L / 2);
        b.box("wood", { x: px, y: base + 2 + k * 2.6, z: pz, w: 0.9, h: 0.12, d: L, yaw, tu: 2, tv: 2 });
      }
    // Stone and adobe piles in front.
    for (let k = 0; k < 10; k++) {
      const [px, pz] = P(-20 + k * 4.5, 14 + (k % 3) * 3);
      b.box(k % 2 ? "stone" : "plaster", { x: px, y: gr(px, pz) - 0.2, z: pz, w: 2.4, h: 1.2, d: 1.6, yaw, color: C(0.08, 0.3, 0.6) });
    }
  }
  return { b, roofB, inB, front: P(0, 16), altar: P(0, -L + 4), nave: P(0, -L / 2), base, yaw, P };
}

// ---- People ----------------------------------------------------------------

const cloth = {
  dark: (i, r) => C(0.08, 0.15, 0.07 + r() * 0.08),
  ponchoQ: (i, r) => [C(0.0, 0.55, 0.32), C(0.6, 0.35, 0.3), C(0.08, 0.3, 0.42), C(0.1, 0.12, 0.6), C(0.02, 0.4, 0.22)][(r() * 5) | 0].offsetHSL(0, 0, (r() - 0.5) * 0.06),
  anaco: (i, r) => C(0.62, 0.25 + r() * 0.15, 0.1 + r() * 0.08),
  lliclla: (i, r) => [C(0.98, 0.55, 0.35), C(0.08, 0.5, 0.45), C(0.55, 0.3, 0.4), C(0.3, 0.3, 0.32), C(0.12, 0.6, 0.55)][(r() * 5) | 0],
  blue: (i, r) => C(0.61, 0.45 + r() * 0.15, 0.2 + r() * 0.1),
  coat: (i, r) => [C(0.0, 0.5, 0.22), C(0.08, 0.3, 0.16), C(0.6, 0.3, 0.16), C(0.3, 0.2, 0.15), C(0, 0, 0.08)][(r() * 5) | 0],
  skirt: (i, r) => [C(0.0, 0.5, 0.3), C(0.6, 0.4, 0.28), C(0.12, 0.5, 0.35), C(0.85, 0.3, 0.3), C(0.08, 0.2, 0.2)][(r() * 5) | 0],
  franciscan: (i, r) => C(0.6, 0.12, 0.32 + r() * 0.05), // grey-blue (estimate)
  mule: (i, r) => C(0.07, 0.35 + r() * 0.2, [0.12, 0.2, 0.28, 0.36][(r() * 4) | 0]),
  bales: (i, r) => C(0.1, 0.3, 0.45 + r() * 0.2),
  doublet: (i, r) => C(0.05 + r() * 0.08, 0.2 + r() * 0.3, 0.14 + r() * 0.16),
};

export function ch4QuitoLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch4-quito",
    lngLat: ORIGIN,
    minZoom: 13,
    build(site) {
      const rand = rng(1563);
      api.site = site;
      const { sun, hemi } = addSun(site, { azimuth: 80, elevation: 38, color: 0xfff2e0, intensity: 2.4, range: 420 });
      api.sun = sun;
      api.hemi = hemi;
      api.mats = buildingMaterials();
      api.tex = { 1740: groundTexture(1740) };
      const ground = drapedGround(site, SIZE, api.tex[1740], { segments: 200, lift: LIFT });
      Object.assign(ground.mesh.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      ground.mesh.material.alphaMap = groundAlpha();
      ground.mesh.material.alphaTest = 0.02;
      ground.mesh.material.needsUpdate = true;
      matteGround(ground);
      api.ground = ground;
      api.ravine = ravineMesh(site);
      api.eras = {};
      api.dirty = true;

      // Trees in patios and huertas, and scrub along the ravine (capulí, aliso, molle; estimate).
      api.trees = treeMeshes(site.root, 700, { seed: 4 });

      // Fire and smoke for the estanco; torches set up per phase.
      const [ex, ez] = W(...LM.estanco);
      api.fire = smokeColumns(site, [[ex, ez], [ex + 6, ez - 4], [ex - 5, ez + 3]], { fire: true, height: 110 });
      api.fire.visible = false;
      api.fire.position.y = LIFT + 4; // smokeColumns seats on the bare terrain; lift to the roofline
      api.glows = new THREE.Group();
      site.root.add(api.glows);
      const gt = glowTex();
      api.fireLight = new THREE.PointLight(0xff8a3a, 0, 160, 1.4);
      site.root.add(api.fireLight);
      api.fountainGlow = gt;
      // Flames on the burning estanco (billboards).
      api.flames = [];
      for (let k = 0; k < 7; k++) {
        const fl = billboard(gt, { blending: THREE.AdditiveBlending });
        fl.visible = false;
        api.glows.add(fl);
        api.flames.push({ fl, t: k * 1.7 });
      }
      // Warm light from torches over the crowds at night.
      api.crowdLights = [0, 1, 2, 3].map(() => {
        const l = new THREE.PointLight(0xffa050, 0, 90, 1.3);
        site.root.add(l);
        return l;
      });

      // People.
      const gr = (x, z) => (site.groundAt(x, z) ?? 0) + LIFT;
      api.gr = gr;
      const mk = (kind, n, o) => {
        const c = new Crowd(site.root, kind, n, { seed: 100 + Object.keys(api.crowds ?? {}).length, ...o });
        c.ground = gr;
        return c;
      };
      api.crowds = {};
      const K = api.crowds;
      K.indio = mk(indioKind(), 320, { tint: cloth.dark, tint2: cloth.ponchoQ });
      K.indioH = mk(indioKind({ hat: true }), 180, { tint: cloth.dark, tint2: cloth.ponchoQ });
      K.india = mk(indiaKind(), 260, { tint: cloth.anaco, tint2: cloth.lliclla });
      K.indiaL = mk(indiaKind({ load: true }), 160, { tint: cloth.anaco, tint2: cloth.lliclla });
      K.mestizo = mk(mestizoKind(), 280, { tint: cloth.blue });
      K.caballero = mk(caballeroKind(), 110, { tint: cloth.coat });
      K.caballeroC = mk(caballeroKind({ cape: true }), 70, { tint: cloth.coat });
      K.dama = mk(damaKind(), 120, { tint: cloth.skirt });
      K.fraile = mk(frailKind(), 50, { tint: cloth.franciscan });
      K.mula = mk(mulaKind(), 60, { tint: cloth.mule, tint2: cloth.bales, gait: 9 });
      K.vecino = mk(vecino16Kind(), 90, { tint: cloth.doublet });
      K.arcabucero = mk(arcabuceroKind(), 40, { tint: cloth.doublet });
      K.oidor = mk(oidorKind(), 6, {});
      K.soldado = mk(soldado18Kind(), 60, {});
      K.fallen = mk(mestizoKind(), 8, { tint: cloth.blue });
      api.allCrowds = Object.values(K);
      api.torches = [];
      site.onUpdate((dt) => {
        for (const c of api.allCrowds) c.update(dt);
        for (const t of api.torches) t.update(dt);
        faceCamera(site, api.glows);
        wander(dt);
        if (api.fire.visible) api.fireLight.intensity = 900 * (0.85 + Math.random() * 0.3);
        for (const f of api.flames) {
          if (!f.fl.visible) continue;
          f.t += dt;
          const k = 0.8 + Math.sin(f.t * 9) * 0.12 + Math.sin(f.t * 23) * 0.08;
          f.fl.scale.set(7 * k, 11 * k, 1);
        }
      });

      const redrape = () => {
        const ok = ground.drape();
        const ok2 = api.ravine.drape();
        if (ok && ok2) {
          api.grounded = true;
          // Drop anything built before the terrain was complete, then rebuild on the real ground.
          const drop = (g) => {
            site.root.remove(g);
            g.traverse((o) => o.geometry?.dispose());
          };
          for (const g of Object.values(api.eras)) drop(g);
          for (const s of Object.values(api.sf ?? {})) {
            drop(s.group);
            if (s.virgin) site.root.remove(s.virgin);
            if (s.virginGlow) api.glows.remove(s.virginGlow);
          }
          api.eras = {};
          api.sf = {};
          refreshBuildings();
        }
        return ok && ok2;
      };
      keepDraped(site, redrape);
      watchDrape(site, ground, LIFT, () => api.grounded && redrape());
      api.ready = true;
      setPhase(api.pending ?? "ciudad");
    },
  });

  // Which building era and San Francisco stage each phase shows.
  const PH = {
    traza: { era: 1550, sf: "building", sky: "day", sun: [95, 32] },
    audiencia: { era: 1592, sf: "built", sun: [100, 40] },
    alcabalas: { era: 1592, sf: "built", night: true },
    arana: { era: 1592, sf: "built", sun: [95, 45] },
    ciudad: { era: 1740, sf: "built", sun: [85, 38] },
    calle: { era: 1740, sf: "built", sun: [80, 42] },
    quebrada: { era: 1740, sf: "built", sun: [100, 50] },
    legarda: { era: 1740, sf: "cutaway", sun: [95, 50] },
    estanco: { era: 1740, sf: "built", night: true },
    barrios: { era: 1740, sf: "built", night: true },
  };

  function refreshBuildings() {
    const site = api.site;
    const p = PH[api.phase] ?? PH.ciudad;
    if (site.altitude == null || !api.grounded) return;
    for (const [era, grp] of Object.entries(api.eras)) grp.visible = +era === p.era;
    if (!api.eras[p.era]) {
      const parts = {};
      const b = buildEra(site, p.era, api.mats, rng(p.era), parts);
      const g = b.build(api.mats);
      site.root.add(g);
      api.eras[p.era] = g;
      g.userData.patios = parts.patios;
    }
    const stage = p.sf === "building" ? "building" : "built";
    api.sf ??= {};
    for (const [k, s] of Object.entries(api.sf)) s.group.visible = k === stage;
    if (!api.sf[stage]) {
      const s = sanFrancisco(site, api.mats, stage);
      const group = new THREE.Group();
      group.add(s.b.build(api.mats));
      s.roof = s.roofB.build(api.mats);
      s.inside = s.inB.build(api.mats, { shadows: false });
      group.add(s.roof, s.inside);
      site.root.add(group);
      s.group = group;
      api.sf[stage] = s;
      if (stage === "built") virgin(site, s);
    }
    const sf = api.sf[stage];
    if (sf.roof) sf.roof.visible = p.sf !== "cutaway";
    if (sf.inside) sf.inside.visible = p.sf === "cutaway";
    if (sf.virgin) sf.virgin.visible = p.sf === "cutaway";
    placeTrees(api.eras[p.era].userData.patios);
  }

  // Legarda's Virgin of Quito (1734): winged, on a crescent moon, standing on the serpent. Shown on the
  // high altar; her place in the church in 1734 and her exact size are estimates.
  function virgin(site, s) {
    const g = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8a23a, metalness: 0.3, roughness: 0.4 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x2a4a8a, roughness: 0.6 });
    const silver = new THREE.MeshStandardMaterial({ color: 0xdadada, metalness: 0.3, roughness: 0.35 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe2b896, roughness: 0.6 });
    const body = new THREE.Mesh(merge([at(cyl(0.12, 0.3, 1.0, 10), 0, 0.5, 0)]), blue);
    const tunic = new THREE.Mesh(merge([at(cyl(0.1, 0.16, 0.5, 10), 0.03, 0.85, 0.04, 0, 0, -0.25)]), new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.6 }));
    const headM = new THREE.Mesh(merge([at(new THREE.SphereGeometry(0.1, 12, 10), 0.06, 1.18, 0.02)]), skin);
    const wings = new THREE.Mesh(merge([at(new THREE.BoxGeometry(0.04, 0.7, 0.35), -0.2, 1.0, -0.15, 0.3, 0, 0.5), at(new THREE.BoxGeometry(0.04, 0.7, 0.35), 0.2, 1.0, -0.15, 0.3, 0, -0.5)]), silver);
    const moon = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 6, 16, Math.PI), silver);
    moon.rotation.z = Math.PI;
    moon.position.y = 0.02;
    const crown = new THREE.Mesh(merge([at(cyl(0.11, 0.09, 0.08, 10), 0.06, 1.3, 0.02)]), gold);
    g.add(body, tunic, headM, wings, moon, crown);
    // Light from a window falling on her (so she can be found from above).
    const glow = billboard(glowTex(), { blending: THREE.AdditiveBlending, opacity: 0.5 });
    glow.scale.set(5, 5, 1);
    glow.position.y = 1;
    api.glows.add(glow);
    g.scale.setScalar(1.6);
    const [x, z] = s.P(0, -64 + 3.2);
    g.position.set(x, s.base + 6.2, z);
    g.rotation.y = s.yaw;
    glow.position.set(x, s.base + 8, z);
    site.root.add(g);
    s.virgin = g;
    s.virginGlow = glow;
  }

  function placeTrees(patios) {
    const { trunk, crown } = api.trees;
    const r = rng(77);
    const m = new THREE.Matrix4();
    let n = 0;
    const put = (x, z, s) => {
      if (n >= trunk.count) return;
      const y = api.gr(x, z) - LIFT;
      m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(s, s, s));
      trunk.setMatrixAt(n, m);
      crown.setMatrixAt(n, m);
      crown.setColorAt(n, C(0.25 + r() * 0.06, 0.3 + r() * 0.15, 0.3 + r() * 0.12));
      n++;
    };
    for (const [x, z] of patios ?? []) put(x, z, 0.8 + r() * 0.4);
    // Scrub and trees along the ravine rims (aliso, molle; estimate).
    for (let k = 0; k < 220; k++) {
      const i = (r() * (RAVINE.length - 1)) | 0;
      const t = r();
      const u = RAVINE[i][0] + (RAVINE[i + 1][0] - RAVINE[i][0]) * t;
      const v = RAVINE[i][1] + (RAVINE[i + 1][1] - RAVINE[i][1]) * t + (r() < 0.5 ? -1 : 1) * (15 + r() * 12);
      put(...W(u, v), 0.6 + r() * 0.5);
    }
    // Hedges and trees on the fields around the town.
    while (n < trunk.count) {
      const a = r() * Math.PI * 2, d = 760 + r() * 300;
      put(Math.cos(a) * d, Math.sin(a) * d, 0.7 + r() * 0.5);
    }
    trunk.count = crown.count = n;
    trunk.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true;
    if (crown.instanceColor) crown.instanceColor.needsUpdate = true;
  }

  // ---- Choreography ----------------------------------------------------------

  // Random point on a street of the grid within radius R of the plaza (grid coords), with sidewalk offset.
  function streetPoint(r, R = 420, center = [0, 0]) {
    for (let k = 0; k < 50; k++) {
      const alongU = r() < 0.5;
      const u = center[0] + (r() - 0.5) * 2 * R;
      const v = center[1] + (r() - 0.5) * 2 * R;
      const su = alongU ? u : Math.round((u - BU / 2) / BU) * BU + BU / 2 + (r() - 0.5) * 6;
      const sv = alongU ? Math.round((v - BV / 2) / BV) * BV + BV / 2 + (r() - 0.5) * 6 : v;
      if (distToRavine(su, sv) < 18) continue;
      if (Math.hypot(su - center[0], sv - center[1]) > R || cityR(su, sv) > 700) continue;
      return [su, sv];
    }
    return [0, 0];
  }
  const plazaPoint = (r, c = [0, 0], hu = 38, hv = 32) => [c[0] + (r() - 0.5) * 2 * hu, c[1] + (r() - 0.5) * 2 * hv];

  let wanderT = 0;
  function wander(dt) {
    wanderT += dt;
    if (wanderT < 0.5 || !api.wanderers) return;
    wanderT = 0;
    const r = Math.random;
    for (const [c, i, cu, cv, rad] of api.wanderers) {
      if (c.moving[i] || r() > 0.08) continue;
      const [x, z] = W(cu + (r() - 0.5) * rad, cv + (r() - 0.5) * rad);
      c.moveTo(i, x, z, 0.6 + r() * 0.6);
    }
  }

  function hideAll() {
    for (const c of api.allCrowds) {
      c.visible.fill(0);
      for (let i = 0; i < c.count; i++) c.moving[i] = 0;
    }
    for (const t of api.torches) t.group.parent?.remove(t.group);
    api.torches = [];
    api.wanderers = [];
    api.fire.visible = false;
    api.fireLight.intensity = 0;
    for (const l of api.crowdLights) l.intensity = 0;
    for (const f of api.flames) f.fl.visible = false;
  }

  // Scatter n members of crowd c on streets (or plaza), some walking along the street, some idle.
  function scatter(c, n, r, { R = 420, center = [0, 0], plaza = null, walkers = 0.5, start = 0 } = {}) {
    for (let k = start; k < Math.min(c.count, start + n); k++) {
      const [u, v] = plaza ? plazaPoint(r, plaza.c, plaza.hu, plaza.hv) : streetPoint(r, R, center);
      const [x, z] = W(u, v);
      c.visible[k] = 1;
      c.place(k, x, z, r() * Math.PI * 2);
      if (r() < walkers) {
        const alongU = r() < 0.5;
        const d = (r() < 0.5 ? -1 : 1) * (40 + r() * 120);
        const [tx, tz] = W(u + (alongU ? d : 0), v + (alongU ? 0 : d));
        c.moveTo(k, tx, tz, (c === api.crowds.mula ? 1.0 : 0.9) + r() * 0.5, r() * 6);
      } else api.wanderers.push([c, k, u, v, 4]);
    }
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const p = PH[phase] ?? PH.ciudad;
    refreshBuildings();
    const te = p.era === 1550 ? 1550 : 1740;
    api.tex[te] ??= groundTexture(te);
    api.ground.mesh.material.map = api.tex[te];
    api.ground.mesh.material.needsUpdate = true;
    // Light.
    if (p.night) {
      aimSun(api.sun, 200, 25);
      api.sun.color.set(0x8aa0d8);
      api.sun.intensity = 0.7;
      api.hemi.intensity = 0.75;
      api.hemi.color.set(0x6a7aa8);
      api.sun.castShadow = false;
    } else {
      aimSun(api.sun, ...p.sun);
      api.sun.color.set(0xfff0dc);
      api.sun.intensity = 2.5;
      api.hemi.intensity = 0.95;
      api.hemi.color.set(0xbfd4ff);
      api.sun.castShadow = true;
    }
    hideAll();
    const r = rng(phase.length * 31 + 7);
    const K = api.crowds;
    const gr = api.gr;
    const sfg = api.sf?.built ?? api.sf?.building;

    if (phase === "traza") {
      // Indigenous laborers carry stone and adobe to San Francisco and the first houses; Franciscans
      // oversee (Jodoco Ricke founded the convent). Numbers are an estimate.
      const site = [-268, -226];
      for (let k = 0; k < 160; k++) {
        const c = k % 3 === 2 ? K.indiaL : K.indio;
        const i = Math.floor(k / 1);
        if (i >= c.count) continue;
        c.visible[i] = 1;
        const [su, sv] = [site[0] + 30 + r() * 25, site[1] + (r() - 0.5) * 80];
        c.place(i, ...W(su, sv), r() * 6);
        const [qx, qz] = W(-268 + 40 + r() * 10, -226 + (r() - 0.5) * 40);
        c.route(i, [W(site[0] + 22, site[1] + (r() - 0.5) * 40), W(su + 60, sv + (r() - 0.5) * 60), [qx, qz]], 0.8 + r() * 0.3, r() * 20);
      }
      scatter(K.indio, 140, r, { R: 220, start: 160 });
      scatter(K.india, 120, r, { R: 220 });
      scatter(K.vecino, 40, r, { R: 200 });
      scatter(K.fraile, 8, r, { plaza: { c: [-238, -226], hu: 20, hv: 40 } });
    } else if (phase === "audiencia") {
      // The Audiencia sits from 1564–65 in houses on the plaza (later the palace). A president and
      // judges in black gowns cross the square; townspeople watch. Scene is illustrative (estimate).
      const [px, pz] = W(-38, 0);
      for (let i = 0; i < K.oidor.count; i++) {
        K.oidor.visible[i] = 1;
        K.oidor.place(i, ...W(30, -6 + i * 2.4), -YU);
        K.oidor.route(i, [W(10, -6 + i * 2.4), [px + (i - 2.5) * 1.2, pz]], 0.7, i * 0.6);
      }
      scatter(K.arcabucero, 12, r, { plaza: { c: [-36, 0], hu: 3, hv: 14 }, walkers: 0 });
      for (let i = 0; i < 12; i++) K.arcabucero.heading[i] = YU;
      scatter(K.vecino, 80, r, { plaza: { c: [5, 0], hu: 30, hv: 30 }, walkers: 0.1 });
      scatter(K.indio, 200, r, { R: 400 });
      scatter(K.india, 160, r, { R: 400 });
      scatter(K.fraile, 12, r, { R: 300 });
    } else if (phase === "alcabalas") {
      // 1592: crowds in the square against the new sales tax; the night the procurador Alonso Moreno
      // Bellido was shot, the shots were said to come from the Audiencia's house (Ayala Mora).
      const n = 420;
      const crowds = [K.vecino, K.indio, K.mestizo, K.india];
      let k = 0;
      for (const c of crowds)
        for (let i = 0; i < Math.min(c.count, n / 4); i++, k++) {
          const [u, v] = plazaPoint(r, [8, 0], 34, 34);
          const [x, z] = W(u, v);
          c.visible[i] = 1;
          c.place(i, x, z, 0);
          const [tx, tz] = W(-30 + r() * 30, (r() - 0.5) * 60);
          c.moveTo(i, tx, tz, 0.5 + r() * 0.4, r() * 4);
          api.wanderers.push([c, i, -15 + r() * 30, (r() - 0.5) * 60, 6]);
        }
      // Arquebusiers at the Audiencia's door.
      for (let i = 0; i < 18; i++) {
        K.arcabucero.visible[i] = 1;
        K.arcabucero.place(i, ...W(-40, -16 + i * 1.9), YU);
      }
      K.fallen.visible[0] = 1;
      K.fallen.place(0, ...W(-30, 6), YU);
      K.fallen.fallen[0] = 1;
      api.torches.push(torches(api.site, api.glows, K.vecino, [...Array(40).keys()].map((i) => i * 2), gr));
      lightAt([[0, -15], [0, 15], [-25, 0], [20, 0]]);
    } else if (phase === "arana") {
      // 1593: Pedro de Arana's company of arquebusiers holds the square (size of the company: estimate).
      for (let i = 0; i < K.arcabucero.count; i++) {
        K.arcabucero.visible[i] = 1;
        K.arcabucero.place(i, ...W(-14 + (i % 5) * 2.2, -20 + Math.floor(i / 5) * 2.4), YU);
      }
      scatter(K.vecino, 30, r, { plaza: { c: [30, 0], hu: 8, hv: 34 }, walkers: 0 });
      scatter(K.indio, 120, r, { R: 380 });
      scatter(K.india, 100, r, { R: 380 });
      scatter(K.fraile, 10, r, { R: 300 });
    } else if (phase === "ciudad" || phase === "calle" || phase === "quebrada" || phase === "legarda") {
      // Juan y Ulloa: 50,000–60,000 people in seven parishes. Shown: some 2,000 in the streets.
      const R = 600;
      scatter(K.indio, 300, r, { R });
      scatter(K.indioH, 160, r, { R });
      scatter(K.india, 240, r, { R });
      scatter(K.indiaL, 120, r, { R });
      scatter(K.mestizo, 260, r, { R });
      scatter(K.caballero, 110, r, { R: 380 });
      scatter(K.caballeroC, 70, r, { R: 380 });
      scatter(K.dama, 120, r, { R: 380 });
      scatter(K.fraile, 40, r, { R: 380 });
      scatter(K.mula, 50, r, { R, walkers: 0.8 });
      // Market at San Francisco: sellers and buyers among the stalls.
      scatter(K.indiaL, 40, r, { plaza: { c: [-240, -226], hu: 22, hv: 46 }, walkers: 0, start: 120 });
      if (phase === "calle") {
        // A busier stretch of street for the close view (v = 200, west of Calle Venezuela).
        const busy = [[K.indio, 300], [K.indioH, 160], [K.india, 240], [K.indiaL, 100], [K.mestizo, 260], [K.caballero, 80], [K.caballeroC, 50], [K.dama, 90], [K.fraile, 30], [K.mula, 40]];
        for (const [c, s0] of busy)
          for (let i = s0; i < Math.min(c.count, s0 + 12); i++) {
            const u = -150 + r() * 170, v = 200 + (r() - 0.5) * 7;
            c.visible[i] = 1;
            c.place(i, ...W(u, v), r() * 6);
            if (r() < 0.6) c.moveTo(i, ...W(u + (r() < 0.5 ? -1 : 1) * (30 + r() * 60), v), 0.8 + r() * 0.5, r() * 3);
            else api.wanderers.push([c, i, u, v, 3]);
          }
        // A few people stopped to talk at the side of the street, for the close view (who and how
        // they stand: estimate; the dress follows Juan y Ulloa).
        const talk = [[K.indio, 313], [K.mestizo, 273], [K.india, 253], [K.caballero, 93], [K.mestizo, 276], [K.dama, 103]];
        talk.forEach(([c, i], k) => {
          const a = (k / talk.length) * Math.PI * 2 + 0.4;
          const rad = k === 5 ? 1.6 : 0.85;
          const [x, z] = W(CALLE_TALK[0] + Math.cos(a) * rad, CALLE_TALK[1] + Math.sin(a) * rad * 0.8);
          const [cx, cz] = W(...CALLE_TALK);
          c.visible[i] = 1;
          c.place(i, x, z, Math.atan2(cx - x, cz - z) + (r() - 0.5) * 0.5);
          c.moving[i] = 0;
          api.wanderers = api.wanderers.filter((w) => w[0] !== c || w[1] !== i);
        });
      }
      if (phase === "legarda" && sfg) {
        // A few people inside the church.
        for (let i = 0; i < 24; i++) {
          const c = i % 2 ? K.dama : K.indiaL;
          const j = 100 + i;
          if (j >= c.count) continue;
          c.visible[j] = 1;
          const [x, z] = sfg.P((r() - 0.5) * 18, -10 - r() * 44);
          c.place(j, x, z, sfg.yaw + Math.PI);
          c.moving[j] = 0;
          c.ground = gr;
        }
      }
    } else if (phase === "estanco") {
      // 22 May 1765, night: bells rang, the barrios gathered, broke into the estanco on the plazuela of
      // Santa Bárbara, spilled the aguardiente in the street and set the house on fire.
      api.fire.visible = true;
      const [ex, ez] = W(...LM.estanco);
      api.fireLight.position.set(ex, gr(ex, ez) + 12, ez);
      let k = 0;
      for (const c of [K.mestizo, K.indio, K.india, K.indioH, K.caballero])
        for (let i = 0; i < Math.min(c.count, 130); i++, k++) {
          const [u, v] = plazaPoint(r, [0, 316], 34, 28);
          if (Math.hypot(u - LM.estanco[0], v - LM.estanco[1]) < 14) continue;
          c.visible[i] = 1;
          // Arriving from the streets of the barrios.
          const [su, sv] = streetPoint(r, 110, [0, 300]);
          c.place(i, ...W(su, sv), 0);
          c.moveTo(i, ...W(u, v), 1.2 + r() * 0.6, r() * 8);
          api.wanderers.push([c, i, u, v, 5]);
        }
      api.torches.push(torches(api.site, api.glows, K.mestizo, [...Array(30).keys()].map((i) => i * 4), gr));
      api.torches.push(torches(api.site, api.glows, K.indio, [...Array(20).keys()].map((i) => i * 6), gr));
      spill();
      api.flames.forEach((f, k) => {
        const [x, z] = W(-26 - (k % 4) * 4, 312 + (k % 3) * 6);
        f.fl.position.set(x, gr(x, z) + 7 + (k % 2) * 3, z);
        f.fl.visible = true;
      });
      lightAt([[0, 300], [20, 330], [-20, 290]]);
    } else if (phase === "barrios") {
      // 24 June 1765, night of San Juan: the barrios rose against the Audiencia and its guard.
      // Deaths are recorded but the number is not; a few fallen figures stand for them.
      for (let i = 0; i < 48; i++) {
        K.soldado.visible[i] = 1;
        K.soldado.place(i, ...W(-34 - (i % 2) * 1.5, -30 + (i >> 1) * 2.6), YU);
      }
      const from = [[-300, 0], [0, 300], [260, 0], [0, -300], [-200, -200], [200, 200]];
      for (const c of [K.mestizo, K.indio, K.indioH, K.india, K.caballeroC])
        for (let i = 0; i < c.count; i++) {
          if (r() < 0.25) continue;
          const src = from[(r() * from.length) | 0];
          const [u, v] = plazaPoint(r, [6, 0], 36, 34);
          c.visible[i] = 1;
          if (r() < 0.55) {
            // Already in the square, pressing toward the palace.
            c.place(i, ...W(u, v), -YU);
            api.wanderers.push([c, i, u - 6, v, 6]);
          } else {
            // Still streaming in from the barrios along the streets.
            const f = 0.25 + r() * 0.35;
            c.place(i, ...W(src[0] * f + (r() - 0.5) * 6, src[1] * f + (r() - 0.5) * 6), 0);
            c.moveTo(i, ...W(u, v), 1.3 + r() * 0.5, r() * 4);
          }
        }
      for (let i = 0; i < 5; i++) {
        K.fallen.visible[i] = 1;
        K.fallen.place(i, ...W(-26 + r() * 6, -20 + r() * 40), r() * 6);
        K.fallen.fallen[i] = 1;
      }
      api.torches.push(torches(api.site, api.glows, K.mestizo, [...Array(50).keys()].map((i) => i * 5), gr));
      api.torches.push(torches(api.site, api.glows, K.indio, [...Array(30).keys()].map((i) => i * 9), gr));
      lightAt([[0, -15], [0, 15], [-25, 0], [20, 0]]);
    }
    for (let i = 0; i < api.crowds.fallen.count; i++) if (!api.crowds.fallen.visible[i]) api.crowds.fallen.fallen[i] = 0;
  }

  function lightAt(pts) {
    pts.forEach(([u, v], k) => {
      const l = api.crowdLights[k];
      if (!l) return;
      const [x, z] = W(u, v);
      l.position.set(x, api.gr(x, z) + 9, z);
      l.intensity = 220;
    });
  }

  // Broken barrels and the spilled aguardiente in front of the estanco.
  function spill() {
    if (api.spill) return (api.spill.visible = true);
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.8 });
    const [ex, ez] = W(LM.estanco[0] + 12, LM.estanco[1]);
    const r = rng(9);
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.9, 10), wood);
      const x = ex + (r() - 0.5) * 9, z = ez + (r() - 0.5) * 9;
      m.position.set(x, api.gr(x, z) + 0.35, z);
      m.rotation.set(Math.PI / 2, r() * 6, 0);
      m.castShadow = true;
      g.add(m);
    }
    const wet = new THREE.Mesh(new THREE.CircleGeometry(7, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.7 }));
    wet.position.set(ex + 2, api.gr(ex, ez) + 0.06, ez + 3);
    wet.scale.set(1.6, 1, 0.8);
    g.add(wet);
    api.site.root.add(g);
    api.spill = g;
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) {
      if (api.spill) api.spill.visible = false;
      setPhase(p);
    }
  };
  return api;
}
