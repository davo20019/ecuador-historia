// Tumbes, 1532: Pizarro's ships reach the coast and the Spaniards find the town burned and abandoned.
//
// Sources (see /capitulo-3/fuentes#tumbes):
//   Xerez (1534, Markham 1872): Pizarro left Puná "with as many Spaniards and horses as his three ships
//     would hold"; balsas (log rafts "navigated with a sail and oars", Markham's note) carried three
//     Christians who were killed; on landing the people "were in arms"; the Spaniards lodged "in two
//     strong houses built like a fortress"; the town "was destroyed"; one house "surrounded by two
//     circuits of earthen wall. It had open courts and rooms"; the buildings were abandoned "by reason of
//     a great pestilence, and by reason of the war" with the lord of Puná. Left Tumbes 16 May 1532.
//   Pedro Pizarro (1571, Means 1921): "they of Puna had destroyed Tumbez by fire"; "seeing it all burnt
//     and destroyed... it had never been rebuilt"; two ships in the port and balsas of the Tumbes people.
// Ship size and rig are not described: modelled as small naos of the period (estimate).
// Two sites: the beach (landing) and the town, placed at the Cabeza de Vaca ruins, the Inca-era
// center of Tumbes (Corrales); where exactly the ships landed is not recorded.
import * as THREE from "three";
import { SiteLayer, canvasTexture, rng, addSun, drapedGround, liftInstances, keepDraped, faceCamera } from "@scenes/engine";
import { Crowd, at, cyl, merge } from "@scenes/figures";
import { grainTex, adobeTex, spaniard, horse, coatTint, doubletTint, envFor, redrape } from "@scenes/ch3-common";

// On the beach about 10 km north-west of the town site, 40 m inland of the water's edge in the
// satellite image; the shoreline runs NNE–SSW (bearing ~25°) here.
export const ORIGIN_COAST = [-80.54282, -3.57262];
const SHORE = 40; // meters from the origin to the water's edge, toward the sea
// Cabeza de Vaca archaeological zone (Tumbes, Peru).
export const ORIGIN_TOWN = [-80.4917, -3.6008];
// Unit vector from the beach toward the open sea (west-north-west), local x east / z south.
const SEA = [-0.906, -0.422];
const ALONG = [-SEA[1], SEA[0]]; // along the shore (north-north-east)
// The elevation model is flat and noisy here (~-1 m over land and sea alike), so the beach is shaped
// by hand: meters above sea level at local (x, z), rising about 5 cm per meter inland to ~2.5 m.
const inland = (x, z) => SHORE - (x * SEA[0] + z * SEA[1]);
const along = (x, z) => x * ALONG[0] + z * ALONG[1];
// A gently irregular shoreline (cusps every ~40–90 m), not a ruler line.
const wob = (x, z) => 4 * Math.sin(along(x, z) / 14) + 2.5 * Math.sin(along(x, z) / 6.3 + 1);
const beach = (x, z) => Math.min(2.5, -0.5 + 0.05 * (inland(x, z) + wob(x, z)));

// ---- Textures -----------------------------------------------------------------

const planksTex = (seed, { base = "#5b432c", dark = "#2e2116" } = {}) =>
  canvasTexture(512, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const rows = 16;
    for (let i = 0; i < rows; i++) {
      const y = (i / rows) * h;
      let x = -r() * 120;
      while (x < w) {
        const len = 90 + r() * 160;
        g.fillStyle = `hsl(${24 + r() * 8}, ${28 + r() * 12}%, ${18 + r() * 14}%)`;
        g.fillRect(x, y + 1, len - 2, h / rows - 2);
        // Grain.
        for (let k = 0; k < 12; k++) {
          g.fillStyle = `rgba(20,12,6,${r() * 0.25})`;
          g.fillRect(x + r() * len, y + 2 + r() * (h / rows - 4), 10 + r() * 30, 1);
        }
        x += len;
      }
      g.fillStyle = dark;
      g.fillRect(0, y, w, 1.5);
    }
    // Pitch and salt stains.
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "15,10,5" : "200,200,190"},${r() * 0.12})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 10 + r() * 40, 3 + r() * 10, 0, 0, Math.PI * 2);
      g.fill();
    }
  });

const sailTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(12);
    g.fillStyle = "#e6dcc6";
    g.fillRect(0, 0, w, h);
    // Cloth panels sewn vertically.
    for (let x = 0; x < w; x += 22) {
      g.fillStyle = `rgba(120,100,70,${0.08 + r() * 0.06})`;
      g.fillRect(x, 0, 1.5, h);
      g.fillStyle = `rgba(255,250,235,${r() * 0.15})`;
      g.fillRect(x + 2, 0, 18, h);
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(90,75,50,${r() * 0.08})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 8, 2 + r() * 8);
    }
    // Weathering toward the foot.
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(80,60,30,0.2)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });

const waterNormal = () =>
  canvasTexture(256, 256, (g, w, h) => {
    // Height field of crossing swells -> normal map.
    const img = g.createImageData(w, h);
    const r = rng(5);
    const waves = Array.from({ length: 9 }, () => ({ k: 2 + r() * 9, a: r() * Math.PI * 2, p: r() * 6, amp: 0.5 + r() }));
    const H = (x, y) => waves.reduce((s, q) => s + q.amp * Math.sin(((x * Math.cos(q.a) + y * Math.sin(q.a)) / w) * Math.PI * 2 * Math.round(q.k) + q.p), 0);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = H(x + 1, y) - H(x - 1, y);
        const dy = H(x, y + 1) - H(x, y - 1);
        const nx = -dx * 0.25;
        const ny = -dy * 0.25;
        const l = Math.hypot(nx, ny, 1);
        const i = (y * w + x) * 4;
        img.data[i] = (nx / l * 0.5 + 0.5) * 255;
        img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255;
        img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  }, { srgb: false, repeat: [60, 60] });

// ---- Ships ----------------------------------------------------------------------

