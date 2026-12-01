// Portete de Tarqui, 26–27 February 1829. The pass between the Tarqui valley (north-east, toward Cuenca)
// and Girón (south-west). Sources (see /capitulo-6/fuentes): Plaza's Peruvian vanguard, about 900
// infantry without cavalry or artillery, held the pass; Sucre marched at night in the rain with about
// 3,600 men; the Rifles battalion fought Piedrahíta's men by mistake in the dark; Flores crossed a wood
// with the Caracas and Yaguachi battalions; Plaza held about three hours and fell back toward Girón;
// the Húsares de Junín broke the Cedeño squadron; the Peruvians formed on the plain beyond the pass.
// Exact positions, the side Flores came from and the uniforms are estimates. Each figure ~ 2 men.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Flags, flagTex, Smoke, rain, glows, soldierParts, riderParts, hsl, horseColor, lazyBuild, keepRedraping, maxDrape } from "@scenes/ch6-common";

// The hamlet of El Portete, in the pass (the battle monument stands ~400 m south-west).
export const ORIGIN = [-79.1068, -3.1049];
const SIZE = 3000;

// The old road from Cuenca (north-east) to Girón (south-west), approximate.
const ROAD = [[1300, -1400], [700, -760], [300, -330], [40, -40], [-180, 260], [-420, 640], [-650, 1000], [-900, 1400]];
const NE = Math.atan2(0.72, -0.69); // heading toward the Tarqui valley
const SW = NE + Math.PI;
// Points along the road, by distance from the pass (positive = toward Cuenca).
function along(d) {
  // Piecewise: walk from the pass point index 3.
  const pts = d >= 0 ? ROAD.slice(0, 4).reverse() : ROAD.slice(3);
  let left = Math.abs(d);
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= L) return [a[0] + ((b[0] - a[0]) * left) / L, a[1] + ((b[1] - a[1]) * left) / L, Math.atan2(b[0] - a[0], b[1] - a[1])];
    left -= L;
  }
  const b = pts[pts.length - 1];
  return [b[0], b[1], 0];
}

const groundTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(1829);
    const k = w / SIZE;
    const P = ([x, z]) => [(x + SIZE / 2) * k, (z + SIZE / 2) * k];
    // Grassland and páramo tussock: soft large-scale patches, then fine grass texture on top.
    g.fillStyle = "#7a7c4c";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 20 + r() * 90;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = [[110, 112, 66], [96, 104, 58], [128, 120, 78], [86, 94, 54], [120, 108, 74]][(r() * 5) | 0];
      grad.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0.45)`);
      grad.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 260000; i++) {
      const x = r() * w;
      const y = r() * h;
      g.strokeStyle = `hsla(${50 + r() * 30}, ${20 + r() * 20}%, ${24 + r() * 30}%, ${0.25 + r() * 0.35})`;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 2, y - 1 - r() * 2);
      g.stroke();
    }
    // Road, muddy after the rain.
    g.strokeStyle = "rgba(112,92,68,0.95)";
    g.lineWidth = 6 * k;
    g.lineJoin = "round";
    g.beginPath();
    ROAD.map(P).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.stroke();
    g.strokeStyle = "rgba(80,65,48,0.5)";
    g.lineWidth = 2 * k;
    g.stroke();
  });

// Detail patch over the pass: [center x, center z, size] and its texture (wet grass, tussocks, stones,
// the muddy road with ruts and puddles after the rain).
const DETAIL = [50, -50, 420];
const detailTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(2701);
    const k = w / DETAIL[2];
    const P = ([x, z]) => [(x - DETAIL[0] + DETAIL[2] / 2) * k, (z - DETAIL[1] + DETAIL[2] / 2) * k];
    g.fillStyle = "#7a7c4c";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 30 + r() * 160;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = [[110, 112, 66], [96, 104, 58], [128, 120, 78], [86, 94, 54], [120, 108, 74]][(r() * 5) | 0];
      grad.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0.45)`);
      grad.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Short grass blades.
    for (let i = 0; i < 300000; i++) {
      const x = r() * w;
      const y = r() * h;
      g.strokeStyle = `hsla(${52 + r() * 30}, ${22 + r() * 22}%, ${22 + r() * 32}%, ${0.3 + r() * 0.4})`;
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 2.5, y - 1 - r() * 2.5);
      g.stroke();
    }
    // Páramo grass tussocks (pajonal), straw-coloured.
    for (let i = 0; i < 5000; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 1 + r() * 1.4;
      for (let j = 0; j < 12; j++) {
        const a = r() * Math.PI * 2;
        g.strokeStyle = `hsla(${42 + r() * 14}, ${25 + r() * 20}%, ${38 + r() * 25}%, 0.7)`;
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * rad * 1.6, y + Math.sin(a) * rad - rad * 0.4);
        g.stroke();
      }
    }
    // Stones.
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `hsl(35, 6%, ${38 + r() * 22}%)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 0.8 + r() * 2, 0.6 + r() * 1.4, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // The road: mud, two ruts, puddles.
    const path = () => {
      g.beginPath();
      ROAD.map(P).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    };
    g.lineJoin = g.lineCap = "round";
    g.strokeStyle = "rgba(104,86,62,0.6)";
    g.lineWidth = 7.5 * k;
    path();
    g.stroke();
    g.strokeStyle = "rgba(112,92,68,0.95)";
    g.lineWidth = 5.5 * k;
    path();
    g.stroke();
    for (const off of [-1.1, 1.1]) {
      g.save();
      g.translate(off * k * 0.7, off * k * 0.7);
      g.strokeStyle = "rgba(70,56,40,0.7)";
      g.lineWidth = 0.4 * k;
      path();
      g.stroke();
      g.restore();
    }
    for (let i = 0; i < 160; i++) {
      const t = r();
      const seg = Math.min(ROAD.length - 2, (t * (ROAD.length - 1)) | 0);
      const f = t * (ROAD.length - 1) - seg;
      const [x, y] = P([ROAD[seg][0] + (ROAD[seg + 1][0] - ROAD[seg][0]) * f + (r() - 0.5) * 4, ROAD[seg][1] + (ROAD[seg + 1][1] - ROAD[seg][1]) * f + (r() - 0.5) * 4]);
      g.fillStyle = `rgba(${120 + r() * 30},${125 + r() * 30},${130 + r() * 30},0.55)`;
      g.beginPath();
      g.ellipse(x, y, 2 + r() * 6, 1.5 + r() * 3, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // Hoof and boot prints along the road.
    for (let i = 0; i < 4000; i++) {
      const t = r();
      const seg = Math.min(ROAD.length - 2, (t * (ROAD.length - 1)) | 0);
      const f = t * (ROAD.length - 1) - seg;
      const [x, y] = P([ROAD[seg][0] + (ROAD[seg + 1][0] - ROAD[seg][0]) * f + (r() - 0.5) * 5, ROAD[seg][1] + (ROAD[seg + 1][1] - ROAD[seg][1]) * f + (r() - 0.5) * 5]);
      g.fillStyle = "rgba(60,46,32,0.5)";
      g.fillRect(x, y, 1.2, 1.6);
    }
  });

// ---- Vegetation ----------------------------------------------------------------------------------
// Native species of the high Andean valleys around Cuenca (~2,700 m), none of them introduced:
//  aliso (Alnus acuminata): 10-15 m, straight pale-grey trunk, oval crown of dark green leaves;
//  quishuar (Buddleja incana): 4-8 m, twisted brown trunk, rounded grey-green crown;
//  chilca (Baccharis latifolia): shrub 1.5-2.5 m, bright green.
// The species fit the place; where each one stood in 1829 is an estimate.
const SPECIES = {
  aliso: { trunkH: 6.5, trunkR: 0.26, crownY: 8.8, rx: 3.0, ry: 4.6, blobs: 9, cards: 46, card: 1.7, bark: "aliso", tint: [0.72, 0.9, 0.66] },
  quishuar: { trunkH: 2.6, trunkR: 0.2, crownY: 4.2, rx: 2.8, ry: 2.2, blobs: 8, cards: 36, card: 1.4, bark: "quishuar", tint: [0.95, 1.0, 0.86], lean: 0.18 },
  chilca: { trunkH: 0.5, trunkR: 0.06, crownY: 1.0, rx: 1.1, ry: 0.85, blobs: 5, cards: 16, card: 0.8, bark: "quishuar", tint: [0.92, 1.12, 0.62] },
};

const leafTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(31);
    g.fillStyle = "#56733a";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = r() * w;
      const y = r() * h;
      g.save();
      g.translate(x, y);
      g.rotate(r() * Math.PI * 2);
      g.fillStyle = `hsl(${78 + r() * 34}, ${28 + r() * 22}%, ${20 + r() * 34}%)`;
      g.beginPath();
      g.ellipse(0, 0, 2 + r() * 3.5, 1 + r() * 1.6, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }, { repeat: [1, 1] });

// Leaf cluster with transparent gaps, for the ragged outer edge of the crowns.
const cardTex = () =>
  canvasTexture(128, 128, (g, w, h) => {
    const r = rng(37);
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * w * 0.44;
      g.save();
      g.translate(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d);
      g.rotate(r() * Math.PI * 2);
      g.fillStyle = `hsl(${78 + r() * 34}, ${28 + r() * 22}%, ${22 + r() * 34}%)`;
      g.beginPath();
      g.ellipse(0, 0, 4 + r() * 5, 1.8 + r() * 2, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  });

const barkTex = (kind) =>
  canvasTexture(64, 256, (g, w, h) => {
    const r = rng(kind === "aliso" ? 41 : 43);
    const aliso = kind === "aliso";
    g.fillStyle = aliso ? "#8d887d" : "#5e4a38";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      const x = r() * w;
      const y = r() * h;
      const l = aliso ? 38 + r() * 30 : 18 + r() * 22;
      g.strokeStyle = `hsla(${aliso ? 40 : 25}, ${aliso ? 6 : 25}%, ${l}%, 0.6)`;
      g.lineWidth = aliso ? 1 : 1 + r() * 2;
      g.beginPath();
      if (aliso) {
        // Smooth bark with horizontal lenticels.
        g.moveTo(x, y);
        g.lineTo(x + 2 + r() * 5, y);
      } else {
        // Fissured, stringy bark.
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 4, y + 10 + r() * 30);
      }
      g.stroke();
    }
  });

// One tree shape: crown (lumpy volume, vertex-shaded), leaf cards (ragged edge) and trunk with branches.
function treeShape(sp, seed) {
  const r = rng(seed);
  const C = new THREE.Vector3(0, sp.crownY, 0);
  const lean = (sp.lean ?? 0.05) * (r() - 0.5) * 2;
  C.x += lean * sp.crownY;
  const E = new THREE.Vector3(sp.rx, sp.ry, sp.rx * (0.85 + r() * 0.3));
  // Ellipsoid normal at p (smooth volume shading: lit like one crown, not many balls).
  const enorm = (p) => new THREE.Vector3((p.x - C.x) / (E.x * E.x), (p.y - C.y) / (E.y * E.y), (p.z - C.z) / (E.z * E.z)).normalize();
  // Self-shading: darker low and inside the crown, never black.
  const ao = (p) => {
    const t = THREE.MathUtils.clamp((p.y - (C.y - E.y)) / (2 * E.y), 0, 1);
    const rad = Math.min(1, Math.hypot((p.x - C.x) / E.x, (p.z - C.z) / E.z));
    return 0.5 + 0.38 * Math.pow(t, 0.8) + 0.12 * rad;
  };
  const pos = [];
  const nor = [];
  const uv = [];
  const col = [];
  const v = new THREE.Vector3();
  for (let b = 0; b < sp.blobs; b++) {
    // Blobs on and inside the ellipsoid, bigger toward the middle.
    const a = r() * Math.PI * 2;
    const y = b === 0 ? 0 : (r() - 0.35) * 1.3;
    const d = b === 0 ? 0 : 0.35 + r() * 0.45;
    const cx = C.x + Math.cos(a) * d * E.x * Math.sqrt(Math.max(0, 1 - y * y * 0.5));
    const cy = C.y + y * E.y * 0.6;
    const cz = C.z + Math.sin(a) * d * E.z * Math.sqrt(Math.max(0, 1 - y * y * 0.5));
    const br = (b === 0 ? 0.8 : 0.45 + r() * 0.25) * Math.min(E.x, E.y) * 1.1;
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    const ph = r() * 9;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = 1 + 0.16 * Math.sin(v.x * 3.1 + ph) * Math.sin(v.y * 2.7 + ph * 1.3) * Math.sin(v.z * 3.4 + ph * 0.7);
      v.multiplyScalar(br * n);
      v.y *= 0.85;
      v.add(new THREE.Vector3(cx, cy, cz));
      pos.push(v.x, v.y, v.z);
      const en = enorm(v);
      nor.push(en.x, en.y, en.z);
      uv.push((Math.atan2(en.z, en.x) / (Math.PI * 2) + 0.5) * 3 + b * 0.37, (v.y / (2 * E.y)) * 2.2);
      const k = ao(v);
      col.push(k, k, k);
    }
  }
  const crown = new THREE.BufferGeometry();
  crown.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  crown.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  crown.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  crown.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));

  // Leaf cards: pairs of crossed quads sitting on the crown surface.
  const cp = [];
  const cn = [];
  const cu = [];
  const cc = [];
  const q = new THREE.Quaternion();
  const corners = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, -0.5, 0, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
  for (let k = 0; k < sp.cards; k++) {
    const th = r() * Math.PI * 2;
    const yy = r() * 1.7 - 0.75;
    const ring = Math.sqrt(Math.max(0, 1 - yy * yy));
    const s = 0.9 + r() * 0.2;
    const P = new THREE.Vector3(C.x + Math.cos(th) * ring * E.x * s, C.y + yy * E.y * s, C.z + Math.sin(th) * ring * E.z * s);
    const en = enorm(P);
    const k0 = ao(P);
    const size = sp.card * (0.75 + r() * 0.5);
    q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
    for (const turn of [0, Math.PI / 2]) {
      const q2 = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn));
      for (const [x, y, u, w] of corners) {
        v.set(x * size, y * size, 0).applyQuaternion(q2).add(P);
        cp.push(v.x, v.y, v.z);
        cn.push(en.x, en.y, en.z);
        cu.push(u, w);
        cc.push(k0, k0, k0);
      }
    }
  }
  const cards = new THREE.BufferGeometry();
  cards.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3));
  cards.setAttribute("normal", new THREE.Float32BufferAttribute(cn, 3));
  cards.setAttribute("uv", new THREE.Float32BufferAttribute(cu, 2));
  cards.setAttribute("color", new THREE.Float32BufferAttribute(cc, 3));

  // Trunk (tapered, leaning toward the crown) and a few limbs into it.
  const parts = [];
  const top = new THREE.Vector3(C.x * 0.9, sp.trunkH, C.z * 0.9);
  const limb = (a, b, r0, r1) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const L = dir.length();
    const g = new THREE.CylinderGeometry(r1, r0, L, 7, 1, true).translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
    g.translate(a.x, a.y, a.z);
    parts.push(g);
  };
  limb(new THREE.Vector3(0, -1.5, 0), top, sp.trunkR * 1.15, sp.trunkR * 0.7);
  const nl = sp.blobs > 6 ? 4 : 2;
  for (let k = 0; k < nl; k++) {
    const a = (k / nl) * Math.PI * 2 + r();
    const from = top.clone().multiplyScalar(0.75 + r() * 0.2);
    from.y = sp.trunkH * (0.7 + r() * 0.3);
    const to = new THREE.Vector3(C.x + Math.cos(a) * E.x * 0.6, C.y + (r() - 0.2) * E.y * 0.5, C.z + Math.sin(a) * E.z * 0.6);
    limb(from, to, sp.trunkR * 0.45, sp.trunkR * 0.18);
  }
  limb(top, new THREE.Vector3(C.x, C.y + E.y * 0.3, C.z), sp.trunkR * 0.7, sp.trunkR * 0.25);
  const trunk = mergeGeometries(parts.map((g) => g.toNonIndexed()));
  return { crown, cards, trunk };
}

// Instanced vegetation: `groups` = [cx, cz, radius, count, { aliso, quishuar, chilca } weights].
function trees(site, parent, rand, groups, keepOut) {
  const leaf = leafTex();
  leaf.wrapS = leaf.wrapT = THREE.RepeatWrapping;
  const card = cardTex();
  const crownMat = new THREE.MeshStandardMaterial({ map: leaf, vertexColors: true, roughness: 0.88 });
  const cardMat = new THREE.MeshStandardMaterial({ map: card, vertexColors: true, roughness: 0.85, alphaTest: 0.45, side: THREE.DoubleSide });
  const barkMats = { aliso: new THREE.MeshStandardMaterial({ map: barkTex("aliso"), roughness: 0.8 }), quishuar: new THREE.MeshStandardMaterial({ map: barkTex("quishuar"), roughness: 0.95 }) };
  const list = { aliso: [], quishuar: [], chilca: [] };
  for (const [cx, cz, rad, n, mix] of groups) {
    const tot = Object.values(mix).reduce((a, b) => a + b, 0);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * rad;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      if (keepOut(x, z)) continue;
      let pick = rand() * tot;
      let sp = "chilca";
      for (const [k, w] of Object.entries(mix)) if ((pick -= w) < 0) {
        sp = k;
        break;
      }
      list[sp].push([x, z, 0.75 + rand() * 0.5, rand() * 6]);
    }
  }
  const meshes = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  for (const [name, items] of Object.entries(list)) {
    const sp = SPECIES[name];
    // Three shape variants per species.
    for (let vi = 0; vi < 3; vi++) {
      const mine = items.filter((_, i) => i % 3 === vi);
      if (!mine.length) continue;
      const shape = treeShape(sp, 100 + vi * 17 + name.length * 5);
      const crowns = new THREE.InstancedMesh(shape.crown, crownMat, mine.length);
      const cards = new THREE.InstancedMesh(shape.cards, cardMat, mine.length);
      const trunks = new THREE.InstancedMesh(shape.trunk, barkMats[sp.bark], mine.length);
      crowns.castShadow = cards.castShadow = trunks.castShadow = name !== "chilca";
      crowns.receiveShadow = cards.receiveShadow = true;
      mine.forEach(([x, z, s, rot], i) => {
        q.setFromAxisAngle(up, rot);
        m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s * (0.9 + (i % 5) * 0.05), s));
        for (const mesh of [crowns, cards, trunks]) mesh.setMatrixAt(i, m);
        const t = sp.tint;
        const j = 0.88 + rand() * 0.24;
        c.setRGB(t[0] * j, t[1] * j, t[2] * (0.9 + rand() * 0.2));
        crowns.setColorAt(i, c);
        cards.setColorAt(i, c);
      });
      parent.add(crowns, cards, trunks);
      meshes.push({ meshes: [crowns, cards, trunks], list: mine });
    }
  }
  return meshes;
}

// Height of a draped ground mesh (PlaneGeometry grid, possibly translated) at (x, z), interpolated on
// the same triangles three.js draws, or null outside it. maxDrape lifts the period ground above the
// terrain on slopes, so figures and trees are seated on this surface, not on the raw terrain.
function surfaceOf(mesh, size, seg, cx = 0, cz = 0) {
  const pos = mesh.geometry.attributes.position;
  const cell = size / seg;
  return (x, z) => {
    const u = (x - cx + size / 2) / cell;
    const v = (z - cz + size / 2) / cell;
    if (u < 0 || v < 0 || u >= seg || v >= seg) return null;
    const ix = Math.floor(u);
    const iy = Math.floor(v);
    const fx = u - ix;
    const fz = v - iy;
    const h = (a, b) => pos.getY((iy + b) * (seg + 1) + ix + a);
    if (fx + fz <= 1) return h(0, 0) + (h(1, 0) - h(0, 0)) * fx + (h(0, 1) - h(0, 0)) * fz;
    return h(1, 1) + (h(0, 1) - h(1, 1)) * (1 - fx) + (h(1, 0) - h(1, 1)) * (1 - fz);
  };
}

export function tarquiLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch6-tarqui",
    lngLat: ORIGIN,
    minZoom: 12.5,
    build: (s) => lazyBuild(s, (site) => {
      const { sun, hemi } = addSun(site, { azimuth: 95, elevation: 10, color: 0xffc890, intensity: 2.0, range: 650 });
      api.sun = sun;
      api.hemi = hemi;
      const ground = drapedGround(site, SIZE, groundTex(), { segments: 220, lift: 1.8 });
      const mainDrape = maxDrape(site, ground, SIZE / 220, 1.8);
      // A finer patch of ground (~0.2 m per texel) over the fighting ground, for the close views.
      // It sits 0.2 m above the main ground; both are drawn before smoke and glows.
      const detail = drapedGround(site, DETAIL[2], detailTex(), { segments: 100, lift: 2.0 });
      detail.mesh.geometry.translate(DETAIL[0], 0, DETAIL[1]);
      ground.mesh.renderOrder = -2;
      detail.mesh.renderOrder = -1;
      const detailDrape = maxDrape(site, detail, SIZE / 220, 2.0);
      const groundDrape = () => mainDrape() & detailDrape();
      const mainAt = surfaceOf(ground.mesh, SIZE, 220);
      const detailAt = surfaceOf(detail.mesh, DETAIL[2], 100, DETAIL[0], DETAIL[1]);
      const surface = (x, z) => {
        const a = mainAt(x, z) ?? (site.groundAt(x, z) ?? 0) + 1.8;
        const b = detailAt(x, z);
        return b == null ? a : Math.max(a, b);
      };
      api.surface = surface;
      const rand = rng(27);
      // A wood of alisos and quishuares on the slope east of the pass (estimate), quishuar and chilca
      // scrub elsewhere. Kept off the road, the fighting ground and the plain where the armies formed.
      const roadDist = (x, z) => {
        let best = Infinity;
        for (let i = 0; i < ROAD.length - 1; i++) {
          const [a, b] = [ROAD[i], ROAD[i + 1]];
          const dx = b[0] - a[0];
          const dz = b[1] - a[1];
          const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
          best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
        }
        return best;
      };
      const clear = [[60, -60, 95], [160, 55, 90], [-200, 350, 110], [-300, 500, 110], [-400, 620, 150], [-520, 780, 170], [-260, 600, 60], [140, -230, 80]];
      const keepOut = (x, z) => roadDist(x, z) < 10 || clear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);
      api.trees = trees(site, site.root, rand, [
        [260, 40, 160, 420, { aliso: 6, quishuar: 3, chilca: 2 }],
        [380, -120, 120, 180, { aliso: 5, quishuar: 3, chilca: 2 }],
        [-350, -150, 200, 140, { quishuar: 3, chilca: 4 }],
        [120, 420, 160, 100, { quishuar: 2, chilca: 4 }],
        [-600, 400, 300, 140, { quishuar: 2, chilca: 5 }],
        [0, 0, 600, 260, { quishuar: 1, chilca: 4 }],
      ], keepOut);

      // Night: campfires of Plaza's bivouac behind his line (estimate; the sources do not mention them).
      const fires = [[22, -23], [50, 4], [-6, -50], [4, -2], [-18, -28], [36, -10], [-30, 12]];
      api.fires = new THREE.Group();
      site.root.add(api.fires);
      glows(site, api.fires, fires.map(([x, z]) => [x, z, 1.5, 3.2]), { color: "rgba(255,170,80,1)" });
      const halos = glows(site, api.fires, fires.map(([x, z]) => [x, z, 2, 20]), { color: "rgba(255,140,60,1)" });
      halos.children.forEach((b) => (b.material.opacity = 0.3));
      api.fireLights = fires.slice(0, 4).map(([x, z]) => {
        const l = new THREE.PointLight(0xff9a50, 900, 70, 2);
        api.fires.add(l);
        site.onUpdate(() => {
          if (!api.fires.visible) return;
          l.position.set(x, surface(x, z) + 1.2, z);
          l.intensity = 820 + Math.random() * 160;
        });
        return l;
      });
      // Logs and stones under each fire.
      const logGeo = mergeGeometries([0, 1, 2].map((k) => new THREE.CylinderGeometry(0.07, 0.08, 1.1, 5).rotateZ(Math.PI / 2).rotateY((k * Math.PI) / 3).translate(0, 0.08, 0).toNonIndexed()));
      const logs = new THREE.InstancedMesh(logGeo, new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 1, emissive: 0x5a1e05, emissiveIntensity: 0.6 }), fires.length);
      api.fires.add(logs);
      site.onUpdate(() => {
        if (!api.fires.visible) return;
        const m = new THREE.Matrix4();
        fires.forEach(([x, z], i) => logs.setMatrixAt(i, m.makeTranslation(x, surface(x, z), z)));
        logs.instanceMatrix.needsUpdate = true;
      });

      const g3 = (x, z) => surface(x, z) + 0.03;
      const mk = (parts, n, opts) => {
        const c = new Crowd(site.root, parts, n, opts);
        c.ground = g3;
        site.onUpdate((dt) => c.update(dt));
        return c;
      };
      // Colombia: dark blue coats, white trousers. Peru: blue-grey coats, grey trousers. (Estimate.)
      const colCoat = (i, r) => hsl(0.62, 0.5, 0.2 + r() * 0.06);
      const colTrou = (i, r) => hsl(0.1, 0.1, 0.75 + r() * 0.12);
      const perCoat = (i, r) => hsl(0.56, 0.22, 0.3 + r() * 0.06);
      const perTrou = (i, r) => hsl(0.1, 0.05, 0.45 + r() * 0.1);
      // Sucre's army: ~3,600 in the night march (~1,800 figures): Rifles, Caracas and Yaguachi among them.
      const rifles = mk(soldierParts({ pose: "aim" }), 300, { seed: 1, tint: colCoat, tint2: colTrou });
      const flank = mk(soldierParts(), 500, { seed: 2, tint: colCoat, tint2: colTrou });
      const colRest = mk(soldierParts(), 850, { seed: 3, tint: colCoat, tint2: colTrou });
      const vanguard = mk(soldierParts(), 75, { seed: 4, tint: colCoat, tint2: colTrou }); // Piedrahíta's 150
      const cedeno = mk(riderParts({ hat: "shako", lance: true }), 100, { seed: 5, tint: horseColor, tint2: (i, r) => hsl(0.0, 0.5, 0.22 + r() * 0.05), gait: 9 });
      const colStaff = mk(riderParts({ hat: "bicorne" }), 12, { seed: 6, tint: horseColor, tint2: colCoat, gait: 9 });
      // Peru: Plaza's vanguard (~900, 450 figures) and the main army (4,500 by Peruvian count; 2,250 figures).
      const plaza = mk(soldierParts({ pose: "aim" }), 450, { seed: 7, tint: perCoat, tint2: perTrou });
      const perMain = mk(soldierParts(), 2250, { seed: 8, tint: perCoat, tint2: perTrou });
      // Húsares de Junín: strength not recorded in our sources; the model shows 120 riders.
      const husares = mk(riderParts({ hat: "shako", lance: true }), 120, { seed: 9, tint: horseColor, tint2: (i, r) => hsl(0.6, 0.4, 0.3 + r() * 0.06), gait: 9 });
      api.crowds = { rifles, flank, colRest, vanguard, cedeno, colStaff, plaza, perMain, husares };

      const flags = new Flags(site, site.root);
      api.flags = flags;
      flags.add(flagTex("colombia"), { follow: [flank, 3], pole: 3.4 });
      flags.add(flagTex("colombia"), { follow: [colRest, 5], pole: 3.4 });
      flags.add(flagTex("peru"), { follow: [plaza, 230], pole: 3.4 });
      flags.add(flagTex("peru"), { follow: [perMain, 40], pole: 3.4 });
      flags.add(flagTex("peru"), { follow: [perMain, 1200], pole: 3.4 });
      // Flags seat themselves on the raw terrain; lift them onto the draped ground.
      site.onUpdate(() => {
        for (const it of flags.items) {
          const [c, i, dx = 0.3] = it.follow;
          const x = c.x[i] + Math.cos(c.heading[i]) * dx;
          const z = c.z[i] - Math.sin(c.heading[i]) * dx;
          it.y = surface(x, z) - (site.groundAt(x, z) ?? 0) - 1.2;
        }
      });

      api.smoke = new Smoke(site, site.root, { n: 500, wind: [-0.9, 0.7] });
      api.rain = rain(site, site.root, { n: 5000, r: 220, top: 90 });

      // Musket fire from the firing lines.
      let acc = 0;
      site.onUpdate((dt) => {
        if (!api.firing) return;
        acc += dt * api.firing.rate;
        while (acc > 1) {
          acc -= 1;
          const list = api.firing.from;
          const c = list[(Math.random() * list.length) | 0];
          const i = (Math.random() * c.count) | 0;
          if (!c.visible[i] || c.fallen[i]) continue;
          const h = c.heading[i];
          const x = c.x[i] + Math.sin(h) * 1.6;
          const z = c.z[i] + Math.cos(h) * 1.6;
          const y = g3(x, z) + 1.45;
          api.smoke.puff(x, y, z, 1.4 + Math.random(), 7);
          if (Math.random() < 0.5) api.smoke.flash(x, y, z, 1.3);
        }
      });

      const drapeAll = () => {
        const ok = groundDrape();
        // Seat the trees (trunks start 1.5 m below their base, so slopes show no gap).
        const m = new THREE.Matrix4();
        for (const { meshes, list } of api.trees) {
          list.forEach(([x, z], i) => {
            if (site.groundAt(x, z) == null) return;
            const y = surface(x, z) - 0.15;
            for (const mesh of meshes) {
              mesh.getMatrixAt(i, m);
              m.elements[13] = y;
              mesh.setMatrixAt(i, m);
            }
          });
          for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
        }
        return ok;
      };
      keepDraped(site, drapeAll);
      keepRedraping(site, drapeAll);
      api.ready = true;
      setPhase(api.pending ?? "night");
    }),
  });

  // Fill a block of `n` figures from index `from`: center, frontage width, facing heading h.
  function block(c, rand, from, n, cx, cz, width, h, spacing = 0.9, jitter = 0.35) {
    const cols = Math.max(1, Math.round(width / spacing));
    const fx = Math.cos(h);
    const fz = -Math.sin(h); // along the front (perpendicular to heading)
    const bx = -Math.sin(h);
    const bz = -Math.cos(h); // toward the rear
    for (let k = 0; k < n; k++) {
      const i = from + k;
      const col = k % cols;
      const row = Math.floor(k / cols);
      const lx = (col - (cols - 1) / 2) * spacing + (rand() - 0.5) * jitter;
      const lz = row * spacing * 1.2 + (rand() - 0.5) * jitter;
      c.visible[i] = 1;
      c.fallen[i] = 0;
      c.place(i, cx + fx * lx + bx * lz, cz + fz * lx + bz * lz, h + (rand() - 0.5) * 0.15);
    }
  }
  // A column on the road: `n` figures `per` abreast, head at distance d0 from the pass.
  function column(c, rand, from, n, d0, per, gap) {
    for (let k = 0; k < n; k++) {
      const i = from + k;
      const row = Math.floor(k / per);
      const [x, z, hd] = along(d0 + row * gap);
      const side = (k % per) - (per - 1) / 2;
      c.visible[i] = 1;
      c.fallen[i] = 0;
      c.place(i, x + Math.cos(hd) * side * 1.1 + (rand() - 0.5) * 0.3, z - Math.sin(hd) * side * 1.1, hd + Math.PI);
    }
  }
  const timers = [];
  const later = (s, fn) => timers.push(setTimeout(() => api.phase === later.phase && fn(), s * 1000));

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    later.phase = phase;
    timers.splice(0).forEach(clearTimeout);
    const rand = rng(11);
    const C = api.crowds;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      c.fallen.fill(0);
      c.moving.fill(0);
    }
    api.smoke.clear();
    api.firing = null;
    api.rain.on = phase === "night";
    api.rain.center = [200, -200];
    // Sun (or moon), sky fill and ground bounce for each time of day. The night of 26-27 February 1829
    // had a waning moon (about 23 days old, astronomical calculation) that rose near midnight; it rained,
    // so the moonlight is weak and diffuse. Dawn on the 27th: sun just up in the east (~100 deg).
    const light = {
      // [sun color, sun intensity, azimuth, elevation, sky color, ground color, hemi intensity]
      night: [0xa8bce8, 1.1, 80, 20, 0x7a8ec0, 0x46423a, 3.0],
      attack: [0xffb878, 1.5, 100, 6, 0x9fb4dc, 0x6a5a44, 1.5],
      cavalry: [0xfff0d8, 2.4, 92, 32, 0xc4d8f4, 0x6e6040, 1.25],
      after: [0xfff6e6, 2.5, 290, 42, 0xc4d8f4, 0x6e6040, 1.3],
    }[phase];
    api.sun.color.set(light[0]);
    api.sun.intensity = light[1];
    api.hemi.color.set(light[4]);
    api.hemi.groundColor.set(light[5]);
    api.hemi.intensity = light[6];
    const az = (light[2] * Math.PI) / 180;
    const el = (light[3] * Math.PI) / 180;
    api.sun.position.set(Math.sin(az) * Math.cos(el) * 600, Math.sin(el) * 600, -Math.cos(az) * Math.cos(el) * 600);
    api.fires.visible = phase === "night";

    // Plaza's line across the pass, facing the Tarqui valley.
    const plazaLine = () => block(C.plaza, rand, 0, 450, 40, -40, 150, NE, 1.0);
    if (phase === "night") {
      plazaLine();
      // Sucre's column coming up the road in the rain; vanguard and the Cedeño squadron ahead.
      column(C.vanguard, rand, 0, 75, 320, 3, 1.3);
      column(C.cedeno, rand, 0, 100, 360, 3, 3.0);
      column(C.colStaff, rand, 0, 12, 470, 2, 3.0);
      column(C.rifles, rand, 0, 300, 490, 4, 1.2);
      column(C.flank, rand, 0, 500, 590, 4, 1.2);
      column(C.colRest, rand, 0, 850, 740, 4, 1.2);
      for (const c of [C.vanguard, C.cedeno, C.colStaff, C.rifles, C.flank, C.colRest])
        for (let i = 0; i < c.count; i++) {
          const [x, z] = along(140 + (i / c.count) * 30 + (c === C.colRest ? 300 : c === C.flank ? 180 : 60));
          c.moveTo(i, x + (rand() - 0.5) * 8, z + (rand() - 0.5) * 8, 0.8, 0);
        }
    } else if (phase === "attack") {
      plazaLine();
      // The Rifles battalion in line facing Plaza; Flores with Caracas and Yaguachi out of the wood (east).
      block(C.rifles, rand, 0, 300, 76, -76, 110, SW, 1.0);
      block(C.flank, rand, 0, 500, 300, 60, 140, SW - 0.9, 1.0);
      for (let i = 0; i < 500; i++) C.flank.moveTo(i, C.flank.x[i] - 150 + (rand() - 0.5) * 6, C.flank.z[i] - 10 + (rand() - 0.5) * 6, 0.9, rand() * 3);
      block(C.colRest, rand, 0, 850, 300, -330, 140, SW, 1.0);
      block(C.colStaff, rand, 0, 12, 230, -230, 20, SW, 3);
      block(C.vanguard, rand, 0, 75, 200, -90, 40, SW, 1.0);
      api.firing = { rate: 26, from: [C.rifles, C.plaza] };
      // Losses on both sides; then Plaza falls back toward Girón.
      for (let i = 0; i < 450; i++) if (rand() < 0.14) later(4 + rand() * 20, () => (C.plaza.fallen[i] = 1));
      for (let i = 0; i < 300; i++) if (rand() < 0.08) later(4 + rand() * 20, () => (C.rifles.fallen[i] = 1));
      for (let i = 0; i < 500; i++) if (rand() < 0.05) later(10 + rand() * 15, () => (C.flank.fallen[i] = 1));
      later(26, () => {
        api.firing = { rate: 10, from: [C.rifles, C.flank] };
        for (let i = 0; i < 450; i++) {
          if (C.plaza.fallen[i]) continue;
          const [x, z] = along(-260 - rand() * 120);
          C.plaza.moveTo(i, x + (rand() - 0.5) * 30, z + (rand() - 0.5) * 30, 1.6, rand() * 4);
        }
      });
    } else if (phase === "cavalry" || phase === "after") {
      // Colombian infantry holding the pass; fallen of the dawn fight in the pass.
      block(C.rifles, rand, 0, 300, 20, -10, 110, SW, 1.0);
      block(C.flank, rand, 0, 500, 160, 60, 160, SW - 0.4, 1.0);
      block(C.colRest, rand, 0, 850, 120, -200, 160, SW, 1.0);
      block(C.colStaff, rand, 0, 12, 90, -130, 20, SW, 3);
      // Plaza's fallen where the line stood.
      block(C.plaza, rand, 0, 450, 40, -40, 150, NE, 1.0, 2.5);
      for (let i = 0; i < 450; i++) if (rand() < 0.75) C.plaza.visible[i] = 0;
      for (let i = 0; i < 450; i++) if (C.plaza.visible[i]) C.plaza.fallen[i] = 1;
      // The Peruvian main army formed on the plain beyond the defile, toward Girón.
      block(C.perMain, rand, 0, 1100, -380, 590, 260, NE, 1.0);
      block(C.perMain, rand, 1100, 1150, -500, 740, 260, NE, 1.0);
      if (phase === "cavalry") {
        // Cedeño squadron rides out; the Húsares charge and break it.
        block(C.cedeno, rand, 0, 100, -170, 300, 60, SW, 2.6);
        block(C.husares, rand, 0, 120, -330, 540, 80, NE, 2.6);
        for (let i = 0; i < 100; i++) C.cedeno.moveTo(i, C.cedeno.x[i] - 60, C.cedeno.z[i] + 85, 6, rand());
        for (let i = 0; i < 120; i++) C.husares.moveTo(i, C.husares.x[i] + 100, C.husares.z[i] - 140, 9, rand());
        for (let i = 0; i < 100; i++) if (i > 6) later(15 + rand() * 16, () => (C.cedeno.fallen[i] = 1));
        for (let i = 0; i < 120; i++) if (rand() < 0.25) later(15 + rand() * 16, () => (C.husares.fallen[i] = 1));
        later(34, () => {
          for (let i = 0; i < 120; i++) if (!C.husares.fallen[i]) C.husares.moveTo(i, -250 + (rand() - 0.5) * 60, 600 + (rand() - 0.5) * 40, 3.5, rand());
          for (let i = 0; i < 7; i++) C.cedeno.moveTo(i, 0 + rand() * 30, 0 + rand() * 20, 4, 0);
        });
      } else {
        // Afternoon: the fallen of both sides on the field; the armies apart.
        block(C.cedeno, rand, 0, 100, -225, 385, 120, SW, 4, 6);
        for (let i = 7; i < 100; i++) C.cedeno.fallen[i] = 1;
        for (let i = 0; i < 7; i++) C.cedeno.place(i, 60 + i * 3, -40, SW);
        block(C.husares, rand, 0, 120, -235, 400, 140, NE, 4, 6);
        for (let i = 0; i < 120; i++) if (rand() < 0.3) C.husares.fallen[i] = 1;
        else C.husares.place(i, -280 + (i % 20) * 3, 600 + Math.floor(i / 20) * 3, NE);
        for (let i = 0; i < 300; i++) if (rand() < 0.08) C.rifles.fallen[i] = 1;
      }
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
