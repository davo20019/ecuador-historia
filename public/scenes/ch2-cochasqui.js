// Cochasquí, on the slopes of Mojanda (about 3,040 m): a Caranqui center of truncated earthen pyramids.
//
// Sources (see /capitulo-2/fuentes.html):
// - Site descriptions: 15 truncated pyramids, nine of them with a long access ramp (T-shaped plan),
//   and at least 15 burial mounds (tolas); built by the Caranqui c. 1250–1525.
// - Sarmiento de Gamboa (1572), ch. 60: Huayna Cápac came to "the fortresses of Carangui and Cochisque";
//   at Cochisque he "met with a stubborn resistance by valiant men, and many were killed on both
//   sides. At length the place was taken", and the survivors fled to the fortress of Carangui.
// Not in the sources: size, height and arrangement of each pyramid, the houses, the course of the
// fight. All of that is an estimate here.
import * as THREE from "three";
import { SiteLayer, rng, addSun, drapedGround, liftInstances } from "@scenes/engine";
import { Crowd, clothTexture, checkerTunic } from "@scenes/figures";
import {
  materials, Arch, roundHouse, seat, plants, groundTex, paintPath, pyramid, idle, autoDrape, clearGroup, dyed, womanParts,
 lazy, matteGround, lam,
} from "@scenes/ch2-common";

export const ORIGIN = [-78.3103, 0.0567];

const SIZE = 2000;
// [x, z, w, d, h, ramp side, ramp length] — estimate. The terrain rises to the north-east.
const PYR = [
  [0, 0, 80, 70, 14, "w", 150],
  [120, -60, 70, 60, 12, "w", 120],
  [-110, 70, 55, 50, 9, "w", 100],
  [60, 120, 60, 55, 10, "s", 110],
  [-60, -120, 50, 45, 8, "w", 90],
  [200, 40, 45, 40, 7, null, 0],
  [-200, -30, 40, 36, 6, "s", 70],
  [150, -170, 42, 40, 7, null, 0],
  [-10, 230, 38, 34, 6, null, 0],
];

function ground(size) {
  return groundTex(size, {
    seed: 31,
    base: "#7a7a4c",
    palette: ["#857f50", "#8f8a58", "#73743f", "#9a8a5e", "#80864f", "#6b6c3a", "#a69463"],
    fields: 1500,
    paint(g, P, S, r) {
      // Dry páramo grass around the center; paths between the mounds.
      for (let i = 0; i < 30000; i++) {
        const [x, z] = P((r() - 0.5) * size, (r() - 0.5) * size);
        g.fillStyle = `hsla(${45 + r() * 20}, ${25 + r() * 20}%, ${40 + r() * 20}%, ${r() * 0.25})`;
        g.fillRect(x, z, 1 + r() * 2, 1 + r() * 2);
      }
      paintPath(g, P, S, [[-900, 500], [-400, 250], [-200, 120], [0, 60], [200, 0], [600, -150], [900, -300]], 3.5, "rgba(130,112,84,0.85)");
      paintPath(g, P, S, [[-700, -600], [-300, -250], [-150, -60], [0, 0]], 2.5, "rgba(130,112,84,0.7)");
    },
  });
}

