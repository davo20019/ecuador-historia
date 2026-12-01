// Riobamba, August–September 1830: the constituent congress meets in the Dominican convent
// (today the Colegio Maldonado) and approves the first constitution of the Estado del Ecuador.
// This is the new Riobamba on the plain of Tapi, founded after the earthquake of 4 February 1797
// destroyed the old city (near today's Cajabamba); the move was completed around 1799.
// The grid follows today's streets (bearing about 40°). The size of the 1830 town, its houses, and the
// exact form and side of the convent are estimates.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import {
  Town, townMaterials, house, church, arcade, onGround, soldierParts, manParts, womanParts, hsl, pick,
  civilianCoat, civilianTrousers, ponchoColor, skirtColor, shawlColor,
  lazyBuild,
  keepRedraping,
  maxDrape,
} from "@scenes/ch6-common";

// Parque Sucre.
export const ORIGIN = [-78.6505, -1.6718];
const AX = [0.766, 0.643];
const BX = [0.643, -0.766];
const xz = (a, b) => [a * AX[0] + b * BX[0], a * AX[1] + b * BX[1]];
const A0 = -35; // España
const PA = 83.5;
const B0 = -42; // 10 de Agosto
const PB = 84;
const ST = 10;
const rotA = Math.atan2(AX[0], AX[1]);
const rotB = Math.atan2(BX[0], BX[1]);
const SIZE = 2200;
const blockRange = (i, j) => [A0 + i * PA + ST / 2, A0 + (i + 1) * PA - ST / 2, B0 + j * PB + ST / 2, B0 + (j + 1) * PB - ST / 2];
const SPECIAL = { "0,0": "plaza", "3,1": "plaza", "1,0": "convent", "4,1": "church" };
// Extent of the 1830 town (estimate): about 9 by 8 blocks around the main square.
const inTown = (i, j) => i >= -3 && i <= 7 && j >= -3 && j <= 5 && Math.hypot(i - 2, (j - 1) * 1.1) < 5.6;

// The convent door, facing the square (Parque Sucre).
const DOOR_B = B0 + PB - ST / 2 - 16;
export const CONVENT = xz(A0 + PA + ST / 2 + 1, DOOR_B);

const groundTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(1830);
    const k = w / SIZE;
    const P = ([x, z]) => [(x + SIZE / 2) * k, (z + SIZE / 2) * k];
    // Dry, sandy plain of Tapi with fields.
    g.fillStyle = "#8f8a62";
    g.fillRect(0, 0, w, h);
    const pal = ["#9a9268", "#86845a", "#a39a70", "#7d8452", "#b0a37a", "#8c8a5e"];
    for (let i = 0; i < 2200; i++) {
      g.save();
      g.translate(r() * w, r() * h);
      g.rotate(0.7 + (r() < 0.5 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.1);
      g.fillStyle = pick(r, pal);
      g.globalAlpha = 0.8;
      g.fillRect(-20 - r() * 30, -10 - r() * 20, 40 + r() * 70, 20 + r() * 40);
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 50000; i++) {
      g.fillStyle = `rgba(${90 + r() * 60},${80 + r() * 50},${50 + r() * 40},${r() * 0.2})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    // Streets and blocks.
    for (let i = -4; i <= 8; i++)
      for (let j = -4; j <= 6; j++) {
        if (!inTown(i, j)) continue;
        const [a0, a1, b0, b1] = [A0 + i * PA - ST / 2, A0 + (i + 1) * PA + ST / 2, B0 + j * PB - ST / 2, B0 + (j + 1) * PB + ST / 2];
        const outer = [xz(a0, b0), xz(a1, b0), xz(a1, b1), xz(a0, b1)].map(P);
        g.beginPath();
        outer.forEach((p, n) => (n ? g.lineTo(...p) : g.moveTo(...p)));
        g.closePath();
        g.fillStyle = "#a69a7c";
        g.fill();
        const [c0, c1, d0, d1] = blockRange(i, j);
        const inner = [xz(c0, d0), xz(c1, d0), xz(c1, d1), xz(c0, d1)].map(P);
        g.beginPath();
        inner.forEach((p, n) => (n ? g.lineTo(...p) : g.moveTo(...p)));
        g.closePath();
        g.fillStyle = SPECIAL[`${i},${j}`] === "plaza" ? "#b3a688" : r() < 0.5 ? "#7f7d55" : "#8d8560";
        g.fill();
      }
  });

function buildTown(town, r) {
  for (let i = -4; i <= 8; i++)
    for (let j = -4; j <= 6; j++) {
      if (!inTown(i, j)) continue;
      const [a0, a1, b0, b1] = blockRange(i, j);
      const ca = (a0 + a1) / 2;
      const cb = (b0 + b1) / 2;
      const sp = SPECIAL[`${i},${j}`];
      if (sp === "plaza") continue;
      const skip = new Set();
      if (sp === "convent") {
        // Dominican convent: church with one tower, and the convent building around a cloister (estimate).
        const [cx, cz] = xz(a0 + 34, b1 - 16);
        church(town, { x: cx, z: cz, rot: rotA + Math.PI, len: 50, wid: 16, h: 12, towers: 1 });
        const [kx, kz] = xz(a0 + 8, cb - 12);
        arcade(town, { x: kx, z: kz, rot: rotA + Math.PI, len: 44, dep: 12, h: 8 });
        const [lx, lz] = xz(ca + 6, b0 + 8);
        arcade(town, { x: lx, z: lz, rot: rotB + Math.PI, len: 52, dep: 12, h: 8, arches: false });
        skip.add("left").add("top").add("bottom");
      }
      if (sp === "church") {
        // Main church on the main square (form an estimate).
        const [cx, cz] = xz(a0 + 30, cb);
        church(town, { x: cx, z: cz, rot: rotA + Math.PI, len: 54, wid: 18, h: 13, towers: 2 });
        skip.add("left");
      }
      const sides = [
        ["bottom", (t) => xz(t, b0), rotB + Math.PI, a0, a1],
        ["top", (t) => xz(t, b1), rotB, a0, a1],
        ["left", (t) => xz(a0, t), rotA + Math.PI, b0, b1],
        ["right", (t) => xz(a1, t), rotA, b0, b1],
      ];
      const centre = Math.hypot(i - 2, j - 0.5) < 2.5;
      for (const [name, at, rot, t0, t1] of sides) {
        if (skip.has(name)) continue;
        // Toward the edge of town, many lots are still empty (estimate).
        const vertical = name === "left" || name === "right";
        const dep = 11 + r() * 4;
        let t = t0 + (vertical ? dep : 0);
        const end = t1 - (vertical ? dep : 0);
        while (t < end - 5) {
          const wid = Math.min(end - t, 10 + r() * 10);
          if (!centre && r() < 0.3) {
            t += wid;
            continue;
          }
          const [ex, ez] = at(t + wid / 2);
          const nx = Math.sin(rot);
          const nz = Math.cos(rot);
          const two = centre && r() < 0.3;
          house(town, r, { x: ex - nx * (dep / 2), z: ez - nz * (dep / 2), w: wid - 0.2, d: dep, rot, storeys: two ? 2 : 1, balcony: two && r() < 0.5 });
          t += wid;
        }
      }
    }
}

export function riobambaLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch6-riobamba",
    lngLat: ORIGIN,
    minZoom: 13,
    build: (s) => lazyBuild(s, (site) => {
      const { sun, hemi } = addSun(site, { azimuth: 70, elevation: 40, color: 0xfff2dc, intensity: 2.4, range: 480 });
      hemi.intensity = 1.1;
      api.sun = sun;
      api.hemi = hemi;
      const ground = drapedGround(site, SIZE, groundTex(), { segments: 200, lift: 1.8 });
      const groundDrape = maxDrape(site, ground, SIZE / 200, 1.8);
      const town = new Town();
      buildTown(town, rng(30));
      town.finish(site.root, townMaterials());

      const g3 = onGround(site, 1.8);
      const mk = (parts, n, opts) => {
        const c = new Crowd(site.root, parts, n, opts);
        c.ground = g3;
        site.onUpdate((dt) => c.update(dt));
        return c;
      };
      // The 20 deputies, in dark coats.
      const deputies = mk(manParts(), 20, { seed: 1, tint: (i, r) => hsl(0.6, 0.2, 0.08 + r() * 0.06), tint2: (i, r) => (r() < 0.5 ? hsl(0.1, 0.1, 0.8) : hsl(0, 0, 0.1)) });
      const gentry = mk(manParts(), 120, { seed: 2, tint: civilianCoat, tint2: civilianTrousers });
      const ponchos = mk(manParts({ poncho: true }), 400, { seed: 3, tint: ponchoColor, tint2: (i, r) => hsl(0.1, 0.12, 0.75 + r() * 0.15) });
      const women = mk(womanParts(), 380, { seed: 4, tint: skirtColor, tint2: shawlColor });
      const guard = mk(soldierParts(), 40, { seed: 5, tint: (i, r) => hsl(0.62, 0.45, 0.16 + r() * 0.05), tint2: (i, r) => hsl(0.1, 0.1, 0.8) });
      api.crowds = { deputies, gentry, ponchos, women, guard };

      const drapeAll = () => {
        const ok = groundDrape();
        return town.seat(site, 1.6) && ok;
      };
      keepDraped(site, drapeAll);
      keepRedraping(site, drapeAll);
      api.ready = true;
      setPhase(api.pending ?? "congress");
    }),
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(14);
    const { deputies, gentry, ponchos, women, guard } = api.crowds;
    for (const c of Object.values(api.crowds)) {
      c.visible.fill(0);
      c.moving.fill(0);
    }
    const dusk = phase === "constitution";
    api.sun.color.set(dusk ? 0xffc890 : 0xfff2dc);
    api.sun.intensity = dusk ? 1.8 : 2.4;
    const el = ((dusk ? 14 : 40) * Math.PI) / 180;
    const az = ((dusk ? 260 : 70) * Math.PI) / 180;
    api.sun.position.set(Math.sin(az) * Math.cos(el) * 600, Math.sin(el) * 600, -Math.cos(az) * Math.cos(el) * 600);
    // Townspeople on the square in front of the convent.
    const square = (c, n, from = 0) => {
      for (let i = 0; i < n; i++) {
        const [x, z] = xz(A0 + ST / 2 + 6 + rand() * (PA - ST - 12), B0 + ST / 2 + 4 + rand() * (PB - ST - 8));
        c.visible[from + i] = 1;
        c.place(from + i, x, z, rotA + (rand() - 0.5) * 2);
      }
    };
    const [dx, dz] = CONVENT;
    // Guard at the convent door (estimate).
    for (let i = 0; i < 12; i++) {
      const [x, z] = xz(A0 + PA - ST / 2 - 2, DOOR_B + (i - 5.5) * 1.3 + (i > 5 ? 3 : -3));
      guard.visible[i] = 1;
      guard.place(i, x, z, rotA + Math.PI);
    }
    if (phase === "congress") {
      square(ponchos, 300);
      square(women, 280);
      square(gentry, 100);
      // The 20 deputies cross the square in pairs to the convent.
      for (let i = 0; i < 20; i++) {
        const [x, z] = xz(A0 + 20 + (i >> 1) * 2.2, DOOR_B + (i % 2) * 1.4 - 0.7);
        deputies.visible[i] = 1;
        deputies.place(i, x, z, rotA);
        deputies.route(i, [[dx - 4 * AX[0] + (i % 2) * 1.2 * BX[0], dz - 4 * AX[1] + (i % 2) * 1.2 * BX[1]], [dx, dz]], 0.7, (i >> 1) * 1.5);
      }
    } else {
      square(ponchos, 220);
      square(women, 220);
      square(gentry, 80);
      // The deputies leave the convent after the vote and talk at the door.
      for (let i = 0; i < 20; i++) {
        deputies.visible[i] = 1;
        deputies.place(i, dx, dz, rotA + Math.PI);
        const [tx, tz] = xz(A0 + PA - ST - 10 - rand() * 14, DOOR_B + (rand() - 0.5) * 24);
        deputies.moveTo(i, tx, tz, 0.7, i * 0.8);
      }
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
