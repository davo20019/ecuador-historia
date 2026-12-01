// Ingapirca (Hatun Cañar), province of Cañar: the Cañari sector of Pilaloma and the Inca "Castillo".
//
// Sources (see /capitulo-2/fuentes.html):
// - Cieza de León (1553), ch. 43: Hatun Cañar, a principal station that gave the Cañari their name.
// - Ulloa (18th c.), quoted in Markham's notes to Cieza (1864): the largest and best-built ruins in
//   the province of Quito; "In the centre there is an oval tower containing two chambers"; walls full
//   of niches; very thick outer walls.
// - Fresco (excavations 1978–1982): collective Cañari tomb in the center of the inner patio of the
//   Pilaloma compound, next to a large standing stone; a principal body with ten companions.
// - Alcina Franch (1978): Spanish mission, architecture and sectors.
// - Popular sources give the Castillo as an ellipse of about 37.1 × 12.4 m, 3.5–4 m high.
// Orientation of the oval, the building on top, the layout of the Inca rooms and of Pilaloma: estimate.
import * as THREE from "three";
import { SiteLayer, rng, addSun, drapedGround, liftInstances } from "@scenes/engine";
import { Crowd, clothTexture } from "@scenes/figures";
import {
  materials, Arch, building, roundHouse, wallSeg, slab, seat, trees, plants, groundTex, paintPath, ovalPlatform,
  llamaParts, womanParts, idle, autoDrape, clearGroup, dyed,
 lazy, matteGround,
} from "@scenes/ch2-common";

// Center of the Castillo.
export const ORIGIN = [-78.8756, -2.5422];

const SIZE = 1800;
const PILA = { x: -25, z: 150 }; // Pilaloma, on the low rise south of the Castillo (approximate)
const ROAD = [[260, -900], [150, -300], [70, -60], [55, 60], [80, 250], [160, 900]];