// A lofted hull: stations along z (stern -L/2 .. bow +L/2), U-shaped sections. Waterline at y = 0.
function hullGeo({ L, B, D, draft }) {
  const N = 28;
  const M = 9;
  const pos = [];
  const uv = [];
  const idx = [];
  const yk = -draft;
  const sections = [];
  for (let i = 0; i <= N; i++) {
    const zn = (i / N) * 2 - 1;
    const z = (zn * L) / 2;
    const hb = zn > 0 ? (B / 2) * Math.sqrt(Math.max(0, 1 - zn ** 2.4)) : (B / 2) * (1 - 0.38 * (-zn) ** 3);
    const yg = yk + D + (zn > 0 ? 0.9 * zn ** 2 : 0.7 * zn ** 2);
    // Keel rises toward the bow (the stem curves up).
    const ykz = yk + (zn > 0.6 ? ((zn - 0.6) / 0.4) ** 2 * (D * 0.8) : 0);
    const sec = [];
    for (let j = -M; j <= M; j++) {
      const s = Math.abs(j) / M;
      const tumble = 1 - 0.06 * Math.max(0, (s - 0.8) / 0.2);
      const x = Math.sign(j) * hb * Math.pow(Math.sin((s * Math.PI) / 2), 0.55) * tumble;
      const y = ykz + (yg - ykz) * (1 - Math.cos((s * Math.PI) / 2));
      sec.push([x, y, z]);
      pos.push(x, y, z);
      uv.push((i / N) * 3, (j + M) / (2 * M) * 2);
    }
    sections.push(sec);
  }
  const W = 2 * M + 1;
  for (let i = 0; i < N; i++)
    for (let j = 0; j < W - 1; j++) {
      const a = i * W + j;
      const b = a + W;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  // Transom: close the stern with a fan.
  const base = pos.length / 3;
  const st = sections[0];
  const cy = st.reduce((s, p) => s + p[1], 0) / st.length;
  pos.push(0, cy, st[0][2]);
  uv.push(0, 0.5);
  for (let j = 0; j < W - 1; j++) idx.push(base, j + 1, j);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { geo: g, sections, yk };
}

// A sail: a curved sheet w x h, bellied forward by `belly` meters.
function sailGeo(w, h, belly, { lateen = false } = {}) {
  const g = lateen ? new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, -h / 2), new THREE.Vector2(w / 2, h / 2), new THREE.Vector2(w / 2, -h / 2)]), 1) : new THREE.PlaneGeometry(w, h, 10, 8);
  if (lateen) {
    const t = g.toNonIndexed();
    g.copy(t);
  }
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (w / 2);
    const v = p.getY(i) / (h / 2);
    p.setZ(i, belly * (1 - u * u) * (1 - 0.6 * v * v));
  }
  g.computeVertexNormals();
  return g;
}

