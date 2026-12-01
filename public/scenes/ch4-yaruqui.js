// The Yaruquí baseline of the French Geodesic Mission, 1736, and the Oyambaro pyramid, 1740s.
// Juan y Ulloa (1748): the base lay "four leagues to the N.E." of Quito, 249 toises lower; measuring
// it took the rest of 1736, made "very difficult and fatiguing" by sun, wind and rain, with dangerous
// whirlwinds of sand. Linda Hall Library (after Ferreiro): rods 20 feet long with copper ends, laid
// end to end and levelled; two teams worked in opposite directions with three rods each.
// Ferreiro (Measure of the Earth, 2011): pyramids two toises high, brick-faced, rubble-filled, built from
// April 1740 under Morainville; inscriptions erased in 1747; rebuilt in 1836.
// Ends: today's pyramids at Oyambaro (origin) and Caraburo (OpenStreetMap).
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, keepDraped, billboard, faceCamera } from "@scenes/engine";
import { Crowd, at, cyl, merge } from "@scenes/figures";
import { Batch, buildingMaterials, aimSun, caballeroKind, indioKind, mulaKind, woodTex, stoneTex, matteGround, watchDrape } from "@scenes/ch4-kit";

export const ORIGIN = [-78.3284165, -0.2033936];
const CARABURO = [-78.3645939, -0.0988225];
// Unit vector along the base toward Caraburo, local meters (+x east, +z south).
const BX = (CARABURO[0] - ORIGIN[0]) * 111320;
const BZ = -(CARABURO[1] - ORIGIN[1]) * 111320;
const BL = Math.hypot(BX, BZ); // ~12.3 km
const DX = BX / BL, DZ = BZ / BL;
const ALONG = 600; // where the measuring team is shown (estimate)
export const TEAM = [DX * ALONG, DZ * ALONG];
const ROD = 6.5; // 20 French feet ≈ 6.5 m
const LIFT = 5;

const plainTex = (size) =>
  canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(36);
    g.fillStyle = "#a08d68";
    g.fillRect(0, 0, w, h);
    // Dry, sandy plain with scrub and a few fields (estimate).
    for (let i = 0; i < 1400; i++) {
      g.save();
      g.translate(r() * w, r() * h);
      g.rotate(r() * Math.PI);
      g.fillStyle = ["#a6916a", "#958259", "#ad9b74", "#8c8256", "#7e7a4c"][(r() * 5) | 0];
      g.globalAlpha = 0.12;
      g.beginPath();
      g.ellipse(0, 0, 30 + r() * 60, 20 + r() * 40, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
    // Soft patches of dry grass and bare sand.
    for (let i = 0; i < 700; i++) {
      const x = r() * w, y = r() * h, rad = 20 + r() * 90;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.5 ? "120,118,72" : "190,170,128";
      grad.addColorStop(0, `rgba(${c},0.35)`);
      grad.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 30000; i++) {
      g.fillStyle = `hsla(${60 + r() * 40}, ${18 + r() * 20}%, ${28 + r() * 18}%, 0.55)`;
      g.beginPath();
      g.arc(r() * w, r() * h, 0.6 + r() * 1.4, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 60000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "70,58,40" : "220,205,170"},${r() * 0.12})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    const px = (x) => ((x + size / 2) / size) * w;
    // Water channel brought to build the pyramid (Ferreiro: a six-mile channel); course estimated.
    g.strokeStyle = "rgba(70,90,95,0.9)";
    g.lineWidth = (1.6 / size) * w;
    g.beginPath();
    g.moveTo(px(-900), px(-300));
    g.bezierCurveTo(px(-500), px(-120), px(-200), px(-60), px(-12), px(-6));
    g.stroke();
  });

