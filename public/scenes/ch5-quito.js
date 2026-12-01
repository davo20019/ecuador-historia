// Quito, 1809–1822: the Plaza Grande, the palace of the Audiencia, the Cuartel Real de Lima,
// the colonial grid and the fort on El Panecillo.
// Street grid and landmark positions follow the present historic centre (the colonial grid
// survives). Building heights, arcades and the fort's shape are estimates (see /capitulo-5/fuentes).
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround } from "@scenes/engine";
import { Crowd, at, cyl, merge } from "@scenes/figures";
import {
  plasterTexture, tileTexture, stoneTexture, worldUV, houseBlocks, gableRoof, solid,
  infantryParts, officerParts, horseParts, townsfolkParts, Flag, musketSmoke, glows, bar, box, redrape, groundPatch, paving, coverGround, coverAt, fireAtWill, eachShot,
} from "@scenes/ch5-common";

// Centre of the Plaza Grande (Plaza de la Independencia).
export const ORIGIN = [-78.5121, -0.22011];

// The grid runs about 38° east of north (García Moreno and Venezuela streets).
const EU = [0.6157, -0.788]; // along the streets toward the northeast
const EV = [0.788, 0.6157]; // toward the southeast
const ROT_U = Math.atan2(0.788, 0.6157);
const ROT_V = ROT_U - Math.PI / 2;
export const xz = (u, v) => [u * EU[0] + v * EV[0], u * EU[1] + v * EV[1]];
const ll = ([lng, lat]) => [(lng - ORIGIN[0]) * 111320 * Math.cos((ORIGIN[1] * Math.PI) / 180), (ORIGIN[1] - lat) * 111320];
const toUV = ([x, z]) => [x * EU[0] + z * EU[1], x * EV[0] + z * EV[1]];

const PITCH = 100; // block pitch (m), estimate from the present grid
const HALF = 43; // half a block; streets about 14 m between façades

// Landmarks (present-day positions).
const P = {
  sanFrancisco: toUV(ll([-78.5149, -0.2207])),
  santoDomingo: toUV(ll([-78.5105, -0.2235])),
  merced: toUV(ll([-78.5136, -0.2186])),
  sanAgustin: toUV(ll([-78.511, -0.2197])),
  panecillo: ll([-78.5183, -0.2297]),
};

// Landmark footprints kept clear of ordinary houses: [u, v, half-u, half-v].
const EXCL = {
  cia: [-200, -95, 14, 32],
  merced: [P.merced[0], P.merced[1], 32, 12],
  santoDomingo: [P.santoDomingo[0], P.santoDomingo[1] + 50, 12, 32],
  sanAgustin: [P.sanAgustin[0], P.sanAgustin[1], 12, 30],
  sanFrancisco: [P.sanFrancisco[0] - 20, P.sanFrancisco[1] - 85, 52, 40],
};

