// Shared pieces for chapter 2 (La conquista inca del norte): period textures, Inca and Cañari
// architecture built on the real terrain, native vegetation, water and extra figure kinds.
// Everything here is generic; what each scene shows (and why) is documented in the scene files
// and in /capitulo-2/fuentes.html.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canvasTexture, rng } from "@scenes/engine";
import { at, cyl, sph, cap, merge } from "@scenes/figures";

// ---- Textures ---------------------------------------------------------------
// All repeat in world meters (see worldUV): `size` is how many meters one tile covers.

const shade = (h, s, l, a = 1) => `hsla(${h}, ${s}%, ${l}%, ${a})`;

// Fine Inca ashlar (sillería): regular courses, tight joints, each block slightly pillowed.
export function ashlarTex(seed = 3, { hue = 32, sat = 9, light = 60 } = {}) {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = shade(hue, sat, light - 22);
    g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const rowH = Math.min(h - y, 34 + r() * 26);
      let x = -r() * 40;
      while (x < w) {
        const bw = 52 + r() * 70;
        const l = light - 6 + r() * 12;
        const hh = hue + (r() - 0.5) * 8;
        const grad = g.createRadialGradient(x + bw / 2, y + rowH * 0.45, 2, x + bw / 2, y + rowH / 2, bw * 0.62);
        grad.addColorStop(0, shade(hh, sat, l + 6));
        grad.addColorStop(0.75, shade(hh, sat, l));
        grad.addColorStop(1, shade(hh, sat, l - 14));
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(x + 1, y + 1, bw - 2, rowH - 2, 5);
        g.fill();
        // Grain and lichen.
        for (let k = 0; k < 40; k++) {
          g.fillStyle = r() < 0.15 ? `rgba(120,130,80,${r() * 0.18})` : `rgba(0,0,0,${r() * 0.1})`;
          g.fillRect(x + r() * bw, y + r() * rowH, 1 + r() * 3, 1 + r() * 2);
        }
        x += bw;
      }
      y += rowH;
    }
  });
}

// Fieldstone (pirca): rough stones of mixed size laid in mud mortar.
export function fieldstoneTex(seed = 5, { hue = 28, light = 46, mortar = "#6f5a42" } = {}) {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = mortar;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${40 + r() * 50},${30 + r() * 40},${20 + r() * 30},${r() * 0.3})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    let y = -10;
    while (y < h) {
      const rowH = 22 + r() * 26;
      let x = -r() * 30;
      while (x < w + 20) {
        const bw = 24 + r() * 46;
        const bh = rowH * (0.7 + r() * 0.3);
        const cx = x + bw / 2;
        const cy = y + rowH / 2 + (r() - 0.5) * 5;
        const l = light - 10 + r() * 22;
        const hh = hue + (r() - 0.5) * 16;
        g.fillStyle = shade(hh, 6 + r() * 10, l);
        g.beginPath();
        const n = 6 + ((r() * 3) | 0);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          const rr = 0.78 + r() * 0.22;
          const px = cx + Math.cos(a) * (bw / 2) * rr;
          const py = cy + Math.sin(a) * (bh / 2) * rr;
          k ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.closePath();
        g.fill();
        // Light from above: top edge lighter, bottom edge darker.
        g.fillStyle = "rgba(255,255,255,0.08)";
        g.fillRect(cx - bw * 0.3, cy - bh * 0.4, bw * 0.6, bh * 0.18);
        g.fillStyle = "rgba(0,0,0,0.16)";
        g.fillRect(cx - bw * 0.3, cy + bh * 0.25, bw * 0.6, bh * 0.15);
        x += bw + 3 + r() * 4;
      }
      y += rowH + 2;
    }
  });
}

// Ichu-grass thatch: dense strands in courses.
export function thatchTex(seed = 9, { hue = 40, light = 45 } = {}) {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = shade(hue, 30, light - 15);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const x = r() * w;
      const y = r() * h;
      g.strokeStyle = shade(hue - 6 + r() * 14, 22 + r() * 25, light - 18 + r() * 34, 0.75);
      g.lineWidth = 0.6 + r() * 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 4, y + 18 + r() * 30);
      g.stroke();
    }
    // Courses where each layer of thatch overlaps the one below.
    for (let y = 0; y < h; y += 64) {
      const grad = g.createLinearGradient(0, y, 0, y + 64);
      grad.addColorStop(0, "rgba(0,0,0,0.0)");
      grad.addColorStop(0.85, "rgba(0,0,0,0.05)");
      grad.addColorStop(1, "rgba(0,0,0,0.28)");
      g.fillStyle = grad;
      g.fillRect(0, y, w, 64);
    }
  });
}

export function earthTex(seed = 13, { hue = 30, sat = 22, light = 42 } = {}) {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = shade(hue, sat, light);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) {
      g.fillStyle = shade(hue + (r() - 0.5) * 14, sat, light - 14 + r() * 26, r() * 0.35);
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
    for (let i = 0; i < 260; i++) {
      g.fillStyle = shade(30, 6, 50 + r() * 25, 0.7);
      g.beginPath();
      g.arc(r() * w, r() * h, 1 + r() * 2.5, 0, Math.PI * 2);
      g.fill();
    }
  });
}

export function woodTex(seed = 17) {
  return canvasTexture(128, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#5a4330";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(${30 + r() * 40},${20 + r() * 25},${10 + r() * 15},0.5)`;
      g.beginPath();
      const x = r() * w;
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (r() - 0.5) * 8, h / 3, x + (r() - 0.5) * 8, (2 * h) / 3, x + (r() - 0.5) * 6, h);
      g.stroke();
    }
  });
}

