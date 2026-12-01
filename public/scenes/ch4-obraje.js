// A hacienda obraje in the central sierra, 17th century. Modeled on what is known of San Ildefonso
// (near Ambato; its workers came from Pelileo and Patate, Tardieu): the exact site and the plan are
// not known, so both are estimates. General features from the literature: weaving galpones with
// treadle looms, carding and spinning, dyeing, a fulling mill (batán) on a water channel, wool from the
// hacienda's flocks, cloth sent out by mule. Numbers of people are estimates.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped, smokeColumns } from "@scenes/engine";
import { Crowd, at, cyl, merge } from "@scenes/figures";
import {
  Batch, buildingMaterials, colonialHouse, church, aimSun, treeMeshes, woodTex,
  indioKind, indiaKind, caballeroKind, seatedKind, mulaKind, ovejaKind,
  matteGround, watchDrape,
} from "@scenes/ch4-kit";

// Near Pelileo, on level ground north of the town (estimate: the site of San Ildefonso is not known to us).
export const ORIGIN = [-78.5403, -1.2998];
const LIFT = 5;
const SIZE = 1600;

const fieldsTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(29);
    g.fillStyle = "#7b7a4a";
    g.fillRect(0, 0, w, h);
    const pal = ["#8a8452", "#6f763f", "#95885a", "#7f6e48", "#667240", "#a08e60"];
    for (let i = 0; i < 1500; i++) {
      g.save();
      g.translate(r() * w, r() * h);
      g.rotate(0.3 + (r() - 0.5) * 0.3);
      g.fillStyle = pal[(r() * pal.length) | 0];
      g.globalAlpha = 0.8;
      g.fillRect(-25, -15, 40 + r() * 70, 25 + r() * 45);
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 50000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "40,45,20" : "200,190,150"},${r() * 0.1})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    const px = (x) => ((x + SIZE / 2) / SIZE) * w;
    // Yard of packed earth around the buildings, the mule road out, and the acequia to the batán.
    g.fillStyle = "#9c8664";
    g.fillRect(px(-75), px(-60), px(75) - px(-75), px(70) - px(-60));
    g.strokeStyle = "rgba(150,128,96,0.95)";
    g.lineWidth = (6 / SIZE) * w;
    g.beginPath();
    g.moveTo(px(10), px(60));
    g.bezierCurveTo(px(40), px(200), px(140), px(380), px(200), px(800));
    g.stroke();
    g.strokeStyle = "rgba(60,80,90,0.95)";
    g.lineWidth = (2 / SIZE) * w;
    g.beginPath();
    g.moveTo(px(-700), px(-140));
    g.bezierCurveTo(px(-400), px(-120), px(-200), px(-90), px(-96), px(-62));
    g.stroke();
  });

// Warp threads stretched on the loom.
const warpTex = () =>
  canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#d9cfb8";
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 3) {
      g.fillStyle = `rgba(80,60,40,${0.15 + Math.random() * 0.2})`;
      g.fillRect(x, 0, 1, h);
    }
  });

