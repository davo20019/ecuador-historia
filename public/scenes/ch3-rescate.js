// The ransom room at Cajamarca, 1532–1533. Built inside the Cajamarca site (scenes/cajamarca.js
// calls ransomRoom() and shows it in the "ransom" phase), so it shares that scene's town and light.
//
// Sources (see /capitulo-3/fuentes#rescate):
//   Xerez (1534): a room "twenty-two feet long and seventeen wide, up to a white line which is half way
//     up the wall", "a man's stature and a half"; vessels "such as jars, pots, vases, besides lumps";
//     silver: "fill the whole chamber with it twice over"; loads arriving daily, "great pots weighing two
//     or three arrobas"; everything stored where Atahualpa's guards were, counted piece by piece.
//   Hernando Pizarro (1533): the room "seventeen or eighteen feet wide, and thirty-five feet long".
//   Pedro Pizarro (1571): gold in the room "where the Marquis was"; silver twice the big galpón.
// Feet are Castilian pies (0.279 m). An estado (a man's height) is taken as ~1.67 m.
import * as THREE from "three";
import { canvasTexture, rng } from "@scenes/engine";
import { Crowd, at, cyl, merge } from "@scenes/figures";
import {
  ashlarTex, grainTex, goldMaterial, goldTint, silverTint, envFor, textLabel, andean, spaniard,
  doubletTint, jarProfile, cupProfile, potProfile, llamaGeo, idolGeo,
} from "@scenes/ch3-common";

const PIE = 0.279;
export const ROOM = {
  L: 22 * PIE, // 6.1 m (Xerez)
  W: 17 * PIE, // 4.7 m (Xerez; Hernando Pizarro 17–18)
  L_HP: 35 * PIE, // 9.8 m (Hernando Pizarro)
  line: 1.5 * 1.67, // ~2.5 m: "a man's stature and a half"
  wall: 2 * 1.5 * 1.67, // the line is "half way up the wall" (Xerez): ~5 m
  thick: 0.9,
};

// Gold jumble seen in section and on the heap: many overlapping vessels and plates.
const jumbleTex = (silver = false) =>
  canvasTexture(512, 512, (g, w, h) => {
    const r = rng(silver ? 92 : 91);
    g.fillStyle = silver ? "#3a3c40" : "#4a3210";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 6 + r() * 26;
      const L = silver ? 50 + r() * 30 : 30 + r() * 26;
      const grad = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 1, x, y, rad);
      grad.addColorStop(0, silver ? `hsl(210,6%,${Math.min(98, L + 25)}%)` : `hsl(${44 + r() * 6},90%,${Math.min(85, L + 30)}%)`);
      grad.addColorStop(0.6, silver ? `hsl(210,5%,${L}%)` : `hsl(${38 + r() * 8},80%,${L}%)`);
      grad.addColorStop(1, silver ? "hsl(210,5%,22%)" : "hsl(32,70%,16%)");
      g.fillStyle = grad;
      g.beginPath();
      if (r() < 0.5) g.ellipse(x, y, rad, rad * (0.3 + r() * 0.7), r() * 3, 0, Math.PI * 2);
      else g.rect(x - rad / 2, y - rad, rad, rad * 2);
      g.fill();
    }
  });

/**
 * @param site   the Cajamarca SiteLayer
 * @param o.pos  [x, z] room center in the Cajamarca frame
 * @param o.out  [nx, nz] unit vector the room's door side faces (toward the street)
 * @param o.ground (x, z) -> y of the draped ground
 */