// A small nao of the 1530s (dimensions estimated): hull, castles, three masts, yards, sails, rigging.
export function ship({ L = 22, B = 6.6, D = 4.2, draft = 2.2, set = false, seed = 1, hullMat, sailMat, ropeMat, deckMat }) {
  const r = rng(seed);
  const g = new THREE.Group();
  const { geo, sections, yk } = hullGeo({ L, B, D, draft });
  const hull = new THREE.Mesh(geo, hullMat);
  hull.material.side = THREE.DoubleSide;
  hull.castShadow = hull.receiveShadow = true;
  g.add(hull);
  // Deck: the gunwale outline inset, a little below the rail.
  const deckY = yk + D - 0.9;
  const outline = sections.map((s) => [s[s.length - 1][0] * 0.94, s[0][2]]);
  const shape = new THREE.Shape([...outline.map(([x, z]) => new THREE.Vector2(x, z)), ...outline.slice().reverse().map(([x, z]) => new THREE.Vector2(-x, z))]);
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), deckMat);
  deck.position.y = deckY;
  deck.receiveShadow = true;
  g.add(deck);
  // Sterncastle (aft) and forecastle (forward), planked like the hull.
  const castle = (z0, z1, w, h, inset = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, z1 - z0), hullMat);
    m.position.set(0, deckY + h / 2 + inset, (z0 + z1) / 2);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    // A rail on top.
    const rail = new THREE.Mesh(merge([at(new THREE.BoxGeometry(w, 0.5, 0.08), 0, 0.25, (z1 - z0) / 2), at(new THREE.BoxGeometry(0.08, 0.5, z1 - z0), w / 2, 0.25, 0), at(new THREE.BoxGeometry(0.08, 0.5, z1 - z0), -w / 2, 0.25, 0)]), hullMat);
    rail.position.set(0, deckY + h + inset, (z0 + z1) / 2);
    g.add(rail);
    return deckY + h + inset;
  };
  const aftTop = castle(-L / 2 + 0.2, -L / 2 + L * 0.3, B * 0.82, 2.1, 0.3);
  castle(L / 2 - L * 0.22, L / 2 - 1.6, B * 0.6, 1.5, 0.6);
  // Bowsprit.
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3522, roughness: 0.85 });
  const bsLen = L * 0.38;
  const bs = new THREE.Mesh(cyl(0.12, 0.2, bsLen, 7), wood);
  bs.rotation.x = Math.PI / 2 - 0.35;
  bs.position.set(0, deckY + 1.6 + Math.sin(0.35) * bsLen * 0.5, L / 2 - 0.4 + Math.cos(0.35) * bsLen * 0.5 - 1);
  g.add(bs);
  const bsTip = [0, deckY + 1.6 + Math.sin(0.35) * bsLen, L / 2 - 1.4 + Math.cos(0.35) * bsLen];

  const lines = [];
  const rope = (a, b) => lines.push(...a, ...b);
  const masts = [
    { z: L * 0.3, h: L * 0.72, yard: L * 0.4, course: [L * 0.38, L * 0.3] }, // fore
    { z: 0.0, h: L * 0.95, yard: L * 0.52, course: [L * 0.5, L * 0.38], top: true }, // main
    { z: -L * 0.3, h: L * 0.62, lateen: true, yard: L * 0.55 }, // mizzen
  ];
  const mastTops = [];
  for (const M of masts) {
    const base = M.z < -L * 0.25 ? aftTop : deckY;
    const mast = new THREE.Mesh(cyl(0.16, 0.28, M.h, 8), wood);
    mast.position.set(0, deckY + M.h / 2, M.z);
    mast.castShadow = true;
    g.add(mast);
    const topY = deckY + M.h;
    mastTops.push([0, topY, M.z]);
    // Shrouds to the rail, five a side.
    for (const side of [-1, 1])
      for (let k = 0; k < 5; k++) {
        const z = M.z - 1.2 + k * 0.5;
        const s = sections[Math.round(((z / L + 0.5) * 28))] ?? sections[14];
        rope([0, topY - M.h * 0.12, M.z], [side * Math.abs(s[s.length - 1][0]), base + 0.6, z]);
      }
    if (M.top) {
      // Fighting top (gavia).
      const topRing = new THREE.Mesh(cyl(0.9, 0.7, 0.6, 10), wood);
      topRing.position.set(0, deckY + M.h * 0.78, M.z);
      g.add(topRing);
    }
    if (M.lateen) {
      const yard = new THREE.Mesh(cyl(0.07, 0.1, M.yard, 6), wood);
      yard.rotation.x = Math.PI / 2;
      yard.rotation.z = 0;
      const yg = new THREE.Group();
      yg.position.set(0, deckY + M.h * 0.75, M.z);
      yg.rotation.x = -0.75;
      yg.add(yard);
      g.add(yg);
      if (set) {
        const s = new THREE.Mesh(sailGeo(M.yard * 0.8, M.h * 0.55, 0.8, { lateen: true }), sailMat);
        s.rotation.y = Math.PI / 2;
        s.position.set(0.2, deckY + M.h * 0.55, M.z);
        s.castShadow = true;
        g.add(s);
      } else {
        const furl = new THREE.Mesh(cyl(0.18, 0.18, M.yard * 0.8, 7), sailMat);
        furl.rotation.x = Math.PI / 2;
        furl.position.y = -0.2;
        yg.add(furl);
      }
      continue;
    }
    // Course yard.
    const yardY = deckY + M.h * (set ? 0.66 : 0.6);
    const yard = new THREE.Mesh(cyl(0.1, 0.1, M.yard, 6), wood);
    yard.rotation.z = Math.PI / 2;
    yard.position.set(0, yardY, M.z + 0.3);
    g.add(yard);
    if (set) {
      const [w, h] = M.course;
      const s = new THREE.Mesh(sailGeo(w, h, 1.3), sailMat);
      s.position.set(0, yardY - h / 2, M.z + 0.4);
      s.castShadow = true;
      g.add(s);
      if (M.top) {
        const ty = deckY + M.h * 0.9;
        const ty2 = new THREE.Mesh(cyl(0.07, 0.07, w * 0.55, 6), wood);
        ty2.rotation.z = Math.PI / 2;
        ty2.position.set(0, ty, M.z + 0.3);
        g.add(ty2);
        const ts = new THREE.Mesh(sailGeo(w * 0.5, M.h * 0.1, 0.6), sailMat);
        ts.position.set(0, ty - M.h * 0.05, M.z + 0.35);
        g.add(ts);
      }
      // Sheets to the rail.
      rope([-w / 2, yardY - h, M.z + 0.6], [-B * 0.45, deckY + 0.8, M.z - 3]);
      rope([w / 2, yardY - h, M.z + 0.6], [B * 0.45, deckY + 0.8, M.z - 3]);
    } else {
      const furl = new THREE.Mesh(cyl(0.22, 0.22, M.yard * 0.9, 7), sailMat);
      furl.rotation.z = Math.PI / 2;
      furl.position.set(0, yardY - 0.25, M.z + 0.3);
      g.add(furl);
    }
    // Braces and lifts.
    rope([M.yard / 2, yardY, M.z + 0.3], [0, topY, M.z]);
    rope([-M.yard / 2, yardY, M.z + 0.3], [0, topY, M.z]);
  }
  // Stays: main to foremast foot, fore to bowsprit tip, mizzen to main.
  rope(mastTops[1], [0, deckY + 1.2, masts[0].z + 0.5]);
  rope(mastTops[0], bsTip);
  rope(mastTops[2], [0, deckY + masts[1].h * 0.4, 0]);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
  g.add(new THREE.LineSegments(lg, ropeMat));
  // A lantern on the stern and an anchor cable from the bow (when anchored).
  if (!set) {
    const cable = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, deckY + 1, L / 2 - 0.5), new THREE.Vector3(0, -0.2, L / 2 + 9 + r() * 3)]);
    g.add(new THREE.Line(cable, ropeMat));
  }
  return g;
}

// A ship's boat (batel), open, with oars out.
function boat({ hullMat, wood, ropeMat }) {
  const g = new THREE.Group();
  const { geo } = hullGeo({ L: 6.5, B: 2.0, D: 0.95, draft: 0.45 });
  const h = new THREE.Mesh(geo, hullMat);
  h.castShadow = true;
  g.add(h);
  const thwarts = new THREE.Mesh(merge([-1.6, -0.6, 0.4, 1.4].map((z) => at(new THREE.BoxGeometry(1.7, 0.06, 0.25), 0, 0.35, z))), wood);
  g.add(thwarts);
  const oars = [];
  for (const z of [-1.4, -0.4, 0.6, 1.6]) for (const s of [-1, 1]) oars.push(s * 0.8, 0.5, z, s * 3.4, -0.1, z - 0.6);
  const og = new THREE.BufferGeometry();
  og.setAttribute("position", new THREE.Float32BufferAttribute(oars, 3));
  g.add(new THREE.LineSegments(og, new THREE.LineBasicMaterial({ color: 0x3a2a1a })));
  return g;
}

