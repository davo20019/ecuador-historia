// Chapter 4 kit: textures, a merged-geometry builder for colonial buildings, and period figures.
// Shared by the ch4-* scenes. Sizes in meters; local frame +x east, +y up, +z south.
import * as THREE from "three";
import { canvasTexture, rng, billboard } from "@scenes/engine";
import { at, cyl, sph, cap, merge, clothTexture, faceGeo } from "@scenes/figures";

// ---------------------------------------------------------------------------
// Textures. Each represents a known patch of world (noted), so UVs are in meters / size.

// Whitewashed adobe plaster, 4 m wide x 8 m tall: patches of fresh and old lime, damp and dirt near the ground.
export const plasterTex = () =>
  canvasTexture(512, 1024, (g, w, h) => {
    const r = rng(41);
    g.fillStyle = "#ece6da";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h, rad = 10 + r() * 70;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const t = r();
      const c = t < 0.5 ? "214,204,186" : t < 0.8 ? "246,243,236" : "190,176,150";
      grad.addColorStop(0, `rgba(${c},${0.12 + r() * 0.2})`);
      grad.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${90 + r() * 60},${80 + r() * 50},${60 + r() * 40},${r() * 0.07})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    // Hairline cracks.
    g.strokeStyle = "rgba(110,96,78,0.25)";
    for (let i = 0; i < 26; i++) {
      let x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) g.lineTo((x += (r() - 0.5) * 18), (y += 4 + r() * 12));
      g.stroke();
    }
    // Rain streaks under the eaves (top) and splash/damp near the ground (bottom 1.2 m).
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const grad = g.createLinearGradient(0, 0, 0, 60 + r() * 120);
      grad.addColorStop(0, "rgba(120,108,90,0.22)");
      grad.addColorStop(1, "rgba(120,108,90,0)");
      g.fillStyle = grad;
      g.fillRect(x, 0, 2 + r() * 5, 180);
    }
    const base = h - (1.2 / 8) * h;
    const grad = g.createLinearGradient(0, base - 30, 0, h);
    grad.addColorStop(0, "rgba(140,118,88,0)");
    grad.addColorStop(0.45, "rgba(140,118,88,0.35)");
    grad.addColorStop(1, "rgba(98,82,60,0.75)");
    g.fillStyle = grad;
    g.fillRect(0, base - 30, w, h - base + 30);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(80,66,48,${r() * 0.25})`;
      g.fillRect(r() * w, base + r() * (h - base), 2 + r() * 3, 1 + r() * 3);
    }
  });

// Curved clay tiles (teja), 2 x 2 m: channels running down the slope, overlapping courses, moss and soot.
export const tejaTex = () =>
  canvasTexture(512, 512, (g, w, h) => {
    const r = rng(17);
    g.fillStyle = "#7a3f24";
    g.fillRect(0, 0, w, h);
    const cols = 11; // ~18 cm per channel
    const rows = 5; // ~40 cm courses
    const cw = w / cols, rh = h / rows;
    for (let c = 0; c < cols; c++)
      for (let k = 0; k < rows; k++) {
        const x = c * cw, y = k * rh;
        const hue = 14 + r() * 12, sat = 42 + r() * 18, lig = 30 + r() * 14;
        // Channel (concave, darker) and cap (convex, lighter with a highlight).
        const grad = g.createLinearGradient(x, 0, x + cw, 0);
        grad.addColorStop(0, `hsl(${hue},${sat}%,${lig - 10}%)`);
        grad.addColorStop(0.5, `hsl(${hue},${sat}%,${lig + 8}%)`);
        grad.addColorStop(1, `hsl(${hue},${sat}%,${lig - 12}%)`);
        g.fillStyle = grad;
        g.fillRect(x + 1, y, cw - 2, rh);
        // Overlap shadow at the lower lip of each tile.
        g.fillStyle = "rgba(20,8,4,0.45)";
        g.fillRect(x + 1, y + rh - 5, cw - 2, 5);
        g.fillStyle = "rgba(255,210,170,0.12)";
        g.fillRect(x + cw * 0.4, y + 2, cw * 0.15, rh - 8);
      }
    for (let i = 0; i < 160; i++) {
      // Lichen and moss, soot.
      const x = r() * w, y = r() * h, rad = 3 + r() * 14;
      g.fillStyle = r() < 0.6 ? `rgba(${120 + r() * 40},${130 + r() * 30},${70 + r() * 30},${0.25 + r() * 0.3})` : `rgba(30,24,20,${0.15 + r() * 0.2})`;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
  });

// Andesite ashlar (grey volcanic stone used for Quito's church fronts and plinths), 4 x 4 m.
export const stoneTex = (seed = 5, tone = 1) =>
  canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#4f4f4d";
    g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const rh = 34 + r() * 22;
      let x = -r() * 60;
      while (x < w) {
        const bw = 60 + r() * 70;
        const l = (44 + r() * 14) * tone;
        g.fillStyle = `hsl(${200 + r() * 30}, ${4 + r() * 5}%, ${l}%)`;
        g.fillRect(x + 2, y + 2, bw - 4, rh - 4);
        for (let k = 0; k < 40; k++) {
          g.fillStyle = `rgba(${r() < 0.5 ? "20,20,22" : "230,230,228"},${r() * 0.15})`;
          g.fillRect(x + 2 + r() * (bw - 6), y + 2 + r() * (rh - 6), 2, 2);
        }
        x += bw;
      }
      y += rh;
    }
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(30,30,28,0)");
    grad.addColorStop(1, "rgba(30,30,28,0.25)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });

// Weathered wood, 2 x 2 m, planks running along u.
export const woodTex = (seed = 3) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#4a3020";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = `hsl(24, ${30 + r() * 15}%, ${16 + r() * 10}%)`;
      g.fillRect(0, y + 1, w, 14);
      for (let k = 0; k < 18; k++) {
        g.strokeStyle = `rgba(20,10,4,${0.2 + r() * 0.3})`;
        g.beginPath();
        const yy = y + 2 + r() * 12;
        g.moveTo(0, yy);
        g.bezierCurveTo(w * 0.3, yy + (r() - 0.5) * 4, w * 0.6, yy + (r() - 0.5) * 4, w, yy);
        g.stroke();
      }
    }
  });

// A street door (portón): plank leaves, iron studs, stone jambs. Mapped 0..1 on a quad.
export const doorTex = () =>
  canvasTexture(256, 384, (g, w, h) => {
    const r = rng(8);
    g.fillStyle = "#6b6b68";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? 30 : 200},${r() < 0.5 ? 30 : 200},${r() < 0.5 ? 30 : 200},0.08)`;
      g.fillRect(r() * w, r() * h, 3, 3);
    }
    const m = 26;
    g.fillStyle = "#2c1a0f";
    g.fillRect(m, m, w - 2 * m, h - m);
    for (let x = m; x < w - m; x += 22) {
      g.fillStyle = `hsl(22, 35%, ${14 + r() * 8}%)`;
      g.fillRect(x + 1, m + 2, 20, h - m - 2);
    }
    g.fillStyle = "#120a05";
    g.fillRect(w / 2 - 2, m, 4, h - m);
    g.fillStyle = "#1c1612";
    for (let y = m + 30; y < h - 20; y += 46)
      for (let x = m + 14; x < w - m; x += 34) {
        g.beginPath();
        g.arc(x, y, 3.5, 0, Math.PI * 2);
        g.fill();
      }
  });

