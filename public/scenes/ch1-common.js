// Shared pieces for chapter 1 (pre-Inca peoples): textures, people, plants, water, small fires.
// Everything here is generic. What each scene shows, and how sure we are of it, is in that scene's
// file and in /capitulo-1/fuentes.html.
import * as THREE from "three";
import { canvasTexture, rng, billboard, faceCamera } from "@scenes/engine";
import { at, cyl, sph, cap, merge } from "@scenes/figures";

export { at, cyl, sph, cap, merge };

// Ground height for figures and props: the period ground is draped 1.2 m above the terrain.
export const ground3 = (site) => (x, z) => (site.groundAt(x, z) ?? 0) + 1.2;

// Build a scene only the first time it is on screen: five scenes built at load are too much GPU
// memory for some machines.
export const lazy = (build) => (site) => {
  let built = false;
  site.onUpdate(() => {
    if (built) return;
    built = true;
    build(site);
  });
};

// Drape and seat everything now, again whenever the origin altitude changes, and retry every
// 1.5 s until all terrain samples were available.
export function keepSeated(site, drape) {
  let done = false;
  let t = 0;
  site.onAltitude = () => (done = drape());
  site.onUpdate((dt) => {
    t += dt;
    if (!done && t > 1.5) {
      t = 0;
      done = drape();
    }
  });
  done = drape();
}

// Replace site.groundAt with a smoothed height grid (plus `lift` meters). For places where the
// elevation model is noisy (forest canopy), so the draped ground stays above the raw terrain.
// Returns rebuild(), which returns true once every sample was available.
export function smoothGround(site, size, { cell = 20, radius = 2, lift = 0 } = {}) {
  const raw = site.groundAt.bind(site);
  const n = Math.round(size / cell) + 1;
  const half = (n - 1) * cell / 2;
  let grid = null;
  site.groundAt = (x, z) => {
    if (!grid) return raw(x, z);
    const fx = (x + half) / cell;
    const fz = (z + half) / cell;
    if (fx < 0 || fz < 0 || fx > n - 1 || fz > n - 1) return raw(x, z);
    const i = Math.min(n - 2, Math.floor(fx));
    const j = Math.min(n - 2, Math.floor(fz));
    const u = fx - i;
    const v = fz - j;
    const g = (a, b) => grid[b * n + a];
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v + lift;
  };
  return () => {
    const h = new Float32Array(n * n);
    let ok = true;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const y = raw(i * cell - half, j * cell - half);
        if (y == null) ok = false;
        h[j * n + i] = y ?? 0;
      }
    const out = new Float32Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        let sum = 0;
        let c = 0;
        for (let b = -radius; b <= radius; b++)
          for (let a = -radius; a <= radius; a++) {
            const ii = i + a;
            const jj = j + b;
            if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
            sum += h[jj * n + ii];
            c++;
          }
        out[j * n + i] = sum / c;
      }
    grid = out;
    return ok;
  };
}

// Lowest ground under a set of local points (for seating buildings on slopes).
export function lowest(site, pts) {
  let y = Infinity;
  let ok = true;
  for (const [x, z] of pts) {
    const g = site.groundAt(x, z);
    if (g == null) ok = false;
    else y = Math.min(y, g);
  }
  return { y: y === Infinity ? 0 : y, ok };
}

// A canvas painted in local meters: P(x, z) -> pixel, S(m) -> pixels.
export function paintGround(size, seed, draw, px = 2048) {
  return canvasTexture(px, px, (g, w, h) => {
    const r = rng(seed);
    const P = (x, z) => [w / 2 + (x / size) * w, h / 2 + (z / size) * h];
    const S = (m) => (m / size) * w;
    draw(g, P, S, r, w, h);
  });
}

// Natural variation over the whole canvas: a few octaves of smooth value noise in the palette
// colors (no hard-edged blobs), then fine grit. No canvas filters: blur on big canvases can stall
// the GPU.
export function mottle(g, w, h, r, base, palette, n = 2600, big = 60) {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  for (const [cells, alpha] of [[12, 0.5], [40, 0.35], [140, 0.25], [420, 0.18]]) {
    const c = document.createElement("canvas");
    c.width = c.height = cells;
    const cg = c.getContext("2d");
    for (let y = 0; y < cells; y++)
      for (let x = 0; x < cells; x++) {
        cg.globalAlpha = r();
        cg.fillStyle = palette[(r() * palette.length) | 0];
        cg.fillRect(x, y, 1, 1);
      }
    g.globalAlpha = alpha;
    g.drawImage(c, 0, 0, w, h);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < n * 18; i++) {
    g.fillStyle = `rgba(${(r() * 60) | 0},${(r() * 50) | 0},${(r() * 30) | 0},${r() * 0.12})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

// An irregular field: a jittered quadrilateral with furrows, drawn at partial opacity.
export function field(g, P, S, r, cx, cz, fw, fd, ang, color, furrow = 1.6) {
  g.save();
  g.translate(...P(cx, cz));
  g.rotate(ang);
  const j = () => (r() - 0.5) * S(Math.min(fw, fd) * 0.18);
  const pts = [[-S(fw) / 2 + j(), -S(fd) / 2 + j()], [S(fw) / 2 + j(), -S(fd) / 2 + j()], [S(fw) / 2 + j(), S(fd) / 2 + j()], [-S(fw) / 2 + j(), S(fd) / 2 + j()]];
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.globalAlpha = 0.55;
  g.fillStyle = color;
  g.fill();
  g.clip();
  g.globalAlpha = 0.18;
  for (let y = -S(fd); y < S(fd); y += Math.max(1, S(furrow))) {
    g.fillStyle = "#3b2c1a";
    g.fillRect(-S(fw), y, S(fw) * 2, Math.max(0.6, S(furrow) * 0.35));
  }
  g.restore();
}

// A soft round patch (radial gradient) on a ground canvas.
export function softSpot(g, [x, y], rx, ry, color, alpha = 0.6) {
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  const hx = new THREE.Color(color).getHex();
  const rgb = `${(hx >> 16) & 255},${(hx >> 8) & 255},${hx & 255}`;
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.55, `rgba(${rgb},1)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.fillRect(-rx, -rx, rx * 2, rx * 2);
  g.restore();
}

// A small high-resolution ground patch draped over the main one, for close-up views. Its texture
// is the matching piece of the main ground canvas, upscaled, with fine detail drawn on top, so it
// blends in. `base` is the main ground texture and `baseSize` its size in meters.
export function detailPatch(site, cx, cz, size, { base, baseSize, overlay, seed = 1, segments = 70, lift = 1.3 }) {
  const map = canvasTexture(1024, 1024, (g, w, h) => {
    const src = base.image;
    const k = src.width / baseSize;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(src, (cx - size / 2 + baseSize / 2) * k, (cz - size / 2 + baseSize / 2) * k, size * k, size * k, 0, 0, w, h);
    overlay?.(g, w, h, rng(seed));
  });
  const geo = new THREE.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2).translate(cx, 0, cz);
  const alpha = canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.49);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });
  // Drawn after the main ground and without writing depth, so its transparent edge never hides it.
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, alphaMap: alpha, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  site.root.add(mesh);
  return {
    mesh,
    drape() {
      const pos = geo.attributes.position;
      let ok = true;
      for (let i = 0; i < pos.count; i++) {
        const y = site.groundAt(pos.getX(i), pos.getZ(i));
        if (y == null) ok = false;
        pos.setY(i, (y ?? 0) + lift);
      }
      pos.needsUpdate = true;
      // Smooth, upward normals so the lighting matches the coarser main ground.
      const nor = geo.attributes.normal;
      for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0);
      nor.needsUpdate = true;
      return ok;
    },
  };
}