// A balsa: light logs lashed together, a deck, and a cotton sail on a bipod mast.
function balsa({ wood, sailMat }) {
  const g = new THREE.Group();
  const r = rng(8);
  const logs = [];
  for (let k = -3; k <= 3; k++) {
    const len = 10 - Math.abs(k) * 0.8 + r();
    logs.push(at(cyl(0.24, 0.26, len, 7), k * 0.5, 0, (r() - 0.5) * 0.4 + Math.abs(k) * 0.3, Math.PI / 2, 0, 0));
  }
  const raft = new THREE.Mesh(merge(logs), new THREE.MeshStandardMaterial({ map: grainTex({ base: "#b59a72", palette: ["#8c7352", "#cbb38c", "#7a6446"], count: 1500, streak: 4, seed: 9 }), roughness: 0.9 }));
  raft.castShadow = true;
  g.add(raft);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 4), wood);
  deck.position.set(0, 0.3, -0.5);
  g.add(deck);
  const mast = new THREE.Mesh(merge([at(cyl(0.05, 0.06, 6, 5), -0.5, 3, 0.5, 0, 0, 0.1), at(cyl(0.05, 0.06, 6, 5), 0.5, 3, 0.5, 0, 0, -0.1)]), wood);
  g.add(mast);
  const sail = new THREE.Mesh(sailGeo(3.2, 4, 0.5), sailMat);
  sail.position.set(0, 3.6, 0.8);
  g.add(sail);
  return g;
}

// ---- The beach ------------------------------------------------------------------