// Sheets of hammered gold "stamped with many figures" (Cieza): panels with repoussé llamas, birds, suns.
export function goldTex(seed = 21) {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    const P = 128;
    for (let py = 0; py < h; py += P)
      for (let px = 0; px < w; px += P) {
        const grad = g.createLinearGradient(px, py, px + P, py + P);
        grad.addColorStop(0, "#f3d27a");
        grad.addColorStop(0.5, "#d9a93c");
        grad.addColorStop(1, "#b9852a");
        g.fillStyle = grad;
        g.fillRect(px + 1, py + 1, P - 2, P - 2);
        g.strokeStyle = "rgba(90,55,10,0.55)";
        g.lineWidth = 2;
        g.strokeRect(px + 4, py + 4, P - 8, P - 8);
        // Raised studs around the border.
        g.fillStyle = "rgba(255,240,190,0.7)";
        for (let k = 0; k < 8; k++) {
          g.beginPath();
          g.arc(px + 10 + (k * (P - 20)) / 7, py + 10, 2, 0, 7);
          g.arc(px + 10 + (k * (P - 20)) / 7, py + P - 10, 2, 0, 7);
          g.fill();
        }
        const cx = px + P / 2;
        const cy = py + P / 2;
        g.strokeStyle = "rgba(110,70,15,0.8)";
        g.lineWidth = 3;
        const kind = (r() * 3) | 0;
        g.beginPath();
        if (kind === 0) {
          // Sun.
          g.arc(cx, cy, 18, 0, 7);
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            g.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
            g.lineTo(cx + Math.cos(a) * 36, cy + Math.sin(a) * 36);
          }
        } else if (kind === 1) {
          // Llama in profile.
          g.moveTo(cx - 26, cy + 4);
          g.lineTo(cx + 14, cy + 4);
          g.lineTo(cx + 20, cy - 30);
          g.lineTo(cx + 30, cy - 26);
          g.moveTo(cx - 24, cy + 4);
          g.lineTo(cx - 24, cy + 30);
          g.moveTo(cx - 12, cy + 4);
          g.lineTo(cx - 12, cy + 30);
          g.moveTo(cx + 2, cy + 4);
          g.lineTo(cx + 2, cy + 30);
          g.moveTo(cx + 12, cy + 4);
          g.lineTo(cx + 12, cy + 30);
        } else {
          // Bird.
          g.moveTo(cx - 30, cy - 6);
          g.quadraticCurveTo(cx - 10, cy - 30, cx, cy);
          g.quadraticCurveTo(cx + 10, cy - 30, cx + 30, cy - 6);
          g.moveTo(cx, cy);
          g.lineTo(cx, cy + 26);
        }
        g.stroke();
        g.strokeStyle = "rgba(255,235,170,0.6)";
        g.lineWidth = 1;
        g.stroke();
      }
  });
}

// Short grass with tussocks and bare patches.
export function grassTex(seed = 71, { hue = 70, light = 34 } = {}) {
  return canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = shade(hue, 28, light);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      g.strokeStyle = shade(hue - 15 + r() * 35, 25 + r() * 25, light - 12 + r() * 26, 0.6);
      const x = r() * w;
      const y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 5);
      g.stroke();
    }
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(110,90,60,${r() * 0.25})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 5 + r() * 14, 3 + r() * 8, r() * 3, 0, 7);
      g.fill();
    }
  });
}