// A window with an iron grille (reja) over dark interior and a wooden frame.
export const windowTex = () =>
  canvasTexture(128, 160, (g, w, h) => {
    g.fillStyle = "#3a2618";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#0e0a08";
    g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = "rgba(90,80,70,0.35)";
    g.fillRect(14, 14, (w - 28) / 2 - 2, h - 28);
    g.fillStyle = "#1a1714";
    for (let x = 18; x < w - 10; x += 14) g.fillRect(x, 8, 3, h - 16);
    for (let y = 30; y < h - 10; y += 36) g.fillRect(8, y, w - 16, 3);
  });

// Upper-floor balcony door: wooden shutters, partly open.
export const shutterTex = () =>
  canvasTexture(128, 256, (g, w, h) => {
    g.fillStyle = "#24170e";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#3d5a4a";
    g.fillRect(8, 8, w / 2 - 10, h - 16);
    g.fillStyle = "#0c0806";
    g.fillRect(w / 2 + 2, 8, w / 2 - 10, h - 16);
    g.fillStyle = "rgba(0,0,0,0.35)";
    for (let y = 20; y < h; y += 28) g.fillRect(8, y, w / 2 - 10, 3);
  });

// Turned wooden balusters for balconies; transparent gaps (use with alphaTest).
export const balusterTex = () => {
  const t = canvasTexture(512, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#3b2416";
    g.fillRect(0, 0, w, 14);
    g.fillRect(0, h - 12, w, 12);
    for (let x = 6; x < w; x += 22) {
      g.beginPath();
      g.moveTo(x + 3, 14);
      g.quadraticCurveTo(x - 3, h * 0.5, x + 4, h - 12);
      g.lineTo(x + 10, h - 12);
      g.quadraticCurveTo(x + 17, h * 0.5, x + 11, 14);
      g.fill();
    }
  });
  return t;
};

// Gilded carved wood for altarpieces (retablos).
export const goldTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(77);
    g.fillStyle = "#a8781e";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h;
      g.strokeStyle = `rgba(${r() < 0.5 ? "255,226,140" : "70,40,6"},${0.3 + r() * 0.4})`;
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      g.arc(x, y, 3 + r() * 9, r() * 6, r() * 6 + 2 + r() * 3);
      g.stroke();
    }
    g.fillStyle = "rgba(120,20,20,0.5)";
    for (let y = 0; y < h; y += 64) g.fillRect(0, y + 28, w, 6);
  });

// ---------------------------------------------------------------------------
// Merged-geometry builder: thousands of boxes and quads into one mesh per material.

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

