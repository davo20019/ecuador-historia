// Shared pieces for chapter 3's newer scenes (rescate, Tumbes, Alvarado): textures with variation,
// metal materials with an environment map, people and animals as Crowd parts, and text labels.
// Sizes are in meters; figures are built around the feet, forward = +z (see figures.js).
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { canvasTexture, rng, billboard } from "@scenes/engine";
import { at, cyl, sph, cap, merge, clothTexture } from "@scenes/figures";

// ---- Textures ---------------------------------------------------------------

// Grainy surface: a base color, many small strokes from a palette, optional larger blotches.
export function grainTex({ w = 256, h = 256, base, palette, count = 4000, size = [1, 3], blotches = 0, blotch = [10, 40], alpha = [0.1, 0.5], seed = 1, repeat = [1, 1], streak = 0 } = {}) {
  return canvasTexture(w, h, (g) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < blotches; i++) {
      g.fillStyle = palette[(r() * palette.length) | 0];
      g.globalAlpha = 0.12 + r() * 0.2;
      g.beginPath();
      g.ellipse(r() * w, r() * h, blotch[0] + r() * (blotch[1] - blotch[0]), (blotch[0] + r() * (blotch[1] - blotch[0])) * 0.6, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < count; i++) {
      g.fillStyle = palette[(r() * palette.length) | 0];
      g.globalAlpha = alpha[0] + r() * (alpha[1] - alpha[0]);
      const s = size[0] + r() * (size[1] - size[0]);
      g.fillRect(r() * w, r() * h, s * (1 + streak * 3), s);
    }
    g.globalAlpha = 1;
  }, { repeat });
}

// A rougher/smoother map in grey (non-color data) to break up specular highlights.
export function roughTex(seed = 3, lo = 120, hi = 230) {
  return canvasTexture(128, 128, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = `rgb(${hi},${hi},${hi})`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      const v = (lo + r() * (hi - lo)) | 0;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 4);
    }
  }, { srgb: false });
}

// Inca-style coursed stone (for walls seen up close).
export const ashlarTex = (seed = 4, tone = [30, 12, 44]) =>
  canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#4c443b";
    g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const rowH = 26 + r() * 22;
      let x = -r() * 40;
      while (x < w) {
        const bw = 36 + r() * 60;
        const l = tone[2] + r() * 14;
        g.fillStyle = `hsl(${tone[0] + r() * 10}, ${tone[1] + r() * 6}%, ${l}%)`;
        g.beginPath();
        g.roundRect(x + 2, y + 2, bw - 4, rowH - 4, 7);
        g.fill();
        // Weathering on each block.
        for (let k = 0; k < 18; k++) {
          g.fillStyle = `rgba(${r() < 0.5 ? "30,25,20" : "220,210,190"},${r() * 0.12})`;
          g.fillRect(x + r() * bw, y + r() * rowH, 2 + r() * 6, 1 + r() * 3);
        }
        x += bw;
      }
      y += rowH;
    }
  });

// Sun-dried adobe/tapia, optionally scorched from below (burned towns).
export const adobeTex = (seed = 5, { soot = 0, base = "#a88a66" } = {}) =>
  canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${70 + r() * 80},${50 + r() * 50},${25 + r() * 35},${r() * 0.18})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 5, 1 + r() * 3);
    }
    // Courses of tapia (rammed earth) every ~0.8 m: faint horizontal joints.
    g.strokeStyle = "rgba(60,40,25,0.18)";
    for (let y = 40; y < h; y += 64 + r() * 6) {
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y + (r() - 0.5) * 6);
      g.stroke();
    }
    // Rain streaks.
    for (let i = 0; i < 140; i++) {
      g.fillStyle = `rgba(80,60,40,${r() * 0.1})`;
      g.fillRect(r() * w, r() * h * 0.3, 1 + r() * 2, 20 + r() * 90);
    }
    if (soot) {
      for (let i = 0; i < 26; i++) {
        const x = r() * w;
        const grad = g.createRadialGradient(x, 0, 0, x, 0, 60 + r() * 140);
        grad.addColorStop(0, `rgba(18,14,10,${0.6 * soot})`);
        grad.addColorStop(1, "rgba(18,14,10,0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      }
    }
  });

