// Pichincha, August–December 1737: the hut of the geodesic party near the summit.
// Juan y Ulloa (1748): a hut so small "we could hardly all creep into it", on a crag above the
// highest part of the páramo; often coated with ice and snow, so men went out with shovels to clear
// the roof; observations began 14 August 1737; wooden signals were blown down or carried off, so the
// tents themselves served as signals. The exact spot is not known: the model puts it just east of the
// Rucu Pichincha summit (estimate).
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped, billboard, faceCamera } from "@scenes/engine";
import { Crowd, at, cyl, merge } from "@scenes/figures";
import { Batch, buildingMaterials, caballeroKind, indioKind, woodTex, stoneTex, thatchTex, matteGround, watchDrape } from "@scenes/ch4-kit";

export const ORIGIN = [-78.5667, -0.1627];
const LIFT = 5;

const snowTex = () =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(73);
    g.fillStyle = "#5f5a52";
    g.fillRect(0, 0, w, h);
    // Scree and rock: many small irregular stones, and long streaks down the slope.
    for (let i = 0; i < 26000; i++) {
      const x = r() * w, y = r() * h, s = 1 + r() * 4;
      g.fillStyle = `hsl(${20 + r() * 25}, ${4 + r() * 8}%, ${22 + r() * 26}%)`;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) g.lineTo(x + (r() - 0.5) * s * 2, y + (r() - 0.5) * s * 2);
      g.fill();
    }
    // Páramo grass lower down (toward the edges).
    for (let i = 0; i < 30000; i++) {
      const x = r() * w, y = r() * h;
      const d = Math.hypot(x - w / 2, y - h / 2) / (w / 2);
      if (r() > (d - 0.35) * 2) continue;
      g.fillStyle = `hsla(${42 + r() * 18}, ${25 + r() * 20}%, ${30 + r() * 18}%, 0.6)`;
      g.fillRect(x, y, 1 + r() * 2, 2 + r() * 4);
    }
    // Snow: value noise at two scales (small random canvases scaled up smoothly), heavier near the summit.
    const noise = (n, seed) => {
      const c = document.createElement("canvas");
      c.width = c.height = n;
      const x = c.getContext("2d");
      const rr = rng(seed);
      const img = x.createImageData(n, n);
      for (let i = 0; i < n * n; i++) {
        const px = i % n, py = (i / n) | 0;
        const d = Math.hypot(px / n - 0.5, py / n - 0.5) * 2;
        const v = rr() * 1.3 - d * 0.9;
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 240;
        img.data[i * 4 + 3] = Math.max(0, Math.min(255, v * 255 * 1.6 - 60));
      }
      x.putImageData(img, 0, 0);
      return c;
    };
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.globalAlpha = 0.9;
    g.drawImage(noise(40, 3), 0, 0, w, h);
    g.globalAlpha = 0.6;
    g.drawImage(noise(160, 4), 0, 0, w, h);
    g.globalAlpha = 0.35;
    g.drawImage(noise(512, 5), 0, 0, w, h);
    g.globalAlpha = 1;
    // Rocks sticking out of the snow.
    for (let i = 0; i < 5000; i++) {
      const x = r() * w, y = r() * h, s2 = 0.8 + r() * 2.2;
      g.fillStyle = `hsla(${20 + r() * 25}, 6%, ${22 + r() * 22}%, ${0.35 + r() * 0.4})`;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) g.lineTo(x + (r() - 0.5) * s2 * 2, y + (r() - 0.3) * s2 * 2);
      g.fill();
    }
  });