// Woven cloth with a stepped (tocapu-like) band, tinted per instance.
export function bandedCloth(seed = 31) {
  return canvasTexture(128, 128, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.08})`;
      g.fillRect(r() * w, r() * h, 2, 1);
    }
    g.fillStyle = "rgba(60,20,10,0.55)";
    for (let x = 0; x < w; x += 16) g.fillRect(x, h * 0.42, 8, 8), g.fillRect(x + 8, h * 0.42 + 8, 8, 8);
    g.fillStyle = "rgba(0,0,0,0.2)";
    g.fillRect(0, h * 0.92, w, h * 0.08);
  });
}

// Lambert material from Standard-style options (roughness and metalness are dropped; see materials()).
export function lam({ roughness, metalness, ...o } = {}) {
  return new THREE.MeshLambertMaterial(o);
}

// ---- Materials ----------------------------------------------------------------

// One shared set for all chapter-2 scenes (textures cost GPU memory).
let MATS = null;
export function materials() {
  if (MATS) return MATS;
  // Lambert, not Standard: under MapLibre the three.js camera sits at the scene origin, so the view
  // vector used for specular light is wrong and paints bright streaks around the origin.
  const M = (map, o = {}) => {
    const { roughness, metalness, ...rest } = o;
    return new THREE.MeshLambertMaterial({ map, ...rest });
  };
  MATS = {
    ashlar: M(ashlarTex(3), { roughness: 0.78 }),
    ashlarDark: M(ashlarTex(4, { hue: 200, sat: 4, light: 40 }), { roughness: 0.8 }),
    field: M(fieldstoneTex(5)),
    fieldGrey: M(fieldstoneTex(6, { hue: 35, light: 52, mortar: "#7a6a55" })),
    thatch: M(thatchTex(9), { side: THREE.DoubleSide, roughness: 1 }),
    earth: M(earthTex(13)),
    floor: M(earthTex(14, { hue: 28, sat: 18, light: 34 })),
    wood: M(woodTex(17), { roughness: 0.85 }),
    // Polished gold reads as gold even in shade: the plate texture also drives a soft emissive.
    gold: (() => {
      const t = goldTex(21);
      return M(t, { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.5 });
    })(),
    paint: new THREE.MeshLambertMaterial({ color: 0x9e3a22 }),
    emerald: new THREE.MeshLambertMaterial({ color: 0x1f9e5a, emissive: 0x0b4a26 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x1b1611 }),
    grass: M(grassTex(71)),
    // Cangahua: blocks cut from the local volcanic tuff, used in the pyramids of the north.
    cangahua: M(ashlarTex(8, { hue: 38, sat: 18, light: 56 }), { roughness: 1 }),
    stoneWet: M(ashlarTex(9, { hue: 190, sat: 5, light: 34 }), { roughness: 0.5 }),
  };
  return MATS;
}

// Meters per texture tile for each material key (for worldUV).
export const TILE = { grass: 5, cangahua: 3.5, stoneWet: 2, ashlar: 3, ashlarDark: 3, field: 2.6, fieldGrey: 2.6, thatch: 2.2, earth: 6, floor: 5, wood: 1.5, gold: 1.8, paint: 1, emerald: 1, dark: 1 };

// UVs from world position so textures keep a real-world scale on any shape.
export function worldUV(geo, size) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    for (let k = 0; k < 3; k++) {
      const v = [a, b, c][k];
      let u;
      let w;
      if (Math.abs(n.y) > 0.75) {
        u = v.x;
        w = v.z;
      } else {
        const tl = Math.hypot(n.x, n.z) || 1;
        u = (v.x * -n.z + v.z * n.x) / tl;
        w = v.y;
      }
      uv[(i + k) * 2] = u / size;
      uv[(i + k) * 2 + 1] = w / size;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// ---- Architecture builder -----------------------------------------------------
// Geometry goes into buckets (group name -> material key -> geometries) and is merged at the end,
// so a whole town is a handful of draw calls. Build it once the terrain heights are known.

export class Arch {
  constructor(parent, mats) {
    this.parent = parent;
    this.mats = mats;
    this.buckets = new Map();
    this.groups = {};
  }
  add(group, mat, geo) {
    if (!this.buckets.has(group)) this.buckets.set(group, new Map());
    const b = this.buckets.get(group);
    if (!b.has(mat)) b.set(mat, []);
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== "position") g.deleteAttribute(k);
    b.get(mat).push(g);
  }
  finish() {
    for (const [name, b] of this.buckets) {
      const grp = new THREE.Group();
      grp.name = name;
      for (const [mat, list] of b) {
        const geo = worldUV(mergeGeometries(list), TILE[mat] ?? 2);
        const mesh = new THREE.Mesh(geo, this.mats[mat]);
        mesh.castShadow = mat !== "gold" && mat !== "emerald";
        mesh.receiveShadow = true;
        grp.add(mesh);
      }
      this.parent.add(grp);
      this.groups[name] = grp;
    }
    this.buckets.clear();
    return this.groups;
  }
  dispose() {
    for (const g of Object.values(this.groups)) {
      g.traverse((o) => o.geometry?.dispose());
      this.parent.remove(g);
    }
    this.groups = {};
  }
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Shift vertices on a door's jamb face toward the door center as they rise: Inca doorways and
// niches are trapezoids, narrower at the top (about 1/8 of the width on each side).
function taperJamb(geo, edgeX, dir, sill, dh, taper) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getX(i) - edgeX) < 1e-3 && p.getY(i) > sill + 1e-3) {
      const f = Math.min(1, (p.getY(i) - sill) / dh);
      p.setX(i, p.getX(i) + dir * taper * f);
    }
  }
}

// Proper right-jamb taper for walls with several openings: rebuild per span.
function wallSpans(L, h, t, openings = [], F = 8) {
  const ops = [...openings].sort((a, b) => a.at - b.at);
  const out = [];
  const edges = [{ x: -L / 2 }];
  for (const o of ops) edges.push({ x: o.at - o.w / 2, o, side: "L" }, { x: o.at + o.w / 2, o, side: "R" });
  edges.push({ x: L / 2 });
  // Solid spans between openings.
  for (let i = 0; i < edges.length; i += 2) {
    const A = edges[i];
    const B = edges[i + 1];
    if (B.x - A.x < 0.02) continue;
    const g = box(B.x - A.x, h + F, t).translate((A.x + B.x) / 2, (h - F) / 2, 0);
    if (A.o) taperJamb(g, A.x, -1, A.o.sill ?? 0, A.o.h, A.o.w * 0.12);
    if (B.o) taperJamb(g, B.x, +1, B.o.sill ?? 0, B.o.h, B.o.w * 0.12);
    out.push(g);
  }
  for (const o of ops) {
    const a = o.at - o.w / 2;
    const b = o.at + o.w / 2;
    const sill = o.sill ?? 0;
    if (sill + F > 0.02) out.push(box(b - a, sill + F, t).translate(o.at, (sill - F) / 2, 0));
    const top = sill + o.h;
    // Lintel stone, a little longer than the opening.
    out.push(box(o.w * 0.78 + 0.5, 0.4, t + 0.02).translate(o.at, top + 0.2, 0));
    if (h - top - 0.4 > 0.02) out.push(box(b - a, h - top - 0.4, t).translate(o.at, (h + top + 0.4) / 2, 0));
    // Inside of the opening (jamb shadow) for niches: a dark back panel.
    if (o.niche) out.push(Object.assign(box(o.w, o.h, 0.04).translate(o.at, sill + o.h / 2, -t / 2 + 0.03), { niche: true }));
  }
  return out;
}

const _m = new THREE.Matrix4();

// Batter: Inca walls lean inward as they rise. Moves every vertex above y=0 toward the
// building's center by `k` meters per meter of height, on each axis.
function batterGeo(geo, w, d, k) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y <= 0) continue;
    const x = p.getX(i);
    const z = p.getZ(i);
    p.setX(i, x * (1 - (y * k) / (w / 2)));
    p.setZ(i, z * (1 - (y * k) / (d / 2)));
  }
  return geo;
}

/**
 * A rectangular Inca (or Cañari) building in the Arch buckets.
 * o: { x, z, y (seat), rot, w (along local x), d, h (to eaves), t, mat, group, roofGroup,
 *      doors: [{ side: "n"|"s"|"e"|"w", at, w, h }], niches: { inner: n per long side, w, h, sill },
 *      roof: "gable" | "hip" | null, batter, gold (group for gold lining), paintDoors }
 * Local sides: "s" = +z face, "n" = -z face, "e" = +x, "w" = -x (before rotation).
 */
export function building(arch, o) {
  const { w, d, h = 3.6, t = 0.85, batter = 0.06, mat = "ashlar", group = "main" } = o;
  const geos = [];
  const goldGeos = [];
  const paintGeos = [];
  const sides = {
    s: { L: w, ry: 0, off: [0, d / 2 - t / 2] },
    n: { L: w, ry: Math.PI, off: [0, -d / 2 + t / 2] },
    e: { L: d, ry: Math.PI / 2, off: [w / 2 - t / 2, 0] },
    w: { L: d, ry: -Math.PI / 2, off: [-w / 2 + t / 2, 0] },
  };
  for (const [k, S] of Object.entries(sides)) {
    const L = k === "e" || k === "w" ? S.L - 2 * t + 0.01 : S.L;
    const ops = (o.doors ?? []).filter((dd) => dd.side === k).map((dd) => ({ at: dd.at, w: dd.w ?? 1.3, h: dd.h ?? 2.3, sill: 0 }));
    const nn = o.niches?.[k] ?? 0;
    if (nn) {
      // Niches spaced evenly along the inside of the wall, skipping doors.
      for (let i = 0; i < nn; i++) {
        const at = -L / 2 + ((i + 0.5) / nn) * L;
        if (ops.some((q) => !q.niche && Math.abs(q.at - at) < (q.w ?? 1.3) + 0.6)) continue;
        ops.push({ at, w: o.niches.nw ?? 0.55, h: o.niches.h ?? 0.8, sill: o.niches.sill ?? 1.1, niche: true });
      }
    }
    // Niches are recesses, not holes: model them as a thinner wall at the back.
    const holes = ops.filter((q) => !q.niche);
    const niches = ops.filter((q) => q.niche);
    const pieces = wallSpans(L, h, t, holes);
    for (const nq of niches) {
      // A dark recess panel on the inner face of the wall, framed by the wall itself.
      const tz = new THREE.Shape([new THREE.Vector2(-nq.w / 2, 0), new THREE.Vector2(nq.w / 2, 0), new THREE.Vector2(nq.w * 0.38, nq.h), new THREE.Vector2(-nq.w * 0.38, nq.h)]);
      const ng = new THREE.ExtrudeGeometry(tz, { depth: 0.05, bevelEnabled: false }).translate(nq.at, nq.sill, -t / 2 - 0.22);
      pieces.push(Object.assign(ng, { dark: true }));
      pieces.push(box(nq.w * 0.8 + 0.3, 0.16, 0.12).translate(nq.at, nq.sill + nq.h + 0.08, -t / 2 - 0.04));
    }
    _m.makeRotationY(S.ry).setPosition(S.off[0], 0, S.off[1]);
    for (const g of pieces) {
      g.applyMatrix4(_m);
      if (g.dark) (o.darkList ?? geos).push(Object.assign(g, { dark: true }));
      else geos.push(g);
    }
    if (o.gold) {
      // Gold sheets lining the inside face, with the same openings.
      // Set 15 cm off the stone: closer than that, depth precision under the map's projection lets
      // the wall show through.
      const lining = wallSpans(L - 0.4, h - 0.3, 0.06, holes, 0);
      for (const g of lining) {
        if (g.niche) continue;
        g.translate(0, 0, -t / 2 - 0.15).applyMatrix4(_m);
        goldGeos.push(g);
      }
    }
    if (o.paintDoors)
      for (const q of holes) {
        // Painted door frames on the outside, set with green stones (Cieza).
        const fr = [
          box(0.18, q.h, 0.06).translate(q.at - q.w / 2 - 0.05, q.h / 2, t / 2 + 0.02),
          box(0.18, q.h, 0.06).translate(q.at + q.w / 2 + 0.05, q.h / 2, t / 2 + 0.02),
        ];
        fr[0].rotateZ(0);
        for (const g of fr) paintGeos.push(g.applyMatrix4(_m));
        for (let s = 0; s < 6; s++)
          for (const sx of [-1, 1]) {
            const e = new THREE.OctahedronGeometry(0.05, 0).translate(q.at + sx * (q.w / 2 + 0.05), 0.3 + (s * (q.h - 0.6)) / 5, t / 2 + 0.07);
            (o.emeraldList ??= []).push(e.applyMatrix4(_m));
          }
      }
  }
  // Floor of packed earth inside.
  const floor = box(w - 2 * t + 0.1, 0.1, d - 2 * t + 0.1).translate(0, 0.02, 0);

  const place = new THREE.Matrix4().makeRotationY(o.rot ?? 0).setPosition(o.x, o.y ?? 0, o.z);
  const fin = (g) => batterGeo(g, w, d, batter).applyMatrix4(place);
  for (const g of geos) arch.add(group, g.dark ? "dark" : mat, fin(g));
  arch.add(group, "floor", fin(floor));
  for (const g of goldGeos) arch.add(o.goldGroup ?? group, "gold", fin(g));
  for (const g of paintGeos) arch.add(group, "paint", fin(g));
  for (const g of o.emeraldList ?? []) arch.add(group, "emerald", fin(g));

  if (o.roof) {
    const topW = w - 2 * h * batter;
    const topD = d - 2 * h * batter;
    roof(arch, o.roofGroup ?? group, { kind: o.roof, w: topW, d: topD, gableMat: mat, place, h });
  }
}

// Steep thatched roof with eaves overhang. Gable: stone gable ends (hastiales), as in Inca halls.
function roof(arch, group, { kind, w, d, gableMat, place, h }) {
  const long = w >= d;
  const span = long ? d : w;
  const len = long ? w : d;
  const over = 0.7;
  const rise = span * 0.5; // 45 degrees
  const half = span / 2 + over;
  const slope = Math.hypot(half, rise * (half / (span / 2)));
  const ang = Math.atan2(rise, span / 2);
  const th = 0.45;
  const geos = [];
  const L = kind === "gable" ? len + 0.5 : len + 2 * over;
  for (const s of [-1, 1]) {
    // Each slope: a thick slab from the eave up to the ridge.
    const g = box(slope, th, L);
    g.translate(-s * (slope / 2), 0, 0);
    g.rotateZ(s * ang);
    g.translate(s * 0, rise, 0);
    geos.push(g);
  }
  // Ridge bundle.
  geos.push(cyl(0.32, 0.32, L, 7).rotateX(Math.PI / 2).translate(0, rise + 0.12, 0));
  const rot = new THREE.Matrix4().makeRotationY(long ? Math.PI / 2 : 0);
  const lift = new THREE.Matrix4().makeTranslation(0, h - 0.1, 0);
  for (const g of geos) {
    g.applyMatrix4(rot).applyMatrix4(lift).applyMatrix4(place);
    arch.add(group, "thatch", g);
  }
  if (kind === "gable") {
    // Stone gable triangles at both ends of the ridge.
    const tri = new THREE.Shape([new THREE.Vector2(-span / 2, 0), new THREE.Vector2(span / 2, 0), new THREE.Vector2(0, rise * 0.98)]);
    for (const s of [-1, 1]) {
      const g = new THREE.ExtrudeGeometry(tri, { depth: 0.7, bevelEnabled: false }).translate(0, 0, -0.35);
      g.translate(0, 0, s * (len / 2 - 0.4));
      g.applyMatrix4(rot).applyMatrix4(lift).applyMatrix4(place);
      arch.add(group, gableMat, g);
    }
  }
}

// Round house or storehouse (qollqa): fieldstone drum with a conical thatch roof.
export function roundHouse(arch, { x, z, y, r = 2.6, h = 2.4, group = "main", mat = "field", door = 0 }) {
  const wall = new THREE.CylinderGeometry(r, r * 1.04, h + 6, 14, 1, true).translate(0, (h - 6) / 2, 0);
  const inner = new THREE.CylinderGeometry(r - 0.5, r - 0.46, h + 6, 14, 1, true).translate(0, (h - 6) / 2, 0);
  inner.index && inner.setIndex([...inner.index.array].reverse());
  const top = new THREE.RingGeometry(r - 0.5, r, 14).rotateX(-Math.PI / 2).translate(0, h, 0);
  const cone = new THREE.ConeGeometry(r + 0.7, r * 1.25, 14, 1, true).translate(0, h + (r * 1.25) / 2 - 0.15, 0);
  const tip = new THREE.ConeGeometry(0.35, 0.6, 8).translate(0, h + r * 1.25 - 0.1, 0);
  const dark = box(0.9, 1.6, 0.1).translate(0, 0.8, r + 0.02).rotateY(door);
  const T = new THREE.Matrix4().makeTranslation(x, y, z);
  for (const g of [wall, inner, top]) arch.add(group, mat, g.applyMatrix4(T));
  arch.add(group, "thatch", cone.applyMatrix4(T));
  arch.add(group, "thatch", tip.applyMatrix4(T));
  arch.add(group, "dark", dark.applyMatrix4(T));
}

// Free-standing wall from a to b (compound walls, terrace retaining walls).
export function wallSeg(arch, group, mat, a, b, yBase, h, t = 0.8, F = 6, batter = 0.05) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.05) return;
  const g = box(L, h + F, t).translate(0, (h - F) / 2, 0);
  // Lean the outer face only (retaining walls lean into the slope).
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setZ(i, p.getZ(i) - p.getY(i) * batter);
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(-ang).setPosition((a[0] + b[0]) / 2, yBase, (a[1] + b[1]) / 2));
  arch.add(group, mat, g);
}

// A slab (platform fill, terrace top, plaza paving) with its top at yTop.
export function slab(arch, group, mat, x, z, w, d, yTop, depth = 8, rot = 0) {
  const g = box(w, depth, d).translate(0, yTop - depth / 2, 0);
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(rot).setPosition(x, 0, z));
  arch.add(group, mat, g);
}

// Elliptical platform (Ingapirca's "Castillo"): battered curved wall from `y - F` to `y + h`,
// rounded ends, flat top. a, b: half-axes along local x and z.
export function ovalPlatform(arch, group, { x, z, y, a, b, h, rot = 0, batter = 0.07, F = 8, wallMat = "ashlar", topMat = "grass", N = 72 }) {
  const pos = [];
  const pt = (i, yy) => {
    const t = (i / N) * Math.PI * 2;
    const k = yy > 0 ? 1 - (yy * batter) / b : 1;
    const ka = yy > 0 ? 1 - (yy * batter) / a : 1;
    return [Math.cos(t) * a * ka, yy, Math.sin(t) * b * k];
  };
  for (let i = 0; i < N; i++) {
    const p0 = pt(i, -F);
    const p1 = pt(i + 1, -F);
    const p2 = pt(i + 1, h);
    const p3 = pt(i, h);
    pos.push(...p0, ...p2, ...p1, ...p0, ...p3, ...p2);
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const top = [];
  for (let i = 0; i < N; i++) top.push(0, h, 0, ...pt(i + 1, h), ...pt(i, h));
  const cap = new THREE.BufferGeometry();
  cap.setAttribute("position", new THREE.Float32BufferAttribute(top, 3));
  const M = new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z);
  arch.add(group, wallMat, wall.applyMatrix4(M));
  arch.add(group, topMat, cap.applyMatrix4(M));
}

// Truncated pyramid of earth faced with cangahua, with an optional ramp on one side (T plan).
// w, d: base; h: height; slope: horizontal inset per meter of height; ramp: { side: "n"|"s"|"e"|"w", len, width }.
export function pyramid(arch, group, { x, z, y, w, d, h, slope = 0.9, rot = 0, mat = "cangahua", topMat = "grass", ramp, F = 10 }) {
  const g = new THREE.BoxGeometry(w, h + F, d, 1, 1, 1).translate(0, (h - F) / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++)
    if (p.getY(i) > 0) {
      p.setX(i, Math.sign(p.getX(i)) * Math.max(2, Math.abs(p.getX(i)) - h * slope));
      p.setZ(i, Math.sign(p.getZ(i)) * Math.max(2, Math.abs(p.getZ(i)) - h * slope));
    }
  const M = new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z);
  // Sides in cangahua, the top as a separate grassy floor.
  arch.add(group, mat, g.applyMatrix4(M));
  const tw = w - 2 * h * slope;
  const td = d - 2 * h * slope;
  arch.add(group, topMat, new THREE.PlaneGeometry(tw, td).rotateX(-Math.PI / 2).translate(0, h + 0.03, 0).applyMatrix4(M));
  if (ramp) {
    const { len, width = 7, side = "s" } = ramp;
    // Wedge from the ground (far end) up to the top edge.
    const r = new THREE.BoxGeometry(width, h + F, len).translate(0, (h - F) / 2, len / 2);
    const q = r.attributes.position;
    for (let i = 0; i < q.count; i++) if (q.getY(i) > 0 && q.getZ(i) > len / 2) q.setY(i, 0.2);
    const ry = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[side];
    const off = side === "s" || side === "n" ? td / 2 : tw / 2;
    r.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(...(side === "s" ? [0, 0, off] : side === "n" ? [0, 0, -off] : side === "e" ? [off, 0, 0] : [-off, 0, 0])));
    arch.add(group, mat, r.applyMatrix4(M));
  }
}

// Lowest ground under a footprint (for seating buildings with deep foundations).
export function seat(site, x, z, w, d, rot = 0) {
  let lo = Infinity;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (const [u, v] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const lx = (u * w) / 2;
    const lz = (v * d) / 2;
    const y = site.groundAt(x + lx * c + lz * s, z - lx * s + lz * c);
    if (y == null) return null;
    lo = Math.min(lo, y);
  }
  return lo + 1.2;
}

// Drape and rebuild whenever better terrain arrives. MapLibre first answers elevation queries from
// coarse tiles; the detailed ones load after the camera arrives, so a single drape leaves the
// ground and buildings at the wrong height. `fn` returns true when everything was placed.
export function autoDrape(site, fn, { minZoom = 14, R = 700 } = {}) {
  let sig = null;
  const check = () => {
    if (site.altitude == null || site.map.getZoom() < minZoom) return;
    const c = site.map.getCenter();
    if (Math.abs(c.lng - site.lngLat[0]) > 0.08 || Math.abs(c.lat - site.lngLat[1]) > 0.08) return;
    let s = 0;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const y = site.groundAt((i * R) / 2, (j * R) / 2);
        if (y == null) return;
        s += y;
      }
    if (sig != null && Math.abs(s - sig) / 25 < 0.25) return;
    if (fn()) sig = s;
  };
  site.onAltitude = check;
  site.map.on("moveend", () => {
    for (const t of [1200, 4000, 9000]) setTimeout(check, t);
  });
  for (const t of [300, 2500]) setTimeout(check, t);
  return check;
}

// Build a scene only the first time it is on screen: pages hold several scenes, and building all of
// them at load costs memory the visitor may never need.
export function lazy(site, init) {
  let done = false;
  site.onUpdate(() => {
    if (done) return;
    done = true;
    init();
  });
}

// Swap the draped ground's material for one without specular light (see materials()).
export function matteGround(gr) {
  const old = gr.mesh.material;
  gr.mesh.material = new THREE.MeshLambertMaterial({ map: old.map, alphaMap: old.alphaMap, transparent: true });
  old.dispose();
  return gr;
}

// Remove and free everything under a group (for rebuilds).
export function clearGroup(g) {
  for (const o of [...g.children]) {
    o.traverse((q) => q.geometry?.dispose());
    g.remove(o);
  }
}

// ---- Vegetation ------------------------------------------------------------------

// Native trees (aliso/Andean alder, molle, Andean willow): eucalyptus came only in the 1860s.
export function trees(parent, pts, rand, { kind = "aliso" } = {}) {
  const n = pts.length;
  const trunkGeo = merge([at(cyl(0.12, 0.22, 4.2, 6), 0, 2.1, 0), at(cyl(0.05, 0.08, 1.6, 5), 0.4, 3.6, 0, 0, 0, -0.6)]);
  const crownGeo =
    kind === "willow"
      ? merge([at(new THREE.ConeGeometry(1.6, 6.5, 7, 1), 0, 6.2, 0), at(sph(1.4, 7, 5), 0, 4.2, 0, 0, 0, 0, 1, 1.3, 1)])
      : kind === "molle"
        ? merge([at(sph(2.4, 8, 6), 0, 4.6, 0, 0, 0, 0, 1.2, 0.75, 1.1), at(sph(1.8, 7, 5), 1.4, 4.0, 0.6, 0, 0, 0, 1, 0.7, 1), at(sph(1.7, 7, 5), -1.3, 4.1, -0.5, 0, 0, 0, 1, 0.7, 1)])
        : merge([at(sph(1.9, 8, 6), 0, 5.6, 0, 0, 0, 0, 1, 1.4, 1), at(sph(1.5, 7, 5), 0.8, 4.4, 0.4), at(sph(1.4, 7, 5), -0.7, 4.6, -0.5)]);
  const leaf = canvasTexture(128, 128, (g, w, h) => {
    const r = rng(77);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.25})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 2 + r() * 3, 1 + r() * 2, r() * 3, 0, 7);
      g.fill();
    }
  });
  const trunk = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x4d3c2c }), n);
  const crown = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ map: leaf, flatShading: true }), n);
  trunk.castShadow = crown.castShadow = true;
  crown.receiveShadow = true;
  const m = new THREE.Matrix4();
  pts.forEach(([x, z], i) => {
    const s = 0.75 + rand() * 0.6;
    m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28), new THREE.Vector3(s, s * (0.85 + rand() * 0.3), s));
    trunk.setMatrixAt(i, m);
    crown.setMatrixAt(i, m);
    const hue = kind === "willow" ? 0.22 : kind === "molle" ? 0.2 : 0.25;
    crown.setColorAt(i, new THREE.Color().setHSL(hue + rand() * 0.04, 0.3 + rand() * 0.15, 0.2 + rand() * 0.08));
  });
  parent.add(trunk, crown);
  return [trunk, crown];
}

// Maize plants in rows, or ichu tussocks, or totora reeds: instanced, seated with liftInstances.
export function plants(parent, pts, rand, kind = "maize") {
  const n = pts.length;
  let geo;
  let mat;
  if (kind === "maize") {
    const leafG = (a, y) => at(new THREE.PlaneGeometry(0.13, 0.95), Math.cos(a) * 0.32, y, Math.sin(a) * 0.32, 0, -a, 0.9);
    geo = merge([at(cyl(0.018, 0.028, 2.1, 4), 0, 1.05, 0).toNonIndexed(), ...[0, 2.1, 4.2, 1.1, 3.2].map((a, k) => leafG(a, 0.6 + k * 0.28).toNonIndexed()), at(new THREE.ConeGeometry(0.03, 0.3, 4), 0, 2.2, 0).toNonIndexed()]);
    mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  } else if (kind === "reed") {
    const blades = [];
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.28;
      const r = 0.12 + (k % 3) * 0.08;
      blades.push(at(cyl(0.012, 0.02, 2.4 + (k % 4) * 0.25, 3), Math.cos(a) * r, 1.2, Math.sin(a) * r, Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12).toNonIndexed());
    }
    geo = merge(blades);
    mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  } else {
    // Ichu tussock.
    const blades = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 6.28;
      blades.push(at(new THREE.ConeGeometry(0.03, 0.7, 3), Math.cos(a) * 0.08, 0.3, Math.sin(a) * 0.08, Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45).toNonIndexed());
    }
    geo = merge(blades);
    mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  }
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.castShadow = kind !== "tussock";
  mesh.receiveShadow = true;
  const m = new THREE.Matrix4();
  pts.forEach(([x, z], i) => {
    const s = kind === "maize" ? 0.8 + rand() * 0.35 : kind === "tussock" ? 1.0 + rand() * 0.9 : 1.0 + rand() * 0.5;
    m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28), new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
    const c =
      kind === "maize"
        ? new THREE.Color().setHSL(0.22 + rand() * 0.05, 0.4 + rand() * 0.15, 0.2 + rand() * 0.08)
        : kind === "reed"
          ? new THREE.Color().setHSL(0.17 + rand() * 0.06, 0.4, 0.2 + rand() * 0.1)
          : new THREE.Color().setHSL(0.12 + rand() * 0.05, 0.3 + rand() * 0.15, 0.3 + rand() * 0.1);
    mesh.setColorAt(i, c);
  });
  parent.add(mesh);
  return mesh;
}

// Still water (pools, lakes): a slightly reflective dark-green surface.
export function water(w, d, { color = 0x3f5b58, opacity = 0.92 } = {}) {
  const tex = canvasTexture(256, 256, (g, W, H) => {
    const r = rng(41);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 400; i++) {
      g.strokeStyle = `rgba(0,0,0,${r() * 0.1})`;
      g.beginPath();
      const x = r() * W;
      const y = r() * H;
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 10, y - 3, x + 20 + r() * 20, y);
      g.stroke();
    }
  }, { repeat: [Math.max(1, w / 20), Math.max(1, d / 20)] });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color, map: tex, transparent: true, opacity }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

// ---- Ground ------------------------------------------------------------------------

// Period ground: patchwork fields and grass, then scene-specific painting in local meters.
// paint(g, P, S, r) gets the context, P(x, z) -> canvas px, S(m) -> px, and a seeded random.
export function groundTex(size, { seed = 1, base = "#6d7845", palette, fields = 2200, paint } = {}) {
  return canvasTexture(2048, 2048, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const pal = palette ?? ["#76844a", "#858c54", "#687640", "#8f8658", "#9a8a66", "#7a8f52", "#5f6e3a", "#a09068"];
    // Broad, soft variation first (moisture, soil), then irregular plots with soft edges.
    for (let i = 0; i < 120; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 150 + r() * 350;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = pal[(r() * pal.length) | 0];
      grad.addColorStop(0, c + "55");
      grad.addColorStop(1, c + "00");
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < fields; i++) {
      g.save();
      g.translate(r() * w, r() * h);
      g.rotate((r() - 0.5) * 0.7);
      g.fillStyle = pal[(r() * pal.length) | 0];
      g.globalAlpha = 0.35 + r() * 0.3;
      const L = 14 + r() * 40;
      const W = 8 + r() * 22;
      g.beginPath();
      g.moveTo(-L / 2 + r() * 4, -W / 2 + r() * 3);
      g.lineTo(L / 2 - r() * 4, -W / 2 + r() * 3);
      g.lineTo(L / 2 - r() * 4, W / 2 - r() * 3);
      g.lineTo(-L / 2 + r() * 4, W / 2 - r() * 3);
      g.closePath();
      g.fill();
      if (r() < 0.4) {
        // Furrows, faint.
        g.globalAlpha = 0.07;
        g.strokeStyle = "#2d2a18";
        for (let k = -L / 2 + 2; k < L / 2 - 2; k += 2.5) {
          g.beginPath();
          g.moveTo(k, -W / 2 + 2);
          g.lineTo(k, W / 2 - 2);
          g.stroke();
        }
      }
      if (r() < 0.25) {
        // A field border with shrubs.
        g.globalAlpha = 0.35;
        g.strokeStyle = "#3e4a26";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(-L / 2, W / 2);
        g.lineTo(L / 2, W / 2);
        g.stroke();
      }
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 60000; i++) {
      g.fillStyle = `rgba(${20 + r() * 40},${30 + r() * 40},${10 + r() * 20},${r() * 0.12})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    const P = (x, z) => [w / 2 + (x / size) * w, h / 2 + (z / size) * h];
    const S = (m) => (m / size) * w;
    paint?.(g, P, S, r);
  });
}

