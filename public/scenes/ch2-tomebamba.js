// Tomebamba (Tumipampa), today Cuenca: from the Inca war against the Cañari to the city of
// Huayna Cápac and the arrival of his body.
//
// Sources (see /capitulo-2/fuentes.html):
// - Cieza de León, Crónica del Perú I (1553), ch. 44: buildings "among the richest and most splendid in
//   the whole kingdom", on a wide plain near two small rivers; temple of the sun of finely worked stone,
//   some said brought from Cuzco; doorways "handsomely and brightly painted" with precious stones and
//   emeralds; interior walls of the temple and palaces "lined with plates of the finest gold stamped with
//   many figures"; straw roofs; bunches of golden straw, jars of gold; more than 200 women of the Sun;
//   many buildings for troops and storehouses "always kept full". Cañari houses: "small, and built of
//   stone with straw roofs".
// - Sarmiento de Gamboa, Historia de los Incas (1572), ch. 44–45, 60–62: Túpac Inca fights the Cañari
//   and Quitos at Tumipampa; Huayna Cápac born there, builds "great edifices"; his body embalmed there.
// - Pumapungo park today: about 4 ha; five terraces up to the main temple; a pool (kucha), canal, tunnel;
//   Uhle (1923) placed an acllahuasi there. Exact plan of each building: unknown. Layout here: estimate.
import * as THREE from "three";
import { SiteLayer, rng, addSun, drapedGround, liftInstances } from "@scenes/engine";
import { Crowd, clothTexture, checkerTunic } from "@scenes/figures";
import {
  materials, Arch, building, roundHouse, wallSeg, slab, seat, trees, plants, water, groundTex, paintPath,
  llamaParts, womanParts, litterParts, idle, autoDrape, clearGroup, cropTex, dyed, TILE,
 lazy, matteGround, lam,
} from "@scenes/ch2-common";

// Pumapungo, on the terrace above the Tomebamba river (center of the archaeological park, approximate).
export const ORIGIN = [-78.9962, -2.9055];

const SIZE = 2400;
// Qhapaq Ñan: from Quito in the north, through the city, across the river toward Cuzco.
const ROAD = [[-260, -1200], [-140, -620], [-70, -330], [-55, -205], [-30, -120], [-150, -60], [-170, 120], [-150, 290], [-60, 520], [60, 1200]];
const RIVER = [[-1200, 330], [-700, 300], [-300, 300], [0, 310], [300, 335], [700, 380], [1200, 430]];
// Five terraces stepping down from the temple toward the river.
const TERR = { x0: -110, x1: 110, z: [8, 44, 80, 116, 152, 188], seg: 44 };
const PLAZA = { x: -10, z: -155, w: 150, d: 95 };
const POOL = { x: 0, z: 222, w: 36, d: 22 };

