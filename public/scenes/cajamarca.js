// Cajamarca, Saturday 16 November 1532.
// Every choice here is tied to a source in /fuentes.html. Where the sources say nothing
// (plaza size and orientation, gate positions, door shapes) the model uses a stated estimate.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, billboard, faceCamera } from "@scenes/engine";
import { mergeGeometries as mergeGeos } from "three/addons/utils/BufferGeometryUtils.js";
import { Crowd, checkerTunic, clothTexture, at, sph, cap, merge, faceGeo, shadeFaces } from "@scenes/figures";
import { ransomRoom } from "@scenes/ch3-rescate";
import { adobeTex as adobeTex2, grainTex } from "@scenes/ch3-common";

// Plaza center. The Inca plaza lay roughly where the Plaza de Armas is today.
export const ORIGIN = [-78.5176, -7.1569];

// Local meters: +x east, +z south.
// Plaza: Hernando Pizarro (1533) puts three halls "in the courtyard, in form of a triangle".
// Xerez: "larger than any in Spain", walled, two gates to the streets. Its real size is unknown:
// these ~200 m sides are an estimate.
export const LAYOUT = {
  plaza: [
    [0, -115], // N
    [-100, 60], // SW
    [100, 60], // SE
  ],
  hallDepth: 12,
  hallHeight: 5, // Xerez: walls "three times the height of a man"
  wallHeight: 2.2, // Xerez: Pizarro later pulled the old wall down as "too low"
  gateWidth: 8,
  // Sides: 0 = N->SW (west, toward the town and the mountain), 1 = SW->SE (south), 2 = SE->N (east, the plain).
  halls: [
    [0, 0.14, 0.74],
    [1, 0.2, 0.8],
    [2, 0.44, 0.94],
  ],
  // Gate positions are not recorded; Xerez only says both open onto the town's streets.
  gates: [
    [0, 0.88],
    [1, 0.92],
  ],
  // Where the fleeing crowd broke through the wall onto the plain (Pedro Pizarro).
  breach: [2, 0.12, 0.3],
  // Xerez: "in front of the plaza, towards the open country, a stone fortress is connected with it by a staircase".
  fortress: { side: 2, t: 0.27, out: 16, w: 16, d: 16, h: 7.5 },
};

const sideOf = (k) => {
  const P = LAYOUT.plaza;
  return [P[k], P[(k + 1) % 3]];
};
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// Where Valverde and the interpreter stand before Atahualpa's litter (litter at c, facing +z).
const FRIAR_AT = (c) => [c[0] - 2.2, c[1] + 3.6];
const INTERP_AT = (c) => [c[0] - 3.3, c[1] + 2.8];
const centroid = () => {
  const P = LAYOUT.plaza;
  return [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3];
};
// Outward unit normal of side k.
function outward(k) {
  const [a, b] = sideOf(k);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  let nx = Math.sin(ang);
  let nz = -Math.cos(ang);
  const c = centroid();
  const m = lerp2(a, b, 0.5);
  if ((m[0] - c[0]) * nx + (m[1] - c[1]) * nz < 0) {
    nx = -nx;
    nz = -nz;
  }
  return [nx, nz, ang];
}
const onSide = (k, t, inset = 0) => {
  const [a, b] = sideOf(k);
  const p = lerp2(a, b, t);
  const [nx, nz] = outward(k);
  return [p[0] - nx * inset, p[1] - nz * inset];
};
function inTriangle([x, z], margin = 0) {
  for (let k = 0; k < 3; k++) {
    const [a] = sideOf(k);
    const [nx, nz] = outward(k);
    if ((x - a[0]) * nx + (z - a[1]) * nz > -margin) return false;
  }
  return true;
}

// The ransom room (scenes/ch3-rescate.js): its place is not recorded. Xerez says the treasure was kept
// "in the house where Atabaliba had his guards"; Pedro Pizarro, in the room "where the Marquis was".
// Estimate: a building in the town behind the west hall, on level ground 58 m out from the plaza side.
export const RANSOM = { side: 0, t: 0.45, out: 58 };

// ---- Textures -------------------------------------------------------------

const stoneTex = () =>
  canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = "#7d705f";
    g.fillRect(0, 0, w, h);
    const r = rng(3);
    let y = 0;
    while (y < h) {
      const rowH = 14 + r() * 12;
      let x = -r() * 30;
      while (x < w) {
        const bw = 22 + r() * 34;
        g.fillStyle = `hsl(${28 + r() * 12}, ${10 + r() * 8}%, ${40 + r() * 16}%)`;
        g.beginPath();
        g.roundRect(x + 1.5, y + 1.5, bw - 3, rowH - 3, 4);
        g.fill();
        x += bw;
      }
      y += rowH;
    }
  });

const adobeTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#a88a68";
    g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = `rgba(${60 + r() * 60},${40 + r() * 40},${20 + r() * 30},${r() * 0.15})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 4, 1 + r() * 3);
    }
  });

const thatchTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#8f7a4a";
    g.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 4000; i++) {
      const x = r() * w;
      const y = r() * h;
      g.strokeStyle = `hsla(${38 + r() * 12}, ${30 + r() * 25}%, ${25 + r() * 35}%, 0.6)`;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 3, y + 10 + r() * 16);
      g.stroke();
    }
  });

const earthTex = () =>
  canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#9a8467";
    g.fillRect(0, 0, w, h);
    const r = rng(13);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${70 + r() * 70},${55 + r() * 50},${35 + r() * 40},${r() * 0.25})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
  });

// Irrigated valley farmland around the town: irregular plots, softened.
const fieldsTex = (size) =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(21);
    g.fillStyle = "#6e7a46";
    g.fillRect(0, 0, w, h);
    const palette = ["#76844a", "#858c54", "#687640", "#8f8658", "#9a8a66", "#7a8f52", "#5f6e3a", "#a09068"];
    for (let i = 0; i < 2600; i++) {
      const cx = r() * w;
      const cy = r() * h;
      const a = r() * Math.PI;
      const L = 20 + r() * 60;
      const W = 12 + r() * 30;
      g.save();
      g.translate(cx, cy);
      g.rotate(a * 0.15 + (r() < 0.5 ? 0 : Math.PI / 2));
      g.fillStyle = palette[(r() * palette.length) | 0];
      g.globalAlpha = 0.85;
      g.beginPath();
      g.moveTo(-L / 2, -W / 2 + r() * 4);
      g.lineTo(L / 2, -W / 2 + r() * 4);
      g.lineTo(L / 2 - r() * 6, W / 2);
      g.lineTo(-L / 2 + r() * 6, W / 2);
      g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 50000; i++) {
      g.fillStyle = `rgba(30,40,10,${r() * 0.1})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    const c = w / 2;
    const townR = (380 / size) * w;
    const grad = g.createRadialGradient(c, c, townR * 0.55, c, c, townR);
    grad.addColorStop(0, "rgba(140,120,92,1)");
    grad.addColorStop(1, "rgba(140,120,92,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // The plaza: packed earth.
    const px = (v) => c + (v / size) * w;
    g.fillStyle = "#9c8668";
    g.beginPath();
    LAYOUT.plaza.forEach(([x, z], i) => (i ? g.lineTo(px(x), px(z)) : g.moveTo(px(x), px(z))));
    g.closePath();
    g.fill();
    // Xerez: a broad raised road of earth and stone from the town to the camp, east across the plain.
    g.strokeStyle = "rgba(140,122,95,0.9)";
    g.lineWidth = (8 / size) * w;
    g.beginPath();
    // Runs east from outside the southeast gate, where the procession lines up.
    g.moveTo(c + (90 / size) * w, c + (78 / size) * w);
    g.lineTo(w, c + (78 / size) * w);
    g.stroke();
  });

const edgeAlpha = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, w * 0.32, w / 2, h / 2, w * 0.5);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });

const tiled = (mat, rx, ry) => {
  const m = mat.clone();
  m.map = mat.map.clone();
  m.map.repeat.set(rx, ry);
  m.map.needsUpdate = true;
  return m;
};

// ---- Builders --------------------------------------------------------------

// A long hall (galpón / kallanka) on side k from t0 to t1, its doorways on the plaza.
// Pedro Pizarro: "many doors, all those on the plaza being large", so horsemen could ride out.
// Door shape: the usual Inca trapezoid (an inference, not in the texts).
function hall(group, k, t0, t1, mats) {
  const { hallDepth: D, hallHeight: H } = LAYOUT;
  const a = onSide(k, t0);
  const b = onSide(k, t1);
  const [nx, nz, ang] = outward(k);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const mid = lerp2(a, b, 0.5);
  const g = new THREE.Group();
  g.position.set(mid[0] + nx * (D / 2), 0, mid[1] + nz * (D / 2));
  g.rotation.y = -ang;
  // Local +z of the group after rotation: (sin ang, cos ang) rotated... compute which local z faces the plaza.
  const localZ = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), -ang);
  const towardPlaza = localZ.x * -nx + localZ.z * -nz > 0 ? 1 : -1;

  const walls = new THREE.Mesh(new THREE.BoxGeometry(L, H, D), tiled(mats.stone, L / 12, H / 6));
  walls.position.y = H / 2 - 8; // foundations run 8 m down so slopes never show a gap
  walls.scale.y = (H + 8) / H;
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);

  const rise = D * 0.5;
  const shape = new THREE.Shape([new THREE.Vector2(-D / 2 - 1.2, 0), new THREE.Vector2(D / 2 + 1.2, 0), new THREE.Vector2(0, rise)]);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: L + 1.6, bevelEnabled: false });
  roofGeo.translate(0, 0, -(L + 1.6) / 2);
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, tiled(mats.thatch, 0.12, 0.12));
  roof.position.y = H - 0.3;
  roof.castShadow = roof.receiveShadow = true;
  g.add(roof);

  const n = Math.max(4, Math.round(L / 7));
  const dw = 2.4;
  const dh = 3.6;
  const trap = new THREE.Shape([
    new THREE.Vector2(-dw / 2, 0), new THREE.Vector2(dw / 2, 0),
    new THREE.Vector2(dw * 0.38, dh), new THREE.Vector2(-dw * 0.38, dh),
  ]);
  const doors = new THREE.InstancedMesh(new THREE.ShapeGeometry(trap), mats.door, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + ((i + 0.5) / n) * L;
    m.makeRotationY(towardPlaza > 0 ? 0 : Math.PI).setPosition(x, 0.02, towardPlaza * (D / 2 + 0.03));
    doors.setMatrixAt(i, m);
  }
  g.add(doors);
  group.add(g);
  // Door positions in plaza coordinates, for the Spaniards to ride out of.
  const doorPts = [];
  for (let i = 0; i < n; i++) doorPts.push(lerp2(a, b, (i + 0.5) / n));
  return { group: g, k, a, b, L, mid, nx, nz, doorPts };
}

// Low adobe wall along side k from t0 to t1.
function lowWall(group, k, t0, t1, mats) {
  const a = onSide(k, t0);
  const b = onSide(k, t1);
  const [nx, nz, ang] = outward(k);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.5) return null;
  const mid = lerp2(a, b, 0.5);
  const H = LAYOUT.wallHeight;
  const w = new THREE.Mesh(new THREE.BoxGeometry(L, H + 8, 0.9).translate(0, (H + 8) / 2 - 8, 0), tiled(mats.adobe, L / 6, 0.6));
  w.position.set(mid[0] + nx * 0.45, 0, mid[1] + nz * 0.45);
  w.rotation.y = -ang;
  w.castShadow = w.receiveShadow = true;
  group.add(w);
  w.userData.pts = [a, b, mid];
  return w;
}

