// La Tolita (delta of the Santiago river, Esmeraldas), c. 200 a. C. – 400 d. C.
// Sources (see /capitulo-1/fuentes.html#tolita): Valdez 1987; Ugalde 2009; Scott 2011; Scott & Bray
// 1980. A ceremonial center and regional necropolis of many earth mounds (tolas) forming a U-shaped
// plaza; gold and platinum metalwork. The count, size and arrangement of the tolas, the houses, the
// workshop and the exact spot on the island are estimates (the island spans about 1°05'–1°12' N,
// 79°01'–79°05' W; the model sits near its eastern shore).
import * as THREE from "three";
import { SiteLayer, rng, addSun, drapedGround, canvasTexture, billboard, faceCamera } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import {
  at, cyl, sph, merge, ground3, lowest, paintGround, mottle, smoothGround, field, softSpot, detailPatch, closeDetail,
  thatchTex, woodTex, caneTex, grassTex, earthTex, daubTex,
  personKind, cottonTint, Idle, plantKind, plants, scatter, hearths, water,
  lazy, keepSeated,
} from "@scenes/ch1-common";

export const ORIGIN = [-79.0165, 1.178];

// The river's west bank in local meters (from the satellite image): x = 410 + 0.33 z.
const bankX = (z) => 410 + 0.33 * z;

// Tolas: [x, z, radius x, radius z, height]. U open to the east (toward the river).
const TOLAS = [
  [-150, 0, 34, 26, 8], // the largest, closing the U
  [-120, -78, 24, 20, 6], [-60, -110, 22, 18, 5], [10, -118, 20, 16, 4.5], [80, -112, 18, 16, 4],
  [-120, 80, 24, 20, 6], [-60, 112, 22, 18, 5], [10, 120, 20, 16, 4.5], [80, 114, 18, 16, 4],
  [-230, -60, 18, 15, 3.5], [-240, 70, 20, 16, 4], [-200, 170, 15, 13, 3], [-190, -170, 16, 14, 3],
  [140, -190, 14, 12, 2.5], [150, 200, 14, 12, 2.5], [-300, 10, 16, 14, 3], [40, -220, 12, 11, 2.5],
  [30, 230, 13, 11, 2.5], [-110, -220, 14, 12, 3], [-120, 240, 15, 12, 3],
];
const WORKSHOP = [165, 25];

const tolaTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(17);
    g.fillStyle = "#5f6b3a";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) {
      g.strokeStyle = `hsla(${70 + r() * 30}, ${30 + r() * 25}%, ${22 + r() * 22}%, 0.8)`;
      g.beginPath();
      const x = r() * w;
      const y = r() * h;
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 5);
      g.stroke();
    }
    // Worn paths and bare earth patches.
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(110,85,55,${0.2 + r() * 0.3})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 6 + r() * 16, 3 + r() * 8, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat: [6, 2] });

