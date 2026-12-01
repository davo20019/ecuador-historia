// Real Alto (Chanduy, Santa Elena), Valdivia 3, c. 2500 a. C.
// Sources (see /capitulo-1/fuentes.html#realalto): Lathrap, Marcos & Zeidler 1977; Marcos 1988;
// The Met, "Real Alto". At its largest the village covered about 12.4 ha: 80–100 elliptical houses,
// about 12 x 8 m, in a band around a rectangular central plaza, with two ceremonial mounds facing each
// other across it (the "Charnel House" with burials, and the "Fiesta House" to the east with feasting
// remains). Wall and roof construction, mound height and the exact orientation are estimates.
import * as THREE from "three";
import { SiteLayer, rng, addSun, drapedGround } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import {
  at, cyl, sph, merge, ground3, lowest, paintGround, mottle, blob, field, softSpot, detailPatch, closeDetail,
  daubTex, thatchTex, earthTex, clayTex, weaveTex, woodTex,
  personKind, cottonTint, Idle, plantKind, plants, scatter, hearths,
  lazy, keepSeated,
} from "@scenes/ch1-common";

// Coordinates of the site (Wikipedia, from the site records); the plan is centered on it.
export const ORIGIN = [-80.6536, -2.3653];

// Village plan, local meters (+x east, +z south). About 400 x 310 m = 12.4 ha.
const HALF = [155, 200]; // outer half-widths of the house band
const BAND = 46; // depth of the band of houses
const MOUNDS = {
  charnel: { x: -48, z: 0, w: 30, d: 22, h: 2.2, house: [10, 7] },
  fiesta: { x: 48, z: 0, w: 34, d: 24, h: 2.2, house: [14, 9] },
};
// The house shown up close.
const FOCUS_HOUSE = 7;

// Point on a rounded rectangle (superellipse) at angle a, scaled.
const ring = (a, k = 1) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const p = 4;
  const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * HALF[0] * k;
  const z = Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * HALF[1] * k;
  return [x, z];
};

function groundTex(size, houses) {
  return paintGround(size, 2500, (g, P, S, r, w, h) => {
    // Dry coastal scrub: tan soil, olive and grey-green patches.
    mottle(g, w, h, r, "#9c8a63", ["#8a845a", "#a5946a", "#7c7a4f", "#b3a079", "#6f7348"], 3200, 50);
    // Fields outside the village: maize hills and house gardens (placement is an estimate).
    for (const [cx, cz, fw, fd, ang] of [[300, -60, 140, 220, 0.1], [260, 230, 160, 110, -0.2], [-290, 150, 130, 180, 0.15], [-40, 320, 220, 90, 0.05]]) {
      // Split each area into a few plots of different ages.
      for (let k = 0; k < 4; k++) {
        const ox = (r() - 0.5) * fw * 0.5;
        const oz = (r() - 0.5) * fd * 0.5;
        field(g, P, S, r, cx + ox, cz + oz, fw * (0.45 + r() * 0.2), fd * (0.45 + r() * 0.2), ang + (r() - 0.5) * 0.2, ["#8b7350", "#7d6a48", "#8d8256", "#96805a"][k]);
      }
    }
    // The village band: trodden dark earth, middens with shell.
    const band = [];
    for (let i = 0; i <= 64; i++) band.push(P(...ring((i / 64) * Math.PI * 2, 1.06)));
    blob(g, band, "#7d6a4e", 6);
    const inner = [];
    for (let i = 0; i <= 64; i++) inner.push(P(...ring((i / 64) * Math.PI * 2, 0.74)));
    // Plaza: packed light earth.
    blob(g, inner, "#b29d76", 4);
    for (let i = 0; i < 9000; i++) {
      const a = r() * Math.PI * 2;
      const [x, z] = ring(a, 0.76 + r() * 0.32);
      const [px, py] = P(x, z);
      g.fillStyle = r() < 0.35 ? `rgba(215,205,185,${0.15 + r() * 0.25})` : `rgba(50,40,30,${0.15 + r() * 0.25})`;
      g.fillRect(px, py, 1 + r() * 2, 1 + r() * 2);
    }
    // House floors and their worn yards.
    for (const hs of houses) {
      const [px, py] = P(hs.x, hs.z);
      g.save();
      g.translate(px, py);
      g.rotate(-hs.rot);
      g.fillStyle = "rgba(90,70,48,0.55)";
      g.beginPath();
      g.ellipse(0, 0, S(9), S(7), 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // Mound aprons: earth trodden around their feet.
    for (const m of Object.values(MOUNDS)) softSpot(g, P(m.x, m.z), S(m.w * 0.75), S(m.d * 0.75), "#8c7656", 0.35);
    // Paths out to the fields and the shore.
    g.strokeStyle = "rgba(170,150,115,0.8)";
    g.lineWidth = S(2.5);
    for (const path of [[[150, 0], [240, -40], [400, -80]], [[0, 200], [-30, 300], [-60, 700]], [[-150, 40], [-280, 120], [-700, 200]]]) {
      g.beginPath();
      path.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))));
      g.stroke();
    }
  });
}