// Draw a path (road, canal) on a ground canvas.
export function paintPath(g, P, S, pts, width, color) {
  g.strokeStyle = color;
  g.lineWidth = Math.max(1, S(width));
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  pts.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))));
  g.stroke();
}

// ---- Figures -----------------------------------------------------------------------

// Llama: about 1.1 m at the withers, head up to ~1.75 m; optional cargo bags.
export function llamaParts({ pack = true } = {}) {
  const fleece = canvasTexture(128, 128, (g, w, h) => {
    const r = rng(55);
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
      g.beginPath();
      g.arc(r() * w, r() * h, 1 + r() * 2, 0, 7);
      g.fill();
    }
  });
  const parts = [
    {
      geo: merge([
        at(sph(0.32, 8, 6), 0, 0.98, 0, 0, 0, 0, 0.75, 0.82, 1.75),
        at(cyl(0.085, 0.13, 0.75, 6), 0, 1.36, 0.47, -0.22, 0, 0),
        at(sph(0.1, 7, 5), 0, 1.74, 0.58, 0, 0, 0, 0.9, 0.95, 1.6),
        at(cyl(0.02, 0.03, 0.14, 4), -0.05, 1.86, 0.52, 0, 0, 0.2),
        at(cyl(0.02, 0.03, 0.14, 4), 0.05, 1.86, 0.52, 0, 0, -0.2),
        ...[[-0.11, 0.36], [0.11, 0.36], [-0.11, -0.38], [0.11, -0.38]].map(([x, z]) => at(cyl(0.04, 0.045, 0.78, 5), x, 0.4, z)),
        at(cyl(0.04, 0.07, 0.22, 5), 0, 1.0, -0.55, 0.9, 0, 0),
      ]),
      mat: lam({ map: fleece, roughness: 1 }),
      tint: true,
    },
    {
      // Muzzle and hooves.
      geo: merge([
        at(sph(0.055, 6, 4), 0, 1.71, 0.72),
        ...[[-0.11, 0.36], [0.11, 0.36], [-0.11, -0.38], [0.11, -0.38]].map(([x, z]) => at(cyl(0.045, 0.05, 0.06, 5), x, 0.03, z)),
      ]),
      mat: lam({ color: 0x1d1712, roughness: 0.8 }),
    },
  ];
  if (pack)
    parts.push({
      // Two woven sacks (costales) slung across the back, and a colored ear tassel.
      geo: merge([
        at(new THREE.BoxGeometry(0.2, 0.32, 0.5), -0.3, 1.04, 0, 0, 0, 0.12),
        at(new THREE.BoxGeometry(0.2, 0.32, 0.5), 0.3, 1.04, 0, 0, 0, -0.12),
        at(new THREE.BoxGeometry(0.5, 0.06, 0.4), 0, 1.24, 0),
      ]),
      mat: lam({ map: bandedCloth(33), color: 0xb79a74, roughness: 1 }),
    });
  return parts;
}

