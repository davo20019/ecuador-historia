// People and horses as instanced low-poly figures, at real sizes (meters).
// Each kind is a list of parts baked around the figure's feet; all parts share one instance matrix.
// Forward is +z in the geometry; heading rotates about +y.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canvasTexture, rng } from "@scenes/engine";

export const at = (geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  return geo.clone().applyMatrix4(m);
};
// Low segment counts: thousands of people on screen at once.
export const cyl = (rt, rb, h, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, Math.min(seg, 7), 1);
export const sph = (r, w = 7, h = 5) => new THREE.SphereGeometry(r, Math.min(w, 8), Math.min(h, 6));
export const cap = (r) => new THREE.SphereGeometry(r, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);
export const merge = (list) => mergeGeometries(list);

// ---- Textures -------------------------------------------------------------

// Checkered livery. Xerez: "a livery of different colours, like a chess board";
// the anonymous Relación (1534): "a livery of white and red squares, like a chess board".
export const checkerTunic = () =>
  canvasTexture(256, 256, (g, w, h) => {
    const n = 8;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        g.fillStyle = (x + y) % 2 ? "#efe7d6" : "#a3251d";
        g.fillRect((x * w) / n, (y * h) / n, w / n, h / n);
      }
  });

// Plain woven cloth with a faint weave, tinted per instance.
export const clothTexture = () =>
  canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.08})`;
      g.fillRect(r() * w, r() * h, 2, 1);
    }
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.fillRect(0, h * 0.94, w, h * 0.06);
  });

// ---- Kinds ----------------------------------------------------------------

function incaExtras(extras) {
  const out = [];
  if (extras.includes("pike"))
    out.push({
      // Fire-hardened pike without an iron tip, held upright (anonymous Relación, 1534).
      geo: merge([at(cyl(0.018, 0.022, 3.6, 5), 0.3, 1.75, 0.08)]),
      mat: new THREE.MeshStandardMaterial({ color: 0x5b4127, roughness: 0.9 }),
    });
  if (extras.includes("gold"))
    out.push({
      // "Large metal plates, and crowns of gold and silver" (Xerez).
      geo: merge([at(cyl(0.13, 0.13, 0.015, 16), 0, 1.18, 0.25, Math.PI / 2), at(cyl(0.12, 0.115, 0.07, 14, 1), 0, 1.66, 0)]),
      mat: new THREE.MeshStandardMaterial({ color: 0xd9ad45, metalness: 1, roughness: 0.28 }),
    });
  if (extras.includes("mace"))
    out.push({
      // Copper and silver hammers (Relación).
      geo: merge([at(cyl(0.015, 0.015, 0.8, 5), 0.3, 0.95, 0.1, 0.3), at(sph(0.06, 6, 5), 0.3, 1.33, 0.22)]),
      mat: new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.4 }),
    });
  if (extras.includes("canari"))
    out.push({
      // Cañari: very long hair and "a circular crown of wands, as fine as those of a sieve" (Cieza).
      geo: merge([
        at(cyl(0.09, 0.07, 0.55, 6), 0, 1.32, -0.07),
        at(cyl(0.125, 0.125, 0.06, 10, 1), 0, 1.66, 0),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) =>
          at(cyl(0.006, 0.006, 0.16, 3), Math.cos((k / 8) * Math.PI * 2) * 0.12, 1.74, Math.sin((k / 8) * Math.PI * 2) * 0.12),
        ),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0x1a140f, roughness: 0.9 }),
    });
  if (extras.includes("load"))
    out.push({
      // A bundle carried on the back, for people leaving a city.
      geo: merge([at(new THREE.BoxGeometry(0.4, 0.45, 0.25), 0, 1.2, -0.25)]),
      mat: new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 1 }),
    });
  return out;
}

function incaKind(tunicMap, extras = []) {
  return [
    ...incaExtras(extras),
    {
      // Uncu: knee-length tunic.
      geo: merge([at(cyl(0.19, 0.27, 0.82, 12), 0, 0.96, 0), at(cyl(0.1, 0.19, 0.08, 12), 0, 1.41, 0)]),
      mat: new THREE.MeshStandardMaterial({ map: tunicMap, roughness: 0.95 }),
      tint: true,
    },
    {
      // Skin: legs, arms, head.
      geo: merge([
        at(cyl(0.05, 0.055, 0.58), -0.08, 0.29, 0),
        at(cyl(0.05, 0.055, 0.58), 0.08, 0.29, 0),
        at(cyl(0.04, 0.045, 0.58), -0.25, 1.06, 0, 0, 0, 0.12),
        at(cyl(0.04, 0.045, 0.58), 0.25, 1.06, 0, 0, 0, -0.12),
        at(cyl(0.045, 0.05, 0.08), 0, 1.47, 0),
        at(sph(0.1), 0, 1.56, 0.005, 0, 0, 0, 1, 1.15, 1),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }),
      skin: true,
    },
    {
      // Short black hair, cut with a fringe as the chroniclers describe for Inca men.
      geo: merge([at(cap(0.106), 0, 1.585, -0.005, 0, 0, 0, 1, 1.0, 1)]),
      mat: new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.9 }),
    },
    {
      // Llautu headband.
      geo: merge([at(new THREE.TorusGeometry(0.104, 0.012, 3, 8), 0, 1.6, 0, Math.PI / 2)]),
      mat: new THREE.MeshStandardMaterial({ color: 0x7a1f1a, roughness: 0.9 }),
    },
  ];
}

function spaniardFootKind(opts = {}) {
  return [
    {
      // Doublet and breeches.
      geo: merge([at(cyl(0.18, 0.2, 0.52, 10), 0, 1.17, 0), at(cyl(0.2, 0.17, 0.3, 10), 0, 0.82, 0),
        at(cyl(0.045, 0.05, 0.56), -0.24, 1.08, 0, 0, 0, 0.12), at(cyl(0.045, 0.05, 0.56), 0.24, 1.08, 0, 0, 0, -0.12)]),
      mat: new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.85 }),
      tint: true,
    },
    {
      // Hose and boots.
      geo: merge([at(cyl(0.055, 0.06, 0.68), -0.08, 0.34, 0), at(cyl(0.055, 0.06, 0.68), 0.08, 0.34, 0)]),
      mat: new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.8 }),
    },
    {
      geo: merge([at(cyl(0.045, 0.05, 0.08), 0, 1.47, 0), at(sph(0.1), 0, 1.56, 0, 0, 0, 0, 1, 1.15, 1)]),
      mat: new THREE.MeshStandardMaterial({ color: 0xc89a7a, roughness: 0.7 }),
    },
    {
      // Steel helmet (a simple cabasset with a brim) and a sword at the hip.
      geo: merge([
        at(cap(0.125), 0, 1.6, 0, 0, 0, 0, 1, 1.25, 1.05),
        at(cyl(0.2, 0.2, 0.015, 16), 0, 1.6, 0),
        at(new THREE.BoxGeometry(0.03, 0.9, 0.03), -0.22, 0.55, -0.05, 0.25, 0, 0),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.85, roughness: 0.35 }),
    },
  ];
}

function horseKind() {
  return [
    {
      // Horse: body, neck, head, legs, a smaller Andalusian-type mount (~1.45 m at the withers).
      geo: merge([
        at(sph(0.5, 14, 10), 0, 1.13, 0, 0, 0, 0, 0.62, 0.72, 1.55),
        at(cyl(0.14, 0.2, 0.75, 8), 0, 1.5, 0.72, -0.7, 0, 0),
        at(new THREE.BoxGeometry(0.2, 0.24, 0.58), 0, 1.72, 1.05, 0.65, 0, 0),
        ...[[-0.17, 0.5], [0.17, 0.5], [-0.17, -0.52], [0.17, -0.52]].map(([x, z]) => at(cyl(0.05, 0.06, 0.95), x, 0.48, z)),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
      tint: true,
    },
    {
      // Mane, tail, hooves.
      geo: merge([
        at(new THREE.BoxGeometry(0.05, 0.12, 0.6), 0, 1.66, 0.68, -0.7, 0, 0),
        at(cyl(0.05, 0.09, 0.7), 0, 0.95, -0.82, 0.35, 0, 0),
        ...[[-0.17, 0.5], [0.17, 0.5], [-0.17, -0.52], [0.17, -0.52]].map(([x, z]) => at(cyl(0.065, 0.065, 0.08), x, 0.04, z)),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.8 }),
    },
    {
      // Rider: doublet, legs astride.
      geo: merge([
        at(cyl(0.17, 0.19, 0.55, 10), 0, 1.88, -0.05),
        at(cyl(0.06, 0.06, 0.6), -0.26, 1.42, 0.05, 0.3, 0, 0.25),
        at(cyl(0.06, 0.06, 0.6), 0.26, 1.42, 0.05, 0.3, 0, -0.25),
        at(cyl(0.045, 0.05, 0.5), -0.22, 1.8, 0.15, -0.6, 0, 0.15),
        at(cyl(0.045, 0.05, 0.5), 0.22, 1.8, 0.15, -0.6, 0, -0.15),
      ]),
      mat: new THREE.MeshStandardMaterial({ map: clothTexture(), roughness: 0.85 }),
      tint2: true,
    },
    {
      geo: merge([at(sph(0.1), 0, 2.27, -0.05, 0, 0, 0, 1, 1.15, 1)]),
      mat: new THREE.MeshStandardMaterial({ color: 0xc89a7a, roughness: 0.7 }),
    },
    {
      // Helmet and a lance held forward.
      geo: merge([
        at(cap(0.125), 0, 2.32, -0.05, 0, 0, 0, 1, 1.25, 1.05),
        at(cyl(0.2, 0.2, 0.015, 16), 0, 2.32, -0.05),
        at(cyl(0.018, 0.022, 3.4, 6), 0.3, 2.05, 0.9, 1.35, 0, 0),
      ]),
      mat: new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.85, roughness: 0.35 }),
    },
  ];
}

// ---- Crowd ----------------------------------------------------------------

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3(1, 1, 1);
const up = new THREE.Vector3(0, 1, 0);
const side = new THREE.Vector3(1, 0, 0);

export class Crowd {
  /**
   * kind: "inca" | "spaniard" | "horse", or an array of parts for a custom figure:
   *   [{ geo, mat, tint?: true, tint2?: true, skin?: true }]  (build geo with at/cyl/sph/cap/merge,
   *   in meters around the feet, forward = +z). Parts with tint take opts.tint(i, rand) colors.
   * opts.tunic: texture for Inca tunics; opts.tint(i, r) -> THREE.Color; opts.tint2 for riders.
   */
  constructor(parent, kind, count, opts = {}) {
    this.count = count;
    const r = rng(opts.seed ?? 11);
    const parts = Array.isArray(kind)
      ? kind
      : kind === "inca" ? incaKind(opts.tunic ?? clothTexture(), opts.extras) : kind === "spaniard" ? spaniardFootKind(opts) : horseKind();
    this.meshes = parts.map((p) => {
      const mesh = new THREE.InstancedMesh(p.geo, p.mat, count);
      // Shadows only for small groups (horses, riders): a crowd of thousands would double the cost.
      mesh.castShadow = count <= 200;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      if (p.tint || p.tint2 || p.skin) {
        for (let i = 0; i < count; i++) {
          const c = p.skin
            ? new THREE.Color().setHSL(0.07 + r() * 0.02, 0.38 + r() * 0.1, 0.33 + r() * 0.08)
            : p.tint2
              ? (opts.tint2?.(i, r) ?? new THREE.Color(0x333333))
              : (opts.tint?.(i, r) ?? new THREE.Color(0xffffff));
          mesh.setColorAt(i, c);
        }
      }
      parent.add(mesh);
      return mesh;
    });
    const f = () => new Float32Array(count);
    Object.assign(this, {
      x: f(), z: f(), y: f(), heading: f(), tx: f(), tz: f(), speed: f(), delay: f(), phase: f(),
      fallen: new Uint8Array(count), visible: new Uint8Array(count).fill(1), moving: new Uint8Array(count),
      queue: new Array(count).fill(null),
    });
    for (let i = 0; i < count; i++) this.phase[i] = r() * Math.PI * 2;
    this.t = 0;
    this.ground = null; // (x, z) -> y
    this.gait = opts.gait ?? (kind === "horse" ? 9 : 7);
  }

  place(i, x, z, heading = 0) {
    this.x[i] = this.tx[i] = x;
    this.z[i] = this.tz[i] = z;
    this.heading[i] = heading;
    this.moving[i] = 0;
  }

  // Walk through waypoints [[x, z], ...].
  route(i, pts, speed = 1.3, delay = 0) {
    const [first, ...rest] = pts;
    this.moveTo(i, first[0], first[1], speed, delay);
    this.queue[i] = rest.length ? rest : null;
  }

  moveTo(i, x, z, speed = 1.3, delay = 0) {
    this.queue[i] = null;
    this.tx[i] = x;
    this.tz[i] = z;
    this.speed[i] = speed;
    this.delay[i] = delay;
    this.moving[i] = 1;
  }

  update(dt) {
    this.t += dt;
    const n = this.count;
    for (let i = 0; i < n; i++) {
      let walking = false;
      if (this.moving[i]) {
        if (this.delay[i] > 0) this.delay[i] -= dt;
        else {
          const dx = this.tx[i] - this.x[i];
          const dz = this.tz[i] - this.z[i];
          const d = Math.hypot(dx, dz);
          const step = this.speed[i] * dt;
          if (d <= step) {
            this.x[i] = this.tx[i];
            this.z[i] = this.tz[i];
            const q = this.queue[i];
            if (q && q.length) {
              const [nx, nz] = q.shift();
              this.tx[i] = nx;
              this.tz[i] = nz;
            } else this.moving[i] = 0;
          } else {
            this.x[i] += (dx / d) * step;
            this.z[i] += (dz / d) * step;
            const target = Math.atan2(dx, dz);
            let dh = target - this.heading[i];
            dh = Math.atan2(Math.sin(dh), Math.cos(dh));
            this.heading[i] += dh * Math.min(1, dt * 6);
            walking = true;
          }
        }
      }
      const gy = this.ground ? this.ground(this.x[i], this.z[i]) : 0;
      const bob = walking ? Math.abs(Math.sin(this.t * this.gait * Math.min(2, this.speed[i] / 1.3) + this.phase[i])) * 0.05 : 0;
      tmpP.set(this.x[i], gy + this.y[i] + bob, this.z[i]);
      tmpQ.setFromAxisAngle(up, this.heading[i]);
      if (this.fallen[i]) {
        tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(side, Math.PI / 2));
        tmpP.y += 0.15;
      }
      const s = this.visible[i] ? 1 : 0;
      tmpS.set(s, s, s);
      tmpM.compose(tmpP, tmpQ, tmpS);
      for (const m of this.meshes) m.setMatrixAt(i, tmpM);
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }
}