function ground(size) {
  return groundTex(size, {
    seed: 21,
    base: "#6f7448",
    palette: ["#7c7f4c", "#868556", "#6b7040", "#937f5a", "#7a8650", "#5f6a3c", "#a08e66"],
    fields: 1800,
    paint(g, P, S, r) {
      // Grassy site with trodden paths; the Inca road passes to the east.
      const [cx, cz] = P(0, 60);
      const grad = g.createRadialGradient(cx, cz, S(40), cx, cz, S(220));
      grad.addColorStop(0, "rgba(120,118,80,0.8)");
      grad.addColorStop(1, "rgba(120,118,80,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, g.canvas.width, g.canvas.height);
      paintPath(g, P, S, ROAD, 5, "rgba(128,110,84,0.95)");
      paintPath(g, P, S, [[PILA.x, PILA.z], [20, 80], [55, 60]], 2, "rgba(128,110,84,0.8)");
      // A stream in the ravine to the west.
      paintPath(g, P, S, [[-330, -700], [-280, -200], [-300, 200], [-260, 800]], 6, "rgba(70,88,90,0.9)");
    },
  });
}

export function ingapircaLayer() {
  const api = { phase: null, groups: {} };
  const layer = new SiteLayer({
    id: "site-ch2-ingapirca",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      lazy(site, () => {
        const rand = rng(1500);
        const { sun, hemi } = addSun(site, { azimuth: 250, elevation: 36, color: 0xfff0dc, intensity: 2.5, range: 260 });
        Object.assign(api, { site, sun, hemi });
        sun.shadow.mapSize.set(1536, 1536);
        const gr = matteGround(drapedGround(site, SIZE, ground(SIZE), { segments: 200 }));
        api.ground = gr;
        api.mats = materials();

        // Native trees in the ravine and along field edges (alders, molles).
        const tp = [];
        for (let i = 0; i < 140; i++) tp.push([-300 + (rand() - 0.5) * 70, -700 + rand() * 1400]);
        for (let i = 0; i < 60; i++) tp.push([(rand() - 0.5) * 1400, 300 + rand() * 500]);
        api.trees = [...trees(site.root, tp.slice(0, 140), rand, { kind: "aliso" }), ...trees(site.root, tp.slice(140), rand, { kind: "molle" })];
        // Ichu tussocks on the grassy slopes around the site.
        const tus = [];
        for (let i = 0; i < 1500; i++) {
          const a = rand() * 6.28;
          const d = 40 + rand() * 380;
          const x = Math.cos(a) * d;
          const z = Math.sin(a) * d;
          if (Math.hypot(x, z) < 30 || Math.hypot(x - PILA.x, z - PILA.z) < 30) continue;
          tus.push([x, z]);
        }
        api.tussocks = plants(site.root, tus, rand, "tussock");

        const g3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;
        const cloth = clothTexture();
        const C = {
          canari: new Crowd(site.root, "inca", 90, { seed: 41, extras: ["canari"], tunic: cloth, tint: dyed([3, 3, 2, 1, 1, 0, 1, 1, 2]) }),
          canariW: new Crowd(site.root, womanParts({ canari: true }), 70, { seed: 42, tint: dyed([2, 3, 3, 3, 1, 1, 0, 1, 0]), tint2: dyed([1, 1, 1, 1, 2, 2, 1, 2, 1]) }),
          inca: new Crowd(site.root, "inca", 60, { seed: 43, extras: ["pike"], tunic: cloth, tint: dyed([0, 0, 0, 1, 4, 2, 1, 1, 0]) }),
          llamas: new Crowd(site.root, llamaParts(), 24, { seed: 44, gait: 6, tint: (i, r) => new THREE.Color().setHSL(0.08, 0.3, [0.85, 0.6, 0.35, 0.2, 0.75][(r() * 5) | 0]) }),
          herd: new Crowd(site.root, llamaParts({ pack: false }), 18, { seed: 45, gait: 6, tint: (i, r) => new THREE.Color().setHSL(0.08, 0.3, [0.85, 0.6, 0.35, 0.2, 0.75][(r() * 5) | 0]) }),
        };
        for (const c of Object.values(C)) {
          c.ground = g3;
          site.onUpdate((dt) => c.update(dt));
          idle(site, c, 0.4);
        }
        api.C = C;

        api.archRoot = new THREE.Group();
        site.root.add(api.archRoot);
        autoDrape(site, () => {
          if (!gr.drape()) return false;
          for (const m of api.trees) liftInstances(site, m, () => -0.5);
          liftInstances(site, api.tussocks, () => 1.0);
          clearGroup(api.archRoot);
          buildArch(site);
          applyPhase();
          api.built = true;
          return true;
        });
        api.ready = true;
        setPhase(api.pending ?? "canari");
      });
    },
  });

  function buildArch(site) {
    const arch = new Arch(api.archRoot, api.mats);
    const rand = rng(9);
    const B = (o) => {
      const y = seat(site, o.x, o.z, o.w, o.d, o.rot ?? 0);
      if (y != null) building(arch, { ...o, y });
      return y;
    };

    // ---- The Castillo: oval platform of fine ashlar with a two-room building on top (Ulloa). ----
    const a = 18.55;
    const b = 6.2;
    const ROT = 0.15; // long axis roughly east–west (estimate)
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * Math.PI * 2;
      const y = site.groundAt(Math.cos(t) * a, Math.sin(t) * b);
      if (y == null) return;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    const base = lo + 1.2;
    const H = Math.max(3.8, hi - lo + 2.2);
    ovalPlatform(arch, "inca", { x: 0, z: 0, y: base, a, b, h: H, rot: ROT, batter: 0.08 });
    api.castleTop = base + H;
    // Stair up the south side (estimate).
    for (let s = 0; s < 8; s++) slab(arch, "inca", "ashlar", Math.sin(ROT) * 0 - 2, b + 2.6 - s * 0.38, 2.6, 0.5, base + ((s + 1) * H) / 8, 0.45 + ((s + 1) * H) / 8, -ROT);
    // Two chambers on top: a small building divided by a cross wall, doorways facing the ends.
    building(arch, {
      x: 0, z: 0, y: base + H, w: 11, d: 4.8, h: 3.1, t: 0.75, rot: ROT, mat: "ashlar", roof: "gable", group: "inca",
      doors: [{ side: "w", at: 0, w: 1.0, h: 2.0 }, { side: "e", at: 0, w: 1.0, h: 2.0 }], niches: { n: 3, s: 3, nw: 0.45, h: 0.7, sill: 1.0 },
    });
    wallSeg(arch, "inca", "ashlar", [Math.cos(-ROT) * 0 - 0.05, -2], [0.05, 2], base + H, 3.0, 0.7, 0.1, 0.02);

    // ---- Inca rooms west and south-west of the Castillo (the "Condamine" sector), estimate. ----
    const yk = seat(site, -45, 55, 50, 40);
    if (yk != null) {
      const K = [[-70, 35], [-20, 35], [-20, 75], [-70, 75]];
      for (let i = 0; i < 4; i++) wallSeg(arch, "inca", "field", K[i], K[(i + 1) % 4], yk, 2.6, 0.8);
    }
    for (const [x, z, w, d, side] of [[-45, 41, 40, 7, "s"], [-45, 69, 40, 7, "n"], [-27, 55, 7, 18, "w"]]) {
      const doors = [];
      const L = side === "s" || side === "n" ? w : d;
      const n = Math.max(1, Math.round(L / 9));
      for (let i = 0; i < n; i++) doors.push({ side, at: -L / 2 + ((i + 0.5) / n) * L, w: 1.1, h: 2.1 });
      B({ x, z, w, d, h: 3.4, mat: "field", roof: "gable", group: "inca", doors, niches: { [side === "s" ? "n" : side === "n" ? "s" : "e"]: 6, h: 0.7, sill: 1.0 } });
    }
    // A long hall (kallanka) by the road, estimate.
    B({ x: 52, z: -10, w: 9, d: 40, h: 4.2, mat: "field", roof: "gable", group: "inca", doors: [0, 1, 2, 3].map((i) => ({ side: "w", at: -15 + i * 10, w: 1.4, h: 2.4 })) });
    // Storehouses on the slope north-east.
    for (let i = 0; i < 8; i++) {
      const x = 70 + i * 8;
      const z = -70 - i * 3;
      const y = seat(site, x, z, 6, 6);
      if (y != null) roundHouse(arch, { x, z, y, r: 2.4, h: 2.4, group: "inca", mat: "field", door: Math.PI });
    }

    // ---- Pilaloma: the Cañari compound around a patio, with the collective tomb and standing stone. ----
    const yp = seat(site, PILA.x, PILA.z, 36, 30);
    if (yp != null) {
      const W = 34;
      const D = 28;
      const cx = PILA.x;
      const cz = PILA.z;
      // Irregular enclosure of low fieldstone walls.
      const ring = [];
      for (let i = 0; i < 14; i++) {
        const t = (i / 14) * Math.PI * 2;
        ring.push([cx + Math.cos(t) * (W / 2) * (0.92 + rand() * 0.12), cz + Math.sin(t) * (D / 2) * (0.92 + rand() * 0.12)]);
      }
      for (let i = 0; i < ring.length; i++) {
        if (i === 3) continue; // entrance
        const p0 = ring[i];
        const p1 = ring[(i + 1) % ring.length];
        const y0 = site.groundAt(...p0);
        const y1 = site.groundAt(...p1);
        if (y0 == null || y1 == null) continue;
        wallSeg(arch, "pila", "fieldGrey", p0, p1, Math.min(y0, y1) + 1.2, 1.5 + Math.abs(y0 - y1), 0.7, 4, 0.02);
      }
      // Small rooms built against the enclosure.
      for (const [dx, dz, rot] of [[-11, -9, 0.2], [10, -9, -0.15], [-12, 8, -0.1], [11, 8, 0.25]]) {
        const yr = seat(site, cx + dx, cz + dz, 6, 4.5, rot);
        if (yr == null) continue;
        building(arch, { x: cx + dx, z: cz + dz, y: yr, w: 6, d: 4.5, h: 2.2, t: 0.6, rot, mat: "fieldGrey", roof: "gable", group: "pila", batter: 0.02, doors: [{ side: dz < 0 ? "s" : "n", at: 0, w: 0.9, h: 1.7 }] });
      }
      // The tomb: an oval of river stones, and the tall standing stone beside it (Fresco).
      const yt = (site.groundAt(cx, cz) ?? yp - 1.2) + 1.2;
      const stones = [];
      for (let i = 0; i < 60; i++) {
        const t = rand() * 6.28;
        const rr = Math.sqrt(rand());
        stones.push(new THREE.DodecahedronGeometry(0.22 + rand() * 0.12, 0).translate(cx + Math.cos(t) * 1.6 * rr, yt + 0.1 + rand() * 0.15, cz + Math.sin(t) * 1.1 * rr));
      }
      for (const s of stones) arch.add("pila", "stoneWet", s);
      const menhir = new THREE.BoxGeometry(0.7, 2.4, 0.45, 1, 3, 1).translate(0, 1.0, 0);
      const mp = menhir.attributes.position;
      for (let i = 0; i < mp.count; i++) if (mp.getY(i) > 1.5) mp.setX(i, mp.getX(i) * 0.7);
      arch.add("pila", "stoneWet", menhir.rotateY(0.4).translate(cx + 2.6, yt - 0.3, cz - 0.4));
    }
    // Cañari houses around: small, stone, straw roofs (Cieza). Positions: estimate.
    let n = 0;
    for (let tries = 0; n < 26 && tries < 2000; tries++) {
      const ang = rand() * 6.28;
      const d = 90 + rand() * 260;
      const x = PILA.x + Math.cos(ang) * d;
      const z = PILA.z + Math.sin(ang) * d * 0.8;
      if (Math.hypot(x, z) < 110) continue;
      if (x < -250) continue;
      const y = seat(site, x, z, 5, 5);
      if (y == null) continue;
      if (rand() < 0.5) roundHouse(arch, { x, z, y, r: 2.3, h: 1.9, group: "pila", mat: "fieldGrey", door: rand() * 6 });
      else building(arch, { x, z, y, w: 5, d: 4, h: 2, t: 0.55, rot: ang, mat: "fieldGrey", roof: "gable", group: "pila", batter: 0.02, doors: [{ side: "s", at: 0, w: 0.9, h: 1.7 }] });
      n++;
    }
    api.groups = arch.finish();
  }

  const VIS = { canari: { inca: 0, pila: 1 }, inca: { inca: 1, pila: 1 } };
  function applyPhase() {
    const v = VIS[api.phase] ?? VIS.inca;
    for (const [k, g] of Object.entries(api.groups)) g.visible = !!v[k];
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    applyPhase();
    const rand = rng(17);
    const C = api.C;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      for (let i = 0; i < c.count; i++) c.moving[i] = 0;
    }
    const scatter = (c, n, cx, cz, rx, rz, face) => {
      for (let i = 0; i < n; i++) {
        c.visible[i] = 1;
        const x = cx + (rand() - 0.5) * 2 * rx;
        const z = cz + (rand() - 0.5) * 2 * rz;
        c.place(i, x, z, face ?? Math.atan2(cx - x, cz - z) + (rand() - 0.5) * 0.6);
      }
    };
    // Cañari people gathered in the Pilaloma patio, around the tomb (an illustration: the burial's
    // ceremony is not described anywhere), others at the houses and fields.
    scatter(C.canari, 40, PILA.x, PILA.z, 9, 7);
    scatter(C.canariW, 34, PILA.x, PILA.z, 9, 7);
    for (let i = 40; i < C.canari.count; i++) {
      C.canari.visible[i] = 1;
      const a = rand() * 6.28;
      const d = 60 + rand() * 200;
      C.canari.place(i, PILA.x + Math.cos(a) * d, PILA.z + Math.sin(a) * d * 0.8, rand() * 6.28);
      if (rand() < 0.4) C.canari.route(i, [[C.canari.x[i] + (rand() - 0.5) * 40, C.canari.z[i] + (rand() - 0.5) * 40]], 1.0, rand() * 8);
    }
    for (let i = 34; i < C.canariW.count; i++) {
      C.canariW.visible[i] = 1;
      const a = rand() * 6.28;
      const d = 40 + rand() * 180;
      C.canariW.place(i, PILA.x + Math.cos(a) * d, PILA.z + Math.sin(a) * d * 0.8, rand() * 6.28);
    }
    // A herd grazing on the slope.
    scatter(C.herd, C.herd.count, -120, 60, 30, 25, null);
    for (let i = 0; i < C.herd.count; i++) C.herd.heading[i] = rand() * 6.28;
    if (phase === "inca") {
      // Inca garrison and officials at the Castillo; a llama caravan on the royal road.
      for (let i = 0; i < C.inca.count; i++) {
        C.inca.visible[i] = 1;
        if (i < 8) C.inca.place(i, (i % 2 ? 1 : -1) * (8 + (i % 4) * 1.6), -1.5 + Math.floor(i / 4) * 3, rand() * 6.28);
        else {
          const x = -60 + rand() * 90;
          const z = 25 + rand() * 70;
          C.inca.place(i, x, z, rand() * 6.28);
          if (rand() < 0.4) C.inca.route(i, [[x + (rand() - 0.5) * 30, z + (rand() - 0.5) * 20], [x, z]], 1.1, rand() * 6);
        }
      }
      // Men on top of the platform stand on its surface, not the terrain.
      const groundTop = (x, z) => ((x / 17.5) ** 2 + (z / 5.6) ** 2 < 1 && api.castleTop != null ? api.castleTop : (api.site.groundAt(x, z) ?? 0) + 1.2);
      C.inca.ground = groundTop;
      for (let i = 0; i < C.llamas.count; i++) {
        C.llamas.visible[i] = 1;
        const f = i / C.llamas.count;
        const x = 140 - f * 60;
        const z = -280 + f * 160;
        C.llamas.place(i, x + (rand() - 0.5) * 2, z, Math.PI);
        C.llamas.route(i, [[70, -60], [55, 60], [80, 250]], 0.85 + rand() * 0.1, 0);
      }
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