// Whitewash for churches and public buildings: no house doors, a few tall windows (estimate).
const plainPlaster = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(41);
    g.fillStyle = "#e6dfcf";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(${140 + r() * 60},${120 + r() * 50},${90 + r() * 40},${r() * 0.08})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 8 + r() * 30, 5 + r() * 20, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 2000; i++) {
      g.fillStyle = `rgba(80,70,50,${r() * 0.1})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    // One tall window per 4 m repeat, high on the wall.
    g.fillStyle = "#cfc6b2";
    g.fillRect(w * 0.4, h * 0.12, w * 0.2, h * 0.36);
    g.fillStyle = "#2b2219";
    g.fillRect(w * 0.43, h * 0.15, w * 0.14, h * 0.3);
  });

// ---- Ground ---------------------------------------------------------------

const SIZE = 3800;
// The wide ground is centred south-west of the plaza so El Panecillo is well inside it.
const GC = [-250, 350];
// The period ground floats a little over the terrain so the modern city never shows through.
const LIFT = 2.6;
const groundTex = () =>
  canvasTexture(1536, 1536, (g, w, h) => {
    const r = rng(1809);
    const pxX = (x) => ((x - GC[0]) / SIZE + 0.5) * w;
    const pxZ = (z) => ((z - GC[1]) / SIZE + 0.5) * h;
    // Fields and pastures of the ejidos around the city.
    g.fillStyle = "#6f7848";
    g.fillRect(0, 0, w, h);
    const pal = ["#76804c", "#6a7542", "#858a56", "#8c8458", "#5f6c3a", "#9a8c62", "#7d8a50"];
    for (let i = 0; i < 1300; i++) {
      g.save();
      g.translate(r() * w, r() * h);
      g.rotate(ROT_U + (r() < 0.5 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.5);
      g.fillStyle = pal[(r() * pal.length) | 0];
      g.globalAlpha = 0.85;
      g.fillRect(-8 - r() * 12, -4 - r() * 7, 15 + r() * 25, 8 + r() * 14);
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 20000; i++) {
      g.fillStyle = `rgba(30,35,15,${r() * 0.12})`;
      g.fillRect(r() * w, r() * h, 1, 1);
    }
    // The city: packed earth and cobbled streets, gardens and orchards inside the blocks.
    const s = w / SIZE;
    for (let i = -10; i <= 10; i++)
      for (let j = -12; j <= 12; j++) {
        const [cx, cz] = xz(i * PITCH, j * PITCH);
        if (!inCity(cx, cz, 1.12)) continue;
        g.save();
        g.translate(pxX(cx), pxZ(cz));
        g.rotate(-ROT_U);
        // Street surface around the block.
        g.fillStyle = "#8d806b";
        g.fillRect(-50 * s, -50 * s, 100 * s, 100 * s);
        // Block: courtyards and huertas.
        g.fillStyle = r() < 0.5 ? "#6f7444" : "#7c7a4e";
        g.fillRect(-HALF * s, -HALF * s, 2 * HALF * s, 2 * HALF * s);
        for (let k = 0; k < 6; k++) {
          g.fillStyle = `rgba(${60 + r() * 50},${80 + r() * 40},${40 + r() * 20},0.6)`;
          g.fillRect((r() - 0.6) * 60 * s, (r() - 0.6) * 60 * s, (10 + r() * 25) * s, (10 + r() * 25) * s);
        }
        g.restore();
      }
    // Plazas: stone paving.
    const plaza = (u, v, a, b) => {
      const [cx, cz] = xz(u, v);
      g.save();
      g.translate(pxX(cx), pxZ(cz));
      g.rotate(-ROT_U);
      g.fillStyle = "#a39a88";
      g.fillRect(-a * s, -b * s, 2 * a * s, 2 * b * s);
      for (let k = 0; k < 400; k++) {
        g.fillStyle = `rgba(60,55,45,${r() * 0.15})`;
        g.fillRect((r() - 0.5) * 2 * a * s, (r() - 0.5) * 2 * b * s, 2, 2);
      }
      g.restore();
    };
    plaza(0, 0, 50, 50);
    plaza(P.sanFrancisco[0], P.sanFrancisco[1], 52, 48);
    plaza(P.santoDomingo[0], P.santoDomingo[1], 40, 40);
    // Roads out of the city: south toward Turubamba past El Panecillo, north toward Iñaquito.
    g.strokeStyle = "rgba(140,124,100,0.9)";
    g.lineWidth = 9 * s;
    g.beginPath();
    [xz(-500, 300), ll([-78.5205, -0.2265]), ll([-78.526, -0.24]), ll([-78.53, -0.25])].forEach(([x, z], i) => (i ? g.lineTo(pxX(x), pxZ(z)) : g.moveTo(pxX(x), pxZ(z))));
    g.stroke();
    g.beginPath();
    [xz(600, 0), ll([-78.503, -0.205]), ll([-78.495, -0.19])].forEach(([x, z], i) => (i ? g.lineTo(pxX(x), pxZ(z)) : g.moveTo(pxX(x), pxZ(z))));
    g.stroke();
  });

// Detail ground around the Plaza Grande and the cuartel: paving, cobbled streets, patios.
const PATCH = 420;
const patchTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(77);
    const s = w / PATCH;
    g.translate(w / 2, h / 2);
    g.rotate(-ROT_U);
    // Cobbled streets everywhere first.
    paving(g, -0.72 * w, -0.72 * h, 1.44 * w, 1.44 * h, { cell: 0.6 * s, base: "#7f7462", seed: 5, light: 36, vary: 14 });
    // Blocks: patios with earth, flagstones and gardens.
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        if (!i && !j) continue;
        const U = i * PITCH;
        const V = j * PITCH;
        g.fillStyle = "#6f6a48";
        g.fillRect((U - HALF) * s, (V - HALF) * s, 2 * HALF * s, 2 * HALF * s);
        for (let k = 0; k < 40; k++) {
          g.fillStyle = `hsla(${60 + r() * 50}, ${20 + r() * 25}%, ${25 + r() * 15}%, 0.7)`;
          g.beginPath();
          g.ellipse((U + (r() - 0.5) * 60) * s, (V + (r() - 0.5) * 60) * s, (2 + r() * 6) * s, (2 + r() * 6) * s, 0, 0, Math.PI * 2);
          g.fill();
        }
        // Stone-paved patios.
        paving(g, (U - 9) * s, (V - 9) * s, 18 * s, 18 * s, { cell: 0.7 * s, base: "#8f8676", seed: i * 7 + j, light: 40, vary: 8 });
      }
    // Plaza Grande: dressed stone slabs, a little lighter.
    paving(g, -50 * s, -50 * s, 100 * s, 100 * s, { cell: 1.0 * s, base: "#8d8576", seed: 9, mortar: "rgba(50,45,35,0.2)", light: 55, vary: 8 });
    // Worn paths across the plaza.
    g.strokeStyle = "rgba(120,105,85,0.35)";
    g.lineWidth = 3 * s;
    g.beginPath();
    g.moveTo(-50 * s, -50 * s);
    g.lineTo(50 * s, 50 * s);
    g.moveTo(50 * s, -50 * s);
    g.lineTo(-50 * s, 50 * s);
    g.stroke();
    // Gutters along the streets.
    g.fillStyle = "rgba(50,45,38,0.5)";
    for (let k = -4; k <= 4; k++) {
      g.fillRect((k * PITCH - 50 - 0.4) * s, -h, 0.8 * s, 2 * h);
      g.fillRect(-w, (k * PITCH - 50 - 0.4) * s, 2 * w, 0.8 * s);
    }
  });

// The city around 1809–1822: roughly 1.5 km east–west and 2 km north–south (estimate).
function inCity(x, z, k = 1) {
  return (x / (760 * k)) ** 2 + ((z - 60) / (1000 * k)) ** 2 < 1;
}

// ---- Lots -----------------------------------------------------------------

// Blocks reserved for landmarks, by block index.
const PLAZA = "0,0";
const RESERVED = new Set([PLAZA]);

function cityLots(rand) {
  const lots = [];
  const near = (u, v, c, r) => Math.hypot(u - c[0], v - c[1]) < r;
  const lot = (u, v, w, d, alongU, storeys, extra = {}) => {
    const [x, z] = xz(u, v);
    lots.push({ x, z, w, d, rot: alongU ? ROT_U : ROT_V, storeys, ...extra });
  };
  for (let i = -10; i <= 10; i++)
    for (let j = -12; j <= 12; j++) {
      const U = i * PITCH;
      const V = j * PITCH;
      const [cx, cz] = xz(U, V);
      if (!inCity(cx, cz)) continue;
      if (RESERVED.has(`${i},${j}`)) continue;
      if (near(U, V, P.sanFrancisco, 60) || near(U, V, P.santoDomingo, 40)) continue;
      const dist = Math.hypot(cx, cz - 60);
      const density = Math.max(0.35, 1 - dist / 1100);
      const two = Math.max(0.08, 0.6 - dist / 1200);
      // Sides facing the plaza are taken by the palace, cathedral, bishop's palace and cabildo.
      const skip = {
        "-1,0": "D", "1,0": "C", "0,-1": "B", "0,1": "A",
      }[`${i},${j}`];
      const cuartel = i === -1 && j === -1;
      for (const side of ["A", "B", "C", "D"]) {
        if (side === skip) continue;
        if (cuartel && (side === "B" || side === "D")) continue;
        const alongU = side === "A" || side === "B";
        const d = 10 + rand() * 4;
        let t = alongU ? -HALF : -HALF + d;
        const end = alongU ? HALF : HALF - d;
        while (t < end - 4) {
          const w = Math.min(end - t, 9 + rand() * 13);
          const mid = t + w / 2;
          t += w;
          if (rand() > density) continue;
          const lu = alongU ? U + mid : side === "C" ? U - HALF : U + HALF;
          const lv = alongU ? (side === "A" ? V - HALF : V + HALF) : V + mid;
          if (Object.values(EXCL).some(([eu, ev, hu, hv]) => Math.abs(lu - eu) < hu + 6 && Math.abs(lv - ev) < hv + 6)) continue;
          const st = rand() < two ? 2 : 1;
          if (side === "A") lot(U + mid, V - HALF + d / 2, w, d, true, st);
          if (side === "B") lot(U + mid, V + HALF - d / 2, w, d, true, st);
          if (side === "C") lot(U - HALF + d / 2, V + mid, w, d, false, st);
          if (side === "D") lot(U + HALF - d / 2, V + mid, w, d, false, st);
        }
      }
    }
  // Cuartel Real de Lima (today the Museo Alberto Mena Caamaño, García Moreno y Espejo):
  // a two-storey block around a patio, at the corner of the block across Espejo from the palace.
  // Its plan is an estimate.
  const c = [-HALF - 14 - 22, -HALF - 14 - 22];
  const S = 44;
  const D = 10;
  lot(c[0], c[1] - S / 2 + D / 2, S, D, true, 2, { maxSlope: 12, cuartel: true });
  lot(c[0], c[1] + S / 2 - D / 2, S, D, true, 2, { maxSlope: 12, cuartel: true });
  lot(c[0] - S / 2 + D / 2, c[1], S - 2 * D, D, false, 2, { maxSlope: 12, cuartel: true });
  lot(c[0] + S / 2 - D / 2, c[1], S - 2 * D, D, false, 2, { maxSlope: 12, cuartel: true });
  return { lots, cuartel: { center: c, size: S, depth: D } };
}

// ---- Landmarks --------------------------------------------------------------

function landmarks(root, mats) {
  const list = [];
  // obj positioned at (u, v) and aligned with the grid; pts in local (u, v) for seating.
  const place = (obj, u, v, alongU = true, half = [10, 10]) => {
    const [x, z] = xz(u, v);
    obj.position.set(x, 0, z);
    obj.rotation.y = alongU ? ROT_U : ROT_V;
    root.add(obj);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => xz(u + a * half[0], v + b * half[1]));
    list.push({ obj, pts });
    return obj;
  };

  // A two-storey building with a stone arcade on the plaza (palace, bishop's palace, cabildo).
  // Local x runs along the façade, local +z faces the plaza.
  const arcaded = (len, depth) => {
    const g = new THREE.Group();
    const upper = solid(len, 8.4, depth, mats.plaster2);
    upper.position.z = -2;
    g.add(upper);
    const roof = new THREE.Mesh(worldUV(gableRoof(len, depth + 4, 0.42, 0.8), 3, 3), mats.roof);
    roof.position.set(0, 8.35, 0);
    roof.castShadow = roof.receiveShadow = true;
    g.add(roof);
    // Gallery: stone piers and arches carrying the upper floor, 4 m deep.
    const n = Math.round(len / 4.2);
    const piers = [];
    for (let k = 0; k <= n; k++) {
      const x = -len / 2 + (k * len) / n;
      piers.push(box(0.8, 4.2 + 8, 0.8, x, (4.2 - 8) / 2, depth / 2 + 1.6));
    }
    const pm = new THREE.Mesh(worldUV(merge(piers.map((p) => p.toNonIndexed())), 2, 2), mats.stone);
    pm.castShadow = pm.receiveShadow = true;
    const beam = solid(len + 0.8, 0.9, 0.9, mats.stone, 0);
    beam.position.set(0, 4.2, depth / 2 + 1.6);
    const front = solid(len + 0.8, 4.2, 0.6, mats.plaster2, 0);
    front.position.set(0, 4.2, depth / 2 + 1.7);
    g.add(pm, beam, front);
    return g;
  };
  const S = HALF + 14 + 2; // façades on the plaza stand ~57 m from its centre (estimate)
  // Palace of the Real Audiencia (today Carondelet), northwest side of the plaza.
  const palace = place(arcaded(84, 18), 0, -S - 9, true, [42, 11]);
  palace.rotation.y = ROT_U; // local +z = +v: faces the plaza
  // Bishop's palace, northeast side; Cabildo, southeast side.
  const bishop = place(arcaded(84, 16), S + 8, 0, false, [8, 42]);
  bishop.rotation.y = ROT_V; // local +z = -u: faces the plaza
  const cabildo = place(arcaded(84, 16), 0, S + 8, true, [42, 8]);
  cabildo.rotation.y = ROT_U + Math.PI;

  // Cathedral on the southwest side: nave along the plaza, bell tower at the north corner, domes.
  const cath = new THREE.Group();
  const nave = solid(74, 16, 22, mats.plaster2);
  cath.add(nave);
  const croof = new THREE.Mesh(worldUV(gableRoof(74, 22, 0.42, 0.6), 3, 3), mats.roof);
  croof.position.y = 15.95;
  croof.castShadow = true;
  cath.add(croof);
  const tower = solid(8, 26, 8, mats.stoneW);
  tower.position.set(-33, 0, 8);
  const cupola = new THREE.Mesh(new THREE.SphereGeometry(4.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mats.domeGreen);
  cupola.position.set(-33, 26, 8);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mats.domeGreen);
  dome.position.set(10, 20, 0);
  const drum = solid(10, 4.2, 10, mats.plaster2, 0);
  drum.position.set(10, 16, 0);
  for (const o of [tower, cupola, dome, drum]) {
    o.castShadow = true;
    cath.add(o);
  }
  // Stone terrace (atrio) on the plaza side.
  const atrio = solid(74, 1.6, 6, mats.stone, 4);
  atrio.position.z = 14;
  cath.add(atrio);
  const c0 = place(cath, -S - 11, 0, false, [12, 37]);
  c0.rotation.y = ROT_V; // local +z = -u... faces away; flip so the terrace faces the plaza
  c0.rotation.y = ROT_V + Math.PI;

  // Churches with towers: San Francisco (two towers), La Merced, Santo Domingo, San Agustín; La Compañía (dome).
  const church = ({ len = 60, w = 20, h = 15, towers = 1, towerH = 28, dome = false, stone = false }) => {
    const g = new THREE.Group();
    const n = solid(w, h, len, stone ? mats.stoneW : mats.plaster2);
    g.add(n);
    const rf = new THREE.Mesh(worldUV(gableRoof(len, w, 0.42, 0.6), 3, 3), mats.roof);
    rf.rotation.y = Math.PI / 2;
    rf.position.y = h - 0.05;
    rf.castShadow = true;
    g.add(rf);
    const fac = solid(w + 2, h + 5, 2.5, mats.stoneW);
    fac.position.z = len / 2;
    g.add(fac);
    const xs = towers === 2 ? [-w / 2 - 1, w / 2 + 1] : towers === 1 ? [w / 2 + 1] : [];
    for (const x of xs) {
      const t = solid(7.5, towerH, 7.5, mats.stoneW);
      t.position.set(x, 0, len / 2 - 3);
      const cap2 = new THREE.Mesh(new THREE.ConeGeometry(4.6, 5, 4), mats.domeGreen);
      cap2.rotation.y = Math.PI / 4;
      cap2.position.set(x, towerH + 2.5, len / 2 - 3);
      cap2.castShadow = true;
      g.add(t, cap2);
    }
    if (dome) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(7, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mats.domeGreen);
      d.position.set(0, h + 5, -len / 6);
      const drum2 = solid(13, 5, 13, mats.plaster2, 0);
      drum2.position.set(0, h, -len / 6);
      d.castShadow = true;
      g.add(d, drum2);
    }
    return g;
  };
  // San Francisco: on the west side of its plaza, façade facing east (a large convent behind).
  const sf = place(church({ len: 70, w: 24, h: 17, towers: 2, towerH: 30, stone: true }), P.sanFrancisco[0] + 10, P.sanFrancisco[1] - 85, false, [14, 36]);
  sf.rotation.y = ROT_V + Math.PI / 2 + Math.PI; // local +z (façade) toward +v (the plaza)
  sf.rotation.y = ROT_U;
  const conv = place(solid(60, 9, 60, mats.plaster2), P.sanFrancisco[0] - 50, P.sanFrancisco[1] - 85, true, [30, 30]);
  conv.userData.big = true;
  // La Compañía, on García Moreno one block southwest of the cathedral, façade on the street.
  const cia = church({ len: 58, w: 22, h: 16, towers: 0, dome: true, stone: true });
  place(cia, ...EXCL.cia.slice(0, 2), true, [12, 30]).rotation.y = ROT_U;
  place(church({ len: 60, w: 20, h: 15, towers: 1, towerH: 34 }), ...EXCL.merced.slice(0, 2), true, [31, 11]).rotation.y = ROT_U + Math.PI / 2;
  place(church({ len: 60, w: 20, h: 15, towers: 1, towerH: 26 }), ...EXCL.santoDomingo.slice(0, 2), true, [11, 31]).rotation.y = ROT_U + Math.PI;
  place(church({ len: 56, w: 20, h: 15, towers: 1, towerH: 26 }), ...EXCL.sanAgustin.slice(0, 2), true, [11, 29]).rotation.y = ROT_U;

  // Fountain (pila) in the middle of the plaza: estimate.
  const pila = new THREE.Group();
  pila.add(new THREE.Mesh(cyl(3.2, 3.4, 0.8, 16), mats.stone), new THREE.Mesh(at(cyl(0.5, 0.7, 2.6, 10), 0, 1.3, 0), mats.stone), new THREE.Mesh(at(cyl(1.2, 0.6, 0.4, 12), 0, 2.4, 0), mats.stone));
  pila.children[0].position.y = 0.4;
  for (const o of pila.children) o.geometry = worldUV(o.geometry, 2, 2);
  pila.traverse((o) => (o.castShadow = true));
  place(pila, 0, 0, true, [3, 3]);
  return list;
}

// El Panecillo fort, 1822. Naranjo (2022) describes sheds (galpones), a rain cistern and a deep
// ditch; its plan and size here are an estimate.
function fort(root, mats) {
  const g = new THREE.Group();
  const W = 70;
  const D = 46;
  const wallH = 3.2;
  for (const [w, d, x, z] of [[W, 1.6, 0, -D / 2], [W, 1.6, 0, D / 2], [1.6, D, -W / 2, 0], [1.6, D, W / 2, 0]]) {
    const m = solid(w, wallH, d, mats.stoneW, 10);
    m.position.set(x, 0, z);
    g.add(m);
  }
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) {
    const b = solid(7, wallH + 0.6, 7, mats.stoneW, 10);
    b.position.set(x, 0, z);
    b.rotation.y = Math.PI / 4;
    g.add(b);
  }
  for (const x of [-18, 14]) {
    const shed = solid(22, 3.6, 8, mats.plaster1);
    shed.position.set(x, 0, -12);
    const rf = new THREE.Mesh(worldUV(gableRoof(22, 8, 0.45, 0.6), 3, 3), mats.roof);
    rf.position.set(x, 3.55, -12);
    rf.castShadow = true;
    g.add(shed, rf);
  }
  root.add(g);
  return g;
}

// ---- Scene ------------------------------------------------------------------

export function quito5Layer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch5-quito",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      const rand = rng(1810);
      const t0 = performance.now();
      const light = addSun(site, { azimuth: 75, elevation: 25, color: 0xfff0dc, intensity: 2.2, range: 420 });
      api.light = light;
      api.site = site;
      const mats = {
        plaster1: new THREE.MeshStandardMaterial({ map: plasterTexture(1, 3), roughness: 0.95 }),
        plaster2: new THREE.MeshStandardMaterial({ map: plainPlaster(), roughness: 0.95 }),
        roof: new THREE.MeshStandardMaterial({ map: tileTexture(9), roughness: 0.85, side: THREE.DoubleSide }),
        stone: new THREE.MeshStandardMaterial({ map: stoneTexture(4), roughness: 0.9 }),
        stoneW: new THREE.MeshStandardMaterial({ map: stoneTexture(6, "#a8a296"), roughness: 0.9 }),
        domeGreen: new THREE.MeshStandardMaterial({ color: 0x4f7f6a, roughness: 0.5, metalness: 0.1 }),
      };
      // Landmark walls use one repeat per 4 m; give them a plain plaster rather than house fronts.
      for (const k of ["plaster1", "plaster2"]) {
        mats[k].map.wrapT = THREE.RepeatWrapping;
      }
      const ground = coverGround(site, SIZE, groundTex(), { segments: 240, lift: LIFT, cx: GC[0], cz: GC[1], fade: 0.36 });
      const patch = groundPatch(site, 0, 0, PATCH, patchTex(), { segments: 140, lift: LIFT + 0.45 });
      const { lots, cuartel } = cityLots(rand);
      api.cuartel = cuartel;
      const houses = houseBlocks(site.root, lots, { wall1: plasterTexture(1, 7), wall2: plasterTexture(2, 8), roof: tileTexture(10), maxSlope: 6, lift: LIFT, seat: "mid" });
      const marks = landmarks(site.root, mats);
      const fortG = fort(site.root, mats);
      api.fortG = fortG;
      fortG.position.set(P.panecillo[0], 0, P.panecillo[1]);
      marks.push({ obj: fortG, pts: [[P.panecillo[0] - 30, P.panecillo[1] - 20], [P.panecillo[0] + 30, P.panecillo[1] + 20], P.panecillo], fort: true });

      // Gate of the cuartel, on Espejo street (estimate).
      const [gx, gz] = xz(cuartel.center[0], cuartel.center[1] + cuartel.size / 2);
      const gate = new THREE.Mesh(box(3.2, 4, 0.4), new THREE.MeshStandardMaterial({ color: 0x24160d, roughness: 0.8 }));
      gate.position.set(gx, 0, gz);
      gate.rotation.y = ROT_U;
      site.root.add(gate);
      marks.push({ obj: gate, pts: [[gx, gz]], lift: 2 });

      const ground3 = (x, z) => patch.heightAt(x, z) ?? (site.groundAt(x, z) ?? 0) + LIFT + 0.45;
      api.ground3 = ground3;
      let sig = null;
      redrape(site, () => {
        ground.drape();
        patch.drape();
        // Rebuild the houses only when the terrain under the lots changed.
        let s = 0;
        for (let k = 0; k < lots.length; k += 7) s += site.groundAt(lots[k].x, lots[k].z) ?? 0;
        if (sig == null || Math.abs(s - sig) > 2) {
          sig = s;
          houses.rebuild((x, z) => coverAt(site, x, z, SIZE / 240 / 2));
        }
        for (const b of marks) {
          const ys = b.pts.map(([x, z]) => site.groundAt(x, z)).filter((y) => y != null);
          if (ys.length) b.obj.position.y = (b.fort ? Math.max(...ys) - 2 : Math.min(...ys)) + LIFT + (b.lift ?? 0);
        }
      });

      // ---- People ----
      const C = {};
      const mk = (key, parts, n, opts) => {
        const c = new Crowd(site.root, parts, n, { seed: key.length * 7 + n, ...opts });
        c.ground = ground3;
        c.visible.fill(0);
        C[key] = c;
        return c;
      };
      const coat = (h, s, l) => (i, r) => new THREE.Color().setHSL(h, s, l * (0.88 + r() * 0.2));
      const earthy = (i, r) => new THREE.Color().setHSL([0.07, 0.09, 0.02, 0.58, 0.12][i % 5], 0.15 + r() * 0.25, 0.18 + r() * 0.25);
      const darkCloth = (i, r) => new THREE.Color().setHSL(0.08, 0.1 + r() * 0.15, 0.08 + r() * 0.12);
      // Royal troops (militia and the Lima battalion). Colours are estimates.
      mk("royalShoulder", infantryParts({ pose: "shoulder", hat: "round", pack: false }), 220, { tint: coat(0.62, 0.45, 0.22), tint2: coat(0.12, 0.12, 0.82) });
      mk("royalAim", infantryParts({ pose: "aim", hat: "round", pack: false }), 160, { tint: coat(0.62, 0.45, 0.22), tint2: coat(0.12, 0.12, 0.82) });
      mk("officers", officerParts(), 8, { tint: coat(0.62, 0.5, 0.2), tint2: coat(0.12, 0.1, 0.85) });
      mk("men", townsfolkParts(), 900, { tint: earthy, tint2: darkCloth });
      mk("women", townsfolkParts({ women: true }), 420, { tint: earthy, tint2: darkCloth });
      // 1822: Battalion Albion entering the fort and the Spanish garrison (colours: estimates).
      mk("albion", infantryParts({ pose: "shoulder", hat: "shako", plume: 0xffffff }), 300, { tint: coat(0.0, 0.62, 0.32), tint2: coat(0.12, 0.08, 0.85) });
      mk("garrison", infantryParts({ pose: "rest", hat: "shako", pack: true, plume: 0xc0302a }), 240, { tint: coat(0.6, 0.45, 0.2), tint2: coat(0.1, 0.1, 0.82) });
      mk("riders", horseParts({ rider: "officer" }), 6, {
        tint: (i, r) => new THREE.Color().setHSL(0.07, 0.4, [0.12, 0.2, 0.28, 0.4][i % 4]),
        tint2: (i) => new THREE.Color().setHSL(0.62, 0.5, 0.2),
      });
      api.C = C;
      api.flags = [
        new Flag(site.root, "colombia", { crowd: C.albion, index: 4, pole: 3.4 }),
        new Flag(site.root, "burgundy", { crowd: C.garrison, index: 0, pole: 3.2 }),
      ];
      // A larger flag over the fort.
      api.fortFlag = new Flag(site.root, "colombia", { w: 3.2, h: 2.1, pole: 9 });
      api.fortFlag.group.visible = false;
      api.fortFlagSpain = new Flag(site.root, "burgundy", { w: 3.2, h: 2.1, pole: 9 });
      api.smoke = musketSmoke(site, site.root);
      api.smoke.setWind(-0.4, 0.2);

      // Lanterns for the night of 9–10 August.
      const lp = [];
      for (let k = 0; k < 10; k++) lp.push([...xz(-40 + k * 9, -48), 3]);
      for (let k = 0; k < 6; k++) lp.push([...xz(-30 + k * 12, -30 + (k % 2) * 8), 1.4]);
      api.lanterns = glows(site, site.root, lp, { size: 4 });
      api.lanterns.visible = false;

      site.onUpdate((dt) => {
        for (const c of Object.values(C)) if (c.meshes[0].visible) c.update(dt);
        api.smoke.update(dt);
        for (const f of api.flags) f.update(dt, ground3);
        const fx = P.panecillo[0] + 26;
        const fz = P.panecillo[1] - 14;
        for (const f of [api.fortFlag, api.fortFlagSpain]) {
          f.group.position.set(fx, (site.groundAt(fx, fz) ?? 0) + LIFT, fz);
          f.update(dt, ground3);
        }
        api.tick?.(dt);
      });

      api.ready = true;
      api.buildMs = performance.now() - t0;
      setPhase(api.pending ?? "night1809");
    },
  });

  const LIGHTS = {
    // Before dawn on 10 August: moonless sky, lanterns.
    night: { az: 78, el: 3, color: 0xffa070, sun: 0.9, hemi: 0.75, exposure: 1.3 },
    morning: { az: 72, el: 24, color: 0xffe2bc, sun: 2.4, hemi: 0.95, exposure: 1.0 },
    // 2 August 1810, about 2 p.m.: high sun from the northwest.
    afternoon: { az: 305, el: 58, color: 0xfff3e0, sun: 2.4, hemi: 1.0, exposure: 1.0 },
    late: { az: 292, el: 30, color: 0xffd9b0, sun: 2.2, hemi: 0.9, exposure: 1.0 },
  };
  function setLight(name, focus = [0, 0]) {
    const L = LIGHTS[name];
    const { sun, hemi } = api.light;
    const az = (L.az * Math.PI) / 180;
    const el = (L.el * Math.PI) / 180;
    sun.target.position.set(focus[0], 0, focus[1]);
    sun.position.set(focus[0] + Math.sin(az) * Math.cos(el) * 600, Math.sin(el) * 600, focus[1] - Math.cos(az) * Math.cos(el) * 600);
    sun.color.set(L.color);
    sun.intensity = L.sun;
    hemi.intensity = L.hemi;
    api.site.renderer.toneMappingExposure = L.exposure;
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    api.tick = null;
    const r = rng(phase.length * 31);
    const { C } = api;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      c.fallen.fill(0);
      c.action.fill(0);
      for (let i = 0; i < c.count; i++) c.place(i, 0, 0, 0);
    }
    api.smoke.clear();
    api.lanterns.visible = false;
    // Only draw the crowds this phase uses (hidden instances would still cost GPU time).
    const USE = {
      night1809: ["royalShoulder", "men", "officers"],
      junta1809: ["royalShoulder", "men", "women", "officers"],
      attack1810: ["royalShoulder", "royalAim", "men", "women"],
      after1810: ["royalShoulder", "royalAim", "men", "women"],
      capitulation1822: ["albion", "garrison", "riders", "officers"],
    }[phase] ?? [];
    for (const [k, c] of Object.entries(C)) for (const mesh of c.meshes) mesh.visible = USE.includes(k);
    api.fortFlag.group.visible = false;
    api.fortFlagSpain.group.visible = false;
    // The fort on El Panecillo was built after 1812 (Naranjo 2022): hide it in 1809–1810.
    api.fortG.visible = phase.endsWith("1822");
    if (phase === "city1822") setLight("morning");
    const show = (c, i, u, v, heading) => {
      const [x, z] = xz(u, v);
      c.visible[i] = 1;
      c.place(i, x, z, heading);
    };
    // Heading toward +v (southeast) is atan2(EV.x, EV.z); toward -v: opposite.
    const H_V = Math.atan2(EV[0], EV[1]);
    const H_U = Math.atan2(EU[0], EU[1]);
    // Ranks: `rows` deep, facing `heading`, centred at (u, v), along the u or v axis.
    const ranks = (c, from, n, u0, v0, alongU, heading, gap = 0.75, rows = 2) => {
      const cols = Math.ceil(n / rows);
      for (let k = 0; k < n; k++) {
        const col = k % cols;
        const row = Math.floor(k / cols);
        const a = (col - cols / 2) * gap + (r() - 0.5) * 0.12;
        const b = row * 1.1 + (r() - 0.5) * 0.15;
        show(c, from + k, alongU ? u0 + a : u0 + b, alongU ? v0 + b : v0 + a, heading + (r() - 0.5) * 0.08);
      }
    };
    const scatter = (c, n, u0, v0, ru, rv, heading, jitter = 1.2) => {
      for (let k = 0; k < n; k++) show(c, k, u0 + (r() - 0.5) * 2 * ru, v0 + (r() - 0.5) * 2 * rv, heading + (r() - 0.5) * jitter);
    };

    if (phase === "night1809") {
      setLight("night");
      api.lanterns.visible = true;
      // The troops of the cuartel, won over by Captain Juan Salinas, formed before the palace.
      // Their number is not recorded in our sources: about 170 figures (estimate).
      ranks(C.royalShoulder, 0, 170, 0, -26, true, -H_V + Math.PI * 0, 0.75, 3);
      for (let i = 0; i < 170; i++) C.royalShoulder.heading[i] = H_V + Math.PI;
      // A handful of conspirators crossing to the palace door.
      for (let k = 0; k < 8; k++) {
        show(C.men, k, -6 + k * 1.3, 0 + (r() - 0.5) * 2, H_V + Math.PI);
        const [tx, tz] = xz(-2 + k * 0.6, -51);
        C.men.moveTo(k, tx, tz, 0.9, 1 + k * 0.3);
      }
      show(C.officers, 0, 12, -28, H_V + Math.PI);
    } else if (phase === "junta1809") {
      setLight("morning");
      // Morning of 10 August: the people in the plaza; troops still before the palace.
      ranks(C.royalShoulder, 0, 170, 0, -32, true, H_V + Math.PI, 0.75, 3);
      for (let i = 0; i < 170; i++) C.royalShoulder.heading[i] = H_V + Math.PI;
      for (let k = 0; k < 600; k++) {
        const ang = r() * Math.PI * 2;
        const rad = 8 + Math.sqrt(r()) * 34;
        show(C.men, k, Math.cos(ang) * rad, Math.sin(ang) * rad * 0.8 + 4, H_V + Math.PI + (r() - 0.5) * 1.4);
      }
      for (let k = 0; k < 300; k++) {
        const ang = r() * Math.PI * 2;
        const rad = 8 + Math.sqrt(r()) * 34;
        show(C.women, k, Math.cos(ang) * rad, Math.sin(ang) * rad * 0.8 + 4, H_V + Math.PI + (r() - 0.5) * 1.4);
      }
      for (let k = 0; k < 4; k++) show(C.officers, k, -8 + k * 5, -30, H_V);
    } else if (phase === "attack1810" || phase === "after1810") {
      setLight(phase === "attack1810" ? "afternoon" : "late", xz(-90, -70));
      const cq = api.cuartel;
      const gate = [cq.center[0], cq.center[1] + cq.size / 2];
      if (phase === "attack1810") {
        // A small group runs down García Moreno from the plaza to the gate.
        for (let k = 0; k < 60; k++) {
          const u = -45 + r() * 60;
          const v = -50 + (r() - 0.5) * 10;
          show(C.men, k, u, v, H_U + Math.PI);
          const [tx, tz] = xz(gate[0] + 3 + r() * 10, gate[1] + 2 + r() * 5);
          C.men.moveTo(k, tx, tz, 2.6 + r(), r() * 2);
        }
        // Soldiers of the Lima battalion: a line in the street beyond the gate, firing up the
        // street, and the guard formed in the patio.
        ranks(C.royalAim, 0, 40, gate[0] - 18, -50, false, H_U, 0.7, 2);
        ranks(C.royalAim, 40, 40, gate[0] - 22, -50, false, H_U, 0.7, 2);
        ranks(C.royalShoulder, 0, 60, gate[0], gate[1] - 16, true, H_V, 0.75, 3);
        // Bystanders and people fleeing in the plaza.
        for (let k = 60; k < 400; k++) {
          const [u, v] = [(r() - 0.5) * 80, (r() - 0.5) * 80];
          show(C.men, k, u, v, r() * 6.28);
          const [tx, tz] = xz(u + (r() - 0.5) * 200 + 80, v + (r() - 0.2) * 200);
          C.men.moveTo(k, tx, tz, 2 + r() * 1.5, r() * 3);
        }
        for (let k = 0; k < 160; k++) {
          const [u, v] = [(r() - 0.5) * 80, (r() - 0.5) * 80];
          show(C.women, k, u, v, r() * 6.28);
          const [tx, tz] = xz(u + 60 + r() * 150, v + (r() - 0.5) * 200);
          C.women.moveTo(k, tx, tz, 1.8 + r(), r() * 3);
        }
        // About ten shots a second; each from a man whose musket kicks (figures.js action 2).
        fireAtWill(C.royalAim, 10, 0, 80, r);
        let t = 0;
        api.tick = (dt) => {
          t += dt;
          const c = C.royalAim;
          eachShot(c, (i) => {
            const h = c.heading[i];
            api.smoke.fire(c.x[i] + Math.sin(h) * 1.3, api.ground3(c.x[i], c.z[i]) + 1.45, c.z[i] + Math.cos(h) * 1.3, Math.sin(h), Math.cos(h));
          });
          // Some of the attackers fall at the gate.
          if (t > 4 && Math.random() < dt * 1.2) {
            const k = (Math.random() * 60) | 0;
            if (!C.men.moving[k]) C.men.fallen[k] = 1;
          }
        };
      } else {
        // After the killings: the dead inside the cuartel (about 32 prisoners according to the
        // sources) and people killed in the streets. No blood is shown.
        const S = cq.size / 2 - cq.depth - 2;
        for (let k = 0; k < 32; k++) {
          show(C.men, k, cq.center[0] + (r() - 0.5) * 2 * S, cq.center[1] + (r() - 0.5) * 2 * S, r() * 6.28);
          C.men.fallen[k] = 1;
        }
        for (let k = 32; k < 140; k++) {
          // Along the streets around the plaza and the cuartel.
          const along = (r() - 0.5) * 300;
          const st = r() < 0.5 ? [along, -50 + (r() - 0.5) * 8] : [-50 + (r() - 0.5) * 8, along];
          show(C.men, k, st[0], st[1], r() * 6.28);
          C.men.fallen[k] = 1;
        }
        for (let k = 0; k < 30; k++) {
          const along = (r() - 0.5) * 260;
          show(C.women, k, 50 + (r() - 0.5) * 8, along, r() * 6.28);
          C.women.fallen[k] = 1;
        }
        // Patrols in the streets; the gate is held.
        ranks(C.royalShoulder, 0, 60, cq.center[0], cq.center[1] + cq.size / 2 + 6, true, H_V, 0.75, 3);
        for (let k = 60; k < 140; k++) {
          const along = (r() - 0.5) * 320;
          const onU = r() < 0.5;
          show(C.royalShoulder, k, onU ? along : -50, onU ? -50 : along, onU ? H_U : H_V);
          const [tx, tz] = onU ? xz(along + 40, -50) : xz(-50, along + 40);
          C.royalShoulder.moveTo(k, tx, tz, 1.1, r() * 4);
        }
        for (let k = 0; k < 40; k++) {
          show(C.royalAim, k, cq.center[0] + (r() - 0.5) * 30, cq.center[1] + (r() - 0.5) * 20, r() * 6.28);
        }
      }
    } else if (phase === "capitulation1822") {
      setLight("late", P.panecillo);
      const [px, pz] = P.panecillo;
      // 25 May 1822: the Spanish garrison of the fort formed with arms grounded; the Albion
      // marches up to take it over, with the Colombian colours (Naranjo 2022, from López).
      const put = (c, k, x, z, h) => {
        c.visible[k] = 1;
        c.place(k, x, z, h);
      };
      for (let k = 0; k < 240; k++) put(C.garrison, k, px - 26 + (k % 40) * 0.8, pz + 4 + Math.floor(k / 40) * 1.1, Math.PI);
      // Column of fours climbing from the city to the north side of the fort (its gate
      // position is unknown).
      for (let k = 0; k < 300; k++) {
        const row = Math.floor(k / 4);
        const col = k % 4;
        put(C.albion, k, px + 12 + (col - 1.5) * 0.8 + row * 0.15, pz - 60 - row * 1.2, 0);
        C.albion.moveTo(k, px + 8 + (col - 1.5) * 0.8, pz - 30 - row * 1.1, 1.0, 1);
      }
      for (let k = 0; k < 3; k++) put(C.riders, k, px + 2 + k * 3, pz - 27, 0);
      for (let k = 0; k < 4; k++) put(C.officers, k, px - 4 + k * 2, pz + 2, 0);
      api.fortFlag.group.visible = true;
      api.fortFlagSpain.group.visible = false;
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