export function tumbesCoastLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-tumbes-coast",
    lngLat: ORIGIN_COAST,
    minZoom: 12,
    build(site) {
      const r = rng(1532);
      // Afternoon light from the sea side (the time of day is not recorded).
      const { sun, hemi } = addSun(site, { azimuth: 255, elevation: 35, color: 0xfff0da, intensity: 2.6, range: 450 });
      hemi.intensity = 1.1;
      api.sun = sun;
      const env = envFor(site);
      sun.shadow.mapSize.set(1024, 1024);

      // Land: sand along the shore, dry scrub (algarrobo country) inland, colored by height after draping.
      const SIZE = 2400;
      const lg = new THREE.PlaneGeometry(SIZE, SIZE, 160, 160).rotateX(-Math.PI / 2);
      lg.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(lg.attributes.position.count * 3).fill(1), 3));
      const detail = grainTex({ w: 512, h: 512, base: "#c8b48c", palette: ["#b39c74", "#d8c8a4", "#a68f69", "#cdbd98", "#9c8a66"], count: 30000, size: [1, 3], seed: 31, repeat: [90, 90] });
      const fade = canvasTexture(256, 256, (g, w, h) => {
        const grad = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.5);
        grad.addColorStop(0, "#fff");
        grad.addColorStop(1, "#000");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      }, { srgb: false });
      fade.wrapS = fade.wrapT = THREE.ClampToEdgeWrapping;
      const land = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: detail, alphaMap: fade, transparent: true, vertexColors: true, roughness: 1 }));
      land.receiveShadow = true;
      site.root.add(land);

      // Sea at absolute sea level, colored by depth.
      const WS = 4000;
      const wg = new THREE.PlaneGeometry(WS, WS, 140, 140).rotateX(-Math.PI / 2);
      wg.translate(SEA[0] * 1200, 0, SEA[1] * 1200);
      wg.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(wg.attributes.position.count * 4).fill(1), 4));
      const wn = waterNormal();
      const water = new THREE.Mesh(
        wg,
        new THREE.MeshStandardMaterial({ color: 0xffffff, map: grainTex({ w: 256, h: 256, base: "#ffffff", palette: ["#dfe8e6", "#c9d6d4", "#f4f8f6"], count: 0, blotches: 160, blotch: [8, 40], seed: 23, repeat: [14, 14] }), vertexColors: true, transparent: true, roughness: 0.18, metalness: 0.1, normalMap: wn, normalScale: new THREE.Vector2(1.1, 1.1), envMap: env, envMapIntensity: 0.8 }),
      );
      water.receiveShadow = true;
      water.material.depthWrite = false;
      water.renderOrder = 2;
      site.root.add(water);
      api.water = water;
      // Surf: bands of foam along the water's edge, sliding in and out.
      const foamTex = canvasTexture(512, 128, (g, w, h) => {
        const rr = rng(4);
        g.clearRect(0, 0, w, h);
        for (let band = 0; band < 5; band++) {
          const y0 = h * (0.12 + band * 0.18);
          for (let i = 0; i < 500; i++) {
            const x = rr() * w;
            const y = y0 + Math.sin(x / 18 + band) * 4 + (rr() - 0.5) * 7;
            g.fillStyle = `rgba(255,255,255,${(0.15 + rr() * 0.5) * (1 - band * 0.16)})`;
            g.beginPath();
            g.ellipse(x, y, 3 + rr() * 9, 1 + rr() * 2.5, 0, 0, Math.PI * 2);
            g.fill();
          }
        }
      }, { repeat: [24, 1] });
      foamTex.wrapT = THREE.ClampToEdgeWrapping;
      const foamGeo = new THREE.PlaneGeometry(2000, 36, 400, 1).rotateX(-Math.PI / 2);
      const foam = new THREE.Mesh(foamGeo, new THREE.MeshStandardMaterial({ map: foamTex, transparent: true, depthWrite: false, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      foam.renderOrder = 3;
      foam.frustumCulled = false;
      foam.rotation.y = Math.atan2(ALONG[0], ALONG[1]) - Math.PI / 2;
      site.root.add(foam);
      api.foam = foam;
      const foamBase = foamGeo.attributes.position.array.slice();

      // Scrub and trees inland (algarrobo, faique: estimate of the coastal dry forest).
      const NT = 500;
      const blob = (rad, x, y, z, s) => {
        const gg = new THREE.IcosahedronGeometry(rad, 1);
        const p = gg.attributes.position;
        const rr = rng(s);
        for (let i = 0; i < p.count; i++) {
          const k = 0.8 + rr() * 0.35;
          p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * 0.6 + y, p.getZ(i) * k + z);
        }
        gg.deleteAttribute("uv");
        return gg;
      };
      const crownG = merge([blob(2.4, 0, 3.6, 0, 1), blob(1.8, 1.6, 3.3, 0.6, 2), blob(1.7, -1.5, 3.2, -0.5, 3), blob(1.5, 0.4, 4.4, -1, 4)]);
      crownG.computeVertexNormals();
      const trunks = new THREE.InstancedMesh(merge([at(cyl(0.12, 0.22, 3.4, 6), 0, 1.4, 0, 0, 0, 0.2), at(cyl(0.08, 0.12, 2, 5), 0.5, 2.6, 0, 0, 0, -0.6)]), new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 1 }), NT);
      const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), NT);
      trunks.castShadow = crowns.castShadow = true;
      const m = new THREE.Matrix4();
      const tpos = [];
      for (let i = 0; i < NT; i++) {
        // Inland only: at least ~160 m from the shoreline (projected on SEA).
        let x;
        let z;
        do {
          x = (r() - 0.5) * 2000;
          z = (r() - 0.5) * 2000;
        } while (inland(x, z) < 140);
        const s = 0.6 + r() * 0.8;
        m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.3), new THREE.Vector3(s, s, s));
        trunks.setMatrixAt(i, m);
        crowns.setMatrixAt(i, m);
        crowns.setColorAt(i, new THREE.Color().setHSL(0.2 + r() * 0.08, 0.25 + r() * 0.2, 0.22 + r() * 0.1));
        tpos.push([x, z]);
      }
      site.root.add(trunks, crowns);

      // Materials for the ships.
      const hullMat = new THREE.MeshStandardMaterial({ map: planksTex(3), roughness: 0.8 });
      const deckMat = new THREE.MeshStandardMaterial({ map: planksTex(4, { base: "#8a6c4c", dark: "#4a3a2a" }), roughness: 0.85, side: THREE.DoubleSide });
      const sailMat = new THREE.MeshStandardMaterial({ map: sailTex(), roughness: 0.95, side: THREE.DoubleSide });
      const ropeMat = new THREE.LineBasicMaterial({ color: 0x2c2218 });
      const wood = new THREE.MeshStandardMaterial({ map: planksTex(6, { base: "#6a5038" }), roughness: 0.85 });

      // Three ships (Xerez): two at anchor, one coming in under sail. Offshore distances estimated.
      const fleet = new THREE.Group();
      site.root.add(fleet);
      const shipAt = (d, a, heading, set, seed, L) => {
        const s = ship({ L, B: L * 0.3, D: L * 0.19, draft: L * 0.1, set, seed, hullMat, sailMat, ropeMat, deckMat });
        s.position.set(SEA[0] * d + ALONG[0] * a, 0, SEA[1] * d + ALONG[1] * a);
        s.rotation.y = heading;
        fleet.add(s);
        return s;
      };
      const towardShore = Math.atan2(-SEA[0], -SEA[1]);
      api.ships = [
        shipAt(165, -45, towardShore + 0.9, false, 1, 22),
        shipAt(215, 55, towardShore + 1.3, false, 2, 19),
        shipAt(260, 150, Math.atan2(-ALONG[0], -ALONG[1]), true, 3, 21),
      ];
      api.ships.forEach((s, i) => (s.userData.phase = i * 1.7));

      // The ship's boat bringing men ashore, and two balsas.
      api.boat = boat({ hullMat, wood, ropeMat });
      api.boat.position.set(SEA[0] * 85 + ALONG[0] * -20, 0, SEA[1] * 85 + ALONG[1] * -20);
      api.boat.rotation.y = towardShore;
      fleet.add(api.boat);
      api.balsas = [balsa({ wood, sailMat }), balsa({ wood, sailMat })];
      api.balsas[0].position.set(SEA[0] * 120 + ALONG[0] * 20, 0, SEA[1] * 120 + ALONG[1] * 20);
      api.balsas[0].rotation.y = towardShore + 0.4;
      api.balsas[1].position.set(SEA[0] * 40 + ALONG[0] * 110, 0, SEA[1] * 40 + ALONG[1] * 110);
      api.balsas[1].rotation.y = towardShore + 0.2;
      fleet.add(...api.balsas);

      // People and horses on the beach. Numbers on this beach are not recorded: an estimate.
      const foot = new Crowd(site.root, spaniard(), 70, { seed: 61, tint: doubletTint });
      const bare = new Crowd(site.root, spaniard({ helmet: false }), 30, { seed: 62, tint: (i, rr) => new THREE.Color().setHSL(0.1, 0.1 + rr() * 0.2, 0.5 + rr() * 0.3) });
      const horses = new Crowd(site.root, horse(), 24, { seed: 63, tint: coatTint });
      // Two Tumbes interpreters brought back from Puná (Gómara, in Markham's note) are not shown.
      // Land height: sea level plus the beach profile, with the terrain's small relief on top.
      const ground3 = (x, z) => (api.seaY ?? 0) + Math.max(0, beach(x, z)) + 0.15 * ((site.groundAt(x, z) ?? 0) - (site.groundAt(0, 0) ?? 0));
      api.ground3 = ground3;
      for (const c of [foot, bare, horses]) {
        c.ground = ground3;
        site.onUpdate((dt) => c.update(dt));
      }
      api.crowds = { foot, bare, horses };

      // Cargo: chests, barrels and bundles on the sand.
      const crates = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.6, 0.6).translate(0, 0.3, 0), wood, 40);
      const barrels = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.37, 0.45], [0.3, 0.9], [0, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 9), wood, 30);
      crates.castShadow = barrels.castShadow = true;
      site.root.add(crates, barrels);
      api.cargo = [crates, barrels];

      // Slow swell: ships and boats rock.
      let t = 0;
      site.onUpdate((dt) => {
        t += dt;
        const seaY = api.seaY;
        if (seaY == null) return;
        api.water.position.y = seaY;
        // Foam strip: centered on the wobbly water's edge, washing in and out every ~8 s.
        const wash = Math.sin(t * 0.8) * 3;
        const fp = foamGeo.attributes.position;
        const cr = Math.cos(api.foam.rotation.y);
        const sr = Math.sin(api.foam.rotation.y);
        for (let i = 0; i < fp.count; i++) {
          const lx = foamBase[i * 3];
          const lz = foamBase[i * 3 + 2];
          // Local strip coords -> site coords (rotation about y).
          const x0 = lx * cr + lz * sr;
          const z0 = -lx * sr + lz * cr;
          const a = along(x0, z0);
          const shore = SHORE + wob(x0, z0) - 10;
          const d = shore + (lz > 0 ? -12 : 14) + wash;
          fp.setXYZ(i, lx, 0.06, -0); // reset y
          const sx = SEA[0] * d + ALONG[0] * a;
          const sz = SEA[1] * d + ALONG[1] * a;
          fp.setX(i, sx * cr - sz * sr);
          fp.setZ(i, sx * sr + sz * cr);
        }
        fp.needsUpdate = true;
        api.foam.position.y = seaY + 0.2;
        api.foam.material.opacity = 0.75 + Math.sin(t * 0.8 + 1) * 0.2;
        wn.offset.set(t * 0.004, t * 0.002);
        for (const s of [...api.ships, api.boat, ...api.balsas]) {
          const ph = s.userData.phase ?? 0;
          s.position.y = seaY + Math.sin(t * 0.7 + ph) * 0.18;
          s.rotation.z = Math.sin(t * 0.55 + ph) * 0.03;
          s.rotation.x = Math.sin(t * 0.43 + ph) * 0.015;
        }
        // The ship under sail creeps toward the anchorage; the boat rows in.
        const sh = api.ships[2];
        sh.position.x -= ALONG[0] * dt * 0.9;
        sh.position.z -= ALONG[1] * dt * 0.9;
        if (sh.position.x * ALONG[0] + sh.position.z * ALONG[1] < 60) {
          sh.position.x += ALONG[0] * 130;
          sh.position.z += ALONG[1] * 130;
        }
      });

      keepDraped(site, () => {
        if (site.altitude == null) return false;
        const g0 = site.groundAt(0, 0);
        if (g0 == null) return false;
        // Sea level in the local frame: the draped ground height at the origin, minus the profile there.
        api.seaY = g0 + 1.2 - beach(0, 0);
        const p = lg.attributes.position;
        const col = lg.attributes.color;
        const c = new THREE.Color();
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i);
          const z = p.getZ(i);
          const b = beach(x, z);
          p.setY(i, api.seaY + b + 0.15 * ((site.groundAt(x, z) ?? g0) - g0));
          // Wet sand, dry sand, then scrub inland.
          const d = inland(x, z);
          if (b < 0.35) c.setRGB(0.7, 0.64, 0.54);
          else if (d < 90) c.setRGB(1, 0.96, 0.88);
          else c.lerpColors(new THREE.Color(1, 0.95, 0.85), new THREE.Color(0.6, 0.6, 0.44), Math.min(1, (d - 90) / 60));
          col.setXYZ(i, c.r, c.g, c.b);
        }
        p.needsUpdate = col.needsUpdate = true;
        lg.computeVertexNormals();
        const wp = wg.attributes.position;
        const wc = wg.attributes.color;
        for (let i = 0; i < wp.count; i++) {
          const depth = -beach(wp.getX(i), wp.getZ(i)) + Math.max(0, -inland(wp.getX(i), wp.getZ(i)) - 30) * 0.03;
          // Surf: white and sandy at the edge, then green, then deep blue-grey.
          let a = 0.92;
          if (depth < 0.25) {
            c.setRGB(0.96, 0.96, 0.93);
            a = 0.6;
          } else if (depth < 1.5) c.lerpColors(new THREE.Color(0.74, 0.76, 0.66), new THREE.Color(0.42, 0.6, 0.56), (depth - 0.25) / 1.25);
          else c.lerpColors(new THREE.Color(0.42, 0.6, 0.56), new THREE.Color(0.14, 0.3, 0.36), Math.min(1, (depth - 1.5) / 14));
          wc.setXYZW(i, c.r, c.g, c.b, a);
        }
        wc.needsUpdate = true;
        const lift = (mesh, off) => {
          const mm = new THREE.Matrix4();
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, mm);
            mm.elements[13] = ground3(mm.elements[12], mm.elements[14]) + off;
            mesh.setMatrixAt(i, mm);
          }
          mesh.instanceMatrix.needsUpdate = true;
        };
        api.lift = () => {
          lift(trunks, 0);
          lift(crowns, 0);
          lift(crates, 0);
          lift(barrels, 0);
        };
        api.lift();
        return true;
      });
      api.ready = true;
      setPhase(api.pending ?? "landing");
    },
  });

  // Shore point at distance d from the origin toward the sea (negative = inland), a along the shore.
  const P = (d, a) => [SEA[0] * d + ALONG[0] * a, SEA[1] * d + ALONG[1] * a];

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const r = rng(7);
    const { foot, bare, horses } = api.crowds;
    const face = Math.atan2(-SEA[0], -SEA[1]);
    // Landing: men wading from the boat, horses led up the beach, others hauling cargo, a guard line inland.
    for (let i = 0; i < foot.count; i++) {
      const [x, z] = P(-20 - r() * 70, -80 + r() * 160);
      foot.place(i, x, z, face + (r() - 0.5) * 1.5);
      if (i < 20) {
        // Guard line facing inland, toward the town.
        const [gx, gz] = P(-95 - r() * 10, -60 + i * 6);
        foot.place(i, gx, gz, face);
      } else if (i < 34) {
        const [sx, sz] = P(30 + r() * 10, -20 + (r() - 0.5) * 12);
        foot.place(i, sx, sz, face);
        foot.route(i, [P(-10 - r() * 20, -20 + (r() - 0.5) * 20), P(-40 - r() * 30, -60 + r() * 80)], 1.1, r() * 30);
      }
    }
    for (let i = 0; i < bare.count; i++) {
      const [x, z] = P(-5 - r() * 25, -50 + r() * 90);
      bare.place(i, x, z, r() * 6.3);
      if (r() < 0.5) bare.route(i, [P(-30 - r() * 20, -40 + r() * 60), P(-5 - r() * 10, -50 + r() * 90)], 0.9, r() * 10);
    }
    for (let i = 0; i < horses.count; i++) {
      const [x, z] = P(-25 - r() * 50, -70 + r() * 110);
      horses.place(i, x, z, r() * 6.3);
      if (i < 6) {
        const [sx, sz] = P(18 + r() * 8, 10 + i * 4);
        horses.place(i, sx, sz, face);
        horses.route(i, [P(-15 - r() * 15, 5 + i * 5), P(-45 - r() * 20, -20 + i * 8)], 1.0, 2 + i * 4);
      }
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (const [mesh, spread] of [[api.cargo[0], 1], [api.cargo[1], 1]])
      for (let i = 0; i < mesh.count; i++) {
        const [x, z] = P(-8 - r() * 22, -40 + r() * 50);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.3);
        m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(spread, 1, 1));
        mesh.setMatrixAt(i, m);
      }
    for (const mesh of api.cargo) mesh.instanceMatrix.needsUpdate = true;
    api.lift?.();
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}