// Fine ground detail drawn over an upscaled piece of the main ground: worn patches, grit, pebbles.
export const closeDetail = (palette, extra) => (g, w, h, r) => {
  for (let i = 0; i < 500; i++) {
    g.fillStyle = palette[(r() * palette.length) | 0];
    g.globalAlpha = 0.04 + r() * 0.08;
    g.beginPath();
    g.ellipse(r() * w, r() * h, 8 + r() * 40, 5 + r() * 25, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 26000; i++) {
    const l = r() < 0.8;
    g.fillStyle = `rgba(${l ? 40 : 200},${l ? 30 : 185},${l ? 20 : 155},${l ? 0.06 + r() * 0.16 : 0.05 + r() * 0.1})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `hsla(${25 + r() * 20}, ${8 + r() * 12}%, ${28 + r() * 30}%, ${0.4 + r() * 0.4})`;
    g.beginPath();
    g.ellipse(r() * w, r() * h, 0.8 + r() * 2.5, 0.6 + r() * 1.8, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  extra?.(g, w, h, r);
};

// A soft-edged filled shape on a ground canvas.
export function blob(g, pts, color, blur = 0) {
  g.save();
  void blur; // no canvas filters (see mottle)
  g.fillStyle = color;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  g.restore();
}

// ---- Material textures ----------------------------------------------------

// Packed earth with grit and small stones.
export const earthTex = (base = "#9a8467", seed = 3, repeat = [1, 1]) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      const l = r();
      g.fillStyle = `rgba(${l < 0.5 ? 40 : 230},${l < 0.5 ? 30 : 210},${l < 0.5 ? 20 : 170},${r() * 0.14})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `hsla(30, 12%, ${35 + r() * 30}%, 0.7)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat });

// Thatch: overlapping straw strands, darker in the gaps.
export const thatchTex = (seed = 9, hue = 40, light = 48, repeat = [1, 1]) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = `hsl(${hue}, 30%, ${light - 18}%)`;
    g.fillRect(0, 0, w, h);
    for (let row = 0; row < h; row += 22) {
      for (let i = 0; i < 520; i++) {
        const x = r() * w;
        const y = row + r() * 6;
        g.strokeStyle = `hsla(${hue - 6 + r() * 14}, ${22 + r() * 28}%, ${light - 20 + r() * 34}%, 0.8)`;
        g.lineWidth = 0.6 + r() * 1.2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.5) * 4, y + 18 + r() * 12);
        g.stroke();
      }
      g.fillStyle = "rgba(20,14,6,0.18)";
      g.fillRect(0, row + 20, w, 3);
    }
  }, { repeat });

// Wattle and daub (bahareque): clay over canes, with cracks, patches and a few cane ends showing.
export const daubTex = (seed = 5, base = "#a8916f", repeat = [1, 1]) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `hsla(${26 + r() * 10}, ${18 + r() * 14}%, ${38 + r() * 22}%, ${0.15 + r() * 0.25})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 6 + r() * 26, 4 + r() * 14, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // Canes behind the clay, faintly vertical.
    for (let x = 0; x < w; x += 9 + r() * 5) {
      g.fillStyle = `rgba(60,45,25,${0.05 + r() * 0.07})`;
      g.fillRect(x, 0, 3, h);
    }
    g.strokeStyle = "rgba(50,35,20,0.35)";
    for (let i = 0; i < 40; i++) {
      let x = r() * w;
      let y = r() * h;
      g.lineWidth = 0.5 + r();
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) g.lineTo((x += (r() - 0.5) * 16), (y += r() * 10));
      g.stroke();
    }
    // Splash and soil at the foot of the wall.
    const grad = g.createLinearGradient(0, h * 0.75, 0, h);
    grad.addColorStop(0, "rgba(70,50,30,0)");
    grad.addColorStop(1, "rgba(70,50,30,0.45)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { repeat });

// Wood grain, for posts, poles and logs.
export const woodTex = (seed = 4, base = "#8a6a45", repeat = [1, 1]) =>
  canvasTexture(128, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      g.strokeStyle = `rgba(${40 + r() * 40},${25 + r() * 30},${10 + r() * 15},${0.15 + r() * 0.3})`;
      g.lineWidth = 0.5 + r() * 1.5;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * 0.05 + i) * 2 + (r() - 0.5), y);
      g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = "rgba(40,25,12,0.4)";
      g.beginPath();
      g.ellipse(r() * w, r() * h, 2 + r() * 3, 4 + r() * 5, 0, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat });

// Wall of split cane or poles, tied with horizontal bands.
export const caneTex = (seed = 13, base = "#9a7f55", repeat = [1, 1]) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#3a2c1c";
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 7 + r() * 3) {
      const c = new THREE.Color(base).offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.1, (r() - 0.5) * 0.12);
      g.fillStyle = `#${c.getHexString()}`;
      g.fillRect(x, 0, 6, h);
      g.fillStyle = "rgba(255,255,255,0.12)";
      g.fillRect(x + 1, 0, 1.5, h);
      for (let y = 0; y < h; y += 30 + r() * 30) {
        g.fillStyle = "rgba(40,30,15,0.35)";
        g.fillRect(x, y, 6, 2);
      }
    }
    for (const y of [h * 0.25, h * 0.7]) {
      g.fillStyle = "rgba(70,50,28,0.9)";
      g.fillRect(0, y, w, 5);
    }
  }, { repeat });

// Dry-laid fieldstone wall (pirca) in mud mortar.
export const fieldstoneTex = (seed = 6, hue = 30, repeat = [1, 1]) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#5d5144";
    g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const rowH = 14 + r() * 14;
      let x = -r() * 20;
      while (x < w) {
        const bw = 16 + r() * 30;
        g.fillStyle = `hsl(${hue + r() * 14}, ${6 + r() * 10}%, ${34 + r() * 24}%)`;
        g.beginPath();
        g.ellipse(x + bw / 2, y + rowH / 2, bw / 2 - 1.5, rowH / 2 - 1.5, (r() - 0.5) * 0.3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.08)";
        g.beginPath();
        g.ellipse(x + bw / 2 - 2, y + rowH / 2 - 2, bw / 3, rowH / 4, 0, 0, Math.PI * 2);
        g.fill();
        x += bw;
      }
      y += rowH - 2;
    }
  }, { repeat });