export function ransomRoom(site, { pos, out, ground }) {
  const R = ROOM;
  const env = envFor(site);
  const group = new THREE.Group();
  group.rotation.y = Math.atan2(out[0], out[1]); // local +z = out
  site.root.add(group);
  const ex = [Math.cos(group.rotation.y), -Math.sin(group.rotation.y)];
  // Local room coords (lx along the long side, lz toward the street) -> Cajamarca frame.
  const toW = (lx, lz) => [pos[0] + ex[0] * lx + out[0] * lz, pos[1] + ex[1] * lx + out[1] * lz];

  // ---- Close-up ground: packed earth, tufts of grass and stones around the room (the big ground
  // texture is too coarse at this distance) ----
  const PATCH = 130;
  const patchGeo = new THREE.PlaneGeometry(PATCH, PATCH, 52, 52).rotateX(-Math.PI / 2);
  const earth = grainTex({ w: 512, h: 512, base: "#8d7656", palette: ["#6f5b40", "#a08a68", "#7b6a4a", "#5f6b3a", "#77803f", "#9c9070", "#4f432f"], count: 26000, size: [1, 4], blotches: 70, blotch: [20, 70], seed: 77, repeat: [14, 14] });
  const fade = canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.5);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });
  fade.wrapS = fade.wrapT = THREE.ClampToEdgeWrapping;
  const patch = new THREE.Mesh(patchGeo, new THREE.MeshStandardMaterial({ map: earth, alphaMap: fade, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  patch.receiveShadow = true;
  patch.renderOrder = 1;
  site.root.add(patch);
  const patchBase = patchGeo.attributes.position.array.slice();

  // ---- Walls: Inca coursed stone (the real room's masonry is not described: estimate) ----
  const stone = new THREE.MeshStandardMaterial({ map: ashlarTex(14), roughness: 0.92 });
  const wallMat = (len, hgt) => {
    const m = stone.clone();
    m.map = stone.map.clone();
    m.map.repeat.set(len / 3, hgt / 3);
    m.map.needsUpdate = true;
    return m;
  };
  const FOUND = 8; // foundations below grade, so a slope never shows a gap
  const wall = (len, hgt, x, z, rotY) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(len, hgt + FOUND, R.thick).translate(0, (hgt + FOUND) / 2 - FOUND, 0), wallMat(len, hgt));
    w.position.set(x, 0, z);
    w.rotation.y = rotY;
    w.castShadow = w.receiveShadow = true;
    group.add(w);
    return w;
  };
  const t = R.thick;
  wall(R.L + 2 * t, R.wall, 0, -R.W / 2 - t / 2, 0); // back
  wall(R.W, R.wall, -R.L / 2 - t / 2, 0, Math.PI / 2);
  wall(R.W, R.wall, R.L / 2 + t / 2, 0, Math.PI / 2);
  // Front wall cut away to 0.9 m so the inside can be seen (a drawing device; the real wall was full height).
  const front = wall(R.L + 2 * t, 0.9, 0, R.W / 2 + t / 2, 0);
  // A ragged top on the cut wall reads as a section, not a finished wall.
  front.material.color.set(0xd8d0c4);

  // Trapezoidal niches on the back wall (usual Inca form; not described for this room).
  const niche = new THREE.Shape([new THREE.Vector2(-0.3, 0), new THREE.Vector2(0.3, 0), new THREE.Vector2(0.22, 0.85), new THREE.Vector2(-0.22, 0.85)]);
  const nicheMat = new THREE.MeshStandardMaterial({ color: 0x1d1813, roughness: 1 });
  for (const x of [-1.9, 0, 1.9]) {
    const n = new THREE.Mesh(new THREE.ShapeGeometry(niche), nicheMat);
    n.position.set(x, 3.15, -R.W / 2 + 0.01);
    group.add(n);
  }
  // Floor of packed earth.
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(R.L + 2 * t, 0.4, R.W + 2 * t).translate(0, -0.2, 0),
    new THREE.MeshStandardMaterial({ map: grainTex({ base: "#7d6a52", palette: ["#5e4e3a", "#94806a", "#6b5a46"], count: 3000, size: [1, 4], seed: 3 }), roughness: 1 }),
  );
  floor.receiveShadow = true;
  group.add(floor);

  // ---- The white line, at a man's stature and a half (Xerez) ----
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.8, emissive: 0x333333 });
  const lineParts = [
    at(new THREE.BoxGeometry(R.L, 0.07, 0.03), 0, R.line, -R.W / 2 + 0.015),
    at(new THREE.BoxGeometry(0.03, 0.07, R.W), -R.L / 2 + 0.015, R.line, 0),
    at(new THREE.BoxGeometry(0.03, 0.07, R.W), R.L / 2 - 0.015, R.line, 0),
  ];
  group.add(new THREE.Mesh(merge(lineParts), lineMat));

  // ---- Hernando Pizarro's length, as a ghost outline on the ground ----
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.85, depthWrite: false });
  const x0 = -R.L / 2;
  const x1 = x0 + R.L_HP;
  const gw = 0.12;
  const ghost = new THREE.Mesh(
    merge([
      at(new THREE.BoxGeometry(x1 - R.L / 2 - t, 0.05, gw), (x1 + R.L / 2 + t) / 2, 0.06, -R.W / 2),
      at(new THREE.BoxGeometry(x1 - R.L / 2 - t, 0.05, gw), (x1 + R.L / 2 + t) / 2, 0.06, R.W / 2),
      at(new THREE.BoxGeometry(gw, 0.05, R.W), x1, 0.06, 0),
    ]),
    ghostMat,
  );
  group.add(ghost);

  // ---- The gold: a heap of objects whose surface rises toward the line ----
  const gold = goldMaterial(site);
  const jumble = new THREE.MeshStandardMaterial({ map: jumbleTex(false), color: 0xffb84a, metalness: 0.9, roughness: 0.4, envMap: env, envMapIntensity: 0.55 });
  const iw = R.L - 0.1;
  const id = R.W - 0.1;
  const block = new THREE.Mesh(new THREE.BoxGeometry(iw, 1, id).translate(0, 0.5, 0), jumble);
  group.add(block);
  const heapGeo = new THREE.PlaneGeometry(iw, id, 24, 18).rotateX(-Math.PI / 2);
  const heap = new THREE.Mesh(heapGeo, jumble);
  heap.receiveShadow = true;
  group.add(heap);

  const kinds = [
    { geo: new THREE.LatheGeometry(jarProfile(0.16, 0.42), 10), n: 130 }, // jars
    { geo: new THREE.LatheGeometry(potProfile(0.3, 0.38), 12), n: 45 }, // great pots ("two or three arrobas")
    { geo: new THREE.LatheGeometry(cupProfile(0.08, 0.17), 9), n: 150 }, // cups
    { geo: cyl(0.2, 0.2, 0.014, 14), n: 230 }, // plates
    { geo: llamaGeo(1), n: 45 }, // "sheep" (llamas)
    { geo: idolGeo(1.1), n: 30 }, // shepherds and figures
    { geo: merge([0, 1, 2, 3, 4].map((k) => at(cyl(0.008, 0.006, 0.55, 4), (k - 2) * 0.02, 0, 0, Math.PI / 2, 0, (k - 2) * 0.1))), n: 50 }, // gold straws
    { geo: new THREE.IcosahedronGeometry(0.09, 0), n: 120 }, // lumps
  ];
  const rand = rng(1533);
  const items = [];
  for (const k of kinds) {
    const mesh = new THREE.InstancedMesh(k.geo, gold, k.n);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    for (let i = 0; i < k.n; i++) {
      mesh.setColorAt(i, goldTint(i, rand));
      items.push({
        mesh, i,
        x: (rand() - 0.5) * (iw - 0.5),
        z: (rand() - 0.5) * (id - 0.5),
        j: rand() * 0.14,
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 2.2, rand() * 6.3, (rand() - 0.5) * 2.2)),
      });
    }
    group.add(mesh);
  }

  // ---- Silver: piled outside along the side of the room (where it was kept is not recorded) ----
  const silverMat = goldMaterial(site, { roughness: 0.22 });
  const silverJumble = new THREE.MeshStandardMaterial({ map: jumbleTex(true), metalness: 0.85, roughness: 0.3, envMap: env });
  const sCenter = [-(R.L / 2 + t + 2.9), 1.2];
  const sHeapGeo = new THREE.CircleGeometry(2.6, 28).rotateX(-Math.PI / 2);
  const sHeap = new THREE.Mesh(sHeapGeo, silverJumble);
  sHeap.position.set(sCenter[0], 0, sCenter[1]);
  sHeap.receiveShadow = true;
  group.add(sHeap);
  const sBase = sHeapGeo.attributes.position.array.slice();
  const sItems = [];
  let silverY = 0;
  for (const k of [kinds[0], kinds[2], kinds[3], kinds[3], kinds[1]]) {
    const n = 70;
    const mesh = new THREE.InstancedMesh(k.geo, silverMat, n);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      mesh.setColorAt(i, silverTint(i, rand));
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 2.4;
      sItems.push({ mesh, i, x: Math.cos(a) * d, z: Math.sin(a) * d, j: rand() * 0.12, q: new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 2.2, rand() * 6.3, (rand() - 0.5) * 2.2)) });
    }
    group.add(mesh);
  }
  // A mat of cloth under the silver.
  const mat = new THREE.Mesh(new THREE.CircleGeometry(2.9, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grainTex({ base: "#8a7a5c", palette: ["#6a5a40", "#a89874", "#7a2f22"], count: 2500, size: [2, 5], seed: 8 }), roughness: 1 }));
  mat.position.set(sCenter[0], 0.03, sCenter[1]);
  mat.receiveShadow = true;
  group.add(mat);

  // ---- Labels ----
  const labels = new THREE.Group();
  group.add(labels);
  const lab = (text, x, y, z, h = 0.55) => {
    const l = textLabel(text, { h });
    l.position.set(x, y, z);
    labels.add(l);
    return l;
  };
  lab("Raya blanca · «estado y medio» ≈ 2,5 m", -0.6, R.line + 0.75, -R.W / 2 + 0.4, 0.42);
  lab("Xerez: 22 × 17 pies", -R.L / 2 + 0.6, R.wall + 0.7, -R.W / 2, 0.42);
  lab("Hernando Pizarro: 35 pies", x1 - 0.8, 0.9, -R.W / 2 + 0.6, 0.42);
  lab("Plata: «dos veces» el cuarto", sCenter[0] + 1.6, 3.4, sCenter[1] - 1, 0.42);

  // ---- People: carriers, guards and a notary counting each piece ----
  const tunics = grainTex({ base: "#ffffff", palette: ["#e8e0d2", "#d6ccba", "#f4efe6"], count: 1200, size: [1, 3], seed: 21 });
  // Undyed and natural-dyed cotton and wool: browns, greys, ochres, some deep reds and indigo.
  const tunicTint = (i, r) => new THREE.Color().setHSL([0.07, 0.09, 0.02, 0.11, 0.62, 0.08][(r() * 6) | 0], 0.12 + r() * 0.3, 0.2 + r() * 0.28);
  const loadTint = (i, r) => new THREE.Color().setHSL(r(), 0.2 + r() * 0.3, 0.45 + r() * 0.2);
  const NG = 36;
  const NS = 14;
  const gc = new Crowd(group, andean(site, { tunic: tunics, load: "gold", pose: "carry" }), NG, { seed: 51, tint: tunicTint, tint2: loadTint });
  const sc = new Crowd(group, andean(site, { tunic: tunics, load: "silver", pose: "carry" }), NS, { seed: 52, tint: tunicTint, tint2: loadTint });
  const ec = new Crowd(group, andean(site, { tunic: tunics }), NG + NS, { seed: 53, tint: tunicTint });
  const guards = new Crowd(group, spaniard(), 5, { seed: 54, tint: doubletTint });
  const notary = new Crowd(group, spaniard({ helmet: false }), 1, { seed: 55, tint: () => new THREE.Color(0x1d1a18) });
  // Crowds are children of the rotated group: their ground function takes local coords.
  const localGround = (lx, lz) => {
    const [x, z] = toW(lx, lz);
    return ground(x, z) - group.position.y;
  };
  for (const c of [gc, sc, ec, guards, notary]) c.ground = localGround;

  const table = new THREE.Mesh(
    merge([at(new THREE.BoxGeometry(1.2, 0.06, 0.7), 0, 0.78, 0), ...[[-0.5, -0.28], [0.5, -0.28], [-0.5, 0.28], [0.5, 0.28]].map(([x, z]) => at(new THREE.BoxGeometry(0.06, 0.78, 0.06), x, 0.39, z))]),
    new THREE.MeshStandardMaterial({ map: grainTex({ base: "#5a3d24", palette: ["#3e2a18", "#6e4c2e"], count: 800, size: [1, 3], streak: 3, seed: 6 }), roughness: 0.8 }),
  );
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xeee6d2 }));
  paper.position.set(0.2, 0.815, 0);
  const tableG = new THREE.Group();
  tableG.add(table, paper);
  tableG.position.set(-1.9, 0, R.W / 2 + t + 2.2);
  table.castShadow = true;
  group.add(tableG);

  // Street in front of the room (lz = streetZ), carriers come from +lx and leave toward -lx.
  const streetZ = R.W / 2 + t + 7;
  const door = [0.3, R.W / 2 + t + 0.6];
  const S = { level: 0.7, shown: 0.7, active: false, silver: 0 };
  const state = new Uint8Array(NG + NS); // 0 loaded walking in, 1 empty walking out
  const startLoaded = (k, delay) => {
    const silver = k >= NG;
    const c = silver ? sc : gc;
    const i = silver ? k - NG : k;
    c.visible[i] = 1;
    ec.visible[k] = 0;
    const x0 = 32 + rand() * 6;
    c.place(i, x0, streetZ + (rand() - 0.5) * 2.5, -Math.PI / 2);
    const tgt = silver ? [sCenter[0] + 2.2 + rand() * 1.2, sCenter[1] + 2.4 + rand() * 1.2] : [door[0] + (rand() - 0.5) * 2.4, door[1] + rand() * 0.5];
    c.route(i, [[8 + rand() * 3, streetZ + (rand() - 0.5) * 2], tgt], 1.25 + rand() * 0.25, delay);
    state[k] = 0;
  };
  const dropAndLeave = (k) => {
    const silver = k >= NG;
    const c = silver ? sc : gc;
    const i = silver ? k - NG : k;
    c.visible[i] = 0;
    ec.visible[k] = 1;
    ec.place(k, c.x[i], c.z[i], c.heading[i]);
    ec.route(k, [[-6 - rand() * 3, streetZ + 1 + (rand() - 0.5) * 2], [-45 - rand() * 10, streetZ + (rand() - 0.5) * 3]], 1.35 + rand() * 0.2, 1.2 + rand());
    state[k] = 1;
    if (silver) S.silver = Math.min(1, S.silver + 0.018);
    else S.level = Math.min(R.line, S.level + 0.085);
  };

  function reset() {
    S.level = S.shown = 0.9;
    S.silver = 0.15;
    ec.visible.fill(0);
    for (let k = 0; k < NG + NS; k++) startLoaded(k, (k / (NG + NS)) * 24 + rand() * 1.5);
    // Guards by the door and along the street; the notary at the table.
    const gp = [[-3.4, R.W / 2 + t + 1.2, 0.6], [3.4, R.W / 2 + t + 1.4, -0.4], [R.L / 2 + t + 0.8, R.W / 2 + 0.5, 0.9], [-R.L / 2 - t - 1.2, R.W / 2 + 2, 1.6], [5.5, streetZ - 2.5, 2.6]];
    gp.forEach(([x, z, h], i) => guards.place(i, x, z, h));
    notary.place(0, -1.9, R.W / 2 + t + 2.85, Math.PI);
  }

  const m4 = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const pv = new THREE.Vector3();
  // Surface of the gold heap: a mound by the door that flattens as the room fills.
  const surf = (x, z, L) => {
    const f = 1 - L / R.line;
    const d2 = (x - door[0]) ** 2 + (z - R.W / 2) ** 2;
    return Math.min(R.line + 0.12, L + (0.25 + 0.6 * f) * Math.exp(-d2 / (5 + 10 * (1 - f))));
  };
  let tt = 0;
  function update(dt) {
    if (!group.visible || !S.active) return;
    tt += dt;
    // Labels sit inside the rotated room group: undo its turn so they face the camera.
    const b = (-site.map.getBearing() * Math.PI) / 180 - group.rotation.y;
    for (const l of labels.children) l.rotation.y = b;
    for (const c of [gc, sc, ec, guards, notary]) c.update(dt);
    // Small idle turns for the guards.
    for (let i = 0; i < guards.count; i++) guards.heading[i] += Math.sin(tt * 0.4 + i * 2) * dt * 0.15;
    for (let k = 0; k < NG + NS; k++) {
      const silver = k >= NG;
      const c = silver ? sc : gc;
      const i = silver ? k - NG : k;
      if (state[k] === 0 && c.visible[i] && !c.moving[i]) dropAndLeave(k);
      else if (state[k] === 1 && !ec.moving[k]) {
        // Once the gold reaches the line, only silver keeps coming.
        if (silver || S.level < R.line - 0.01) startLoaded(k, rand() * 4);
        else ec.visible[k] = 0;
      }
    }
    if (Math.abs(S.shown - S.level) > 0.001 || tt < 0.2) {
      S.shown += (S.level - S.shown) * Math.min(1, dt * 1.5);
      const L = S.shown;
      block.scale.y = Math.max(0.01, L - 0.08);
      const p = heapGeo.attributes.position;
      for (let v = 0; v < p.count; v++) p.setY(v, surf(p.getX(v), p.getZ(v), L) - 0.06);
      p.needsUpdate = true;
      heapGeo.computeVertexNormals();
      for (const it of items) {
        pv.set(it.x, surf(it.x, it.z, L) - 0.02 + it.j * 0.6, it.z);
        m4.compose(pv, it.q, one);
        it.mesh.setMatrixAt(it.i, m4);
      }
      for (const k of kinds) k.mesh?.instanceMatrix && (k.mesh.instanceMatrix.needsUpdate = true);
      for (const ch of group.children) if (ch.isInstancedMesh && ch.material === gold) ch.instanceMatrix.needsUpdate = true;
    }
    // Silver heap: a cone that grows.
    const sh = 0.25 + S.silver * 1.6;
    const sp = sHeapGeo.attributes.position;
    for (let v = 0; v < sp.count; v++) {
      const d = Math.hypot(sBase[v * 3], sBase[v * 3 + 2]) / 2.6;
      sp.setY(v, sh * Math.max(0, 1 - d * d) );
    }
    sp.needsUpdate = true;
    sHeapGeo.computeVertexNormals();
    for (const it of sItems) {
      const d = Math.hypot(it.x, it.z) / 2.6;
      pv.set(sCenter[0] + it.x, silverY + sh * Math.max(0, 1 - d * d) + it.j * 0.5 - 0.03, sCenter[1] + it.z);
      m4.compose(pv, it.q, one);
      it.mesh.setMatrixAt(it.i, m4);
    }
    for (const ch of group.children) if (ch.isInstancedMesh && ch.material === silverMat) ch.instanceMatrix.needsUpdate = true;
  }
  site.onUpdate(update);

  return {
    group,
    toW,
    crowds: { gc, sc, ec, guards, notary },
    S,
    // Seat the room on the lowest ground under its footprint (the walls have deep foundations).
    seat() {
      const ys = [[-R.L / 2, -R.W / 2], [R.L / 2, -R.W / 2], [-R.L / 2, R.W / 2], [R.L / 2, R.W / 2], [0, 0]].map(([a, b]) => ground(...toW(a, b)));
      group.position.set(pos[0], Math.min(...ys) - 0.05, pos[1]);
      // Things outside the walls sit on their own patch of ground.
      const gy = sHeap.position.y = localGround(sCenter[0], sCenter[1]) + 0.05;
      mat.position.y = gy - 0.02;
      silverY = gy;
      ghost.position.y = Math.max(0, localGround(x1, 0)) ;
      const p = patchGeo.attributes.position;
      for (let v = 0; v < p.count; v++) {
        const x = pos[0] + patchBase[v * 3];
        const z = pos[1] + patchBase[v * 3 + 2];
        p.setXYZ(v, x, ground(x, z) + 0.12, z);
      }
      p.needsUpdate = true;
      patchGeo.computeVertexNormals();
    },
    setActive(on) {
      group.visible = on;
      patch.visible = on;
      if (on && !S.active) {
        tt = 0;
        reset();
      }
      S.active = on;
    },
    // Local clear zone (room, street) so the town's houses keep out: local coords from Cajamarca coords.
    clear(x, z) {
      const dx = x - pos[0];
      const dz = z - pos[1];
      const lx = dx * ex[0] + dz * ex[1];
      const lz = dx * out[0] + dz * out[1];
      if (Math.abs(lx) < 18 && lz > -R.W / 2 - 6 && lz < streetZ + 22) return true;
      return Math.abs(lz - streetZ) < 5 && Math.abs(lx) < 70;
    },
  };
}
