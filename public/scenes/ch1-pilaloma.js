// Pilaloma (Ingapirca, Cañar), Cañari period, c. 1000–1400 d. C. (radiocarbon), before the Incas.
// Source (see /capitulo-1/fuentes.html#pilaloma): Fresco & Cobo 1978, on the Spanish Mission's
// excavation (Alcina Franch, 1974–75). A Cañari group of rooms around a rectangular inner patio, on a
// hill next to the rocky promontory later crowned by the Inca "Castillo". In the middle of the patio,
// a shaft tomb (oval, 3.6 x 2.5 m, under a layer of large river cobbles) with 11 people; the principal
// one an adult woman. A standing stone (huanca) at the edge of the cobble circle, with a roughly cubic
// offering block at its foot. Room sizes, walls, roofs, patio size, the huanca's height and the site's
// exact position (about 150 m south of the Castillo) are estimates.
import * as THREE from "three";
import { SiteLayer, rng, addSun, drapedGround, canvasTexture } from "@scenes/engine";
import { Crowd } from "@scenes/figures";
import {
  at, cyl, sph, merge, ground3, lowest, paintGround, mottle, smoothGround, lumpy, field, softSpot, detailPatch, closeDetail,
  thatchTex, fieldstoneTex, woodTex, earthTex,
  personKind, cottonTint, Idle, plantKind, plants, scatter, hearths,
  lazy, keepSeated,
} from "@scenes/ch1-common";

export const ORIGIN = [-78.8763, -2.5417];

const PATIO = [24, 18]; // estimate
const ROCK = [15, -150]; // the bare promontory where the Incas later built the Castillo

const rockTex = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(91);
    g.fillStyle = "#77736a";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `hsla(${30 + r() * 30}, ${5 + r() * 10}%, ${30 + r() * 35}%, ${0.2 + r() * 0.4})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 2 + r() * 14, 1 + r() * 8, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `hsla(${80 + r() * 30}, 30%, ${25 + r() * 15}%, ${0.3 + r() * 0.4})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 3);
    }
  }, { repeat: [3, 3] });

function groundTex(size) {
  return paintGround(size, 1200, (g, P, S, r, w, h) => {
    mottle(g, w, h, r, "#69713f", ["#77804a", "#5d6638", "#868a55", "#57603a", "#8f8a5e"], 3400, 45);
    // Fields on the slopes around the hill (estimate).
    for (let i = 0; i < 90; i++) {
      const cx = (r() - 0.5) * size * 0.85;
      const cz = (r() - 0.5) * size * 0.85;
      if (Math.hypot(cx, cz + 60) < 170) continue;
      field(g, P, S, r, cx, cz, 50 + r() * 80, 24 + r() * 36, (r() - 0.5) * 0.8, ["#7f6a48", "#8c7b52", "#6b773f", "#957f58", "#a08d63"][(r() * 5) | 0], 1.2);
    }
    g.globalAlpha = 1;
    // The compound's trodden ground and the patio's packed earth.
    softSpot(g, P(0, 0), S(50), S(42), "#7d6a4b", 0.8);
    g.fillStyle = "#9b8562";
    g.fillRect(...P(-PATIO[0] / 2, -PATIO[1] / 2), S(PATIO[0]), S(PATIO[1]));
    for (let i = 0; i < 3000; i++) {
      const [px, py] = P((r() - 0.5) * PATIO[0], (r() - 0.5) * PATIO[1]);
      const l = r() < 0.5;
      g.fillStyle = `rgba(${l ? 70 : 200},${l ? 55 : 180},${l ? 35 : 140},${r() * 0.3})`;
      g.fillRect(px, py, 2, 2);
    }
    // Path toward the rock.
    g.strokeStyle = "rgba(140,120,90,0.8)";
    g.lineWidth = S(2);
    g.beginPath();
    g.moveTo(...P(0, -PATIO[1] / 2 - 6));
    g.lineTo(...P(8, -70));
    g.lineTo(...P(ROCK[0] - 10, ROCK[1] + 30));
    g.stroke();
  });
}