export function ch4ObrajeLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch4-obraje",
    lngLat: ORIGIN,
    minZoom: 13,
    build(site) {
      const { sun, hemi } = addSun(site, { azimuth: 100, elevation: 45, color: 0xfff1dc, intensity: 2.5, range: 160 });
      api.sun = sun;
      const ground = drapedGround(site, SIZE, fieldsTex(), { segments: 130, lift: LIFT });
      Object.assign(ground.mesh.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      matteGround(ground);
      const gr = (x, z) => (site.groundAt(x, z) ?? 0) + LIFT;
      api.gr = gr;
      api.mats = buildingMaterials();
      api.trees = treeMeshes(site.root, 260, { seed: 8 });
      api.wood = new THREE.MeshStandardMaterial({ map: woodTex(11), roughness: 0.8 });
      api.warp = new THREE.MeshStandardMaterial({ map: warpTex(), roughness: 0.9, side: THREE.DoubleSide });

      // People.
      const tunic = (i, r) => new THREE.Color().setHSL(0.08, 0.15, 0.08 + r() * 0.1);
      const poncho = (i, r) => [new THREE.Color(0x7a2a20), new THREE.Color(0x3a4a6a), new THREE.Color(0x8a6a3a), new THREE.Color(0x5a4a3a)][(r() * 4) | 0];
      const mk = (kind, n, o) => {
        const c = new Crowd(site.root, kind, n, o);
        c.ground = gr;
        return c;
      };
      api.weavers = mk(seatedKind(), 24, { seed: 61, tint: tunic });
      api.spinners = mk(seatedKind(), 30, { seed: 62, tint: (i, r) => new THREE.Color().setHSL(0.62, 0.25, 0.12 + r() * 0.08) });
      api.men = mk(indioKind({ hat: true }), 40, { seed: 63, tint: tunic, tint2: poncho });
      api.women = mk(indiaKind({ load: true }), 24, { seed: 64, tint: (i, r) => new THREE.Color().setHSL(0.62, 0.25, 0.1 + r() * 0.06), tint2: poncho });
      api.boss = mk(caballeroKind({ cape: true }), 2, { seed: 65, tint: () => new THREE.Color(0x2a1e18) });
      api.mules = mk(mulaKind(), 16, { seed: 66, gait: 9, tint: (i, r) => new THREE.Color().setHSL(0.07, 0.35, 0.14 + r() * 0.16), tint2: (i, r) => new THREE.Color().setHSL(0.1, 0.3, 0.55 + r() * 0.2) });
      api.sheep = mk(ovejaKind(), 260, { seed: 67, gait: 4, tint: (i, r) => new THREE.Color().setHSL(0.1, 0.15, 0.72 + r() * 0.18) });
      api.crowds = [api.weavers, api.spinners, api.men, api.women, api.boss, api.mules, api.sheep];

      site.onUpdate((dt) => {
        for (const c of api.crowds) c.update(dt);
        if (api.wheel) api.wheel.rotation.x += dt * 1.2;
        api.wanderT = (api.wanderT ?? 0) + dt;
        if (api.wanderT > 1) {
          api.wanderT = 0;
          const s = api.sheep;
          for (let i = 0; i < s.count; i++) if (!s.moving[i] && Math.random() < 0.15) s.moveTo(i, s.x[i] + (Math.random() - 0.5) * 6, s.z[i] + (Math.random() - 0.5) * 6, 0.4);
        }
      });

      const redrape = () => {
        const ok = ground.drape();
        if (ok) buildAll(site);
        return ok;
      };
      keepDraped(site, redrape);
      watchDrape(site, ground, LIFT, redrape);
      api.ready = true;
      setPhase(api.pending ?? "telares");
    },
  });

  // Buildings, seated on the terrain once it is known.
  function buildAll(site) {
    if (api.group) site.root.remove(api.group);
    const gr = api.gr;
    const b = new Batch();
    const roofB = new Batch();
    const inB = new Batch();
    const r = rng(3);
    const white = new THREE.Color(0.93, 0.91, 0.86);
    const tile = new THREE.Color().setHSL(0.04, 0.4, 0.5);
    // Base level: the courtyard floor (lowest of its corners).
    const range = (bb, x, z, L, D, H, yaw, { roof = bb, ends = true, southTo = null } = {}) => {
      const base = Math.min(gr(x - L / 2, z - D / 2), gr(x + L / 2, z + D / 2), gr(x - L / 2, z + D / 2), gr(x + L / 2, z - D / 2));
      // Walls as four boxes so the interior is open when the roof comes off.
      const T = 0.7;
      for (const [lx, lz, w, d] of [[0, -D / 2 + T / 2, L, T], [0, D / 2 - T / 2, L, T], [-L / 2 + T / 2, 0, T, D], [L / 2 - T / 2, 0, T, D]])
        (southTo && lz > 0 && w > d ? southTo : b).box("plaster", { x: x + lx, y: base - 6, z: z + lz, w, h: H + 6, d, color: white, tv: 8, vOff: -6 });
      roof?.gable("teja", ends ? "plaster" : null, { x, y: base + H, z, L, D, yaw, o: 0.8, color: tile, endColor: white });
      return base;
    };
    // Courtyard ranges (estimate): the weaving galpón on the north, carding/spinning west, storerooms
    // east, the owner's house with a chapel on the south.
    const gal = range(b, 0, -32, 56, 11, 4.6, 0, { roof: roofB, southTo: roofB });
    api.galBase = gal;
    const bw = range(b, -34, 0, 11, 54, 3.8, 0, { roof: null });
    b.gable("teja", "plaster", { x: -34, y: bw + 3.8, z: 0, L: 54, D: 11, yaw: Math.PI / 2, color: tile, endColor: white });
    const be = range(b, 34, 0, 11, 54, 3.8, 0, { roof: null });
    b.gable("teja", "plaster", { x: 34, y: be + 3.8, z: 0, L: 54, D: 11, yaw: Math.PI / 2, color: tile, endColor: white });
    colonialHouse(b, { x: -8, z: 40, yaw: 0, W: 40, Dp: 9, ground: gr, storeys: 2, color: white, rand: r });
    church(b, { x: 22, z: 44, yaw: 0, L: 16, W: 8, H: 7, base: gr(22, 36), towers: 1, towerH: 11, front: "plaster", rand: r });
    // Courtyard: earth with a stone path; wool drying on lines (cloth strips).
    // Looms inside the galpón: posts, warp, breast beam (two rows of ten).
    api.looms = [];
    const loomPos = [];
    for (let row = 0; row < 2; row++)
      for (let k = 0; k < 10; k++) {
        const x = -24 + k * 5.2, z = -35 + row * 5.2;
        loomPos.push([x, z]);
        for (const [px, pz] of [[-0.75, -0.9], [0.75, -0.9], [-0.75, 0.9], [0.75, 0.9]])
          inB.box("wood", { x: x + px, y: gal, z: z + pz, w: 0.1, h: 1.8, d: 0.1, tu: 2, tv: 2 });
        inB.box("wood", { x, y: gal + 1.75, z: z - 0.9, w: 1.6, h: 0.1, d: 0.1, tu: 2, tv: 2 });
        inB.box("wood", { x, y: gal + 0.75, z: z + 0.9, w: 1.6, h: 0.12, d: 0.14, tu: 2, tv: 2 });
        inB.box("wood", { x, y: gal + 0.35, z: z + 1.4, w: 0.6, h: 0.45, d: 0.35, tu: 2, tv: 2 }); // bench
      }
    api.loomPos = loomPos;
    // Warp planes, as one mesh.
    const warpGeo = merge(loomPos.map(([x, z]) => at(new THREE.PlaneGeometry(1.4, 1.9), x, gal + 1.3, z, -1.15)));
    // Batán: a small mill house on the acequia with a vertical water wheel (estimate).
    range(b, -100, -64, 9, 7, 3.4, 0);
    const wb = gr(-96, -60);
    const wheel = new THREE.Mesh(merge([
      new THREE.CylinderGeometry(2.2, 2.2, 0.5, 16, 1, true).rotateZ(Math.PI / 2),
      ...[0, 1, 2, 3, 4, 5].map((k) => at(new THREE.BoxGeometry(0.12, 4.3, 0.2), 0, 0, 0, (k * Math.PI) / 6)),
    ]), api.wood);
    wheel.position.set(-95, wb + 1.2, -62);
    wheel.castShadow = true;
    // Dye vats in the east yard.
    for (const [x, z] of [[42, 38], [48, 40]]) b.geo("dark", new THREE.CylinderGeometry(0.9, 0.8, 1.0, 12).translate(0, 0.5, 0), { x, y: gr(x, z) - 0.1, z, color: new THREE.Color(0.25, 0.2, 0.3) });
    // Stone-walled sheep corral (estimate) on the slope above.
    for (const [x, z, w, d] of [[-60, -120, 70, 0.8], [-60, -80, 70, 0.8], [-95, -100, 0.8, 40], [-25, -100, 0.8, 40]])
      b.box("stone", { x, y: gr(x, z) - 3, z, w, h: 4.1, d, color: new THREE.Color(1, 1, 1) });

    const group = new THREE.Group();
    group.add(b.build(api.mats));
    api.roof = roofB.build(api.mats);
    api.inside = inB.build(api.mats, { shadows: true });
    const warps = new THREE.Mesh(warpGeo, api.warp);
    api.inside.add(warps);
    group.add(api.roof, api.inside, wheel);
    api.wheel = wheel;
    site.root.add(group);
    api.group = group;
    // Trees: capulí and aliso around the hacienda and along the acequia (estimate).
    const { trunk, crown } = api.trees;
    const m = new THREE.Matrix4();
    let n = 0;
    for (let i = 0; i < trunk.count; i++) {
      let x, z;
      if (i < 60) {
        const t = i / 60;
        x = -700 + t * 600;
        z = -140 + t * 70 + (r() - 0.5) * 12;
      } else {
        const a = r() * Math.PI * 2, d = 110 + r() * 600;
        x = Math.cos(a) * d;
        z = Math.sin(a) * d;
        if (Math.abs(x - 60) < 40 && z > 60) continue;
      }
      const s = 0.7 + r() * 0.5;
      m.compose(new THREE.Vector3(x, gr(x, z) - LIFT, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
      trunk.setMatrixAt(n, m);
      crown.setMatrixAt(n, m);
      crown.setColorAt(n, new THREE.Color().setHSL(0.24 + r() * 0.06, 0.3 + r() * 0.15, 0.25 + r() * 0.1));
      n++;
    }
    trunk.count = crown.count = n;
    trunk.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true;
    applyPhase();
  }

  function applyPhase() {
    if (!api.roof) return;
    const tel = api.phase === "telares";
    api.roof.visible = !tel;
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    applyPhase();
    const r = rng(phase === "telares" ? 3 : 5);
    for (const c of api.crowds) c.visible.fill(0);
    const W = api.weavers, Sp = api.spinners, Mn = api.men, Wo = api.women, B = api.boss, Mu = api.mules, Sh = api.sheep;
    // Weavers at the looms (inside the galpón), facing the warp.
    const looms = api.loomPos ?? [];
    for (let i = 0; i < Math.min(W.count, 20); i++) {
      W.visible[i] = 1;
      const [x, z] = looms[i] ?? [-24 + (i % 10) * 5.2, -35 + Math.floor(i / 10) * 5.2];
      W.place(i, x, z + 1.45, Math.PI);
    }
    // Spinners and carders in the courtyard, in rows along the west range.
    for (let i = 0; i < Sp.count; i++) {
      Sp.visible[i] = 1;
      Sp.place(i, -24 + (i % 6) * 2.2, -16 + Math.floor(i / 6) * 2.6, Math.PI / 2 + (r() - 0.5) * 0.4);
    }
    // Carriers of wool, water and cloth crossing the yard; overseer at the galpón door.
    for (let i = 0; i < 20; i++) {
      Mn.visible[i] = 1;
      Mn.place(i, (r() - 0.5) * 50, (r() - 0.5) * 36, r() * 6);
      Mn.route(i, [[(r() - 0.5) * 50, (r() - 0.5) * 36], [(r() - 0.5) * 50, (r() - 0.5) * 36]], 0.9, r() * 8);
    }
    for (let i = 0; i < 12; i++) {
      Wo.visible[i] = 1;
      Wo.place(i, 38 + r() * 14, 30 + r() * 14, r() * 6);
    }
    B.visible[0] = 1;
    B.place(0, 2, -24, Math.PI);
    B.visible[1] = 1;
    B.place(1, 10, 30, 0);
    // Flocks on the slopes above.
    for (let i = 0; i < Sh.count; i++) {
      Sh.visible[i] = 1;
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 90;
      Sh.place(i, -60 + Math.cos(a) * d * 1.4, -200 + Math.sin(a) * d, r() * 6);
    }
    if (phase === "recua") {
      // A mule train loaded with bales leaves along the road (to Riobamba, Guayaquil and Lima).
      for (let i = 0; i < Mu.count; i++) {
        Mu.visible[i] = 1;
        Mu.place(i, 12 + (i % 2) * 1.2, 66 + i * 3.2, 0);
        Mu.route(i, [[30, 140 + i * 3.2], [90, 280 + i * 3.2], [160, 520]], 1.1, 0);
      }
      for (let i = 20; i < 26; i++) {
        Mn.visible[i] = 1;
        Mn.place(i, 14, 62 + (i - 20) * 9, 0);
        Mn.route(i, [[31.5, 140 + (i - 20) * 9], [91, 280 + (i - 20) * 9], [161, 520]], 1.1, 0);
      }
      // Shepherds with the flock.
      for (let i = 26; i < 30; i++) {
        Mn.visible[i] = 1;
        Mn.place(i, -60 + (r() - 0.5) * 100, -200 + (r() - 0.5) * 80, r() * 6);
      }
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