// Earthen pyramid face: cut cangahua blocks, weathered, with grass in the joints.
export const cangahuaTex = (seed = 8, repeat = [1, 1]) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#8d7a5c";
    g.fillRect(0, 0, w, h);
    const rowH = 21;
    for (let y = 0, row = 0; y < h; y += rowH, row++) {
      for (let x = row % 2 ? -18 : 0; x < w; x += 36) {
        g.fillStyle = `hsl(${34 + r() * 8}, ${18 + r() * 10}%, ${44 + r() * 14}%)`;
        g.fillRect(x + 1.5, y + 1.5, 33, rowH - 3);
        g.fillStyle = "rgba(60,45,30,0.15)";
        g.fillRect(x + 1.5, y + rowH - 6, 33, 4);
      }
    }
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `hsla(${70 + r() * 30}, ${25 + r() * 20}%, ${28 + r() * 16}%, ${0.3 + r() * 0.5})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 2 + r() * 10, 1 + r() * 4, 0, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat });

// Grass turf: blades over soil.
export const grassTex = (seed = 12, hue = 75, light = 36, repeat = [1, 1]) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = `hsl(${hue - 30}, 25%, ${light - 12}%)`;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 7000; i++) {
      const x = r() * w;
      const y = r() * h;
      g.strokeStyle = `hsla(${hue - 15 + r() * 30}, ${25 + r() * 30}%, ${light - 10 + r() * 26}%, 0.8)`;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 5, y - 4 - r() * 7);
      g.stroke();
    }
  }, { repeat });

// Leaves for tree crowns: clustered, light on top-left, white so instance colors tint it.
export const leafTex = (seed = 14) =>
  canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#9a9a9a";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const l = 45 + r() * 55;
      g.fillStyle = `hsl(0, 0%, ${l}%)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 2 + r() * 5, 1 + r() * 3, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = "rgba(90,90,90,0.3)";
      g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3);
    }
  });

// Woven cloth, white so the instance tint sets the color; optional bands.
export const weaveTex = (seed = 7, bands = 0) =>
  canvasTexture(128, 128, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = "#f2efe8";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.04})`;
      g.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 2) {
      g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.03})`;
      g.fillRect(x, 0, 1, h);
    }
    for (let k = 0; k < bands; k++) {
      const y = (h * (k + 1)) / (bands + 1);
      g.fillStyle = "rgba(90,30,20,0.55)";
      g.fillRect(0, y - 3, w, 4);
      g.fillStyle = "rgba(20,20,40,0.45)";
      g.fillRect(0, y + 3, w, 2);
    }
    g.fillStyle = "rgba(0,0,0,0.16)";
    g.fillRect(0, h * 0.95, w, h * 0.05);
  });

