// Manteño balsa rafts off Salango (south of Manabí), and the raft met by Bartolomé Ruiz in 1526.
// Sources (see /capitulo-1/fuentes.html#mantenos): the Sámano-Xerez relation (c. 1527) on Ruiz's raft:
// about 30 toneles, masts of good wood, cotton sails like those of Spanish ships, henequen rigging,
// stone anchors like grindstones, about 20 people of whom 11 jumped into the sea, a cargo of silver,
// gold and wool and cotton cloth to trade for shells. Salango as a center of Spondylus working
// (Expedition, Penn Museum, 2004). Raft length and beam, number of logs, sail shape and size, and the
// Spanish ship are estimates; where Ruiz met the raft is not known precisely.
import * as THREE from "three";
import { SiteLayer, rng, addSun, canvasTexture } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import { at, cyl, sph, merge, woodTex, thatchTex, weaveTex, clayTex, personKind, cottonTint, water, lazy } from "@scenes/ch1-common";

// Open sea northwest of Isla Salango.
export const ORIGIN = [-80.875, -1.585];

const sailTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(4);
    g.fillStyle = "#e6dcc4";
    g.fillRect(0, 0, w, h);
    // Cotton panels sewn together, with weather stains.
    for (let x = 0; x < w; x += 32) {
      g.fillStyle = `rgba(120,100,70,${0.18 + r() * 0.1})`;
      g.fillRect(x, 0, 2, h);
      g.fillStyle = `rgba(255,255,255,${r() * 0.1})`;
      g.fillRect(x + 3, 0, 28, h);
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(110,90,60,${r() * 0.08})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 10 + r() * 30, 6 + r() * 20, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 1, 1);
    }
  });

const logTex = () => woodTex(40, "#b59a72", [1, 4]);

// Triangular sail between mast and a yard, gently curved (a billow).
function sailGeo(height, foot, billow = 0.5) {
  const geo = new THREE.BufferGeometry();
  const n = 8;
  const pos = [];
  const uv = [];
  const idx = [];
  // Points: luff along the mast (x=0, y 0..height), foot along x 0..foot at y=0.
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n - j; i++) {
      const u = i / n;
      const v = j / n;
      const x = u * foot;
      const y = v * height;
      const z = Math.sin(Math.PI * u * (1 - v)) * billow * (1 - v) + Math.sin(Math.PI * v) * billow * 0.4 * (u > 0 ? 1 : 0);
      pos.push(x, y, z);
      uv.push(u, v);
    }
  const id = (i, j) => {
    let k = 0;
    for (let jj = 0; jj < j; jj++) k += n - jj + 1;
    return k + i;
  };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n - j; i++) {
      idx.push(id(i, j), id(i + 1, j), id(i, j + 1));
      if (i + 1 <= n - j - 1) idx.push(id(i + 1, j), id(i + 1, j + 1), id(i, j + 1));
    }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// A sailing raft, about 11 x 5 m (estimate for 30 toneles): balsa logs, longer in the middle
