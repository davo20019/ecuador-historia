// Cochasquí (slopes of Mojanda, Pichincha), Caranqui period, c. 1250–1550 d. C.
// Sources (see /capitulo-1/fuentes.html#cochasqui): Oberem (ed.) 1981, after the 1964–65 Bonn
// excavations; Wurster 1981 on the circular buildings; Bray 2008. 15 truncated pyramids of earth faced
// with cangahua blocks; 9 have ramps that reach the top at the middle of the south side. The largest:
// platform 80 x 90 m, about 20 m high, ramp over 200 m. Pyramid E: platform 50 x 30 m, up to 11 m high,
// ramp 67 m. About 15 circular burial mounds (and as many more seen only from the air). Round temples
// stood on top. The position of each pyramid, the size of the others, the round buildings' size and
// the surrounding houses and fields are estimates.
import * as THREE from "three";
import { SiteLayer, rng, addSun, drapedGround } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import {
  at, cyl, sph, merge, ground3, lowest, paintGround, mottle, smoothGround, field, softSpot,
  thatchTex, daubTex, cangahuaTex, grassTex, woodTex,
  personKind, cottonTint, Idle, plantKind, plantKinds, plants, scatter, hearths,
  lazy, keepSeated,
} from "@scenes/ch1-common";

export const ORIGIN = [-78.31028, 0.05667];

// [x, z, top width (x), top depth (z), height, ramp length or 0]
const PYRAMIDS = [
  [0, -170, 80, 90, 20, 210], // the largest
  [-230, -40, 50, 30, 11, 67], // "pyramid E" dimensions
  [210, -110, 60, 50, 14, 120],
  [-130, 140, 45, 40, 9, 60],
  [170, 150, 40, 40, 8, 55],
  [-320, -230, 40, 35, 8, 50],
  [340, 50, 35, 35, 7, 45],
  [60, 300, 35, 30, 6, 40],
  [-70, -380, 40, 35, 9, 60],
  [-400, 90, 30, 30, 6, 0],
  [280, -320, 30, 25, 5, 0],
  [-230, 300, 25, 25, 5, 0],
  [420, -190, 25, 25, 4, 0],
  [150, -420, 25, 20, 4, 0],
  [-460, -90, 20, 20, 4, 0],
];
const SLOPE = 0.7; // run per unit rise (about 55°): steep faces, an estimate
const RAMP_W = 9;

// Circular burial mounds south of the pyramids.
const TUMULI = (() => {
  const r = rng(77);
  return Array.from({ length: 15 }, (_, i) => [-260 + (i % 5) * 120 + (r() - 0.5) * 50, 420 + Math.floor(i / 5) * 70 + (r() - 0.5) * 30, 6 + r() * 6, 2 + r() * 2.5]);
})();

function groundTex(size) {
  return paintGround(size, 1300, (g, P, S, r, w, h) => {
    // High grassland at 3,000 m: green and straw-colored grass.
    mottle(g, w, h, r, "#6f7646", ["#7d8450", "#646b3c", "#8a8a58", "#5d673a", "#9a9161"], 3600, 55);
    // Fields on the lower slopes (estimate): strips following the contour.
    for (let i = 0; i < 70; i++) {
      const cx = (r() - 0.5) * size * 0.8;
      const cz = (r() - 0.5) * size * 0.8;
      if (Math.abs(cx) < 520 && cz > -520 && cz < 620) continue;
      field(g, P, S, r, cx, cz, 80 + r() * 120, 30 + r() * 40, -0.55 + (r() - 0.5) * 0.3, ["#7f6b48", "#8a7a50", "#6e7a40", "#93855a"][(r() * 4) | 0], 1.4);
    }
    g.globalAlpha = 1;
    // Trodden ground around the pyramids and the ramps' approaches.
    for (const [x, z, tw, td, hh, L] of PYRAMIDS) {
      softSpot(g, P(x, z), S(tw / 2 + hh * SLOPE + 16), S(td / 2 + hh * SLOPE + 16), "#7c6a4c", 0.45);
      if (L) {
        g.fillStyle = "rgba(130,110,80,0.35)";
        const [px, py] = P(x - RAMP_W * 0.8, z + td / 2);
        g.fillRect(px, py, S(RAMP_W * 1.6), S(L + 40));
      }
    }
    g.strokeStyle = "rgba(140,120,90,0.8)";
    g.lineWidth = S(3);
    for (const path of [[[0, 40], [-30, 300], [-60, 900]], [[0, 40], [250, 250], [700, 600]]]) {
      g.beginPath();
      path.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))));
      g.stroke();
    }
  });
}