export class Batch {
  constructor() {
    this.parts = {};
  }
  _add(key, geo, color) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = (this.parts[key] ??= { pos: [], nor: [], uv: [], col: [] });
    const pa = g.attributes.position.array;
    P.pos.push(...pa);
    P.nor.push(...g.attributes.normal.array);
    P.uv.push(...g.attributes.uv.array);
    const c = color ?? new THREE.Color(1, 1, 1);
    for (let i = 0; i < pa.length / 3; i++) P.col.push(c.r, c.g, c.b);
  }
  _xf(geo, x, y, z, yaw) {
    _q.setFromAxisAngle(_up, yaw);
    _m.compose(_p.set(x, y, z), _q, _s);
    return geo.applyMatrix4(_m);
  }
  // Box with bottom at y, centered on x/z, rotated by yaw. UVs in meters / (tu, tv); vOff shifts v (meters).
  box(key, { x, y, z, w, h, d, yaw = 0, color, tu = 4, tv = 4, vOff = 0 }) {
    const geo = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const f = Math.floor(i / 4);
      const [su, sv] = f < 2 ? [d, h] : f < 4 ? [w, d] : [w, h];
      uv.setXY(i, (uv.getX(i) * su) / tu, (uv.getY(i) * sv + (f < 2 || f > 3 ? vOff : 0)) / tv);
    }
    this._add(key, this._xf(geo, x, y, z, yaw), color);
  }
  // Vertical quad of w x h, bottom at y, facing direction yaw (local +z), UV 0..1 or world.
  quad(key, { x, y, z, w, h, yaw = 0, color, world = false, tu = 4, tv = 4 }) {
    const geo = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
    if (world) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tu, (uv.getY(i) * h) / tv);
    }
    this._add(key, this._xf(geo, x, y, z, yaw), color);
  }
  // Horizontal quad (floors, patios) with world UVs.
  floor(key, { x, y, z, w, d, yaw = 0, color, tu = 4, tv = 4 }) {
    const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tu, (uv.getY(i) * d) / tv);
    this._add(key, this._xf(geo.translate(0, 0, 0), x, y, z, yaw), color);
  }
  // Any prepared geometry (in local coordinates) placed at x,y,z,yaw.
  geo(key, geo, { x, y, z, yaw = 0, color }) {
    this._add(key, this._xf(geo, x, y, z, yaw), color);
  }
  // Gable roof over a range of length L (local x) and depth D (local z); eaves at height y.
  gable(key, endKey, { x, y, z, L, D, yaw = 0, rise, o = 0.7, color, endColor, tile = 2 }) {
    rise ??= D * 0.32;
    const half = D / 2;
    const drop = (o * rise) / half;
    const xa = -L / 2 - o * 0.6, xb = L / 2 + o * 0.6;
    const slopeLen = Math.hypot(half + o, rise + drop);
    const pos = [];
    const uv = [];
    for (const s of [1, -1]) {
      const e = s * (half + o);
      // Two triangles: eave a, eave b, ridge b / eave a, ridge b, ridge a. Wind so the normal faces up/out.
      const v = [
        [xa, -drop, e], [xb, -drop, e], [xb, rise, 0],
        [xa, -drop, e], [xb, rise, 0], [xa, rise, 0],
      ];
      const t = [
        [xa, 0], [xb, 0], [xb, slopeLen],
        [xa, 0], [xb, slopeLen], [xa, slopeLen],
      ];
      if (s < 0) {
        [v[1], v[2]] = [v[2], v[1]];
        [t[1], t[2]] = [t[2], t[1]];
        [v[4], v[5]] = [v[5], v[4]];
        [t[4], t[5]] = [t[5], t[4]];
      }
      for (const p of v) pos.push(...p);
      for (const p of t) uv.push(p[0] / tile, p[1] / tile);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    this._add(key, this._xf(geo, x, y, z, yaw), color);
    // Gable ends (plaster).
    if (endKey) {
      const ep = [];
      for (const sx of [-L / 2, L / 2]) {
        const tri = sx < 0 ? [[sx, 0, half], [sx, rise, 0], [sx, 0, -half]] : [[sx, 0, -half], [sx, rise, 0], [sx, 0, half]];
        for (const p of tri) ep.push(...p);
      }
      const eg = new THREE.BufferGeometry();
      eg.setAttribute("position", new THREE.Float32BufferAttribute(ep, 3));
      const euv = [];
      for (let i = 0; i < ep.length; i += 3) euv.push(ep[i + 2] / 4, (ep[i + 1] + 5) / 8);
      eg.setAttribute("uv", new THREE.Float32BufferAttribute(euv, 2));
      eg.computeVertexNormals();
      this._add(endKey, this._xf(eg, x, y, z, yaw), endColor);
    }
  }
  // Four-sided pyramid roof (towers, cupolas over square bases).
  pyramid(key, { x, y, z, w, h, yaw = 0, color }) {
    const geo = new THREE.ConeGeometry(w * Math.SQRT1_2, h, 4, 1).rotateY(Math.PI / 4).translate(0, h / 2, 0);
    this._add(key, this._xf(geo, x, y, z, yaw), color);
  }
  build(mats, { shadows = true } = {}) {
    const group = new THREE.Group();
    for (const [key, P] of Object.entries(this.parts)) {
      if (!mats[key] || !P.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(P.pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(P.nor, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(P.uv, 2));
      g.setAttribute("color", new THREE.Float32BufferAttribute(P.col, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mats[key]);
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    return group;
  }
}

// Shared materials for colonial building (vertex colors tint each house).
export function buildingMaterials() {
  const plaster = plasterTex();
  const teja = tejaTex();
  const wood = woodTex();
  const mk = (map, o = {}) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.92, ...o });
  return {
    plaster: mk(plaster),
    teja: mk(teja, { side: THREE.DoubleSide, roughness: 0.97, metalness: 0 }),
    stone: mk(stoneTex(5)),
    stoneLight: mk(stoneTex(9, 1.25)),
    wood: mk(wood, { roughness: 0.85 }),
    door: mk(doorTex()),
    win: mk(windowTex()),
    shutter: mk(shutterTex()),
    rail: mk(balusterTex(), { alphaTest: 0.5, side: THREE.DoubleSide, transparent: false }),
    gold: new THREE.MeshStandardMaterial({ map: goldTex(), vertexColors: true, metalness: 0.25, roughness: 0.45, emissive: 0x3a2405 }),
    thatch: mk(thatchTex()),
    dark: new THREE.MeshStandardMaterial({ color: 0x1a1410, vertexColors: true, roughness: 1 }),
    paving: mk(pavingTex()),
    patio: mk(patioTex()),
  };
}

export const thatchTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#8a7448";
    g.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 4500; i++) {
      const x = r() * w, y = r() * h;
      g.strokeStyle = `hsla(${36 + r() * 14}, ${25 + r() * 25}%, ${22 + r() * 36}%, 0.65)`;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 3, y + 10 + r() * 18);
      g.stroke();
    }
  });

// River-stone paving (empedrado), 3 x 3 m.
export const pavingTex = () =>
  canvasTexture(512, 512, (g, w, h) => {
    const r = rng(23);
    g.fillStyle = "#6a6055";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = r() * w, y = r() * h, rad = 5 + r() * 8;
      g.fillStyle = `hsl(${25 + r() * 30}, ${6 + r() * 8}%, ${34 + r() * 22}%)`;
      g.beginPath();
      g.ellipse(x, y, rad, rad * (0.7 + r() * 0.3), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });

// Courtyard: brick and stone paving with a planted bed, 4 x 4 m.
export const patioTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(31);
    g.fillStyle = "#8b6a4e";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16)
      for (let x = (y / 16) % 2 ? -16 : 0; x < w; x += 32) {
        g.fillStyle = `hsl(${16 + r() * 10}, ${30 + r() * 15}%, ${34 + r() * 12}%)`;
        g.fillRect(x + 1, y + 1, 30, 14);
      }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(60,90,40,${r() * 0.25})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
  });

