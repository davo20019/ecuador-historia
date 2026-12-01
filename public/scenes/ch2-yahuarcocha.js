// The fortress of the Cayambis and the lake of Yahuarcocha (Imbabura).
//
// Sources (see /capitulo-2/fuentes.html):
// - Sarmiento de Gamboa (1572), ch. 60: the fortress had five walls ("four lines of defence and the
//   outer wall, which was composed of five"); Auqui Toma took four and was killed at the entrance;
//   Huayna Cápac feigned a flight while Michi, with a third of the army, came round behind, entered the
//   empty fortress "and set it on fire in several parts". The Cayambis fled "towards a lake which was
//   near", to hide "among the beds of reeds"; the lake was surrounded; "an islet with two willow
//   trees", where the chiefs Pinto and Canto climbed; Canto was captured, Pinto escaped.
// - Cieza de León (1553), ch. 37: more than 20,000 killed and thrown into the lake (his informants);
//   Garcilaso thought about 2,000 (Markham's note).
// Where the fortress stood is not known; here it is put on the ridge west of the lake (estimate).
// The islet's position and size are estimates. No blood is shown.
import * as THREE from "three";
import { SiteLayer, rng, addSun, drapedGround, liftInstances, smokeColumns } from "@scenes/engine";
import { Crowd, clothTexture, checkerTunic } from "@scenes/figures";
import {
  materials, Arch, roundHouse, wallSeg, seat, trees, plants, water, groundTex, paintPath, idle, autoDrape, clearGroup, dyed,
 lazy, matteGround,
} from "@scenes/ch2-common";

// West shore of the lake.
export const ORIGIN = [-78.1068, 0.3688];

const SIZE = 2600;
const FORT = { x: -215, z: 520, rings: 5, a0: 18, b0: 30, step: 11 };
const ISLET = { x: 230, z: 140, r: 16 };

function ground(size) {
  return groundTex(size, {
    seed: 41,
    base: "#6f7a45",
    palette: ["#7a8048", "#86874f", "#6a7440", "#8f8256", "#788a4e", "#5d6a38", "#9b8b5f"],
    fields: 2200,
    paint(g, P, S, r) {
      // Lake bed under the water surface (dark), and a muddy shore band.
      g.fillStyle = "#3e5251";
      g.beginPath();
      const L = [[30, -900], [500, -1000], [1100, -600], [1250, 300], [1100, 1300], [600, 1500], [60, 1300], [40, 500], [20, -200]];
      L.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))));
      g.closePath();
      g.fill();
      // Paths up to the fortress.
      paintPath(g, P, S, [[0, -200], [-120, 200], [-200, 470]], 2.5, "rgba(128,110,84,0.85)");
      paintPath(g, P, S, [[-600, 300], [-300, 450], [-235, 520]], 2.5, "rgba(128,110,84,0.85)");
      // Bare trodden ground on the fortress hill.
      const [fx, fz] = P(FORT.x, FORT.z);
      const grad = g.createRadialGradient(fx, fz, S(20), fx, fz, S(110));
      grad.addColorStop(0, "rgba(120,104,78,0.9)");
      grad.addColorStop(1, "rgba(120,104,78,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    },
  });
}