// ---- Metals -----------------------------------------------------------------

const envCache = new WeakMap();
// A small studio environment map so metal reflects something (otherwise gold renders near black).
// Built once per site with that site's renderer, inside MapLibre's GL context.
export function envFor(site) {
  if (envCache.has(site)) return envCache.get(site);
  const pmrem = new THREE.PMREMGenerator(site.renderer);
  const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  site.renderer.resetState();
  const gl = site.renderer.getContext();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  site.map.painter?.context?.setDirty?.();
  envCache.set(site, tex);
  return tex;
}

export function goldMaterial(site, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 1,
    roughness: 0.38,
    roughnessMap: roughTex(11, 90, 200),
    envMap: envFor(site),
    envMapIntensity: 0.4,
    ...opts,
  });
}
// Per-instance gold tones: from pale (more silver in the alloy) to deep red gold.
export const goldTint = (i, r) => new THREE.Color().setHSL(0.09 + r() * 0.03, 0.85 + r() * 0.15, 0.36 + r() * 0.1);
export const silverTint = (i, r) => new THREE.Color().setHSL(0.58, 0.04 + r() * 0.04, 0.72 + r() * 0.12);

// ---- Labels -----------------------------------------------------------------

// A camera-facing text label (call faceCamera on its parent). `h` is the height in meters.
export function textLabel(text, { h = 1, color = "#fff", bg = "rgba(11,37,69,0.78)", font = 600 } = {}) {
  const pad = 18;
  const fs = 56;
  const c = document.createElement("canvas").getContext("2d");
  c.font = `${font} ${fs}px -apple-system, Segoe UI, sans-serif`;
  const tw = Math.ceil(c.measureText(text).width) + pad * 2;
  const th = fs + pad * 1.4;
  const tex = canvasTexture(tw, th, (g, w, hh) => {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(0, 0, w, hh, 14);
    g.fill();
    g.font = `${font} ${fs}px -apple-system, Segoe UI, sans-serif`;
    g.fillStyle = color;
    g.textBaseline = "middle";
    g.fillText(text, pad, hh / 2 + 2);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const m = billboard(tex, { depthTest: false });
  m.renderOrder = 10;
  m.scale.set((h * tw) / th, h, 1);
  return m;
}

// ---- People -------------------------------------------------------------------

const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });

// Andean or Mesoamerican man in a knee-length tunic. Options:
//   tunic: texture; load: "bundle" | "gold" | "silver" | null; cloak: true adds a mantle;
//   pose: "walk" (arms down) | "carry" (hands up at the tumpline/chest straps).
export function andean(site, { tunic = clothTexture(), load = null, cloak = false, pose = "walk", hair = 0x15110e } = {}) {
  const carry = pose === "carry";
  const parts = [
    {
      geo: merge([at(cyl(0.19, 0.27, 0.82, 7), 0, 0.96, 0), at(cyl(0.1, 0.19, 0.08, 7), 0, 1.41, 0)]),
      mat: mat({ map: tunic, roughness: 0.95 }),
      tint: true,
    },
    {
      geo: merge([
        at(cyl(0.05, 0.055, 0.58), -0.08, 0.29, 0),
        at(cyl(0.05, 0.055, 0.58), 0.08, 0.29, 0),
        carry ? at(cyl(0.04, 0.045, 0.5), -0.2, 1.25, 0.12, -0.9, 0, 0.35) : at(cyl(0.04, 0.045, 0.58), -0.25, 1.06, 0, 0, 0, 0.12),
        carry ? at(cyl(0.04, 0.045, 0.5), 0.2, 1.25, 0.12, -0.9, 0, -0.35) : at(cyl(0.04, 0.045, 0.58), 0.25, 1.06, 0, 0, 0, -0.12),
        at(cyl(0.045, 0.05, 0.08), 0, 1.47, 0),
        // Head tipped slightly forward under a load.
        at(sph(0.1), 0, 1.56, load ? 0.04 : 0.005, 0, 0, 0, 1, 1.15, 1),
      ]),
      mat: mat({ color: 0xffffff, roughness: 0.65 }),
      skin: true,
    },
    { geo: merge([at(cap(0.106), 0, 1.585, load ? 0.035 : -0.005)]), mat: mat({ color: hair }) },
  ];
  if (cloak)
    parts.push({
      // Mantle over the shoulders, down to the thighs.
      geo: merge([at(cyl(0.2, 0.36, 0.7, 7), 0, 1.12, -0.02)]),
      mat: mat({ map: clothTexture(), roughness: 1 }),
      tint2: true,
    });
  if (load) {
    // Carrying cloth (q'ipi) on the back, held by straps; contents show at the top.
    parts.push({
      geo: merge([at(sph(0.26, 8, 6), 0, 1.18, -0.3, 0, 0, 0, 1, 1.25, 0.75), at(cyl(0.012, 0.012, 0.5, 4), -0.13, 1.35, -0.08, 0.5, 0, 0), at(cyl(0.012, 0.012, 0.5, 4), 0.13, 1.35, -0.08, 0.5, 0, 0)]),
      mat: mat({ map: grainTex({ base: "#9c8a6a", palette: ["#6d5a3e", "#b9a67f", "#7a2f22", "#2f4a6a"], count: 1500, size: [2, 6], seed: 41 }) }),
      tint2: !cloak,
    });
    if (load === "gold" || load === "silver") {
      const lathe = new THREE.LatheGeometry(jarProfile(0.13, 0.34), 9);
      parts.push({
        geo: merge([at(lathe, 0.02, 1.33, -0.32, 0.25), at(cyl(0.17, 0.17, 0.012, 10), -0.1, 1.42, -0.24, 1.2, 0.3, 0)]),
        mat: goldMaterial(site, load === "silver" ? { roughness: 0.25 } : {}),
        tint: false,
        metal: load,
      });
      parts[parts.length - 1].mat.color.set(load === "silver" ? 0xd9dde2 : 0xe7b545);
    }
  }
  return parts;
}

// Spaniard on foot. cape: wool cloak (cold); helmet: steel cabasset; skin tone fixed.
export function spaniard({ cape = false, helmet = true } = {}) {
  const parts = [
    {
      geo: merge([at(cyl(0.18, 0.2, 0.52, 7), 0, 1.17, 0), at(cyl(0.2, 0.17, 0.3, 7), 0, 0.82, 0),
        at(cyl(0.045, 0.05, 0.56), -0.24, 1.08, 0, 0, 0, 0.12), at(cyl(0.045, 0.05, 0.56), 0.24, 1.08, 0, 0, 0, -0.12)]),
      mat: mat({ map: clothTexture(), roughness: 0.85 }),
      tint: true,
    },
    {
      geo: merge([at(cyl(0.055, 0.06, 0.68), -0.08, 0.34, 0), at(cyl(0.055, 0.06, 0.68), 0.08, 0.34, 0)]),
      mat: mat({ color: 0x2a2018, roughness: 0.8 }),
    },
    {
      geo: merge([at(cyl(0.045, 0.05, 0.08), 0, 1.47, 0), at(sph(0.1), 0, 1.56, 0, 0, 0, 0, 1, 1.15, 1)]),
      mat: mat({ color: 0xc08f70, roughness: 0.7 }),
      skin: false,
    },
    {
      // Beard.
      geo: merge([at(sph(0.07, 6, 4), 0, 1.49, 0.06, 0, 0, 0, 1, 1, 0.7)]),
      mat: mat({ color: 0x2b2019 }),
    },
  ];
  if (helmet)
    parts.push({
      geo: merge([at(cap(0.125), 0, 1.6, 0, 0, 0, 0, 1, 1.25, 1.05), at(cyl(0.2, 0.2, 0.015, 12), 0, 1.6, 0), at(new THREE.BoxGeometry(0.03, 0.9, 0.03), -0.22, 0.55, -0.05, 0.25, 0, 0)]),
      mat: mat({ color: 0xb8bcc2, metalness: 0.8, roughness: 0.4 }),
    });
  else
    parts.push({ geo: merge([at(cap(0.105), 0, 1.6, 0)]), mat: mat({ color: 0x2b2019 }) });
  if (cape)
    parts.push({
      geo: merge([at(cyl(0.2, 0.42, 1.05, 7), 0, 1.0, -0.03), at(cap(0.14), 0, 1.58, -0.02, 0, 0, 0, 1, 1.3, 1)]),
      mat: mat({ map: clothTexture(), roughness: 1 }),
      tint2: true,
    });
  return parts;
}