// Woman: anacu (wrapped dress to the ankles, belted), lliclla shawl pinned with a tupu, long hair.
export function womanParts({ canari = false } = {}) {
  return [
    {
      geo: merge([at(cyl(0.17, 0.25, 1.15, 7), 0, 0.68, 0), at(cyl(0.12, 0.17, 0.16, 7), 0, 1.3, 0)]),
      mat: lam({ map: bandedCloth(34), roughness: 0.95 }),
      tint: true,
    },
    {
      // Lliclla over the shoulders.
      geo: merge([at(cyl(0.2, 0.25, 0.36, 7), 0, 1.18, -0.02, 0, 0, 0, 1, 1, 0.9)]),
      mat: lam({ map: bandedCloth(35), roughness: 0.95 }),
      tint2: true,
    },
    {
      geo: merge([
        at(cyl(0.04, 0.045, 0.08), 0, 1.38, 0),
        at(sph(0.093), 0, 1.47, 0.005, 0, 0, 0, 1, 1.15, 1),
        at(cyl(0.035, 0.035, 0.12, 5), -0.06, 0.07, 0.02),
        at(cyl(0.035, 0.035, 0.12, 5), 0.06, 0.07, 0.02),
        at(cyl(0.035, 0.04, 0.42), -0.21, 1.05, 0.04, 0.2, 0, 0.12),
        at(cyl(0.035, 0.04, 0.42), 0.21, 1.05, 0.04, 0.2, 0, -0.12),
      ]),
      mat: lam({ color: 0xffffff, roughness: 0.7 }),
      skin: true,
    },
    {
      // Long hair down the back (Cañari women wound it round the head, Cieza).
      geo: canari
        ? merge([at(cap(0.1), 0, 1.495, 0), at(new THREE.TorusGeometry(0.095, 0.03, 4, 10), 0, 1.53, 0, Math.PI / 2)])
        : merge([at(cap(0.1), 0, 1.495, -0.005), at(cyl(0.07, 0.05, 0.5, 6), 0, 1.22, -0.08)]),
      mat: lam({ color: 0x14100d, roughness: 0.85 }),
    },
    {
      // Tupu pin.
      geo: merge([at(cyl(0.035, 0.035, 0.01, 8), 0, 1.24, 0.2, Math.PI / 2)]),
      mat: lam({ color: 0xc9c2b0, metalness: 0.9, roughness: 0.3 }),
    },
  ];
}