// The perimeter: halls, low walls, gates and the breach.
function perimeter(group, mats) {
  const halls = LAYOUT.halls.map(([k, t0, t1]) => hall(group, k, t0, t1, mats));
  const breachWalls = [];
  const walls = [];
  const add = (w) => (w && walls.push({ obj: w, pts: w.userData.pts }), w);
  for (let k = 0; k < 3; k++) {
    const [a, b] = sideOf(k);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const cuts = [];
    for (const [hk, t0, t1] of LAYOUT.halls) if (hk === k) cuts.push([t0, t1, "hall"]);
    for (const [gk, t] of LAYOUT.gates) if (gk === k) cuts.push([t - LAYOUT.gateWidth / 2 / L, t + LAYOUT.gateWidth / 2 / L, "gate"]);
    if (LAYOUT.breach[0] === k) cuts.push([LAYOUT.breach[1], LAYOUT.breach[2], "breach"]);
    cuts.sort((x, y) => x[0] - y[0]);
    let t = 0.02;
    for (const [t0, t1, kind] of cuts) {
      if (t0 > t) add(lowWall(group, k, t, t0, mats));
      if (kind === "breach") breachWalls.push(add(lowWall(group, k, t0, t1, mats)));
      t = Math.max(t, t1);
    }
    if (t < 0.98) add(lowWall(group, k, t, 0.98, mats));
  }
  return { halls, breachWalls, walls };
}

function fortress(group, mats) {
  const F = LAYOUT.fortress;
  const [nx, nz, ang] = outward(F.side);
  const base = onSide(F.side, F.t);
  const f = new THREE.Group();
  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const s = 1 - i * 0.2;
    const foot = i === 0 ? 10 : 0; // foundation below grade for sloping ground
    const b = new THREE.Mesh(new THREE.BoxGeometry(F.w * s, F.h / tiers + foot, F.d * s), tiled(mats.stone, (F.w * s) / 8, 0.6));
    b.position.y = (F.h / tiers) * (i + 0.5) - foot / 2;
    b.castShadow = b.receiveShadow = true;
    f.add(b);
  }
  // Stair down to the plaza.
  const stairLen = F.out - F.d / 2 + 2;
  const stair = new THREE.Mesh(new THREE.BoxGeometry(3, 0.6, Math.hypot(stairLen, F.h * 0.66)), tiled(mats.stone, 0.5, 2));
  stair.rotation.x = Math.atan2(F.h * 0.66, stairLen);
  stair.position.set(0, F.h * 0.33, F.d / 2 + stairLen / 2 - 0.5);
  stair.castShadow = true;
  f.add(stair);
  f.position.set(base[0] + nx * F.out, 0, base[1] + nz * F.out);
  // Stair faces the plaza (local +z toward -normal).
  f.rotation.y = Math.atan2(-nx, -nz);
  group.add(f);
  return { group: f, top: [base[0] + nx * F.out, base[1] + nz * F.out], h: F.h };
}

// Gabled thatch roof, unit size (1 wide along x, 1 deep along z, 1 high), with eaves and a ragged edge.
function gableGeo() {
  const shape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
}

function townHouses(group, mats, rand, clear = () => false) {
  const N = 420;
  const geoW = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const geoR = gableGeo();
  const walls = new THREE.InstancedMesh(geoW, mats.adobe, N);
  const roofs = new THREE.InstancedMesh(geoR, mats.thatchHouse, N);
  walls.castShadow = roofs.castShadow = true;
  walls.receiveShadow = roofs.receiveShadow = true;
  const placed = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const heights = [];
  let n = 0;
  for (let tries = 0; n < N && tries < 30000; tries++) {
    // Xerez: about 2,000 inhabitants; the town lay at the foot of the mountain (west), the plain in front (east).
    const r = 30 + Math.sqrt(rand()) * 330;
    const a = rand() * Math.PI * 2;
    const x0 = Math.cos(a) * r - 60;
    const z0 = Math.sin(a) * r;
    const x = Math.round(x0 / 13) * 13 + (rand() - 0.5) * 3;
    const z = Math.round(z0 / 13) * 13 + (rand() - 0.5) * 3;
    if (inTriangle([x, z], -26)) continue; // keep clear of the plaza and its halls
    if (x > 120 && Math.abs(z - 30) < 12) continue; // the road east
    if (x > 90) continue; // open plain east of the plaza
    if (clear(x, z)) continue; // the ransom room and its street
    if (placed.some(([px, pz]) => Math.abs(px - x) < 10 && Math.abs(pz - z) < 10)) continue;
    placed.push([x, z]);
    const w = 4.5 + rand() * 2.5;
    const d = 6 + rand() * 4;
    const h = 2.4 + rand() * 0.5;
    heights.push(h);
    const rot = Math.round(rand()) * (Math.PI / 2);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    m.compose(new THREE.Vector3(x, -1, z), q, new THREE.Vector3(w, h + 1, d));
    walls.setMatrixAt(n, m);
    m.compose(new THREE.Vector3(x, h - 0.05, z), q, new THREE.Vector3(w * 1.3, 2.0 + rand() * 0.5, d * 1.15));
    roofs.setMatrixAt(n, m);
    walls.setColorAt(n, new THREE.Color().setHSL(0.08, 0.15 + rand() * 0.15, 0.62 + rand() * 0.2));
    roofs.setColorAt(n, new THREE.Color().setHSL(0.1 + rand() * 0.03, 0.25 + rand() * 0.2, 0.5 + rand() * 0.25));
    n++;
  }
  walls.count = roofs.count = n;
  group.add(walls, roofs);
  return { walls, roofs, heights };
}

function trees(group, rand, count = 650) {
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.15, 0.25, 4, 6).translate(0, 1, 0),
    new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 1 }),
    count,
  );
  // Crown: a cluster of lumpy blobs with a leaf texture, so trees do not read as single balls.
  const blob = (r, x, y, z, seed) => {
    const g = new THREE.IcosahedronGeometry(r, 2);
    const p = g.attributes.position;
    const rr = rng(seed);
    for (let i = 0; i < p.count; i++) {
      const k = 0.82 + rr() * 0.3;
      p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * 0.85 + y, p.getZ(i) * k + z);
    }
    g.deleteAttribute("uv");
    return g;
  };
  const crownGeo = mergeGeos([blob(1.9, 0, 4.4, 0, 1), blob(1.5, 1.2, 3.9, 0.5, 2), blob(1.4, -1.1, 4.0, -0.4, 3), blob(1.3, 0.2, 5.4, -0.6, 4), blob(1.2, -0.3, 3.7, 1.2, 5)]);
  crownGeo.computeVertexNormals();
  const crown = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
    count,
  );
  trunk.castShadow = crown.castShadow = true;
  const m = new THREE.Matrix4();
  let n = 0;
  for (let tries = 0; n < count && tries < 10000; tries++) {
    const r = 280 + rand() * 620;
    const a = rand() * Math.PI * 2;
    const z = Math.sin(a) * r;
    let x = Math.cos(a) * r;
    // Lines of trees along field edges and irrigation ditches.
    if (rand() < 0.6) x = Math.round(x / 70) * 70 + (rand() - 0.5) * 3;
    const s = 0.7 + rand() * 0.6;
    m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    trunk.setMatrixAt(n, m);
    crown.setMatrixAt(n, m);
    crown.setColorAt(n, new THREE.Color().setHSL(0.24 + rand() * 0.05, 0.32 + rand() * 0.12, 0.24 + rand() * 0.08));
    n++;
  }
  group.add(trunk, crown);
  return { trunk, crown };
}