// Fired clay, for pots.
export const clayTex = (seed = 15, base = "#9a5a38") =>
  canvasTexture(128, 128, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? 30 : 200},${r() < 0.5 ? 15 : 140},${r() < 0.5 ? 5 : 100},${r() * 0.15})`;
      g.fillRect(r() * w, r() * h, 2, 2);
    }
    // Fire clouds.
    for (let i = 0; i < 6; i++) {
      g.fillStyle = "rgba(20,12,8,0.25)";
      g.beginPath();
      g.ellipse(r() * w, r() * h, 10 + r() * 20, 6 + r() * 12, 0, 0, Math.PI * 2);
      g.fill();
    }
  });

// ---- Water ------------------------------------------------------------------

// Tileable normal map of small wind waves.
export const waveNormals = (seed = 2) => {
  const N = 256;
  const r = rng(seed);
  const waves = Array.from({ length: 14 }, () => ({
    kx: Math.round((r() - 0.5) * 16) || 1,
    ky: Math.round((r() - 0.5) * 16) || 2,
    a: 0.3 + r(),
    p: r() * Math.PI * 2,
  }));
  const hgt = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let v = 0;
      for (const q of waves) v += q.a * Math.sin(((q.kx * x + q.ky * y) / N) * Math.PI * 2 + q.p) / Math.hypot(q.kx, q.ky);
      hgt[y * N + x] = v;
    }
  return canvasTexture(N, N, (g) => {
    const img = g.createImageData(N, N);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const dx = hgt[y * N + ((x + 1) % N)] - hgt[y * N + ((x + N - 1) % N)];
        const dy = hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x];
        const nx = -dx * 1.4;
        const ny = -dy * 1.4;
        const l = Math.hypot(nx, ny, 1);
        const i = (y * N + x) * 4;
        img.data[i] = ((nx / l) * 0.5 + 0.5) * 255;
        img.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255;
        img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  }, { srgb: false });
};

const radialAlpha = (inner = 0.3) =>
  canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, w * inner, w / 2, h / 2, w * 0.5);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });

// A flat sheet of water at an absolute elevation (meters above sea level), fading at the edges.
// `alpha` may be a custom alpha map (white = water).
export function water(site, size, { level = 0, color = 0x2f5f6c, alpha, repeat = 60, speed = 0.01, opacity = 0.95 } = {}) {
  const normalMap = waveNormals();
  normalMap.repeat.set(repeat, repeat);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.22,
    metalness: 0.05,
    normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    alphaMap: alpha ?? radialAlpha(0.3),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = -1;
  site.root.add(mesh);
  let t = 0;
  site.onUpdate((dt) => {
    t += dt;
    normalMap.offset.set(t * speed, t * speed * 0.6);
    mesh.position.y = level - (site.altitude ?? 0);
  });
  return mesh;
}

// ---- People -----------------------------------------------------------------

// A person as Crowd parts, at a real height. Clothing and objects are options; the scene says why.
//   sex: "m" | "f"; h: height in meters
//   garment: "none" | "loin" | "skirt" | "tunic" | "mantle"
//   hair: "long" | "short" | "bun" | "tied"
//   extras: "pot" (on the head), "bundle", "basket", "paddle", "staff", "spear", "canari", "pectoral", "earspools"
export function personKind({ sex = "m", h = 1.6, garment = "loin", hair = "long", extras = [], cloth, bands = 0, seed = 1 } = {}) {
  const s = h / 1.66;
  const f = sex === "f";
  const sh = f ? 0.9 : 1; // shoulder width
  const scaleAll = (geo) => geo.scale(s, s, s);
  const skinParts = [
    at(cyl(0.05, 0.062, 0.8), -0.085, 0.4, 0),
    at(cyl(0.05, 0.062, 0.8), 0.085, 0.4, 0),
    at(cyl(0.04, 0.046, 0.62), -0.22 * sh, 1.07, 0.01, 0.06, 0, 0.1),
    at(cyl(0.04, 0.046, 0.62), 0.22 * sh, 1.07, 0.01, 0.06, 0, -0.1),
    at(cyl(0.048, 0.052, 0.1), 0, 1.45, 0),
    at(sph(0.1), 0, 1.555, 0.005, 0, 0, 0, 0.95, 1.15, 1),
    at(sph(0.024, 5, 4), 0, 1.54, 0.1),
  ];
  if (garment !== "tunic" && garment !== "mantle") {
    // Bare torso.
    skinParts.push(at(cyl(0.165 * sh, 0.14, 0.56, 8), 0, 1.13, 0, 0, 0, 0, 1, 1, 0.72));
    if (f) skinParts.push(at(sph(0.06, 6, 5), -0.065, 1.22, 0.07), at(sph(0.06, 6, 5), 0.065, 1.22, 0.07));
  }
  const parts = [
    {
      geo: scaleAll(merge(skinParts)),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 }),
      skin: true,
    },
  ];
  const clothMat = new THREE.MeshStandardMaterial({ map: cloth ?? weaveTex(seed, bands), roughness: 0.92 });
  const g = [];
  if (garment === "loin") g.push(at(cyl(0.15, 0.155, 0.12, 8), 0, 0.88, 0, 0, 0, 0, 1, 1, 0.8), at(new THREE.BoxGeometry(0.14, 0.3, 0.02), 0, 0.73, 0.11));
  if (garment === "skirt") g.push(at(cyl(0.15, 0.24, 0.52, 9), 0, 0.68, 0, 0, 0, 0, 1, 1, 0.82));
  if (garment === "none") g.push(at(cyl(0.15, 0.155, 0.06, 8), 0, 0.9, 0, 0, 0, 0, 1, 1, 0.8));
  if (garment === "tunic" || garment === "mantle")
    g.push(
      at(cyl(0.17 * sh, 0.25, 0.86, 9), 0, 1.0, 0, 0, 0, 0, 1, 1, 0.78),
      at(cyl(0.08, 0.17 * sh, 0.08, 9), 0, 1.45, 0, 0, 0, 0, 1, 1, 0.8),
    );
  if (garment === "mantle") g.push(at(cyl(0.2 * sh, 0.27, 0.7, 9, 1), 0, 1.1, -0.03, 0, 0, 0, 1.05, 1, 0.85));
  if (g.length) parts.push({ geo: scaleAll(merge(g)), mat: clothMat, tint: true });

  // Hair.
  const hairG = [at(cap(0.106), 0, 1.585, -0.01, -0.15, 0, 0, 1, 1.05, 1.05)];
  if (hair === "long") hairG.push(at(cyl(0.085, 0.06, 0.5, 6), 0, 1.36, -0.07, 0.08));
  if (hair === "bun") hairG.push(at(sph(0.075, 6, 5), 0, 1.68, -0.06, 0, 0, 0, 1.2, 0.8, 1));
  if (hair === "tied") hairG.push(at(cyl(0.03, 0.02, 0.35, 5), 0, 1.4, -0.11, 0.15));
  parts.push({ geo: scaleAll(merge(hairG)), mat: new THREE.MeshStandardMaterial({ color: 0x14100d, roughness: 0.75 }) });

  const add = (geoList, mat) => parts.push({ geo: scaleAll(merge(geoList)), mat });
  if (extras.includes("pot")) {
    // A jar carried on the head.
    add([at(sph(0.15, 8, 6), 0, 1.84, 0, 0, 0, 0, 1, 0.85, 1), at(cyl(0.07, 0.09, 0.08, 8), 0, 1.97, 0)], new THREE.MeshStandardMaterial({ map: clayTex(seed), roughness: 0.85 }));
  }
  if (extras.includes("bundle")) add([at(new THREE.BoxGeometry(0.38, 0.42, 0.24), 0, 1.18, -0.24)], new THREE.MeshStandardMaterial({ map: weaveTex(seed + 3, 2), color: 0xb59a74, roughness: 1 }));
  if (extras.includes("basket"))
    add([at(cyl(0.2, 0.15, 0.36, 9), 0, 1.15, -0.24)], new THREE.MeshStandardMaterial({ map: thatchTex(seed + 5, 38, 52), roughness: 1 }));
  if (extras.includes("paddle"))
    add(
      [at(cyl(0.018, 0.018, 1.7, 5), 0.24, 1.0, 0.18, 0.5, 0, 0.1), at(new THREE.BoxGeometry(0.14, 0.42, 0.02), 0.27, 0.3, -0.18, 0.5, 0, 0.1)],
      new THREE.MeshStandardMaterial({ map: woodTex(seed), roughness: 0.8 }),
    );
  if (extras.includes("staff")) add([at(cyl(0.018, 0.022, 1.8, 5), 0.27, 0.9, 0.12)], new THREE.MeshStandardMaterial({ map: woodTex(seed + 1), roughness: 0.85 }));
  if (extras.includes("spear")) add([at(cyl(0.014, 0.018, 2.3, 5), 0.27, 1.15, 0.1)], new THREE.MeshStandardMaterial({ map: woodTex(seed + 2, "#5d4228"), roughness: 0.85 }));
  if (extras.includes("canari"))
    // Cieza (1553): long hair and "a circular crown of wands, as fine as those of a sieve".
    add(
      [
        at(cyl(0.125, 0.125, 0.06, 10, 1), 0, 1.66, 0),
        ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => at(cyl(0.006, 0.006, 0.18, 3), Math.cos((k / 10) * Math.PI * 2) * 0.12, 1.75, Math.sin((k / 10) * Math.PI * 2) * 0.12)),
      ],
      new THREE.MeshStandardMaterial({ map: woodTex(seed + 4, "#6b4a2a"), roughness: 0.8 }),
    );
  if (extras.includes("pectoral") || extras.includes("earspools"))
    add(
      [
        ...(extras.includes("pectoral") ? [at(cyl(0.07, 0.07, 0.01, 12), 0, 1.3, 0.12, Math.PI / 2)] : []),
        ...(extras.includes("earspools") ? [at(cyl(0.025, 0.025, 0.02, 8), -0.1, 1.55, 0, 0, 0, Math.PI / 2), at(cyl(0.025, 0.025, 0.02, 8), 0.1, 1.55, 0, 0, 0, Math.PI / 2)] : []),
      ],
      new THREE.MeshStandardMaterial({ color: 0xd9ad45, metalness: 1, roughness: 0.3 }),
    );
  return parts;
}

// Natural tones for undyed and dyed cotton.
export const cottonTint = (i, r) => {
  const k = r();
  if (k < 0.55) return new THREE.Color().setHSL(0.1 + r() * 0.03, 0.18 + r() * 0.15, 0.62 + r() * 0.2);
  if (k < 0.8) return new THREE.Color().setHSL(0.07 + r() * 0.03, 0.35 + r() * 0.2, 0.35 + r() * 0.15);
  if (k < 0.92) return new THREE.Color().setHSL(0.02 + r() * 0.02, 0.45 + r() * 0.2, 0.32 + r() * 0.1);
  return new THREE.Color().setHSL(0.6, 0.25 + r() * 0.15, 0.28 + r() * 0.1);
};

// Idle variation: figures wander short distances around a home point, pause, and face a focus.
export class Idle {
  constructor(crowd, seed = 1) {
    const n = crowd.count;
    this.c = crowd;
    this.r = rng(seed);
    this.on = new Uint8Array(n);
    this.hx = new Float32Array(n);
    this.hz = new Float32Array(n);
    this.rad = new Float32Array(n);
    this.timer = new Float32Array(n);
    this.speed = new Float32Array(n);
    this.fx = new Float32Array(n).fill(NaN);
    this.fz = new Float32Array(n).fill(NaN);
  }
  set(i, x, z, radius = 3, speed = 0.6, focus = null) {
    this.on[i] = 1;
    this.hx[i] = x;
    this.hz[i] = z;
    this.rad[i] = radius;
    this.speed[i] = speed;
    this.timer[i] = this.r() * 8;
    this.fx[i] = focus ? focus[0] : NaN;
    this.fz[i] = focus ? focus[1] : NaN;
  }
  clear() {
    this.on.fill(0);
  }
  update(dt) {
    const c = this.c;
    const r = this.r;
    for (let i = 0; i < c.count; i++) {
      if (!this.on[i] || c.moving[i]) continue;
      if (!Number.isNaN(this.fx[i])) {
        const target = Math.atan2(this.fx[i] - c.x[i], this.fz[i] - c.z[i]);
        let dh = target - c.heading[i];
        dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        c.heading[i] += dh * Math.min(1, dt * 2);
      }
      this.timer[i] -= dt;
      if (this.timer[i] > 0) continue;
      this.timer[i] = 5 + r() * 14;
      if (r() < 0.4) continue; // stay put this time
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * this.rad[i];
      c.moveTo(i, this.hx[i] + Math.cos(a) * d, this.hz[i] + Math.sin(a) * d, this.speed[i] * (0.7 + r() * 0.6));
    }
  }
}

// ---- Plants -------------------------------------------------------------------

// Randomly displace a geometry's vertices, consistently for shared positions (so it stays closed).
export function lumpy(geo, amount, seed = 1) {
  const pos = geo.attributes.position;
  const key = (x, y, z) => `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
  const r = rng(seed);
  const off = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = key(pos.getX(i), pos.getY(i), pos.getZ(i));
    if (!off.has(k)) off.set(k, 1 + (r() - 0.5) * 2 * amount);
    const f = off.get(k);
    pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f, pos.getZ(i) * f);
  }
  geo.computeVertexNormals();
  return geo;
}