// ("like a hand", Zárate), cross-beams, a cane deck, two masts with cotton sails, cargo and stone anchors.
function raft(mats, { sails = true, cargo = true } = {}) {
  const g = new THREE.Group();
  const logs = [];
  const N = 9;
  for (let i = 0; i < N; i++) {
    const x = (i - (N - 1) / 2) * 0.56;
    const L = 11 - Math.abs(i - (N - 1) / 2) * 0.7;
    logs.push(at(cyl(0.27, 0.27, L, 9), x, 0, -0.4 + (11 - L) * 0.4, Math.PI / 2));
    // Pointed bow ends.
    logs.push(at(new THREE.ConeGeometry(0.27, 0.9, 9), x, 0, -0.4 + (11 - L) * 0.4 + L / 2 + 0.45, Math.PI / 2));
  }
  const logMesh = new THREE.Mesh(merge(logs), mats.log);
  logMesh.castShadow = logMesh.receiveShadow = true;
  g.add(logMesh);
  const beams = merge([-3.5, -1, 1.5, 4].map((z) => at(cyl(0.09, 0.09, 5.4, 6), 0, 0.3, z, 0, 0, Math.PI / 2)));
  const beamMesh = new THREE.Mesh(beams, mats.pole);
  beamMesh.castShadow = true;
  g.add(beamMesh);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 7.5).translate(0, 0.42, 0), mats.deck);
  deck.castShadow = deck.receiveShadow = true;
  g.add(deck);
  // Masts, yards and rigging.
  const mastH = 8;
  const masts = merge([
    at(cyl(0.08, 0.12, mastH, 7), -0.9, 0.4 + mastH / 2, 1.8, 0, 0, 0.06),
    at(cyl(0.08, 0.12, mastH, 7), 0.9, 0.4 + mastH / 2, 1.8, 0, 0, -0.06),
  ]);
  const mastMesh = new THREE.Mesh(masts, mats.pole);
  mastMesh.castShadow = true;
  g.add(mastMesh);
  g.userData.sailParts = [];
  if (sails) {
    // A single large triangular sail on the A-shaped pair of masts (estimate of the rig).
    const s = new THREE.Mesh(sailGeo(7.2, 6.2, 0.6), mats.sail);
    s.position.set(0, 1.1, 1.75);
    s.rotation.y = -Math.PI / 2;
    s.castShadow = true;
    g.add(s);
    g.userData.sailParts.push(s);
    const lines = merge([
      at(cyl(0.012, 0.012, 7.6, 3), 0, 4.6, -1.5, -0.45),
      at(cyl(0.012, 0.012, 6.2, 3), 0, 1.1, -1.35, Math.PI / 2),
      at(cyl(0.012, 0.012, 5, 3), -1.2, 5.6, 3.6, 0.5, 0, 0.2),
      at(cyl(0.012, 0.012, 5, 3), 1.2, 5.6, 3.6, 0.5, 0, -0.2),
    ]);
    const rig = new THREE.Mesh(lines, mats.rope);
    g.add(rig);
  }
  if (cargo) {
    const bundles = merge([
      at(new THREE.BoxGeometry(0.8, 0.5, 0.6), -1.2, 0.71, -1.6),
      at(new THREE.BoxGeometry(0.7, 0.45, 0.6), -0.3, 0.69, -2.4, 0, 0.2),
      at(new THREE.BoxGeometry(0.9, 0.55, 0.7), 1.0, 0.73, -1.9, 0, -0.1),
      at(new THREE.BoxGeometry(0.6, 0.4, 0.5), 0.4, 1.18, -2.0, 0, 0.4),
    ]);
    const b = new THREE.Mesh(bundles, mats.bundle);
    b.castShadow = true;
    g.add(b);
    const jars = merge([[-1.6, -0.2], [-1.4, 0.4], [1.5, 0.1], [1.6, -0.6]].map(([x, z]) => merge([at(sph(0.24, 9, 7), x, 0.68, z, 0, 0, 0, 1, 0.9, 1), at(cyl(0.1, 0.13, 0.14, 8), x, 0.95, z)])));
    const j = new THREE.Mesh(jars, mats.clay);
    j.castShadow = true;
    g.add(j);
    // Stone anchors "like barbers' grindstones" at the bow.
    const anchors = new THREE.Mesh(merge([at(cyl(0.35, 0.35, 0.12, 14), -0.6, 0.52, 3.3), at(cyl(0.33, 0.33, 0.12, 14), 0.3, 0.52, 3.4)]), mats.stone);
    anchors.castShadow = true;
    g.add(anchors);
  }
  return g;
}