function groundInca(size) {
  return groundTex(size, {
    seed: 11,
    paint(g, P, S, r) {
      // River with its gravel banks.
      paintPath(g, P, S, RIVER, 34, "rgba(150,140,118,0.9)");
      paintPath(g, P, S, RIVER, 18, "rgba(70,92,96,1)");
      // Town ground: trampled earth around the precinct.
      const [cx, cz] = P(0, -80);
      const grad = g.createRadialGradient(cx, cz, S(80), cx, cz, S(330));
      grad.addColorStop(0, "rgba(128,112,84,0.45)");
      grad.addColorStop(1, "rgba(128,112,84,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, g.canvas.width, g.canvas.height);
      // Grass and weeds along walls and paths.
      for (let i = 0; i < 40000; i++) {
        const [x, z] = P((r() - 0.5) * 700, -80 + (r() - 0.5) * 600);
        g.fillStyle = `hsla(${70 + r() * 30}, 30%, ${25 + r() * 15}%, ${r() * 0.3})`;
        g.fillRect(x, z, 1 + r() * 1.5, 1 + r() * 1.5);
      }
      // Plaza of packed earth.
      g.fillStyle = "#9b8565";
      const [px, pz] = P(PLAZA.x - PLAZA.w / 2, PLAZA.z - PLAZA.d / 2);
      g.fillRect(px, pz, S(PLAZA.w), S(PLAZA.d));
      for (let i = 0; i < 3000; i++) {
        g.fillStyle = `rgba(60,45,30,${r() * 0.15})`;
        g.fillRect(px + r() * S(PLAZA.w), pz + r() * S(PLAZA.d), 2, 2);
      }
      // Terraced slope and pool area.
      g.fillStyle = "rgba(110,98,70,0.9)";
      const [tx, tz] = P(TERR.x0 - 10, 0);
      g.fillRect(tx, tz, S(TERR.x1 - TERR.x0 + 20), S(250));
      paintPath(g, P, S, ROAD, 6, "rgba(125,108,84,0.95)");
    },
  });
}

function groundBefore(size) {
  return groundTex(size, {
    seed: 12,
    paint(g, P, S, r) {
      paintPath(g, P, S, RIVER, 34, "rgba(150,140,118,0.9)");
      paintPath(g, P, S, RIVER, 18, "rgba(70,92,96,1)");
      // Footpaths between Cañari hamlets.
      paintPath(g, P, S, [[-900, -500], [-300, -380], [0, -420], [400, -300], [900, -350]], 2.5, "rgba(120,104,80,0.8)");
      paintPath(g, P, S, [[-200, 900], [-120, 300], [-60, -380], [-150, -900]], 2.5, "rgba(120,104,80,0.8)");
    },
  });
}

// Light per phase. Cuenca is near the equator: a high sun most of the day.
const LIGHT = {
  war: { az: 80, el: 38, color: 0xfff1dc, sun: 2.3, hemi: 1.0, exp: 1.0 },
  build: { az: 70, el: 55, color: 0xfff4e4, sun: 2.4, hemi: 1.0, exp: 1.0 },
  height: { az: 95, el: 30, color: 0xffe6c4, sun: 2.5, hemi: 1.0, exp: 1.0 },
  gold: { az: 265, el: 42, color: 0xffe8c8, sun: 2.6, hemi: 1.1, exp: 1.05 },
  mourning: { az: 262, el: 6, color: 0xffa060, sun: 1.3, hemi: 1.25, exp: 1.3 },
};

export function tomebambaLayer() {
  const api = { phase: null, groups: {} };
  const layer = new SiteLayer({
    id: "site-ch2-tomebamba",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      lazy(site, () => {
        const rand = rng(1470);
        const { sun, hemi } = addSun(site, { azimuth: 80, elevation: 40, color: 0xfff1dc, intensity: 2.3, range: 420 });
        Object.assign(api, { site, sun, hemi });
        sun.shadow.mapSize.set(1536, 1536);
        api.texInca = groundInca(SIZE);
        api.texBefore = groundBefore(SIZE);
        const ground = matteGround(drapedGround(site, SIZE, api.texInca, { segments: 240 }));
        api.ground = ground;
        const mats = materials();
        TILE.terrace = 8;
        mats.terrace = lam({ map: cropTex(62), roughness: 1 });
        api.mats = mats;

        // Vegetation (native trees only): alders and willows along the river, molles by the fields.
        const tp = [];
        for (let i = 0; i < 260; i++) {
          const t = rand();
          const k = Math.min(RIVER.length - 2, (t * (RIVER.length - 1)) | 0);
          const f = t * (RIVER.length - 1) - k;
          const [a, b] = [RIVER[k], RIVER[k + 1]];
          tp.push([a[0] + (b[0] - a[0]) * f + (rand() - 0.5) * 30, a[1] + (b[1] - a[1]) * f + (rand() < 0.5 ? -1 : 1) * (14 + rand() * 18)]);
        }
        const riverTrees = trees(site.root, tp, rand, { kind: "aliso" });
        const fp = [];
        for (let i = 0; i < 160; i++) {
          const a = rand() * 6.28;
          const d = 380 + rand() * 650;
          const x = Math.round((Math.cos(a) * d) / 60) * 60 + (rand() - 0.5) * 4;
          fp.push([x, Math.sin(a) * d * 0.8 - 100]);
        }
        const fieldTrees = trees(site.root, fp, rand, { kind: "molle" });
        api.trees = [...riverTrees, ...fieldTrees];

        // ---- People ----
        const g3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;
        const tint = (h, s, l) => (i, r) => new THREE.Color().setHSL(h + (r() - 0.5) * 0.04, s * (0.8 + r() * 0.4), l * (0.85 + r() * 0.3));
        const cloth = clothTexture();
        const C = {
          // Inca army (Túpac Inca's campaign). Sarmiento's 250,000 is not shown to scale.
          inca: new Crowd(site.root, "inca", 2600, { seed: 1, extras: ["mace"], tunic: checkerTunic(), tint: tint(0.02, 0.5, 0.72) }),
          reserve: new Crowd(site.root, "inca", 900, { seed: 2, extras: ["pike"], tunic: cloth, tint: tint(0.6, 0.3, 0.42) }),
          // Cañari and Quito warriors: long hair and the crown of fine wands (Cieza).
          canari: new Crowd(site.root, "inca", 1900, { seed: 3, extras: ["canari"], tunic: cloth, tint: dyed([3, 3, 2, 1, 1, 0, 1, 1, 2]) }),
          workers: new Crowd(site.root, "inca", 260, { seed: 4, tunic: cloth, tint: dyed([3, 4, 3, 1, 0, 0, 0, 0, 3]) }),
          people: new Crowd(site.root, "inca", 420, { seed: 5, tunic: cloth, extras: [], tint: dyed() }),
          women: new Crowd(site.root, womanParts(), 360, { seed: 6, tint: dyed([1, 3, 3, 3, 1, 1, 0, 1, 0]), tint2: dyed([2, 1, 1, 1, 2, 2, 1, 2, 1]) }),
          llamas: new Crowd(site.root, llamaParts(), 44, { seed: 7, gait: 6, tint: (i, r) => new THREE.Color().setHSL(0.08, 0.3, [0.85, 0.6, 0.35, 0.2, 0.75][(r() * 5) | 0]) }),
          soldiers: new Crowd(site.root, "inca", 140, { seed: 8, extras: ["pike"], tunic: checkerTunic(), tint: tint(0.02, 0.5, 0.72) }),
          litter: new Crowd(site.root, litterParts({ cargo: "lord" }), 1, { seed: 9, gait: 4 }),
          bundle: new Crowd(site.root, litterParts({ cargo: "bundle", canopy: false }), 1, { seed: 10, gait: 4 }),
        };
        for (const c of Object.values(C)) {
          c.ground = g3;
          site.onUpdate((dt) => c.update(dt));
        }
        idle(site, C.people);
        idle(site, C.women);
        idle(site, C.soldiers);
        api.C = C;

        // Stone blocks dragged with ropes (Cieza heard that stones were hauled "by means of strong ropes").
        api.teams = [];
        const blockMat = mats.ashlar;
        for (let k = 0; k < 5; k++) {
          const block = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 1.1), blockMat);
          block.castShadow = true;
          const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 4).rotateX(Math.PI / 2).translate(0, 0, 0.5), mats.wood);
          site.root.add(block, rope);
          api.teams.push({ block, rope, s: k * 0.2, members: Array.from({ length: 24 }, (_, i) => k * 24 + i) });
        }
        api.teamPath = [[-165, 130], [-150, -20], [-70, -40], [-22, -47]];
        site.onUpdate((dt) => updateTeams(dt));

        // Water of the pool and the canal (placed when the terraces are built).
        api.pool = water(POOL.w - 2, POOL.d - 2);
        site.root.add(api.pool);

        // Gold objects inside the temple: "bunches of golden straw" and jars (Cieza).
        const goldMat = mats.gold;
        const straw = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 1.4, 6, 1, true).translate(0, 0.7, 0), goldMat, 24);
        const jars = new THREE.InstancedMesh(new THREE.LatheGeometry([0.05, 0.22, 0.3, 0.28, 0.16, 0.14, 0.2].map((r, i) => new THREE.Vector2(r, i * 0.12)), 12), goldMat, 14);
        site.root.add(straw, jars);
        api.goldObjs = { straw, jars };

        api.archRoot = new THREE.Group();
        site.root.add(api.archRoot);
        autoDrape(site, () => {
          if (!ground.drape()) return false;
          for (const m of api.trees) liftInstances(site, m, () => -0.5);
          clearGroup(api.archRoot);
          api.terrLevels = [];
          api.canalWater = [];
          buildArch(site);
          api.built = true;
          applyPhase();
          return true;
        });
        api.ready = true;
        setPhase(api.pending ?? "war");
      });
    },
  });

  // ---- Architecture (built once terrain heights are known) ----
  function buildArch(site) {
    const arch = new Arch(api.archRoot, api.mats);
    api.arch = arch;
    const rand = rng(77);
    const B = (o) => {
      const y = seat(site, o.x, o.z, o.w, o.d, o.rot ?? 0);
      if (y == null) return null;
      building(arch, { ...o, y });
      return y;
    };

    // Temple of the Sun on the top terrace, facing the plaza: ashlar, painted doorways with
    // green stones, interior lined with gold plates (Cieza). Size: estimate.
    const temple = { x: 0, z: -38, w: 34, d: 11, h: 5.6, mat: "ashlar", roof: "gable", group: "main", roofGroup: "templeRoof", goldGroup: "gold",
      gold: true, paintDoors: true, doors: [{ side: "n", at: -9, w: 1.5, h: 2.6 }, { side: "n", at: 0, w: 1.6, h: 2.8 }, { side: "n", at: 9, w: 1.5, h: 2.6 }],
      niches: { s: 9, e: 3, w: 3, h: 0.85, sill: 1.1 } };
    const ty = B(temple);
    api.templeY = ty;
    // A second, smaller sanctuary and the palace of the Inca east of it (estimate).
    B({ x: -32, z: -40, w: 14, d: 9, h: 4, mat: "ashlar", roof: "gable", group: "main", doors: [{ side: "n", at: 0, w: 1.4, h: 2.5 }], niches: { s: 4, h: 0.8, sill: 1.1 } });
    // Palace compound (kancha) of Huayna Cápac: four halls round a courtyard inside an enclosure.
    const kancha = (cx, cz, W, D, mat, grp, goldHall, wallH = 3.2) => {
      const yb = seat(site, cx, cz, W, D);
      if (yb == null) return;
      wallSeg(arch, grp, mat, [cx - W / 2, cz - D / 2], [cx + W / 2, cz - D / 2], yb, wallH, 0.9);
      wallSeg(arch, grp, mat, [cx + W / 2, cz + D / 2], [cx - W / 2, cz + D / 2], yb, wallH, 0.9);
      wallSeg(arch, grp, mat, [cx + W / 2, cz - D / 2], [cx + W / 2, cz + D / 2], yb, wallH, 0.9);
      // West wall with a single doorway (Inca compounds had one entrance).
      wallSeg(arch, grp, mat, [cx - W / 2, cz + D / 2], [cx - W / 2, cz + 1.2], yb, wallH, 0.9);
      wallSeg(arch, grp, mat, [cx - W / 2, cz - 1.2], [cx - W / 2, cz - D / 2], yb, wallH, 0.9);
      const hw = W - 12;
      const hd = 7;
      B({ x: cx, z: cz - D / 2 + 5.5, w: hw, d: hd, h: 4.2, mat, roof: "gable", group: grp, doors: [{ side: "s", at: -hw / 4, w: 1.3 }, { side: "s", at: hw / 4, w: 1.3 }], niches: { n: 6, h: 0.8, sill: 1.1 }, gold: goldHall, goldGroup: "gold" });
      B({ x: cx, z: cz + D / 2 - 5.5, w: hw, d: hd, h: 4.2, mat, roof: "gable", group: grp, doors: [{ side: "n", at: 0, w: 1.3 }], niches: { s: 6, h: 0.8, sill: 1.1 } });
      B({ x: cx + W / 2 - 5.5, z: cz, w: hd, d: D - 24, h: 4.2, mat, roof: "gable", group: grp, doors: [{ side: "w", at: 0, w: 1.3 }] });
    };
    kancha(68, -40, 52, 44, "ashlar", "main", true);
    // Acllahuasi, house of the women of the Sun (Uhle placed it at Pumapungo): fieldstone, estimate.
    kancha(-95, -30, 46, 40, "field", "main", false, 3.6);

    // Two great halls (kallankas) facing the plaza, for troops and gatherings. Fieldstone, estimate.
    for (const [x, side] of [[PLAZA.x + PLAZA.w / 2 + 9, "w"], [PLAZA.x - PLAZA.w / 2 - 9, "e"]]) {
      const doors = [];
      for (let i = 0; i < 6; i++) doors.push({ side, at: -30 + 6 + i * 9.6, w: 1.8, h: 2.8 });
      B({ x, z: PLAZA.z, w: 12, d: 64, h: 5, mat: "field", roof: "gable", group: "main", doors, niches: { [side === "w" ? "e" : "w"]: 10, h: 0.9, sill: 1.2 } });
    }
    // Storehouses (qollqas) in rows on the slope north-east of the town, "always kept full".
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 9; i++) {
        const x = 160 + i * 9 + row * 4;
        const z = -260 - row * 11 - i * 2.5;
        const y = seat(site, x, z, 6, 6);
        if (y != null) roundHouse(arch, { x, z, y, r: 2.6, h: 2.6, group: "main", mat: "field", door: Math.PI });
      }

    // Terraces with retaining walls and a level top, planted with maize (estimate of their extent).
    const maizePts = [];
    const canalX = -42;
    for (let ti = 0; ti < TERR.z.length - 1; ti++) {
      const z0 = TERR.z[ti];
      const z1 = TERR.z[ti + 1];
      for (let x = TERR.x0; x < TERR.x1; x += TERR.seg) {
        const xm = x + TERR.seg / 2;
        const up = site.groundAt(xm, z0);
        const lo = site.groundAt(xm, z1 + 2);
        if (up == null || lo == null) continue;
        const level = Math.max(up, lo + 1.4) + 1.2;
        slab(arch, "terr", "terrace", xm, (z0 + z1) / 2, TERR.seg + 0.02, z1 - z0, level, 9);
        wallSeg(arch, "terr", "field", [x, z1], [x + TERR.seg, z1], level - Math.max(0.1, level - (lo + 1.2)) , Math.max(0.1, level - (lo + 1.2)) + 0.45, 0.9, 6);
        api.terrLevels ??= [];
        api.terrLevels.push({ x0: x, x1: x + TERR.seg, z0, z1, level });
        // Canal: a stone-lined channel crossing each terrace (Pumapungo has a canal).
        if (canalX >= x && canalX < x + TERR.seg) {
          wallSeg(arch, "terr", "ashlar", [canalX - 0.6, z0], [canalX - 0.6, z1], level, 0.35, 0.3, 0.5, 0);
          wallSeg(arch, "terr", "ashlar", [canalX + 0.6, z1], [canalX + 0.6, z0], level, 0.35, 0.3, 0.5, 0);
          const wtr = api.canalWater ?? (api.canalWater = []);
          wtr.push([canalX, (z0 + z1) / 2, z1 - z0, level + 0.2]);
        }
        for (let k = 0; k < 420; k++) {
          const px = x + 2 + rand() * (TERR.seg - 4);
          const pz = z0 + 2 + rand() * (z1 - z0 - 4);
          if (Math.abs(px - canalX) < 2) continue;
          maizePts.push([px, pz, level]);
        }
      }
    }
    // Pool (kucha) at the foot of the terraces: stone rim, water level below the rim.
    const py = seat(site, POOL.x, POOL.z, POOL.w, POOL.d);
    if (py != null) {
      const R = [[POOL.x - POOL.w / 2, POOL.z - POOL.d / 2], [POOL.x + POOL.w / 2, POOL.z - POOL.d / 2], [POOL.x + POOL.w / 2, POOL.z + POOL.d / 2], [POOL.x - POOL.w / 2, POOL.z + POOL.d / 2]];
      for (let i = 0; i < 4; i++) wallSeg(arch, "terr", "ashlar", R[i], R[(i + 1) % 4], py, 0.6, 1.0, 4, 0);
      api.pool.position.set(POOL.x, py + 0.2, POOL.z);
    }
    // Platform of the temple: the top terrace face toward the slope (ashlar).

    // Construction phase: the same temple and halls with walls half raised, no roofs, stone heaps.
    B({ ...temple, h: 1.8, roof: null, gold: false, paintDoors: false, group: "constr", doors: temple.doors.map((d) => ({ ...d })), niches: {} });
    for (const [x, side] of [[PLAZA.x + PLAZA.w / 2 + 9, "w"]]) {
      const doors = [];
      for (let i = 0; i < 6; i++) doors.push({ side, at: -30 + 6 + i * 9.6, w: 1.8, h: 2.8 });
      B({ x, z: PLAZA.z, w: 12, d: 64, h: 1.2, mat: "field", roof: null, group: "constr", doors, niches: {} });
    }
    for (let i = 0; i < 40; i++) {
      const x = -40 + rand() * 80;
      const z = -10 + rand() * 18;
      const y = site.groundAt(x, z);
      if (y == null) continue;
      const s = 0.6 + rand() * 0.8;
      slab(arch, "constr", "ashlar", x, z, 1.2 * s + 0.4, 0.9 * s, y + 1.2 + 0.7 * s, 0.7 * s + 0.6, rand() * 3);
    }

    // Cañari houses: small, stone, straw roofs (Cieza). Scattered hamlets; positions estimate.
    let n = 0;
    for (let tries = 0; n < 70 && tries < 4000; tries++) {
      const a = rand() * 6.28;
      const d = 360 + rand() * 600;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d * 0.85 - 120;
      if (Math.abs(z - 320) < 40) continue; // river
      if (z > -560 && z < -200 && Math.abs(x) < 420) continue; // battlefield
      const y = seat(site, x, z, 5, 6, a);
      if (y == null) continue;
      if (rand() < 0.4) roundHouse(arch, { x, z, y, r: 2.4, h: 2.0, group: "canari", mat: "fieldGrey", door: rand() * 6 });
      else building(arch, { x, z, y, w: 5, d: 4, h: 2.1, t: 0.55, rot: a, mat: "fieldGrey", roof: "gable", group: "canari", doors: [{ side: "s", at: 0, w: 0.9, h: 1.7 }], batter: 0.02 });
      n++;
    }
    api.groups = arch.finish();

    // Maize on the terrace tops.
    const maize = plants(api.archRoot, maizePts.map(([x, z]) => [x, z]), rand, "maize");
    const m = new THREE.Matrix4();
    maizePts.forEach(([, , y], i) => {
      maize.getMatrixAt(i, m);
      m.elements[13] = y;
      maize.setMatrixAt(i, m);
    });
    maize.instanceMatrix.needsUpdate = true;
    api.groups.maize = maize;
    // Canal water strips.
    const cm = lam({ color: 0x48676a, roughness: 0.1, metalness: 0.3 });
    const cg = new THREE.Group();
    for (const [x, z, len, y] of api.canalWater ?? []) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, len).rotateX(-Math.PI / 2), cm);
      w.position.set(x, y, z);
      cg.add(w);
    }
    api.archRoot.add(cg);
    api.groups.canal = cg;

    // Gold objects inside the temple.
    if (ty != null) {
      const { straw, jars } = api.goldObjs;
      const mm = new THREE.Matrix4();
      for (let i = 0; i < straw.count; i++) {
        mm.makeTranslation(-14 + (i % 12) * 2.5, ty + 0.1, -38 + (i < 12 ? -2.4 : 2.4));
        straw.setMatrixAt(i, mm);
      }
      for (let i = 0; i < jars.count; i++) {
        mm.makeTranslation(-13 + i * 2, ty + 0.1, -38 + (i % 2 ? 1 : -1) * 0.8);
        jars.setMatrixAt(i, mm);
      }
      straw.instanceMatrix.needsUpdate = jars.instanceMatrix.needsUpdate = true;
    }
  }

  // ---- Stone-hauling teams ----
  const pathPt = (s) => {
    const P = api.teamPath;
    const segs = P.length - 1;
    const f = Math.max(0, Math.min(0.9999, s)) * segs;
    const k = Math.floor(f);
    const t = f - k;
    return [P[k][0] + (P[k + 1][0] - P[k][0]) * t, P[k][1] + (P[k + 1][1] - P[k][1]) * t, Math.atan2(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1])];
  };
  function updateTeams(dt) {
    const on = api.phase === "build";
    const W = api.C?.workers;
    for (const T of api.teams) {
      T.block.visible = T.rope.visible = on;
      if (!on || !W) continue;
      T.s += dt * 0.0035;
      if (T.s > 1) T.s -= 1;
      const [x, z, h] = pathPt(T.s);
      const gy = (api.site.groundAt(x, z) ?? 0) + 1.2;
      T.block.position.set(x, gy + 0.5, z);
      T.block.rotation.y = h;
      const fx = Math.sin(h);
      const fz = Math.cos(h);
      T.rope.position.set(x + fx * 0.8, gy + 0.6, z + fz * 0.8);
      T.rope.rotation.y = h;
      T.rope.scale.set(1, 1, 16);
      T.members.forEach((i, j) => {
        const row = Math.floor(j / 2);
        const side = j % 2 ? 0.7 : -0.7;
        const tx = x + fx * (2.5 + row * 1.25) + fz * side;
        const tz = z + fz * (2.5 + row * 1.25) - fx * side;
        W.visible[i] = 1;
        W.moveTo(i, tx, tz, Math.max(0.4, Math.hypot(tx - W.x[i], tz - W.z[i]) * 3));
        if (Math.hypot(tx - W.x[i], tz - W.z[i]) > 8) W.place(i, tx, tz, h);
      });
    }
  }

  // ---- Phases ----
  const VIS = {
    war: { main: 0, templeRoof: 0, gold: 0, constr: 0, terr: 0, canari: 1, maize: 0, canal: 0, pool: 0 },
    build: { main: 0, templeRoof: 0, gold: 0, constr: 1, terr: 0, canari: 1, maize: 0, canal: 0, pool: 0 },
    height: { main: 1, templeRoof: 1, gold: 1, constr: 0, terr: 1, canari: 1, maize: 1, canal: 1, pool: 1 },
    gold: { main: 1, templeRoof: 0, gold: 1, constr: 0, terr: 1, canari: 1, maize: 1, canal: 1, pool: 1 },
    mourning: { main: 1, templeRoof: 1, gold: 1, constr: 0, terr: 1, canari: 1, maize: 1, canal: 1, pool: 1 },
  };
  function applyPhase() {
    const v = VIS[api.phase] ?? VIS.height;
    for (const [k, g] of Object.entries(api.groups)) g.visible = !!v[k];
    api.pool.visible = !!v.pool && api.built;
    const { straw, jars } = api.goldObjs;
    straw.visible = jars.visible = api.phase === "gold";
  }

  function setLight(L) {
    const az = (L.az * Math.PI) / 180;
    const el = (L.el * Math.PI) / 180;
    api.sun.position.set(Math.sin(az) * Math.cos(el) * 600, Math.sin(el) * 600, -Math.cos(az) * Math.cos(el) * 600);
    api.sun.color.set(L.color);
    api.sun.intensity = L.sun;
    api.hemi.intensity = L.hemi;
    api.site.renderer.toneMappingExposure = L.exp;
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    setLight(LIGHT[phase] ?? LIGHT.height);
    api.ground.mesh.material.map = phase === "war" || phase === "build" ? api.texBefore : api.texInca;
    api.ground.mesh.material.needsUpdate = true;
    applyPhase();
    const rand = rng(31);
    const C = api.C;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      c.fallen.fill(0);
      for (let i = 0; i < c.count; i++) c.moving[i] = 0;
    }
    const show = (c, n = c.count) => {
      for (let i = 0; i < n; i++) c.visible[i] = 1;
    };
    // Block of figures: cx, cz center, cols, spacing, heading.
    const block = (c, i0, n, cx, cz, cols, sp, heading) => {
      for (let j = 0; j < n; j++) {
        const i = i0 + j;
        const col = j % cols;
        const row = Math.floor(j / cols);
        const dx = (col - cols / 2) * sp + (rand() - 0.5) * sp * 0.5;
        const dz = row * sp + (rand() - 0.5) * sp * 0.5;
        // Rows extend behind the front (opposite to heading).
        const hx = Math.sin(heading);
        const hz = Math.cos(heading);
        c.place(i, cx + dx * hz - dz * hx, cz - dx * hx - dz * hz, heading + (rand() - 0.5) * 0.3);
        c.visible[i] = 1;
      }
    };
    const roadPt = (t) => {
      const P = ROAD;
      const f = Math.max(0, Math.min(0.9999, t)) * (P.length - 1);
      const k = Math.floor(f);
      const u = f - k;
      return [P[k][0] + (P[k + 1][0] - P[k][0]) * u, P[k][1] + (P[k + 1][1] - P[k][1]) * u];
    };

    if (phase === "war") {
      // Inca army from the south (toward the river), the Cañari and Quitos holding the north.
      block(C.inca, 0, C.inca.count, 0, -300, 85, 1.25, Math.PI);
      block(C.canari, 0, C.canari.count, 0, -460, 80, 1.3, 0);
      // The fight: front ranks close.
      for (let i = 0; i < 340; i++) C.inca.moveTo(i, C.inca.x[i] + (rand() - 0.5) * 3, -372 + rand() * 6, 2, 2 + rand() * 2);
      for (let i = 0; i < 320; i++) {
        C.canari.moveTo(i, C.canari.x[i] + (rand() - 0.5) * 3, -380 - rand() * 6, 2, 2 + rand() * 2);
        if (rand() < 0.05) C.canari.fallen[i] = 1;
      }
      for (let i = 0; i < 340; i++) if (rand() < 0.04) C.inca.fallen[i] = 1;
      // Sarmiento: the Inca got down from his litter and called up the fresh reserve.
      C.litter.place(0, 0, -250, Math.PI);
      C.litter.visible[0] = 1;
      block(C.reserve, 0, C.reserve.count, 420, -300, 40, 1.3, -Math.PI / 2);
      for (let i = 0; i < C.reserve.count; i++) C.reserve.moveTo(i, C.reserve.x[i] - 260, C.reserve.z[i] - 120, 2.4, 3 + rand() * 3);
    } else if (phase === "build") {
      // Laborers, llama caravans and the stone being hauled up from the road.
      show(C.workers);
      for (let i = 120; i < C.workers.count; i++) {
        const x = -40 + rand() * 80;
        const z = -48 + rand() * 24;
        C.workers.place(i, x, z, rand() * 6.28);
        if (i % 3 === 0) C.workers.route(i, [[x + (rand() - 0.5) * 20, z + 12], [x, z]], 0.9, rand() * 5);
      }
      caravan(C.llamas, 0.18, 0.3, rand);
    } else {
      // The city at its height: people in the plaza, soldiers by the halls, women of the Sun in
      // their compound, farmers on the terraces, a caravan coming in on the royal road.
      show(C.people);
      for (let i = 0; i < C.people.count; i++) {
        const x = PLAZA.x + (rand() - 0.5) * PLAZA.w * 0.9;
        const z = PLAZA.z + (rand() - 0.5) * PLAZA.d * 0.9;
        C.people.place(i, x, z, rand() * 6.28);
        if (rand() < 0.3) C.people.route(i, [[x + (rand() - 0.5) * 60, z + (rand() - 0.5) * 40], [x, z]], 1.1, rand() * 10);
      }
      show(C.women);
      for (let i = 0; i < C.women.count; i++) {
        let x;
        let z;
        if (i < 60) [x, z] = [-95 + (rand() - 0.5) * 28, -30 + (rand() - 0.5) * 20];
        else if (i < 110) [x, z] = [-100 + rand() * 200, 20 + rand() * 160];
        else [x, z] = [PLAZA.x + (rand() - 0.5) * PLAZA.w * 0.9, PLAZA.z + (rand() - 0.5) * PLAZA.d * 0.9];
        C.women.place(i, x, z, rand() * 6.28);
      }
      // Soldiers in front of the halls.
      show(C.soldiers);
      for (let i = 0; i < C.soldiers.count; i++) {
        const side = i % 2 ? 1 : -1;
        C.soldiers.place(i, PLAZA.x + side * (PLAZA.w / 2 - 6 - (Math.floor(i / 2) % 4) * 1.4), PLAZA.z - 30 + (Math.floor(i / 8) * 4) + rand(), side > 0 ? -Math.PI / 2 : Math.PI / 2);
      }
      caravan(C.llamas, 0.08, 0.28, rand);
      if (phase === "height") {
        // The Inca in his litter crossing the plaza toward the palace (an illustration, not a recorded event).
        C.litter.visible[0] = 1;
        C.litter.place(0, -60, -150, Math.PI / 2);
        C.litter.route(0, [[20, -150], [40, -95], [42, -64]], 0.9, 2);
      }
      if (phase === "gold") {
        // Inside the temple: women of the Sun and priests (Cieza: more than 200 women and priests).
        const ty = -38;
        for (let i = 0; i < 14; i++) C.women.place(150 + i, -12 + i * 1.9, ty + (i % 2 ? 2.2 : -2.2) * 0.4, i % 2 ? Math.PI : 0);
        for (let i = 0; i < 6; i++) C.people.place(i, -8 + i * 3.2, ty + 1.2, Math.PI);
      }
      if (phase === "mourning") {
        // Sarmiento: Huayna Cápac's body was embalmed at Tumipampa. The procession enters from the
        // Quito road at dusk; the crowd lines the way.
        C.bundle.visible[0] = 1;
        const [sx, sz] = roadPt(0.205);
        C.bundle.place(0, sx, sz, Math.PI);
        C.bundle.route(0, [roadPt(0.24), roadPt(0.27), [-20, -150]], 0.7, 1);
        // Mourners walking behind the body.
        for (let i = 0; i < 60; i++) {
          const [x, z] = roadPt(0.19 - i * 0.0012);
          C.women.place(i, x + ((i % 3) - 1) * 1.1, z, Math.PI);
          C.women.route(i, [roadPt(0.24), roadPt(0.27), [-20 + ((i % 3) - 1) * 1.5, -158 - i * 0.4]], 0.7, 1);
        }
        for (let i = 0; i < C.people.count; i++) {
          const [x, z] = roadPt(0.13 + rand() * 0.14);
          const side = rand() < 0.5 ? -1 : 1;
          C.people.place(i, x + side * (5 + rand() * 9), z + (rand() - 0.5) * 4, side > 0 ? -Math.PI / 2 : Math.PI / 2);
          C.people.moving[i] = 0;
        }
        for (let i = 110; i < C.women.count; i++) {
          const [x, z] = roadPt(0.15 + rand() * 0.14);
          const side = rand() < 0.5 ? -1 : 1;
          C.women.place(i, x + side * (4 + rand() * 8), z + (rand() - 0.5) * 4, side > 0 ? -Math.PI / 2 : Math.PI / 2);
        }
        C.llamas.visible.fill(0);
      }
    }
  }

  // A llama caravan with drivers walking the royal road southward into town.
  function caravan(L, t0, t1, rand) {
    const P = ROAD;
    const pt = (t) => {
      const f = Math.max(0, Math.min(0.9999, t)) * (P.length - 1);
      const k = Math.floor(f);
      const u = f - k;
      return [P[k][0] + (P[k + 1][0] - P[k][0]) * u, P[k][1] + (P[k + 1][1] - P[k][1]) * u];
    };
    for (let i = 0; i < L.count; i++) {
      const t = t0 + (i / L.count) * (t1 - t0) * 0.35;
      const [x, z] = pt(t);
      L.visible[i] = 1;
      L.place(i, x + (rand() - 0.5) * 2, z, Math.PI);
      const way = [];
      for (let s = t + 0.01; s < t1; s += 0.01) {
        const [wx, wz] = pt(s);
        way.push([wx + (rand() - 0.5) * 1.5, wz]);
      }
      if (way.length) L.route(i, way, 0.85 + rand() * 0.1, 0);
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