function groundTex(size) {
  return paintGround(size, 400, (g, P, S, r, w, h) => {
    // Humid forest floor and undergrowth.
    mottle(g, w, h, r, "#3f4f2a", ["#4a5c30", "#36452a", "#5a6738", "#2f3d22", "#556140"], 3400, 40);
    // The cleared village: an irregular clearing of grass and trodden earth, gardens at its edge.
    const edge = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const k = 0.85 + r() * 0.3;
      edge.push(P(-40 + Math.cos(a) * 360 * k, Math.sin(a) * 330 * k));
    }
    g.globalAlpha = 0.75;
    g.fillStyle = "#68703f";
    g.beginPath();
    edge.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
    for (let i = 0; i < 30; i++) {
      const a = r() * Math.PI * 2;
      field(g, P, S, r, -40 + Math.cos(a) * 300, Math.sin(a) * 270, 30 + r() * 40, 20 + r() * 30, r() * 3, ["#6e6a3c", "#7a6a48", "#5f6a35"][(r() * 3) | 0], 1.2);
    }
    softSpot(g, P(-20, 0), S(125), S(90), "#8a7a5c", 0.85);
    for (let i = 0; i < 12000; i++) {
      const [px, py] = P(-40 + (r() - 0.5) * 700, (r() - 0.5) * 640);
      g.fillStyle = r() < 0.5 ? `rgba(120,95,60,${r() * 0.35})` : `rgba(60,80,30,${r() * 0.3})`;
      g.fillRect(px, py, 2 + r() * 3, 2 + r() * 3);
    }
    // Mud flats along the bank, then the river.
    g.save();
    for (let z = -size / 2; z < size / 2; z += 4) {
      const [bx, by] = P(bankX(z), z);
      g.fillStyle = "#6e5f45";
      g.fillRect(bx - S(18), by, S(30), S(4) + 1);
      g.fillStyle = "#5c5a48";
      g.fillRect(bx + S(12), by, w, S(4) + 1);
    }
    g.restore();
    // Raised causeways (Valdez 2008) crossing the low ground west of the village: estimate of route.
    g.strokeStyle = "rgba(140,120,85,0.85)";
    g.lineWidth = S(4);
    for (const path of [[[-190, 0], [-420, -30], [-800, -60]], [[-80, 150], [-160, 380], [-260, 800]]]) {
      g.beginPath();
      path.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))));
      g.stroke();
    }
  });
}

// River alpha: white east of the bank.
const riverAlpha = (size) =>
  canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    g.filter = "blur(3px)";
    g.fillStyle = "#fff";
    g.beginPath();
    const P = (x, z) => [w / 2 + (x / size) * w, h / 2 + (z / size) * h];
    g.moveTo(...P(bankX(-size / 2) + 6, -size / 2));
    g.lineTo(...P(bankX(size / 2) + 6, size / 2));
    g.lineTo(...P(size / 2, size / 2));
    g.lineTo(...P(size / 2, -size / 2));
    g.fill();
    // Fade at the far edges.
    g.filter = "none";
    const grad = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.5);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,1)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });

// A rectangular house with a steep gable roof of palm thatch and a raised floor on posts (estimate).
function houseGeos() {
  const W = 7;
  const D = 4.5;
  const H = 2.4;
  const F = 0.8; // raised floor
  const walls = new THREE.BoxGeometry(W, H, D).translate(0, F + H / 2, 0);
  const posts = merge([
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => at(cyl(0.1, 0.12, F + 9, 6), (sx * W) / 2.1, (F - 9) / 2, (sz * D) / 2.1))),
    at(new THREE.BoxGeometry(W + 0.3, 0.15, D + 0.3), 0, F, 0),
    // Ladder.
    at(new THREE.BoxGeometry(0.5, 0.06, 1.4), 0, F / 2, D / 2 + 0.6, -0.6),
  ]);
  const rise = 3.4;
  const shape = new THREE.Shape([new THREE.Vector2(-D / 2 - 0.9, 0), new THREE.Vector2(D / 2 + 0.9, 0), new THREE.Vector2(0, rise)]);
  const roof = new THREE.ExtrudeGeometry(shape, { depth: W + 1.4, bevelEnabled: false }).translate(0, 0, -(W + 1.4) / 2).rotateY(Math.PI / 2).translate(0, F + H - 0.2, 0);
  const door = new THREE.BoxGeometry(1, 1.7, 0.1).translate(0, F + 0.85, D / 2 + 0.01);
  return { walls, posts, roof, door };
}