// Foliage: leaf sprays drawn as clusters on a transparent canvas, near-white so instance colors
// tint them. Cut out with alphaTest; clusters are dense enough that the far mipmaps stay above the
// cutoff, so crowns stay solid at a distance and open up close.
const foliageCache = new Map();
export const foliageTex = (seed = 21, density = 1, leaf = 1) => {
  const key = `${seed}|${density}|${leaf}`;
  if (foliageCache.has(key)) return foliageCache.get(key);
  const t = canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed);
    const dot = (x, y, rx, ry, a) => {
      for (const ox of [-w, 0, w])
        for (const oy of [-h, 0, h]) {
          const X = x + ox;
          const Y = y + oy;
          if (X < -10 || X > w + 10 || Y < -10 || Y > h + 10) continue;
          g.beginPath();
          g.ellipse(X, Y, rx, ry, a, 0, Math.PI * 2);
          g.fill();
        }
    };
    const n = Math.round(26 * density);
    for (let c = 0; c < n; c++) {
      const cx = r() * w;
      const cy = r() * h;
      const R = 16 + r() * 22;
      // Twigs first, mid-grey (never black), then the leaves over them.
      g.strokeStyle = `hsl(30, 12%, ${42 + r() * 12}%)`;
      g.lineWidth = 1.2;
      for (let k = 0; k < 3; k++) {
        const a = r() * 6.28;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9);
        g.stroke();
      }
      const m = Math.round(R * R * 0.55 / leaf);
      for (let i = 0; i < m; i++) {
        const a = r() * 6.28;
        const d = Math.sqrt(r()) * R;
        const l = 64 + r() * 36 - (d / R) * 8;
        g.fillStyle = `hsl(${50 + r() * 30}, ${4 + r() * 10}%, ${l}%)`;
        dot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, (1.6 + r() * 2.2) * leaf, (0.8 + r() * 1.1) * leaf, a + (r() - 0.5));
      }
    }
  });
  foliageCache.set(key, t);
  return t;
};

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const Y_UP = V3(0, 1, 0);

// A branch from a to b, open-ended; bark UVs follow its length.
function limb(a, b, r0, r1, seg = 5) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, true);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y_UP, d.normalize()));
  g.translate(a.x, a.y, a.z);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * len * 0.4);
  return skyNormals(g);
}

// Tip normals toward the sky so bark in shade takes the sky fill instead of going black.
function skyNormals(g, k = 0.55) {
  const n = g.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.set(n.getX(i), n.getY(i) + k, n.getZ(i)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

// Swollen bottle trunk (ceibo): a lathe profile, widest a third of the way up.
function bottle(h, rBase, rMax, rTop, seg = 8) {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const bulge = Math.sin(Math.min(1, t / 0.75) * Math.PI) * (1 - t * 0.5);
    pts.push(new THREE.Vector2(rTop + (rBase - rTop) * (1 - t) * (1 - t) + (rMax - rBase) * bulge * 0.9, -0.6 + t * (h + 0.6)));
  }
  const g = new THREE.LatheGeometry(pts, seg);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h * 0.3);
  return skyNormals(g);
}

// One leaf clump: a lumpy, flattened icosahedron with soft (spherical) normals tipped upward so
// crowns shade from light tops to darker undersides without going black.
function clump(x, y, z, rx, ry, rz, seed, { rough = 0.3, detail = 0, uvRep = 2.4, tone = 1 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const r = rng(seed);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = g.attributes.uv;
  const off = new Map();
  const ra = r() * 6.28;
  const ca = Math.cos(ra);
  const sa = Math.sin(ra);
  const n = new THREE.Vector3();
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const k = `${px.toFixed(3)},${py.toFixed(3)},${pz.toFixed(3)}`;
    if (!off.has(k)) off.set(k, 1 + (r() - 0.5) * 2 * rough);
    const f = off.get(k);
    const qx = px * ca - pz * sa;
    const qz = px * sa + pz * ca;
    n.set(qx / rx, py / ry + 0.25 / ry, qz / rz).normalize();
    pos.setXYZ(i, x + qx * f * rx, y + py * f * ry, z + qz * f * rz);
    nor.setXYZ(i, n.x, n.y, n.z);
    uv.setXY(i, uv.getX(i) * uvRep * Math.max(rx, rz) * 0.8, uv.getY(i) * uvRep * Math.max(ry, 0.6) * 0.8);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = tone;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

// Shade the merged crown: darker low and inside, lighter on top and at the rim.
function shadeCrown(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const pos = geo.attributes.position;
  const col = geo.attributes.color;
  const rMax = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2 || 1;
  const hy = bb.max.y - bb.min.y || 1;
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - bb.min.y) / hy;
    const rad = Math.min(1, Math.hypot(pos.getX(i), pos.getZ(i)) / rMax);
    const s = Math.min(1, 0.58 + 0.32 * t + 0.14 * rad);
    col.setXYZ(i, col.getX(i) * s, col.getY(i) * s, col.getZ(i) * s);
  }
  return geo;
}

