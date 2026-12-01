// Quito, 1534: Rumiñahui burns and empties the city; Benalcázar arrives at the ruins.
// The layout of Inca Quito is almost unknown (the Spanish city was built on top of it). Cieza:
// "in a hollow surrounded by high mountains", on a confined level space. Inca remains are known
// around San Francisco and on Itchimbía. Buildings here are an estimate, placed in those sectors.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, liftInstances, keepDraped, smokeColumns } from "@scenes/engine";
import { Crowd, clothTexture } from "@scenes/figures";
import { textLabel } from "@scenes/ch3-common";

// Plaza de San Francisco, where an Inca sector stood.
export const ORIGIN = [-78.5153, -0.2203];

const ashTex = (size) =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(34);
    g.fillStyle = "#6d7646";
    g.fillRect(0, 0, w, h);
    const pal = ["#76804c", "#677140", "#858a56", "#8f8458", "#5d6a3a"];
    for (let i = 0; i < 2400; i++) {
      g.save();
      g.translate(r() * w, r() * h);
      g.rotate((r() - 0.5) * 0.6);
      g.fillStyle = pal[(r() * pal.length) | 0];
      g.globalAlpha = 0.8;
      g.fillRect(-20 - r() * 30, -10 - r() * 15, 40 + r() * 60, 20 + r() * 30);
      g.restore();
    }
    g.globalAlpha = 1;
    const c = w / 2;
    // The burned town: ash and scorched earth around the center.
    const R = (520 / size) * w;
    const grad = g.createRadialGradient(c, c, R * 0.3, c, c, R);
    grad.addColorStop(0, "rgba(58,52,46,1)");
    grad.addColorStop(0.7, "rgba(80,70,58,0.9)");
    grad.addColorStop(1, "rgba(80,70,58,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 20000; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * R;
      g.fillStyle = `rgba(${20 + r() * 30},${18 + r() * 25},${15 + r() * 20},${r() * 0.4})`;
      g.fillRect(c + Math.cos(a) * d, c + Math.sin(a) * d, 2 + r() * 4, 2 + r() * 4);
    }
    // Royal road from the south (toward Latacunga and Tomebamba) and north.
    g.strokeStyle = "rgba(120,104,82,0.9)";
    g.lineWidth = (7 / size) * w;
    g.beginPath();
    const P = (x, z) => [c + (x / size) * w, c + (z / size) * w];
    [[0, 0], [120, 300], [220, 700], [260, 1300]].forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))));
    g.stroke();
    g.beginPath();
    [[0, 0], [-60, -500], [-120, -1300]].forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))));
    g.stroke();
  });