// ---- The town -------------------------------------------------------------------

const groundTex = (size) =>
  canvasTexture(1024, 1024, (g, w, h) => {
    const r = rng(77);
    g.fillStyle = "#a89270";
    g.fillRect(0, 0, w, h);
    const pal = ["#9c8662", "#b39f7c", "#8f8058", "#7e7a4e", "#a59672", "#6f7046"];
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = pal[(r() * pal.length) | 0];
      g.globalAlpha = 0.35;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 10 + r() * 60, 6 + r() * 30, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 20000; i++) {
      g.fillStyle = `rgba(${60 + r() * 60},${50 + r() * 50},${30 + r() * 30},${r() * 0.2})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    // Ash and burned ground in the town.
    const c = w / 2;
    for (let i = 0; i < 300; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (300 / size) * w;
      g.fillStyle = `rgba(40,32,26,${0.08 + r() * 0.15})`;
      g.beginPath();
      g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, 4 + r() * 14, 3 + r() * 8, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });

export function tumbesTownLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-tumbes-town",
    lngLat: ORIGIN_TOWN,
    minZoom: 12,
    build(site) {
      const r = rng(1531);
      const { sun, hemi } = addSun(site, { azimuth: 75, elevation: 38, color: 0xfff0d8, intensity: 2.5, range: 500 });
      hemi.intensity = 1.05;
      sun.shadow.mapSize.set(1024, 1024);
      // Fine mesh and a higher lift: the town sits by a sharp river terrace.
      const SIZE = 1800;
      const LIFT = 1.8;
      const ground = drapedGround(site, SIZE, groundTex(SIZE), { segments: 200, lift: LIFT });

      const wallMat = new THREE.MeshStandardMaterial({ map: adobeTex(41, { soot: 0.45, base: "#b09474" }), roughness: 1 });
      const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
      // All walls as one instanced mesh: [x, z, length, height, thickness, rotation]. Burned and broken
      // walls get uneven heights segment by segment.
      const segs = [];
      const wallLine = (x0, z0, x1, z1, h, th = 1.1, gaps = []) => {
        const L = Math.hypot(x1 - x0, z1 - z0);
        const n = Math.max(1, Math.round(L / 4));
        for (let k = 0; k < n; k++) {
          const t0 = k / n;
          const t1 = (k + 1) / n;
          const tm = (t0 + t1) / 2;
          if (gaps.some(([a, b]) => tm > a && tm < b)) continue;
          // Some stretches fallen to stubs.
          const hh = r() < 0.18 ? 0.3 + r() * 0.6 : h * (0.6 + r() * 0.45);
          segs.push([x0 + (x1 - x0) * tm, z0 + (z1 - z0) * tm, (L / n) * 1.02, hh, th, Math.atan2(x1 - x0, z1 - z0)]);
        }
      };
      const rect = (cx, cz, w, d, h, th, doorSide = "s") => {
        const x0 = cx - w / 2;
        const x1 = cx + w / 2;
        const z0 = cz - d / 2;
        const z1 = cz + d / 2;
        const door = [[0.45, 0.55]];
        wallLine(x0, z0, x1, z0, h, th, doorSide === "n" ? door : []);
        wallLine(x1, z0, x1, z1, h, th, doorSide === "e" ? door : []);
        wallLine(x1, z1, x0, z1, h, th, doorSide === "s" ? door : []);
        wallLine(x0, z1, x0, z0, h, th, doorSide === "w" ? door : []);
      };
      // House A: "surrounded by two circuits of earthen wall", "open courts and rooms" (Xerez).
      // Dimensions are an estimate.
      const A = [0, 0];
      rect(A[0], A[1], 84, 64, 3.4, 1.4, "n");
      rect(A[0], A[1], 54, 40, 4, 1.2, "n");
      // Rooms around an inner court.
      for (const [x, z, w, d] of [[-17, -12, 14, 10], [0, -14, 14, 8], [17, -12, 14, 10], [-17, 10, 14, 12], [17, 10, 14, 12]]) rect(A[0] + x, A[1] + z, w, d, 3.6, 0.8, z < 0 ? "s" : "n");
      // House B, the second strong house, to the east (estimate).
      const B = [150, 40];
      rect(B[0], B[1], 60, 46, 3.6, 1.2, "w");
      for (const [x, z, w, d] of [[-12, -10, 16, 10], [12, -10, 16, 10], [0, 12, 30, 10]]) rect(B[0] + x, B[1] + z, w, d, 3.2, 0.8, "s");
      // The burned town around them: roofless house shells.
      const placed = [];
      for (let tries = 0; placed.length < 170 && tries < 20000; tries++) {
        const a = r() * Math.PI * 2;
        const d = 70 + Math.sqrt(r()) * 380;
        const x = Math.round((Math.cos(a) * d + 60) / 12) * 12 + (r() - 0.5) * 3;
        const z = Math.round((Math.sin(a) * d * 0.8) / 12) * 12 + (r() - 0.5) * 3;
        if (Math.abs(x - A[0]) < 50 && Math.abs(z - A[1]) < 40) continue;
        if (Math.abs(x - B[0]) < 38 && Math.abs(z - B[1]) < 30) continue;
        if (placed.some(([px, pz]) => Math.abs(px - x) < 9 && Math.abs(pz - z) < 9)) continue;
        placed.push([x, z]);
        rect(x, z, 5 + r() * 3, 6 + r() * 4, 2 + r() * 1.2, 0.5, "nsew"[(r() * 4) | 0]);
      }
      const walls = new THREE.InstancedMesh(box, wallMat, segs.length);
      walls.castShadow = walls.receiveShadow = true;
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const yUp = new THREE.Vector3(0, 1, 0);
      const FOUND = 6;
      segs.forEach(([x, z, L, h, th, rot], i) => {
        q.setFromAxisAngle(yUp, rot);
        m.compose(new THREE.Vector3(x, -FOUND, z), q, new THREE.Vector3(th, h + FOUND, L));
        walls.setMatrixAt(i, m);
        walls.setColorAt(i, new THREE.Color().setHSL(0.07, 0.1 + r() * 0.12, 0.62 + r() * 0.25));
      });
      site.root.add(walls);

      // Rubble mounds where walls fell, and charred roof posts.
      const NR = 260;
      const rubbleGeo = new THREE.IcosahedronGeometry(1, 1);
      { const p = rubbleGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.7 + r() * 0.5; p.setXYZ(i, p.getX(i) * k, Math.max(0, p.getY(i)) * k * 0.5, p.getZ(i) * k); } rubbleGeo.computeVertexNormals(); }
      const rubble = new THREE.InstancedMesh(rubbleGeo, wallMat, NR);
      const posts = new THREE.InstancedMesh(merge([at(cyl(0.09, 0.12, 2.6, 5), 0, 1.3, 0, 0.15, 0, 0.1)]), new THREE.MeshStandardMaterial({ color: 0x1c1610, roughness: 1 }), NR);
      rubble.castShadow = posts.castShadow = true;
      for (let i = 0; i < NR; i++) {
        const s = segs[(r() * segs.length) | 0];
        const s2 = 0.8 + r() * 1.6;
        m.compose(new THREE.Vector3(s[0] + (r() - 0.5) * 3, 0, s[1] + (r() - 0.5) * 3), q.setFromAxisAngle(yUp, r() * 6), new THREE.Vector3(s2 * 1.4, s2, s2));
        rubble.setMatrixAt(i, m);
        rubble.setColorAt(i, new THREE.Color().setHSL(0.07, 0.12, 0.45 + r() * 0.2));
        m.compose(new THREE.Vector3(s[0] + (r() - 0.5) * 4, 0, s[1] + (r() - 0.5) * 4), q.setFromAxisAngle(yUp, r() * 6), new THREE.Vector3(1, 0.5 + r() * 0.7, 1));
        posts.setMatrixAt(i, m);
      }
      site.root.add(rubble, posts);

      // Dry forest and scrub around the abandoned town.
      const NT = 600;
      const crownG = new THREE.IcosahedronGeometry(2.2, 1);
      { const p = crownG.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.75 + r() * 0.45; p.setXYZ(i, p.getX(i) * k * 1.3, p.getY(i) * k * 0.55 + 3.4, p.getZ(i) * k * 1.3); } crownG.computeVertexNormals(); }
      const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), NT);
      const trunks = new THREE.InstancedMesh(merge([at(cyl(0.12, 0.22, 3.4, 6), 0, 1.5, 0, 0, 0, 0.15)]), new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 1 }), NT);
      crowns.castShadow = trunks.castShadow = true;
      for (let i = 0; i < NT; i++) {
        let x;
        let z;
        do {
          x = (r() - 0.5) * 2000;
          z = (r() - 0.5) * 2000;
        } while (Math.hypot(x - 60, z) < 420 && r() < 0.9);
        const s = 0.6 + r() * 0.8;
        m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(yUp, r() * 6), new THREE.Vector3(s, s, s));
        crowns.setMatrixAt(i, m);
        trunks.setMatrixAt(i, m);
        crowns.setColorAt(i, new THREE.Color().setHSL(0.18 + r() * 0.1, 0.22 + r() * 0.2, 0.2 + r() * 0.12));
      }
      site.root.add(crowns, trunks);

      // Spaniards lodged in the two strong houses, horses in the courts.
      const foot = new Crowd(site.root, spaniard(), 70, { seed: 71, tint: doubletTint });
      const bare = new Crowd(site.root, spaniard({ helmet: false }), 20, { seed: 72, tint: (i, rr) => new THREE.Color().setHSL(0.1, 0.1 + rr() * 0.2, 0.5 + rr() * 0.3) });
      const horses = new Crowd(site.root, horse(), 30, { seed: 73, tint: coatTint });
      const ground3 = (x, z) => (site.groundAt(x, z) ?? 0) + LIFT;
      for (const c of [foot, bare, horses]) {
        c.ground = ground3;
        site.onUpdate((dt) => c.update(dt));
      }
      api.crowds = { foot, bare, horses };
      api.A = A;
      api.B = B;

      const drapeTown = () => {
        const ok = ground.drape();
        liftInstances(site, walls, () => LIFT - FOUND);
        liftInstances(site, rubble, () => LIFT - 0.3);
        liftInstances(site, posts, () => LIFT - 0.1);
        liftInstances(site, crowns, () => LIFT - 0.1);
        liftInstances(site, trunks, () => LIFT - 0.1);
        return ok;
      };
      keepDraped(site, drapeTown);
      redrape(site, drapeTown);
      api.ready = true;
      setPhase(api.pending ?? "ruins");
    },
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const r = rng(3);
    const { foot, bare, horses } = api.crowds;
    const { A, B } = api;
    for (let i = 0; i < horses.count; i++) {
      const c = i < 18 ? A : B;
      horses.place(i, c[0] + (r() - 0.5) * 20, c[1] + (r() - 0.5) * 12, r() * 6.3);
    }
    for (let i = 0; i < foot.count; i++) {
      const c = i < 45 ? A : B;
      foot.place(i, c[0] + (r() - 0.5) * 40, c[1] + (r() - 0.5) * 26, r() * 6.3);
      // Patrols out through the ruins.
      if (i % 6 === 0) foot.route(i, [[c[0] + (r() - 0.5) * 300, c[1] - 40 - r() * 200], [c[0], c[1] - 36], [c[0] + (r() - 0.5) * 10, c[1]]], 1.2, r() * 8);
    }
    for (let i = 0; i < bare.count; i++) {
      const c = i < 12 ? A : B;
      bare.place(i, c[0] + (r() - 0.5) * 30, c[1] + (r() - 0.5) * 20, r() * 6.3);
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