// A truncated pyramid with a foundation that continues below ground: a box with its vertices moved.
function frustum(tw, td, h, below) {
  const geo = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    const sx = Math.sign(p.getX(i));
    const sz = Math.sign(p.getZ(i));
    const grow = top ? 0 : (h + below) * SLOPE;
    p.setXYZ(i, sx * (tw / 2 + grow), top ? h : -below, sz * (td / 2 + grow));
  }
  // UVs in meters so the block texture keeps its scale.
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4);
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (face === 2 || face === 3) uv.setXY(i, x / 8, z / 8);
    else if (face < 2) uv.setXY(i, z / 8, y / 4);
    else uv.setXY(i, x / 8, y / 4);
  }
  geo.computeVertexNormals();
  return geo;
}

// A ramp from the top edge (z = 0, y = yTop) down to the foot (z = L, y = yFoot), with its own foundation.
function rampGeo(L, W, yTop, yFoot) {
  const geo = new THREE.BoxGeometry(W, 1, L, 1, 1, 1).translate(0, 0, L / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const top = p.getY(i) > 0;
    const yy = yTop + (yFoot - yTop) * (z / L);
    p.setY(i, top ? yy : Math.min(yTop, yFoot) - 14);
  }
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / 8, p.getY(i) / 4);
  geo.computeVertexNormals();
  return geo;
}

// Round building with a conical thatch roof (after Wurster's reconstruction; size is an estimate).
function roundHouse(d, mats) {
  const g = new THREE.Group();
  const r = d / 2;
  const H = 2.4;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, H + 1, 28, 1, true).translate(0, (H - 1) / 2, 0), mats.daub);
  wall.castShadow = wall.receiveShadow = true;
  g.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(r + 0.9, r * 1.25 + 2, 28, 3, true).translate(0, H + (r * 1.25 + 2) / 2 - 0.3, 0), mats.thatch);
  roof.castShadow = roof.receiveShadow = true;
  g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.9, 0.4).translate(0, 0.95, r), mats.dark);
  g.add(door);
  return g;
}

