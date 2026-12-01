// Alvarado's crossing of the snowy passes, 1534.
//
// Sources (see /capitulo-3/fuentes#alvarado):
//   Prescott (1847, from Oviedo and a 1536 inquiry in Guatemala): about 500 Spaniards, half of them
//     mounted; "many of the troopers were frozen stiff in their saddles"; "the Indians... perished by
//     hundreds"; the track marked by "fragments of dress, broken harness, golden ornaments"; the air
//     "filled for several days with thick clouds of earthy particles and cinders"; one fourth of the
//     Spaniards lost, "at least two thousand" Indian auxiliaries, many horses. He came out on the
//     table-land near Riobamba.
//   Cieza de León (1553, ch. 41 and 44): "it rained cinders for several days"; his men "cast aside gold
//     and precious emeralds, from want of strength to carry them".
//   Lovell, Death in the Snow (2022): some 500 Spaniards and about 2,000 Indigenous people from Guatemala
//     forced to go with him.
// The exact pass is not known. The model places it on the western slope of Chimborazo, below the
// Arenal (estimate), with the column climbing east toward the Riobamba side.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, liftInstances, keepDraped, billboard, faceCamera } from "@scenes/engine";
import { Crowd, at, cyl, sph, merge, clothTexture } from "@scenes/figures";
import { grainTex, andean, spaniard, horse, coatTint, doubletTint, goldMaterial, goldTint, redrape } from "@scenes/ch3-common";

export const ORIGIN = [-78.886, -1.47];

// The track: climbs east, winding a little.
const trackZ = (x) => 10 * Math.sin(x / 55) + 4 * Math.sin(x / 17);

const snowTex = (size) =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(1534);
    g.fillStyle = "#e9ecef";
    g.fillRect(0, 0, w, h);
    // Wind-shaped drifts: soft blue shadows and bright crests.
    for (let i = 0; i < 1800; i++) {
      const x = r() * w;
      const y = r() * h;
      g.fillStyle = r() < 0.5 ? `rgba(160,175,195,${0.05 + r() * 0.12})` : `rgba(255,255,255,${0.2 + r() * 0.3})`;
      g.beginPath();
      g.ellipse(x, y, 8 + r() * 40, 2 + r() * 8, -0.3 + (r() - 0.5) * 0.3, 0, Math.PI * 2);
      g.fill();
    }
    // Rock and tussock showing through.
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${70 + r() * 40},${66 + r() * 30},${60 + r() * 30},${0.25 + r() * 0.5})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2.5, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // Ash: a grey film over everything, heavier in streaks.
    for (let i = 0; i < 90000; i++) {
      g.fillStyle = `rgba(${80 + r() * 30},${76 + r() * 30},${72 + r() * 30},${r() * 0.22})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5);
    }
    // The trampled track: dark slush with footprints.
    const P = (x) => [w / 2 + (x / size) * w, h / 2 + (trackZ(x) / size) * h];
    for (let x = -size / 2; x < size / 2; x += 0.5) {
      const [px, py] = P(x);
      for (let k = 0; k < 3; k++) {
        g.fillStyle = `rgba(${90 + r() * 30},${86 + r() * 30},${84 + r() * 30},${0.15 + r() * 0.25})`;
        g.beginPath();
        g.ellipse(px + (r() - 0.5) * 3, py + (r() - 0.5) * (5.5 / size) * h, 1.2, 0.8, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  });

const softTex = (rgb, a = 1) =>
  canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, `rgba(${rgb},${a})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });

export function alvaradoLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-alvarado",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      const r = rng(34);
      // Overcast, ash-darkened light: a weak, cold sun and a strong grey sky fill.
      const { sun, hemi } = addSun(site, { azimuth: 100, elevation: 30, color: 0xc8ccd6, intensity: 0.9, range: 400 });
      hemi.color.set(0xd8dde6);
      hemi.groundColor.set(0x8a8a8a);
      hemi.intensity = 1.9;
      api.sun = sun;
      site.renderer.toneMappingExposure = 0.95;
      sun.shadow.mapSize.set(1024, 1024);
      const SIZE = 1600;
      const ground = drapedGround(site, SIZE, snowTex(SIZE), { segments: 140 });
      ground.mesh.material.roughness = 0.85;

      // Rocks through the snow.
      const NR = 500;
      const rockG = new THREE.IcosahedronGeometry(1, 1);
      { const p = rockG.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.7 + r() * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7, p.getZ(i) * k); } rockG.computeVertexNormals(); }
      const rocks = new THREE.InstancedMesh(rockG, new THREE.MeshStandardMaterial({ map: grainTex({ base: "#6d6963", palette: ["#55514c", "#85807a", "#5f5b56", "#958f86"], count: 3000, seed: 3 }), roughness: 0.95 }), NR);
      rocks.castShadow = rocks.receiveShadow = true;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const yUp = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < NR; i++) {
        let x;
        let z;
        do {
          x = (r() - 0.5) * 1100;
          z = (r() - 0.5) * 1100;
        } while (Math.abs(z - trackZ(x)) < 6);
        const s = 0.4 + r() ** 2 * 3;
        m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(yUp, r() * 6), new THREE.Vector3(s * (0.8 + r() * 0.6), s, s));
        rocks.setMatrixAt(i, m);
      }
      site.root.add(rocks);

      // The column. Each figure stands for several people (Prescott and Lovell: ~500 Spaniards,
      // about half mounted, and ~2,000 Indigenous people).
      const cottonTint = (i, rr) => new THREE.Color().setHSL(0.08 + rr() * 0.05, 0.05 + rr() * 0.15, 0.6 + rr() * 0.3);
      const blanket = (i, rr) => new THREE.Color().setHSL([0.0, 0.6, 0.08, 0.12][(rr() * 4) | 0], 0.2 + rr() * 0.3, 0.25 + rr() * 0.25);
      const carriers = new Crowd(site.root, andean(site, { tunic: clothTexture(), load: "bundle", pose: "carry", cloak: true }), 260, { seed: 41, tint: cottonTint, tint2: blanket });
      const foot = new Crowd(site.root, spaniard({ cape: true }), 110, { seed: 42, tint: doubletTint, tint2: (i, rr) => new THREE.Color().setHSL(0.08, 0.1 + rr() * 0.15, 0.12 + rr() * 0.2) });
      const riders = new Crowd(site.root, horse({ rider: true }), 60, { seed: 43, tint: coatTint, tint2: (i, rr) => new THREE.Color().setHSL(0.07, 0.15, 0.1 + rr() * 0.15) });
      const led = new Crowd(site.root, horse(), 24, { seed: 44, tint: coatTint });
      // The dead, half-buried: carriers, Spaniards and horses along the track (no gore).
      const deadC = new Crowd(site.root, andean(site, { tunic: clothTexture(), load: "bundle", cloak: true }), 70, { seed: 45, tint: cottonTint, tint2: blanket });
      const deadS = new Crowd(site.root, spaniard({ cape: true }), 14, { seed: 46, tint: doubletTint, tint2: (i, rr) => new THREE.Color().setHSL(0.08, 0.1, 0.15 + rr() * 0.1) });
      const deadH = new Crowd(site.root, horse({ lying: true }), 10, { seed: 47, tint: coatTint });
      const g3 = (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;
      const crowds = { carriers, foot, riders, led, deadC, deadS, deadH };
      for (const c of Object.values(crowds)) {
        c.ground = g3;
        site.onUpdate((dt) => c.update(dt));
      }
      api.crowds = crowds;

      // Snow drifted over the fallen, and things left on the track: bundles, harness, gold.
      const snowMat = new THREE.MeshStandardMaterial({ map: grainTex({ base: "#eef1f4", palette: ["#d8dde4", "#ffffff", "#8a8784"], count: 1500, size: [1, 2], seed: 5 }), roughness: 0.9 });
      const driftG = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
      const drifts = new THREE.InstancedMesh(driftG, snowMat, 100);
      drifts.receiveShadow = true;
      const bundles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 7, 5).scale(1.2, 0.7, 0.9), new THREE.MeshStandardMaterial({ map: grainTex({ base: "#8d7b5e", palette: ["#6a5a40", "#a89474", "#5a2f22"], count: 800, seed: 9 }), roughness: 1 }), 50);
      const goldBits = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, 0], [0.09, 0.01], [0.12, 0.1], [0.08, 0.2], [0.09, 0.22]].map(([a, b]) => new THREE.Vector2(a, b)), 8), goldMaterial(site), 16);
      bundles.castShadow = goldBits.castShadow = true;
      site.root.add(drifts, bundles, goldBits);
      api.props = { drifts, bundles, goldBits };

      // Falling ash and snow: point clouds in a box that follows nothing (the column stays in it).
      const fall = (n, color, size, speed, seed) => {
        const rr = rng(seed);
        const pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          pos[i * 3] = (rr() - 0.5) * 500;
          pos[i * 3 + 1] = rr() * 90;
          pos[i * 3 + 2] = (rr() - 0.5) * 400;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
        pts.frustumCulled = false;
        site.root.add(pts);
        return { pts, pos, speed, n };
      };
      api.falls = [fall(3500, 0x5a5550, 1.5, 1.2, 1), fall(2500, 0xf4f6f8, 2, 0.9, 2)];

      // Drifting cloud and ash haze close to the ground.
      const haze = new THREE.Group();
      site.root.add(haze);
      const hazeTex = softTex("150,150,152", 0.5);
      for (let i = 0; i < 26; i++) {
        const b = billboard(hazeTex, { opacity: 0.12 + r() * 0.14 });
        const s = 90 + r() * 140;
        b.scale.set(s, s * 0.45, 1);
        b.userData.p = [(r() - 0.5) * 700, 10 + r() * 50, (r() - 0.5) * 600, 0.6 + r() * 1.2];
        haze.add(b);
      }
      api.haze = haze;

      let t = 0;
      site.onUpdate((dt) => {
        t += dt;
        faceCamera(site, haze);
        for (const b of haze.children) {
          const [x, y, z, v] = b.userData.p;
          let xx = x + t * v * 2;
          xx = ((xx + 350) % 700 + 700) % 700 - 350;
          b.position.set(xx, (site.groundAt(xx, z) ?? 0) + y, z);
        }
        const gy = site.groundAt(0, 0) ?? 0;
        for (const f of api.falls) {
          const p = f.pos;
          for (let i = 0; i < f.n; i++) {
            let y = p[i * 3 + 1] - f.speed * dt * (0.7 + (i % 7) * 0.08);
            p[i * 3] += dt * 2.2;
            if (y < -40) y += 130;
            if (p[i * 3] > 250) p[i * 3] -= 500;
            p[i * 3 + 1] = y;
          }
          f.pts.geometry.attributes.position.needsUpdate = true;
          f.pts.position.y = gy;
        }
        // The living column trudges east along the track and wraps around out of view.
        for (const c of [carriers, foot, riders, led]) {
          for (let i = 0; i < c.count; i++) {
            if (!c.moving[i]) {
              const x = c.x[i] > 240 ? -240 : c.x[i] + 0.1;
              const nx = Math.min(245, x + 8);
              const off = c.userData?.[i] ?? 0;
              if (c.x[i] > 240) c.place(i, x, trackZ(x) + off, Math.PI / 2);
              c.moveTo(i, nx, trackZ(nx) + off, c.walk?.[i] ?? 0.6, 0);
            }
          }
        }
      });

      const drapeAll = () => {
        const ok = ground.drape();
        liftInstances(site, rocks, () => 0.9);
        liftInstances(site, drifts, () => 1.05);
        liftInstances(site, bundles, () => 1.25);
        liftInstances(site, goldBits, () => 1.2);
        return ok;
      };
      keepDraped(site, drapeAll);
      redrape(site, drapeAll);
      api.ready = true;
      setPhase(api.pending ?? "pass");
    },
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const r = rng(11);
    const { carriers, foot, riders, led, deadC, deadS, deadH } = api.crowds;
    // Order of march (estimate): riders ahead, foot, the carriers, led horses among them. 2–3 abreast.
    let x = 230;
    const lay = (c, gap, lanes, walk) => {
      c.userData = [];
      c.walk = new Float32Array(c.count);
      for (let i = 0; i < c.count; i++) {
        const lane = (i % lanes) - (lanes - 1) / 2;
        x -= gap / lanes + (r() < 0.06 ? 4 + r() * 8 : 0);
        if (x < -240) x += 480;
        const off = lane * 1.3 + (r() - 0.5) * 0.6;
        c.userData[i] = off;
        c.walk[i] = walk * (0.7 + r() * 0.5);
        c.place(i, x, trackZ(x) + off, Math.PI / 2);
        // Some stand still, spent.
        if (r() < 0.12) c.walk[i] = 0.05;
      }
    };
    lay(riders, 4.2, 2, 0.6);
    lay(foot, 1.9, 3, 0.55);
    lay(led, 4, 1, 0.5);
    lay(carriers, 1.6, 2, 0.5);
    // The fallen, just off the track, half under the snow.
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const yUp = new THREE.Vector3(0, 1, 0);
    let d = 0;
    let b = 0;
    const drift = (px, pz, sx, sy, sz, rot) => {
      if (d >= api.props.drifts.count) return;
      m.compose(new THREE.Vector3(px, 0, pz), q.setFromAxisAngle(yUp, rot), new THREE.Vector3(sx, sy, sz));
      api.props.drifts.setMatrixAt(d++, m);
    };
    for (const [c, sink] of [[deadC, -0.18], [deadS, -0.2]])
      for (let i = 0; i < c.count; i++) {
        const xx = (r() - 0.5) * 460;
        const side = r() < 0.5 ? -1 : 1;
        const zz = trackZ(xx) + side * (2.5 + r() * 5);
        const h = r() * 6.3;
        c.place(i, xx, zz, h);
        c.fallen[i] = 1;
        c.y[i] = sink;
        // A drift across the body, leaving head or legs showing.
        drift(xx + Math.sin(h) * 0.5, zz + Math.cos(h) * 0.5, 0.7, 0.32, 0.9, h);
        if (b < api.props.bundles.count && r() < 0.6) {
          m.compose(new THREE.Vector3(xx + (r() - 0.5) * 2.5, 0, zz + (r() - 0.5) * 2.5), q.setFromAxisAngle(yUp, r() * 6), new THREE.Vector3(1, 1, 1));
          api.props.bundles.setMatrixAt(b++, m);
        }
      }
    for (let i = 0; i < deadH.count; i++) {
      const xx = (r() - 0.5) * 440;
      const zz = trackZ(xx) + (r() < 0.5 ? -1 : 1) * (4 + r() * 5);
      const h = r() * 6.3;
      deadH.place(i, xx, zz, h);
      deadH.y[i] = -0.3;
      drift(xx + Math.cos(h) * 0.6, zz - Math.sin(h) * 0.6, 1.3, 0.5, 1.6, h);
    }
    api.props.bundles.count = b;
    // "Golden ornaments" dropped on the track (Prescott; Cieza: gold and emeralds cast aside).
    for (let i = 0; i < api.props.goldBits.count; i++) {
      const xx = (r() - 0.5) * 400;
      m.compose(new THREE.Vector3(xx, 0, trackZ(xx) + (r() - 0.5) * 6), q.setFromEuler(new THREE.Euler(1.3, r() * 6, 0)), new THREE.Vector3(1, 1, 1));
      api.props.goldBits.setMatrixAt(i, m);
      api.props.goldBits.setColorAt(i, goldTint(i, r));
    }
    api.props.drifts.count = d;
    for (const mesh of Object.values(api.props)) mesh.instanceMatrix.needsUpdate = true;
    // Re-seat the props on the terrain if it is already loaded.
    const site = layer;
    if (site.altitude != null) {
      liftInstances(site, api.props.drifts, () => 1.05);
      liftInstances(site, api.props.bundles, () => 1.25);
      liftInstances(site, api.props.goldBits, () => 1.2);
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