// Grow a tree: trunk, primary limbs, forks, and leaf clumps at the twig ends. Returns geometries
// in meters around the foot. All numbers are per-species shapes (see plantKind).
function grow(o, seed) {
  const r = rng(seed * 97 + 13);
  const wood = [];
  const leaf = [];
  let cid = 0;
  const leafAt = (p, s) => {
    if (!o.leafR) return;
    const nc = Math.floor(o.clumps) + (r() < o.clumps % 1 ? 1 : 0);
    for (let j = 0; j < nc; j++) {
      const R = o.leafR * s * (0.7 + r() * 0.6);
      const a = r() * 6.28;
      const d = j ? R * (0.5 + r() * 0.4) : 0;
      leaf.push(clump(p.x + Math.cos(a) * d, p.y + (r() - 0.3) * R * o.flat * 0.7, p.z + Math.sin(a) * d, R * (0.85 + r() * 0.3), R * o.flat * (0.75 + r() * 0.5), R * (0.85 + r() * 0.3), seed * 1000 + cid++, { tone: 0.88 + r() * 0.12, rough: o.rough ?? 0.32 }));
    }
  };
  const branch = (p, dir, len, rad, depth) => {
    const q = p.clone().addScaledVector(dir, len);
    wood.push(limb(p.clone().addScaledVector(dir, -rad * 1.5), q, rad, rad * 0.7, depth > 0 ? 5 : 4));
    if (o.along && depth === o.along) leafAt(p.clone().lerp(q, 0.75), 0.9);
    if (depth === 0) return leafAt(q, 1);
    const nk = 2 + (r() < o.extra ? 1 : 0);
    const side = V3(-dir.z, 0, dir.x);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    for (let k = 0; k < nk; k++) {
      const sg = nk === 2 ? (k ? 1 : -1) : k - 1;
      const d = dir
        .clone()
        .addScaledVector(side, sg * o.fork * (0.7 + r() * 0.6))
        .add(V3((r() - 0.5) * 0.35, o.up + (r() - 0.5) * 0.25, (r() - 0.5) * 0.35))
        .normalize();
      branch(q, d, len * o.ratio * (0.75 + r() * 0.5), rad * 0.66, depth - 1);
    }
  };
  const lean = V3((r() - 0.5) * o.lean, 1, (r() - 0.5) * o.lean).normalize();
  const base = V3(0, -0.6, 0);
  const top = base.clone().addScaledVector(lean, o.trunkH + 0.6);
  if (o.bottle) wood.push(bottle(o.trunkH, o.trunkR * 1.3, o.bottle, o.trunkR * 0.55));
  else if (o.trunkH > 0) wood.push(limb(base, top, o.trunkR, o.trunkR * 0.72, 7));
  const a0 = r() * 6.28;
  for (let k = 0; k < o.primaries; k++) {
    const a = a0 + (k / o.primaries) * 6.28 + (r() - 0.5) * 0.9;
    const el = o.angle * (0.8 + r() * 0.4);
    const d = V3(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a)).addScaledVector(lean, 0.15).normalize();
    const start = o.stems
      ? V3(Math.cos(a) * o.trunkR * 1.5, -0.3, Math.sin(a) * o.trunkR * 1.5)
      : top.clone().addScaledVector(lean, -(o.trunkH * o.spreadStart * r()));
    branch(start, d, o.len * (0.8 + r() * 0.4), o.trunkR * o.branchR, o.depth);
  }
  if (o.top) branch(top, lean.clone(), o.len * 0.7, o.trunkR * o.branchR * 0.8, o.depth - 1);
  return { wood: merge(wood), leaf: leaf.length ? shadeCrown(merge(leaf)) : null };
}

// Clumped crown for kinds without a grown frame (mangrove, generic shrubs).
const crownGeo = (blobs, seed) => {
  const r = rng(seed * 31 + 7);
  const out = [];
  blobs.forEach(([x, y, z, rx, ry, rz], k) => {
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * Math.PI * 2 + r();
      const f = 0.5 + r() * 0.2;
      out.push(clump(x + Math.cos(a) * rx * 0.5, y + (r() - 0.3) * ry * 0.5, z + Math.sin(a) * rz * 0.5, rx * f, ry * (0.7 + r() * 0.3), rz * f, seed + k * 10 + j, { tone: 0.88 + r() * 0.12 }));
    }
    out.push(clump(x, y + ry * 0.3, z, rx * 0.55, ry * 0.75, rz * 0.55, seed + k * 10 + 9));
  });
  return shadeCrown(merge(out));
};
const trunkGeo = (list) => merge(list.map((g) => (g.deleteAttribute("uv"), g)));

// Species shapes (meters). Heights and forms from field guides of the dry coast and the Andes;
// the frames are an estimate (see each chapter's fuentes.html).
const SHAPES = {
  // Algarrobo (Prosopis juliflora / pallida): short, often leaning trunk forking low into heavy
  // limbs; wide, flat, irregular crown of fine leaflets. 5-9 m tall, crowns 8-12 m.
  algarrobo: { trunkH: 1.4, trunkR: 0.2, lean: 0.5, primaries: 3, angle: 1.0, len: 2.3, depth: 2, ratio: 0.8, fork: 0.6, up: -0.12, extra: 0.35, branchR: 0.7, spreadStart: 0.3, leafR: 1.45, clumps: 1.4, flat: 0.55, foliage: "fine", bark: 0xa8957e, along: 1 },
  // Ceibo (Ceiba trichistandra): swollen green-grey bottle trunk, a few thick near-horizontal limbs
  // at the top, crown flat and open; leafless much of the dry season.
  ceibo: { trunkH: 8.5, trunkR: 0.42, bottle: 1.05, lean: 0.08, primaries: 5, angle: 1.2, len: 3.4, depth: 2, ratio: 0.72, fork: 0.5, up: 0.22, extra: 0.3, branchR: 0.55, spreadStart: 0.12, leafR: 1.1, clumps: 1, flat: 0.55, foliage: "sparse", bark: 0xc4cfb0 },
  // Palo santo (Bursera graveolens): small tree, smooth pale grey bark, ascending branches,
  // sparse crown, bare in the dry season.
  paloSanto: { trunkH: 2.0, trunkR: 0.14, lean: 0.25, primaries: 3, angle: 0.5, len: 1.9, depth: 2, ratio: 0.78, fork: 0.5, up: 0.25, extra: 0.3, branchR: 0.75, spreadStart: 0.35, leafR: 0.85, clumps: 1, flat: 0.7, foliage: "sparse", bark: 0xf0ece2 },
  // Muyuyo (Cordia lutea): many-stemmed shrub 2-4 m, rounded and fairly dense.
  muyuyo: { trunkH: 0, trunkR: 0.07, stems: true, lean: 0.2, primaries: 5, angle: 0.55, len: 1.0, depth: 1, ratio: 0.8, fork: 0.5, up: 0.15, extra: 0.3, branchR: 0.8, spreadStart: 0, leafR: 1.0, clumps: 1.6, flat: 0.75, foliage: "dense", bark: 0xa08e78 },
  // Quishuar (Buddleja incana): Andean tree 5-10 m, rounded dense crown of dark leaves.
  quishuar: { trunkH: 2.2, trunkR: 0.2, lean: 0.25, primaries: 4, angle: 0.6, len: 2.0, depth: 2, ratio: 0.75, fork: 0.5, up: 0.2, extra: 0.3, branchR: 0.7, spreadStart: 0.3, leafR: 1.3, clumps: 1.5, flat: 0.75, foliage: "dense", bark: 0xa08e78, along: 1 },
  // Tall humid-forest tree: clear bole, crown of big clumps high up.
  rain: { trunkH: 12, trunkR: 0.4, lean: 0.1, primaries: 3, angle: 0.8, len: 4.4, depth: 2, ratio: 0.72, fork: 0.6, up: 0.1, extra: 0.3, branchR: 0.5, spreadStart: 0.15, leafR: 3.3, clumps: 1.6, flat: 0.6, foliage: "dense", bark: 0xc4b8a6 },
};