// A royal litter (anda) with a canopy, carried by eight bearers; `cargo` is "lord" or "bundle"
// (a body wrapped in cloth). Forward = +z.
export function litterParts({ cargo = "lord", canopy = true } = {}) {
  const feather = canvasTexture(256, 64, (c, w, h) => {
    const cols = ["#1d8f3a", "#e3b51b", "#c6321f", "#2a62b8", "#0f6e5c", "#e07a1a"];
    const r = rng(4);
    for (let x = 0; x < w; x += 6) {
      c.fillStyle = cols[(r() * cols.length) | 0];
      c.fillRect(x, 0, 6, h);
    }
  });
  const bearers = [[-0.75, 1.6], [0.75, 1.6], [-0.75, 0.55], [0.75, 0.55], [-0.75, -0.55], [0.75, -0.55], [-0.75, -1.6], [0.75, -1.6]];
  const parts = [
    {
      geo: merge([at(new THREE.BoxGeometry(1.15, 0.4, 1.6), 0, 1.75, 0)]),
      mat: lam({ map: feather, roughness: 0.8 }),
    },
    {
      geo: merge([at(new THREE.BoxGeometry(0.1, 0.1, 4.4), -0.62, 1.55, 0), at(new THREE.BoxGeometry(0.1, 0.1, 4.4), 0.62, 1.55, 0),
        ...(canopy ? [[-0.5, -0.7], [0.5, -0.7], [-0.5, 0.7], [0.5, 0.7]].map(([x, z]) => at(cyl(0.025, 0.025, 1.4, 4), x, 2.6, z)) : [])]),
      mat: lam({ color: 0x5a3b22, roughness: 0.8 }),
    },
    {
      geo: merge([at(new THREE.BoxGeometry(1.22, 0.06, 1.66), 0, 1.97, 0), ...(canopy ? [at(new THREE.BoxGeometry(1.25, 0.08, 1.7), 0, 3.32, 0)] : [])]),
      mat: lam({ color: 0xd8a93a, metalness: 0.8, roughness: 0.3, emissive: 0x3a2506, emissiveIntensity: 0.4 }),
    },
    {
      // Bearers' tunics.
      geo: merge(bearers.map(([x, z]) => at(cyl(0.18, 0.25, 0.8, 7), x * 1.05, 0.96, z))),
      mat: lam({ map: bandedCloth(36), color: 0x3b5aa0, roughness: 0.95 }),
    },
    {
      geo: merge(bearers.flatMap(([x, z]) => [at(sph(0.1), x * 1.05, 1.56, z, 0, 0, 0, 1, 1.15, 1), at(cyl(0.05, 0.055, 0.58), x * 1.05 - 0.07, 0.29, z), at(cyl(0.05, 0.055, 0.58), x * 1.05 + 0.07, 0.29, z), at(cyl(0.04, 0.045, 0.5), x * 0.8, 1.32, z, 0, 0, x > 0 ? 0.5 : -0.5)])),
      mat: lam({ color: 0x8a5a3c, roughness: 0.7 }),
    },
    {
      geo: merge(bearers.map(([x, z]) => at(cap(0.105), x * 1.05, 1.585, z))),
      mat: lam({ color: 0x15110e, roughness: 0.9 }),
    },
  ];
  if (cargo === "lord")
    parts.push(
      {
        geo: merge([at(cyl(0.2, 0.36, 0.7, 7), 0, 2.33, 0)]),
        mat: lam({ map: bandedCloth(37), color: 0xb52c26, roughness: 0.9 }),
      },
      {
        geo: merge([at(sph(0.11), 0, 2.82, 0, 0, 0, 0, 1, 1.15, 1)]),
        mat: lam({ color: 0x8a5a3c, roughness: 0.7 }),
      },
      {
        // Mascaypacha: the red royal fringe on the brow.
        geo: merge([at(new THREE.BoxGeometry(0.2, 0.07, 0.04), 0, 2.81, 0.11), at(new THREE.TorusGeometry(0.11, 0.015, 4, 10), 0, 2.88, 0, Math.PI / 2)]),
        mat: lam({ color: 0xb3121a, roughness: 0.8 }),
      },
    );
  else
    parts.push({
      // The body wrapped in fine cloth.
      geo: merge([at(cyl(0.3, 0.32, 1.2, 8), 0, 2.2, 0, Math.PI / 2, 0, 0, 1, 1, 0.8)]),
      mat: lam({ map: bandedCloth(38), color: 0xe8dcc0, roughness: 0.95 }),
    });
  return parts;
}