// ---------------------------------------------------------------------------
// Colonial house on a lot. Lot frame: origin at the middle of the street front, local +z toward the
// street (yaw), local x along the front. Width W along the street, depth Dp into the block.
// Juan y Ulloa (1748): houses of adobe, "seldom without a balcony toward the street", low narrow
// doors and windows. Rooms in ranges around a courtyard is the usual Spanish-American plan (estimate).
export function colonialHouse(b, { x, z, yaw, W, Dp, ground, storeys = 2, color, roof = "teja", sideRange = 1, rand }) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  // local (lx, lz) -> world. Local +z = (sin yaw, cos yaw).
  const P = (lx, lz) => [x + lx * cy + lz * sy, z - lx * sy + lz * cy];
  const FD = 6.5 + rand() * 1.2; // front range depth
  // Seat each range on the ground at its middle (stepped roofs on slopes); walls run 7 m below.
  const gAt = (lx, lz) => ground(...P(lx, lz));
  const base = gAt(0, 0.2);
  const H = storeys === 2 ? 6.4 + rand() * 0.6 : 3.4 + rand() * 0.5;
  const below = 7;
  const rk = roof === "teja" ? "teja" : "thatch";
  const tileCol = roof !== "teja" ? new THREE.Color().setHSL(0.11, 0.25, 0.75 + rand() * 0.2) : new THREE.Color().setHSL(0.04 + rand() * 0.03, 0.35 + rand() * 0.2, 0.42 + rand() * 0.2);
  // Front range.
  let [wx, wz] = P(0, -FD / 2);
  b.box("plaster", { x: wx, y: base - below, z: wz, w: W - 0.3, h: H + below, d: FD, yaw, color, tu: 4, tv: 8, vOff: -below });
  b.gable(rk, "plaster", { x: wx, y: base + H, z: wz, L: W - 0.3, D: FD, yaw, o: 0.9, color: tileCol, endColor: color });
  // Street front: door (zaguán), windows, balcony.
  const fz = 0.03;
  const doorAt = (rand() - 0.5) * (W - 6);
  [wx, wz] = P(doorAt, fz);
  b.quad("door", { x: wx, y: base, z: wz, w: 2.3, h: 3.1, yaw });
  const nWin = Math.max(1, Math.floor((W - 4) / 4));
  for (let i = 0; i < nWin; i++) {
    const lx = -W / 2 + (i + 0.5) * (W / nWin);
    if (Math.abs(lx - doorAt) < 2.4) continue;
    [wx, wz] = P(lx, fz);
    b.quad("win", { x: wx, y: base + 1.1, z: wz, w: 1.0, h: 1.4, yaw });
  }
  if (storeys === 2) {
    // Balcony on the upper floor: wooden floor on joists, balustrade, shutters behind.
    const bw = Math.min(W - 2.5, 3 + rand() * (W - 4));
    const bx = (rand() - 0.5) * (W - bw - 1.5);
    [wx, wz] = P(bx, 0.5);
    b.box("wood", { x: wx, y: base + 3.45, z: wz, w: bw, h: 0.18, d: 1.0, yaw, tu: 2, tv: 2 });
    [wx, wz] = P(bx, 0.98);
    b.quad("rail", { x: wx, y: base + 3.63, z: wz, w: bw, h: 0.95, yaw });
    for (const s of [-1, 1]) {
      [wx, wz] = P(bx + (s * bw) / 2, 0.5);
      b.quad("rail", { x: wx, y: base + 3.63, z: wz, w: 0.96, h: 0.95, yaw: yaw + (s * Math.PI) / 2 });
    }
    const nd = Math.max(1, Math.round(bw / 2.6));
    for (let i = 0; i < nd; i++) {
      [wx, wz] = P(bx - bw / 2 + (i + 0.5) * (bw / nd), fz);
      b.quad("shutter", { x: wx, y: base + 3.65, z: wz, w: 1.05, h: 2.1, yaw });
    }
    // Upper windows elsewhere on the front.
    for (let i = 0; i < nWin; i++) {
      const lx = -W / 2 + (i + 0.5) * (W / nWin);
      if (Math.abs(lx - bx) < bw / 2 + 0.8) continue;
      [wx, wz] = P(lx, fz);
      b.quad("win", { x: wx, y: base + 4.2, z: wz, w: 0.9, h: 1.3, yaw });
    }
  }
  // Courtyard ranges (one storey): one side, and the back, around a paved patio.
  const SD = 4.8;
  const backD = Dp - FD;
  if (backD > 9) {
    const h2 = 3.3 + rand() * 0.4;
    const sideX = sideRange > 0 ? W / 2 - SD / 2 - 0.15 : -W / 2 + SD / 2 + 0.15;
    const sideL = backD - SD;
    [wx, wz] = P(sideX, -FD - sideL / 2);
    let b2 = gAt(sideX, -FD - sideL / 2);
    b.box("plaster", { x: wx, y: b2 - below, z: wz, w: SD, h: h2 + below, d: sideL, yaw, color, tv: 8, vOff: -below });
    b.gable(rk, null, { x: wx, y: b2 + h2, z: wz, L: sideL, D: SD, yaw: yaw + Math.PI / 2, o: 0.6, color: tileCol });
    [wx, wz] = P(0, -Dp + SD / 2);
    b2 = gAt(0, -Dp + SD / 2);
    b.box("plaster", { x: wx, y: b2 - below, z: wz, w: W - 0.3, h: h2 + below, d: SD, yaw, color, tv: 8, vOff: -below });
    b.gable(rk, "plaster", { x: wx, y: b2 + h2, z: wz, L: W - 0.3, D: SD, yaw, o: 0.6, color: tileCol, endColor: color });
    // Patio floor.
    const pw = W - SD - 0.6;
    [wx, wz] = P(sideRange > 0 ? -SD / 2 : SD / 2, -FD - (backD - SD) / 2);
    b.floor("patio", { x: wx, y: ground(wx, wz) + 0.08, z: wz, w: pw, d: backD - SD, yaw });
    return { patio: [wx, wz], H };
  }
  return { patio: null, H };
}

