// Inca-Caranqui (south edge of Ibarra): the stone pool ("Water Temple") and the Inca buildings.
//
// Sources (see /capitulo-2/fuentes.html):
// - Cieza de León (1553), ch. 37: "These buildings of Carangue are in a small square, and within there is
//   a basin of cut stone. The palace and lodgings of the Yncas are also of elegant stones of great size,
//   and are very neatly fitted without cement"; a temple of the sun with more than 200 women, walls
//   lined with plates of gold and silver; a garrison.
// - Bray and Echeverría (excavated 2008; Archaeology, Jan/Feb 2013): pool about 33 × 55 ft (10 × 16 m),
//   dug 4–5 ft below the ground, walls about 3 ft high, finely cut and fitted stone; water entered by
//   spouts on the south side and a carved stone canal on the east; drains on the east; steps in each
//   corner; two Inca walls nearby (about 40 and 50 m long) with trapezoidal doorways; a kallanka and
//   plaza are thought to have stood to the west.
// Positions of the walls and hall, the plaza and the people: estimate.
import * as THREE from "three";
import { SiteLayer, rng, addSun, drapedGround, liftInstances } from "@scenes/engine";
import { Crowd, clothTexture, checkerTunic } from "@scenes/figures";
import {
  materials, Arch, building, wallSeg, slab, seat, trees, water, groundTex, paintPath, womanParts, llamaParts, idle, autoDrape, clearGroup, dyed,
 lazy, matteGround, lam,
} from "@scenes/ch2-common";

// The excavated pool, approximately.
export const ORIGIN = [-78.12167, 0.32194];

const SIZE = 1400;
const POOL = { w: 16, d: 10, depth: 1.4 }; // long axis east–west (estimate)
const PLAZA = { x: -40, z: 0, w: 90, d: 60 };

function ground(size) {
  return groundTex(size, {
    seed: 51,
    base: "#6d7a45",
    fields: 1400,
    paint(g, P, S, r) {
      const [px, pz] = P(PLAZA.x - PLAZA.w / 2, PLAZA.z - PLAZA.d / 2);
      g.fillStyle = "#9a8666";
      g.fillRect(px, pz, S(PLAZA.w + 50), S(PLAZA.d));
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = `rgba(60,45,30,${r() * 0.15})`;
        g.fillRect(px + r() * S(PLAZA.w + 50), pz + r() * S(PLAZA.d), 2, 2);
      }
      // Royal road north–south past the plaza; the canal comes from Imbabura to the east.
      paintPath(g, P, S, [[-90, -700], [-95, -100], [-90, 100], [-70, 700]], 5, "rgba(128,110,84,0.9)");
      paintPath(g, P, S, [[700, 120], [300, 60], [60, 10], [14, 0]], 1.6, "rgba(70,95,100,0.9)");
    },
  });
}