// A room: fieldstone walls with a doorway toward the patio and a hipped thatch roof (estimate).
function room(w, d, mats) {
  const g = new THREE.Group();
  const H = 2.3;
  const T = 0.6; // wall thickness
  const below = 6;
  const wallH = H + below;
  const y = (H - below) / 2;
  const door = 1.1;
  const parts = [
    at(new THREE.BoxGeometry(w, wallH, T), 0, y, -d / 2 + T / 2),
    at(new THREE.BoxGeometry(T, wallH, d), -w / 2 + T / 2, y, 0),
    at(new THREE.BoxGeometry(T, wallH, d), w / 2 - T / 2, y, 0),
    // Front wall (+z, toward the patio) with a doorway in the middle.
    at(new THREE.BoxGeometry((w - door) / 2, wallH, T), -(w + door) / 4, y, d / 2 - T / 2),
    at(new THREE.BoxGeometry((w - door) / 2, wallH, T), (w + door) / 4, y, d / 2 - T / 2),
    at(new THREE.BoxGeometry(door, 0.4, T), 0, H - 0.2, d / 2 - T / 2),
  ];
  const walls = new THREE.Mesh(merge(parts), mats.stone);
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);
  const rise = Math.min(w, d) * 0.55;
  const roofGeo = new THREE.ConeGeometry(1, 1, 4, 1, true).rotateY(Math.PI / 4).scale((w + 1.4) / Math.SQRT2 * 1.0, rise, (d + 1.4) / Math.SQRT2).translate(0, H + rise / 2 - 0.1, 0);
  const roof = new THREE.Mesh(roofGeo, mats.thatch);
  roof.castShadow = roof.receiveShadow = true;
  g.add(roof);
  const dark = new THREE.Mesh(new THREE.BoxGeometry(door, H - 0.4, 0.2).translate(0, (H - 0.4) / 2, d / 2 - T - 0.05), mats.dark);
  g.add(dark);
  return g;
}