export function cochasquiLayer() {
  const api = { phase: null, groups: {} };
  const layer = new SiteLayer({
    id: "site-ch2-cochasqui",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      lazy(site, () => {
        const rand = rng(1505);
        const { sun, hemi } = addSun(site, { azimuth: 110, elevation: 26, color: 0xfff0d8, intensity: 2.2, range: 380 });
        hemi.intensity = 1.1;
        Object.assign(api, { site, sun, hemi });
        sun.shadow.mapSize.set(1536, 1536);
        const gr = matteGround(drapedGround(site, SIZE, ground(SIZE), { segments: 200 }));
        api.mats = materials();
        const tus = [];
        for (let i = 0; i < 6000; i++) {
          const x = (rand() - 0.5) * 900;
          const z = (rand() - 0.5) * 900;
          const blocked = PYR.some(([px, pz, w, d, , side, len]) => {
            if (Math.abs(x - px) < w / 2 + 4 && Math.abs(z - pz) < d / 2 + 4) return true;
            if (side === "w" && x < px && x > px - w / 2 - len && Math.abs(z - pz) < 6) return true;
            return side === "s" && z > pz && z < pz + d / 2 + len && Math.abs(x - px) < 6;
          });
          if (blocked) continue;
          tus.push([x, z]);
        }
        api.tussocks = plants(site.root, tus, rand, "tussock");

        const g3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;
        const cloth = clothTexture();
        const C = {
          // Huayna Cápac's army: checkered tunics for the Inca guard, others in plain colors.
          inca: new Crowd(site.root, "inca", 1800, { seed: 51, extras: ["mace"], tunic: cloth, tint: dyed([1, 2, 2, 1, 3, 2, 2, 1, 1]) }),
          guard: new Crowd(site.root, "inca", 300, { seed: 52, extras: ["pike"], tunic: checkerTunic(), tint: dyed([3, 0, 0, 0, 0, 0, 0, 0, 0]) }),
          // Caranqui defenders (dress: estimate).
          def: new Crowd(site.root, "inca", 1100, { seed: 53, tunic: cloth, tint: dyed([4, 3, 3, 1, 1, 0, 1, 0, 2]) }),
          women: new Crowd(site.root, womanParts(), 120, { seed: 54, tint: dyed([1, 3, 3, 3, 1, 1, 0, 1, 0]), tint2: dyed() }),
        };
        for (const c of Object.values(C)) {
          c.ground = (x, z) => api.topAt?.(x, z) ?? g3(x, z);
          site.onUpdate((dt) => c.update(dt));
        }
        idle(site, C.def);
        api.C = C;

        // Sling stones on ballistic arcs.
        const NS = 260;
        const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.06, 0), lam({ color: 0x3a3530 }), NS);
        stones.frustumCulled = false;
        site.root.add(stones);
        const S = Array.from({ length: NS }, () => ({ t: 1, a: [0, 0, 0], b: [0, 0, 0], dur: 1 }));
        const m = new THREE.Matrix4();
        site.onUpdate((dt) => {
          for (let i = 0; i < NS; i++) {
            const s = S[i];
            s.t += dt / s.dur;
            if (s.t >= 1) {
              if (api.phase !== "siege") {
                m.makeScale(0, 0, 0);
                stones.setMatrixAt(i, m);
                continue;
              }
              const up = Math.random() < 0.6;
              const A = up ? C.def : C.inca;
              const Bc = up ? C.inca : C.def;
              const ia = (Math.random() * A.count) | 0;
              const ib = (Math.random() * Bc.count * 0.4) | 0;
              if (!A.visible[ia] || A.fallen[ia]) continue;
              const ya = A.ground(A.x[ia], A.z[ia]) + 1.7;
              const yb = Bc.ground(Bc.x[ib], Bc.z[ib]) + 1;
              Object.assign(s, { t: 0, a: [A.x[ia], ya, A.z[ia]], b: [Bc.x[ib] + (Math.random() - 0.5) * 6, yb, Bc.z[ib] + (Math.random() - 0.5) * 6] });
              s.dur = Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]) / 30 + 0.3;
            }
            const d = Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]);
            m.makeTranslation(s.a[0] + (s.b[0] - s.a[0]) * s.t, s.a[1] + (s.b[1] - s.a[1]) * s.t + Math.sin(Math.PI * s.t) * d * 0.22, s.a[2] + (s.b[2] - s.a[2]) * s.t);
            stones.setMatrixAt(i, m);
          }
          stones.instanceMatrix.needsUpdate = true;
        });

        api.archRoot = new THREE.Group();
        site.root.add(api.archRoot);
        autoDrape(site, () => {
          if (!gr.drape()) return false;
          liftInstances(site, api.tussocks, () => 1.0);
          clearGroup(api.archRoot);
          buildArch(site);
          api.built = true;
          if (api.phase) setPhase(api.phase, true);
          return true;
        });
        api.ready = true;
        setPhase(api.pending ?? "siege");
      });
    },
  });

  function buildArch(site) {
    const arch = new Arch(api.archRoot, api.mats);
    api.tops = [];
    for (const [x, z, w, d, h, side, len] of PYR) {
      const y = seat(site, x, z, w, d);
      if (y == null) continue;
      // Height measured from the lowest corner; on the uphill side the mound looks lower.
      pyramid(arch, "main", { x, z, y, w, d, h, slope: 0.9, ramp: side ? { side, len, width: 7 } : null });
      const tw = w - 2 * h * 0.9;
      const td = d - 2 * h * 0.9;
      api.tops.push({ x, z, hw: tw / 2, hd: td / 2, y: y + h });
      // A round house with a thatched roof on top of the larger mounds (estimate).
      if (w >= 55) roundHouse(arch, { x: x + tw * 0.15, z: z - td * 0.1, y: y + h, r: Math.min(5, tw * 0.18), h: 2.6, group: "main", mat: "field", door: Math.PI / 2 });
    }
    // Houses of the settlement below the mounds (round, thatched), estimate.
    const rand = rng(4);
    let n = 0;
    for (let tries = 0; n < 40 && tries < 3000; tries++) {
      const x = -450 + rand() * 300;
      const z = -250 + rand() * 600;
      const y = seat(site, x, z, 7, 7);
      if (y == null) continue;
      roundHouse(arch, { x, z, y, r: 2.8 + rand() * 0.8, h: 2.2, group: "main", mat: "field", door: rand() * 6 });
      n++;
    }
    api.groups = arch.finish();
    api.topAt = (x, z) => {
      for (const t of api.tops) if (Math.abs(x - t.x) < t.hw && Math.abs(z - t.z) < t.hd) return t.y;
      return null;
    };
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(23);
    const C = api.C;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      c.fallen.fill(0);
      for (let i = 0; i < c.count; i++) c.moving[i] = 0;
    }
    // Defenders on the mound tops and ramps (if the mounds are built), and in front of them.
    const tops = api.tops ?? [];
    for (let i = 0; i < C.def.count; i++) {
      C.def.visible[i] = 1;
      let x;
      let z;
      if (tops.length && i < 500) {
        const t = tops[i % tops.length];
        x = t.x + (rand() - 0.5) * 2 * t.hw * 0.9;
        z = t.z + (rand() - 0.5) * 2 * t.hd * 0.9;
      } else {
        x = -120 + (rand() - 0.5) * 120;
        z = -40 + rand() * 200;
      }
      C.def.place(i, x, z, -Math.PI / 2 - 0.5 + (rand() - 0.5) * 0.6);
      if (i >= 500 && rand() < 0.07) C.def.fallen[i] = 1;
    }
    for (let i = 0; i < C.women.count; i++) {
      C.women.visible[i] = 1;
      const t = tops[i % Math.max(1, tops.length)] ?? { x: 100, z: -80, hw: 8, hd: 8 };
      C.women.place(i, t.x + (rand() - 0.5) * t.hw, t.z + (rand() - 0.5) * t.hd, rand() * 6.28);
    }
    // The Inca army comes up from the south-west in columns and closes on the defenders.
    for (let i = 0; i < C.inca.count; i++) {
      C.inca.visible[i] = 1;
      const col = i % 60;
      const row = Math.floor(i / 60);
      const x = -330 - row * 1.4 + (rand() - 0.5);
      const z = -90 + col * 1.6 + (rand() - 0.5) + row * 0.6;
      C.inca.place(i, x, z, Math.PI / 2 - 0.3);
      if (row < 10) {
        C.inca.moveTo(i, x + 130 + rand() * 30, z + 10, 2.0, 1 + rand() * 3);
        if (rand() < 0.06) C.inca.fallen[i] = 1;
      } else C.inca.moveTo(i, x + 70, z, 1.4, 2 + rand() * 4);
    }
    for (let i = 0; i < C.guard.count; i++) {
      C.guard.visible[i] = 1;
      const col = i % 20;
      const row = Math.floor(i / 20);
      C.guard.place(i, -420 - row * 1.4, 0 + col * 1.5, Math.PI / 2 - 0.3);
      C.guard.moveTo(i, -360 - row * 1.4, 10 + col * 1.5, 1.2, 3);
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