export function ch4YaruquiLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch4-yaruqui",
    lngLat: ORIGIN,
    minZoom: 13,
    build(site) {
      const { sun, hemi } = addSun(site, { azimuth: 95, elevation: 48, color: 0xfff1dc, intensity: 2.6, range: 120 });
      api.sun = sun;
      const SIZE = 2000;
      const ground = drapedGround(site, SIZE, plainTex(SIZE), { segments: 140, lift: LIFT });
      Object.assign(ground.mesh.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      matteGround(ground);
      const gr = (x, z) => (site.groundAt(x, z) ?? 0) + LIFT;
      api.gr = gr;
      const mats = buildingMaterials();
      const wood = new THREE.MeshStandardMaterial({ map: woodTex(5), roughness: 0.8 });
      const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.85, roughness: 0.35 });
      const canvasM = new THREE.MeshStandardMaterial({ color: 0xe9e2d0, roughness: 0.95, side: THREE.DoubleSide });

      // ---- The measuring team (phase "base") ----
      const team = new THREE.Group();
      site.root.add(team);
      api.team = team;
      // Three rods on trestles, end to end along the line, and the trestles. Rebuilt each leap.
      const rodGeo = new THREE.BoxGeometry(0.12, 0.1, ROD);
      const tipGeo = new THREE.BoxGeometry(0.14, 0.12, 0.12);
      const trestle = merge([
        at(new THREE.BoxGeometry(0.06, 1.1, 0.06), -0.25, 0.5, 0, 0, 0, 0.25),
        at(new THREE.BoxGeometry(0.06, 1.1, 0.06), 0.25, 0.5, 0, 0, 0, -0.25),
        at(new THREE.BoxGeometry(0.6, 0.05, 0.06), 0, 1.0, 0),
      ]);
      api.rods = [];
      for (let k = 0; k < 3; k++) {
        const g = new THREE.Group();
        const rod = new THREE.Mesh(rodGeo, wood);
        rod.position.y = 1.08;
        const a = new THREE.Mesh(tipGeo, copper);
        a.position.set(0, 1.08, ROD / 2);
        const b = new THREE.Mesh(tipGeo, copper);
        b.position.set(0, 1.08, -ROD / 2);
        const t1 = new THREE.Mesh(trestle, wood);
        t1.position.z = ROD / 2 - 0.6;
        const t2 = new THREE.Mesh(trestle, wood);
        t2.position.z = -ROD / 2 + 0.6;
        for (const m of [rod, a, b, t1, t2]) m.castShadow = true;
        g.add(rod, a, b, t1, t2);
        g.rotation.y = Math.atan2(DX, DZ);
        team.add(g);
        api.rods.push(g);
      }
      // Stakes marking the measured line every 50 m.
      const stakes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, 1.2, 5).translate(0, 0.6, 0), wood, 40);
      api.stakes = stakes;
      team.add(stakes);
      // Tents (canvas), a quadrant on a stand, the instrument case. Positions estimated.
      const tents = [];
      for (const [ox, oz] of [[-18, 6], [-24, 14], [-15, 20]]) {
        const t = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 8, 1, true).translate(0, 1.6, 0), canvasM);
        t.castShadow = true;
        t.userData.off = [TEAM[0] + ox, TEAM[1] + oz];
        team.add(t);
        tents.push(t);
      }
      const quadrant = new THREE.Group();
      const tri = merge([
        at(cyl(0.03, 0.03, 1.4, 5), -0.3, 0.65, 0, 0, 0, 0.25), at(cyl(0.03, 0.03, 1.4, 5), 0.3, 0.65, 0, 0, 0, -0.25), at(cyl(0.03, 0.03, 1.4, 5), 0, 0.65, -0.3, -0.25, 0, 0),
      ]);
      quadrant.add(new THREE.Mesh(tri, wood));
      const arc = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.04, 16, 1, false, 0, Math.PI / 2).rotateX(Math.PI / 2), copper);
      arc.position.set(0, 1.35, 0);
      quadrant.add(arc);
      quadrant.userData.off = [TEAM[0] - 8, TEAM[1] + 3];
      team.add(quadrant);
      tents.push(quadrant);
      api.props = tents;

      // People: academics in coats and capes, Spanish officers, indigenous helpers (numbers estimated).
      const coat = (i, r) => [new THREE.Color(0x3a2a1e), new THREE.Color(0x24325a), new THREE.Color(0x5a1e1e), new THREE.Color(0x2a2a28)][i % 4];
      api.sabios = new Crowd(site.root, caballeroKind({ cape: true }), 5, { seed: 41, tint: coat });
      api.helpers = new Crowd(site.root, indioKind({ hat: true }), 14, {
        seed: 42,
        tint: () => new THREE.Color(0x1c1814),
        tint2: (i, r) => [new THREE.Color(0x7a2a20), new THREE.Color(0x3a4a6a), new THREE.Color(0x8a6a3a)][(r() * 3) | 0],
      });
      api.mules = new Crowd(site.root, mulaKind(), 6, {
        seed: 43, gait: 9,
        tint: (i, r) => new THREE.Color().setHSL(0.07, 0.35, 0.15 + r() * 0.15),
        tint2: () => new THREE.Color(0xb9a27c),
      });
      api.workers = new Crowd(site.root, indioKind(), 18, {
        seed: 44,
        tint: () => new THREE.Color(0x1c1814),
        tint2: (i, r) => [new THREE.Color(0x7a2a20), new THREE.Color(0x3a4a6a), new THREE.Color(0x8a6a3a)][(r() * 3) | 0],
      });
      api.crowds = [api.sabios, api.helpers, api.mules, api.workers];
      for (const c of api.crowds) c.ground = gr;

      // Dust devils (Juan y Ulloa: "whirlwinds of sand").
      const dustTex = canvasTexture(64, 128, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "rgba(190,170,130,0)");
        grad.addColorStop(0.5, "rgba(190,170,130,0.35)");
        grad.addColorStop(1, "rgba(170,150,110,0.6)");
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(w * 0.1, 0);
        g.lineTo(w * 0.9, 0);
        g.lineTo(w * 0.6, h);
        g.lineTo(w * 0.4, h);
        g.fill();
      });
      api.dust = new THREE.Group();
      site.root.add(api.dust);
      api.devils = [];
      for (let k = 0; k < 3; k++) {
        const b = billboard(dustTex, { opacity: 0.8 });
        b.scale.set(9, 26, 1);
        api.dust.add(b);
        api.devils.push({ b, a: k * 2.1, r: 120 + k * 70, t: k * 3 });
      }

      // Scrub bushes on the plain (chilca, sigse; estimate).
      const bushTex = canvasTexture(64, 64, (g, w, h) => {
        const r = rng(4);
        g.fillStyle = "#5a5a30";
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 300; i++) {
          g.fillStyle = `hsla(${60 + r() * 40}, ${20 + r() * 25}%, ${18 + r() * 22}%, 0.9)`;
          g.fillRect(r() * w, r() * h, 2, 2);
        }
      });
      api.bushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.7, 0).scale(1, 0.6, 1).translate(0, 0.25, 0), new THREE.MeshStandardMaterial({ map: bushTex, roughness: 1, flatShading: true }), 2500);
      api.bushes.castShadow = true;
      api.bushes.frustumCulled = false;
      site.root.add(api.bushes);

      // ---- The pyramid (phase "piramide") ----
      const pyr = new THREE.Group();
      site.root.add(pyr);
      api.pyr = pyr;
      const brick = new THREE.MeshStandardMaterial({
        roughness: 0.9,
        map: canvasTexture(256, 256, (g, w, h) => {
          const r = rng(61);
          g.fillStyle = "#c9bca6";
          g.fillRect(0, 0, w, h);
          for (let y = 0; y < h; y += 12)
            for (let x = (y / 12) % 2 ? -14 : 0; x < w; x += 28) {
              g.fillStyle = `hsl(${12 + r() * 12}, ${40 + r() * 15}%, ${36 + r() * 12}%)`;
              g.fillRect(x + 1, y + 1, 26, 10);
            }
        }),
      });
      // Plinth, the pyramid (2 toises ≈ 3.9 m overall), a stone tablet; the crown that replaced the fleur-de-lys.
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9 + 6, 3.6).translate(0, 0.45 - 3, 0), new THREE.MeshStandardMaterial({ map: stoneTex(7), roughness: 0.95 }));
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.6, 2.7, 4, 1).rotateY(Math.PI / 4).translate(0, 0.9 + 1.35, 0), brick);
      const tablet = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.08), new THREE.MeshStandardMaterial({ color: 0x8d8b84, roughness: 0.8 }));
      tablet.position.set(0, 1.75, 1.06);
      tablet.rotation.x = -0.28;
      const crown = new THREE.Mesh(merge([at(cyl(0.22, 0.18, 0.18, 8), 0, 3.75, 0), at(new THREE.SphereGeometry(0.1, 8, 6), 0, 3.95, 0)]), new THREE.MeshStandardMaterial({ color: 0x9a8a6a, roughness: 0.6 }));
      for (const m of [plinth, body, tablet, crown]) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
      pyr.add(plinth, body, tablet, crown);
      // Scaffolding, a brick stack and a lime pit (construction 1740–1742; estimate).
      const scaff = new THREE.Group();
      for (const [x, z] of [[-2.2, -2.2], [2.2, -2.2], [2.2, 2.2], [-2.2, 2.2]]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 4.6, 5).translate(0, 2.3, 0), wood);
        p.position.set(x, 0, z);
        scaff.add(p);
      }
      for (const y of [1.6, 3.0])
        for (const r of [0, 1, 2, 3]) {
          const pl = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.06, 0.5), wood);
          pl.position.y = y;
          pl.rotation.y = (r * Math.PI) / 2;
          pl.translateZ(2.2);
          scaff.add(pl);
        }
      pyr.add(scaff);
      const stack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 1.4).translate(0, 0.5, 0), brick);
      stack.position.set(6, 0, 3);
      stack.castShadow = true;
      pyr.add(stack);

      site.onUpdate((dt) => {
        for (const c of api.crowds) c.update(dt);
        faceCamera(site, api.dust);
        for (const d of api.devils) {
          d.t += dt;
          d.a += dt * 0.05;
          const x = TEAM[0] + Math.cos(d.a) * d.r, z = TEAM[1] + Math.sin(d.a) * d.r * 0.6;
          d.b.position.set(x, gr(x, z) + 12, z);
          d.b.material.opacity = 0.55 + Math.sin(d.t * 0.7) * 0.25;
        }
        api.tick?.(dt);
      });

      const redrape = () => {
        const ok = ground.drape();
        seat();
        return ok;
      };
      keepDraped(site, redrape);
      watchDrape(site, ground, LIFT, redrape);
      api.ready = true;
      setPhase(api.pending ?? "base");
    },
  });

  // Put the rods, props and pyramid on the ground.
  function seat() {
    const gr = api.gr;
    api.rods.forEach((g, k) => {
      const d = ALONG - api.lead + k * ROD;
      const x = DX * d, z = DZ * d;
      g.position.set(x, gr(x, z) - 0.1, z);
    });
    const m = new THREE.Matrix4();
    for (let i = 0; i < api.stakes.count; i++) {
      const d = ALONG - 30 - i * 50;
      const x = DX * d, z = DZ * d;
      m.makeTranslation(x, gr(x, z) - 0.2, z);
      api.stakes.setMatrixAt(i, m);
    }
    api.stakes.instanceMatrix.needsUpdate = true;
    for (const p of api.props) {
      const [x, z] = p.userData.off;
      p.position.set(x, gr(x, z), z);
    }
    api.pyr.position.set(0, gr(0, 0), 0);
    const r = rng(17);
    const q = new THREE.Quaternion();
    for (let i = 0; i < api.bushes.count; i++) {
      // Around the team and around the pyramid; none on the cleared line.
      const c = i % 2 ? TEAM : [0, 0];
      const a = r() * Math.PI * 2, d = 6 + Math.sqrt(r()) * 420;
      const x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d;
      const along = x * DX + z * DZ, off = Math.abs(-x * DZ + z * DX);
      const s = off < 4 && along > -20 ? 0 : 0.6 + r() * 1.1;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6);
      m.compose(new THREE.Vector3(x, gr(x, z) - 0.1, z), q, new THREE.Vector3(s, s * (0.7 + r() * 0.6), s));
      api.bushes.setMatrixAt(i, m);
    }
    api.bushes.instanceMatrix.needsUpdate = true;
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const r = rng(7);
    for (const c of api.crowds) c.visible.fill(0);
    const base = phase === "base";
    api.team.visible = base;
    api.dust.visible = base;
    api.pyr.visible = !base;
    const S = api.sabios, H = api.helpers, Mu = api.mules, Wk = api.workers;
    api.lead = 0;
    api.tick = null;
    if (base) {
      aimSun(api.sun, 100, 40);
      // Two observers at the joints, others at the instrument; helpers lift the rear rod and carry it
      // forward to the front every so often (leap-frogging along the line).
      const perp = [DZ, -DX];
      const at2 = (d, side) => [DX * d + perp[0] * side, DZ * d + perp[1] * side];
      for (let i = 0; i < 5; i++) {
        S.visible[i] = 1;
        const [x, z] = i < 3 ? at2(ALONG + i * ROD - 0.2, 1.1) : [TEAM[0] - 8 + i, TEAM[1] + 4];
        S.place(i, x, z, Math.atan2(-perp[0], -perp[1]));
      }
      for (let i = 0; i < H.count; i++) {
        H.visible[i] = 1;
        const [x, z] = at2(ALONG + (i % 6) * 3, (i < 6 ? -1.3 : -3 - r() * 6));
        H.place(i, x, z, Math.atan2(DX, DZ));
      }
      for (let i = 0; i < Mu.count; i++) {
        Mu.visible[i] = 1;
        Mu.place(i, TEAM[0] - 20 + r() * 8, TEAM[1] + 22 + r() * 6, r() * 6);
      }
      let t = 0;
      api.tick = (dt) => {
        t += dt;
        if (t < 9) return;
        t = 0;
        // Leap: the rear rod goes to the front; everyone shifts one rod length forward.
        api.lead -= ROD;
        api.rods.push(api.rods.shift());
        seat();
        for (let i = 0; i < 3; i++) S.moveTo(i, S.x[i] + DX * ROD, S.z[i] + DZ * ROD, 0.8);
        for (let i = 0; i < 6; i++) H.moveTo(i, H.x[i] + DX * ROD, H.z[i] + DZ * ROD, 1.0);
      };
      // The rods run from ALONG - lead forward (toward Oyambaro, i.e. decreasing distance).
      api.rods.forEach((g, k) => (g.userData.k = k));
    } else {
      aimSun(api.sun, 260, 35);
      // Brick-layers and carriers; La Condamine supervising (Morainville was left in charge).
      for (let i = 0; i < Wk.count; i++) {
        Wk.visible[i] = 1;
        const a = r() * Math.PI * 2, d = 3.2 + r() * 6;
        Wk.place(i, Math.cos(a) * d, Math.sin(a) * d, a + Math.PI);
        if (i > 10) Wk.route(i, [[-10 - r() * 30, -4 - r() * 8], [Math.cos(a) * 4, Math.sin(a) * 4]], 0.9, r() * 6);
      }
      for (let i = 0; i < 2; i++) {
        S.visible[i] = 1;
        S.place(i, 7 + i * 1.2, -4, -0.8);
      }
      for (let i = 0; i < 4; i++) {
        Mu.visible[i] = 1;
        Mu.place(i, -22 - i * 3, -10 - i, 1.2);
        Mu.moveTo(i, -6 - i * 2.5, -6, 0.9, i * 2);
      }
    }
    seat();
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