// Plant kinds: parts with geometry in meters; `leaf: true` parts take per-instance colors,
// `foliage` parts are cut-out leaf clumps.
export function plantKind(name, seed = 1) {
  const bark = new THREE.MeshStandardMaterial({ color: 0x6b5640, roughness: 0.95 });
  const leaves = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  if (name === "dry") name = "algarrobo";
  if (SHAPES[name]) {
    const o = SHAPES[name];
    const t = grow(o, seed);
    const parts = [{ geo: t.wood, mat: new THREE.MeshStandardMaterial({ color: o.bark, roughness: 0.92, emissive: new THREE.Color(o.bark).multiplyScalar(0.06) }) }];
    if (t.leaf) parts.push({ geo: t.leaf, mat: leaves, leaf: true, foliage: o.foliage });
    return parts;
  }
  if (name === "cactus")
    // Candelabro (Armatocereus cartwrightianus): ribbed columns branching upward, 3-6 m.
    return (() => {
      const r = rng(seed * 7 + 3);
      const col = (a, b, rad) => limb(a, b, rad, rad * 0.95, 7);
      const g = [col(V3(0, -0.6, 0), V3(0, 2.2 + r() * 1.2, 0), 0.16)];
      const n = 3 + ((r() * 3) | 0);
      for (let k = 0; k < n; k++) {
        const a = r() * 6.28;
        const h = 0.9 + r() * 1.4;
        const out = 0.5 + r() * 0.4;
        const p0 = V3(0, h, 0);
        const p1 = V3(Math.cos(a) * out, h + 0.25, Math.sin(a) * out);
        g.push(col(p0, p1, 0.12), col(p1, V3(p1.x * 1.05, h + 1.4 + r() * 1.6, p1.z * 1.05), 0.12));
      }
      return [{ geo: merge(g), mat: new THREE.MeshStandardMaterial({ color: 0xb4c49a, roughness: 0.75 }), ribs: true }];
    })();
  if (name === "mangrove")
    // Red mangrove: arching prop roots, dense dark crown.
    return [
      {
        geo: trunkGeo([
          at(cyl(0.12, 0.18, 5, 6), 0, 3.5, 0),
          ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
            const a = (k / 8) * Math.PI * 2;
            return at(cyl(0.035, 0.05, 2.6, 4), Math.cos(a) * 0.8, 1.1, Math.sin(a) * 0.8, Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
          }),
        ]),
        mat: new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.95 }),
      },
      { geo: crownGeo([[0, 7, 0, 3.4, 2, 3.2], [2, 6.4, 1, 2.2, 1.6, 2], [-2, 6.6, -1, 2.3, 1.6, 2.1]], seed), mat: leaves, leaf: true, foliage: "dense" },
    ];
  if (name === "palm")
    return [
      { geo: trunkGeo([at(cyl(0.12, 0.18, 9, 6), 0.3, 4.5, 0, 0, 0, -0.06)]), mat: new THREE.MeshStandardMaterial({ color: 0x8a7d68, roughness: 0.9 }) },
      {
        geo: merge(
          [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
            const a = (k / 8) * Math.PI * 2;
            const b = new THREE.BoxGeometry(0.5, 0.04, 3.2).translate(0, 0, 1.6);
            b.deleteAttribute("uv");
            return at(b, 0.6, 9, 0, 0.45, a, 0);
          }),
        ),
        mat: leaves,
        leaf: true,
      },
    ];
  if (name === "shrub") return [{ geo: crownGeo([[0, 0.7, 0, 1.2, 0.8, 1.1], [0.8, 0.5, 0.3, 0.8, 0.6, 0.8]], seed), mat: leaves, leaf: true, foliage: "dense" }];
  if (name === "tussock")
    // Páramo bunch grass (ichu): a fountain of stiff blades.
    return [
      {
        geo: merge(
          Array.from({ length: 12 }, (_, k) => {
            const a = (k / 12) * Math.PI * 2;
            const b = new THREE.ConeGeometry(0.035, 0.7, 3).translate(0, 0.35, 0);
            b.deleteAttribute("uv");
            return at(b, Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06, Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
          }),
        ),
        mat: leaves,
        leaf: true,
      },
    ];
  if (name === "maize")
    // A few maize plants in a hill, as planted in mounds.
    return [
      {
        geo: merge(
          [[0, 0], [0.25, 0.1], [-0.15, 0.2]].flatMap(([x, z], k) => {
            const stalk = cyl(0.012, 0.018, 2.1, 4).translate(0, 1.05, 0);
            const ls = [0, 1, 2, 3, 4].map((j) => {
              const b = new THREE.BoxGeometry(0.07, 0.01, 0.7).translate(0, 0, 0.35);
              return at(b, 0, 0.5 + j * 0.32, 0, 0.5, j * 2.4 + k, 0).translate(x, 0, z);
            });
            return [stalk.translate(x, 0, z), ...ls].map((g) => (g.deleteAttribute("uv"), g));
          }),
        ),
        mat: leaves,
        leaf: true,
      },
    ];
  throw new Error("unknown plant " + name);
}

// Several differently grown individuals of one kind, for variety.
export const plantKinds = (name, seed = 1, n = 3) => Array.from({ length: n }, (_, k) => plantKind(name, seed + k * 17));

const FOLIAGE = { fine: [31, 1.05, 0.7], dense: [32, 1.1, 1], sparse: [33, 0.62, 0.9] };
const ribTex = () =>
  canvasTexture(64, 64, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const l = 80 + Math.cos((x / w) * Math.PI * 2 * 4) * 14;
      g.fillStyle = `hsl(80, 8%, ${l}%)`;
      g.fillRect(x, 0, 1, h);
    }
  });

