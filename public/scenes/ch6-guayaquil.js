// Guayaquil, July 1822: Bolívar takes the city (11 July), San Martín arrives on the schooner Macedonia
// (26 July), the two meet alone (26–27 July) and San Martín leaves during the ball (night of 27 July).
// The city burned in 1896; its 1822 layout is not reconstructed here street by street. The model shows
// what period descriptions agree on: wooden houses of two floors with portals below and balconies above,
// facing the river along the waterfront (the calle de la Orilla). Street grid, house sizes, colours, the
// wharf, the ships other than the Macedonia and the house of the meeting are estimates.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped } from "@scenes/engine";
import { Crowd, at, cyl, merge } from "@scenes/figures";
import {
  Town, townMaterials, Flags, flagTex, glows, soldierParts, riderParts, manParts, womanParts, hsl, pick, horseColor,
  civilianCoat, civilianTrousers, skirtColor, shawlColor, washColor, roofColor, woodTex,
  lazyBuild,
  keepRedraping,
  maxDrape,
} from "@scenes/ch6-common";

// La Rotonda, on the waterfront, which commemorates the meeting.
export const ORIGIN = [-79.8792, -2.1926];

// Frame along the river: u runs downstream (south-southwest), v toward the river (east-southeast).
const U = [-0.316, 0.949];
const V = [0.949, 0.316];
const xz = (u, v) => [u * U[0] + v * V[0], u * U[1] + v * V[1]];
const rotV = Math.atan2(V[0], V[1]); // local +z faces the river
const SHORE = 66; // v of the river bank (estimate, near today's malecón)
const FRONT = 52; // house fronts on the waterfront street
const SIZE = 2600;

// The house where the two met is disputed; the model uses the waterfront house at La Rotonda.
export const HOUSE = xz(0, FRONT - 7);
const WHARF = xz(0, SHORE);
const ANCHOR = xz(-30, 260); // Macedonia at anchor (estimate)

const groundTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(1822);
    const k = w / SIZE;
    const P = ([x, z]) => [(x + SIZE / 2) * k, (z + SIZE / 2) * k];
    // Low tropical ground: grass, mangrove and scrub behind the town.
    g.fillStyle = "#5f7442";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40000; i++) {
      g.fillStyle = `hsla(${80 + r() * 40}, ${25 + r() * 25}%, ${20 + r() * 20}%, ${0.3 + r() * 0.4})`;
      g.beginPath();
      g.arc(r() * w, r() * h, 2 + r() * 8, 0, Math.PI * 2);
      g.fill();
    }
    // Town streets: sand and mud.
    const poly = (pts, fill) => {
      g.beginPath();
      pts.map(P).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };
    poly([xz(-1150, -330), xz(950, -330), xz(950, SHORE + 5), xz(-1150, SHORE + 5)], "#a8977a");
    for (let i = 0; i < 40000; i++) {
      const [x, z] = xz(-1150 + r() * 2100, -330 + r() * 400);
      g.fillStyle = `rgba(${90 + r() * 50},${80 + r() * 40},${60 + r() * 30},${r() * 0.35})`;
      g.fillRect(...P([x, z]), 2, 2);
    }
    // Yards behind the houses.
    for (let bu = -1150; bu < 950; bu += 90)
      for (const top of [FRONT, FRONT - 90, FRONT - 180, FRONT - 270, FRONT - 360]) {
        poly([xz(bu + 8, top - 78 + 15), xz(bu + 82, top - 78 + 15), xz(bu + 82, top - 15), xz(bu + 8, top - 15)], r() < 0.5 ? "#6f7a4a" : "#7d7a55");
      }
    // The river: brown, silty water.
    poly([xz(-1400, SHORE), xz(1400, SHORE), xz(1400, 1400), xz(-1400, 1400)], "#6b5b40");
  });