export function tolitaLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-tolita",
    lngLat: ORIGIN,
    minZoom: 12,
    build: lazy((site) => {
      const rand = rng(100);
      // Humid, hazy late morning.
      const { sun, hemi } = addSun(site, { azimuth: 95, elevation: 48, color: 0xfff3e0, intensity: 2.0, range: 360 });
      hemi.intensity = 1.2;
      const SIZE = 2400;
      // The elevation model here is forest canopy noise: smooth it and lift the period ground above it.
      const resmooth = smoothGround(site, SIZE + 200, { cell: 20, radius: 2, lift: 5 });
      const groundMap = groundTex(SIZE);
      const ground = drapedGround(site, SIZE, groundMap, { segments: 130 });
      const river = water(site, SIZE, { color: 0x3f6a70, alpha: riverAlpha(SIZE), repeat: 80, speed: 0.006, opacity: 0.97 });
      api.river = river;

      const mats = {
        tola: new THREE.MeshStandardMaterial({ map: tolaTex(), roughness: 1 }),
        thatch: new THREE.MeshStandardMaterial({ map: thatchTex(23, 36, 42, [0.3, 0.3]), roughness: 1 }),
        wall: new THREE.MeshStandardMaterial({ map: caneTex(9, "#9a7f55", [3, 1]), roughness: 0.95 }),
        posts: new THREE.MeshStandardMaterial({ map: woodTex(10, "#5e4630"), roughness: 0.9 }),
        dark: new THREE.MeshStandardMaterial({ color: 0x140e08, roughness: 1 }),
      };

      // Tolas as instanced lathe mounds (rounded, grassed; 8 m of foundation below ground).
      const prof = [[0.001, -1.4], [1.12, -1.4], [1.0, 0], [0.9, 0.35], [0.72, 0.8], [0.6, 0.97], [0.45, 1], [0.001, 1]].map(([r, y]) => new THREE.Vector2(r, y));
      const tolaGeo = new THREE.LatheGeometry(prof, 36);
      const tolas = new THREE.InstancedMesh(tolaGeo, mats.tola, TOLAS.length);
      tolas.castShadow = tolas.receiveShadow = true;
      tolas.frustumCulled = false;
      site.root.add(tolas);
      TOLAS.forEach((_, i) => tolas.setColorAt(i, new THREE.Color().setHSL(0.15, 0.2, 0.8 + rand() * 0.2)));

      // Houses: on the larger tolas and around the plaza.
      const houseList = [];
      TOLAS.forEach(([x, z, rx, rz, h], i) => {
        if (h >= 4.5) houseList.push({ x, z, rot: Math.atan2(-z, -x) + Math.PI / 2, tola: i });
      });
      const homes = scatter(rand, 120, (r) => [-40 + (r() - 0.5) * 640, (r() - 0.5) * 600], ([x, z]) => {
        if (x > bankX(z) - 40) return false;
        if (Math.abs(x + 20) < 130 && Math.abs(z) < 95) return false; // keep the plaza open
        return !TOLAS.some(([tx, tz, rx, rz]) => Math.hypot((x - tx) / (rx + 8), (z - tz) / (rz + 8)) < 1);
      });
      for (const [x, z] of homes) {
        if (houseList.some((o) => Math.hypot(o.x - x, o.z - z) < 14)) continue;
        houseList.push({ x, z, rot: Math.round(rand() * 4) * (Math.PI / 2) + (rand() - 0.5) * 0.3 });
      }
      // The workshop: an open shed by the river.
      api.houses = houseList;
      const hg = houseGeos();
      const hMeshes = [[hg.walls, mats.wall], [hg.posts, mats.posts], [hg.roof, mats.thatch], [hg.door, mats.dark]].map(([geo, mat]) => {
        const m = new THREE.InstancedMesh(geo, mat, houseList.length);
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        houseList.forEach((_, i) => m.setColorAt(i, new THREE.Color().setHSL(0.09, 0.15, 0.75 + rand() * 0.25)));
        site.root.add(m);
        return m;
      });
      const shed = new THREE.Group();
      const shedRoofShape = new THREE.Shape([new THREE.Vector2(-3.4, 0), new THREE.Vector2(3.4, 0), new THREE.Vector2(0, 2.6)]);
      const shedRoof = new THREE.Mesh(new THREE.ExtrudeGeometry(shedRoofShape, { depth: 8, bevelEnabled: false }).translate(0, 2.4, -4), mats.thatch);
      shedRoof.castShadow = shedRoof.receiveShadow = true;
      shed.add(shedRoof);
      for (const [px, pz] of [[-2.6, -3.6], [2.6, -3.6], [-2.6, 3.6], [2.6, 3.6], [0, -3.6], [0, 3.6]]) {
        const p = new THREE.Mesh(cyl(0.09, 0.11, 2.6 + 6, 6).translate(0, (2.6 - 6) / 2, 0), mats.posts);
        p.position.set(px, 0, pz);
        p.castShadow = true;
        shed.add(p);
      }
      // Benches, a basin of river sand, and finished gold pieces laid on a cloth.
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.9).translate(0, 0.25, 0), mats.posts);
      bench.position.set(1.2, 0, -1.5);
      bench.castShadow = bench.receiveShadow = true;
      shed.add(bench);
      const gold = new THREE.MeshStandardMaterial({ color: 0xe0b450, metalness: 1, roughness: 0.25, emissive: 0x3a2400 });
      const pieces = merge([
        at(sph(0.11, 10, 6), 0.7, 0.53, -1.5, 0, 0, 0, 1, 0.25, 1.2), // a small mask
        at(cyl(0.07, 0.07, 0.01, 14), 1.1, 0.51, -1.4),
        at(cyl(0.05, 0.05, 0.01, 14), 1.3, 0.51, -1.65),
        at(cyl(0.09, 0.09, 0.01, 14), 1.6, 0.51, -1.45),
        at(new THREE.TorusGeometry(0.05, 0.01, 6, 14), 1.85, 0.52, -1.55, Math.PI / 2),
      ]);
      const goldMesh = new THREE.Mesh(pieces, gold);
      goldMesh.castShadow = true;
      shed.add(goldMesh);
      const crucible = new THREE.Mesh(cyl(0.12, 0.08, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.9, emissive: 0xff5a10, emissiveIntensity: 0.6 }));
      crucible.position.set(-1.2, 0.25, 0.6);
      shed.add(crucible);
      shed.position.set(WORKSHOP[0], 0, WORKSHOP[1]);
      shed.rotation.y = 0.15;
      site.root.add(shed);
      api.shed = shed;

      // Vegetation: mangroves on the bank, tall forest behind the village, palms (native species).
      const bankTrees = [];
      for (let z = -1100; z < 1100; z += 7 + rand() * 6) {
        if (Math.abs(z - WORKSHOP[1] - 60) < 50) continue; // the landing by the workshop
        const n = 1 + ((rand() * 3) | 0);
        for (let k = 0; k < n; k++) bankTrees.push({ x: bankX(z) - 6 + rand() * 22, z: z + (rand() - 0.5) * 6, s: 0.8 + rand() * 0.5, rot: rand() * 6.3, color: new THREE.Color().setHSL(0.27 + rand() * 0.06, 0.35 + rand() * 0.2, 0.17 + rand() * 0.07) });
      }
      const inVillage = ([x, z]) => Math.hypot((x + 40) / 380, z / 350) < 1;
      const forestPts = scatter(rand, 2600, (r) => [(r() - 0.5) * 2200, (r() - 0.5) * 2200], ([x, z]) => x < bankX(z) - 30 && !inVillage([x, z]) && Math.hypot(x, z) < 1100);
      const green = (r) => new THREE.Color().setHSL(0.24 + r() * 0.1, 0.3 + r() * 0.25, 0.2 + r() * 0.1);
      const vege = [
        plants(site, site.root, plantKind("mangrove", 2), bankTrees),
        plants(site, site.root, plantKind("rain", 4), forestPts.slice(0, 1900).map(([x, z]) => ({ x, z, s: 0.8 + rand() * 0.6, rot: rand() * 6.3, color: green(rand) }))),
        plants(site, site.root, plantKind("palm", 6), forestPts.slice(1900, 2050).map(([x, z]) => ({ x, z, s: 0.8 + rand() * 0.5, rot: rand() * 6.3, color: new THREE.Color().setHSL(0.22, 0.4, 0.28 + rand() * 0.1) }))),
        plants(site, site.root, plantKind("shrub", 8), forestPts.slice(2050).map(([x, z]) => ({ x, z, s: 1 + rand() * 1.5, rot: rand() * 6.3, color: green(rand) })), { shadow: false }),
      ];
      // A few shade trees in the village.
      const shade = scatter(rand, 40, (r) => [-40 + (r() - 0.5) * 660, (r() - 0.5) * 600], ([x, z]) => x < bankX(z) - 40 && !(Math.abs(x + 20) < 130 && Math.abs(z) < 95) && !TOLAS.some(([tx, tz, rx, rz]) => Math.hypot((x - tx) / (rx + 4), (z - tz) / (rz + 4)) < 1) && !houseList.some((o) => Math.hypot(o.x - x, o.z - z) < 9) && Math.hypot(x - WORKSHOP[0], z - WORKSHOP[1]) > 45);
      vege.push(plants(site, site.root, plantKind("rain", 12), shade.map(([x, z]) => ({ x, z, s: 0.55 + rand() * 0.3, rot: rand() * 6, color: green(rand) }))));

      // Dugout canoes on the river (estimate).
      const canoeGeo = merge([at(sph(1, 12, 6), 0, 0.15, 0, 0, 0, 0, 0.45, 0.3, 4.2)]);
      const canoes = new THREE.InstancedMesh(canoeGeo, new THREE.MeshStandardMaterial({ map: woodTex(30, "#6a4b2e"), roughness: 0.85 }), 8);
      canoes.castShadow = true;
      canoes.frustumCulled = false;
      site.root.add(canoes);
      api.canoes = Array.from({ length: 8 }, (_, i) => ({ z: -600 + i * 160 + rand() * 60, off: 25 + rand() * 120, v: (rand() < 0.5 ? -1 : 1) * (1.2 + rand() * 0.8), moored: i < 2 }));
      api.canoes[0].z = WORKSHOP[1] + 55;
      api.canoes[0].off = 4;
      api.canoes[1].z = WORKSHOP[1] + 66;
      api.canoes[1].off = 5;

      // People.
      const g3 = ground3(site);
      const kinds = {
        women: new Crowd(site.root, personKind({ sex: "f", h: 1.5, garment: "skirt", hair: "long", extras: ["earspools"], bands: 2, seed: 11 }), 200, { seed: 51, tint: cottonTint }),
        men: new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "tied", extras: ["pectoral"], seed: 12 }), 200, { seed: 52, tint: cottonTint }),
        porters: new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "long", extras: ["bundle"], seed: 13 }), 60, { seed: 53, tint: cottonTint }),
        paddlers: new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "long", extras: ["paddle"], seed: 14 }), 16, { seed: 54, tint: cottonTint }),
        smiths: new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "tied", extras: ["earspools"], seed: 15 }), 5, { seed: 55, tint: cottonTint }),
        panners: new Crowd(site.root, personKind({ sex: "f", h: 1.5, garment: "skirt", hair: "long", extras: ["basket"], seed: 16 }), 8, { seed: 56, tint: cottonTint }),
      };
      api.idles = {};
      for (const [k, c] of Object.entries(kinds)) {
        c.ground = g3;
        api.idles[k] = new Idle(c, k.length * 7);
        site.onUpdate((dt) => {
          api.idles[k].update(dt);
          c.update(dt);
        });
      }
      // Paddlers ride the canoes; panners stand knee-deep at the river's edge.
      const waterY = () => river.position.y;
      kinds.paddlers.ground = () => waterY() + 0.15;
      kinds.panners.ground = () => waterY() - 0.45;
      api.crowds = kinds;
      for (let j = 0; j < 4; j++) kinds.paddlers.visible[j] = 0; // the moored canoes have no crew
      // Wooden pans (bateas) in the panners' hands.
      const batea = new THREE.InstancedMesh(merge([at(sph(0.3, 10, 4, 0), 0, 0, 0, Math.PI, 0, 0, 1, 0.25, 1)]), mats.posts, 8);
      batea.frustumCulled = false;
      site.root.add(batea);

      // The smiths' fires, brighter than cooking fires.
      api.forge = hearths(site, [[WORKSHOP[0] - 1.2, WORKSHOP[1] + 0.6]], { height: 12, glow: 1.4 });
      api.cooking = hearths(site, houseList.filter((_, i) => i % 7 === 2).map((o) => [o.x + 6, o.z + 2]), { height: 18 });

      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const Y = new THREE.Vector3(0, 1, 0);
      site.onUpdate((dt) => {
        const wy = waterY();
        api.canoes.forEach((c, i) => {
          if (!c.moored) {
            c.z += c.v * dt;
            if (c.z > 900) c.z = -900;
            if (c.z < -900) c.z = 900;
          }
          const x = bankX(c.z) + c.off;
          q.setFromAxisAngle(Y, Math.atan2(0.33, 1) + (c.moored ? 0.5 : 0));
          m4.compose(new THREE.Vector3(x, wy + 0.05, c.z), q, new THREE.Vector3(1, 1, 1));
          canoes.setMatrixAt(i, m4);
          // Two paddlers per moving canoe.
          if (!c.moored) for (const k of [0, 1]) {
            const j = i * 2 + k;
            if (j < kinds.paddlers.count) kinds.paddlers.place(j, x + 0.0, c.z + (k ? 1.6 : -1.6), c.v > 0 ? 0.32 : Math.PI + 0.32);
          }
        });
        canoes.instanceMatrix.needsUpdate = true;
        const P = kinds.panners;
        for (let i = 0; i < P.count; i++) {
          const a = P.heading[i];
          m4.compose(new THREE.Vector3(P.x[i] + Math.sin(a) * 0.45, wy + 0.25 + Math.sin(api.t * 2 + i) * 0.05, P.z[i] + Math.cos(a) * 0.45), q.setFromAxisAngle(Y, a), new THREE.Vector3(1, 1, 1));
          batea.setMatrixAt(i, m4);
        }
        batea.instanceMatrix.needsUpdate = true;
        api.t = (api.t ?? 0) + dt;
      });

      const yard = detailPatch(site, WORKSHOP[0] - 10, WORKSHOP[1] + 10, 80, { base: groundMap, baseSize: SIZE, seed: 88, overlay: closeDetail(["#5e6a38", "#7a6a4a", "#4f5a30", "#857452"], (g, w, h, r) => {
        // Charcoal and ash around the work area.
        for (let i = 0; i < 300; i++) {
          g.fillStyle = `rgba(30,25,20,${0.2 + r() * 0.4})`;
          g.fillRect(w * 0.55 + (r() - 0.5) * 90, h * 0.4 + (r() - 0.5) * 90, 2 + r() * 3, 2 + r() * 3);
        }
      }) });
      keepSeated(site, () => {
        resmooth();
        const ok = ground.drape();
        yard.drape();
        // Water level: a little above the lowest bank samples.
        let lo = Infinity;
        for (let z = -300; z <= 300; z += 50) {
          const y = site.groundAt(bankX(z) + 150, z);
          if (y != null) lo = Math.min(lo, y);
        }
        if (lo !== Infinity) {
          api.level = lo + 1.5 + (site.altitude ?? 0);
          river.userData.level = api.level;
        }
        TOLAS.forEach(([x, z, rx, rz, h], i) => {
          const base = lowest(site, [[x - rx, z], [x + rx, z], [x, z - rz], [x, z + rz], [x, z]]);
          m4.compose(new THREE.Vector3(x, base.y + 1.1, z), q.identity(), new THREE.Vector3(rx, h, rz));
          tolas.setMatrixAt(i, m4);
          TOLAS[i].top = base.y + 1.1 + h;
        });
        tolas.instanceMatrix.needsUpdate = true;
        houseList.forEach((o, i) => {
          const y = o.tola != null ? TOLAS[o.tola].top - 0.3 : lowest(site, [[o.x - 3.5, o.z - 2.3], [o.x + 3.5, o.z + 2.3], [o.x + 3.5, o.z - 2.3], [o.x - 3.5, o.z + 2.3]]).y + 1.1;
          m4.compose(new THREE.Vector3(o.x, y, o.z), q.setFromAxisAngle(Y, o.rot), new THREE.Vector3(1, 1, 1));
          for (const m of hMeshes) m.setMatrixAt(i, m4);
        });
        for (const m of hMeshes) m.instanceMatrix.needsUpdate = true;
        shed.position.y = lowest(site, [[WORKSHOP[0] - 3, WORKSHOP[1] - 4], [WORKSHOP[0] + 3, WORKSHOP[1] + 4]]).y + 1.15;
        for (const v of vege) v.seat();
        return ok;
      });
      // Keep the water at its level (the helper sets y from `level`, which starts at 0 m a.s.l.).
      site.onUpdate(() => {
        if (api.level != null) river.position.y = api.level - (site.altitude ?? 0);
      });
      api.ready = true;
      setPhase(api.pending ?? "isla");
    }),
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(7);
    const { women, men, porters, smiths, panners } = api.crowds;
    for (const idle of Object.values(api.idles)) idle.clear();
    const homes = api.houses.filter((o) => o.tola == null);
    const near = (c, name, n0, radius) => {
      for (let i = n0; i < c.count; i++) {
        const o = homes[(rand() * homes.length) | 0];
        const x = o.x + (rand() - 0.5) * 16;
        const z = o.z + 5 + rand() * 6;
        c.place(i, x, z, rand() * 6.3);
        api.idles[name].set(i, x, z, radius, 0.6, rand() < 0.4 ? [o.x, o.z] : null);
      }
    };
    near(women, "women", 0, 4);
    near(men, "men", 0, 6);
    // Porters carry bundles up and down the large tola and along the causeway (illustration).
    for (let i = 0; i < porters.count; i++) {
      const sx = -60 + rand() * 120;
      const sz = (rand() - 0.5) * 120;
      porters.place(i, sx, sz, 0);
      porters.route(i, [[-120, (rand() - 0.5) * 10], [-150 + (rand() - 0.5) * 8, (rand() - 0.5) * 10], [sx, sz]], 0.9 + rand() * 0.3, rand() * 40);
    }
    // Smiths in the shed, at the fire and the bench.
    const [wx, wz] = WORKSHOP;
    const spots = [[-1.9, 0.6], [-0.6, 1.2], [1.2, -0.7], [0.4, -0.7], [2.0, -0.8]];
    spots.forEach(([dx, dz], i) => {
      smiths.place(i, wx + dx, wz + dz, 0);
      api.idles.smiths.set(i, wx + dx, wz + dz, 0.3, 0.3, i < 2 ? [wx - 1.2, wz + 0.6] : [wx + 1.2, wz - 1.5]);
    });
    // Panners in the shallows below the workshop.
    for (let i = 0; i < panners.count; i++) {
      const z = wz + 40 + i * 4 + rand() * 2;
      const x = bankX(z) + 3 + rand() * 4;
      panners.place(i, x, z, -Math.PI / 2 + (rand() - 0.5));
      api.idles.panners.set(i, x, z, 1.2, 0.3, [x - 5, z]);
    }
    if (phase === "oro") {
      // More people around the workshop in the close-up.
      for (let i = 0; i < 12; i++) {
        const x = wx - 8 - rand() * 14;
        const z = wz - 6 + rand() * 16;
        women.place(i, x, z, 0);
        api.idles.women.set(i, x, z, 2, 0.5, [wx, wz]);
      }
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