export function pilalomaLayer() {
  const api = { phase: null };
  const layer = new SiteLayer({
    id: "site-pilaloma",
    lngLat: ORIGIN,
    minZoom: 12,
    build: lazy((site) => {
      const rand = rng(1200);
      // Highland afternoon with high cloud.
      const { sun, hemi } = addSun(site, { azimuth: 260, elevation: 34, color: 0xfff0dc, intensity: 2.2, range: 260 });
      hemi.intensity = 1.15;
      api.sun = sun;
      const SIZE = 2000;
      const groundMap = groundTex(SIZE);
      // Lift everything a little above the raw terrain so small bumps between drape samples never poke through.
      const resmooth = smoothGround(site, SIZE + 200, { cell: 12, radius: 0, lift: 1.5 });
      const ground = drapedGround(site, SIZE, groundMap, { segments: 150 });
      const mats = {
        stone: new THREE.MeshStandardMaterial({ map: fieldstoneTex(31, 32, [3, 2]), roughness: 1 }),
        thatch: new THREE.MeshStandardMaterial({ map: thatchTex(32, 40, 46, [4, 2]), roughness: 1, side: THREE.DoubleSide }),
        dark: new THREE.MeshStandardMaterial({ color: 0x130d08, roughness: 1 }),
        rock: new THREE.MeshStandardMaterial({ map: rockTex(), roughness: 0.95 }),
        cobble: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }),
      };
      mats.stone.map.repeat.set(2, 2);

      // Rooms around the patio, doors facing in (four sides; layout estimate).
      const [PW, PD] = PATIO;
      const defs = [
        [-6, -PD / 2 - 3.2, 9, 6, 0], [5.5, -PD / 2 - 3.2, 8, 6, 0],
        [-6, PD / 2 + 3.2, 9, 6, Math.PI], [5.5, PD / 2 + 3.2, 8, 6, Math.PI],
        [-PW / 2 - 3.2, -3, 6, 10, -Math.PI / 2], [-PW / 2 - 3.2, 6, 6, 6, -Math.PI / 2],
        [PW / 2 + 3.2, -3, 6, 10, Math.PI / 2], [PW / 2 + 3.2, 6, 6, 6, Math.PI / 2],
      ];
      // The room's local +z (its door) must face the patio center.
      api.rooms = defs.map(([x, z, w, d, rot]) => {
        const g = room(rot === 0 || rot === Math.PI ? w : d, rot === 0 || rot === Math.PI ? d : w, mats);
        g.position.set(x, 0, z);
        g.rotation.y = Math.atan2(-x, -z);
        site.root.add(g);
        return { g, x, z, r: Math.max(w, d) / 2 };
      });
      // A low wall closing the corners of the compound.
      const enclosure = new THREE.Mesh(
        merge([
          at(new THREE.BoxGeometry(0.6, 7.4, 4), -PW / 2 - 0.3, -2.6, -PD / 2 - 1.5),
          at(new THREE.BoxGeometry(0.6, 7.4, 4), PW / 2 + 0.3, -2.6, -PD / 2 - 1.5),
          at(new THREE.BoxGeometry(0.6, 7.4, 4), -PW / 2 - 0.3, -2.6, PD / 2 + 1.5),
          at(new THREE.BoxGeometry(0.6, 7.4, 4), PW / 2 + 0.3, -2.6, PD / 2 + 1.5),
        ]),
        mats.stone,
      );
      enclosure.castShadow = enclosure.receiveShadow = true;
      site.root.add(enclosure);

      // The tomb: an oval of large river cobbles, 3.6 x 2.5 m, in the middle of the patio.
      const NC = 140;
      const cob = new THREE.InstancedMesh(lumpy(new THREE.IcosahedronGeometry(0.13, 1), 0.2, 5), mats.cobble, NC);
      cob.castShadow = cob.receiveShadow = true;
      site.root.add(cob);
      const cobPts = [];
      for (let i = 0; i < NC; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand());
        cobPts.push([Math.cos(a) * d * 1.8, Math.sin(a) * d * 1.25, 0.8 + rand() * 0.6, rand() * 6]);
        cob.setColorAt(i, new THREE.Color().setHSL(0.08 + rand() * 0.05, 0.08 + rand() * 0.08, 0.45 + rand() * 0.25));
      }
      // The huanca: a large stone set upright at the edge of the cobble circle, faces smoothed;
      // the offering block at its foot on the tomb side, its top worn into a hollow.
      const huanca = new THREE.Mesh(lumpy(new THREE.BoxGeometry(0.85, 2.0, 0.42, 3, 6, 2), 0.05, 9).translate(0, 1.0 - 0.2, 0), mats.rock);
      huanca.castShadow = huanca.receiveShadow = true;
      site.root.add(huanca);
      const table = new THREE.Mesh(lumpy(new THREE.BoxGeometry(0.6, 0.55, 0.6, 2, 2, 2), 0.04, 10).translate(0, 0.22, 0), mats.rock);
      table.castShadow = table.receiveShadow = true;
      site.root.add(table);
      const HUANCA = [0, -2.1];
      const TABLE = [0, -1.45];

      // The bare rock promontory to the north (the Castillo was built on it later by the Incas).
      const rock = new THREE.Mesh(
        merge([
          lumpy(new THREE.IcosahedronGeometry(1, 4), 0.08, 12).scale(30, 10, 22),
          ...[0, 1, 2, 3, 4, 5].map((k) => at(lumpy(new THREE.IcosahedronGeometry(1, 2), 0.18, 20 + k), Math.cos(k) * 18, 5 + (k % 3), Math.sin(k * 1.7) * 12, 0, k, 0, 7 + k, 4 + (k % 2) * 2, 6)),
        ]),
        mats.rock,
      );
      rock.castShadow = rock.receiveShadow = true;
      site.root.add(rock);

      // Vegetation and the scattered houses of the valley (estimate).
      const away = ([x, z]) => Math.hypot(x, z) > 45 && Math.hypot((x - ROCK[0]) / 40, (z - ROCK[1]) / 30) > 1;
      const tufts = scatter(rand, 1800, (r) => [(r() - 0.5) * 1400, (r() - 0.5) * 1400], away);
      const vege = [
        plants(site, site.root, plantKind("tussock", 2), tufts.map(([x, z]) => ({ x, z, s: 0.7 + rand() * 0.6, rot: rand() * 6.3, color: new THREE.Color().setHSL(0.12 + rand() * 0.06, 0.28 + rand() * 0.2, 0.42 + rand() * 0.14) })), { shadow: false, sink: 0.05 }),
        plants(site, site.root, plantKind("shrub", 4), scatter(rand, 260, (r) => [(r() - 0.5) * 1500, (r() - 0.5) * 1500], away).map(([x, z]) => ({ x, z, s: 0.6 + rand() * 0.9, rot: rand() * 6, color: new THREE.Color().setHSL(0.24, 0.3, 0.2 + rand() * 0.08) })), { shadow: false }),
        plants(site, site.root, plantKind("maize", 6), (() => {
          const out = [];
          for (let x = -150; x < -70; x += 2.2) for (let z = 30; z < 110; z += 2.2) if (rand() < 0.85) out.push({ x: x + rand() * 0.5, z: z + rand() * 0.5, s: 0.7 + rand() * 0.3, rot: rand() * 6, color: new THREE.Color().setHSL(0.2, 0.35, 0.3 + rand() * 0.08) });
          return out;
        })(), { shadow: false, sink: 0.1 }),
      ];
      const homes = scatter(rand, 26, (r) => [(r() - 0.5) * 900, (r() - 0.5) * 900], (p) => away(p) && Math.hypot(...p) > 120).map(([x, z]) => {
        const g = room(5 + rand() * 2, 4 + rand() * 1.5, mats);
        g.position.set(x, 0, z);
        g.rotation.y = rand() * 6.3;
        site.root.add(g);
        return { g, x, z, r: 3 };
      });

      // People: Cañari, after Cieza's description (written in the 1540s): very long hair and a crown
      // of fine wands. Mantles and tunics: estimate.
      const g3 = ground3(site);
      const kinds = {
        men: new Crowd(site.root, personKind({ sex: "m", h: 1.58, garment: "mantle", hair: "long", extras: ["canari"], bands: 1, seed: 81 }), 50, { seed: 81, tint: cottonTint }),
        women: new Crowd(site.root, personKind({ sex: "f", h: 1.48, garment: "mantle", hair: "long", bands: 2, seed: 82 }), 50, { seed: 82, tint: cottonTint }),
        carriers: new Crowd(site.root, personKind({ sex: "f", h: 1.48, garment: "tunic", hair: "long", extras: ["pot"], seed: 83 }), 12, { seed: 83, tint: cottonTint }),
      };
      api.idles = {};
      for (const [k, c] of Object.entries(kinds)) {
        c.ground = g3;
        api.idles[k] = new Idle(c, k.length * 3);
        site.onUpdate((dt) => {
          api.idles[k].update(dt);
          c.update(dt);
        });
      }
      api.crowds = kinds;
      api.fire = hearths(site, [[6, 4]], { height: 14 });
      api.homeFires = hearths(site, homes.filter((_, i) => i % 4 === 0).map((o) => [o.x + 4, o.z + 3]), { height: 16 });

      // High-resolution patio floor for the close-up.
      const patio = detailPatch(site, 0, 0, 70, { base: groundMap, baseSize: SIZE, seed: 66, overlay: closeDetail(["#857055", "#a18b69", "#7a6650", "#ab9673"]) });
      keepSeated(site, () => {
        resmooth();
        const ok = ground.drape();
        patio.drape();
        for (const o of [...api.rooms, ...homes]) o.g.position.y = lowest(site, [[o.x - o.r, o.z - o.r], [o.x + o.r, o.z - o.r], [o.x - o.r, o.z + o.r], [o.x + o.r, o.z + o.r]]).y + 1.1;
        const pc = lowest(site, [[-PW / 2, -PD / 2], [PW / 2, -PD / 2], [-PW / 2, PD / 2], [PW / 2, PD / 2]]).y + 1.1;
        enclosure.position.y = pc;
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        cobPts.forEach(([x, z, s, rr], i) => {
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr);
          m4.compose(new THREE.Vector3(x, (site.groundAt(x, z) ?? 0) + 1.2 + 0.02, z), q, new THREE.Vector3(s, s * 0.6, s));
          cob.setMatrixAt(i, m4);
        });
        cob.instanceMatrix.needsUpdate = true;
        huanca.position.set(HUANCA[0], (site.groundAt(...HUANCA) ?? 0) + 1.2, HUANCA[1]);
        table.position.set(TABLE[0], (site.groundAt(...TABLE) ?? 0) + 1.2, TABLE[1]);
        rock.position.set(ROCK[0], lowest(site, [[ROCK[0] - 20, ROCK[1]], [ROCK[0] + 20, ROCK[1]], [ROCK[0], ROCK[1] - 15], [ROCK[0], ROCK[1] + 15]]).y - 1, ROCK[1]);
        for (const v of vege) v.seat();
        return ok;
      });
      api.ready = true;
      setPhase(api.pending ?? "patio");
    }),
  });

  function setPhase(phase) {
    if (!api.ready) {
      api.pending = phase;
      return;
    }
    api.phase = phase;
    const rand = rng(5);
    const { men, women, carriers } = api.crowds;
    for (const idle of Object.values(api.idles)) idle.clear();
    const [PW, PD] = PATIO;
    if (phase === "tumba") {
      // People gathered around the tomb and the huanca (illustration; the rite is not described).
      const ringAt = (c, name, n, r0, r1) => {
        for (let i = 0; i < c.count; i++) {
          if (i >= n) {
            c.visible[i] = 0;
            continue;
          }
          c.visible[i] = 1;
          const a = (i / n) * Math.PI * 2 + rand() * 0.2;
          const d = r0 + rand() * (r1 - r0);
          const x = Math.cos(a) * d * 1.3;
          const z = Math.sin(a) * d;
          c.place(i, x, z, 0);
          api.idles[name].set(i, x, z, 0.3, 0.3, [0, -0.5]);
        }
      };
      ringAt(men, "men", 22, 3.4, 6.5);
      ringAt(women, "women", 26, 3.6, 7.5);
      ringAt(carriers, "carriers", 0, 0, 0);
      // One person at the offering block.
      carriers.visible[0] = 1;
      carriers.place(0, 0.4, -0.9, Math.PI);
      api.idles.carriers.set(0, 0.4, -0.9, 0.1, 0.2, [0, -1.45]);
      api.fire.visible = true;
      return;
    }
    api.fire.visible = true;
    // Daily life in and around the compound.
    for (const [c, name] of [[men, "men"], [women, "women"], [carriers, "carriers"]]) {
      for (let i = 0; i < c.count; i++) {
        c.visible[i] = 1;
        const inPatio = rand() < 0.35;
        const x = inPatio ? (rand() - 0.5) * (PW - 4) : (rand() - 0.5) * 200;
        const z = inPatio ? (rand() - 0.5) * (PD - 4) : 30 + rand() * 140;
        if (inPatio && Math.hypot(x / 1.3, z) < 3) {
          i--;
          continue;
        }
        c.place(i, x, z, rand() * 6.3);
        api.idles[name].set(i, x, z, inPatio ? 2 : 12, 0.6);
      }
    }
  }

  api.layer = layer;
  api.setPhase = (p) => {
    if (p !== api.phase) setPhase(p);
  };
  return api;
}
