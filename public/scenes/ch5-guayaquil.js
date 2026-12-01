// Guayaquil, 9 October 1820: the river port wakes up independent.
// Events follow the Wikipedia article "Independencia de Guayaquil" and the sources it cites
// (Archivo Histórico del Guayas; Villamil 1983; Destruge 1920). The town's layout here is an
// estimate: two-storey wooden houses with arcades (portales) in rows along the Guayas, the
// shore further west than today's landfilled Malecón, the barracks' positions unknown.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun } from "@scenes/engine";
import { Crowd, merge, cyl } from "@scenes/figures";
import { tileTexture, woodTexture, worldUV, houseBlocks, gableRoof, solid, infantryParts, officerParts, horseParts, townsfolkParts, Flag, glows, redrape, box, bar, grain } from "@scenes/ch5-common";

// On the old riverfront, near today's Malecón at the Palacio Municipal.
export const ORIGIN = [-79.8795, -2.192];

const SIZE = 2600;
const LIFT = 1.0;
const SHORE = 10; // x of the 1820 waterline (estimate)
const STREETS_X = [-30, -110, -190, -270, -350, -430, -610, -690]; // house rows parallel to the river
const CROSS_Z = [-700, -600, -500, -400, -300, -200, -100, 0, 100, 200, 300, 400, 500];
// Plaza Mayor / de Armas (today Parque Seminario) with the Iglesia Matriz (estimate of the plan).
const PLAZA = [-520, 330];