const stoneTex = () =>
  canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = "#5e554b";
    g.fillRect(0, 0, w, h);
    const r = rng(8);
    for (let y = 0; y < h; y += 12)
      for (let x = -r() * 20; x < w; x += 18 + r() * 14) {
        g.fillStyle = `hsl(28, 8%, ${28 + r() * 16}%)`;
        g.fillRect(x + 1, y + 1, 16 + r() * 10, 10);
      }
    // Soot from the fire.
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(10,8,6,0.75)");
    grad.addColorStop(1, "rgba(10,8,6,0.1)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });

export function quitoLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-quito",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      const rand = rng(1534);
      const { sun, hemi } = addSun(site, { azimuth: 70, elevation: 35, color: 0xfff0dd, intensity: 2.2, range: 500 });
      api.sun = sun;
      api.hemi = hemi;
      const SIZE = 2600;
      const ground = drapedGround(site, SIZE, ashTex(SIZE));

      // Burned compounds: roofless walls, thatch gone. Halls around the plaza (estimate) and houses.
      const stone = new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: 1 });
      const N = 320;
      const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
      // Four walls of a roofless house as one instanced shell: outer box minus inner, drawn as four thin boxes.
      const shell = (() => {
        const parts = [
          new THREE.BoxGeometry(1, 1, 0.08).translate(0, 0.5, 0.46),
          new THREE.BoxGeometry(1, 1, 0.08).translate(0, 0.5, -0.46),
          new THREE.BoxGeometry(0.08, 1, 1).translate(0.46, 0.5, 0),
          new THREE.BoxGeometry(0.08, 1, 1).translate(-0.46, 0.5, 0),
        ];
        const g = new THREE.BufferGeometry();
        const pos = [];
        const nor = [];
        const uv = [];
        for (const p of parts) {
          const q = p.toNonIndexed();
          pos.push(...q.attributes.position.array);
          nor.push(...q.attributes.normal.array);
          uv.push(...q.attributes.uv.array);
        }
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        return g;
      })();
      const houses = new THREE.InstancedMesh(shell, stone, N);
      houses.castShadow = houses.receiveShadow = true;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const placed = [];
      const hs = [];
      let n = 0;
      // Halls on the plaza: the large Inca buildings (kallankas) around an open square, an estimate.
      const halls = [
        [0, -48, 60, 12, 0],
        [-50, 0, 12, 55, 0],
        [50, 4, 12, 50, 0],
        [6, 52, 46, 11, 0],
      ];
      for (const [x, z, w, d] of halls) {
        m.compose(new THREE.Vector3(x, 0, z), q.identity(), new THREE.Vector3(w, 4.5, d));
        houses.setMatrixAt(n, m);
        hs.push(4.5);
        placed.push([x, z]);
        n++;
      }
      for (let tries = 0; n < N && tries < 30000; tries++) {
        const rr = 70 + Math.sqrt(rand()) * 430;
        const a = rand() * Math.PI * 2;
        // Two clusters: around the plaza and toward Itchimbía to the east.
        const cx = rand() < 0.3 ? 650 : 0;
        const x = Math.round((cx + Math.cos(a) * rr * (cx ? 0.45 : 1)) / 12) * 12 + (rand() - 0.5) * 3;
        const z = Math.round((Math.sin(a) * rr * (cx ? 0.45 : 1)) / 12) * 12 + (rand() - 0.5) * 3;
        if (Math.abs(x) < 70 && Math.abs(z) < 70) continue;
        if (placed.some(([px, pz]) => Math.abs(px - x) < 9 && Math.abs(pz - z) < 9)) continue;
        placed.push([x, z]);
        const w = 4.5 + rand() * 3;
        const d = 6 + rand() * 4;
        const h = 1.2 + rand() * 1.6; // burned walls, partly fallen
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.round(rand()) * (Math.PI / 2));
        m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, h, d));
        houses.setMatrixAt(n, m);
        hs.push(h);
        n++;
      }
      houses.count = n;
      site.root.add(houses);

      // Fires in the burning phase; smoke only when Benalcázar arrives.
      const firePts = [];
      for (let i = 0; i < 26; i++) firePts.push(placed[(rand() * placed.length) | 0]);
      api.fires = smokeColumns(site, firePts, { fire: true, height: 160 });
      api.smoulder = smokeColumns(site, firePts.slice(0, 10), { fire: false, height: 90 });

      // People leaving north with what they can carry (estimate: Rumiñahui's people and the city's).
      const leaving = new Crowd(site.root, "inca", 900, {
        seed: 21,
        extras: ["load"],
        tunic: clothTexture(),
        tint: (i, r) => new THREE.Color().setHSL(0.08 + r() * 0.05, 0.15 + r() * 0.2, 0.45 + r() * 0.3),
      });
      // Benalcázar: about 140 Spaniards, horse and foot (Prescott); the split is not recorded.
      const doublet = (i, r) => new THREE.Color().setHSL(0.05 + r() * 0.08, 0.2 + r() * 0.3, 0.14 + r() * 0.18);
      const horses = new Crowd(site.root, "horse", 60, {
        seed: 22,
        tint: (i, r) => new THREE.Color().setHSL(0.06, 0.45 + r() * 0.2, [0.1, 0.18, 0.26, 0.32, 0.65][(r() * 5) | 0]),
        tint2: doublet,
      });
      const foot = new Crowd(site.root, "spaniard", 80, { seed: 23, tint: doublet });
      // Cañari allies: number unknown; shown as 600.
      const canari = new Crowd(site.root, "inca", 600, {
        seed: 24,
        extras: ["canari"],
        tunic: clothTexture(),
        tint: (i, r) => new THREE.Color().setHSL(0.1, 0.25, 0.5 + r() * 0.2),
      });
      const ground3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;
      // 1535: Rumiñahui brought in as a prisoner (how and by whom is not in the sources we read).
      // A distinct dark-red tunic for him; plain tunics for others taken with him (estimate).
      const prisoners = new Crowd(site.root, "inca", 3, {
        seed: 25,
        tunic: clothTexture(),
        tint: (i) => new THREE.Color().setHSL(i === 0 ? 0.0 : 0.08, i === 0 ? 0.55 : 0.2, i === 0 ? 0.3 : 0.45),
      });
      const crowds = { leaving, horses, foot, canari, prisoners };
      // A label that follows Rumiñahui as he is led in.
      const tag = new THREE.Group();
      tag.add(textLabel("Rumiñahui, prisionero", { h: 1.6 }));
      site.root.add(tag);
      site.onUpdate(() => {
        tag.visible = api.phase === "end";
        if (!tag.visible) return;
        tag.children[0].rotation.y = (-site.map.getBearing() * Math.PI) / 180;
        tag.position.set(prisoners.x[0], ground3(prisoners.x[0], prisoners.z[0]) + 4.2, prisoners.z[0]);
      });
      for (const c of Object.values(crowds)) {
        c.ground = ground3;
        site.onUpdate((dt) => c.update(dt));
      }
      api.crowds = crowds;

      keepDraped(site, () => {
        const ok = ground.drape();
        liftInstances(site, houses, () => 1.0);
        return ok;
      });
      api.ready = true;
      setPhase(api.pending ?? "burning");
    },
  });

  // Road south toward Latacunga, as painted on the ground texture.
  const ROAD_S = [[0, 0], [120, 300], [220, 700], [260, 1300]];

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(5);
    const { leaving, horses, foot, canari, prisoners } = api.crowds;
    prisoners.visible.fill(phase === "end" ? 1 : 0);
    if (phase === "end") {
      // June 1535: the Spanish villa on the ruins. The fires are out; the garrison and the Cañari
      // stand around the old plaza while the prisoners are led in from the north. The execution
      // itself is not shown.
      api.fires.visible = false;
      api.smoulder.visible = false;
      api.sun.color.set(0xfff0dd);
      // A year after the fire: brighter light so the scene does not read as night.
      api.hemi.intensity = 1.6;
      leaving.visible.fill(0);
      const ring = (c, i, n, rad, jitter) => {
        const a = (i / n) * Math.PI * 2;
        const rr = rad + (rand() - 0.5) * jitter;
        c.place(i, Math.cos(a) * rr, Math.sin(a) * rr * 0.9, Math.atan2(-Math.cos(a), -Math.sin(a)));
      };
      canari.visible.fill(1);
      for (let i = 0; i < canari.count; i++) ring(canari, i, canari.count, 30, 10);
      foot.visible.fill(1);
      for (let i = 0; i < foot.count; i++) ring(foot, i, foot.count, 20, 4);
      horses.visible.fill(1);
      for (let i = 0; i < horses.count; i++) {
        if (i < 8) {
          // Riders escorting the prisoners down from the north.
          horses.place(i, -20 + (i % 2) * 6, -95 - Math.floor(i / 2) * 6, 0);
          horses.route(i, [[-12 + (i % 2) * 6, -40 - Math.floor(i / 2) * 5]], 1.1, 0);
        } else ring(horses, i, horses.count, 42, 6);
      }
      for (let i = 0; i < 3; i++) {
        prisoners.place(i, -9 + i * 1.2, -88, 0);
        prisoners.route(i, [[-9 + i * 1.2, -8]], 1.05, 0);
      }
      return;
    }
    api.hemi.intensity = 0.9;
    if (phase === "burning") {
      api.fires.visible = true;
      api.smoulder.visible = false;
      api.sun.color.set(0xffd0a0);
      for (const c of [horses, foot, canari]) c.visible.fill(0);
      leaving.visible.fill(1);
      for (let i = 0; i < leaving.count; i++) {
        const x = (rand() - 0.5) * 160;
        const z = (rand() - 0.5) * 160;
        leaving.place(i, x, z, Math.PI);
        // North along the royal road, out of the valley.
        leaving.route(i, [[-40 + (rand() - 0.5) * 30, -300], [-100 + (rand() - 0.5) * 40, -1100]], 1.1 + rand() * 0.4, rand() * 20);
      }
    } else {
      // "arrive": the city is empty and smouldering when the Spaniards come up from the south.
      api.fires.visible = false;
      api.smoulder.visible = true;
      api.sun.color.set(0xfff0dd);
      leaving.visible.fill(0);
      const along = (i, n, gap, start) => {
        const row = Math.floor(i / 4);
        const col = (i % 4) - 1.5;
        // Column on the road south of the city, head near the first houses.
        return [ROAD_S[1][0] + 20 + col * 1.4 + (row * gap) * 0.25, ROAD_S[1][1] + 60 + start + row * gap];
      };
      let k = 0;
      for (const [c, gap] of [[horses, 3], [foot, 1.3], [canari, 1.1]]) {
        c.visible.fill(1);
        for (let i = 0; i < c.count; i++) {
          const [x, z] = along(i, c.count, gap, k);
          c.place(i, x, z, Math.PI);
          const spread = [(rand() - 0.5) * 120, (rand() - 0.5) * 120];
          c.route(i, [[ROAD_S[1][0], ROAD_S[1][1]], [spread[0], 60 + spread[1]]], c === horses ? 2.6 : 1.8, 0);
        }
        k += (c.count / 4) * gap + 15;
      }
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