export function yahuarcochaLayer() {
  const api = { phase: null, groups: {} };
  const layer = new SiteLayer({
    id: "site-ch2-yahuarcocha",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      lazy(site, () => {
        const rand = rng(1510);
        const { sun, hemi } = addSun(site, { azimuth: 105, elevation: 28, color: 0xffe2bd, intensity: 2.3, range: 520 });
        Object.assign(api, { site, sun, hemi });
        sun.shadow.mapSize.set(1536, 1536);
        const gr = matteGround(drapedGround(site, SIZE, ground(SIZE), { segments: 230 }));
        api.mats = materials();

        // The lake surface.
        api.lake = water(1400, 2600, { color: 0x3c5856, opacity: 0.95 });
        site.root.add(api.lake);
        // Totora reeds along the west shore and around the islet.
        const rp = [];
        // Totora beds: dense patches along the shallows.
        for (let b = 0; b < 140; b++) {
          const bz = -480 + rand() * 1450;
          const bx = 10 + rand() * 45 + Math.sin(bz / 90) * 12;
          const br = 6 + rand() * 12;
          for (let i = 0; i < 110; i++) {
            const a = rand() * 6.28;
            const d = Math.sqrt(rand()) * br;
            rp.push([bx + Math.cos(a) * d * 0.7, bz + Math.sin(a) * d]);
          }
        }
        for (let i = 0; i < 700; i++) {
          const a = rand() * 6.28;
          const d = ISLET.r + 2 + rand() * 14;
          rp.push([ISLET.x + Math.cos(a) * d, ISLET.z + Math.sin(a) * d]);
        }
        api.reeds = plants(site.root, rp, rand, "reed");
        // Native trees on the slopes; two willows on the islet (Sarmiento).
        const tp = [];
        for (let i = 0; i < 180; i++) tp.push([-60 - rand() * 600, -700 + rand() * 1800]);
        api.slopeTrees = trees(site.root, tp, rand, { kind: "molle" });
        api.willows = trees(site.root, [[ISLET.x - 4, ISLET.z - 2], [ISLET.x + 5, ISLET.z + 3]], rand, { kind: "willow" });
        // The islet: a low mound of earth and grass.
        const isl = new THREE.Mesh(new THREE.SphereGeometry(ISLET.r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.18, 0.8), api.mats.grass);
        isl.receiveShadow = true;
        site.root.add(isl);
        api.islet = isl;

        const g3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;
        // People standing in the shallows sink to the waist; elsewhere, on the ground.
        const wet = (x, z) => {
          const gy = g3(x, z);
          if (api.lakeY == null) return gy;
          return Math.max(gy, api.lakeY - 0.9);
        };
        const cloth = clothTexture();
        const C = {
          inca: new Crowd(site.root, "inca", 2400, { seed: 61, extras: ["mace"], tunic: cloth, tint: dyed([1, 2, 2, 1, 3, 2, 2, 1, 1]) }),
          guard: new Crowd(site.root, "inca", 300, { seed: 62, extras: ["pike"], tunic: checkerTunic(), tint: dyed([3, 0, 0, 0, 0, 0, 0, 0, 0]) }),
          // Cayambi and Caranqui defenders (dress: estimate).
          def: new Crowd(site.root, "inca", 1500, { seed: 63, tunic: cloth, tint: dyed([4, 3, 3, 2, 1, 0, 1, 0, 2]) }),
          chiefs: new Crowd(site.root, "inca", 2, { seed: 64, extras: ["gold"], tunic: cloth, tint: dyed([0, 0, 0, 0, 3, 0, 1, 0, 0]) }),
        };
        for (const c of Object.values(C)) {
          c.ground = wet;
          site.onUpdate((dt) => c.update(dt));
        }
        idle(site, C.inca, 0.3);
        api.C = C;

        // Fire set by Michi's men inside the fortress, then smoke.
        const fp = [];
        for (let i = 0; i < 9; i++) {
          const a = rand() * 6.28;
          const d = rand() * 24;
          fp.push([FORT.x + Math.cos(a) * d * 0.7, FORT.z + Math.sin(a) * d]);
        }
        api.fire = smokeColumns(site, fp, { fire: true, height: 140 });
        api.smoke = smokeColumns(site, fp.slice(0, 5), { fire: false, height: 110 });

        api.archRoot = new THREE.Group();
        site.root.add(api.archRoot);
        autoDrape(site, () => {
          if (!gr.drape()) return false;
          const ly = site.groundAt(500, 300);
          if (ly == null) return false;
          api.lakeY = ly + 1.6;
          api.lake.position.set(700, api.lakeY, 300);
          liftInstances(site, api.slopeTrees[0], () => -0.5);
          liftInstances(site, api.slopeTrees[1], () => -0.5);
          for (const m of api.willows) liftInstances(site, m, () => 0);
          for (const m of api.willows) {
            // On the islet, above the water.
            const mm = new THREE.Matrix4();
            for (let i = 0; i < m.count; i++) {
              m.getMatrixAt(i, mm);
              mm.elements[13] = api.lakeY + 1.2;
              m.setMatrixAt(i, mm);
            }
            m.instanceMatrix.needsUpdate = true;
          }
          api.islet.position.set(ISLET.x, api.lakeY - 0.6, ISLET.z);
          // Reeds rise from the lake bottom or the wet shore.
          liftInstances(site, api.reeds, () => 0.4);
          const mm = new THREE.Matrix4();
          for (let i = 0; i < api.reeds.count; i++) {
            api.reeds.getMatrixAt(i, mm);
            mm.elements[13] = Math.max(mm.elements[13], api.lakeY - 0.8);
            api.reeds.setMatrixAt(i, mm);
          }
          api.reeds.instanceMatrix.needsUpdate = true;
          clearGroup(api.archRoot);
          buildArch(site);
          api.built = true;
          return true;
        });
        api.ready = true;
        setPhase(api.pending ?? "fortress");
      });
    },
  });

  // Rings are not perfect ellipses: they follow the hill (a smooth wobble per ring).