// Painted wooden house fronts: planks, shuttered windows on the upper floor, a portal below.
function woodHouseTexture(seed) {
  const tex = canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    const H = 8.4;
    const m = h / H;
    const px = w / 8;
    const paint = ["#d9cfb4", "#c9b48d", "#b9c4c0", "#d8c9a6", "#c7a98a"][seed % 5];
    g.fillStyle = paint;
    g.fillRect(0, 0, w, h);
    // Horizontal planks.
    for (let y = 0; y < h; y += 0.22 * m) {
      g.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.06})`;
      g.fillRect(0, y, w, 1.5);
    }
    grain(g, w, h, { amount: 0.08, clump: 2, seed });
    // Ground floor: deep shade of the portal, doors of the shops.
    g.fillStyle = "rgba(30,22,14,0.75)";
    g.fillRect(0, h - 3.6 * m, w, 3.6 * m);
    g.fillStyle = "#3a2716";
    for (const x of [0.8, 4.6]) g.fillRect(x * px, h - 2.8 * m, 2.0 * px, 2.8 * m);
    // Upper floor: tall shuttered windows (celosías) and a balcony rail.
    for (const x of [0.9, 4.7]) {
      g.fillStyle = "#3d5a4a";
      g.fillRect(x * px, h - 7.4 * m, 1.6 * px, 2.6 * m);
      g.fillStyle = "rgba(0,0,0,0.3)";
      for (let k = 0; k < 12; k++) g.fillRect(x * px, h - 7.4 * m + k * 0.22 * m, 1.6 * px, 1);
    }
    g.fillStyle = "#4a3320";
    g.fillRect(0, h - 4.9 * m, w, 0.12 * m);
    for (let k = 0; k < 40; k++) g.fillRect((k / 40) * w, h - 4.9 * m, 2, 0.8 * m);
  });
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

const groundTex = () =>
  canvasTexture(1024, 1024, (g, w, h) => {
    const r = rng(1820);
    const s = w / SIZE;
    const P = (x, z) => [(x + SIZE / 2) * s, (z + SIZE / 2) * s];
    // Land: packed earth streets, yards; the river: brown water of the Guayas.
    g.fillStyle = "#8a7a5c";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = ["rgba(90,110,60,0.35)", "rgba(120,100,70,0.3)", "rgba(70,90,50,0.35)"][i % 3];
      g.beginPath();
      g.ellipse(r() * w, r() * h, 3 + r() * 14, 2 + r() * 9, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    const [sx] = P(SHORE, 0);
    const grad = g.createLinearGradient(sx - 4, 0, sx + 30, 0);
    grad.addColorStop(0, "#6e6047");
    grad.addColorStop(0.15, "#5f5440");
    grad.addColorStop(0.3, "#6d5d43");
    grad.addColorStop(1, "#6a5a40");
    g.fillStyle = grad;
    g.fillRect(sx - 4, 0, w - sx + 4, h);
    // Current lines on the water.
    for (let i = 0; i < 900; i++) {
      const x = sx + 6 + r() * (w - sx);
      const y = r() * h;
      g.fillStyle = `rgba(${150 + r() * 40},${130 + r() * 30},${100 + r() * 20},${0.08 + r() * 0.1})`;
      g.fillRect(x, y, 1, 6 + r() * 30);
    }
    grain(g, w, h, { amount: 0.1, clump: 1, seed: 3 });
    // The plaza.
    const [px, pz] = P(PLAZA[0], PLAZA[1]);
    g.fillStyle = "#9a8a6a";
    g.fillRect(px - 40 * s, pz - 40 * s, 80 * s, 80 * s);
  });

// A sailing ship at anchor (generic early-19th-century brig; estimate).
function ship(len = 26) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(52, [70, 48, 30]), roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.9 });
  const sail = new THREE.MeshStandardMaterial({ color: 0xd9d0bb, roughness: 0.95 });
  const shape = new THREE.Shape();
  shape.moveTo(-len / 2, 1.2);
  shape.quadraticCurveTo(-len / 2 + 1, -1.6, -len / 2 + 4, -2.2);
  shape.lineTo(len / 2 - 5, -2.2);
  shape.quadraticCurveTo(len / 2, -1.2, len / 2 + 1.5, 1.6);
  shape.lineTo(-len / 2, 1.6);
  const hull = new THREE.ExtrudeGeometry(shape, { depth: 6.5, bevelEnabled: false });
  hull.translate(0, 0, -3.25);
  // Taper the hull toward bow and stern.
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const t = Math.min(1, Math.max(0.25, 1 - Math.pow(Math.abs(x) / (len / 2 + 1.5), 3)));
    p.setZ(i, p.getZ(i) * t);
  }
  hull.computeVertexNormals();
  const h = new THREE.Mesh(hull, wood);
  h.castShadow = true;
  g.add(h);
  const deck = new THREE.Mesh(box(len - 2, 0.2, 5.2, 0, 1.2, 0), wood);
  g.add(deck);
  for (const [x, H] of [[-len * 0.2, 20], [len * 0.18, 22]]) {
    const mast = new THREE.Mesh(cyl(0.18, 0.28, H, 7), dark);
    mast.position.set(x, 1.2 + H / 2, 0);
    g.add(mast);
    for (const [y, L] of [[0.45, 11], [0.7, 8], [0.9, 5.5]]) {
      const yard = new THREE.Mesh(cyl(0.12, 0.12, L, 5), dark);
      yard.rotation.x = Math.PI / 2;
      yard.position.set(x, 1.2 + H * y, 0);
      // Furled sail along the yard.
      const furl = new THREE.Mesh(cyl(0.28, 0.28, L * 0.9, 6), sail);
      furl.rotation.x = Math.PI / 2;
      furl.position.set(x + 0.1, 1.2 + H * y - 0.3, 0);
      g.add(yard, furl);
    }
  }
  const bowsprit = new THREE.Mesh(bar([len / 2, 1.6, 0], [len / 2 + 9, 4.5, 0], 0.16, 0.08, 6), dark);
  g.add(bowsprit);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

export function guayaquilLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-ch5-guayaquil",
    lngLat: ORIGIN,
    minZoom: 12,
    build(site) {
      api.site = site;
      api.light = addSun(site, { azimuth: 97, elevation: 30, color: 0xfff0d8, intensity: 2.2, range: 450 });
      const rand = rng(910);

      // Ground: the low riverbank. The terrain model here includes modern buildings, so the
      // ground takes the highest terrain nearby and is smoothed (the real town was nearly flat).
      const N = 170;
      const geo = new THREE.PlaneGeometry(SIZE, SIZE, N, N).rotateX(-Math.PI / 2);
      const alpha = canvasTexture(256, 256, (g, w, h) => {
        const grad = g.createRadialGradient(w / 2, h / 2, w * 0.34, w / 2, h / 2, w * 0.5);
        grad.addColorStop(0, "#fff");
        grad.addColorStop(1, "#000");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      }, { srgb: false });
      const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: groundTex(), alphaMap: alpha, transparent: true, roughness: 0.9, depthWrite: false }));
      ground.receiveShadow = true;
      ground.renderOrder = -1;
      site.root.add(ground);
      const cell = SIZE / N;
      const heights = new Float32Array((N + 1) * (N + 1));
      const smooth = () => {
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          let y = -1e9;
          for (const [dx, dz] of [[0, 0], [cell / 2, cell / 2], [-cell / 2, -cell / 2], [cell / 2, -cell / 2], [-cell / 2, cell / 2]]) {
            const v = site.groundAt(x + dx, z + dz);
            if (v != null && v > y) y = v;
          }
          heights[i] = y < -1e8 ? 0 : y;
        }
        // Max over neighbours, then two blurs: covers the bumps left by modern buildings.
        const at = (i, j) => heights[Math.min(N, Math.max(0, j)) * (N + 1) + Math.min(N, Math.max(0, i))];
        const mx = new Float32Array(heights.length);
        for (let j = 0; j <= N; j++)
          for (let i = 0; i <= N; i++) {
            let m = -1e9;
            for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) m = Math.max(m, at(i + a, j + b));
            mx[j * (N + 1) + i] = m;
          }
        heights.set(mx);
        for (let pass = 0; pass < 3; pass++) {
          const out = new Float32Array(heights.length);
          for (let j = 0; j <= N; j++)
            for (let i = 0; i <= N; i++) {
              let s = 0;
              for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += at(i + a, j + b);
              out[j * (N + 1) + i] = Math.max(heights[j * (N + 1) + i] * 0.6, s / 9);
            }
          heights.set(out);
        }
        // The river: flat water at about 1 m above sea level; the bank slopes down to it.
        let riverMax = -1e9;
        for (let i = 0; i < pos.count; i++) if (pos.getX(i) > SHORE + 60 && Math.abs(pos.getZ(i)) < 900) riverMax = Math.max(riverMax, heights[i]);
        const water = Math.min(riverMax, 6 - site.altitude);
        api.water = water;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const t = Math.min(1, Math.max(0, (x - (SHORE - 40)) / 50));
          heights[i] = heights[i] * (1 - t) + water * t;
          pos.setY(i, heights[i] + LIFT);
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();
      };
      // Height of the smoothed ground at a local point (bilinear).
      const gAt = (x, z) => {
        const fx = (x + SIZE / 2) / cell;
        const fz = (z + SIZE / 2) / cell;
        const i = Math.min(N - 1, Math.max(0, Math.floor(fx)));
        const j = Math.min(N - 1, Math.max(0, Math.floor(fz)));
        const tx = fx - i;
        const tz = fz - j;
        const H = (a, b) => heights[b * (N + 1) + a];
        return (H(i, j) * (1 - tx) + H(i + 1, j) * tx) * (1 - tz) + (H(i, j + 1) * (1 - tx) + H(i + 1, j + 1) * tx) * tz;
      };
      api.gAt = gAt;
      const ground3 = (x, z) => gAt(x, z) + LIFT;

      // Houses in rows along the river; lots 8–16 m wide, about 14 m deep (estimate).
      const lots = [];
      for (const sx of STREETS_X)
        for (let k = 0; k < CROSS_Z.length - 1; k++) {
          const z0 = CROSS_Z[k] + 6;
          const z1 = CROSS_Z[k + 1] - 6;
          for (const side of [-1, 1]) {
            if (sx === STREETS_X[0] && side === 1) continue; // the riverfront row faces the water
            let z = z0;
            while (z < z1 - 5) {
              const w = Math.min(z1 - z, 8 + rand() * 8);
              const x = sx + side * (6 + 7);
              if (Math.hypot(x - PLAZA[0], z + w / 2 - PLAZA[1]) > 60 && rand() < 0.93)
                lots.push({ x, z: z + w / 2, w, d: 14, rot: Math.PI / 2, storeys: 2, maxSlope: 99 });
              z += w;
            }
          }
        }
      const houses = houseBlocks(site.root, lots, { wall1: woodHouseTexture(1), wall2: woodHouseTexture(2), roof: tileTexture(14), lift: LIFT });
      // Portal posts in front of the riverfront row.
      const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 3.6, 0.22).translate(0, 1.8, 0), new THREE.MeshStandardMaterial({ map: woodTexture(8, [80, 60, 40]), roughness: 0.8 }), 600);
      posts.frustumCulled = false;
      const postPts = [];
      for (const L of lots) if (L.x > STREETS_X[0] - 20) for (let t = -L.w / 2 + 1; t < L.w / 2; t += 3.2) postPts.push([L.x + L.d / 2 + 2.2, L.z + t]);
      posts.count = Math.min(600, postPts.length);

      // Iglesia Matriz on the plaza (wooden, with a tower; estimate).
      const mats = {
        wall: new THREE.MeshStandardMaterial({ map: woodHouseTexture(4), roughness: 0.9 }),
        roof: new THREE.MeshStandardMaterial({ map: tileTexture(15), roughness: 0.85, side: THREE.DoubleSide }),
      };
      mats.wall.map.wrapT = THREE.RepeatWrapping;
      const church = new THREE.Group();
      church.add(solid(18, 12, 50, mats.wall));
      const crf = new THREE.Mesh(worldUV(gableRoof(50, 18, 0.45, 0.6), 3, 3), mats.roof);
      crf.rotation.y = Math.PI / 2;
      crf.position.y = 11.95;
      const tower = solid(7, 24, 7, mats.wall);
      tower.position.set(0, 0, 27);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(4.6, 7, 4), mats.roof);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(0, 27.5, 27);
      church.add(crf, tower, spire);
      church.position.set(PLAZA[0] - 52, 0, PLAZA[1]);
      church.rotation.y = -Math.PI / 2;
      church.traverse((o) => (o.castShadow = o.receiveShadow = true));
      site.root.add(church);

      // Barracks (positions unknown: estimate) — a walled yard with a low building.
      const cuartel = (x, z) => {
        const g = new THREE.Group();
        const b = solid(40, 6, 14, mats.wall);
        b.position.z = -12;
        const rf = new THREE.Mesh(worldUV(gableRoof(40, 14, 0.4, 0.6), 3, 3), mats.roof);
        rf.position.set(0, 5.95, -12);
        g.add(b, rf);
        for (const [w, d, px, pz] of [[40, 0.6, 0, 18], [0.6, 30, -20, 3], [0.6, 30, 20, 3]]) {
          const wall = solid(w, 2.6, d, mats.wall);
          wall.position.set(px, 0, pz);
          g.add(wall);
        }
        g.position.set(x, 0, z);
        g.traverse((o) => (o.castShadow = o.receiveShadow = true));
        site.root.add(g);
        return g;
      };
      api.artilleria = [-150, -340];
      api.daule = [-300, 120];
      const cuarteles = [cuartel(...api.artilleria), cuartel(...api.daule)];

      // Ships at anchor in the river.
      const ships = [];
      for (const [x, z, rot, len] of [[85, -230, 0.2, 28], [120, -60, -0.1, 24], [90, 140, 0.05, 30], [200, -380, 0.3, 22], [230, 320, -0.2, 26]]) {
        const s = ship(len);
        s.position.set(x, 0, z);
        s.rotation.y = Math.PI / 2 + rot;
        site.root.add(s);
        ships.push(s);
      }
      // Wooden wharf in front of the plaza (estimate).
      const wharf = new THREE.Mesh(box(40, 0.6, 9), new THREE.MeshStandardMaterial({ map: woodTexture(21, [100, 80, 55]), roughness: 0.9 }));
      wharf.position.set(SHORE + 16, 0, 250);
      site.root.add(wharf);

      // Trees in yards and along the bank.
      const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3, 1).translate(0, 5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), 260);
      trees.frustumCulled = false;
      const treePts = [];
      for (let i = 0; i < 260; i++) {
        const x = -700 + rand() * 640;
        const z = -800 + rand() * 1500;
        if (STREETS_X.some((sx) => Math.abs(x - sx) < 22)) continue;
        if (Math.abs(x - PLAZA[0]) < 50 && Math.abs(z - PLAZA[1]) < 50) continue;
        treePts.push([x, z, 0.7 + rand() * 0.7]);
      }
      trees.count = treePts.length;
      treePts.forEach((p, i) => trees.setColorAt(i, new THREE.Color().setHSL(0.25 + rand() * 0.06, 0.35, 0.18 + rand() * 0.08)));
      site.root.add(trees, posts);

      const seatAll = () => {
        smooth();
        houses.rebuild(gAt);
        const m = new THREE.Matrix4();
        postPts.slice(0, posts.count).forEach(([x, z], i) => {
          m.makeTranslation(x, gAt(x, z) + LIFT, z);
          posts.setMatrixAt(i, m);
        });
        posts.instanceMatrix.needsUpdate = true;
        treePts.forEach(([x, z, s], i) => {
          m.makeScale(s, s, s).setPosition(x, gAt(x, z) + LIFT - 0.5, z);
          trees.setMatrixAt(i, m);
        });
        trees.instanceMatrix.needsUpdate = true;
        church.position.y = gAt(church.position.x, church.position.z) + LIFT;
        for (const c of cuarteles) c.position.y = gAt(c.position.x, c.position.z) + LIFT;
        // The river: ships float at the level of the water (terrain at the bank, about 1 m).
        for (const s of ships) s.position.y = api.water + LIFT - 1.2;
        wharf.position.y = gAt(wharf.position.x, wharf.position.z) + LIFT + 0.5;
      };
      redrape(site, seatAll, { minZoom: 12 });

      // People.
      const C = {};
      const mk = (key, parts, n, tint, tint2, seed = 1) => {
        const c = new Crowd(site.root, parts, n, { seed: seed + n, tint, tint2 });
        c.ground = ground3;
        C[key] = c;
        return c;
      };
      const col = (h, s, l) => (i, r) => new THREE.Color().setHSL(h, s, l * (0.88 + r() * 0.2));
      // Granaderos de Reserva (uniform: estimate), the Daule cavalry, officers, townspeople.
      mk("granMarch", infantryParts({ pose: "shoulder", hat: "shako" }), 120, col(0.62, 0.45, 0.22), col(0.1, 0.08, 0.86), 2);
      mk("granRest", infantryParts({ pose: "rest", hat: "shako" }), 300, col(0.62, 0.45, 0.22), col(0.1, 0.08, 0.86), 3);
      mk("officers", officerParts(), 8, col(0.62, 0.5, 0.18), col(0.1, 0.08, 0.86), 4);
      mk("horses", horseParts({ rider: "dragoon" }), 40, (i, r) => new THREE.Color().setHSL(0.07, 0.4, [0.12, 0.2, 0.3, 0.45][i % 4]), col(0.0, 0.5, 0.3), 5);
      const earthy = (i, r) => new THREE.Color().setHSL([0.08, 0.1, 0.58, 0.02, 0.13][i % 5], 0.12 + r() * 0.25, 0.3 + r() * 0.35);
      const darkC = (i, r) => new THREE.Color().setHSL(0.08, 0.1 + r() * 0.15, 0.1 + r() * 0.2);
      mk("men", townsfolkParts(), 420, earthy, darkC, 6);
      mk("women", townsfolkParts({ women: true }), 260, earthy, darkC, 7);
      api.C = C;
      api.flag = new Flag(site.root, "guayaquil", { w: 2.6, h: 1.8, pole: 10 });
      // Two hand lanterns that follow the officers leading the Granaderos (estimate).
      api.handLights = [[0, 0, 2.0], [0, 0, 2.0]];
      api.handGlow = glows(site, site.root, api.handLights, { size: 5, ground: ground3 });
      api.lanterns = glows(site, site.root, [
        ...[-260, -180, -100, -20, 60, 140, 220].map((z) => [STREETS_X[0] + 9, z, 3]),
        ...[-300, -200, -100, 0, 100].map((z) => [STREETS_X[1] + 6, z, 3]),
        [api.artilleria[0], api.artilleria[1] + 18, 3], [api.daule[0], api.daule[1] + 18, 3],
      ], { size: 7, ground: ground3 });
      site.onUpdate((dt) => {
        for (const c of Object.values(C)) if (c.meshes[0].visible) c.update(dt);
        const [fx, fz] = [PLAZA[0] + 20, PLAZA[1] - 20];
        api.flag.group.position.set(fx, ground3(fx, fz), fz);
        api.flag.update(dt, ground3);
        for (let k = 0; k < 2; k++) {
          api.handLights[k][0] = C.officers.x[k] + 0.5;
          api.handLights[k][1] = C.officers.z[k];
        }
        api.handGlow.visible = api.phase === "night1820";
        for (const [i, s] of ships.entries()) s.rotation.z = Math.sin(performance.now() / 1800 + i) * 0.015;
      });

      api.ready = true;
      setPhase(api.pending ?? "night1820");
    },
  });

  function setLight(night, focus) {
    const { sun, hemi } = api.light;
    const az = ((night ? 250 : 97) * Math.PI) / 180;
    const el = ((night ? 35 : 28) * Math.PI) / 180;
    sun.target.position.set(focus[0], 0, focus[1]);
    sun.position.set(focus[0] + Math.sin(az) * Math.cos(el) * 600, Math.sin(el) * 600, focus[1] - Math.cos(az) * Math.cos(el) * 600);
    sun.color.set(night ? 0x9aa8d8 : 0xffe8c8);
    sun.intensity = night ? 0.8 : 2.3;
    hemi.intensity = night ? 0.9 : 1.0;
    hemi.color.set(night ? 0x7080b0 : 0xbfd4ff);
    api.site.renderer.toneMappingExposure = night ? 1.9 : 1.0;
  }

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const r = rng(phase.length * 17);
    const { C } = api;
    const used = new Set();
    for (const c of Object.values(C)) {
      c.visible.fill(0);
      c.fallen.fill(0);
      for (let i = 0; i < c.count; i++) c.place(i, 0, 0, 0);
    }
    const put = (c, i, x, z, h) => {
      used.add(c);
      c.visible[i] = 1;
      c.place(i, x, z, h);
    };
    const S = Math.PI; // heading north (−z)
    if (phase === "night1820") {
      // Night of 8–9 October: about 50 Granaderos with Febres Cordero take the artillery
      // barracks; about 25 with Urdaneta take the Daule squadron's quarters, where Captain
      // Joaquín Magallar is killed resisting (Wikipedia, citing Efemérides and Diario Los Andes).
      setLight(true, [-200, -100]);
      api.lanterns.visible = true;
      const [ax, az] = api.artilleria;
      const [dx, dz] = api.daule;
      for (let k = 0; k < 50; k++) {
        const x = STREETS_X[1] - 2 + (k % 3) * 0.8;
        const z = 120 + Math.floor(k / 3) * 1.3;
        put(C.granMarch, k, x, z, S);
        C.granMarch.route(k, [[x, az + 40], [ax - 4 + (k % 6) * 1.2, az + 12 + Math.floor(k / 6) * 1.2]], 1.6, r() * 0.5);
      }
      for (let k = 0; k < 25; k++) {
        const x = STREETS_X[2] + 2 + (k % 3) * 0.8;
        const z = -40 - Math.floor(k / 3) * 1.3;
        put(C.granMarch, 50 + k, x, z, 0);
        C.granMarch.route(50 + k, [[x, dz + 30], [dx - 6 + (k % 5) * 1.2, dz + 10 + Math.floor(k / 5) * 1.2]], 1.6, r() * 0.5);
      }
      put(C.officers, 0, STREETS_X[1] + 2, 116, S);
      C.officers.route(0, [[STREETS_X[1] + 2, az + 44], [ax, az + 18]], 1.6, 0);
      put(C.officers, 1, STREETS_X[2] + 4, -36, 0);
      C.officers.route(1, [[STREETS_X[2] + 4, dz + 34], [dx, dz + 14]], 1.6, 0);
      put(C.officers, 2, dx + 3, dz + 6, Math.PI);
      C.officers.fallen[2] = 1; // Magallar
      // The Daule horses in their yard.
      for (let k = 0; k < 30; k++) put(C.horses, k, dx - 14 + (k % 10) * 3, dz - 2 + Math.floor(k / 10) * 3.5, r() * 6);
      api.flag.group.visible = false;
    } else {
      // Morning of 9 October: the troops formed in the plaza; the town comes out. The flag of
      // the Provincia Libre (sky blue and white, three stars) is the one adopted in 1820.
      setLight(false, PLAZA);
      api.lanterns.visible = false;
      const [px, pz] = PLAZA;
      for (let k = 0; k < 300; k++) put(C.granRest, k, px - 24 + (k % 50) * 0.9, pz - 26 + Math.floor(k / 50) * 1.1, 0);
      for (let k = 0; k < 4; k++) put(C.officers, k, px - 6 + k * 3, pz - 30, Math.PI);
      for (let k = 0; k < 420; k++) {
        const a = r() * Math.PI * 2;
        const d = 22 + r() * 16;
        put(C.men, k, px + Math.cos(a) * d, pz + 8 + Math.sin(a) * d * 0.7, Math.atan2(-Math.cos(a), -Math.sin(a)) + (r() - 0.5));
      }
      for (let k = 0; k < 260; k++) {
        const a = r() * Math.PI * 2;
        const d = 24 + r() * 14;
        put(C.women, k, px + Math.cos(a) * d, pz + 8 + Math.sin(a) * d * 0.7, Math.atan2(-Math.cos(a), -Math.sin(a)) + (r() - 0.5));
      }
      api.flag.group.visible = true;
    }
    for (const c of Object.values(C)) for (const m of c.meshes) m.visible = used.has(c);
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
