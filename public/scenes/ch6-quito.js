// Quito, 1822 and 1830: Bolívar's entry (16 June 1822), the night of the ball, and the assembly of
// 13 May 1830 at the University. The colonial grid follows today's streets (bearing about 40°);
// house heights, colours and balconies are estimates. Only the Plaza Grande, the Cathedral, the
// Jesuit block (La Compañía and the University, today the Centro Cultural Metropolitano) and
// San Francisco are placed where they stand today.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import {
  Town, townMaterials, house, church, arcade, Flags, flagTex, glows, onGround,
  soldierParts, riderParts, manParts, womanParts, hsl, pick, horseColor,
  civilianCoat, civilianTrousers, ponchoColor, skirtColor, shawlColor,
  lazyBuild,
  keepRedraping,
  maxDrape,
} from "@scenes/ch6-common";

// Plaza Grande (Plaza de la Independencia), near its center.
export const ORIGIN = [-78.5124, -0.2201];

// Grid axes. A runs toward bearing 130° (across García Moreno / Venezuela), B toward bearing 40°
// (across Espejo / Chile). Street centerlines measured from OpenStreetMap near the plaza.
const AX = [0.766, 0.643];
const BX = [0.643, -0.766];
export const xz = (a, b) => [a * AX[0] + b * BX[0], a * AX[1] + b * BX[1]];
const A0 = -26; // García Moreno
const PA = 100;
const B0 = -15; // Espejo
const PB = 80;
const ST = 9; // street width (estimate)
const rotA = Math.atan2(AX[0], AX[1]); // local +z toward +A
const rotB = Math.atan2(BX[0], BX[1]); // local +z toward +B
const SIZE = 2400;

// Blocks inside the 1822 city (an estimate of its extent: about 1.6 km north-south, 1 km east-west).
const inCity = (a, b) => {
  const [x, z] = xz(a, b);
  return (x / 560) ** 2 + ((z - 60) / 820) ** 2 < 1;
};
const SPECIAL = {
  "0,0": "plaza",
  "0,-1": "cathedral",
  "-1,0": "palace",
  "0,1": "bishop",
  "1,0": "cabildo",
  "-1,-1": "jesuits",
  "-3,-3": "sfplaza",
  "-4,-3": "sanfrancisco",
};
const blockRange = (i, j) => [A0 + i * PA + ST / 2, A0 + (i + 1) * PA - ST / 2, B0 + j * PB + ST / 2, B0 + (j + 1) * PB - ST / 2];

// Plaza center and other points the story uses, in local meters.
export const PLAZA = xz(A0 + PA / 2, B0 + PB / 2);
export const UNIVERSITY_DOOR = xz(A0 - ST / 2 - 1, B0 - ST / 2 - 6);
// Bolívar came from Pasto, to the north. Which street he took is not recorded: the model uses the
// street along the east side of the plaza (today Venezuela).
const ENTRY = [xz(A0 + PA, B0 + PB * 5), xz(A0 + PA, B0 + PB), xz(A0 + PA - 20, B0 + PB / 2)];
// Close view of Bolívar at the head of the column ("bolivar" phase): where he stops, 15 m before the
// plaza corner, and the camera bearing that looks back up the street at him.
const ENTRY_U = [-BX[0], -BX[1]];
export const BOLIVAR_AT = [ENTRY[1][0] - ENTRY_U[0] * 15, ENTRY[1][1] - ENTRY_U[1] * 15];
export const BOLIVAR_BEARING = (Math.atan2(-ENTRY_U[0], ENTRY_U[1]) * 180) / Math.PI;

const groundTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(1822);
    const k = w / SIZE;
    const P = (x, z) => [(x + SIZE / 2) * k, (z + SIZE / 2) * k];
    // Farmland (chacras) and pasture around the city.
    g.fillStyle = "#6f7a4c";
    g.fillRect(0, 0, w, h);
    const pal = ["#76804e", "#828a58", "#69743f", "#8f8a5c", "#7c8a50", "#9a8d68", "#5f6c3c"];
    for (let i = 0; i < 2600; i++) {
      g.save();
      g.translate(r() * w, r() * h);
      g.rotate(0.7 + (r() - 0.5) * 0.4);
      g.fillStyle = pick(r, pal);
      g.globalAlpha = 0.8;
      g.fillRect(-15 - r() * 30, -10 - r() * 15, 30 + r() * 60, 20 + r() * 30);
      g.restore();
    }
    g.globalAlpha = 1;
    // Streets: packed earth and cobbles over the whole city area.
    g.save();
    g.beginPath();
    g.ellipse(...P(0, 60), 600 * k, 860 * k, 0, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = "#8b8170";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60000; i++) {
      g.fillStyle = `rgba(${60 + r() * 60},${55 + r() * 50},${45 + r() * 40},${r() * 0.35})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    // Blocks: courtyards, orchards and gardens inside.
    for (let i = -7; i <= 7; i++)
      for (let j = -10; j <= 12; j++) {
        const [a0, a1, b0, b1] = blockRange(i, j);
        const key = `${i},${j}`;
        const poly = [xz(a0, b0), xz(a1, b0), xz(a1, b1), xz(a0, b1)].map(([x, z]) => P(x, z));
        g.beginPath();
        poly.forEach((p, n) => (n ? g.lineTo(...p) : g.moveTo(...p)));
        g.closePath();
        if (SPECIAL[key] === "plaza" || SPECIAL[key] === "sfplaza") {
          g.fillStyle = "#a39580";
          g.fill();
          for (let n = 0; n < 900; n++) {
            const [x, z] = xz(a0 + r() * (a1 - a0), b0 + r() * (b1 - b0));
            g.fillStyle = `rgba(80,70,55,${r() * 0.3})`;
            g.fillRect(...P(x, z), 2, 2);
          }
          continue;
        }
        g.fillStyle = r() < 0.5 ? "#6e7146" : "#7b7552";
        g.fill();
        for (let n = 0; n < 30; n++) {
          const [x, z] = xz(a0 + 18 + r() * (a1 - a0 - 36), b0 + 18 + r() * (b1 - b0 - 36));
          g.fillStyle = `rgba(${40 + r() * 30},${70 + r() * 40},${30 + r() * 20},0.7)`;
          g.beginPath();
          g.arc(...P(x, z), 2 + r() * 4, 0, Math.PI * 2);
          g.fill();
        }
      }
    g.restore();
    // Roads out of town: north toward Pasto, south toward Latacunga (approximate).
    g.strokeStyle = "rgba(140,125,100,0.95)";
    g.lineWidth = 8 * k;
    g.beginPath();
    g.moveTo(...P(...ENTRY[0]));
    g.lineTo(...P(ENTRY[0][0] + 250, ENTRY[0][1] - 500));
    g.stroke();
    g.beginPath();
    const s0 = xz(A0, B0 - PB * 9);
    g.moveTo(...P(...s0));
    g.lineTo(...P(s0[0] - 120, s0[1] + 500));
    g.stroke();
  });

function buildCity(town, r) {
  for (let i = -7; i <= 7; i++)
    for (let j = -10; j <= 12; j++) {
      const [a0, a1, b0, b1] = blockRange(i, j);
      const ca = (a0 + a1) / 2;
      const cb = (b0 + b1) / 2;
      if (!inCity(ca, cb)) continue;
      const key = `${i},${j}`;
      const sp = SPECIAL[key];
      if (sp === "plaza" || sp === "sfplaza") continue;
      const [cx, cz] = xz(ca, cb);
      const near = Math.hypot(cx - PLAZA[0], cz - PLAZA[1]);
      const p2 = near < 260 ? 0.6 : near < 450 ? 0.3 : 0.1;
      const skip = new Set();
      if (sp === "cathedral") {
        // Long nave along the plaza side, tower at the west corner (estimate of the 1822 form).
        const [x, z] = xz(ca, b1 - 14);
        church(town, { x, z, rot: rotA + Math.PI, len: 82, wid: 22, h: 15, towers: 1, dome: true });
        skip.add("top");
      }
      if (sp === "palace") {
        const [x, z] = xz(a1 - 10, cb);
        arcade(town, { x, z, rot: rotA, len: b1 - b0 - 2, dep: 14 });
        skip.add("right");
      }
      if (sp === "bishop") {
        const [x, z] = xz(ca, b0 + 10);
        arcade(town, { x, z, rot: rotB + Math.PI, len: a1 - a0 - 2, dep: 14 });
        skip.add("bottom");
      }
      if (sp === "cabildo") {
        const [x, z] = xz(a0 + 10, cb);
        arcade(town, { x, z, rot: rotA + Math.PI, len: b1 - b0 - 2, dep: 14, arches: false });
        skip.add("left");
      }
      if (sp === "jesuits") {
        // La Compañía on García Moreno, the University (old Jesuit college) at the corner with Espejo.
        const [x, z] = xz(a1 - 34, b0 + 20);
        church(town, { x, z, rot: rotA, len: 58, wid: 20, h: 16, towers: 0, dome: true });
        const [ux, uz] = xz(a1 - 30, b1 - 9);
        arcade(town, { x: ux, z: uz, rot: rotB, len: 58, dep: 12, arches: false, h: 9 });
        const [vx, vz] = xz(a1 - 7, b1 - 25);
        arcade(town, { x: vx, z: vz, rot: rotA, len: 26, dep: 12, arches: false, h: 9 });
        skip.add("right").add("top");
      }
      if (sp === "sanfrancisco") {
        const [x, z] = xz(a1 - 40, cb + 8);
        church(town, { x, z, rot: rotA, len: 70, wid: 22, h: 17, towers: 2 });
        // Convent behind (estimate).
        const [kx, kz] = xz(a0 + 22, cb);
        arcade(town, { x: kx, z: kz, rot: rotA, len: 60, dep: 30, arches: false, h: 9 });
        skip.add("right");
      }
      // Perimeter of houses facing the four streets.
      const sides = [
        ["bottom", (t) => xz(t, b0), rotB + Math.PI, a0, a1],
        ["top", (t) => xz(t, b1), rotB, a0, a1],
        ["left", (t) => xz(a0, t), rotA + Math.PI, b0, b1],
        ["right", (t) => xz(a1, t), rotA, b0, b1],
      ];
      for (const [name, at, rot, t0, t1] of sides) {
        if (skip.has(name)) continue;
        if (r() < 0.04) continue; // the odd open lot or garden wall
        const vertical = name === "left" || name === "right";
        const dep = 12 + r() * 4;
        let t = t0 + (vertical ? dep : 0);
        const end = t1 - (vertical ? dep : 0);
        while (t < end - 5) {
          const wid = Math.min(end - t, 9 + r() * 9);
          const [ex, ez] = at(t + wid / 2);
          // Move inward by half the depth.
          const nx = Math.sin(rot);
          const nz = Math.cos(rot);
          const two = r() < p2;
          house(town, r, { x: ex - nx * (dep / 2), z: ez - nz * (dep / 2), w: wid - 0.2, d: dep, rot, storeys: two ? 2 : 1, balcony: two && r() < 0.6 });
          t += wid;
        }
      }
    }
}

export function quitoLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch6-quito",
    lngLat: ORIGIN,
    minZoom: 13,
    build: (s) => lazyBuild(s, (site) => {
      const { sun, hemi } = addSun(site, { azimuth: 75, elevation: 38, color: 0xfff1dc, intensity: 2.4, range: 520 });
      hemi.intensity = 1.1;
      api.sun = sun;
      api.hemi = hemi;
      const ground = drapedGround(site, SIZE, groundTex(), { segments: 240, lift: 1.8 });
      const groundDrape = maxDrape(site, ground, SIZE / 240, 1.8);
      const town = new Town();
      buildCity(town, rng(16));
      town.finish(site.root, townMaterials());
      api.town = town;

      const g3 = onGround(site, 1.8);
      const mk = (parts, n, opts) => {
        const c = new Crowd(site.root, parts, n, opts);
        c.ground = g3;
        site.onUpdate((dt) => c.update(dt));
        return c;
      };
      // Townspeople: frock coats for the well-off, ponchos and felt hats for most men, shawls for women.
      const gentry = mk(manParts(), 260, { seed: 1, tint: civilianCoat, tint2: civilianTrousers });
      const ponchos = mk(manParts({ poncho: true }), 700, { seed: 2, tint: ponchoColor, tint2: (i, r) => hsl(0.1, 0.12, 0.75 + r() * 0.15) });
      const women = mk(womanParts(), 800, { seed: 3, tint: skirtColor, tint2: shawlColor });
      // Bolívar's column. Patriot uniforms: dark blue coats, white or light trousers (estimate).
      const blue = (i, r) => hsl(0.62, 0.45, 0.16 + r() * 0.06);
      const white = (i, r) => hsl(0.1, 0.1, 0.78 + r() * 0.12);
      const staff = mk(riderParts({ hat: "bicorne", sabre: true }), 24, { seed: 4, tint: horseColor, tint2: blue, gait: 9 });
      // Bolívar ahead of his staff. O'Leary (Detached Recollections, via Boulton 1982): dark, rough
      // skin; thick eyebrows, dark eyes; black curly hair, greying from 1822; sideburns and moustache
      // lighter than the hair. Horse, coat and hat that day: estimate.
      const bolivar = mk(riderParts({ hat: "bicorne", sabre: true, beards: ["mutton"], hair: () => hsl(0.07, 0.18, 0.11) }), 1, {
        seed: 12,
        tint: () => hsl(0.07, 0.5, 0.16),
        tint2: () => hsl(0.62, 0.5, 0.15),
        skin: () => hsl(0.065, 0.4, 0.33),
        gait: 9,
      });
      const lancers = mk(riderParts({ hat: "shako", lance: true }), 90, { seed: 5, tint: horseColor, tint2: (i, r) => hsl(0.0, 0.5, 0.25 + r() * 0.05), gait: 9 });
      const infantry = mk(soldierParts(), 420, { seed: 6, tint: blue, tint2: white });
      api.crowds = { gentry, ponchos, women, staff, lancers, infantry, bolivar };

      const flags = new Flags(site, site.root);
      const col = flagTex("colombia");
      api.flags = flags;
      api.bearers = [flags.add(col, { follow: [infantry, 1], pole: 3.4 }), flags.add(col, { follow: [infantry, 210], pole: 3.4 }), flags.add(col, { follow: [lancers, 2], pole: 3.8, y: 1.0 })];

      // Night: lamps and lit windows around the plaza (the house of the ball is not known; see fuentes).
      const lamps = [];
      for (let k = 0; k < 4; k++)
        for (let t = 0.1; t < 1; t += 0.2) {
          const a = [A0 + ST, A0 + PA - ST][k % 2];
          const b = [B0 + ST, B0 + PB - ST][(k / 2) | 0];
          lamps.push(k < 2 ? [...xz(a, B0 + t * PB), 3.5, 5] : [...xz(A0 + t * PA, b), 3.5, 5]);
        }
      api.glow = glows(site, site.root, lamps, { size: 6 });

      const drapeAll = () => {
        const ok = groundDrape();
        return town.seat(site, 1.6) && ok;
      };
      keepDraped(site, drapeAll);
      keepRedraping(site, drapeAll);
      api.ready = true;
      setPhase(api.pending ?? "entry");
    }),
  });

  // People lining a street from p to q, facing it (both sides), and the plaza edges.
  function line(c, rand, from, count, pts, gap = 4.6) {
    const n = pts.length - 1;
    for (let i = 0; i < count; i++) {
      const seg = (rand() * n) | 0;
      const [p, q] = [pts[seg], pts[seg + 1]];
      const t = rand();
      const dx = q[0] - p[0];
      const dz = q[1] - p[1];
      const L = Math.hypot(dx, dz);
      const side = rand() < 0.5 ? 1 : -1;
      const off = side * (gap + rand() * 1.6);
      const x = p[0] + dx * t + (-dz / L) * off;
      const z = p[1] + dz * t + (dx / L) * off;
      c.place(from + i, x, z, Math.atan2(dz / L * side, -dx / L * side) + (rand() - 0.5) * 0.8);
      c.visible[from + i] = 1;
    }
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(7);
    const { gentry, ponchos, women, staff, lancers, infantry, bolivar } = api.crowds;
    const all = Object.values(api.crowds);
    for (const c of all) {
      c.visible.fill(0);
      c.fallen.fill(0);
      for (let i = 0; i < c.count; i++) c.moving[i] = 0;
    }
    api.glow.visible = phase === "ball";
    api.flags.group.visible = phase === "entry" || phase === "bolivar";
    api.sun.intensity = phase === "ball" ? 0.45 : 2.4;
    api.sun.color.set(phase === "ball" ? 0x8090c0 : 0xfff1dc);
    api.hemi.intensity = phase === "ball" ? 0.6 : 1.1;

    const plazaEdge = [xz(A0 + ST, B0 + ST), xz(A0 + PA - ST, B0 + ST), xz(A0 + PA - ST, B0 + PB - ST), xz(A0 + ST, B0 + PB - ST), xz(A0 + ST, B0 + ST)];
    if (phase === "entry" || phase === "bolivar") {
      const close = phase === "bolivar";
      // Crowds along the street and around the plaza.
      const street = [ENTRY[0], ENTRY[1]];
      line(ponchos, rand, 0, 500, street);
      line(women, rand, 0, 560, street);
      line(gentry, rand, 0, 160, street);
      line(ponchos, rand, 500, 200, plazaEdge, 1.5);
      line(women, rand, 560, 240, plazaEdge, 1.5);
      line(gentry, rand, 160, 100, plazaEdge, 1.5);
      // The column comes down the street toward the plaza: staff first, then lancers and infantry.
      const [s0, s1, s2] = ENTRY;
      const dir = [s1[0] - s0[0], s1[1] - s0[1]];
      const L = Math.hypot(...dir);
      const u = [dir[0] / L, dir[1] / L];
      // Close view: the head of the column walks the last few meters to where Bolívar stops.
      const head = close ? 24 : 150; // meters before the plaza corner at the start of the phase
      let back = head;
      const form = (c, per, gap, speed) => {
        for (let i = 0; i < c.count; i++) {
          const row = Math.floor(i / per);
          const colx = (i % per) - (per - 1) / 2;
          const d = back + row * gap;
          const x = s1[0] - u[0] * d + -u[1] * colx * 1.1;
          const z = s1[1] - u[1] * d + u[0] * colx * 1.1;
          c.visible[i] = 1;
          c.place(i, x, z, Math.atan2(u[0], u[1]));
          if (close) c.route(i, [[x + u[0] * 5, z + u[1] * 5]], 0.4, 0);
          else c.route(i, [[x + u[0] * (d - 4), z + u[1] * (d - 4)], [s2[0] + (rand() - 0.5) * 40, s2[1] + (rand() - 0.5) * 40]], speed, 0);
        }
        back += Math.ceil(c.count / per) * gap + 8;
      };
      back -= 4;
      form(bolivar, 1, 0, 1.4);
      back = head;
      form(staff, 3, 3.2, 1.4);
      form(lancers, 3, 3.2, 1.4);
      form(infantry, 4, 1.4, 1.4);
    } else if (phase === "ball") {
      // A few guests crossing the dark plaza toward a lit house (which house is not known).
      for (let i = 0; i < 40; i++) {
        const c = i % 2 ? gentry : women;
        const [x, z] = xz(A0 + 15 + rand() * 70, B0 + 10 + rand() * 60);
        c.visible[i] = 1;
        c.place(i, x, z, rand() * 6);
        const [tx, tz] = xz(A0 + PA - ST - 2, B0 + PB * 0.5 + (rand() - 0.5) * 20);
        c.moveTo(i, tx, tz, 0.9, rand() * 10);
      }
      for (let i = 0; i < 8; i++) {
        const [x, z] = xz(A0 + PA - ST - 4 + (rand() - 0.5) * 3, B0 + PB * 0.5 + (i - 4) * 2.5);
        staff.visible[i] = 1;
        staff.place(i, x, z, rotA);
      }
    } else if (phase === "assembly") {
      // 13 May 1830: notables and heads of family walk to the University hall; townspeople watch.
      const [ux, uz] = UNIVERSITY_DOOR;
      for (let i = 0; i < 220; i++) {
        const [x, z] = xz(A0 + 10 + rand() * 80, B0 + 8 + rand() * 64);
        gentry.visible[i] = 1;
        gentry.place(i, x, z, rand() * 6);
        gentry.route(i, [[ux + (rand() - 0.5) * 10, uz + 6 + rand() * 12], [ux, uz]], 0.8 + rand() * 0.4, rand() * 25);
      }
      line(ponchos, rand, 0, 300, plazaEdge, 1.5);
      line(women, rand, 0, 260, plazaEdge, 1.5);
      // A guard of soldiers at the corner (Flores commanded the troops in the south; the number is an estimate).
      for (let i = 0; i < 40; i++) {
        const [x, z] = xz(A0 - 2 + (i % 10) * 1.2, B0 + 4 + Math.floor(i / 10) * 1.4);
        infantry.visible[i] = 1;
        infantry.place(i, x, z, rotA + Math.PI);
      }
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