// Houses along the band, long axis along it, doors toward the plaza.
function layoutHouses(rand) {
  const out = [];
  const N = 92;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (rand() - 0.5) * 0.02;
    const k = i % 2 ? 0.96 : 0.86;
    const [x, z] = ring(a, k + (rand() - 0.5) * 0.03);
    const [x2, z2] = ring(a + 0.01, k);
    const rot = Math.atan2(x2 - x, z2 - z); // tangent
    out.push({ x, z, rot, s: 0.92 + rand() * 0.16 });
  }
  return out;
}

// One elliptical house: daub walls on posts and a high thatched roof with eaves (shape: estimate
// after the excavated post-hole plans; Lathrap's reconstructions show a tall thatch roof).
function houseGeos() {
  const H = 2.0;
  const walls = new THREE.CylinderGeometry(1, 1, H + 8, 28, 1, true).translate(0, (H - 8) / 2, 0).scale(4, 1, 6);
  const rise = 4.6;
  // Thatch roof: steep, slightly convex, with a short overhang.
  const prof = [[1.0, -0.06], [1.12, 0], [0.98, 0.18], [0.8, 0.42], [0.55, 0.68], [0.28, 0.88], [0.08, 0.98], [0.001, 1.0]].map(([r, y]) => new THREE.Vector2(r, y));
  const roof = new THREE.LatheGeometry(prof, 28).scale(4.1, rise, 6.1).translate(0, H - 0.15, 0);
  // Eave fringe: a short skirt of thatch hanging below the roof edge.
  const fringe = new THREE.CylinderGeometry(1.12, 1.14, 0.3, 28, 1, true).scale(4.1, 1, 6.1).translate(0, H - 0.3, 0);
  // Door opening on the side facing the plaza (+x local), a dark recess, and its frame posts.
  const door = new THREE.BoxGeometry(0.3, 1.7, 1.05).translate(3.9, 0.85, 0);
  const posts = merge([
    at(cyl(0.07, 0.08, 2.0, 6), 3.98, 1.0, -0.62),
    at(cyl(0.07, 0.08, 2.0, 6), 3.98, 1.0, 0.62),
    at(cyl(0.06, 0.06, 1.4, 6), 3.98, 1.95, 0, Math.PI / 2),
  ]);
  return { walls, roof: merge([roof, fringe]), door, posts, H };
}

function mound(m, mats) {
  const g = new THREE.Group();
  // Truncated elliptical earth platform; it continues 8 m below to hide slopes.
  const prof = [[0.001, -8], [1.08, -8], [1.0, 0], [0.92, m.h * 0.35], [0.7, m.h * 0.95], [0.66, m.h], [0.001, m.h]].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(prof, 40).scale(m.w / 2, 1, m.d / 2);
  const body = new THREE.Mesh(geo, mats.mound);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  // Steps cut into the side facing the plaza center.
  const dir = m.x < 0 ? 1 : -1;
  for (let k = 0; k < 4; k++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(2.2, (m.h * (k + 1)) / 4, 3), mats.mound);
    st.position.set(dir * (m.w / 2 - 1 - k * 1.1), (m.h * (k + 1)) / 8, 0);
    st.castShadow = st.receiveShadow = true;
    g.add(st);
  }
  // The building on top.
  const [hw, hd] = m.house;
  const hg = houseGeos();
  const sx = hd / 8;
  const sz = hw / 12;
  const house = new THREE.Group();
  for (const [geo, mat] of [[hg.walls, mats.daub], [hg.roof, mats.thatch], [hg.door, mats.dark], [hg.posts, mats.wood]]) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    house.add(mesh);
  }
  house.scale.set(sx, 1, sz);
  house.position.y = m.h;
  house.rotation.y = dir > 0 ? 0 : Math.PI;
  g.add(house);
  g.position.set(m.x, 0, m.z);
  return g;
}