// Ruiz's ship: a small sailing ship of the period (type and size not recorded; estimate ~20 m).
function ship(mats) {
  const g = new THREE.Group();
  const hullProf = [[0.001, -1.8], [0.6, -1.7], [0.95, -1], [1, 0.4], [0.97, 1.4], [0.001, 1.4]].map(([r, y]) => new THREE.Vector2(r, y));
  const hull = new THREE.Mesh(new THREE.LatheGeometry(hullProf, 24).scale(2.8, 1, 10), mats.hull);
  hull.castShadow = hull.receiveShadow = true;
  g.add(hull);
  const castle = new THREE.Mesh(merge([at(new THREE.BoxGeometry(4.4, 2, 4.5), 0, 2.2, -7), at(new THREE.BoxGeometry(3.2, 1.2, 2.6), 0, 1.9, 8)]), mats.hull);
  castle.castShadow = true;
  g.add(castle);
  const masts = merge([at(cyl(0.16, 0.22, 16, 8), 0, 9, 1), at(cyl(0.12, 0.16, 12, 8), 0, 7, 7), at(cyl(0.1, 0.13, 10, 8), 0, 7, -6.5), at(cyl(0.08, 0.1, 7, 6), 0, 3, 12, 1.2)]);
  const m = new THREE.Mesh(masts, mats.pole);
  m.castShadow = true;
  g.add(m);
  // Square sails on fore and main, a lateen on the mizzen.
  for (const [z, y, w, h] of [[1, 9, 9, 7], [7, 7.5, 6, 5]]) {
    const geo = new THREE.PlaneGeometry(w, h, 6, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, (1 - (p.getX(i) / (w / 2)) ** 2) * 0.8 * (1 - ((p.getY(i) / (h / 2)) ** 2) * 0.3));
    geo.computeVertexNormals();
    const s = new THREE.Mesh(geo, mats.sail);
    s.position.set(0, y, z + 0.4);
    s.castShadow = true;
    g.add(s);
  }
  const lat = new THREE.Mesh(sailGeo(6, 5, 0.4), mats.sail);
  lat.position.set(0, 3.2, -6.3);
  lat.rotation.y = Math.PI / 2;
  g.add(lat);
  return g;
}