// Instanced plants seated on the terrain. items: [{ x, z, s, rot, color }]
// kind: parts from plantKind, or an array of them (plantKinds) to spread items over variants.
export function plants(site, parent, kind, items, { shadow = true, sink = 0.3 } = {}) {
  shadow = shadow && items.length <= 400;
  if (Array.isArray(kind[0])) {
    const subs = kind.map((k, v) => plants(site, parent, k, items.filter((_, i) => i % kind.length === v), { shadow, sink }));
    return { meshes: subs.flatMap((s) => s.meshes), seat: () => subs.map((s) => s.seat()).every(Boolean) };
  }
  const leafTexture = leafTex(7);
  const barkTexture = woodTex(21, "#bdb3a6");
  const meshes = kind.map((p) => {
    const mat = p.mat.clone();
    if (p.foliage) {
      mat.map = foliageTex(...FOLIAGE[p.foliage]);
      mat.alphaTest = 0.3;
      mat.side = THREE.DoubleSide;
      mat.vertexColors = !!p.geo.attributes.color;
      mat.emissive = new THREE.Color(0x0c0f07); // a little lift so backlit crowns stay green, not black
    } else if (p.leaf) mat.map = leafTexture;
    else if (p.ribs) mat.map = ribTex();
    else if (!mat.map) mat.map = barkTexture;
    const m = new THREE.InstancedMesh(p.geo, mat, Math.max(1, items.length));
    m.count = items.length;
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.frustumCulled = false;
    if (p.leaf) items.forEach((it, i) => m.setColorAt(i, it.color ?? new THREE.Color(0x5d7a3a)));
    parent.add(m);
    return m;
  });
  // Merged plant geometry without UVs gets them projected from position so the textures show.
  for (const [k, p] of kind.entries()) {
    if (p.geo.attributes.uv) continue;
    const pos = p.geo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + pos.getZ(i) * 0.7) * (p.leaf ? 0.35 : 1.6);
      uv[i * 2 + 1] = pos.getY(i) * (p.leaf ? 0.35 : 0.5);
    }
    p.geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    meshes[k].geometry = p.geo;
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const seat = () => {
    let ok = true;
    items.forEach((it, i) => {
      const y = site.groundAt(it.x, it.z);
      if (y == null) ok = false;
      q.setFromAxisAngle(up, it.rot ?? 0);
      m4.compose(new THREE.Vector3(it.x, (y ?? 0) + 1.2 - sink, it.z), q, new THREE.Vector3(it.s ?? 1, it.s ?? 1, it.s ?? 1));
      for (const m of meshes) m.setMatrixAt(i, m4);
    });
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    return ok;
  };
  seat();
  return { meshes, seat };
}

// Scatter points in a ring/box with a rejection test.
export function scatter(rand, n, fn, test = () => true, tries = 40) {
  const out = [];
  for (let k = 0; k < n * tries && out.length < n; k++) {
    const p = fn(rand);
    if (test(p)) out.push(p);
  }
  return out;
}

// ---- Fire and smoke -------------------------------------------------------------

// Thin smoke: a soft, ragged wisp, grey, mostly transparent. Several variants so puffs differ.
const wispTex = (seed) =>
  canvasTexture(128, 128, (g, w, h) => {
    const r = rng(seed);
    for (let i = 0; i < 26; i++) {
      const t = r();
      const x = w / 2 + Math.sin(t * 5 + seed) * w * 0.12 + (r() - 0.5) * w * 0.25;
      const y = h * (0.2 + t * 0.6);
      const rad = w * (0.1 + r() * 0.18);
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const l = 150 + r() * 40;
      grad.addColorStop(0, `rgba(${l},${l - 3},${l - 8},0.16)`);
      grad.addColorStop(1, `rgba(${l},${l - 3},${l - 8},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
  }, { srgb: true });
const flameTex = () =>
  canvasTexture(64, 64, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, w / 2);
    grad.addColorStop(0, "rgba(255,220,140,1)");
    grad.addColorStop(0.35, "rgba(255,130,40,0.75)");
    grad.addColorStop(1, "rgba(255,60,10,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });

// Small cooking or work fires with a thin wisp of smoke. pts: [[x, z], ...]
// Smoke is normal-blended grey (no additive glow), depth-tested so roofs in front hide it, and
// fades in at the fire and out as it spreads and drifts downwind.
export function hearths(site, pts, { height = 22, glow = 1, smoke = 1 } = {}) {
  const group = new THREE.Group();
  site.root.add(group);
  const wisps = [1, 2, 3].map((k) => {
    const t = wispTex(k * 11);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  });
  const fireT = flameTex();
  const r = rng(77);
  const items = [];
  const g3 = ground3(site);
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.13, 0), new THREE.MeshStandardMaterial({ color: 0x5c554c, roughness: 1 }), pts.length * 7);
  stones.castShadow = true;
  group.add(stones);
  const N = Math.round(12 * smoke);
  for (const p of pts) {
    const f = billboard(fireT, { blending: THREE.AdditiveBlending });
    f.userData.p = p;
    group.add(f);
    items.push({ s: f, fire: true, p, t: r() * 10 });
    for (let k = 0; k < N; k++) {
      const s = billboard(wisps[k % 3], { color: new THREE.Color().setHSL(0.08, 0.05, 0.62 + r() * 0.1), opacity: 0 });
      s.renderOrder = 2;
      group.add(s);
      items.push({ s, p, life: k / N, speed: 0.07 + r() * 0.04, sway: r() * 6.28, side: (r() - 0.5) * 1.5, w: 0.8 + r() * 0.5 });
    }
  }
  const m = new THREE.Matrix4();
  let time = 0;
  site.onUpdate((dt) => {
    if (!group.visible) return;
    time += dt;
    faceCamera(site, group);
    let si = 0;
    for (const p of pts) {
      const y = g3(p[0], p[1]);
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        m.makeTranslation(p[0] + Math.cos(a) * 0.45, y + 0.05, p[1] + Math.sin(a) * 0.45);
        stones.setMatrixAt(si++, m);
      }
    }
    stones.instanceMatrix.needsUpdate = true;
    for (const q of items) {
      const y = g3(q.p[0], q.p[1]);
      if (q.fire) {
        q.t += dt;
        const k = (0.85 + Math.sin(q.t * 11) * 0.08 + Math.sin(q.t * 27) * 0.06) * glow;
        q.s.position.set(q.p[0], y + 0.4 * k, q.p[1]);
        q.s.scale.set(0.9 * k, 1.0 * k, 1);
        continue;
      }
      q.life += dt * q.speed;
      if (q.life > 1) q.life -= 1;
      const L = q.life;
      // Rises fast near the fire, slows and bends downwind (light breeze from the southwest).
      const rise = Math.sqrt(L) * height;
      const wobble = Math.sin(time * 0.7 + q.sway + L * 5) * (0.3 + L * 2.2);
      q.s.position.set(q.p[0] + L * L * height * 0.5 + wobble + q.side * L, y + 1.2 + rise, q.p[1] - L * height * 0.3 + q.side * L * 0.5);
      const wid = (0.5 + L * 5) * q.w;
      q.s.scale.set(wid, wid * (1.9 - L * 0.7), 1);
      q.s.rotation.z = Math.sin(q.sway + time * 0.2) * 0.3;
      q.s.material.opacity = Math.min(1, L * 8) * Math.pow(1 - L, 1.5) * 0.7;
    }
  });
  return group;
}