export function caranquiLayer() {
  const api = { phase: null, groups: {} };
  const layer = new SiteLayer({
    id: "site-ch2-caranqui",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      lazy(site, () => {
        const rand = rng(1520);
        const { sun, hemi } = addSun(site, { azimuth: 95, elevation: 34, color: 0xfff0da, intensity: 2.4, range: 160 });
        Object.assign(api, { site, sun, hemi });
        sun.shadow.mapSize.set(1536, 1536);
        const gr = matteGround(drapedGround(site, SIZE, ground(SIZE), { segments: 200 }));
        api.mats = materials();
        api.pool = water(POOL.w - 0.2, POOL.d - 0.2, { color: 0x4d6b6a, opacity: 0.9 });
        site.root.add(api.pool);
        const tp = [];
        for (let i = 0; i < 120; i++) {
          const a = rand() * 6.28;
          const d = 120 + rand() * 450;
          tp.push([Math.cos(a) * d, Math.sin(a) * d]);
        }
        api.trees = trees(site.root, tp, rand, { kind: "molle" });
        // Falling water from the south spouts (thin bright strips).
        const fallMat = lam({ color: 0xcfe0e4, transparent: true, opacity: 0.7, roughness: 0.1, side: THREE.DoubleSide });
        api.falls = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const f = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1), fallMat);
          f.userData.x = -4.5 + i * 3;
          api.falls.add(f);
        }
        site.root.add(api.falls);

        const g3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;
        const cloth = clothTexture();
        const C = {
          people: new Crowd(site.root, "inca", 260, { seed: 71, tunic: cloth, tint: dyed() }),
          women: new Crowd(site.root, womanParts(), 200, { seed: 72, tint: dyed([1, 3, 3, 3, 1, 1, 0, 1, 0]), tint2: dyed([2, 1, 1, 1, 2, 2, 1, 2, 1]) }),
          acllas: new Crowd(site.root, womanParts(), 24, { seed: 73, tint: dyed([5, 0, 0, 0, 1, 0, 0, 0, 0]), tint2: dyed([0, 0, 0, 0, 3, 0, 0, 0, 0]) }),
          guard: new Crowd(site.root, "inca", 40, { seed: 74, extras: ["pike"], tunic: checkerTunic(), tint: dyed([3, 0, 0, 0, 0, 0, 0, 0, 0]) }),
          llamas: new Crowd(site.root, llamaParts(), 12, { seed: 75, gait: 6, tint: (i, r) => new THREE.Color().setHSL(0.08, 0.3, [0.85, 0.6, 0.35, 0.2, 0.75][(r() * 5) | 0]) }),
        };
        for (const c of Object.values(C)) {
          c.ground = (x, z) => api.plazaAt?.(x, z) ?? g3(x, z);
          site.onUpdate((dt) => c.update(dt));
          idle(site, c, 0.5);
        }
        api.C = C;
        site.onUpdate((dt) => {
          api.t = (api.t ?? 0) + dt;
          for (const f of api.falls.children) f.material.opacity = 0.55 + Math.sin(api.t * 12 + f.userData.x) * 0.08;
        });

        api.archRoot = new THREE.Group();
        site.root.add(api.archRoot);
        autoDrape(site, () => {
          if (!gr.drape()) return false;
        // Cut and fill: level the court and dig the pool into the draped ground.
        // The map's own terrain cannot be lowered, so the court is built up to just above its highest
        // point, and the pool floor stays above the terrain too.
        let hiC = -Infinity;
        let hiP = -Infinity;
        for (let x = -22; x <= 22; x += 2)
          for (let z = -21; z <= 21; z += 2) {
            const y = site.groundAt(x, z);
            if (y == null) return false;
            hiC = Math.max(hiC, y);
            if (Math.abs(x) <= POOL.w / 2 + 1 && Math.abs(z) <= POOL.d / 2 + 1) hiP = Math.max(hiP, y);
          }
        api.top = Math.max(hiC + 0.15, hiP + 0.1 + POOL.depth);
        api.bottom = api.top - POOL.depth;
        const pos = gr.mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          if (Math.abs(x) < 22 && Math.abs(z) < 22) pos.setY(i, Math.min(pos.getY(i), api.top - 0.2));
          if (Math.abs(x) < POOL.w / 2 + 3 && Math.abs(z) < POOL.d / 2 + 3) pos.setY(i, api.bottom - 0.5);
        }
        pos.needsUpdate = true;
        gr.mesh.geometry.computeVertexNormals();
          for (const m of api.trees) liftInstances(site, m, () => -0.5);
          clearGroup(api.archRoot);
          buildArch(site);
          api.built = true;
          if (api.phase) setPhase(api.phase);
          return true;
        }, { R: 400 });
        api.ready = true;
        setPhase(api.pending ?? "pool");
      });
    },
  });

  function buildArch(site) {
    const arch = new Arch(api.archRoot, api.mats);
    // A paved court around the pool, raised to the level of its rim; the pool is sunk 1.4 m into it.
    const top = api.top;
    api.court = { y: top };
    const { w, d } = POOL;
    // Court slabs around the pool opening.
    slab(arch, "main", "earth", 0, -(d / 2 + 7.5), 40, 15, top, 4);
    slab(arch, "main", "earth", 0, d / 2 + 7.5, 40, 15, top, 4);
    slab(arch, "main", "earth", -(w / 2 + 6), 0, 12, d, top, 4);
    slab(arch, "main", "earth", w / 2 + 6, 0, 12, d, top, 4);
    // Pool walls and floor of fine stone (two floor levels were found; one shown).
    const bottom = api.bottom;
    const R = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    for (let i = 0; i < 4; i++) wallSeg(arch, "main", "ashlar", R[(i + 1) % 4], R[i], bottom, POOL.depth + 0.9, 0.6, 0.5, 0);
    slab(arch, "main", "stoneWet", 0, 0, w, d, bottom, 0.4);
    // Steps in each corner.
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
      for (let s = 0; s < 4; s++) slab(arch, "main", "ashlar", sx * (w / 2 - 1.2), sz * (d / 2 - 0.9 - s * 0.45), 1.6, 0.45, bottom + ((s + 1) * POOL.depth) / 4, 0.5);
    // Parapet about 3 ft (0.9 m) high around the pool.
    for (let i = 0; i < 4; i++) {
      const a = R[i];
      const b = R[(i + 1) % 4];
      wallSeg(arch, "main", "ashlar", a.map((v) => v * 1.08), b.map((v) => v * 1.08), top, 0.9, 0.5, 0.5, 0);
    }
    // Spouts on the south side: carved stone channels projecting over the water.
    for (let i = 0; i < 4; i++) slab(arch, "main", "ashlar", -4.5 + i * 3, d / 2 + 0.2, 0.5, 2.2, top + 0.95, 0.35);
    api.falls.children.forEach((f) => {
      f.scale.y = POOL.depth + 0.6;
      f.position.set(f.userData.x, bottom + 0.4 + (POOL.depth + 0.6) / 2, d / 2 - 0.85);
    });
    // Stone canal from the east.
    // Carved stone canal from the east edge of the court to the pool.
    wallSeg(arch, "main", "ashlar", [w / 2 + 0.3, -0.6], [20, -0.6], top - 0.1, 0.35, 0.3, 0.5, 0);
    wallSeg(arch, "main", "ashlar", [20, 0.6], [w / 2 + 0.3, 0.6], top - 0.1, 0.35, 0.3, 0.5, 0);
    const cw = new THREE.Mesh(new THREE.PlaneGeometry(20 - w / 2, 0.9).rotateX(-Math.PI / 2), lam({ color: 0x4d6b6a }));
    cw.position.set((w / 2 + 20) / 2, top + 0.1, 0);
    api.archRoot.add(cw);
        api.pool.position.set(0, top - 0.5, 0);

    // The two long Inca buildings west of the pool, with trapezoidal doorways (the standing walls
    // measured about 40 and 50 m), and a great hall (kallanka) on the plaza. Placement: estimate.
    const doors = (n, L, side) => Array.from({ length: n }, (_, i) => ({ side, at: -L / 2 + ((i + 0.5) / n) * L, w: 1.3, h: 2.6 }));
    const B = (o) => {
      const y = seat(site, o.x, o.z, o.w, o.d, o.rot ?? 0);
      if (y != null) building(arch, { ...o, y });
    };
    B({ x: -40, z: -38, w: 50, d: 9, h: 4.6, mat: "ashlar", roof: "gable", group: "main", doors: doors(5, 50, "s"), niches: { n: 12, h: 0.85, sill: 1.1 } });
    B({ x: -35, z: 38, w: 40, d: 9, h: 4.6, mat: "ashlar", roof: "gable", group: "main", doors: doors(4, 40, "n"), niches: { s: 10, h: 0.85, sill: 1.1 } });
    B({ x: -100, z: 0, w: 11, d: 60, h: 5, mat: "field", roof: "gable", group: "main", doors: doors(6, 60, "e") });
    // Houses of the Caranqui town around (round, thatched): estimate.
    const rand = rng(12);
    let n = 0;
    for (let tries = 0; n < 40 && tries < 3000; tries++) {
      const a = rand() * 6.28;
      const r = 130 + rand() * 260;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = seat(site, x, z, 7, 7);
      if (y == null) continue;
      building(arch, { x, z, y, w: 6, d: 4.5, h: 2.2, t: 0.6, rot: a, mat: "fieldGrey", roof: "gable", group: "main", batter: 0.02, doors: [{ side: "s", at: 0, w: 0.9, h: 1.7 }] });
      n++;
    }
    api.groups = arch.finish();
    api.plazaAt = (x, z) => (Math.abs(x) < 19.7 && Math.abs(z) < 19.7 && !(Math.abs(x) < POOL.w / 2 + 0.6 && Math.abs(z) < POOL.d / 2 + 0.6) ? top : null);
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(41);
    const C = api.C;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      for (let i = 0; i < c.count; i++) c.moving[i] = 0;
    }
    const around = (c, n, r0, r1) => {
      for (let i = 0; i < n; i++) {
        c.visible[i] = 1;
        const a = rand() * 6.28;
        const r = r0 + rand() * (r1 - r0);
        const x = Math.cos(a) * r * 1.3;
        const z = Math.sin(a) * r;
        c.place(i, x, z, Math.atan2(-x, -z) + (rand() - 0.5) * 0.5);
      }
    };
    // A gathering at the pool (an illustration: the rites held there are not described).
    around(C.people, C.people.count, 13, 34);
    around(C.women, C.women.count, 13, 34);
    // Women of the Sun along the parapet; a guard at the court's corners.
    for (let i = 0; i < C.acllas.count; i++) {
      C.acllas.visible[i] = 1;
      const t = i / C.acllas.count;
      const side = i % 2 ? 1 : -1;
      C.acllas.place(i, -POOL.w / 2 + t * POOL.w, side * (POOL.d / 2 + 1.6), side > 0 ? Math.PI : 0);
    }
    for (let i = 0; i < C.guard.count; i++) {
      C.guard.visible[i] = 1;
      const k = i % 4;
      C.guard.place(i, (k % 2 ? 1 : -1) * (18 + Math.floor(i / 4) * 0.8), (k < 2 ? 1 : -1) * 13, k < 2 ? Math.PI : 0);
    }
    for (let i = 0; i < C.llamas.count; i++) {
      C.llamas.visible[i] = 1;
      const z = -300 + i * 3.5;
      C.llamas.place(i, -92 + (rand() - 0.5), z, 0);
      C.llamas.route(i, [[-95, -100], [-90, 60]], 0.85, 0);
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