export function cochasquiLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-cochasqui",
    lngLat: ORIGIN,
    minZoom: 12,
    build: lazy((site) => {
      const rand = rng(1400);
      // Clear Andean morning, sun from the east.
      const { sun, hemi } = addSun(site, { azimuth: 85, elevation: 38, color: 0xfff5e6, intensity: 2.4, range: 560 });
      hemi.intensity = 1.0;
      api.sun = sun;
      const SIZE = 2600;
      // Lift everything a little above the raw terrain so small bumps between drape samples never poke through.
      const resmooth = smoothGround(site, SIZE + 200, { cell: 12, radius: 0, lift: 1.5 });
      const ground = drapedGround(site, SIZE, groundTex(SIZE), { segments: 150 });
      const mats = {
        face: new THREE.MeshStandardMaterial({ map: cangahuaTex(8), roughness: 1 }),
        top: new THREE.MeshStandardMaterial({ map: grassTex(19, 70, 40, [1, 1]), roughness: 1 }),
        daub: new THREE.MeshStandardMaterial({ map: daubTex(21, "#a38e6c", [5, 1]), roughness: 1, side: THREE.DoubleSide }),
        thatch: new THREE.MeshStandardMaterial({ map: thatchTex(22, 42, 52, [4, 2]), roughness: 1, side: THREE.DoubleSide }),
        dark: new THREE.MeshStandardMaterial({ color: 0x140e08, roughness: 1 }),
        tumulus: new THREE.MeshStandardMaterial({ map: grassTex(24, 65, 38, [3, 1]), roughness: 1 }),
      };
      mats.face.map.wrapS = mats.face.map.wrapT = THREE.RepeatWrapping;
      mats.top.map.repeat.set(1 / 6, 1 / 6);

      // Pyramids: one mesh each, rebuilt when the terrain arrives.
      api.pyr = PYRAMIDS.map(([x, z, tw, td, h, L], i) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        const body = new THREE.Mesh(frustum(tw, td, h, 14), [mats.face, mats.face, mats.top, mats.face, mats.face, mats.face]);
        body.castShadow = body.receiveShadow = true;
        g.add(body);
        let ramp = null;
        if (L) {
          ramp = new THREE.Mesh(rampGeo(L, RAMP_W, h, 0), mats.face);
          ramp.position.set(0, 0, td / 2);
          ramp.castShadow = ramp.receiveShadow = true;
          g.add(ramp);
        }
        // Round temple on the larger ramped platforms.
        let temple = null;
        if (L && h >= 8) {
          temple = roundHouse(Math.min(tw, td) * 0.32, mats);
          temple.position.set(0, h, -td * 0.1);
          g.add(temple);
        }
        site.root.add(g);
        return { g, ramp, x, z, tw, td, h, L, temple };
      });

      // Burial mounds.
      const tumGeo = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      const tumuli = new THREE.InstancedMesh(tumGeo, mats.tumulus, TUMULI.length);
      tumuli.castShadow = tumuli.receiveShadow = true;
      tumuli.frustumCulled = false;
      site.root.add(tumuli);

      // Houses of the people who lived around the site (round, thatched; estimate).
      const housePts = scatter(rand, 70, (r) => [(r() - 0.5) * 1300, (r() - 0.5) * 1300], ([x, z]) => {
        if (Math.abs(x) < 520 && z > -500 && z < 600) return false;
        return Math.hypot(x, z) < 650;
      });
      api.houses = housePts.map(([x, z]) => {
        const hs = roundHouse(6 + rand() * 3, mats);
        hs.rotation.y = rand() * 6.3;
        hs.position.set(x, 0, z);
        site.root.add(hs);
        return { g: hs, x, z };
      });

      // Vegetation: bunch grass everywhere, shrubs in the gullies, a few trees by houses.
      const clear = ([x, z]) => !PYRAMIDS.some(([px, pz, tw, td, h, L]) => Math.abs(x - px) < tw / 2 + h * SLOPE + 4 && z > pz - td / 2 - h * SLOPE - 4 && z < pz + td / 2 + h * SLOPE + 4 + L);
      const tufts = scatter(rand, 2600, (r) => [(r() - 0.5) * 1700, (r() - 0.5) * 1700], clear);
      const straw = (r) => new THREE.Color().setHSL(0.13 + r() * 0.06, 0.3 + r() * 0.2, 0.42 + r() * 0.15);
      const vege = [
        plants(site, site.root, plantKind("tussock", 1), tufts.map(([x, z]) => ({ x, z, s: 0.8 + rand() * 0.7, rot: rand() * 6.3, color: straw(rand) })), { shadow: false, sink: 0.05 }),
        plants(site, site.root, plantKind("shrub", 3), scatter(rand, 300, (r) => [(r() - 0.5) * 1800, (r() - 0.5) * 1800], (p) => clear(p) && Math.hypot(...p) > 450).map(([x, z]) => ({ x, z, s: 0.6 + rand() * 0.8, rot: rand() * 6, color: new THREE.Color().setHSL(0.22, 0.3, 0.22 + rand() * 0.08) })), { shadow: false }),
        plants(site, site.root, plantKinds("quishuar", 5, 3), api.houses.filter((_, i) => i % 3 === 0).map((o) => ({ x: o.x + 9, z: o.z + 4, s: 0.9, rot: rand() * 6, color: new THREE.Color().setHSL(0.25, 0.3, 0.22 + rand() * 0.06) }))),
      ];

      // People. Caranqui dress before the Incas is not described; tunics and mantles are an estimate.
      const g3 = ground3(site);
      const kinds = {
        men: new Crowd(site.root, personKind({ sex: "m", h: 1.58, garment: "mantle", hair: "tied", seed: 71 }), 160, { seed: 71, tint: cottonTint }),
        women: new Crowd(site.root, personKind({ sex: "f", h: 1.48, garment: "mantle", hair: "long", seed: 72 }), 160, { seed: 72, tint: cottonTint }),
        porters: new Crowd(site.root, personKind({ sex: "m", h: 1.58, garment: "tunic", hair: "tied", extras: ["bundle"], seed: 73 }), 80, { seed: 73, tint: cottonTint }),
        jars: new Crowd(site.root, personKind({ sex: "f", h: 1.48, garment: "tunic", hair: "long", extras: ["pot"], seed: 74 }), 40, { seed: 74, tint: cottonTint }),
      };
      api.idles = {};
      for (const [k, c] of Object.entries(kinds)) {
        c.ground = (x, z) => api.walk?.(x, z) ?? g3(x, z);
        api.idles[k] = new Idle(c, k.length * 5);
        site.onUpdate((dt) => {
          api.idles[k].update(dt);
          c.update(dt);
        });
      }
      api.crowds = kinds;
      api.fires = hearths(site, [[-8, -205], [10, -200]], { height: 20 });
      api.fires.visible = false;

      // Walking surface: on the big pyramid's ramp and top, people follow the built surface.
      api.walk = (x, z) => {
        const P0 = api.pyr[0];
        if (P0.baseY == null) return null;
        const halfW = RAMP_W / 2;
        const zTopEdge = P0.z + P0.td / 2;
        if (Math.abs(x - P0.x) < halfW && z >= zTopEdge && z <= zTopEdge + P0.L) {
          const f = (z - zTopEdge) / P0.L;
          return P0.baseY + P0.h + (P0.footY - P0.baseY - P0.h) * f + 0.02;
        }
        if (Math.abs(x - P0.x) < P0.tw / 2 && Math.abs(z - P0.z) < P0.td / 2) return P0.baseY + P0.h + 0.02;
        return null;
      };

      keepSeated(site, () => {
        resmooth();
        const ok = ground.drape();
        for (const P of api.pyr) {
          const fw = P.tw / 2 + P.h * SLOPE;
          const fd = P.td / 2 + P.h * SLOPE;
          const base = lowest(site, [[P.x - fw, P.z - fd], [P.x + fw, P.z - fd], [P.x - fw, P.z + fd], [P.x + fw, P.z + fd], [P.x, P.z]]);
          P.baseY = base.y + 1.0;
          P.g.position.y = P.baseY;
          if (P.ramp) {
            const footZ = P.z + P.td / 2 + P.L;
            const foot = (site.groundAt(P.x, footZ) ?? base.y) + 1.15;
            P.footY = foot;
            P.ramp.geometry.dispose();
            P.ramp.geometry = rampGeo(P.L, RAMP_W, P.h, foot - P.baseY);
          }
        }
        const m4 = new THREE.Matrix4();
        TUMULI.forEach(([x, z, r, hh], i) => {
          const y = lowest(site, [[x - r, z], [x + r, z], [x, z - r], [x, z + r]]).y + 1.0;
          m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, hh, r));
          tumuli.setMatrixAt(i, m4);
        });
        tumuli.instanceMatrix.needsUpdate = true;
        for (const o of api.houses) o.g.position.y = lowest(site, [[o.x - 4, o.z], [o.x + 4, o.z], [o.x, o.z - 4], [o.x, o.z + 4]]).y + 1.1;
        for (const v of vege) v.seat();
        return ok;
      });
      api.ready = true;
      setPhase(api.pending ?? "piramides");
    }),
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(3);
    const { men, women, porters, jars } = api.crowds;
    for (const idle of Object.values(api.idles)) idle.clear();
    const P0 = api.pyr[0];
    const zTop = P0.z + P0.td / 2;
    api.fires.visible = phase === "rampa";
    // Gathering on the platform of the great pyramid, around the round temple (illustration).
    const onTop = (c, name, n) => {
      for (let i = 0; i < n; i++) {
        const a = rand() * Math.PI * 2;
        const d = 12 + rand() * 22;
        const x = P0.x + Math.cos(a) * d;
        const z = P0.z + Math.sin(a) * d * 0.9;
        c.place(i, x, z, 0);
        api.idles[name].set(i, x, z, 1.2, 0.4, [P0.x, P0.z - P0.td * 0.1]);
      }
    };
    // Procession up the ramp, carrying loads.
    const up = (c, n0, n1, speed) => {
      for (let i = n0; i < n1; i++) {
        const k = i - n0;
        const lane = ((k % 3) - 1) * 2.2 + (rand() - 0.5) * 0.9;
        // Spread along the lower ramp and its approach, walking up.
        const z0 = zTop + P0.L * 0.35 + Math.floor(k / 3) * (2 + rand() * 1.6) + (c === jars ? 70 : 0);
        c.place(i, P0.x + lane, z0, Math.PI);
        c.route(i, [[P0.x + lane * 0.8, zTop + 1], [P0.x + (rand() - 0.5) * 30, P0.z + 10 + rand() * 20]], speed * (0.85 + rand() * 0.3), rand() * 2);
      }
    };
    // Others around the houses and in the fields.
    const scatterAround = (c, name, n0) => {
      for (let i = n0; i < c.count; i++) {
        const o = api.houses[(rand() * api.houses.length) | 0];
        const x = o.x + (rand() - 0.5) * 20;
        const z = o.z + (rand() - 0.5) * 20;
        c.place(i, x, z, rand() * 6.3);
        api.idles[name].set(i, x, z, 6, 0.6);
      }
    };
    if (phase === "rampa") {
      onTop(men, "men", 90);
      onTop(women, "women", 90);
      up(porters, 0, porters.count, 0.9);
      up(jars, 0, jars.count, 0.8);
      // Shift the jar carriers behind the porters.
      scatterAround(men, "men", 90);
      scatterAround(women, "women", 90);
    } else {
      onTop(men, "men", 30);
      onTop(women, "women", 30);
      up(porters, 0, 30, 0.9);
      for (let i = 30; i < porters.count; i++) {
        const o = api.houses[(rand() * api.houses.length) | 0];
        porters.place(i, o.x, o.z + 8, 0);
        porters.route(i, [[(rand() - 0.5) * 60, 120 + rand() * 80], [o.x, o.z + 8]], 1.0, rand() * 60);
      }
      scatterAround(men, "men", 30);
      scatterAround(women, "women", 30);
      scatterAround(jars, "jars", 0);
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