export function balsaLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-balsa",
    lngLat: ORIGIN,
    minZoom: 12,
    build: lazy((site) => {
      const rand = rng(1526);
      const { sun, hemi } = addSun(site, { azimuth: 250, elevation: 35, color: 0xfff0d8, intensity: 2.5, range: 200 });
      hemi.intensity = 1.1;
      api.sun = sun;
      const sea = water(site, 7000, { level: 1.5, color: 0x3f8494, repeat: 260, speed: 0.004 });
      sea.material.roughness = 0.32;
      api.sea = sea;
      const mats = {
        log: new THREE.MeshStandardMaterial({ map: logTex(), roughness: 0.85 }),
        pole: new THREE.MeshStandardMaterial({ map: woodTex(41, "#7a5a38"), roughness: 0.8 }),
        deck: new THREE.MeshStandardMaterial({ map: thatchTex(42, 44, 55, [3, 5]), roughness: 1 }),
        sail: new THREE.MeshStandardMaterial({ map: sailTex(), roughness: 0.95, side: THREE.DoubleSide }),
        rope: new THREE.MeshStandardMaterial({ color: 0x6b5a40, roughness: 1 }),
        bundle: new THREE.MeshStandardMaterial({ map: weaveTex(43, 3), color: 0xd8c8a8, roughness: 1 }),
        clay: new THREE.MeshStandardMaterial({ map: clayTex(44, "#8e5634"), roughness: 0.85 }),
        stone: new THREE.MeshStandardMaterial({ map: woodTex(45, "#77736b"), roughness: 1 }),
        hull: new THREE.MeshStandardMaterial({ map: woodTex(46, "#5a4028", [4, 2]), roughness: 0.85 }),
      };

      // Rafts: three anchored over the shell beds, two sailing along the coast.
      api.rafts = [
        { g: raft(mats, { sails: false }), x: 60, z: 140, h: 0.4, v: 0 },
        { g: raft(mats, { sails: false }), x: 120, z: 70, h: -0.6, v: 0 },
        { g: raft(mats, { sails: false }), x: 10, z: 230, h: 1.2, v: 0 },
        { g: raft(mats), x: -80, z: -40, h: 0.3, v: 1.6 },
        { g: raft(mats), x: -260, z: -300, h: 0.25, v: 1.4 },
      ];
      for (const r of api.rafts) site.root.add(r.g);
      // Shells drying on deck: red-rimmed Spondylus.
      const shellGeo = merge([at(sph(0.08, 7, 5), 0, 0, 0, 0, 0, 0, 1, 0.45, 1)]);
      const shellMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
      // One instanced mesh per raft keeps them attached as the rafts bob.
      api.rafts.slice(0, 3).forEach((r, k) => {
        const s = new THREE.InstancedMesh(shellGeo, shellMat, 40);
        for (let i = 0; i < 40; i++) {
          s.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-1.2 + rand() * 2.4, 0.5, -1.4 + rand() * 2.6));
          s.setColorAt(i, new THREE.Color().setHSL(rand() * 0.04, 0.55 + rand() * 0.2, 0.32 + rand() * 0.15));
        }
        s.castShadow = true;
        r.g.add(s);
      });

      // Ruiz's ship.
      api.ship = { g: ship(mats), x: -260, z: 0 };
      site.root.add(api.ship.g);

      // People: crews on deck, divers in the water. Dress after the Manteño figurines and later
      // chroniclers is uncertain: cotton loincloths and shirts (estimate).
      const crew = new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "long", seed: 61 }), 60, { seed: 61, tint: cottonTint });
      const traders = new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "tunic", hair: "long", extras: ["earspools"], seed: 62 }), 12, { seed: 62, tint: cottonTint });
      const divers = new Crowd(site.root, personKind({ sex: "m", h: 1.6, garment: "loin", hair: "tied", seed: 63 }), 24, { seed: 63, tint: cottonTint });
      const spaniards = new Crowd(site.root, "spaniard", 14, { seed: 64, tint: (i, r) => new THREE.Color().setHSL(0.05 + r() * 0.08, 0.2 + r() * 0.3, 0.14 + r() * 0.18) });
      api.crowds = { crew, traders, divers, spaniards };
      const seaY = () => sea.position.y;
      // Bodies in the water show head and shoulders.
      divers.ground = () => seaY() - 1.35 + Math.sin((api.t ?? 0) * 1.3) * 0.1;
      for (const c of [crew, traders, divers, spaniards]) site.onUpdate((dt) => c.update(dt));
      api.t = 0;
      api.ready = true;

      const m4 = new THREE.Matrix4();
      const Y = new THREE.Vector3(0, 1, 0);
      site.onUpdate((dt) => {
        api.t += dt;
        const t = api.t;
        const wy = seaY();
        for (const [k, r] of api.rafts.entries()) {
          if (r.v) {
            r.x += Math.sin(r.h) * r.v * dt;
            r.z += Math.cos(r.h) * r.v * dt;
            if (Math.hypot(r.x, r.z) > 900) {
              r.x -= Math.sin(r.h) * 1400;
              r.z -= Math.cos(r.h) * 1400;
            }
          }
          r.g.position.set(r.x, wy - 0.12 + Math.sin(t * 1.1 + k) * 0.08, r.z);
          r.g.rotation.set(Math.sin(t * 0.9 + k) * 0.025, r.h, Math.sin(t * 0.7 + k * 2) * 0.035);
        }
        const s = api.ship;
        if (s.v) {
          s.x += Math.sin(s.h) * s.v * dt;
          s.z += Math.cos(s.h) * s.v * dt;
          const d = Math.hypot(s.tx - s.x, s.tz - s.z);
          if (d < 2) s.v = 0;
        }
        s.g.position.set(s.x, wy - 0.4 + Math.sin(t * 0.8) * 0.15, s.z);
        s.g.rotation.set(Math.sin(t * 0.6) * 0.02, s.h ?? 0, Math.sin(t * 0.5) * 0.03);
        // The jump: eleven of the crew leave the raft for the water.
        const J = api.jump;
        if (J && !J.done && t > J.at) {
          J.done = true;
          const big = api.rafts[3];
          for (let j = 0; j < 11; j++) {
            const seat = api.crewSeats[j];
            crew.visible[j] = 0;
            api.crewSeats[j] = null;
            const ca = Math.cos(big.h);
            const sa = Math.sin(big.h);
            const side = seat.x < 0 ? -1 : 1;
            const lx = side * 3;
            const sx = big.x + lx * ca + seat.z * sa;
            const sz = big.z - lx * sa + seat.z * ca;
            const a = big.h + side * (Math.PI / 2) + (Math.random() - 0.5) * 0.8;
            divers.visible[j] = 1;
            divers.place(j, sx, sz, a);
            divers.moveTo(j, sx + Math.sin(a) * 400, sz + Math.cos(a) * 400, 0.9, j * 0.3);
          }
        }
        // Keep crews on their decks.
        for (const [c, list] of [[crew, api.crewSeats], [traders, api.traderSeats], [spaniards, api.shipSeats]]) {
          if (!list) continue;
          list.forEach((seat, i) => {
            if (seat == null || c.moving[i]) return;
            const host = seat.ship ? api.ship : api.rafts[seat.raft];
            const ca = Math.cos(host.h ?? 0);
            const sa = Math.sin(host.h ?? 0);
            const x = host.x + seat.x * ca + seat.z * sa;
            const z = host.z - seat.x * sa + seat.z * ca;
            c.x[i] = c.tx[i] = x;
            c.z[i] = c.tz[i] = z;
            c.heading[i] = (host.h ?? 0) + seat.face;
          });
        }
      });
      crew.ground = () => seaY() + 0.36;
      traders.ground = () => seaY() + 0.36;
      spaniards.ground = () => seaY() + 1.3;
      setPhase(api.pending ?? "comercio");
      void m4;
      void Y;
    }),
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(11);
    const { crew, traders, divers, spaniards } = api.crowds;
    const R = api.rafts;
    api.crewSeats = [];
    api.traderSeats = [];
    api.shipSeats = [];
    crew.visible.fill(0);
    traders.visible.fill(0);
    divers.visible.fill(0);
    spaniards.visible.fill(0);
    const seat = (list, c, i, raft, x, z, face) => {
      list[i] = { raft, x, z, face };
      c.visible[i] = 1;
      c.moving[i] = 0;
    };

    api.jump = null;
    if (phase === "comercio") {
      // Anchored rafts over the shell beds: crews hauling up divers' catch; divers around them.
      R[3].x = -80; R[3].z = -40; R[3].h = 0.3; R[3].v = 1.6;
      R[4].x = -260; R[4].z = -300; R[4].h = 0.25; R[4].v = 1.4;
      R[3].g.visible = R[4].g.visible = true;
      R[0].g.visible = R[1].g.visible = R[2].g.visible = true;
      let i = 0;
      for (let k = 0; k < 5; k++) for (let j = 0; j < (k < 3 ? 5 : 6); j++) seat(api.crewSeats, crew, i++, k, (rand() - 0.5) * 3.4, -3 + rand() * 6, rand() * 6.3);
      for (let j = 0; j < 24; j++) {
        const r = R[j % 3];
        const a = rand() * Math.PI * 2;
        const d = 5 + rand() * 9;
        divers.visible[j] = 1;
        divers.place(j, r.x + Math.cos(a) * d, r.z + Math.sin(a) * d, a + Math.PI);
        divers.moveTo(j, r.x + Math.cos(a) * 3.5, r.z + Math.sin(a) * 3.5, 0.4, rand() * 20);
      }
      api.ship.g.visible = false;
      return;
    }

    // "ruiz": one big raft under sail with about 20 people; the Spanish ship closes on it, and 11 jump.
    for (const k of [0, 1, 2, 4]) R[k].g.visible = false;
    const big = R[3];
    big.g.visible = true;
    big.x = 0;
    big.z = 0;
    big.h = 0.2;
    big.v = 0.5;
    let i = 0;
    for (let j = 0; j < 14; j++) seat(api.crewSeats, crew, i++, 3, (rand() - 0.5) * 3.6, -3.2 + rand() * 6.4, rand() * 6.3);
    for (let j = 0; j < 6; j++) seat(api.traderSeats, traders, j, 3, (rand() - 0.5) * 3, -2.8 + rand() * 3, Math.PI + (rand() - 0.5));
    // The ship comes up from the west.
    const s = api.ship;
    s.g.visible = true;
    s.x = -120;
    s.z = 40;
    s.tx = -26;
    s.tz = 8;
    s.v = 3;
    s.h = Math.atan2(s.tx - s.x, s.tz - s.z);
    for (let j = 0; j < 14; j++) {
      api.shipSeats[j] = { ship: true, x: (rand() - 0.5) * 3.6, z: -6 + rand() * 12, face: Math.PI / 2 };
      spaniards.visible[j] = 1;
    }
    // Eleven of the twenty go into the water and swim off (Sámano-Xerez), as the ship comes close.
    api.jump = { at: api.t + 22, done: false };
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