const waterTex = () =>
  canvasTexture(512, 512, (g, w, h) => {
    const r = rng(5);
    g.fillStyle = "#6e5d42";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const y = r() * h;
      const grad = g.createLinearGradient(0, y - 20, 0, y + 20);
      grad.addColorStop(0, "rgba(150,135,105,0)");
      grad.addColorStop(0.5, `rgba(${140 + r() * 40},${125 + r() * 35},${95 + r() * 30},${0.15 + r() * 0.2})`);
      grad.addColorStop(1, "rgba(150,135,105,0)");
      g.fillStyle = grad;
      g.fillRect(0, y - 20, w, 40);
    }
    for (let i = 0; i < 5000; i++) {
      g.strokeStyle = r() < 0.5 ? `rgba(190,175,140,${r() * 0.35})` : `rgba(40,30,20,${r() * 0.25})`;
      g.lineWidth = 1 + r() * 2;
      const x = r() * w;
      const y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 10, y - 3, x + 20 + r() * 20, y);
      g.stroke();
    }
  }, { repeat: [8, 8] });

const sailTex = () =>
  canvasTexture(128, 128, (g, w, h) => {
    const r = rng(8);
    g.fillStyle = "#e4dccb";
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      g.fillStyle = "rgba(90,80,60,0.18)";
      g.fillRect(x, 0, 1.5, h);
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(80,70,50,${r() * 0.08})`;
      g.fillRect(r() * w, r() * h, 3, 3);
    }
  });

// Hull: a box pinched at the bow and stern, narrower at the keel.
function hullGeo(L, B, D) {
  const g = new THREE.BoxGeometry(B, D, L, 2, 2, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = Math.min(1, Math.max(-1, p.getZ(i) / (L / 2)));
    const y = Math.min(1, Math.max(0, (p.getY(i) + D / 2) / D));
    const taper = z > 0 ? 1 - Math.pow(z, 2.2) * 0.95 : 1 - Math.pow(-z, 3) * 0.6;
    const keel = 0.35 + 0.65 * Math.pow(y, 0.6);
    p.setX(i, p.getX(i) * taper * keel);
    p.setY(i, p.getY(i) + (Math.abs(z) > 0.6 ? (Math.abs(z) - 0.6) * D * 0.6 : 0));
  }
  g.computeVertexNormals();
  return g;
}

// A two-masted schooner (goleta) or a small brig, ~25–30 m. Fore-and-aft sails for the schooner.
function ship(kind, mats) {
  const g = new THREE.Group();
  const L = kind === "schooner" ? 26 : kind === "brig" ? 30 : 12;
  const B = L * 0.27;
  const D = L * 0.16;
  const hull = new THREE.Mesh(hullGeo(L, B, D), mats.hull);
  hull.position.y = D / 2 - D * 0.55;
  hull.castShadow = hull.receiveShadow = true;
  g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(B * 0.85, 0.1, L * 0.8), mats.deck);
  deck.position.y = D * 0.45;
  g.add(deck);
  if (kind === "launch") return g;
  const masts = kind === "schooner" ? [[L * 0.18, L * 0.95], [-L * 0.15, L * 1.0]] : [[L * 0.2, L * 1.0], [-L * 0.12, L * 1.05]];
  for (const [z, h] of masts) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, h, 6), mats.spar);
    m.position.set(0, D * 0.45 + h / 2, z);
    m.castShadow = true;
    g.add(m);
    if (kind === "schooner") {
      // Gaff sail behind each mast, set or furled.
      const s = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.28, h * 0.62, 6, 4), mats.sail);
      s.position.set(0, D * 0.45 + h * 0.42, z - L * 0.14);
      s.rotation.y = Math.PI / 2 + 0.25;
      s.castShadow = true;
      s.userData.sail = true;
      g.add(s);
    } else {
      for (const [y, w] of [[0.45, 1], [0.7, 0.8], [0.88, 0.6]]) {
        const s = new THREE.Mesh(new THREE.PlaneGeometry(B * 2.2 * w, h * 0.2, 4, 3), mats.sail);
        s.position.set(0, D * 0.45 + h * y, z + 0.3);
        s.castShadow = true;
        s.userData.sail = true;
        g.add(s);
      }
    }
  }
  // Bowsprit and standing rigging.
  const bs = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, L * 0.35, 5), mats.spar);
  bs.rotation.x = Math.PI / 2 - 0.25;
  bs.position.set(0, D * 0.7, L / 2 + L * 0.12);
  g.add(bs);
  const pts = [];
  for (const [z, h] of masts) {
    const top = [0, D * 0.45 + h, z];
    pts.push(...top, 0, D * 0.5, L / 2 + L * 0.27, ...top, B / 2, D * 0.5, z - 1.5, ...top, -B / 2, D * 0.5, z - 1.5, ...top, 0, D * 0.5, -L / 2);
  }
  const rig = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: 0x2a2018 }));
  g.add(rig);
  return g;
}

// A Guayaquil house: ground floor set back behind a portal of wooden posts, upper floor over the
// street with a balcony, tile hip roof (estimate).
function gyeHouse(town, r, { u, v, w, d, back = false }) {
  const [x, z] = xz(u, v);
  const rot = back ? rotV + Math.PI : rotV;
  const lot = town.lot(x, z, w / 2, d / 2 + 1, rot);
  const P = (lx, lz) => [x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot)];
  const col = r() < 0.6 ? washColor(r) : pick(r, [[0.85, 0.9, 0.95], [0.95, 0.88, 0.7], [0.8, 0.9, 0.82]]);
  const portal = 3;
  const [gx, gz] = P(0, -portal / 2);
  town.box("boards", lot, { x: gx, z: gz, w, d: d - portal, h: 3.6, rot, uU: 3.5, uV: 3.6, color: col });
  town.box("boards", lot, { x, z, w, d, y0: 3.6, h: 7.4, rot, uU: 3.5, uV: 3.8, vOff: 3.6, color: col });
  const n = Math.max(2, Math.round(w / 3.2));
  for (let i = 0; i <= n; i++) {
    const [px, pz] = P(-w / 2 + 0.2 + (i / n) * (w - 0.4), d / 2 - 0.2);
    town.box("wood", lot, { x: px, z: pz, w: 0.28, d: 0.28, y0: -1, h: 3.6, rot, uU: 1, uV: 1 });
  }
  // Balcony across the front.
  const [bx, bz] = P(0, d / 2 + 0.5);
  town.box("wood", lot, { x: bx, z: bz, w, d: 1.0, y0: 3.55, h: 3.75, rot, uU: 1, uV: 1 });
  town.box("rail", lot, { x: P(0, d / 2 + 0.98)[0], z: P(0, d / 2 + 0.98)[1], w, d: 0.04, y0: 3.75, h: 4.75, rot, uU: 1.2, uV: 1, vOff: 3.75 });
  town.hipRoof("roof", lot, { x: P(0, 0.5)[0], z: P(0, 0.5)[1], w, d: d + 1, h: 7.4, rot, pitch: 0.42 + r() * 0.1, o: 0.9, color: roofColor(r) });
  return lot;
}

// Blocks run along the river: each has a row of houses facing the river and one facing inland.
const BLOCK_TOPS = [FRONT, FRONT - 90, FRONT - 180, FRONT - 270, FRONT - 360];
const BLOCK_DEPTH = 78;

function buildTown(town, r) {
  for (let bu = -1150; bu < 950; bu += 90) {
    for (const [k, top] of BLOCK_TOPS.entries()) {
      if (k >= 3 && (bu < -700 || bu > 600)) continue; // the town thins out inland (estimate)
      for (const facing of [1, -1]) {
        if (k === 4 && facing < 0) continue;
        let t = bu + 6;
        while (t < bu + 84) {
          const w = Math.min(bu + 84 - t, 7 + r() * 8);
          if (w < 5) break;
          const d = 13 + r() * 3;
          const atRotonda = k === 0 && facing > 0 && Math.abs(t + w / 2) < 14;
          if (!atRotonda && r() > (k >= 3 ? 0.25 : 0.06))
            gyeHouse(town, r, { u: t + w / 2, v: facing > 0 ? top - d / 2 : top - BLOCK_DEPTH + d / 2, w: w - 0.15, d, back: facing < 0 });
          t += w;
        }
      }
    }
  }
  // The meeting house: a larger house on the waterfront (estimate).
  gyeHouse(town, r, { u: 0, v: FRONT - 8, w: 24, d: 16 });
}

export function guayaquilLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch6-guayaquil",
    lngLat: ORIGIN,
    minZoom: 13,
    build: (s) => lazyBuild(s, (site) => {
      const { sun, hemi } = addSun(site, { azimuth: 80, elevation: 35, color: 0xfff0d8, intensity: 2.2, range: 480 });
      hemi.intensity = 1.2;
      api.sun = sun;
      api.hemi = hemi;
      const ground = drapedGround(site, SIZE, groundTex(), { segments: 200, lift: 1.8 });
      const groundDrape = maxDrape(site, ground, SIZE / 200, 1.8);
      const mats = townMaterials();
      const town = new Town();
      buildTown(town, rng(22));
      // Wharf: plank deck on piles from the bank into the river.
      const wl = town.lot(WHARF[0], WHARF[1], 2, 2, rotV);
      for (let k = 0; k < 7; k++) {
        const [px, pz] = xz(0, SHORE - 4 + k * 6);
        town.box("wood", wl, { x: px, z: pz, w: 0.4, d: 0.4, y0: -6, h: 1.0, rot: rotV, uU: 1, uV: 1 });
        town.box("wood", wl, { x: px + V[0] * 0 + U[0] * 3.5, z: pz + U[1] * 3.5, w: 0.4, d: 0.4, y0: -6, h: 1.0, rot: rotV, uU: 1, uV: 1 });
      }
      const [dx, dz] = xz(1.75, SHORE + 15);
      town.box("wood", wl, { x: dx, z: dz, w: 4.5, d: 40, y0: 0.9, h: 1.2, rot: rotV, uU: 1, uV: 1 });
      town.finish(site.root, mats);

      // River surface.
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(2600, 1400).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: waterTex(), roughness: 0.35, metalness: 0.15, transparent: true, opacity: 0.93 }),
      );
      const [wx, wz] = xz(0, SHORE + 700);
      water.position.set(wx, 0, wz);
      water.rotation.y = Math.atan2(-U[1], U[0]);
      water.receiveShadow = true;
      site.root.add(water);
      site.onUpdate((dt) => {
        water.material.map.offset.x += dt * 0.004;
        water.material.map.offset.y += dt * 0.002;
      });

      // Ships.
      const sm = {
        hull: new THREE.MeshStandardMaterial({ map: woodTex(31, "#3b2b1f"), roughness: 0.8 }),
        deck: new THREE.MeshStandardMaterial({ map: woodTex(32, "#8a7356"), roughness: 0.9 }),
        spar: new THREE.MeshStandardMaterial({ map: woodTex(33, "#5a4632"), roughness: 0.8 }),
        sail: new THREE.MeshStandardMaterial({ map: sailTex(), side: THREE.DoubleSide, roughness: 0.95 }),
      };
      const fleet = [];
      const addShip = (kind, u, v, head) => {
        const s = ship(kind, sm);
        const [x, z] = xz(u, v);
        s.position.set(x, 0, z);
        s.rotation.y = head;
        site.root.add(s);
        fleet.push(s);
        return s;
      };
      // Other vessels in the river (estimate): a brig, schooners and small boats.
      addShip("brig", -260, 230, 0.2);
      addShip("schooner", 180, 210, 2.6);
      addShip("schooner", 420, 300, 0.4);
      addShip("brig", -520, 330, 2.9);
      addShip("launch", -150, 120, 1.2);
      addShip("launch", 200, 110, 2.0);
      api.macedonia = addShip("schooner", ...ANCHOR, rotV + Math.PI / 2 + 0.3);
      api.launch = addShip("launch", 0, SHORE + 40, rotV);
      api.fleet = fleet;
      api.waterY = 0;

      const g3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.8;
      const mk = (parts, n, opts, ground = g3) => {
        const c = new Crowd(site.root, parts, n, opts);
        c.ground = ground;
        site.onUpdate((dt) => c.update(dt));
        return c;
      };
      const gentry = mk(manParts(), 220, { seed: 11, tint: (i, r) => (r() < 0.5 ? hsl(0.1, 0.1, 0.85) : civilianCoat(i, r)), tint2: (i, r) => hsl(0.1, 0.1, 0.8 + r() * 0.15) });
      const people = mk(manParts({ poncho: false }), 500, { seed: 12, tint: (i, r) => hsl(0.1, 0.1, 0.75 + r() * 0.2), tint2: civilianTrousers });
      const women = mk(womanParts(), 500, { seed: 13, tint: skirtColor, tint2: shawlColor });
      const blue = (i, r) => hsl(0.62, 0.45, 0.16 + r() * 0.06);
      const white = (i, r) => hsl(0.1, 0.1, 0.78 + r() * 0.12);
      const infantry = mk(soldierParts(), 660, { seed: 14, tint: blue, tint2: white });
      const staff = mk(riderParts({ hat: "bicorne" }), 16, { seed: 15, tint: horseColor, tint2: blue, gait: 9 });
      // Officers on foot (bicorne): Bolívar's and San Martín's aides.
      const aides = mk(soldierParts({ hat: "bicorne" }).filter((p, k) => k !== 4 && k !== 5), 30, { seed: 16, tint: blue, tint2: white });
      // People in the launch, seated on the thwarts.
      const boatmen = mk(manParts(), 8, { seed: 17, tint: (i, r) => hsl(0.1, 0.1, 0.8), tint2: civilianTrousers }, () => api.waterY);
      api.crowds = { gentry, people, women, infantry, staff, aides, boatmen };
      const flags = new Flags(site, site.root);
      api.flags = flags;
      flags.add(flagTex("colombia"), { follow: [infantry, 1], pole: 3.4 });
      flags.add(flagTex("colombia"), { follow: [infantry, 330], pole: 3.4 });

      // Lit windows of the house of the ball, and lanterns along the waterfront (night).
      const lit = [];
      for (let k = -5; k <= 5; k++) lit.push([...xz(k * 2.2, FRONT + 0.8), 5.3, 2.2]);
      for (let k = -8; k <= 8; k++) lit.push([...xz(k * 30, FRONT + 4), 2.6, 4]);
      api.glow = glows(site, site.root, lit);

      let t = 0;
      site.onUpdate((dt) => {
        t += dt;
        // Boats bob; the launch moves on its course.
        for (const s of fleet) s.position.y = api.waterY + Math.sin(t * 0.8 + s.position.x) * 0.08;
        const L = api.launchCourse;
        if (L) {
          L.t = Math.min(1, L.t + dt / L.dur);
          const x = L.a[0] + (L.b[0] - L.a[0]) * L.t;
          const z = L.a[1] + (L.b[1] - L.a[1]) * L.t;
          api.launch.position.x = x;
          api.launch.position.z = z;
          api.launch.rotation.y = Math.atan2(L.b[0] - L.a[0], L.b[1] - L.a[1]);
          for (let i = 0; i < boatmen.count; i++) {
            const off = (i - boatmen.count / 2) * 1.2;
            boatmen.place(i, x + Math.sin(api.launch.rotation.y) * off, z + Math.cos(api.launch.rotation.y) * off, api.launch.rotation.y);
          }
        }
        const M = api.sail;
        if (M) {
          M.t += dt;
          const d = Math.max(0, Math.min(M.t * 2.5, 900));
          api.macedonia.position.x = ANCHOR[0] + U[0] * d;
          api.macedonia.position.z = ANCHOR[1] + U[1] * d;
          api.macedonia.rotation.y = Math.atan2(U[0], U[1]);
        }
      });

      const drapeAll = () => {
        const ok = groundDrape();
        const wy = site.groundAt(...xz(0, SHORE + 300));
        if (wy != null) {
          api.waterY = wy + 1.0;
          water.position.y = api.waterY;
        }
        return town.seat(site, 1.4) && ok;
      };
      keepDraped(site, drapeAll);
      keepRedraping(site, drapeAll);
      api.ready = true;
      setPhase(api.pending ?? "bolivar");
    }),
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(3);
    const { gentry, people, women, infantry, staff, aides, boatmen } = api.crowds;
    for (const c of Object.values(api.crowds)) {
      c.visible.fill(0);
      c.moving.fill(0);
    }
    const night = phase === "depart";
    api.sun.intensity = night ? 0.45 : 2.2;
    api.sun.color.set(night ? 0x7080b0 : 0xfff0d8);
    api.hemi.intensity = night ? 0.6 : 1.2;
    api.glow.visible = night;
    api.flags.group.visible = phase === "bolivar" || phase === "sanmartin";
    api.launchCourse = null;
    api.sail = null;
    api.macedonia.visible = phase !== "bolivar";
    api.macedonia.position.set(ANCHOR[0], api.waterY, ANCHOR[1]);
    api.macedonia.rotation.y = rotV + Math.PI / 2 + 0.3;
    // Bystanders along the waterfront street, facing the river or the street.
    const street = (c, n, u0, u1, v0, v1, face) => {
      for (let i = 0; i < n; i++) {
        const [x, z] = xz(u0 + rand() * (u1 - u0), v0 + rand() * (v1 - v0));
        c.visible[i] = 1;
        c.place(i, x, z, face + (rand() - 0.5) * 1.2);
      }
    };
    if (phase === "bolivar") {
      street(people, 420, -500, 400, FRONT + 1, FRONT + 4, rotV);
      street(women, 420, -500, 400, FRONT + 1, FRONT + 4, rotV);
      street(gentry, 150, -500, 400, FRONT - 1, FRONT + 3, rotV);
      // Colombian infantry marching down the waterfront from the north (route and order: estimate).
      for (let i = 0; i < infantry.count; i++) {
        const row = Math.floor(i / 4);
        const col = (i % 4) - 1.5;
        const [x, z] = xz(-80 - row * 1.4, FRONT + 9 + col * 1.1);
        infantry.visible[i] = 1;
        infantry.place(i, x, z, Math.atan2(U[0], U[1]));
        const [tx, tz] = xz(300 - row * 1.4, FRONT + 9 + col * 1.1);
        infantry.moveTo(i, tx, tz, 1.3, 0);
      }
      for (let i = 0; i < staff.count; i++) {
        const [x, z] = xz(-40 - (i >> 1) * 3.2, FRONT + 9 + (i % 2) * 1.6 - 0.8);
        staff.visible[i] = 1;
        staff.place(i, x, z, Math.atan2(U[0], U[1]));
        const [tx, tz] = xz(340 - (i >> 1) * 3.2, FRONT + 9 + (i % 2) * 1.6 - 0.8);
        staff.moveTo(i, tx, tz, 1.3, 0);
      }
    } else if (phase === "sanmartin" || phase === "interview") {
      if (phase === "sanmartin") {
        street(people, 350, -150, 150, FRONT + 1, SHORE - 1, rotV);
        street(women, 350, -150, 150, FRONT + 1, SHORE - 1, rotV);
        street(gentry, 120, -60, 60, FRONT + 2, SHORE - 1, rotV);
        // Guard of honour lining the wharf (estimate).
        for (let i = 0; i < 80; i++) {
          const side = i % 2 ? 1 : -1;
          const [x, z] = xz(1.75 + side * 3.2, SHORE - 6 + (i >> 1) * 1.1);
          infantry.visible[i] = 1;
          infantry.place(i, x, z, rotV + (side > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI);
        }
        api.launchCourse = { a: xz(-25, 240), b: xz(1.75, SHORE + 36), t: 0, dur: 50 };
        boatmen.visible.fill(1);
        for (let i = 0; i < 12; i++) {
          const [x, z] = xz(-6 + i * 1.1, SHORE + 2);
          aides.visible[i] = 1;
          aides.place(i, x, z, rotV);
        }
      } else {
        // The meeting: doors shut, sentries at the door, aides waiting in the portal.
        for (let i = 0; i < 4; i++) {
          const [x, z] = xz(-4 + (i % 2) * 8 + (i > 1 ? 1 : 0), FRONT + 0.6);
          infantry.visible[i] = 1;
          infantry.place(i, x, z, rotV);
        }
        for (let i = 0; i < 14; i++) {
          const [x, z] = xz(-10 + i * 1.5 + (rand() - 0.5), FRONT - 1.2 + (rand() - 0.5));
          aides.visible[i] = 1;
          aides.place(i, x, z, rotV + (rand() - 0.5) * 2);
        }
        street(people, 40, -60, 60, FRONT + 6, SHORE - 2, rotV + Math.PI);
        street(women, 40, -60, 60, FRONT + 6, SHORE - 2, rotV + Math.PI);
      }
    } else if (phase === "depart") {
      // Night of 27 July: the ball in the lit house; San Martín's launch rows back to the Macedonia.
      street(gentry, 30, -12, 12, FRONT + 1, FRONT + 5, rotV + Math.PI);
      for (let i = 0; i < 4; i++) {
        const [x, z] = xz(-4 + (i % 2) * 8, FRONT + 0.6);
        infantry.visible[i] = 1;
        infantry.place(i, x, z, rotV);
      }
      boatmen.visible.fill(1);
      api.launchCourse = { a: xz(1.75, SHORE + 36), b: xz(-25, 245), t: 0, dur: 60 };
      api.sail = { t: -40 };
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