export function realAltoLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-realalto",
    lngLat: ORIGIN,
    minZoom: 12,
    build: lazy((site) => {
      const rand = rng(2500);
      // Late-morning coastal sun from the east-northeast, hazy.
      const { sun, hemi } = addSun(site, { azimuth: 75, elevation: 42, color: 0xfff1da, intensity: 2.3, range: 320 });
      hemi.intensity = 1.1;
      api.sun = sun;
      const houses = layoutHouses(rand);
      api.houses = houses;
      const SIZE = 2400;
      const groundMap = groundTex(SIZE, houses);
      const ground = drapedGround(site, SIZE, groundMap, { segments: 140 });

      const mats = {
        daub: new THREE.MeshStandardMaterial({ map: daubTex(5, "#a8916f", [6, 1]), roughness: 1, side: THREE.DoubleSide }),
        thatch: new THREE.MeshStandardMaterial({ map: thatchTex(9, 42, 50, [5, 3]), roughness: 1 }),
        dark: new THREE.MeshStandardMaterial({ color: 0x1a120b, roughness: 1 }),
        wood: new THREE.MeshStandardMaterial({ map: woodTex(4), roughness: 0.9 }),
        mound: new THREE.MeshStandardMaterial({ map: earthTex("#8e7653", 11, [8, 2]), roughness: 1 }),
      };

      // Instanced houses.
      const hg = houseGeos();
      const parts = [[hg.walls, mats.daub], [hg.roof, mats.thatch], [hg.door, mats.dark], [hg.posts, mats.wood]];
      const hMeshes = parts.map(([geo, mat]) => {
        const m = new THREE.InstancedMesh(geo, mat, houses.length);
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        site.root.add(m);
        return m;
      });
      // Per-house tint so the thatch and clay vary.
      houses.forEach((hs, i) => {
        hMeshes[0].setColorAt(i, new THREE.Color().setHSL(0.08, 0.1 + rand() * 0.1, 0.78 + rand() * 0.2));
        hMeshes[1].setColorAt(i, new THREE.Color().setHSL(0.1 + rand() * 0.03, 0.15 + rand() * 0.15, 0.7 + rand() * 0.3));
        hMeshes[2].setColorAt(i, new THREE.Color(0xffffff));
        hMeshes[3].setColorAt(i, new THREE.Color(0xffffff));
      });
      const seatHouses = () => {
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        let ok = true;
        houses.forEach((hs, i) => {
          // Local +x of the house faces the plaza: rotate so it points toward the center.
          const toC = Math.atan2(-hs.z, -hs.x);
          const yaw = -toC;
          const pts = [-5, 5].flatMap((d) => [[hs.x + Math.cos(toC) * d, hs.z + Math.sin(toC) * d], [hs.x - Math.sin(toC) * d, hs.z + Math.cos(toC) * d]]);
          const lo = lowest(site, pts);
          ok &&= lo.ok;
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
          m4.compose(new THREE.Vector3(hs.x, lo.y + 1.1, hs.z), q, new THREE.Vector3(hs.s, 1, hs.s));
          for (const m of hMeshes) m.setMatrixAt(i, m4);
          hs.y = lo.y + 1.1;
          hs.yaw = yaw;
          hs.toC = toC;
        });
        for (const m of hMeshes) m.instanceMatrix.needsUpdate = true;
        return ok;
      };

      const moundObjs = Object.values(MOUNDS).map((m) => {
        const g = mound(m, mats);
        site.root.add(g);
        return { g, m };
      });

      // Vegetation: dry forest beyond the fields, scattered trees and shrubs, maize in the fields.
      const outside = ([x, z]) => {
        const ax = Math.abs(x) / (HALF[0] * 1.25);
        const az = Math.abs(z) / (HALF[1] * 1.25);
        return Math.pow(ax, 4) + Math.pow(az, 4) > 1;
      };
      const inField = ([x, z]) =>
        [[300, -60, 140, 220], [260, 230, 160, 110], [-290, 150, 130, 180], [-40, 320, 220, 90]].some(([cx, cz, fw, fd]) => Math.abs(x - cx) < fw / 2 && Math.abs(z - cz) < fd / 2);
      const treePts = scatter(rand, 1700, (r) => [(r() - 0.5) * 2000, (r() - 0.5) * 2000], (p) => outside(p) && !inField(p) && Math.hypot(...p) < 1000);
      const olive = (r) => new THREE.Color().setHSL(0.17 + r() * 0.08, 0.25 + r() * 0.2, 0.28 + r() * 0.12);
      const vege = [
        plants(site, site.root, plantKind("dry", 3), treePts.slice(0, 1000).map((p) => ({ x: p[0], z: p[1], s: 0.8 + rand() * 0.6, rot: rand() * 6.3, color: olive(rand) }))),
        plants(site, site.root, plantKind("ceibo", 5), treePts.slice(1000, 1120).map((p) => ({ x: p[0], z: p[1], s: 0.8 + rand() * 0.4, rot: rand() * 6.3, color: new THREE.Color().setHSL(0.22, 0.3, 0.32 + rand() * 0.1) }))),
        plants(site, site.root, plantKind("shrub", 7), treePts.slice(1120).map((p) => ({ x: p[0], z: p[1], s: 0.7 + rand() * 0.8, rot: rand() * 6.3, color: olive(rand) })), { shadow: false }),
      ];
      // Maize hills in the field nearest the camera views (Pearsall: maize at Real Alto; layout estimate).
      const maizePts = [];
      for (let x = 240; x < 370; x += 2.4) for (let z = -160; z < 40; z += 2.4) if (rand() < 0.8) maizePts.push({ x: x + rand() * 0.6, z: z + rand() * 0.6, s: 0.8 + rand() * 0.35, rot: rand() * 6.3, color: new THREE.Color().setHSL(0.2 + rand() * 0.05, 0.4, 0.3 + rand() * 0.1) });
      vege.push(plants(site, site.root, plantKind("maize", 9), maizePts, { shadow: false, sink: 0.1 }));

      // A few trees left standing inside the village for shade (estimate).
      vege.push(plants(site, site.root, plantKind("dry", 11), houses.filter((_, i) => i % 9 === 3).map((hs) => {
        const toC = Math.atan2(-hs.z, -hs.x);
        return { x: hs.x - Math.cos(toC) * 16, z: hs.z - Math.sin(toC) * 16, s: 1.1, rot: rand() * 6, color: olive(rand) };
      })));

      // Pots, grinding stones and the close-up workplace in front of the focus house.
      const potMat = new THREE.MeshStandardMaterial({ map: clayTex(3, "#8a4e30"), roughness: 0.85 });
      const potGeo = merge([at(sph(0.22, 10, 8), 0, 0.2, 0, 0, 0, 0, 1, 0.85, 1), at(cyl(0.12, 0.15, 0.1, 10), 0, 0.4, 0)]);
      const NP = 140;
      const pots = new THREE.InstancedMesh(potGeo, potMat, NP);
      pots.castShadow = true;
      site.root.add(pots);
      const potPts = [];
      houses.forEach((hs, i) => {
        const n = i === FOCUS_HOUSE ? 6 : 1 + ((rand() * 2) | 0);
        for (let k = 0; k < n && potPts.length < NP; k++) {
          const toC = Math.atan2(-hs.z, -hs.x);
          const d = 6 + rand() * 2;
          const side = (rand() - 0.5) * 4;
          potPts.push([hs.x + Math.cos(toC) * d - Math.sin(toC) * side, hs.z + Math.sin(toC) * d + Math.cos(toC) * side, 0.7 + rand() * 0.6]);
        }
      });
      pots.count = potPts.length;
      // A mat with figurines and fresh pots at the focus house (the small female figurines of Valdivia).
      const matMesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 1.1), new THREE.MeshStandardMaterial({ map: weaveTex(31, 0), color: 0xc8b48a, roughness: 1 }));
      matMesh.receiveShadow = true;
      site.root.add(matMesh);
      const figGeo = merge([at(cyl(0.025, 0.03, 0.09, 6), 0, 0.045, 0), at(sph(0.022, 6, 5), 0, 0.11, 0), at(sph(0.03, 6, 4), 0, 0.13, -0.01, 0, 0, 0, 1.3, 0.6, 1)]);
      const figs = new THREE.InstancedMesh(figGeo, new THREE.MeshStandardMaterial({ map: clayTex(8, "#b88a64"), roughness: 0.8 }), 9);
      figs.castShadow = true;
      site.root.add(figs);

      const seatProps = () => {
        const m4 = new THREE.Matrix4();
        potPts.forEach(([x, z, s], i) => {
          m4.compose(new THREE.Vector3(x, (site.groundAt(x, z) ?? 0) + 1.15, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
          pots.setMatrixAt(i, m4);
        });
        pots.instanceMatrix.needsUpdate = true;
        const hs = houses[FOCUS_HOUSE];
        const toC = Math.atan2(-hs.z, -hs.x);
        const mx = hs.x + Math.cos(toC) * 7.2;
        const mz = hs.z + Math.sin(toC) * 7.2;
        const my = (site.groundAt(mx, mz) ?? 0) + 1.22;
        matMesh.position.set(mx, my, mz);
        matMesh.rotation.y = -toC;
        for (let i = 0; i < 9; i++) {
          const u = (i % 3) - 1;
          const v = ((i / 3) | 0) - 1;
          const fx = mx + Math.cos(toC) * v * 0.3 - Math.sin(toC) * u * 0.4;
          const fz = mz + Math.sin(toC) * v * 0.3 + Math.cos(toC) * u * 0.4;
          m4.compose(new THREE.Vector3(fx, my + 0.02, fz), new THREE.Quaternion(), new THREE.Vector3(1.6, 1.6, 1.6));
          figs.setMatrixAt(i, m4);
        }
        figs.instanceMatrix.needsUpdate = true;
        api.focus = { x: mx, z: mz, toC };
      };

      // People. Clothing is not known for Valdivia; the figurines show women with elaborate hair and
      // little or no clothing. The model uses cotton loincloths and wrap skirts (estimate).
      const g3 = ground3(site);
      const women = new Crowd(site.root, personKind({ sex: "f", h: 1.5, garment: "skirt", hair: "bun", seed: 3 }), 190, { seed: 41, tint: cottonTint });
      const potters = new Crowd(site.root, personKind({ sex: "f", h: 1.5, garment: "skirt", hair: "long", extras: ["pot"], seed: 4 }), 40, { seed: 42, tint: cottonTint });
      const men = new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "tied", seed: 5 }), 190, { seed: 43, tint: cottonTint });
      const carriers = new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "long", extras: ["basket"], seed: 6 }), 40, { seed: 44, tint: cottonTint });
      const kids = new Crowd(site.root, personKind({ sex: "m", h: 1.1, garment: "none", hair: "short", seed: 7 }), 60, { seed: 45, tint: cottonTint });
      const crowds = { women, potters, men, carriers, kids };
      api.idles = {};
      for (const [k, c] of Object.entries(crowds)) {
        c.ground = g3;
        const idle = new Idle(c, k.length * 13);
        api.idles[k] = idle;
        site.onUpdate((dt) => {
          idle.update(dt);
          c.update(dt);
        });
      }
      api.crowds = crowds;

      // Cooking fires in front of some houses and, for the feast, by the Fiesta House mound.
      const homeFires = houses.filter((_, i) => i % 6 === 1 || i === FOCUS_HOUSE).map((hs) => {
        const toC = Math.atan2(-hs.z, -hs.x);
        return [hs.x + Math.cos(toC) * 9 + Math.sin(toC) * 3, hs.z + Math.sin(toC) * 9 - Math.cos(toC) * 3];
      });
      api.homeFires = hearths(site, homeFires, { height: 16 });
      api.feastFires = hearths(site, [[70, -14], [72, 12], [84, 0], [64, 2]], { height: 26 });

      // High-resolution ground around the house shown up close.
      const fh = houses[FOCUS_HOUSE];
      const yard = detailPatch(site, fh.x - 6, fh.z - 6, 70, { base: groundMap, baseSize: SIZE, seed: 77, overlay: closeDetail(["#7d6a4c", "#9c8662", "#6e5c42", "#a8936c"], (g, w, h, r) => {
        // Shell fragments in the midden and ash near the hearths.
        for (let i = 0; i < 900; i++) {
          g.fillStyle = `rgba(235,228,212,${0.5 + r() * 0.4})`;
          g.beginPath();
          g.ellipse(r() * w, r() * h, 1 + r() * 2.5, 0.8 + r() * 1.6, r() * 3, 0, Math.PI * 2);
          g.fill();
        }
      }) });
      keepSeated(site, () => {
        const ok = ground.drape();
        yard.drape();
        seatHouses();
        for (const { g, m } of moundObjs) g.position.y = lowest(site, [[m.x - m.w / 2, m.z], [m.x + m.w / 2, m.z], [m.x, m.z - m.d / 2], [m.x, m.z + m.d / 2]]).y + 1.1;
        for (const v of vege) v.seat();
        seatProps();
        return ok;
      });
      seatHouses();
      seatProps();
      api.ready = true;
      setPhase(api.pending ?? "aldea");
    }),
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(31);
    const { women, potters, men, carriers, kids } = api.crowds;
    const houses = api.houses;
    for (const idle of Object.values(api.idles)) idle.clear();
    api.feastFires.visible = phase === "plaza";
    api.homeFires.visible = phase !== "plaza";
    const yard = (hs, d, side) => {
      const toC = Math.atan2(-hs.z, -hs.x);
      return [hs.x + Math.cos(toC) * d - Math.sin(toC) * side, hs.z + Math.sin(toC) * d + Math.cos(toC) * side, toC];
    };

    if (phase === "plaza") {
      // A gathering at the Fiesta House mound: feasting remains were found there (illustration).
      const all = [women, men, kids, potters, carriers];
      let k = 0;
      for (const c of all)
        for (let i = 0; i < c.count; i++, k++) {
          const a = (rand() - 0.5) * Math.PI * 1.5 + (rand() < 0.3 ? Math.PI : 0);
          const d = 20 + Math.sqrt(rand()) * 40;
          const x = MOUNDS.fiesta.x + 6 + Math.cos(a) * d * 0.9;
          const z = MOUNDS.fiesta.z + Math.sin(a) * d * 0.8;
          if (Math.abs(x - MOUNDS.fiesta.x) < 19 && Math.abs(z) < 14) {
            i--;
            k--;
            continue;
          }
          c.place(i, x, z, 0);
          api.idles[Object.keys(api.crowds).find((n) => api.crowds[n] === c)].set(i, x, z, 1.5, 0.5, [MOUNDS.fiesta.x, MOUNDS.fiesta.z]);
        }
      return;
    }

    // Daily life: people at their houses, potters and carriers on the paths.
    const spread = (c, name, d0, d1, radius) => {
      for (let i = 0; i < c.count; i++) {
        const hs = houses[(rand() * houses.length) | 0];
        const [x, z, toC] = yard(hs, d0 + rand() * (d1 - d0), (rand() - 0.5) * 8);
        c.place(i, x, z, rand() * 6.3);
        api.idles[name].set(i, x, z, radius, 0.6, rand() < 0.5 ? [hs.x, hs.z] : null);
      }
    };
    spread(women, "women", 5, 12, 3);
    spread(men, "men", 5, 18, 5);
    spread(kids, "kids", 8, 30, 10);
    // Carriers walk between the fields and the houses.
    for (let i = 0; i < carriers.count; i++) {
      const hs = houses[(rand() * houses.length) | 0];
      const [x, z] = yard(hs, 8, 0);
      carriers.place(i, 300 + (rand() - 0.5) * 100, -60 + (rand() - 0.5) * 180, 0);
      carriers.route(i, [[200, -30 + (rand() - 0.5) * 20], [x, z], [300 + (rand() - 0.5) * 100, -60 + (rand() - 0.5) * 180]], 1.1 + rand() * 0.3, rand() * 30);
    }
    for (let i = 0; i < potters.count; i++) {
      const hs = houses[(rand() * houses.length) | 0];
      const [x, z] = yard(hs, 7, (rand() - 0.5) * 6);
      potters.place(i, x, z, rand() * 6.3);
      api.idles.potters.set(i, x, z, 12, 0.7);
    }
    if (phase === "casa" && api.focus) {
      // Close-up: a household working in front of its house; potters at the mat.
      const { x, z, toC } = api.focus;
      const ring2 = (n, r0, c, name, off = 0) => {
        for (let i = 0; i < n; i++) {
          const a = toC + Math.PI / 2 + off + (i / n) * Math.PI * 1.4;
          const px = x + Math.cos(a) * r0;
          const pz = z + Math.sin(a) * r0;
          c.place(i, px, pz, 0);
          api.idles[name].set(i, px, pz, 0.4, 0.3, [x, z]);
        }
      };
      ring2(4, 1.4, women, "women");
      ring2(2, 2.6, men, "men", 0.4);
      ring2(3, 3.2, kids, "kids", -0.3);
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
