// The Battle of Pichincha, 24 May 1822, on the eastern slopes of the volcano above Quito.
// Sequence and times follow Sucre's report of 28 May 1822 (as quoted by the Venezuelan
// presidency's bicentennial dossier, 2022), Manuel Antonio López's memoir and Naranjo Salas
// (2022). Unit strengths follow the order of battle in the Wikipedia article (patriots) and the
// 1,894 royalists most accounts give. The exact positions on the slope are an estimate: the
// field is usually placed around the Cima de la Libertad, at 3,000–3,500 m.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun } from "@scenes/engine";
import { Crowd, merge } from "@scenes/figures";
import { infantryParts, officerParts, horseParts, townsfolkParts, Flag, musketSmoke, fieldGun, redrape, groundPatch, grain, coverGround } from "@scenes/ch5-common";

// Centre of the modelled field: on the slope west of the Cima de la Libertad, about 3,280 m.
export const ORIGIN = [-78.532, -0.217];

const LIFT = 2.4;
const PLIFT = 1.8; // the detailed ground patch over the battlefield
const SIZE = 3600;
const PATCH = [50, -80, 1900]; // centre x, z and size of the detailed patch

// The path the army followed north along the slope (estimate), south to north.
export const TRAIL = [
  [-150, 1700], [-260, 1300], [-360, 900], [-420, 550], [-380, 250], [-300, 20], [-330, -250], [-420, -600], [-480, -1000], [-520, -1500],
];

function pathAt(path, d) {
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = [path[i], path[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L || i === path.length - 2) {
      const t = Math.min(1, Math.max(0, d / L));
      return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dir: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] };
    }
    d -= L;
  }
}
// Distance along the trail of the point nearest to z (the trail runs south to north).
function trailD(z) {
  let d = 0;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [a, b] = [TRAIL[i], TRAIL[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (z <= a[1] && z >= b[1]) return d + ((a[1] - z) / (a[1] - b[1])) * L;
    d += L;
  }
  return d;
}

// ---- Ground -------------------------------------------------------------------

// Shrubby páramo: tussock grass, low shrubs, darker ravines. Quebradas are drawn where the
// terrain suggests them (estimate).
function slopeTex(size, px, { detail = false } = {}) {
  const N = detail ? 2048 : 1024;
  return canvasTexture(N, N, (g, w, h) => {
    const r = rng(detail ? 822 : 524);
    const s = w / size;
    const P = (x, z) => [(x - (detail ? PATCH[0] : 0)) * s + w / 2, (z - (detail ? PATCH[1] : 0)) * s + h / 2];
    g.fillStyle = "#76744a";
    g.fillRect(0, 0, w, h);
    // Large-scale variation: tussock grass (yellowish), scrub (dark green), bare earth.
    const blobs = detail ? 2600 : 2200;
    for (let i = 0; i < blobs; i++) {
      const k = r();
      g.fillStyle = k < 0.4 ? "rgba(140,132,80,0.22)" : k < 0.75 ? "rgba(62,74,40,0.25)" : k < 0.9 ? "rgba(120,104,74,0.22)" : "rgba(92,96,56,0.3)";
      g.beginPath();
      const big = detail ? 3 + r() * 22 : 2 + r() * 9;
      g.ellipse(r() * w, r() * h, big, big * (0.4 + r() * 0.6), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    if (detail) {
      // Tussocks and small herbs.
      const pal = ["#8d8450", "#a09460", "#6f7040", "#5b6436", "#7a6a48", "#b2a46e", "#4f5a30", "#8a7d56"];
      for (let i = 0; i < 160000; i++) {
        g.fillStyle = pal[(r() * pal.length) | 0];
        g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5);
      }
    }
    // The path, a pale line of trampled earth with a darker wet centre.
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "rgba(146,128,96,0.9)";
    g.lineWidth = 2.4 * s;
    g.beginPath();
    TRAIL.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))));
    g.stroke();
    g.strokeStyle = "rgba(90,74,56,0.6)";
    g.lineWidth = 0.9 * s;
    g.stroke();
    if (!detail) {
      // Toward the city (east): fields and pastures of the ejidos.
      const grad = g.createLinearGradient(...P(900, 0), ...P(1700, 0));
      grad.addColorStop(0, "rgba(104,118,66,0)");
      grad.addColorStop(1, "rgba(104,118,66,0.9)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
    grain(g, w, h, { amount: detail ? 0.16 : 0.14, clump: 1, seed: detail ? 5 : 6 });
  });
}