// A church: nave with tile roof, optional towers, dome and stone front. Front faces yaw (local +z).
// Proportions are estimates unless the scene says otherwise.
export function church(b, { x, z, yaw, L, W, H, base, towers = 1, towerH = 26, dome = false, front = "stone", rand, roofColor }) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const P = (lx, lz) => [x + lx * cy + lz * sy, z - lx * sy + lz * cy];
  const below = 9;
  const wallCol = new THREE.Color(0.95, 0.93, 0.88);
  const tc = roofColor ?? new THREE.Color().setHSL(0.04, 0.4, 0.5);
  let [wx, wz] = P(0, -L / 2);
  b.box("plaster", { x: wx, y: base - below, z: wz, w: W, h: H + below, d: L, yaw, color: wallCol, tv: 8, vOff: -below });
  // Ridge along the nave (local z).
  b.gable("teja", null, { x: wx, y: base + H, z: wz, L, D: W, yaw: yaw + Math.PI / 2, rise: W * 0.28, o: 0.5, color: tc });
  // Buttresses along the sides.
  for (let i = 1; i < Math.floor(L / 9); i++)
    for (const s of [-1, 1]) {
      [wx, wz] = P((s * (W + 1.6)) / 2, -i * 9);
      b.box("stone", { x: wx, y: base - below, z: wz, w: 1.6, h: H * 0.8 + below, d: 1.8, yaw, tv: 4 });
    }
  // Front: a stone (or plaster) frontispiece rising above the roof line.
  const fk = front === "stone" ? "stoneLight" : "plaster";
  [wx, wz] = P(0, 0.6);
  b.box(fk, { x: wx, y: base - below, z: wz, w: W + 1.2, h: H + 4 + below, d: 1.4, yaw, color: wallCol, vOff: -below });
  [wx, wz] = P(0, 1.33);
  b.quad("door", { x: wx, y: base, z: wz, w: 3.4, h: 5.6, yaw });
  b.quad("win", { x: wx, y: base + H - 3.5, z: wz, w: 2.2, h: 2.8, yaw });
  if (dome) {
    [wx, wz] = P(0, -L * 0.72);
    b.box("plaster", { x: wx, y: base + H - 1, z: wz, w: W * 0.62, h: 3.5, d: W * 0.62, yaw, color: wallCol, tv: 8 });
    const dg = new THREE.SphereGeometry(W * 0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    b.geo("teja", dg, { x: wx, y: base + H + 2.5, z: wz, yaw, color: new THREE.Color().setHSL(0.04, 0.3, 0.55) });
    const lg = new THREE.CylinderGeometry(1.1, 1.1, 2.4, 8).translate(0, 1.2, 0);
    b.geo("plaster", lg, { x: wx, y: base + H + 2.5 + W * 0.34, z: wz, yaw, color: wallCol });
  }
  // Towers at the front corners.
  const tw = Math.max(5.5, W * 0.3);
  const sides = towers === 2 ? [-1, 1] : towers === 1 ? [rand() < 0.5 ? -1 : 1] : [];
  for (const s of sides) {
    [wx, wz] = P((s * (W + tw)) / 2 - s * 0.2, -tw / 2 + 1.2);
    b.box(fk, { x: wx, y: base - below, z: wz, w: tw, h: towerH + below, d: tw, yaw, color: wallCol, vOff: -below });
    // Belfry: open arches suggested by dark quads on each face, then a cap.
    for (let k = 0; k < 4; k++) {
      const a = yaw + (k * Math.PI) / 2;
      const ox = Math.sin(a) * (tw / 2 + 0.03), oz = Math.cos(a) * (tw / 2 + 0.03);
      b.quad("dark", { x: wx + ox, y: base + towerH - 5.2, z: wz + oz, w: tw * 0.45, h: 3.4, yaw: a, color: new THREE.Color(0.1, 0.08, 0.07) });
    }
    b.box(fk, { x: wx, y: base + towerH, z: wz, w: tw + 0.6, h: 0.6, d: tw + 0.6, yaw, color: wallCol });
    b.pyramid("teja", { x: wx, y: base + towerH + 0.6, z: wz, w: tw * 0.95, h: tw * 0.7, yaw, color: tc });
  }
  return { front: P(0, 2), back: P(0, -L) };
}

// ---------------------------------------------------------------------------
// Figures (Crowd parts). Heights: men ~1.62 m, women ~1.50 m (estimates for the period).

const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
const cloth = () => clothTexture();
const skinMat = (hex) => M({ color: hex, roughness: 0.7 });
const head = (y = 1.5, s = 1) => at(sph(0.098 * s), 0, y, 0.005, 0, 0, 0, 1, 1.15, 1);
// Face (see faceGeo): shading shell, brow, ears and nose with the head; eyes, brows and mouth dark.
const faceR = (s) => ({ r: [0.098 * s, 0.1127 * s, 0.098 * s], jaw: false });
const headF = (y = 1.5, s = 1) => [head(y, s), ...faceGeo(y, 0.005, { ...faceR(s), nose: true }).skin];
const faceD = (y = 1.5, s = 1) => ({ geo: merge(faceGeo(y, 0.005, faceR(s)).dark), mat: M({ color: 0x1c120d, roughness: 0.6 }) });

// Indigenous man in Quito. Juan y Ulloa: white cotton drawers, a black cotton frock and a capisayo.
export function indioKind({ hat = false } = {}) {
  return [
    { geo: merge([at(cyl(0.05, 0.05, 0.46), -0.08, 0.23, 0), at(cyl(0.05, 0.05, 0.46), 0.08, 0.23, 0),
      at(cyl(0.04, 0.043, 0.3), -0.23, 0.86, 0.04, 0.2, 0, 0.1), at(cyl(0.04, 0.043, 0.3), 0.23, 0.86, 0.04, 0.2, 0, -0.1),
      at(cyl(0.045, 0.05, 0.08), 0, 1.42, 0), ...headF(1.5)]), mat: skinMat(0xffffff), skin: true },
    // Drawers (white cotton).
    { geo: merge([at(cyl(0.075, 0.07, 0.36), -0.085, 0.6, 0), at(cyl(0.075, 0.07, 0.36), 0.085, 0.6, 0)]),
      mat: M({ map: cloth(), color: 0xe9e4d8 }) },
    // Frock (dark), knee length.
    { geo: merge([at(cyl(0.17, 0.22, 0.62), 0, 1.06, 0)]), mat: M({ map: cloth() }), tint: true },
    // Capisayo over the shoulders, open at the sides.
    { geo: merge([at(cyl(0.2, 0.33, 0.42), 0, 1.16, 0, 0, 0, 0, 1, 1, 0.72)]), mat: M({ map: cloth() }), tint2: true },
    { geo: merge([at(cap(0.104), 0, 1.53, -0.01), at(cyl(0.07, 0.05, 0.32), 0, 1.33, -0.07)]), mat: M({ color: 0x14100d }) },
    ...(hat ? [{ geo: merge([at(cyl(0.22, 0.22, 0.02, 14), 0, 1.62, 0), at(cyl(0.1, 0.11, 0.11, 10), 0, 1.68, 0)]), mat: M({ color: 0x2b2520 }) }] : []),
    faceD(1.5),
  ];
}