export function ch4PichinchaLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch4-pichincha",
    lngLat: ORIGIN,
    minZoom: 13,
    build(site) {
      // Overcast, cold light.
      const { sun, hemi } = addSun(site, { azimuth: 110, elevation: 30, color: 0xe8eef8, intensity: 1.6, range: 120 });
      hemi.intensity = 1.2;
      const SIZE = 1400;
      const ground = drapedGround(site, SIZE, snowTex(), { segments: 140, lift: LIFT });
      Object.assign(ground.mesh.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      matteGround(ground);
      const gr = (x, z) => (site.groundAt(x, z) ?? 0) + LIFT;
      api.gr = gr;
      // The hut sits 60 m east of the summit point, below the crest (estimate).
      const HX = 60, HZ = 10;
      const hut = new THREE.Group();
      site.root.add(hut);
      const stone = new THREE.MeshStandardMaterial({ map: stoneTex(14, 0.8), roughness: 1 });
      const thatch = new THREE.MeshStandardMaterial({ map: thatchTex(), roughness: 1 });
      const snow = new THREE.MeshStandardMaterial({ color: 0xf2f5f8, roughness: 0.6 });
      const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8 + 6, 3.2).translate(0, 0.9 - 3, 0), stone);
      const roofG = new THREE.ConeGeometry(3.3, 1.9, 4, 1).rotateY(Math.PI / 4).scale(1.05, 1, 0.8).translate(0, 1.8 + 0.95, 0);
      const roof = new THREE.Mesh(roofG, thatch);
      const roofSnow = new THREE.Mesh(roofG.clone().scale(1.02, 1.02, 1.02).translate(0, 0.08, 0), snow);
      roofSnow.material = snow.clone();
      roofSnow.material.transparent = true;
      roofSnow.material.opacity = 0.85;
      const door = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.3).translate(0, 0.65, 1.61), new THREE.MeshBasicMaterial({ color: 0x120e0a }));
      for (const m of [walls, roof, roofSnow]) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
      hut.add(walls, roof, roofSnow, door);
      hut.rotation.y = 1.4;
      api.hut = hut;
      api.roofSnow = roofSnow;
      // Tents used as signals, on the crest (positions estimated).
      const canvasM = new THREE.MeshStandardMaterial({ color: 0xe7e0cc, roughness: 0.95 });
      api.tents = [];
      for (const [x, z] of [[-10, -6], [4, 22], [18, -18]]) {
        const t = new THREE.Mesh(new THREE.ConeGeometry(2.0, 2.8, 8).translate(0, 1.4, 0), canvasM);
        t.castShadow = true;
        t.userData.p = [x, z];
        site.root.add(t);
        api.tents.push(t);
      }
      // Quadrant on its stand.
      const wood = new THREE.MeshStandardMaterial({ map: woodTex(9), roughness: 0.8 });
      const brass = new THREE.MeshStandardMaterial({ color: 0xc8a040, metalness: 0.85, roughness: 0.35 });
      const quad = new THREE.Group();
      quad.add(new THREE.Mesh(merge([at(cyl(0.03, 0.03, 1.4, 5), -0.3, 0.65, 0, 0, 0, 0.25), at(cyl(0.03, 0.03, 1.4, 5), 0.3, 0.65, 0, 0, 0, -0.25), at(cyl(0.03, 0.03, 1.4, 5), 0, 0.65, -0.3, -0.25, 0, 0)]), wood));
      const arc = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.04, 16, 1, false, 0, Math.PI / 2).rotateX(Math.PI / 2), brass);
      arc.position.y = 1.35;
      quad.add(arc);
      quad.userData.p = [HX - 9, HZ + 5];
      site.root.add(quad);
      api.tents.push(quad);

      // Men: two observers in capes, helpers shovelling snow off the roof and around the hut.
      api.sabios = new Crowd(site.root, caballeroKind({ cape: true }), 3, { seed: 51, tint: () => new THREE.Color(0x2a2522) });
      const shovelPart = { geo: merge([at(cyl(0.02, 0.02, 1.2, 4), 0.25, 0.9, 0.25, 0.7, 0, 0), at(new THREE.BoxGeometry(0.25, 0.03, 0.3), 0.25, 0.45, 0.68, 0.7, 0, 0)]), mat: wood };
      api.helpers = new Crowd(site.root, [...indioKind({ hat: true }), shovelPart], 6, {
        seed: 52,
        tint: () => new THREE.Color(0x1c1814),
        tint2: (i, r) => [new THREE.Color(0x7a2a20), new THREE.Color(0x3a4a6a), new THREE.Color(0x6a5a3a)][(r() * 3) | 0],
      });
      for (const c of [api.sabios, api.helpers]) c.ground = gr;

      // Falling snow and drifting cloud.
      const flake = canvasTexture(32, 32, (g, w, h) => {
        const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        grad.addColorStop(0, "rgba(255,255,255,1)");
        grad.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      });
      const cloud = canvasTexture(128, 128, (g, w, h) => {
        const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        grad.addColorStop(0, "rgba(235,238,242,0.55)");
        grad.addColorStop(1, "rgba(235,238,242,0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      });
      api.fx = new THREE.Group();
      site.root.add(api.fx);
      const r = rng(5);
      api.flakes = [];
      for (let i = 0; i < 400; i++) {
        const b = billboard(flake, { opacity: 0.9 });
        b.scale.set(0.25, 0.25, 1);
        api.fx.add(b);
        api.flakes.push({ b, x: HX + (r() - 0.5) * 120, z: HZ + (r() - 0.5) * 120, y: r() * 40, v: 1 + r() * 1.5 });
      }
      api.clouds = [];
      for (let i = 0; i < 0; i++) {
        const b = billboard(cloud, { opacity: 0.6 });
        const s = 60 + r() * 80;
        b.scale.set(s, s * 0.5, 1);
        api.fx.add(b);
        api.clouds.push({ b, x: -300 + r() * 600, z: -250 + r() * 500, y: 20 + r() * 50, v: 3 + r() * 3 });
      }

      site.onUpdate((dt) => {
        for (const c of [api.sabios, api.helpers]) c.update(dt);
        faceCamera(site, api.fx);
        const gy = gr(HX, HZ);
        for (const f of api.flakes) {
          f.y -= f.v * dt;
          if (f.y < 0) f.y += 40;
          f.b.position.set(f.x + Math.sin(f.y * 0.3) * 0.6, gy + f.y, f.z);
        }
        for (const c of api.clouds) {
          c.x += c.v * dt;
          if (c.x > 320) c.x -= 640;
          c.b.position.set(c.x, gy + c.y, c.z);
        }
        // Shovellers on the roof: a small bob.
        api.t = (api.t ?? 0) + dt;
        for (let i = 0; i < 2; i++) api.helpers.y[i] = 2.1 + Math.abs(Math.sin(api.t * 2 + i)) * 0.08;
      });

      const redrape = () => {
        const ok = ground.drape();
        // Seat the hut on the lowest ground under it; walls go 6 m down.
        const ys = [[-2, -2], [2, -2], [2, 2], [-2, 2]].map(([x, z]) => gr(HX + x, HZ + z));
        hut.position.set(HX, Math.min(...ys), HZ);
        for (const t of api.tents) {
          const [x, z] = t.userData.p;
          t.position.set(x, gr(x, z) - 0.1, z);
        }
        return ok;
      };
      keepDraped(site, redrape);
      watchDrape(site, ground, LIFT, redrape);
      api.H = [HX, HZ];
      api.ready = true;
      setPhase(api.pending ?? "hut");
    },
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const [HX, HZ] = api.H;
    const S = api.sabios, Hh = api.helpers;
    S.place(0, HX - 8.5, HZ + 6.2, -1.2);
    S.place(1, HX - 7, HZ + 4, -2.0);
    S.place(2, HX + 1, HZ + 3.2, 1.4);
    // Two on the roof clearing snow, others around the hut.
    Hh.place(0, HX - 0.6, HZ - 0.3, 0.4);
    Hh.place(1, HX + 0.8, HZ + 0.4, 2.6);
    Hh.ground = (x, z) => (x === Hh.x[0] || x === Hh.x[1] ? api.hut.position.y : api.gr(x, z));
    for (let i = 2; i < 6; i++) Hh.place(i, HX - 4 + i * 1.5, HZ + 4 + (i % 2) * 2, i);
    // Roof helpers stand on the hut walls (2.1 m) via their y offset.
    Hh.y[0] = Hh.y[1] = 2.1;
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