// Litter "lined with plumes of macaws' feathers, of many colours, and adorned with plates of gold and silver" (Xerez).
function litter(group, lordColor) {
  const g = new THREE.Group();
  const feather = canvasTexture(256, 64, (c, w, h) => {
    const cols = ["#1d8f3a", "#e3b51b", "#c6321f", "#2a62b8", "#0f6e5c", "#e07a1a"];
    const r = rng(4);
    for (let x = 0; x < w; x += 6) {
      c.fillStyle = cols[(r() * cols.length) | 0];
      c.fillRect(x, 0, 6, h);
    }
  });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8a93a, metalness: 1, roughness: 0.3 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xd6d6d6, metalness: 1, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2.0), new THREE.MeshStandardMaterial({ map: feather, roughness: 0.8 }));
  body.position.y = 1.85;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 2.1), gold);
  trim.position.y = 2.12;
  const plates = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 2.06), silver);
  plates.position.y = 1.62;
  const poles = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 5), new THREE.MeshStandardMaterial({ color: 0x5a3b22 }));
  poles.position.y = 1.5;
  const lord = new THREE.Group();
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 0.75, 12), new THREE.MeshStandardMaterial({ color: lordColor, roughness: 0.9 }));
  robe.position.y = 2.5;
  // Xerez: "el rostro grande". Head with a face (eyes, brows, mouth, shading) and short black hair.
  const R = [0.1, 0.122, 0.106];
  const face = faceGeo(0, 0, { r: R, jaw: false, nose: true });
  const head = new THREE.Mesh(
    merge([at(sph(1, 10, 8), 0, 0, 0, 0, 0, 0, ...R), at(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 7), 0, -0.14, -0.01), ...face.skin]),
    shadeFaces(new THREE.MeshStandardMaterial({ color: 0x8a5a3c, roughness: 0.7 })),
  );
  head.position.y = 3.0;
  const hair = new THREE.Mesh(merge([at(cap(1), 0, 0.012, -0.006, -0.25, 0, 0, R[0] + 0.006, R[1] + 0.004, R[2] + 0.006)]), new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.9 }));
  const dark = new THREE.Mesh(merge(face.dark), new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.6 }));
  head.add(hair, dark);
  // Royal fringe on the brow (mascaypacha), over the forehead above the eyes; collar of emeralds (Relación).
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.03), new THREE.MeshStandardMaterial({ color: 0xb3121a }));
  fringe.position.set(0, 3.06, 0.1);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 16), new THREE.MeshStandardMaterial({ color: 0x1f9e5a, metalness: 0.3, roughness: 0.2 }));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 2.82;
  lord.add(robe, head, fringe, collar);
  for (const o of [body, trim, poles, robe, head, plates]) o.castShadow = true;
  g.add(body, trim, plates, poles, lord);
  group.add(g);
  return { group: g, lord };
}