// Indigenous woman: wrap skirt (anaco), shawl (lliclla) pinned at the chest, long hair; load on the back optional.
export function indiaKind({ load = false } = {}) {
  return [
    { geo: merge([at(cyl(0.04, 0.04, 0.12), -0.07, 0.06, 0.02), at(cyl(0.04, 0.04, 0.12), 0.07, 0.06, 0.02),
      at(cyl(0.035, 0.04, 0.28), -0.2, 0.84, 0.06, 0.4, 0, 0.12), at(cyl(0.035, 0.04, 0.28), 0.2, 0.84, 0.06, 0.4, 0, -0.12),
      at(cyl(0.04, 0.045, 0.07), 0, 1.33, 0), ...headF(1.41, 0.95)]), mat: skinMat(0xffffff), skin: true },
    { geo: merge([at(cyl(0.16, 0.24, 0.84, 7), 0, 0.53, 0)]), mat: M({ map: cloth() }), tint: true },
    { geo: merge([at(cyl(0.17, 0.25, 0.38), 0, 1.1, 0)]), mat: M({ map: cloth() }), tint2: true },
    { geo: merge([at(cap(0.1), 0, 1.44, -0.01), at(cyl(0.06, 0.04, 0.5), 0, 1.15, -0.09)]), mat: M({ color: 0x120e0b }) },
    ...(load ? [{ geo: merge([at(sph(0.2, 7, 5), 0, 1.12, -0.24, 0, 0, 0, 1, 1.1, 0.8)]), mat: M({ map: cloth(), color: 0xb08a5a }) }] : []),
    faceD(1.41, 0.95),
  ];
}

// Mestizo man. Juan y Ulloa: mestizos "wear blue cloth, manufactured in this country": a long cape and a hat.
export function mestizoKind() {
  return [
    { geo: merge([at(cyl(0.045, 0.05, 0.08), 0, 1.42, 0), ...headF(1.5)]), mat: skinMat(0xffffff), skin: true },
    { geo: merge([at(cyl(0.05, 0.05, 0.55), -0.085, 0.28, 0), at(cyl(0.05, 0.05, 0.55), 0.085, 0.28, 0)]), mat: M({ color: 0x2b2722 }) },
    { geo: merge([at(cyl(0.16, 0.18, 0.45), 0, 1.15, 0), at(cyl(0.18, 0.16, 0.25), 0, 0.78, 0)]), mat: M({ map: cloth(), color: 0x6b5a48 }) },
    { geo: merge([at(cyl(0.2, 0.36, 0.86, 8), 0, 0.98, -0.02)]), mat: M({ map: cloth() }), tint: true },
    { geo: merge([at(cyl(0.24, 0.24, 0.02, 14), 0, 1.62, 0), at(cyl(0.1, 0.11, 0.12, 10), 0, 1.68, 0)]), mat: M({ color: 0x231d18 }) },
    faceD(1.5),
  ];
}

// Spaniard or creole in 18th-century dress: knee-length coat, breeches, stockings, three-cornered hat.
export function caballeroKind({ cape = false } = {}) {
  return [
    { geo: merge([at(cyl(0.045, 0.05, 0.08), 0, 1.44, 0), ...headF(1.52)]), mat: skinMat(0xd6ac8c) },
    { geo: merge([at(cyl(0.048, 0.05, 0.5), -0.085, 0.25, 0), at(cyl(0.048, 0.05, 0.5), 0.085, 0.25, 0)]), mat: M({ color: 0xd8d2c4 }) },
    { geo: merge([at(cyl(0.16, 0.25, 0.9, 8), 0, 0.95, 0),
      at(cyl(0.045, 0.05, 0.55), -0.23, 1.08, 0, 0, 0, 0.12), at(cyl(0.045, 0.05, 0.55), 0.23, 1.08, 0, 0, 0, -0.12)]),
      mat: M({ map: cloth() }), tint: true },
    ...(cape ? [{ geo: merge([at(cyl(0.2, 0.34, 0.8, 8), 0, 1.0, -0.03)]), mat: M({ map: cloth(), color: 0x1d1a18 }) }] : []),
    // Tricorne: a low crown and an upturned three-cornered brim.
    { geo: merge([at(cyl(0.1, 0.105, 0.1, 10), 0, 1.65, 0), at(cyl(0.21, 0.19, 0.06, 3), 0, 1.63, 0, 0, Math.PI, 0)]), mat: M({ color: 0x15120f }) },
    { geo: merge([at(cyl(0.012, 0.012, 0.8, 4), -0.2, 0.62, -0.06, 0.35, 0, 0.1)]), mat: M({ color: 0xb0b0b0, metalness: 0.8, roughness: 0.4 }) },
    faceD(1.52),
  ];
}

// Woman of the city in a long skirt and a dark mantle over head and shoulders (estimate from period dress).
export function damaKind() {
  return [
    { geo: merge([at(cyl(0.04, 0.045, 0.07), 0, 1.33, 0), ...headF(1.41, 0.95)]), mat: skinMat(0xffffff), skin: true },
    { geo: merge([at(cyl(0.17, 0.36, 0.92, 9), 0, 0.46, 0)]), mat: M({ map: cloth() }), tint: true },
    { geo: merge([at(cyl(0.15, 0.27, 0.6, 9), 0, 1.12, -0.01), at(sph(0.125, 8, 5), 0, 1.45, -0.045, 0, 0, 0, 1, 1.05, 1)]), mat: M({ map: cloth(), color: 0x191514 }) },
    faceD(1.41, 0.95),
  ];
}

// Friar: full-length habit with hood and cord. Color by order (tint).
export function frailKind() {
  return [
    { geo: merge([at(cyl(0.045, 0.05, 0.08), 0, 1.42, 0), ...headF(1.5)]), mat: skinMat(0xcfa587) },
    { geo: merge([at(cyl(0.17, 0.29, 1.4, 8), 0, 0.72, 0), at(cyl(0.2, 0.21, 0.22, 8), 0, 1.33, -0.01),
      at(cyl(0.05, 0.06, 0.55), -0.2, 1.05, 0.08, 0.6, 0, 0.1), at(cyl(0.05, 0.06, 0.55), 0.2, 1.05, 0.08, 0.6, 0, -0.1)]),
      mat: M({ map: cloth() }), tint: true },
    { geo: merge([at(new THREE.TorusGeometry(0.2, 0.012, 3, 10), 0, 0.98, 0, Math.PI / 2), at(cyl(0.01, 0.01, 0.5, 3), 0.12, 0.72, 0.16)]), mat: M({ color: 0xe6e0d0 }) },
    faceD(1.5),
  ];
}