const wobble = (k, t) => 1 + 0.07 * Math.sin(t * 3 + k * 1.7) + 0.05 * Math.sin(t * 5 + k * 0.6 + 1);

// Five concentric walls around the hilltop, following the ground, with gaps for gates.
  function buildArch(site) {
    const arch = new Arch(api.archRoot, api.mats);
    const rand = rng(5);
    for (let k = 0; k < FORT.rings; k++) {
      const a = FORT.a0 + k * FORT.step;
      const b = FORT.b0 + k * FORT.step * 1.3;
      const N = 18 + k * 6;
      const gate = rand() * N;
      for (let i = 0; i < N; i++) {
        if (Math.abs(i - gate) < 0.9) continue;
        const t0 = (i / N) * Math.PI * 2;
        const t1 = ((i + 1) / N) * Math.PI * 2;
        const p0 = [FORT.x + Math.cos(t0) * a * wobble(k, t0), FORT.z + Math.sin(t0) * b * wobble(k, t0)];
        const p1 = [FORT.x + Math.cos(t1) * a * wobble(k, t1), FORT.z + Math.sin(t1) * b * wobble(k, t1)];
        const y0 = site.groundAt(...p0);
        const y1 = site.groundAt(...p1);
        if (y0 == null || y1 == null) continue;
        // Wall height: about 2.5 m on the outside, more on the inner rings (estimate).
        wallSeg(arch, "fort", "field", p1, p0, Math.min(y0, y1) + 1.2, 2.2 + k * 0.1 + Math.abs(y0 - y1), 1.2, 6, 0.08);
      }
    }
    // Houses of the defenders inside the inner ring.
    for (let i = 0; i < 10; i++) {
      const x = FORT.x + (rand() - 0.5) * 22;
      const z = FORT.z + (rand() - 0.5) * 40;
      const y = seat(site, x, z, 6, 6);
      if (y != null) roundHouse(arch, { x, z, y, r: 2.6, h: 2.2, group: "fort", mat: "fieldGrey", door: rand() * 6 });
    }
    api.groups = arch.finish();
  }

  // Positions on ellipse k of the fortress.
  const ringPt = (k, t, out = 0) => {
    const w = wobble(k, t);
    const a = (FORT.a0 + k * FORT.step + out) * w;
    const b = (FORT.b0 + k * FORT.step * 1.3 + out) * w;
    return [FORT.x + Math.cos(t) * a, FORT.z + Math.sin(t) * b];
  };

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(29);
    const C = api.C;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      c.fallen.fill(0);
      for (let i = 0; i < c.count; i++) c.moving[i] = 0;
    }
    if (phase === "fortress") {
      api.fire.visible = true;
      api.smoke.visible = false;
      api.sun.color.set(0xffd2a8);
      // Defenders leave the walls in pursuit down the east slope (the feigned flight), while the
      // Inca main body falls back toward the shore.
      for (let i = 0; i < C.def.count; i++) {
        C.def.visible[i] = 1;
        const k = i % 5;
        const t = rand() * 6.28;
        const [x, z] = ringPt(k, t, -2);
        C.def.place(i, x, z, Math.PI / 2);
        if (i < 900) {
          const [ex, ez] = [FORT.x + 90 + rand() * 90, FORT.z - 120 + rand() * 260];
          C.def.moveTo(i, ex, ez, 2.2 + rand() * 0.6, rand() * 4);
        }
      }
      for (let i = 0; i < C.inca.count; i++) {
        C.inca.visible[i] = 1;
        const col = i % 80;
        const row = Math.floor(i / 80);
        const x = -40 + row * 1.6 + (rand() - 0.5);
        const z = 300 + col * 4 + (rand() - 0.5) * 2;
        C.inca.place(i, x, z, -Math.PI / 2);
        C.inca.moveTo(i, x + 40, z, 1.8, rand() * 2);
      }
      // Michi's third comes over the ridge from the west, behind the fortress.
      for (let i = 0; i < C.guard.count; i++) {
        C.guard.visible[i] = 1;
        const col = i % 30;
        const row = Math.floor(i / 30);
        const x = FORT.x - 190 - row * 1.5;
        const z = FORT.z - 40 + col * 2.5;
        C.guard.place(i, x, z, Math.PI / 2);
        C.guard.moveTo(i, FORT.x - 60 - row * 1.5, z, 2.2, 1);
      }
    } else {
      // At the lake: the fortress smoulders; the defenders are in the reeds and the shallows, the
      // Inca army closes the shore. Some fallen on the shore and in the reeds (no blood).
      api.fire.visible = false;
      api.smoke.visible = true;
      api.sun.color.set(0xffe2bd);
      for (let i = 0; i < C.def.count; i++) {
        C.def.visible[i] = 1;
        const z = -300 + rand() * 1100;
        const x = 10 + rand() * 80 + Math.sin(z / 90) * 15;
        C.def.place(i, x, z, Math.PI / 2 + (rand() - 0.5) * 2);
        if (rand() < 0.18) C.def.fallen[i] = 1;
      }
      for (let i = 0; i < C.inca.count; i++) {
        C.inca.visible[i] = 1;
        const z = -320 + (i / C.inca.count) * 1150 + (rand() - 0.5) * 3;
        const x = -15 - (i % 3) * 1.6 + Math.sin(z / 90) * 10 + (rand() - 0.5) * 2;
        C.inca.place(i, x, z, Math.PI / 2 + (rand() - 0.5) * 0.4);
        if (rand() < 0.3) C.inca.moveTo(i, x + 10 + rand() * 20, z + (rand() - 0.5) * 6, 1.4, rand() * 6);
      }
      // The guard closes the north shore.
      for (let i = 0; i < C.guard.count; i++) {
        C.guard.visible[i] = 1;
        C.guard.place(i, 40 + (i % 150) * 2.2, -430 - Math.floor(i / 150) * 1.6 + (rand() - 0.5), Math.PI);
      }
      // Pinto and Canto in the willows on the islet.
      C.chiefs.visible.fill(1);
      C.chiefs.place(0, ISLET.x - 4, ISLET.z - 2, 0);
      C.chiefs.place(1, ISLET.x + 5, ISLET.z + 3, 0);
      C.chiefs.ground = () => (api.lakeY ?? 0) + 3.2;
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