function smoke(site, parent) {
  const group = new THREE.Group();
  parent.add(group);
  const tex = canvasTexture(64, 64, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(235,232,225,0.9)");
    grad.addColorStop(1, "rgba(235,232,225,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const puffs = [];
  for (let i = 0; i < 60; i++) {
    const s = billboard(tex, { opacity: 0 });
    s.visible = false;
    group.add(s);
    puffs.push({ s, life: 0, vx: 0, vy: 0, vz: 0 });
  }
  const flash = new THREE.PointLight(0xffc070, 0, 120, 1.5);
  group.add(flash);
  let k = 0;
  return {
    fire(x, y, z, dir) {
      flash.position.set(x, y + 1, z);
      flash.intensity = 6000;
      for (let i = 0; i < 14; i++) {
        const p = puffs[k++ % puffs.length];
        p.s.visible = true;
        p.life = 1;
        p.s.position.set(x, y, z);
        p.vx = dir[0] * (4 + Math.random() * 6) + (Math.random() - 0.5) * 2;
        p.vy = 0.5 + Math.random();
        p.vz = dir[1] * (4 + Math.random() * 6) + (Math.random() - 0.5) * 2;
      }
    },
    update(dt) {
      faceCamera(site, group);
      flash.intensity *= Math.pow(0.001, dt);
      for (const p of puffs) {
        if (!p.s.visible) continue;
        p.life -= dt * 0.15;
        if (p.life <= 0) {
          p.s.visible = false;
          continue;
        }
        p.vx *= 0.96;
        p.vz *= 0.96;
        p.s.position.x += p.vx * dt;
        p.s.position.y += p.vy * dt;
        p.s.position.z += p.vz * dt;
        const sc = 2 + (1 - p.life) * 10;
        p.s.scale.set(sc, sc, sc);
        p.s.material.opacity = p.life * 0.75;
      }
    },
  };
}

// ---- Light by time of day ---------------------------------------------------

// Sun near Cajamarca in mid-November sets in the west-southwest (azimuth ~249°).
const LIGHT = {
  afternoon: { elevation: 16, color: 0xffd2a0, sun: 2.6, hemi: 0.9, exposure: 1.0 },
  sunset: { elevation: 9, color: 0xffa060, sun: 2.2, hemi: 0.75, exposure: 1.0 },
  // After sunset: no direct sun, warm sky glow from the west.
  dusk: { elevation: 3, color: 0xff8a50, sun: 0.35, hemi: 1.0, exposure: 1.1, shadows: false },
  night: { elevation: 3, color: 0x6070a0, sun: 0.0, hemi: 0.75, exposure: 1.35, shadows: false },
};

// ---- The scene -----------------------------------------------------------

// Procession in the order Xerez and the anonymous Relación give. Hernando Pizarro: "five or six thousand".
const GROUPS = [
  // Xerez: first a squadron in checkered livery "removing the straws from the road and sweeping";
  // the Relación: 300 youths singing and cleaning the road by hand (Hernando Pizarro: 300–400).
  { key: "sweepers", n: 320, tint: [0.1, 0.12, 0.85], tunic: "checker" },
  // Relación: 1,000 men with fire-hardened pikes in white and red squares.
  { key: "pikes", n: 1000, tint: [0, 0, 1], tunic: "checker", extras: ["pike"] },
  // Xerez: "three squadrons in different dresses, dancing and singing".
  { key: "dancersA", n: 700, tint: [0.12, 0.25, 0.82] },
  { key: "dancersB", n: 700, tint: [0.02, 0.5, 0.4] },
  { key: "dancersC", n: 700, tint: [0.6, 0.12, 0.3] },
  // Relación: a squadron "with hammers of copper and silver".
  { key: "maces", n: 600, tint: [0.08, 0.1, 0.55], extras: ["mace"] },
  // Xerez: men "with armour, large metal plates, and crowns of gold and silver".
  { key: "plates", n: 600, tint: [0.05, 0.2, 0.25], extras: ["gold"] },
  // Relación: the litter "borne by eighty chiefs, all dressed in a very rich blue livery".
  { key: "bearers", n: 80, tint: [0.62, 0.55, 0.38] },
  // Pedro Pizarro: the lord of Chincha came in the second litter.
  { key: "chincha", n: 40, tint: [0.75, 0.3, 0.35] },
];

export function cajamarcaLayer() {
  const api = { phase: null };

  const layer = new SiteLayer({
    id: "site-cajamarca",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      const rand = rng(1532);
      const mats = {
        stone: new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: 0.95 }),
        adobe: new THREE.MeshStandardMaterial({ map: adobeTex(), roughness: 1 }),
        thatch: new THREE.MeshStandardMaterial({ map: thatchTex(), roughness: 1 }),
        thatchHouse: new THREE.MeshStandardMaterial({ map: thatchTex(), roughness: 1 }),
        door: new THREE.MeshBasicMaterial({ color: 0x120d09, side: THREE.DoubleSide }),
      };
      const { sun, hemi } = addSun(site, { azimuth: 249, elevation: 16 });
      api.sun = sun;
      api.hemi = hemi;
      api.renderer = site.renderer;

      const SIZE = 2400;
      const groundGeo = new THREE.PlaneGeometry(SIZE, SIZE, 120, 120).rotateX(-Math.PI / 2);
      const ground = new THREE.Mesh(
        groundGeo,
        new THREE.MeshStandardMaterial({ map: fieldsTex(SIZE), alphaMap: edgeAlpha(), transparent: true, roughness: 1 }),
      );
      ground.receiveShadow = true;
      site.root.add(ground);

      const per = perimeter(site.root, mats);
      api.halls = per.halls;
      api.breachWalls = per.breachWalls.filter(Boolean);
      api.fortress = fortress(site.root, mats);
      api.buildings = [
        ...per.halls.map((h) => ({ obj: h.group, pts: [h.a, h.b, h.mid] })),
        ...per.walls,
        { obj: api.fortress.group, pts: [api.fortress.top] },
      ];
      // The ransom room: behind the west hall, facing a street of the town (location estimated).
      const ground3r = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;
      const n0 = outward(RANSOM.side);
      api.ransom = ransomRoom(site, { pos: onSide(RANSOM.side, RANSOM.t, -RANSOM.out), out: [n0[0], n0[1]], ground: ground3r });
      api.ransom.setActive(false);
      mats.houseAdobe = new THREE.MeshStandardMaterial({ map: adobeTex2(23), roughness: 1 });
      const houses = townHouses(site.root, { ...mats, adobe: mats.houseAdobe }, rand, api.ransom.clear);
      const grove = trees(site.root, rand);

      // Drape the ground and lift scattered objects onto the terrain.
      const drape = () => {
        const pos = groundGeo.attributes.position;
        let ok = true;
        for (let i = 0; i < pos.count; i++) {
          const y = site.groundAt(pos.getX(i), pos.getZ(i));
          if (y == null) ok = false;
          pos.setY(i, (y ?? 0) + 1.2);
        }
        pos.needsUpdate = true;
        groundGeo.computeVertexNormals();
        const m = new THREE.Matrix4();
        const v = new THREE.Vector3();
        const lift = (mesh, offsetFn) => {
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, m);
            v.setFromMatrixPosition(m);
            const y = site.groundAt(v.x, v.z);
            if (y == null) continue;
            m.elements[13] = y + offsetFn(i);
            mesh.setMatrixAt(i, m);
          }
          mesh.instanceMatrix.needsUpdate = true;
        };
        lift(houses.walls, () => -1);
        lift(houses.roofs, (i) => houses.heights[i] - 0.05);
        lift(grove.trunk, () => -1);
        lift(grove.crown, () => 0);
        api.ransom.seat();
        // Seat each building on the lowest ground under it; foundations run deep below.
        for (const b of api.buildings) {
          const ys = b.pts.map(([x, z]) => site.groundAt(x, z)).filter((y) => y != null);
          if (ys.length) b.obj.position.y = Math.min(...ys) + 1.2;
        }
        return ok;
      };
      let draped = false;
      site.onAltitude = () => (draped = drape());
      // Retry until every ground sample is available (tiles load after the camera arrives).
      site.map.on("moveend", () => setTimeout(() => {
        if (!draped && site.altitude != null && site.map.getZoom() > 13) draped = drape();
      }, 1500));
      const ground3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;

      // People.
      const checker = checkerTunic();
      api.groups = GROUPS.map((G, gi) => {
        const crowd = new Crowd(site.root, "inca", G.n, {
          seed: 100 + gi,
          tunic: G.tunic === "checker" ? checker : clothTexture(),
          extras: G.extras ?? [],
          tint: (i, r) => new THREE.Color().setHSL(G.tint[0], G.tint[1], G.tint[2] * (0.92 + r() * 0.12)),
        });
        crowd.ground = ground3;
        return { ...G, crowd };
      });
      api.byKey = Object.fromEntries(api.groups.map((g) => [g.key, g.crowd]));

      // Spaniards. Xerez's muster at San Miguel: 62 horse and 102 foot.
      const doublet = (i, r) => new THREE.Color().setHSL(0.05 + r() * 0.08, 0.2 + r() * 0.3, 0.14 + r() * 0.18);
      const foot = new Crowd(site.root, "spaniard", 102, { tint: doublet, seed: 5 });
      const horses = new Crowd(site.root, "horse", 62, {
        seed: 6,
        tint: (i, r) => new THREE.Color().setHSL(0.06, 0.45 + r() * 0.2, [0.1, 0.18, 0.26, 0.32, 0.65][(r() * 5) | 0]),
        tint2: doublet,
      });
      for (let i = 0; i < horses.count; i++) horses.alt[i] = i % 4 === 2 ? 1 : 0;
      // Fray Vicente de Valverde, Dominican: white habit under a black cape.
      const friar = new Crowd(site.root, "spaniard", 1, { tint: () => new THREE.Color(0x15130f), seed: 7 });
      friar.meshes[3].visible = false;
      // Interpreter at his side.
      const interp = new Crowd(site.root, "inca", 1, { tint: () => new THREE.Color(0xc9b79a), seed: 8 });
      // Candía and two or three men with a small gun on the fortress (Pedro Pizarro).
      const gunners = new Crowd(site.root, "spaniard", 3, { tint: doublet, seed: 9 });
      for (const c of [foot, horses, friar, interp, gunners]) c.ground = ground3;
      api.spain = { foot, horses, friar, interp, gunners };

      // One small gun on the fortress.
      const gun = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.13, 1.5, 10).rotateX(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x3a3632, metalness: 0.8, roughness: 0.45 }),
      );
      site.root.add(gun);
      api.gun = gun;

      api.litterA = litter(site.root, 0x2a4a9a);
      api.litterB = litter(site.root, 0x7a2a3a);
      api.smoke = smoke(site, site.root);

      const all = [...api.groups.map((g) => g.crowd), foot, horses, friar, interp, gunners];
      site.onUpdate((dt) => {
        for (const c of all) c.update(dt);
        api.smoke.update(dt);
        api.tick?.(dt);
        for (const [L, key] of [[api.litterA, "bearers"], [api.litterB, "chincha"]]) {
          const c = api.byKey[key];
          let sx = 0;
          let sz = 0;
          let sh = 0;
          let ch = 0;
          for (let i = 0; i < c.count; i++) {
            sx += c.x[i];
            sz += c.z[i];
            sh += Math.sin(c.heading[i]);
            ch += Math.cos(c.heading[i]);
          }
          const x = sx / c.count;
          const z = sz / c.count;
          L.group.position.set(x, ground3(x, z), z);
          if (!L.tipped) L.group.rotation.y = Math.atan2(sh, ch);
        }
        // Fortress gun and gunners follow the fortress top.
        const top = api.fortress.top;
        const y = api.fortress.group.position.y + api.fortress.h;
        gun.position.set(top[0] - 1, y + 0.5, top[1]);
        gun.lookAt(new THREE.Vector3(0, y, 0));
      });

      api.ready = true;
      setPhase(api.pending ?? "empty");
    },
  });

  // ---- Choreography --------------------------------------------------------

  // The road from the camp arrives from the east; the procession enters by the southeast gate.
  const gate = () => onSide(LAYOUT.gates[1][0], LAYOUT.gates[1][1]);
  const gateOut = () => {
    const g = gate();
    const [nx, nz] = outward(LAYOUT.gates[1][0]);
    return [g[0] + nx * 10, g[1] + nz * 10];
  };
  const gateIn = () => onSide(LAYOUT.gates[1][0], LAYOUT.gates[1][1], 10);

  // Column positions on the road, 8 abreast, group after group in order.
  function columnSlots(offset = 0) {
    const out = [];
    let row = 0;
    const g = gateOut();
    for (const G of api.groups) {
      const slots = [];
      for (let i = 0; i < G.n; i++) {
        const col = (i % 8) - 3.5;
        const r = row + Math.floor(i / 8);
        // The road bends: straight east from the gate.
        slots.push([g[0] + 6 + r * 1.1 + offset, g[1] + 8 + col * 1.0]);
      }
      row += Math.ceil(G.n / 8) + 4;
      out.push(slots);
    }
    return out;
  }

  // Slots filling the plaza: first in goes farthest from the gate.
  function plazaSlots(rand) {
    const c = centroid();
    const center = [c[0] + 12, c[1] + 8]; // where the litters stop, mid-plaza
    const pts = [];
    const g = gateIn();
    const spacing = 1.25;
    for (let x = -100; x <= 100; x += spacing)
      for (let z = -115; z <= 60; z += spacing) {
        const p = [x + (rand() - 0.5) * 0.6, z + (rand() - 0.5) * 0.6];
        if (!inTriangle(p, 5)) continue;
        if (Math.hypot(p[0] - center[0], p[1] - center[1]) < 9) continue;
        pts.push(p);
      }
    pts.sort((a, b) => Math.hypot(b[0] - g[0], b[1] - g[1]) - Math.hypot(a[0] - g[0], a[1] - g[1]));
    return { pts, center };
  }

  function light(name) {
    const L = LIGHT[name];
    const az = (249 * Math.PI) / 180;
    const el = (L.elevation * Math.PI) / 180;
    const d = 600;
    api.sun.position.set(Math.sin(az) * Math.cos(el) * d, Math.max(Math.sin(el) * d, 2), -Math.cos(az) * Math.cos(el) * d);
    api.sun.color.set(L.color);
    api.sun.intensity = L.sun;
    api.sun.castShadow = L.shadows !== false;
    api.hemi.intensity = L.hemi;
    api.renderer.toneMappingExposure = L.exposure;
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    api.tick = null;
    const rand = rng(77);
    const { foot, horses, friar, interp, gunners } = api.spain;
    const columns = columnSlots();
    const { pts, center } = plazaSlots(rand);
    const show = (c, on) => c.visible.fill(on ? 1 : 0);
    for (const G of api.groups) G.crowd.fallen.fill(0);
    for (const b of api.breachWalls) b.visible = true;
    // Lances carried upright except in the charge.
    horses.action.fill(0);
    for (const L of [api.litterA, api.litterB]) {
      L.tipped = false;
      L.group.rotation.z = 0;
    }

    // Gunners on the fortress, always there from the night before (Xerez, Pedro Pizarro).
    const top = api.fortress.top;
    for (let i = 0; i < 3; i++) gunners.place(i, top[0] + (i - 1) * 1.6, top[1] - 1.5, Math.atan2(-top[0], -top[1]));
    gunners.y.fill(LAYOUT.fortress.h);
    gunners.ground = () => api.fortress.group.position.y;

    // Spaniards hidden inside the halls until the signal.
    const insideHall = (h, i, n) => {
      const t = (i + 0.5) / n;
      const p = lerp2(h.a, h.b, t);
      return [p[0] + h.nx * 6, p[1] + h.nz * 6];
    };
    const stage = () => {
      // Pedro Pizarro: horse under Hernando Pizarro and Hernando de Soto; foot under Francisco and Juan Pizarro.
      horses.visible.fill(0);
      foot.visible.fill(0);
      for (let i = 0; i < horses.count; i++) {
        const h = api.halls[i < 31 ? 1 : 2];
        const [x, z] = insideHall(h, i % 31, 31);
        horses.place(i, x, z, Math.atan2(-h.nx, -h.nz));
      }
      for (let i = 0; i < foot.count; i++) {
        const h = api.halls[i % 3];
        const [x, z] = insideHall(h, Math.floor(i / 3), 34);
        foot.place(i, x, z, Math.atan2(-h.nx, -h.nz));
      }
    };
    stage();

    const placeInPlaza = (instant) => {
      let s = 0;
      api.groups.forEach((G, gi) => {
        const c = G.crowd;
        for (let i = 0; i < G.n; i++) {
          c.visible[i] = 1;
          let target;
          if (G.key === "bearers" || G.key === "chincha") {
            const off = G.key === "bearers" ? [0, 0] : [9, 5];
            const rows = G.key === "bearers" ? 10 : 5;
            const col = (i % 8) - 3.5;
            const row = Math.floor(i / 8) - rows / 2;
            target = [center[0] + off[0] + col * 0.55, center[1] + off[1] + row * 0.55];
          } else target = pts[s++ % pts.length];
          const face = Math.atan2(center[0] - target[0], center[1] - target[1]);
          if (instant) c.place(i, target[0], target[1], face);
          else {
            const [rx, rz] = columns[gi][i];
            c.place(i, rx, rz, -Math.PI / 2);
            c.route(i, [gateOut(), gateIn(), target], 1.5, gi * 9 + (i / G.n) * 9);
          }
        }
      });
    };

    api.ransom.setActive(phase === "ransom");
    if (phase === "ransom") {
      // Months later, by day: the town occupied, the plaza quiet, the treasure arriving.
      light("afternoon");
      for (const G of api.groups) show(G.crowd, false);
      for (const c of [friar, interp, foot, horses]) show(c, false);
      api.litterA.group.visible = api.litterB.group.visible = false;
    } else if (phase === "empty") {
      light("afternoon");
      for (const G of api.groups) show(G.crowd, false);
      for (const c of [friar, interp]) show(c, false);
      api.litterA.group.visible = api.litterB.group.visible = false;
    } else if (phase === "approach") {
      light("afternoon");
      for (const c of [friar, interp]) show(c, false);
      api.litterA.group.visible = api.litterB.group.visible = true;
      api.groups.forEach((G, gi) => {
        for (let i = 0; i < G.n; i++) {
          const [x, z] = columns[gi][i];
          G.crowd.visible[i] = 1;
          G.crowd.place(i, x + 70, z, -Math.PI / 2);
          G.crowd.moveTo(i, x, z, 0.7, 0);
        }
      });
    } else if (phase === "enter") {
      light("sunset");
      for (const c of [friar, interp]) show(c, false);
      api.litterA.group.visible = api.litterB.group.visible = true;
      placeInPlaza(false);
    } else if (phase === "valverde") {
      // Just before the attack ("ya se había puesto el sol"): the last of the sunset light.
      light("sunset");
      api.litterA.group.visible = api.litterB.group.visible = true;
      placeInPlaza(true);
      // Valverde comes out of the hall where Pizarro waited and walks to the litter.
      const h = api.halls[0];
      const start = lerp2(h.a, h.b, 0.5);
      show(friar, true);
      show(interp, true);
      // He is shown on the last stretch of his walk, so that he reaches the litter while the panel is
      // read; he stops in front of it and to its right, the interpreter beside him (estimate).
      const from = [start[0] - h.nx * 2, start[1] - h.nz * 2];
      const s0 = lerp2(from, FRIAR_AT(center), 0.86);
      friar.place(0, s0[0], s0[1]);
      interp.place(0, s0[0] + 1, s0[1]);
      // The last tiny step turns them toward Atahualpa.
      const toward = (p) => [p[0] + (center[0] - p[0]) * 0.08, p[1] + (center[1] - p[1]) * 0.08];
      friar.route(0, [FRIAR_AT(center), toward(FRIAR_AT(center))], 0.9, 1);
      interp.route(0, [INTERP_AT(center), toward(INTERP_AT(center))], 0.9, 1);
    } else if (phase === "attack") {
      light("dusk");
      placeInPlaza(true);
      show(friar, true);
      show(interp, true);
      const face = (p) => Math.atan2(center[0] - p[0], center[1] - p[1]);
      friar.place(0, ...FRIAR_AT(center), face(FRIAR_AT(center)));
      interp.place(0, ...INTERP_AT(center), face(INTERP_AT(center)));
      const h0 = api.halls[0];
      const mid0 = lerp2(h0.a, h0.b, 0.5);
      friar.moveTo(0, mid0[0] - h0.nx * 3, mid0[1] - h0.nz * 3, 1.8, 0.2);
      interp.moveTo(0, mid0[0] - h0.nx * 3 + 1, mid0[1] - h0.nz * 3, 1.8, 0.2);
      let t = 0;
      let step = 0;
      const plazaPeople = api.groups.filter((G) => G.key !== "bearers" && G.key !== "chincha");
      api.tick = (dt) => {
        t += dt;
        // 1. Pizarro and four men go for Atahualpa (Xerez).
        if (step === 0 && t > 1) {
          step = 1;
          for (let i = 0; i < 5; i++) {
            foot.visible[i] = 1;
            foot.place(i, mid0[0] - h0.nx * 1 + i, mid0[1] - h0.nz * 1);
            foot.moveTo(i, center[0] - 1.5 + (i % 2), center[1] - 1 + i * 0.4, 3.2, 0);
          }
        }
        // 2. "Santiago!": the gun fires from the fortress and the horse ride out of the halls.
        if (step === 1 && t > 5) {
          step = 2;
          const top = api.fortress.top;
          const y = api.fortress.group.position.y + LAYOUT.fortress.h + 1;
          const d = Math.hypot(top[0], top[1]);
          api.smoke.fire(top[0] - 1, y, top[1], [-top[0] / d, -top[1] / d]);
          for (let i = 0; i < horses.count; i++) {
            horses.visible[i] = 1;
            // Lance couched as they come out; each rider thrusts at his own pace. One in four with the
            // sword in hand instead, cutting (estimate: Xerez does not say which weapon they used).
            horses.action[i] = horses.alt[i] ? 1 : 3;
            const h = api.halls[i < 31 ? 1 : 2];
            const door = h.doorPts[i % h.doorPts.length];
            horses.route(
              i,
              [door, [door[0] + (center[0] - door[0]) * 0.6 + (rand() - 0.5) * 30, door[1] + (center[1] - door[1]) * 0.6 + (rand() - 0.5) * 30]],
              7,
              0.3 + rand() * 1.2,
            );
          }
          for (let i = 5; i < foot.count; i++) {
            foot.visible[i] = 1;
            const h = api.halls[i % 3];
            const door = h.doorPts[i % h.doorPts.length];
            foot.route(i, [door, [door[0] - h.nx * 12 + (rand() - 0.5) * 6, door[1] - h.nz * 12 + (rand() - 0.5) * 6]], 3, 0.8 + rand());
          }
          // 3. The crowd runs for the wall facing the plain and breaks it down (Pedro Pizarro).
          const [k, b0, b1] = LAYOUT.breach;
          const bIn = onSide(k, (b0 + b1) / 2, 4);
          const bOut = onSide(k, (b0 + b1) / 2, -60);
          const [nx, nz] = outward(k);
          for (const G of plazaPeople) {
            const c = G.crowd;
            for (let i = 0; i < c.count; i++) {
              const d0 = 0.4 + rand() * 2.5;
              if (rand() < 0.12) {
                c.moveTo(i, c.x[i] + (rand() - 0.5) * 10, c.z[i] + (rand() - 0.5) * 10, 2.5, d0);
                const fallAt = d0 + 1 + rand() * 6;
                const ci = i;
                setTimeout(() => api.phase === "attack" && (c.fallen[ci] = 1), fallAt * 1000);
              } else {
                const spread = (rand() - 0.5) * 30;
                const along = [-nz, nx];
                c.route(
                  i,
                  [
                    [bIn[0] + along[0] * spread * 0.6, bIn[1] + along[1] * spread * 0.6],
                    [bOut[0] + along[0] * spread * 4 + nx * rand() * 150, bOut[1] + along[1] * spread * 4 + nz * rand() * 150],
                  ],
                  4 + rand() * 1.8,
                  d0,
                );
              }
            }
          }
        }
        if (step === 2 && t > 9) {
          step = 3;
          for (const b of api.breachWalls) b.visible = false;
        }
        // 4. The litters are overturned; Atahualpa taken alive, the lord of Chincha killed in his.
        if (step === 3 && t > 12) {
          step = 4;
          api.litterA.tipped = api.litterB.tipped = true;
          api.litterA.group.rotation.z = 0.5;
          api.litterB.group.rotation.z = 1.3;
          for (const key of ["bearers", "chincha"]) {
            const c = api.byKey[key];
            for (let i = 0; i < c.count; i++) if (rand() < 0.5) c.fallen[i] = 1;
          }
        }
      };
    } else if (phase === "after") {
      light("night");
      show(friar, false);
      show(interp, false);
      for (let i = 0; i < foot.count; i++) {
        foot.visible[i] = 1;
        foot.place(i, center[0] + (rand() - 0.5) * 60, center[1] + (rand() - 0.5) * 60, rand() * 6);
      }
      for (let i = 0; i < horses.count; i++) {
        horses.visible[i] = 1;
        horses.place(i, center[0] + (rand() - 0.5) * 80, center[1] + (rand() - 0.5) * 80, rand() * 6);
      }
      // Xerez: some 2,000 dead "in the square and on the plain". About a third of them shown in the plaza.
      let shown = 0;
      for (const G of api.groups) {
        const c = G.crowd;
        for (let i = 0; i < c.count; i++) {
          if (shown < 700 && rand() < 0.15) {
            const p = pts[(rand() * pts.length) | 0];
            c.place(i, p[0], p[1], rand() * 6);
            c.visible[i] = 1;
            c.fallen[i] = 1;
            shown++;
          } else c.visible[i] = 0;
        }
      }
      for (const b of api.breachWalls) b.visible = false;
      api.litterA.tipped = api.litterB.tipped = true;
      api.litterA.group.rotation.z = 1.4;
      api.litterB.group.rotation.z = 1.4;
      api.litterA.group.visible = api.litterB.group.visible = true;
      api.litterA.lord.visible = false;
    }
    if (phase !== "after") api.litterA.lord.visible = true;
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