// Judge (oidor) of the Audiencia, 16th century: long black gown (garnacha), white ruff, black cap.
export function oidorKind() {
  return [
    { geo: merge([at(cyl(0.045, 0.05, 0.08), 0, 1.44, 0), ...headF(1.52)]), mat: skinMat(0xd6ac8c) },
    { geo: merge([at(cyl(0.17, 0.3, 1.42, 8), 0, 0.72, 0), at(cyl(0.05, 0.06, 0.6), -0.22, 1.0, 0.05, 0.3, 0, 0.12), at(cyl(0.05, 0.06, 0.6), 0.22, 1.0, 0.05, 0.3, 0, -0.12),
      at(cyl(0.1, 0.11, 0.08, 10), 0, 1.66, 0)]), mat: M({ map: cloth(), color: 0x161414 }) },
    { geo: merge([at(cyl(0.15, 0.15, 0.07, 12), 0, 1.4, 0)]), mat: M({ color: 0xf1ede4 }) },
    faceD(1.52),
  ];
}

// 16th-century Spaniard: doublet and breeches, cape and soft cap (gorra).
export function vecino16Kind() {
  return [
    { geo: merge([at(cyl(0.045, 0.05, 0.08), 0, 1.44, 0), ...headF(1.52)]), mat: skinMat(0xd6ac8c) },
    { geo: merge([at(cyl(0.05, 0.055, 0.58), -0.085, 0.29, 0), at(cyl(0.05, 0.055, 0.58), 0.085, 0.29, 0)]), mat: M({ color: 0x2a2420 }) },
    { geo: merge([at(cyl(0.17, 0.19, 0.5, 8), 0, 1.15, 0), at(cyl(0.21, 0.17, 0.3, 8), 0, 0.78, 0)]), mat: M({ map: cloth() }), tint: true },
    { geo: merge([at(cyl(0.21, 0.3, 0.6, 8), 0, 1.15, -0.04, 0, 0, 0, 1, 1, 0.8)]), mat: M({ map: cloth(), color: 0x1e1a18 }) },
    { geo: merge([at(cyl(0.13, 0.11, 0.07, 10), 0, 1.65, 0)]), mat: M({ color: 0x15120f }) },
    faceD(1.52),
  ];
}

// Arquebusier, 1590s: morion helmet, breastplate, arquebus on the shoulder.
export function arcabuceroKind() {
  return [
    ...vecino16Kind().slice(0, 3),
    { geo: merge([at(cap(0.13), 0, 1.6, 0, 0, 0, 0, 1, 1.3, 1.15), at(cyl(0.24, 0.24, 0.015, 14), 0, 1.6, 0, 0, 0, 0, 1, 1, 0.6),
      at(new THREE.BoxGeometry(0.02, 0.08, 0.26), 0, 1.75, 0), at(cyl(0.18, 0.2, 0.36, 10), 0, 1.18, 0.01)]),
      mat: M({ color: 0xa9adb3, metalness: 0.85, roughness: 0.35 }) },
    { geo: merge([at(cyl(0.016, 0.02, 1.3, 5), 0.2, 1.38, -0.05, -0.9, 0, 0)]), mat: M({ color: 0x3a2a1c }) },
    faceD(1.52),
  ];
}

// Soldier, 1760s: blue coat, white breeches, tricorne, musket.
export function soldado18Kind() {
  return [
    { geo: merge([at(cyl(0.045, 0.05, 0.08), 0, 1.44, 0), ...headF(1.52)]), mat: skinMat(0xffffff), skin: true },
    { geo: merge([at(cyl(0.05, 0.05, 0.52), -0.085, 0.26, 0), at(cyl(0.05, 0.05, 0.52), 0.085, 0.26, 0)]), mat: M({ color: 0xe0dccf }) },
    { geo: merge([at(cyl(0.16, 0.24, 0.86, 8), 0, 0.97, 0)]), mat: M({ map: cloth(), color: 0x24325a }) },
    { geo: merge([at(cyl(0.1, 0.105, 0.1, 10), 0, 1.65, 0), at(cyl(0.21, 0.19, 0.06, 3), 0, 1.63, 0, 0, Math.PI, 0)]), mat: M({ color: 0x15120f }) },
    { geo: merge([at(cyl(0.014, 0.018, 1.45, 5), 0.18, 1.2, 0.02, 0.1, 0, 0)]), mat: M({ color: 0x4a3626 }) },
    faceD(1.52),
  ];
}

// Worker seated at a loom or with a spindle.
export function seatedKind() {
  return [
    { geo: merge([at(cyl(0.045, 0.05, 0.08), 0, 1.1, 0), ...headF(1.18), at(cyl(0.045, 0.045, 0.42), -0.09, 0.22, 0.38), at(cyl(0.045, 0.045, 0.42), 0.09, 0.22, 0.38),
      at(cyl(0.04, 0.043, 0.4), -0.2, 0.78, 0.18, -1.0, 0, 0.1), at(cyl(0.04, 0.043, 0.4), 0.2, 0.78, 0.18, -1.0, 0, -0.1)]), mat: skinMat(0xffffff), skin: true },
    { geo: merge([at(cyl(0.16, 0.2, 0.55), 0, 0.8, 0), at(cyl(0.075, 0.075, 0.42), -0.09, 0.46, 0.18, Math.PI / 2), at(cyl(0.075, 0.075, 0.42), 0.09, 0.46, 0.18, Math.PI / 2)]), mat: M({ map: cloth() }), tint: true },
    { geo: merge([at(cap(0.1), 0, 1.21, -0.01), at(cyl(0.06, 0.04, 0.3), 0, 1.03, -0.08)]), mat: M({ color: 0x14100d }) },
    faceD(1.18),
  ];
}

