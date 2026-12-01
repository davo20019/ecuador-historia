// Portete de Tarqui, 26–27 February 1829. The pass between the Tarqui valley (north-east, toward Cuenca)
// and Girón (south-west). Sources (see /capitulo-6/fuentes): Plaza's Peruvian vanguard, about 900
// infantry without cavalry or artillery, held the pass; Sucre marched at night in the rain with about
// 3,600 men; the Rifles battalion fought Piedrahíta's men by mistake in the dark; Flores crossed a wood
// with the Caracas and Yaguachi battalions; Plaza held about three hours and fell back toward Girón;
// the Húsares de Junín broke the Cedeño squadron; the Peruvians formed on the plain beyond the pass.
// Exact positions, the side Flores came from and the uniforms are estimates. Each figure ~ 2 men.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import { Flags, flagTex, Smoke, rain, soldierParts, riderParts, hsl, horseColor, onGround, lazyBuild, keepRedraping, maxDrape } from "@scenes/ch6-common";

// The hamlet of El Portete, in the pass (the battle monument stands ~400 m south-west).
export const ORIGIN = [-79.1068, -3.1049];
const SIZE = 3000;

// The old road from Cuenca (north-east) to Girón (south-west), approximate.
const ROAD = [[1300, -1400], [700, -760], [300, -330], [40, -40], [-180, 260], [-420, 640], [-650, 1000], [-900, 1400]];
const NE = Math.atan2(0.72, -0.69); // heading toward the Tarqui valley
const SW = NE + Math.PI;
// Points along the road, by distance from the pass (positive = toward Cuenca).
function along(d) {
  // Piecewise: walk from the pass point index 3.
  const pts = d >= 0 ? ROAD.slice(0, 4).reverse() : ROAD.slice(3);
  let left = Math.abs(d);
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= L) return [a[0] + ((b[0] - a[0]) * left) / L, a[1] + ((b[1] - a[1]) * left) / L, Math.atan2(b[0] - a[0], b[1] - a[1])];
    left -= L;
  }
  const b = pts[pts.length - 1];
  return [b[0], b[1], 0];
}

const groundTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(1829);
    const k = w / SIZE;
    const P = ([x, z]) => [(x + SIZE / 2) * k, (z + SIZE / 2) * k];
    // Grassland and páramo tussock: soft large-scale patches, then fine grass texture on top.
    g.fillStyle = "#7a7c4c";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 20 + r() * 90;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = [[110, 112, 66], [96, 104, 58], [128, 120, 78], [86, 94, 54], [120, 108, 74]][(r() * 5) | 0];
      grad.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0.45)`);
      grad.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 260000; i++) {
      const x = r() * w;
      const y = r() * h;
      g.strokeStyle = `hsla(${50 + r() * 30}, ${20 + r() * 20}%, ${24 + r() * 30}%, ${0.25 + r() * 0.35})`;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 2, y - 1 - r() * 2);
      g.stroke();
    }
    // Road, muddy after the rain.
    g.strokeStyle = "rgba(112,92,68,0.95)";
    g.lineWidth = 6 * k;
    g.lineJoin = "round";
    g.beginPath();
    ROAD.map(P).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    g.stroke();
    g.strokeStyle = "rgba(80,65,48,0.5)";
    g.lineWidth = 2 * k;
    g.stroke();
  });

// Native trees and shrubs (aliso, quishuar, shrubs): lumpy crowns. Positions of the wood are an estimate.
function trees(site, parent, rand, centers) {
  const crownGeo = (() => {
    const parts = [];
    for (let k = 0; k < 4; k++) {
      const g = new THREE.IcosahedronGeometry(1.6 + rand() * 0.8, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.85 + rand() * 0.3) + (rand() - 0.5) * 2, p.getY(i) * 0.8 + 4 + rand() * 1.5, p.getZ(i) * (0.85 + rand() * 0.3) + (rand() - 0.5) * 2);
      g.deleteAttribute("uv");
      parts.push(g);
    }
    const arrays = parts.map((g) => (g.index ? g.toNonIndexed() : g).attributes.position.array);
    const all = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
    let o = 0;
    for (const a of arrays) {
      all.set(a, o);
      o += a.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(all, 3));
    g.computeVertexNormals();
    return g;
  })();
  const leaf = canvasTexture(64, 64, (g, w, h) => {
    const r = rng(3);
    g.fillStyle = "#3d5228";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `hsla(${85 + r() * 30}, 35%, ${18 + r() * 25}%, 0.8)`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
  });
  const list = [];
  for (const [cx, cz, rad, n] of centers)
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * rad;
      list.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, 0.6 + rand() * 0.8]);
    }
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0x9fb080, roughness: 0.95, flatShading: true }), list.length);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.25, 4.5, 5).translate(0, 2.2, 0), new THREE.MeshStandardMaterial({ color: 0x4a3b2a, roughness: 1 }), list.length);
  crowns.castShadow = trunks.castShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  list.forEach(([x, z, s], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6);
    m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
    crowns.setMatrixAt(i, m);
    trunks.setMatrixAt(i, m);
    crowns.setColorAt(i, c.setHSL(0.22 + rand() * 0.08, 0.3 + rand() * 0.2, 0.25 + rand() * 0.15));
  });
  crowns.material.map = leaf;
  parent.add(crowns, trunks);
  return { crowns, trunks, list };
}

export function tarquiLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch6-tarqui",
    lngLat: ORIGIN,
    minZoom: 12.5,
    build: (s) => lazyBuild(s, (site) => {
      const { sun, hemi } = addSun(site, { azimuth: 95, elevation: 10, color: 0xffc890, intensity: 2.0, range: 650 });
      api.sun = sun;
      api.hemi = hemi;
      const ground = drapedGround(site, SIZE, groundTex(), { segments: 220, lift: 1.8 });
      const groundDrape = maxDrape(site, ground, SIZE / 220, 1.8);
      const rand = rng(27);
      // A wood on the slope east of the pass (estimate), and scattered shrubs.
      api.trees = trees(site, site.root, rand, [[260, 40, 160, 380], [380, -120, 120, 160], [-350, -150, 200, 120], [120, 420, 160, 90], [-600, 400, 300, 120]]);

      const g3 = onGround(site, 1.8);
      const mk = (parts, n, opts) => {
        const c = new Crowd(site.root, parts, n, opts);
        c.ground = g3;
        site.onUpdate((dt) => c.update(dt));
        return c;
      };
      // Colombia: dark blue coats, white trousers. Peru: blue-grey coats, grey trousers. (Estimate.)
      const colCoat = (i, r) => hsl(0.62, 0.45, 0.15 + r() * 0.06);
      const colTrou = (i, r) => hsl(0.1, 0.1, 0.75 + r() * 0.12);
      const perCoat = (i, r) => hsl(0.55, 0.25, 0.22 + r() * 0.06);
      const perTrou = (i, r) => hsl(0.1, 0.05, 0.45 + r() * 0.1);
      // Sucre's army: ~3,600 in the night march (~1,800 figures): Rifles, Caracas and Yaguachi among them.
      const rifles = mk(soldierParts({ pose: "aim" }), 300, { seed: 1, tint: colCoat, tint2: colTrou });
      const flank = mk(soldierParts(), 500, { seed: 2, tint: colCoat, tint2: colTrou });
      const colRest = mk(soldierParts(), 850, { seed: 3, tint: colCoat, tint2: colTrou });
      const vanguard = mk(soldierParts(), 75, { seed: 4, tint: colCoat, tint2: colTrou }); // Piedrahíta's 150
      const cedeno = mk(riderParts({ hat: "shako", lance: true }), 100, { seed: 5, tint: horseColor, tint2: (i, r) => hsl(0.0, 0.5, 0.22 + r() * 0.05), gait: 9 });
      const colStaff = mk(riderParts({ hat: "bicorne" }), 12, { seed: 6, tint: horseColor, tint2: colCoat, gait: 9 });
      // Peru: Plaza's vanguard (~900, 450 figures) and the main army (4,500 by Peruvian count; 2,250 figures).
      const plaza = mk(soldierParts({ pose: "aim" }), 450, { seed: 7, tint: perCoat, tint2: perTrou });
      const perMain = mk(soldierParts(), 2250, { seed: 8, tint: perCoat, tint2: perTrou });
      // Húsares de Junín: strength not recorded in our sources; the model shows 120 riders.
      const husares = mk(riderParts({ hat: "shako", lance: true }), 120, { seed: 9, tint: horseColor, tint2: (i, r) => hsl(0.6, 0.4, 0.3 + r() * 0.06), gait: 9 });
      api.crowds = { rifles, flank, colRest, vanguard, cedeno, colStaff, plaza, perMain, husares };

      const flags = new Flags(site, site.root);
      api.flags = flags;
      flags.add(flagTex("colombia"), { follow: [flank, 3], pole: 3.4 });
      flags.add(flagTex("colombia"), { follow: [colRest, 5], pole: 3.4 });
      flags.add(flagTex("peru"), { follow: [plaza, 230], pole: 3.4 });
      flags.add(flagTex("peru"), { follow: [perMain, 40], pole: 3.4 });
      flags.add(flagTex("peru"), { follow: [perMain, 1200], pole: 3.4 });

      api.smoke = new Smoke(site, site.root, { n: 500, wind: [-0.9, 0.7] });
      api.rain = rain(site, site.root, { n: 5000, r: 220, top: 90 });

      // Musket fire from the firing lines.
      let acc = 0;
      site.onUpdate((dt) => {
        if (!api.firing) return;
        acc += dt * api.firing.rate;
        while (acc > 1) {
          acc -= 1;
          const list = api.firing.from;
          const c = list[(Math.random() * list.length) | 0];
          const i = (Math.random() * c.count) | 0;
          if (!c.visible[i] || c.fallen[i]) continue;
          const h = c.heading[i];
          const x = c.x[i] + Math.sin(h) * 1.6;
          const z = c.z[i] + Math.cos(h) * 1.6;
          const y = g3(x, z) + 1.45;
          api.smoke.puff(x, y, z, 1.4 + Math.random(), 7);
          if (Math.random() < 0.5) api.smoke.flash(x, y, z, 1.3);
        }
      });

      const drapeAll = () => {
        const ok = groundDrape();
        // Seat the trees.
        const { crowns, trunks, list } = api.trees;
        const m = new THREE.Matrix4();
        list.forEach(([x, z], i) => {
          const y = site.groundAt(x, z);
          if (y == null) return;
          for (const mesh of [crowns, trunks]) {
            mesh.getMatrixAt(i, m);
            m.elements[13] = y + 1.0;
            mesh.setMatrixAt(i, m);
          }
        });
        crowns.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true;
        return ok;
      };
      keepDraped(site, drapeAll);
      keepRedraping(site, drapeAll);
      api.ready = true;
      setPhase(api.pending ?? "night");
    }),
  });

  // Fill a block of `n` figures from index `from`: center, frontage width, facing heading h.
  function block(c, rand, from, n, cx, cz, width, h, spacing = 0.9, jitter = 0.35) {
    const cols = Math.max(1, Math.round(width / spacing));
    const fx = Math.cos(h);
    const fz = -Math.sin(h); // along the front (perpendicular to heading)
    const bx = -Math.sin(h);
    const bz = -Math.cos(h); // toward the rear
    for (let k = 0; k < n; k++) {
      const i = from + k;
      const col = k % cols;
      const row = Math.floor(k / cols);
      const lx = (col - (cols - 1) / 2) * spacing + (rand() - 0.5) * jitter;
      const lz = row * spacing * 1.2 + (rand() - 0.5) * jitter;
      c.visible[i] = 1;
      c.fallen[i] = 0;
      c.place(i, cx + fx * lx + bx * lz, cz + fz * lx + bz * lz, h + (rand() - 0.5) * 0.15);
    }
  }
  // A column on the road: `n` figures `per` abreast, head at distance d0 from the pass.
  function column(c, rand, from, n, d0, per, gap) {
    for (let k = 0; k < n; k++) {
      const i = from + k;
      const row = Math.floor(k / per);
      const [x, z, hd] = along(d0 + row * gap);
      const side = (k % per) - (per - 1) / 2;
      c.visible[i] = 1;
      c.fallen[i] = 0;
      c.place(i, x + Math.cos(hd) * side * 1.1 + (rand() - 0.5) * 0.3, z - Math.sin(hd) * side * 1.1, hd + Math.PI);
    }
  }
  const timers = [];
  const later = (s, fn) => timers.push(setTimeout(() => api.phase === later.phase && fn(), s * 1000));

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    later.phase = phase;
    timers.splice(0).forEach(clearTimeout);
    const rand = rng(11);
    const C = api.crowds;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      c.fallen.fill(0);
      c.moving.fill(0);
    }
    api.smoke.clear();
    api.firing = null;
    api.rain.on = phase === "night";
    api.rain.center = [200, -200];
    const light = {
      night: [0x7f8fc0, 0.8, 0.9, 120, 35],
      attack: [0xffc890, 1.9, 1.05, 95, 16],
      cavalry: [0xfff0d8, 2.3, 1.1, 85, 30],
      after: [0xfff4e0, 2.4, 1.15, 60, 50],
    }[phase];
    api.sun.color.set(light[0]);
    api.sun.intensity = light[1];
    api.hemi.intensity = light[2];
    const az = (light[3] * Math.PI) / 180;
    const el = (light[4] * Math.PI) / 180;
    api.sun.position.set(Math.sin(az) * Math.cos(el) * 600, Math.sin(el) * 600, -Math.cos(az) * Math.cos(el) * 600);

    // Plaza's line across the pass, facing the Tarqui valley.
    const plazaLine = () => block(C.plaza, rand, 0, 450, 40, -40, 150, NE, 1.0);
    if (phase === "night") {
      plazaLine();
      // Sucre's column coming up the road in the rain; vanguard and the Cedeño squadron ahead.
      column(C.vanguard, rand, 0, 75, 320, 3, 1.3);
      column(C.cedeno, rand, 0, 100, 360, 3, 3.0);
      column(C.colStaff, rand, 0, 12, 470, 2, 3.0);
      column(C.rifles, rand, 0, 300, 490, 4, 1.2);
      column(C.flank, rand, 0, 500, 590, 4, 1.2);
      column(C.colRest, rand, 0, 850, 740, 4, 1.2);
      for (const c of [C.vanguard, C.cedeno, C.colStaff, C.rifles, C.flank, C.colRest])
        for (let i = 0; i < c.count; i++) {
          const [x, z] = along(140 + (i / c.count) * 30 + (c === C.colRest ? 300 : c === C.flank ? 180 : 60));
          c.moveTo(i, x + (rand() - 0.5) * 8, z + (rand() - 0.5) * 8, 0.8, 0);
        }
    } else if (phase === "attack") {
      plazaLine();
      // The Rifles battalion in line facing Plaza; Flores with Caracas and Yaguachi out of the wood (east).
      block(C.rifles, rand, 0, 300, 120, -120, 110, SW, 1.0);
      block(C.flank, rand, 0, 500, 300, 60, 140, SW - 0.9, 1.0);
      for (let i = 0; i < 500; i++) C.flank.moveTo(i, C.flank.x[i] - 150 + (rand() - 0.5) * 6, C.flank.z[i] - 10 + (rand() - 0.5) * 6, 0.9, rand() * 3);
      block(C.colRest, rand, 0, 850, 300, -330, 140, SW, 1.0);
      block(C.colStaff, rand, 0, 12, 230, -230, 20, SW, 3);
      block(C.vanguard, rand, 0, 75, 200, -90, 40, SW, 1.0);
      api.firing = { rate: 26, from: [C.rifles, C.plaza] };
      // Losses on both sides; then Plaza falls back toward Girón.
      for (let i = 0; i < 450; i++) if (rand() < 0.14) later(4 + rand() * 20, () => (C.plaza.fallen[i] = 1));
      for (let i = 0; i < 300; i++) if (rand() < 0.08) later(4 + rand() * 20, () => (C.rifles.fallen[i] = 1));
      for (let i = 0; i < 500; i++) if (rand() < 0.05) later(10 + rand() * 15, () => (C.flank.fallen[i] = 1));
      later(26, () => {
        api.firing = { rate: 10, from: [C.rifles, C.flank] };
        for (let i = 0; i < 450; i++) {
          if (C.plaza.fallen[i]) continue;
          const [x, z] = along(-260 - rand() * 120);
          C.plaza.moveTo(i, x + (rand() - 0.5) * 30, z + (rand() - 0.5) * 30, 1.6, rand() * 4);
        }
      });
    } else if (phase === "cavalry" || phase === "after") {
      // Colombian infantry holding the pass; fallen of the dawn fight in the pass.
      block(C.rifles, rand, 0, 300, 20, -10, 110, SW, 1.0);
      block(C.flank, rand, 0, 500, 160, 60, 160, SW - 0.4, 1.0);
      block(C.colRest, rand, 0, 850, 120, -200, 160, SW, 1.0);
      block(C.colStaff, rand, 0, 12, 90, -130, 20, SW, 3);
      // Plaza's fallen where the line stood.
      block(C.plaza, rand, 0, 450, 40, -40, 150, NE, 1.0, 2.5);
      for (let i = 0; i < 450; i++) if (rand() < 0.75) C.plaza.visible[i] = 0;
      for (let i = 0; i < 450; i++) if (C.plaza.visible[i]) C.plaza.fallen[i] = 1;
      // The Peruvian main army formed on the plain beyond the defile, toward Girón.
      block(C.perMain, rand, 0, 1100, -470, 720, 260, NE, 1.0);
      block(C.perMain, rand, 1100, 1150, -640, 920, 260, NE, 1.0);
      if (phase === "cavalry") {
        // Cedeño squadron rides out; the Húsares charge and break it.
        block(C.cedeno, rand, 0, 100, -110, 230, 60, SW, 2.6);
        block(C.husares, rand, 0, 120, -360, 560, 80, NE, 2.6);
        for (let i = 0; i < 100; i++) C.cedeno.moveTo(i, C.cedeno.x[i] - 70, C.cedeno.z[i] + 110, 4.5, rand());
        for (let i = 0; i < 120; i++) C.husares.moveTo(i, C.husares.x[i] + 170, C.husares.z[i] - 250, 5.5, rand());
        for (let i = 0; i < 100; i++) if (i > 6) later(14 + rand() * 18, () => (C.cedeno.fallen[i] = 1));
        for (let i = 0; i < 120; i++) if (rand() < 0.25) later(14 + rand() * 18, () => (C.husares.fallen[i] = 1));
        later(34, () => {
          for (let i = 0; i < 120; i++) if (!C.husares.fallen[i]) C.husares.moveTo(i, -380 + (rand() - 0.5) * 80, 600 + (rand() - 0.5) * 40, 3.5, rand());
          for (let i = 0; i < 7; i++) C.cedeno.moveTo(i, 0 + rand() * 30, 0 + rand() * 20, 4, 0);
        });
      } else {
        // Afternoon: the fallen of both sides on the field; the armies apart.
        block(C.cedeno, rand, 0, 100, -150, 300, 120, SW, 4, 6);
        for (let i = 7; i < 100; i++) C.cedeno.fallen[i] = 1;
        for (let i = 0; i < 7; i++) C.cedeno.place(i, 60 + i * 3, -40, SW);
        block(C.husares, rand, 0, 120, -200, 360, 140, NE, 4, 6);
        for (let i = 0; i < 120; i++) if (rand() < 0.3) C.husares.fallen[i] = 1;
        else C.husares.place(i, -420 + (i % 20) * 3, 640 + Math.floor(i / 20) * 3, NE);
        for (let i = 0; i < 300; i++) if (rand() < 0.08) C.rifles.fallen[i] = 1;
      }
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