// Round shield (wicker covered in cloth) carried on the left arm, with a star-headed mace (champi).
export function warriorExtras() {
  return [
    {
      geo: merge([at(cyl(0.3, 0.3, 0.04, 7), -0.3, 1.1, 0.15, Math.PI / 2, 0, 0.2)]),
      mat: lam({ map: bandedCloth(39), color: 0xc29a5c, roughness: 0.95 }),
      tint2: true,
    },
    {
      geo: merge([at(cyl(0.017, 0.02, 1.0, 4), 0.3, 1.0, 0.15, 0.35), at(new THREE.OctahedronGeometry(0.08, 0), 0.3, 1.47, 0.32)]),
      mat: lam({ color: 0x7a5a3a, roughness: 0.7, metalness: 0.3 }),
    },
  ];
}

// Small idle movements so standing crowds do not look frozen: now and then a figure turns.
export function idle(site, crowd, rate = 0.6) {
  site.onUpdate((dt) => {
    const k = Math.random() < dt * rate * crowd.count * 0.05 ? 1 : 0;
    for (let j = 0; j < k * 3; j++) {
      const i = (Math.random() * crowd.count) | 0;
      if (!crowd.moving[i] && !crowd.fallen[i]) crowd.heading[i] += (Math.random() - 0.5) * 0.9;
    }
  });
}