// Pack mule with a pack saddle and two bales of cloth (Juan y Ulloa: "innumerable droves of mules").
export function mulaKind() {
  return [
    { geo: merge([
      at(sph(0.42, 10, 8), 0, 0.98, 0, 0, 0, 0, 0.6, 0.68, 1.45),
      at(cyl(0.11, 0.17, 0.62, 7), 0, 1.25, 0.6, -0.75, 0, 0),
      at(new THREE.BoxGeometry(0.17, 0.2, 0.5), 0, 1.42, 0.88, 0.7, 0, 0),
      at(new THREE.BoxGeometry(0.04, 0.22, 0.06), -0.06, 1.68, 0.73, -0.2, 0, -0.2), at(new THREE.BoxGeometry(0.04, 0.22, 0.06), 0.06, 1.68, 0.73, -0.2, 0, 0.2),
      ...[[-0.14, 0.42], [0.14, 0.42], [-0.14, -0.45], [0.14, -0.45]].map(([x, z]) => at(cyl(0.04, 0.05, 0.8), x, 0.4, z)),
      at(cyl(0.03, 0.06, 0.55), 0, 0.82, -0.7, 0.4, 0, 0),
    ]), mat: M({ roughness: 0.7 }), tint: true },
    { geo: merge([at(new THREE.BoxGeometry(0.55, 0.12, 0.75), 0, 1.3, -0.02),
      at(new THREE.BoxGeometry(0.28, 0.42, 0.62), -0.36, 1.12, -0.02), at(new THREE.BoxGeometry(0.28, 0.42, 0.62), 0.36, 1.12, -0.02)]),
      mat: M({ map: cloth(), color: 0xb9a27c }), tint2: true },
  ];
}

// Sheep (wool for the obrajes).
export function ovejaKind() {
  return [
    { geo: merge([at(sph(0.32, 8, 6), 0, 0.55, 0, 0, 0, 0, 0.75, 0.75, 1.15)]), mat: M({ roughness: 1 }), tint: true },
    { geo: merge([at(sph(0.1, 6, 5), 0, 0.68, 0.38, 0, 0, 0, 0.8, 0.9, 1.3),
      ...[[-0.1, 0.2], [0.1, 0.2], [-0.1, -0.2], [0.1, -0.2]].map(([x, z]) => at(cyl(0.025, 0.025, 0.36), x, 0.18, z))]), mat: M({ color: 0x2a2520 }) },
  ];
}

// ---------------------------------------------------------------------------
// Small helpers.

export function glowTex() {
  return canvasTexture(64, 64, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(255,200,110,1)");
    grad.addColorStop(0.35, "rgba(255,130,40,0.55)");
    grad.addColorStop(1, "rgba(255,90,20,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}

// Torch glows (billboards) that follow crowd members; call update(dt) each frame.
export function torches(site, parent, crowd, idxs, ground) {
  const tex = glowTex();
  const group = new THREE.Group();
  parent.add(group);
  const items = idxs.map((i) => {
    const s = billboard(tex, { blending: THREE.AdditiveBlending });
    s.scale.set(1.6, 2.2, 1);
    group.add(s);
    return { s, i, t: Math.random() * 10 };
  });
  return {
    group,
    update(dt) {
      if (!group.visible) return;
      const b = (-site.map.getBearing() * Math.PI) / 180;
      for (const it of items) {
        it.t += dt;
        const i = it.i;
        // Ahead and to the right (Crowd draws figures mirrored: the right hand is at local -x).
        const x = crowd.x[i] + Math.sin(crowd.heading[i] - 0.6) * 0.3;
        const z = crowd.z[i] + Math.cos(crowd.heading[i] - 0.6) * 0.3;
        it.s.visible = !!crowd.visible[i];
        it.s.position.set(x, ground(x, z) + 2.05, z);
        it.s.rotation.y = b;
        const f = 0.85 + Math.sin(it.t * 11) * 0.1 + Math.sin(it.t * 27) * 0.06;
        it.s.scale.set(1.6 * f, 2.2 * f, 1);
      }
    },
  };
}

// Aim an addSun() light: azimuth from north clockwise, elevation in degrees.
export function aimSun(sun, azimuth, elevation, d = 600) {
  const az = (azimuth * Math.PI) / 180;
  const el = (elevation * Math.PI) / 180;
  sun.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, -Math.cos(az) * Math.cos(el) * d);
}

// Native trees for the period (no eucalyptus before the 1860s): capulí, aliso, molle, as rounded crowns.
export function treeMeshes(parent, count, { seed = 3 } = {}) {
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.24, 3.4, 6).translate(0, 1.2, 0), new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 }), count);
  const crownGeo = merge([
    at(new THREE.IcosahedronGeometry(2.2, 1), 0, 4.1, 0),
    at(new THREE.IcosahedronGeometry(1.6, 1), 1.1, 3.5, 0.4),
    at(new THREE.IcosahedronGeometry(1.5, 1), -0.9, 3.7, -0.6),
  ]);
  const leaf = canvasTexture(128, 128, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#3d5a2c";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `hsla(${85 + r() * 40}, ${30 + r() * 25}%, ${16 + r() * 26}%, 0.8)`;
      g.fillRect(r() * w, r() * h, 3, 3);
    }
  });
  const crown = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ map: leaf, roughness: 1, flatShading: true }), count);
  trunk.castShadow = crown.castShadow = true;
  crown.receiveShadow = true;
  trunk.frustumCulled = crown.frustumCulled = false;
  parent.add(trunk, crown);
  return { trunk, crown };
}

// Swap the draped ground to a matte (Lambert) material: no sun glint on the period ground.
export function matteGround(ground) {
  const o = ground.mesh.material;
  ground.mesh.material = new THREE.MeshLambertMaterial({
    map: o.map, alphaMap: o.alphaMap, transparent: true, alphaTest: o.alphaTest,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  return ground.mesh.material;
}

// Terrain samples change as finer elevation tiles stream in, without the site's origin altitude
// changing, so a ground draped earlier can end up meters off. Every couple of seconds, compare a few
// ground vertices with the current terrain and call redo() when they disagree.
export function watchDrape(site, ground, lift, redo) {
  const pos = ground.mesh.geometry.attributes.position;
  const idx = [];
  for (let k = 0; k < 24; k++) idx.push(Math.floor(((k + 0.5) / 24) * pos.count));
  let t = 0;
  site.onUpdate((dt) => {
    t += dt;
    if (t < 2 || site.map.isMoving()) return;
    t = 0;
    let worst = 0;
    for (const i of idx) {
      const y = site.groundAt(pos.getX(i), pos.getZ(i));
      if (y == null) return;
      worst = Math.max(worst, Math.abs(y + lift - pos.getY(i)));
    }
    if (worst > 0.6) redo();
  });
}