// ---- Scene ------------------------------------------------------------------------

export function pichinchaLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch5-pichincha",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      api.site = site;
      api.light = addSun(site, { azimuth: 62, elevation: 40, color: 0xfff1da, intensity: 2.4, range: 500 });
      const t0 = performance.now();
      const ground = coverGround(site, SIZE, slopeTex(SIZE), { segments: 260, lift: LIFT });
      const patch = groundPatch(site, PATCH[0], PATCH[1], PATCH[2], slopeTex(PATCH[2], 0, { detail: true }), { segments: 200, lift: PLIFT });
      // Fine grass relief, tiled every 6 m, so the ground does not look smeared up close.
      const detail = canvasTexture(256, 256, (g, w, h) => {
        const r = rng(91);
        g.fillStyle = "#808080";
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 9000; i++) {
          const v = (r() * 255) | 0;
          g.fillStyle = `rgb(${v},${v},${v})`;
          g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 4);
        }
      }, { srgb: false, repeat: [PATCH[2] / 6, PATCH[2] / 6] });
      patch.mesh.material.bumpMap = detail;
      patch.mesh.material.bumpScale = 3;
      patch.mesh.material.needsUpdate = true;
      // People and things stand on the patch surface (or on the terrain outside it).
      // Surface of the coarse ground (bilinear over its grid), to stand on where it is above the patch.
      const gpos = ground.mesh.geometry.attributes.position;
      const GSEG = 260;
      const gcell = SIZE / GSEG;
      const coarseAt = (x, z) => {
        const fx = (x + SIZE / 2) / gcell;
        const fz = (z + SIZE / 2) / gcell;
        if (fx < 0 || fz < 0 || fx >= GSEG || fz >= GSEG) return null;
        const i = fx | 0;
        const j = fz | 0;
        const tx = fx - i;
        const tz = fz - j;
        const H = (a, b) => gpos.getY(b * (GSEG + 1) + a);
        return (H(i, j) * (1 - tx) + H(i + 1, j) * tx) * (1 - tz) + (H(i, j + 1) * (1 - tx) + H(i + 1, j + 1) * tx) * tz;
      };
      const ground3 = (x, z) => {
        const p = patch.heightAt(x, z);
        if (p == null) return (site.groundAt(x, z) ?? 0) + PLIFT;
        const c = coarseAt(x, z);
        return c != null && c > p ? c : p;
      };
      api.ground3 = ground3;

      // Vegetation: low shrubs and tussocks; small trees in the ravines (estimate).
      const rand = rng(2405);
      // A shrub: three lumpy blobs. Tussock: a tuft of blades.
      const blob = (r0, x, y, z) => {
        const g = new THREE.IcosahedronGeometry(r0, 2);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const k = 0.88 + rand() * 0.24;
          p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * 0.8 + y, p.getZ(i) * k + z);
        }
        g.deleteAttribute("uv");
        return g;
      };
      const shrubGeo = merge([blob(0.6, 0, 0.45, 0), blob(0.45, 0.45, 0.35, 0.15), blob(0.4, -0.3, 0.3, -0.35)]);
      shrubGeo.computeVertexNormals();
      const bushes = new THREE.InstancedMesh(shrubGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 5200);
      // Tussock: a tuft of thin blades leaning out at random.
      const blades = [];
      const br = rng(5);
      for (let k = 0; k < 16; k++) {
        const a = br() * Math.PI * 2;
        const lean = 0.15 + br() * 0.55;
        const L = 0.4 + br() * 0.35;
        blades.push(new THREE.ConeGeometry(0.014, L, 3, 1).translate(0, L / 2, 0).rotateZ(Math.cos(a) * lean).rotateX(Math.sin(a) * lean).translate(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06));
      }
      const tufts = new THREE.InstancedMesh(merge(blades.map((b) => (b.deleteAttribute("uv"), b))), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), 20000);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      let nb = 0;
      for (let i = 0; i < bushes.count; i++) {
        const near = i < 3600;
        const x = near ? PATCH[0] + (rand() - 0.5) * PATCH[2] : (rand() - 0.5) * SIZE * 0.8;
        const z = near ? PATCH[1] + (rand() - 0.5) * PATCH[2] : (rand() - 0.5) * SIZE * 0.8;
        if (x > 1300) continue;
        const sc = 0.4 + rand() * 0.9;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28);
        m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(sc * (1 + rand() * 0.5), sc * (0.7 + rand() * 0.5), sc));
        bushes.setMatrixAt(nb, m);
        bushes.setColorAt(nb, new THREE.Color().setHSL(0.2 + rand() * 0.08, 0.3 + rand() * 0.2, 0.12 + rand() * 0.08));
        nb++;
      }
      bushes.count = nb;
      // Denser around the places the cameras look at.
      const SPOTS = [[-45, 40], [-250, -215], [-390, 620], [20, 0]];
      for (let i = 0; i < tufts.count; i++) {
        const spot = SPOTS[i % 4];
        const near = i < 10000;
        const x = near ? spot[0] + (rand() - 0.5) * 260 : PATCH[0] + (rand() - 0.5) * PATCH[2];
        const z = near ? spot[1] + (rand() - 0.5) * 260 : PATCH[1] + (rand() - 0.5) * PATCH[2];
        const sc = 0.6 + rand() * 0.7;
        m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(sc, sc * (0.7 + rand() * 0.6), sc));
        tufts.setMatrixAt(i, m);
        tufts.setColorAt(i, new THREE.Color().setHSL(0.11 + rand() * 0.05, 0.35 + rand() * 0.2, 0.34 + rand() * 0.14));
      }
      bushes.frustumCulled = tufts.frustumCulled = false;
      bushes.castShadow = true;
      bushes.receiveShadow = tufts.receiveShadow = true;
      site.root.add(bushes, tufts);

      // Seat instances on the terrain; hide those whose ground is not loaded yet.
      const seat = (mesh, off) => {
        const v = new THREE.Vector3();
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          v.setFromMatrixPosition(m);
          const t = site.groundAt(v.x, v.z);
          const y = patch.heightAt(v.x, v.z) ?? (t == null ? null : t + LIFT);
          m.elements[13] = y == null ? -5000 : y + off;
          mesh.setMatrixAt(i, m);
        }
        mesh.instanceMatrix.needsUpdate = true;
      };
      seat(bushes, 0);
      seat(tufts, 0);
      // The coarse ground sinks under the detailed patch, so it never rises through it and hides
      // the lower half of the figures standing on the patch.
      const sinkUnder = () => {
        const pos = ground.mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i) - PATCH[0], pos.getZ(i) - PATCH[1]) < PATCH[2] * 0.34) pos.setY(i, pos.getY(i) - 8);
        pos.needsUpdate = true;
      };
      redrape(site, () => {
        ground.drape();
        sinkUnder();
        patch.drape();
        seat(bushes, -0.25);
        seat(tufts, -0.1);
      });

      // ---- Armies ----
      const C = {};
      const mk = (key, parts, n, tint, tint2, seed = 1) => {
        const c = new Crowd(site.root, parts, n, { seed: seed + n, tint, tint2 });
        c.ground = ground3;
        C[key] = c;
        return c;
      };
      // Per-man variation: dye lots, fading and wear after weeks of campaign.
      const col = (h, s, l) => (i, r) => new THREE.Color().setHSL(h + (r() - 0.5) * 0.02, s * (0.75 + r() * 0.35), l * (0.8 + r() * 0.35));
      // Uniform colours: estimates (see fuentes). Colombian line: dark blue coats, white trousers.
      // Albion: red coats in the British manner. Peruvian division: lighter blue. Royalists:
      // undyed grey-white coats and blue trousers, to tell the sides apart.
      const COL = col(0.62, 0.45, 0.2);
      const WHITE = (i, r) => new THREE.Color().setHSL(0.09 + r() * 0.03, 0.08 + r() * 0.12, 0.6 + r() * 0.2);
      const RED = col(0.99, 0.7, 0.3);
      const PERU = col(0.58, 0.45, 0.33);
      const ROY = col(0.1, 0.1, 0.72);
      const ROY2 = col(0.6, 0.35, 0.25);
      const aim = (plume) => infantryParts({ pose: "aim", hat: "shako", plume });
      const shoulder = (plume) => infantryParts({ pose: "shoulder", hat: "shako", plume });
      const charge = (plume) => infantryParts({ pose: "charge", hat: "shako", plume });
      // Whole armies in column (night march, dawn).
      mk("patCol", shoulder(0xffffff), 2971, (i, r) => (i < 1100 ? COL(i, r) : i < 1530 ? RED(i, r) : PERU(i, r)), WHITE, 3);
      mk("royCol", shoulder(0xc0302a), 1894, ROY, ROY2, 4);
      // Battalions in action (Wikipedia order of battle; one figure per man).
      mk("paya", aim(0xffffff), 140, COL, WHITE, 5);
      mk("payaRes", charge(0xffffff), 300, COL, WHITE, 6);
      mk("yaguachi", aim(0xffffff), 260, COL, WHITE, 7);
      mk("magdalena", charge(0xffffff), 314, COL, WHITE, 8);
      mk("albion", aim(0xffffff), 433, RED, WHITE, 9);
      mk("trujillo", aim(0xffffff), 573, PERU, WHITE, 10);
      mk("piura", shoulder(0xffffff), 453, PERU, WHITE, 11);
      mk("cadiz", aim(0xc0302a), 650, ROY, ROY2, 12);
      mk("constitucion", aim(0xc0302a), 650, ROY, ROY2, 13);
      mk("aragon", charge(0xc0302a), 594, ROY, ROY2, 14);
      mk("royFlee", shoulder(0xc0302a), 900, ROY, ROY2, 15);
      // Men reloading in the firing lines (musket grounded, ramming): a share of each line.
      mk("patLoad", infantryParts({ pose: "rest", hat: "shako", plume: 0xffffff }), 160, COL, WHITE, 22);
      mk("lancers", horseParts({ rider: "lancer" }), 60, (i, r) => new THREE.Color().setHSL(0.07, 0.4, [0.12, 0.2, 0.28, 0.4][i % 4]), COL, 16);
      mk("lancersFoot", charge(0xffffff), 120, COL, WHITE, 17);
      mk("patOfficers", horseParts({ rider: "officer" }), 6, (i, r) => new THREE.Color().setHSL(0.07, 0.35, [0.1, 0.22, 0.32][i % 3]), col(0.62, 0.5, 0.17), 18);
      mk("royOfficers", horseParts({ rider: "officer" }), 4, (i, r) => new THREE.Color().setHSL(0.07, 0.35, [0.1, 0.22][i % 2]), ROY, 19);
      mk("footOfficers", officerParts(), 24, COL, WHITE, 20);
      // Quiteño porters from Chillogallo carrying ammunition and baggage (Naranjo 2022).
      mk("porters", townsfolkParts({ load: true }), 160, (i, r) => new THREE.Color().setHSL([0.02, 0.08, 0.6, 0.12][i % 4], 0.25 + r() * 0.2, 0.2 + r() * 0.2), (i, r) => new THREE.Color().setHSL(0.08, 0.15, 0.1 + r() * 0.1), 21);
      api.C = C;

      // Two patriot guns brought up during the fight (number: estimate).
      api.guns = [fieldGun(), fieldGun()];
      for (const gun of api.guns) site.root.add(gun);

      // Colours carried with the battalions.
      api.flags = [
        new Flag(site.root, "colombia", { crowd: C.paya, index: 6 }), // Lt. Manuel Antonio López, Paya's standard-bearer
        new Flag(site.root, "colombia", { crowd: C.yaguachi, index: 3 }),
        new Flag(site.root, "colombia", { crowd: C.albion, index: 5 }),
        new Flag(site.root, "colombia", { crowd: C.magdalena, index: 3 }),
        new Flag(site.root, "peru", { crowd: C.trujillo, index: 5 }),
        new Flag(site.root, "burgundy", { crowd: C.cadiz, index: 4 }),
        new Flag(site.root, "burgundy", { crowd: C.constitucion, index: 4 }),
        new Flag(site.root, "burgundy", { crowd: C.aragon, index: 4 }),
        new Flag(site.root, "colombia", { crowd: C.patCol, index: 30 }),
        new Flag(site.root, "burgundy", { crowd: C.royCol, index: 10 }),
      ];
      api.smoke = musketSmoke(site, site.root, 420);
      api.smoke.setWind(-0.2, 0.7);

      // Night drizzle (Sucre: "una llovizna"): short streaks around the focus.
      const NR = 2500;
      const rainGeo = new THREE.BufferGeometry();
      const rp = new Float32Array(NR * 6);
      rainGeo.setAttribute("position", new THREE.BufferAttribute(rp, 3));
      const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x9aa6b8, transparent: true, opacity: 0.35 }));
      rain.frustumCulled = false;
      site.root.add(rain);
      const drops = Array.from({ length: NR }, () => [Math.random(), Math.random(), Math.random()]);
      api.rain = rain;
      api.rainFocus = [-380, 600];

      site.onUpdate((dt) => {
        for (const c of Object.values(C)) if (c.meshes[0].visible) c.update(dt);
        api.smoke.update(dt);
        for (const f of api.flags) f.update(dt, ground3);
        if (rain.visible) {
          const [fx, fz] = api.rainFocus;
          const gy = ground3(fx, fz);
          for (let i = 0; i < NR; i++) {
            const d = drops[i];
            d[1] -= dt * 0.35;
            if (d[1] < 0) d[1] += 1;
            const x = fx + (d[0] - 0.5) * 300;
            const z = fz + (d[2] - 0.5) * 300;
            const y = gy + d[1] * 60;
            rp.set([x, y, z, x - 0.2, y - 1.4, z + 0.1], i * 6);
          }
          rainGeo.attributes.position.needsUpdate = true;
        }
        api.tick?.(dt);
      });

      api.ready = true;
      api.buildMs = performance.now() - t0;
      setPhase(api.pending ?? "march");
    },
  });

  // Sun on 24 May 1822 at Quito (declination about +21°): about 25° high in the ENE at 8:00,
  // 45° at 9:30, 68° near noon.
  const LIGHTS = {
    night: { az: 60, el: 30, color: 0x9aa8d8, sun: 0.8, hemi: 0.9, exposure: 2.0 },
    h8: { az: 67, el: 25, color: 0xffe6c4, sun: 2.4, hemi: 0.95, exposure: 1.0 },
    h930: { az: 59, el: 45, color: 0xfff1dc, sun: 2.5, hemi: 1.0, exposure: 1.0 },
    h12: { az: 13, el: 68, color: 0xfff6ea, sun: 2.5, hemi: 1.05, exposure: 1.0 },
  };
  function setLight(name, focus) {
    const L = LIGHTS[name];
    const { sun, hemi } = api.light;
    const az = (L.az * Math.PI) / 180;
    const el = (L.el * Math.PI) / 180;
    sun.target.position.set(focus[0], 0, focus[1]);
    sun.position.set(focus[0] + Math.sin(az) * Math.cos(el) * 700, Math.sin(el) * 700, focus[1] - Math.cos(az) * Math.cos(el) * 700);
    sun.color.set(L.color);
    sun.intensity = L.sun;
    hemi.intensity = L.hemi;
    hemi.color.set(name === "night" ? 0x6070a0 : 0xbfd4ff);
    api.site.renderer.toneMappingExposure = L.exposure;
  }

  const WEST = -Math.PI / 2;
  const EAST = Math.PI / 2;

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    api.tick = null;
    const r = rng(phase.length * 13 + 7);
    const { C } = api;
    const g3 = api.ground3;
    const used = new Set();
    C.patLoad.__n = 0;
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      c.fallen.fill(0);
      c.y.fill(0);
      for (let i = 0; i < c.count; i++) c.place(i, 0, 0, 0);
    }
    api.smoke.clear();
    api.rain.visible = false;
    for (const gun of api.guns) gun.visible = false;

    // A line of `n` men from instance `from`, centred at (cx, cz), facing `h`, `ranks` deep.
    // Lines bend a little and are never perfectly straight.
    const line = (c, from, n, cx, cz, h, ranks = 2, gap = 0.7) => {
      used.add(c);
      const cols = Math.ceil(n / ranks);
      const fx = Math.sin(h);
      const fz = Math.cos(h);
      const rx = Math.cos(h);
      const rz = -Math.sin(h);
      const bend = (r() - 0.5) * 0.004;
      for (let k = 0; k < n; k++) {
        const a = ((k % cols) - cols / 2) * gap + (r() - 0.5) * 0.25;
        const b = Math.floor(k / cols) * 1.0 + (r() - 0.5) * 0.3 + bend * a * a;
        const i = from + k;
        c.visible[i] = 1;
        c.place(i, cx + rx * a - fx * b, cz + rz * a - fz * b, h + (r() - 0.5) * 0.25);
      }
    };
    // A column on the trail: n men, three abreast, head at trail distance d0, walking north.
    const column = (c, from, n, d0, speed = 0, abreast = 3, rowGap = 1.4) => {
      used.add(c);
      for (let k = 0; k < n; k++) {
        const i = from + k;
        const d = d0 - Math.floor(k / abreast) * rowGap - (r() < 0.04 ? r() * 6 : 0);
        const { p, dir } = pathAt(TRAIL, Math.max(0, d));
        const s = ((k % abreast) - (abreast - 1) / 2) * 0.8 + (r() - 0.5) * 0.3;
        c.visible[i] = 1;
        c.place(i, p[0] + dir[1] * s, p[1] - dir[0] * s, Math.atan2(dir[0], dir[1]));
        if (speed) {
          const ahead = pathAt(TRAIL, d + 200);
          c.route(i, [[ahead.p[0] + dir[1] * s, ahead.p[1] - dir[0] * s]], speed, 0);
        }
      }
    };
    // Hand a share of a line over to men reloading (patLoad), in the same places.
    const loading = (c, from, n, frac) => {
      const L = C.patLoad;
      used.add(L);
      let j = L.__n ?? 0;
      for (let k = 0; k < n && j < L.count; k++) {
        const i = from + k;
        if (!c.visible[i] || c.fallen[i] || r() > frac) continue;
        c.visible[i] = 0;
        L.visible[j] = 1;
        L.place(j, c.x[i], c.z[i], c.heading[i]);
        j++;
      }
      L.__n = j;
    };
    const fall = (c, from, n, p) => {
      for (let k = 0; k < n; k++) if (r() < p) c.fallen[from + k] = 1;
    };
    const advance = (c, from, n, dx, dz, speed = 1.2, delay = 0) => {
      for (let k = 0; k < n; k++) {
        const i = from + k;
        c.moveTo(i, c.x[i] + dx + (r() - 0.5) * 2, c.z[i] + dz + (r() - 0.5) * 2, speed * (0.85 + r() * 0.3), delay + r() * 1.5);
      }
    };
    const firing = [];
    const fire = (c, rate, front = 0.5) => firing.push({ c, rate, front });
    const startTick = (extra) => {
      let acc = 0;
      api.tick = (dt) => {
        for (const f of firing) {
          f.acc = (f.acc ?? 0) + dt * f.rate;
          while (f.acc > 1) {
            f.acc -= 1;
            const c = f.c;
            const i = (Math.random() * c.count * f.front) | 0;
            if (!c.visible[i] || c.fallen[i] || (c.moving[i] && c.delay[i] <= 0 && c.speed[i] > 1.5)) continue;
            const h = c.heading[i];
            api.smoke.fire(c.x[i] + Math.sin(h) * 1.4, g3(c.x[i], c.z[i]) + 1.45, c.z[i] + Math.cos(h) * 1.4, Math.sin(h), Math.cos(h));
          }
        }
        acc += dt;
        extra?.(acc, dt);
      };
    };
    const officer = (c, i, x, z, h) => {
      used.add(c);
      c.visible[i] = 1;
      c.place(i, x, z, h);
    };

    if (phase === "march") {
      // Night of 23–24 May: the army climbs in the dark and the drizzle, Alto Magdalena ahead,
      // then Trujillo and Piura, then Paya, Yaguachi and Albion with the ammunition, horses and guns last.
      setLight("night", [-380, 700]);
      api.rain.visible = true;
      api.rainFocus = [-400, 700];
      column(C.patCol, 0, 2971, trailD(150), 1.0);
      column(C.porters, 0, 160, trailD(1150), 1.0, 2);
      officer(C.patOfficers, 0, ...pathAt(TRAIL, trailD(300)).p, Math.PI);
    } else if (phase === "dawn") {
      // About 8:00: the head of the army halts on the slope at about 3,500 m; Quito sees it,
      // and Aymerich sends his battalions up from the city.
      setLight("h8", [200, 0]);
      // Halted to regroup: the battalions close up on the path, six or seven abreast.
      column(C.patCol, 0, 2971, trailD(-150), 0, 7, 0.95);
      column(C.porters, 0, 160, trailD(300), 0, 4, 1.2);
      officer(C.patOfficers, 0, -330, 40, EAST);
      officer(C.patOfficers, 1, -335, 46, EAST);
      // Royalist columns climbing the ravines from the city (east, lower).
      used.add(C.royCol);
      const lanes = [[-60, 960], [70, 1040], [200, 990]];
      for (let k = 0; k < C.royCol.count; k++) {
        const lane = lanes[k % 3];
        const row = Math.floor(k / 9);
        const x = lane[1] + row * 1.5 + (r() - 0.5) * 0.6;
        const z = lane[0] + ((k % 9) / 3 - 1) * 0.9 + Math.sin(row / 20) * 6;
        C.royCol.visible[k] = 1;
        C.royCol.place(k, x, z, WEST);
        C.royCol.moveTo(k, x - 120, z, 0.6, 0);
      }
      officer(C.royOfficers, 0, 1080, 60, WEST);
      officer(C.royOfficers, 1, 900, -170, WEST);
    } else {
      // Fighting phases share a layout: patriot line on the upper slope (x < 0) facing east,
      // royalists coming up from the east and facing west.
      const crisis = phase === "crisis";
      const late = phase === "albion" || phase === "rout";
      // Paya's leading company first met the royalists at 9:30 (Sucre).
      if (phase === "contact") {
        setLight("h930", [0, 0]);
        line(C.paya, 0, 120, -55, -10, EAST, 2);
        line(C.trujillo, 0, 573, -95, 40, EAST, 3);
        advance(C.trujillo, 0, 573, 25, -5, 1.1, 2);
        line(C.yaguachi, 0, 260, -210, 160, EAST, 3);
        line(C.piura, 0, 453, -240, 260, EAST, 4);
        line(C.payaRes, 0, 300, -190, -40, EAST, 4);
        line(C.cadiz, 0, 650, 95, -50, WEST, 6);
        line(C.constitucion, 0, 650, 110, 60, WEST, 6);
        line(C.aragon, 0, 594, 330, 30, WEST, 8);
        fire(C.paya, 9, 0.5);
        fire(C.cadiz, 12, 0.34);
        fire(C.constitucion, 10, 0.34);
        fire(C.trujillo, 6, 0.34);
        officer(C.patOfficers, 0, -260, 20, EAST);
        officer(C.royOfficers, 0, 260, -20, WEST);
        let done = false;
        startTick((t) => {
          if (!done && t > 6) {
            done = true;
            fall(C.paya, 0, 120, 0.12);
          }
        });
      } else if (crisis) {
        // Trujillo gives way and Piura leaves the field; Yaguachi comes in beside Paya; the
        // reserve company of Paya charges with the bayonet when the cartridges run out.
        setLight("h930", [-40, 40]);
        line(C.paya, 0, 120, -50, -10, EAST, 2);
        fall(C.paya, 0, 120, 0.22);
        line(C.yaguachi, 0, 260, -45, 72, EAST, 3, 0.65);
        fall(C.yaguachi, 0, 260, 0.1);
        loading(C.yaguachi, 0, 260, 0.3);
        line(C.trujillo, 0, 573, -80, 150, EAST, 3);
        for (let i = 0; i < 573; i++) {
          C.trujillo.heading[i] = WEST + (r() - 0.5) * 0.8;
          C.trujillo.moveTo(i, -380 + (r() - 0.5) * 80, 420 + r() * 200, 1.6 + r(), r() * 3);
        }
        line(C.piura, 0, 453, -300, 330, WEST, 4);
        advance(C.piura, 0, 453, -60, 260, 1.3, 1);
        line(C.payaRes, 0, 300, -104, 12, EAST, 3);
        advance(C.payaRes, 0, 300, 90, 0, 2.2, 2);
        line(C.lancersFoot, 0, 120, -110, 45, EAST, 2);
        line(C.cadiz, 0, 650, 55, -35, WEST, 6);
        line(C.constitucion, 0, 650, 60, 65, WEST, 6);
        fall(C.cadiz, 0, 200, 0.1);
        fall(C.constitucion, 0, 200, 0.12);
        line(C.aragon, 0, 594, 330, 30, WEST, 8);
        fire(C.paya, 4, 0.5);
        fire(C.yaguachi, 5, 0.5);
        fire(C.cadiz, 14, 0.34);
        fire(C.constitucion, 14, 0.34);
        // Lt. Abdón Calderón, 3rd company of Yaguachi: four wounds, stayed in the fight (Sucre).
        // His place in the line is an estimate: at the north end, in front of his company.
        line(C.footOfficers, 0, 1, -41, 50, EAST, 1);
        line(C.footOfficers, 1, 3, -48, -5, EAST, 1);
        const [g1, g2] = api.guns;
        for (const [gun, z] of [[g1, 30], [g2, 44]]) {
          gun.visible = true;
          gun.position.set(-75, g3(-75, z) - 0.1, z);
          gun.rotation.y = EAST;
        }
        officer(C.patOfficers, 0, -200, 30, EAST);
        officer(C.royOfficers, 0, 200, -10, WEST);
        let gunT = 0;
        startTick((t, dt) => {
          gunT += dt;
          if (gunT > 3.5) {
            gunT = 0;
            for (const gun of api.guns) api.smoke.fire(gun.position.x + 1.5, gun.position.y + 0.9, gun.position.z, 1, 0), api.smoke.fire(gun.position.x + 3, gun.position.y + 1, gun.position.z, 1, 0);
          }
        });
      } else if (late) {
        // The Aragón climbs on the north to get above and behind the patriot line; the Albion,
        // coming up last with the ammunition, attacks it from higher ground; the Magdalena joins.
        const rout = phase === "rout";
        setLight(rout ? "h12" : "h930", rout ? [300, 0] : [-250, -220]);
        line(C.paya, 0, 120, -40, -10, EAST, 2);
        fall(C.paya, 0, 120, 0.25);
        line(C.yaguachi, 0, 260, -35, 70, EAST, 2);
        fall(C.yaguachi, 0, 260, 0.18);
        if (phase === "albion") loading(C.yaguachi, 0, 260, 0.25);
        line(C.payaRes, 0, 300, 30, 0, EAST, 3);
        fall(C.payaRes, 0, 300, 0.08);
        line(C.footOfficers, 0, 1, -31, 50, EAST, 1);
        C.footOfficers.fallen[0] = 1; // Calderón, wounded a fourth time, fell at the end of the fight (López)
        if (!rout) {
          line(C.aragon, 0, 594, -205, -230, WEST * 1.08, 5, 0.65);
          advance(C.aragon, 0, 594, -10, 2, 0.5, 0);
          line(C.albion, 0, 433, -290, -205, EAST * 1.1, 3, 0.65);
          advance(C.albion, 0, 433, 28, -3, 1.0, 1);
          line(C.magdalena, 0, 314, -260, -420, Math.PI * 0.9, 3, 0.65);
          advance(C.magdalena, 0, 314, 30, 120, 2.0, 3);
          line(C.cadiz, 0, 650, 70, -35, WEST, 6);
          line(C.constitucion, 0, 650, 75, 65, WEST, 6);
          fall(C.cadiz, 0, 220, 0.16);
          fall(C.constitucion, 0, 220, 0.18);
          fire(C.albion, 16, 0.5);
          fire(C.aragon, 4, 0.3);
          fire(C.cadiz, 6, 0.3);
          fire(C.yaguachi, 4, 0.5);
          let stage = 0;
          startTick((t) => {
            // The Aragón's leading companies fall under the Albion's fire.
            if (stage === 0 && t > 5) (stage = 1), fall(C.aragon, 0, 594, 0.12);
            if (stage === 1 && t > 10) (stage = 2), fall(C.aragon, 0, 594, 0.08);
          });
          officer(C.patOfficers, 0, -350, -170, EAST);
          officer(C.patOfficers, 1, -150, 60, EAST);
        } else {
          // Midday: the royalist line breaks and runs down to the city; the patriots follow.
          line(C.cadiz, 0, 650, 120, -35, WEST, 6);
          line(C.constitucion, 0, 650, 125, 65, WEST, 6);
          line(C.aragon, 0, 594, -200, -230, EAST, 5);
          for (const [c, p] of [[C.cadiz, 0.22], [C.constitucion, 0.22], [C.aragon, 0.24]]) {
            fall(c, 0, c.count, p);
            for (let i = 0; i < c.count; i++) {
              if (c.fallen[i]) continue;
              if (r() < 0.25) {
                c.visible[i] = 0; // taken prisoner or already gone
                continue;
              }
              c.heading[i] = EAST;
              c.x[i] += 30 + r() * 60;
              c.route(i, [[c.x[i] + 260 + r() * 200, c.z[i] + (r() - 0.5) * 120], [1400 + r() * 300, c.z[i] * 0.5 + (r() - 0.5) * 300]], 2.2 + r() * 1.4, r() * 2);
            }
          }
          line(C.albion, 0, 433, -300, -190, EAST, 3);
          fall(C.albion, 0, 433, 0.06);
          advance(C.albion, 0, 433, 380, 120, 1.6, 2);
          line(C.magdalena, 0, 314, -60, -120, EAST, 3);
          advance(C.magdalena, 0, 314, 520, 40, 2.2, 1);
          advance(C.payaRes, 0, 300, 300, 0, 1.8, 3);
          for (let i = 0; i < C.yaguachi.count; i++) if (!C.yaguachi.fallen[i] && r() < 0.5) C.yaguachi.moveTo(i, C.yaguachi.x[i] + 200, C.yaguachi.z[i], 1.5, 3 + r() * 3);
          fire(C.albion, 3, 0.4);
          startTick();
          officer(C.patOfficers, 0, -60, 20, EAST);
          officer(C.patOfficers, 1, -66, 26, EAST);
        }
      }
    }
    for (const c of Object.values(C)) {
      const on = used.has(c);
      for (const mesh of c.meshes) mesh.visible = on;
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