// Cloth colors from Andean dyes and undyed fleece: cream, browns, black, cochineal reds,
// yellows, indigo blues. Picked per instance, with small variations.
const DYES = [[0.1, 0.25, 0.82], [0.08, 0.3, 0.62], [0.07, 0.35, 0.38], [0.06, 0.2, 0.18], [0.0, 0.6, 0.38], [0.98, 0.55, 0.3], [0.12, 0.6, 0.5], [0.6, 0.45, 0.28], [0.08, 0.15, 0.72]];
export const dyed = (weights = [3, 3, 2, 2, 1, 1, 1, 1, 2]) => {
  const tot = weights.reduce((a, b) => a + b, 0);
  return (i, r) => {
    let k = r() * tot;
    let j = 0;
    while (k > weights[j]) k -= weights[j++];
    const [h, s, l] = DYES[Math.min(j, DYES.length - 1)];
    return new THREE.Color().setHSL(h + (r() - 0.5) * 0.03, s * (0.8 + r() * 0.4), l * (0.85 + r() * 0.3));
  };
};

// Planted terrace top: dark earth with rows of green.
export function cropTex(seed = 61) {
  return canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#5a4a34";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `rgba(${60 + r() * 50},${45 + r() * 35},${25 + r() * 20},${r() * 0.4})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 3) {
        g.fillStyle = `hsla(${80 + r() * 25}, ${35 + r() * 20}%, ${22 + r() * 14}%, ${0.6 + r() * 0.4})`;
        g.beginPath();
        g.arc(x, y + 6 + (r() - 0.5) * 4, 2 + r() * 3, 0, 7);
        g.fill();
      }
    }
  });
}

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
