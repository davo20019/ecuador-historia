// Tiocajas, 1534: Rumiñahui's army meets Benalcázar and his Cañari allies in the páramo south of Riobamba.
// Sources (secondary, see /fuentes): about 12,000 under Rumiñahui (Enciclopedia del Ecuador); 140–200
// Spaniards; Cañari numbers unknown. No clear winner. The exact battlefield is not known.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped } from "@scenes/engine";
import { Crowd, clothTexture } from "@scenes/figures";

// The Tiocajas pass, approximate.
export const ORIGIN = [-78.735, -1.97];

const paramoTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(61);
    g.fillStyle = "#8a8550";
    g.fillRect(0, 0, w, h);
    // Tussock grass (ichu): yellow-green clumps.
    for (let i = 0; i < 90000; i++) {
      const l = 30 + r() * 25;
      g.fillStyle = `hsla(${48 + r() * 22}, ${25 + r() * 20}%, ${l}%, ${0.25 + r() * 0.4})`;
      g.beginPath();
      g.arc(r() * w, r() * h, 1 + r() * 3.5, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(90,80,60,${r() * 0.25})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 20 + r() * 60, 10 + r() * 30, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });

export function tiocajasLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-tiocajas",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      // Overcast páramo light.
      const { sun, hemi } = addSun(site, { azimuth: 120, elevation: 40, color: 0xf2f2ff, intensity: 1.4, range: 450 });
      hemi.intensity = 1.3;
      api.sun = sun;
      const SIZE = 2400;
      const ground = drapedGround(site, SIZE, paramoTex());

      // Rumiñahui's army, holding the high ground to the north. Each figure stands for about two warriors.
      const inca = new Crowd(site.root, "inca", 6000, {
        seed: 31,
        extras: [],
        tunic: clothTexture(),
        tint: (i, r) => new THREE.Color().setHSL([0.02, 0.08, 0.12, 0.6][i % 4], 0.3 + r() * 0.2, 0.35 + r() * 0.2),
      });
      const maces = new Crowd(site.root, "inca", 800, {
        seed: 32,
        extras: ["mace"],
        tunic: clothTexture(),
        tint: (i, r) => new THREE.Color().setHSL(0.0, 0.45, 0.35 + r() * 0.1),
      });
      // Benalcázar's force and the Cañari.
      const doublet = (i, r) => new THREE.Color().setHSL(0.05 + r() * 0.08, 0.2 + r() * 0.3, 0.14 + r() * 0.18);
      const horses = new Crowd(site.root, "horse", 60, {
        seed: 33,
        tint: (i, r) => new THREE.Color().setHSL(0.06, 0.45 + r() * 0.2, [0.1, 0.18, 0.26, 0.32, 0.65][(r() * 5) | 0]),
        tint2: doublet,
      });
      const foot = new Crowd(site.root, "spaniard", 80, { seed: 34, tint: doublet });
      const canari = new Crowd(site.root, "inca", 1500, {
        seed: 35,
        extras: ["canari"],
        tunic: clothTexture(),
        tint: (i, r) => new THREE.Color().setHSL(0.1, 0.25, 0.5 + r() * 0.2),
      });
      const ground3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;
      const crowds = { inca, maces, horses, foot, canari };
      for (const c of Object.values(crowds)) {
        c.ground = ground3;
        site.onUpdate((dt) => c.update(dt));
      }
      api.crowds = crowds;

      // Sling stones: small dark spheres on ballistic arcs.
      const NS = 400;
      const stones = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 5, 4), new THREE.MeshStandardMaterial({ color: 0x3a3530 }), NS);
      stones.frustumCulled = false;
      site.root.add(stones);
      const S = Array.from({ length: NS }, () => ({ t: 1, x0: 0, z0: 0, x1: 0, z1: 0, dur: 1 }));
      const m = new THREE.Matrix4();
      api.throwing = false;
      site.onUpdate((dt) => {
        for (let i = 0; i < NS; i++) {
          const s = S[i];
          s.t += dt / s.dur;
          if (s.t >= 1) {
            if (!api.throwing) {
              m.makeScale(0, 0, 0);
              stones.setMatrixAt(i, m);
              continue;
            }
            // A slinger from the front ranks throws at the Spanish line.
            const a = (Math.random() * inca.count * 0.25) | 0;
            const b = (Math.random() * (canari.count + horses.count)) | 0;
            const tgt = b < canari.count ? [canari.x[b], canari.z[b]] : [horses.x[b - canari.count], horses.z[b - canari.count]];
            Object.assign(s, { t: Math.random() * 0.2, x0: inca.x[a], z0: inca.z[a], x1: tgt[0] + (Math.random() - 0.5) * 8, z1: tgt[1] + (Math.random() - 0.5) * 8 });
            s.dur = Math.hypot(s.x1 - s.x0, s.z1 - s.z0) / 35;
          }
          const x = s.x0 + (s.x1 - s.x0) * s.t;
          const z = s.z0 + (s.z1 - s.z0) * s.t;
          const d = Math.hypot(s.x1 - s.x0, s.z1 - s.z0);
          const y = ground3(x, z) + 1.6 + Math.sin(Math.PI * s.t) * d * 0.25;
          m.makeTranslation(x, y, z);
          stones.setMatrixAt(i, m);
        }
        stones.instanceMatrix.needsUpdate = true;
      });

      keepDraped(site, () => ground.drape());
      api.ready = true;
      setPhase(api.pending ?? "lines");
    },
  });

  // Inca line across the pass to the north (z < 0), the Spaniards and Cañari to the south.
  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(9);
    const { inca, maces, horses, foot, canari } = api.crowds;
    const block = (c, cx, cz, width, spacing, face) => {
      const cols = Math.ceil(width / spacing);
      for (let i = 0; i < c.count; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        c.visible[i] = 1;
        c.fallen[i] = 0;
        c.place(i, cx - width / 2 + col * spacing + (rand() - 0.5) * 0.6, cz + row * spacing * (face > 0 ? -1 : 1) + (rand() - 0.5) * 0.6, face > 0 ? Math.PI : 0);
      }
    };
    // face>0: facing south (Inca), else facing north.
    block(inca, 0, -90, 320, 1.2, 1);
    block(maces, 0, -75, 200, 1.2, 1);
    block(canari, -40, 80, 200, 1.2, -1);
    block(foot, 150, 85, 50, 1.5, -1);
    block(horses, 150, 110, 70, 3.5, -1);
    api.throwing = false;
    if (phase === "battle") {
      api.throwing = true;
      // Cavalry charges the Inca line, wheels, and charges again.
      for (let i = 0; i < horses.count; i++) {
        const tx = 120 + (rand() - 0.5) * 160;
        horses.route(i, [[tx, -60], [tx + (rand() - 0.5) * 60, 40], [tx, -55], [150 + (rand() - 0.5) * 70, 105]], 8, rand() * 1.5);
      }
      // The Cañari and the Inca front ranks close and fight.
      for (let i = 0; i < canari.count; i++) {
        const meet = -20 + (rand() - 0.5) * 20;
        canari.moveTo(i, canari.x[i] + (rand() - 0.5) * 6, meet + 6 + (i / canari.count) * 40, 2.2, 3 + rand() * 2);
        if (rand() < 0.06) setTimeout(() => api.phase === "battle" && (canari.fallen[i] = 1), (8 + rand() * 12) * 1000);
      }
      for (const c of [maces, inca]) {
        const front = c === maces ? c.count : c.count * 0.25;
        for (let i = 0; i < front; i++) {
          c.moveTo(i, c.x[i] + (rand() - 0.5) * 6, c.z[i] + 45 + rand() * 10, 2.2, 3 + rand() * 2);
          if (rand() < 0.08) setTimeout(() => api.phase === "battle" && (c.fallen[i] = 1), (8 + rand() * 14) * 1000);
        }
      }
      foot.visible.fill(1);
      for (let i = 0; i < foot.count; i++) foot.moveTo(i, foot.x[i] - 30 + (rand() - 0.5) * 10, foot.z[i] - 50, 2, 4 + rand());
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