// Horse (about 1.45 m at the withers), optionally with a rider, or lying on its side.
export function horse({ rider = false, lying = false, saddle = true } = {}) {
  const legs = [[-0.17, 0.5], [0.17, 0.5], [-0.17, -0.52], [0.17, -0.52]];
  let body = merge([
    at(sph(0.5, 8, 6), 0, 1.13, 0, 0, 0, 0, 0.62, 0.72, 1.55),
    at(cyl(0.14, 0.2, 0.75, 7), 0, 1.5, 0.72, -0.7, 0, 0),
    at(new THREE.BoxGeometry(0.2, 0.24, 0.58), 0, 1.72, 1.05, 0.65, 0, 0),
    ...legs.map(([x, z]) => at(cyl(0.05, 0.06, 0.95), x, 0.48, z)),
  ]);
  let dark = merge([
    at(new THREE.BoxGeometry(0.05, 0.12, 0.6), 0, 1.66, 0.68, -0.7, 0, 0),
    at(cyl(0.05, 0.09, 0.7), 0, 0.95, -0.82, 0.35, 0, 0),
    ...legs.map(([x, z]) => at(cyl(0.065, 0.065, 0.08), x, 0.04, z)),
  ]);
  let tack = saddle ? merge([at(cyl(0.33, 0.33, 0.5, 8), 0, 1.5, -0.05, Math.PI / 2, 0, 0, 1, 1, 0.35), at(new THREE.BoxGeometry(0.7, 0.04, 0.5), 0, 1.38, -0.05)]) : null;
  if (lying) {
    // Rolled onto its side, legs out; the body rests on the ground.
    const m = new THREE.Matrix4().makeRotationZ(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(1.13, 0.3, 0));
    body = body.applyMatrix4(m);
    dark = dark.applyMatrix4(m);
    tack = tack?.applyMatrix4(m);
  }
  const coat = grainTex({ base: "#ffffff", palette: ["#d8d0c8", "#bfb6aa", "#ffffff"], count: 1500, size: [1, 2], seed: 17, streak: 1 });
  const parts = [
    { geo: body, mat: mat({ map: coat, roughness: 0.6 }), tint: true },
    { geo: dark, mat: mat({ color: 0x14100c, roughness: 0.8 }) },
  ];
  if (tack) parts.push({ geo: tack, mat: mat({ color: 0x4a2e1a, roughness: 0.7 }) });
  if (rider && !lying) {
    parts.push(
      {
        geo: merge([
          at(cyl(0.17, 0.19, 0.55, 7), 0, 1.88, -0.05, 0.25, 0, 0),
          at(cyl(0.06, 0.06, 0.6), -0.26, 1.42, 0.05, 0.3, 0, 0.25),
          at(cyl(0.06, 0.06, 0.6), 0.26, 1.42, 0.05, 0.3, 0, -0.25),
          // Cloak over the rider, hunched against the cold.
          at(cyl(0.22, 0.38, 0.7, 7), 0, 1.86, -0.1, 0.25, 0, 0),
        ]),
        mat: mat({ map: clothTexture(), roughness: 0.95 }),
        tint2: true,
      },
      { geo: merge([at(sph(0.1), 0, 2.22, 0.05, 0, 0, 0, 1, 1.15, 1)]), mat: mat({ color: 0xc08f70, roughness: 0.7 }) },
      { geo: merge([at(cap(0.125), 0, 2.27, 0.05, 0, 0, 0, 1, 1.25, 1.05), at(cyl(0.2, 0.2, 0.015, 12), 0, 2.27, 0.05)]), mat: mat({ color: 0xb0b4ba, metalness: 0.8, roughness: 0.45 }) },
    );
  }
  return parts;
}

// Coat colors of the period's horses: bays, chestnuts, dark and greys.
export const coatTint = (i, r) => new THREE.Color().setHSL(0.06 + r() * 0.02, 0.35 + r() * 0.25, [0.12, 0.2, 0.26, 0.32, 0.55, 0.7][(r() * 6) | 0]);
export const doubletTint = (i, r) => new THREE.Color().setHSL(0.05 + r() * 0.08, 0.15 + r() * 0.3, 0.16 + r() * 0.2);

// Vessel profiles for LatheGeometry: a jar (aríbalo-like) of radius R and height H.
export function jarProfile(R, H) {
  const p = [];
  const pts = [[0, 0], [0.45, 0.02], [0.8, 0.15], [1, 0.42], [0.85, 0.7], [0.4, 0.86], [0.32, 0.95], [0.42, 1]];
  for (const [x, y] of pts) p.push(new THREE.Vector2(x * R, y * H));
  return p;
}
export function cupProfile(R, H) {
  return [[0, 0], [0.7, 0], [0.72, 0.05], [0.85, 0.6], [1, 1], [0.95, 1]].map(([x, y]) => new THREE.Vector2(x * R, y * H));
}
export function potProfile(R, H) {
  return [[0, 0], [0.6, 0.03], [0.95, 0.3], [1, 0.55], [0.85, 0.85], [0.75, 0.95], [0.8, 1]].map(([x, y]) => new THREE.Vector2(x * R, y * H));
}

// A llama figure (Xerez describes gold "sheep" and shepherds); ~0.35 m long.
export function llamaGeo(s = 1) {
  return merge([
    at(new THREE.CapsuleGeometry(0.06, 0.18, 3, 6), 0, 0.17, 0, Math.PI / 2, 0, 0),
    at(cyl(0.025, 0.03, 0.18, 5), 0, 0.3, 0.12, 0.2, 0, 0),
    at(new THREE.BoxGeometry(0.04, 0.05, 0.08), 0, 0.4, 0.15),
    ...[[-0.04, 0.1], [0.04, 0.1], [-0.04, -0.1], [0.04, -0.1]].map(([x, z]) => at(cyl(0.012, 0.012, 0.13, 4), x, 0.065, z)),
  ]).scale(s, s, s);
}
// A standing human figure (shepherd), ~0.3 m.
export function idolGeo(s = 1) {
  return merge([at(cyl(0.035, 0.05, 0.2, 6), 0, 0.1, 0), at(sph(0.035, 6, 5), 0, 0.24, 0), at(cyl(0.012, 0.012, 0.12, 4), 0.05, 0.14, 0, 0, 0, 0.3), at(cyl(0.012, 0.012, 0.12, 4), -0.05, 0.14, 0, 0, 0, -0.3)]).scale(s, s, s);
}

// Re-run `drape` a few times after each camera move that ends near the site. keepDraped stops once
// every sample is available, but finer terrain tiles keep arriving after that, and on steep ground
// the coarse first pass leaves the real terrain poking through.
export function redrape(site, drape, minZoom = 14) {
  site.map.on("moveend", () => {
    for (const ms of [1200, 3500, 8000])
      setTimeout(() => {
        const c = site.map.getCenter();
        const near = Math.abs(c.lng - site.lngLat[0]) < 0.03 && Math.abs(c.lat - site.lngLat[1]) < 0.03;
        if (near && site.altitude != null && site.map.getZoom() > minZoom) drape();
      }, ms);
  });
}
