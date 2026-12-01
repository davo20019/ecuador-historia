// A three.js scene anchored to a real place on the MapLibre terrain.
// Local frame, in meters: +x east, +y up, +z south, origin at `lngLat` on the ground.
import * as THREE from "three";

// Same result as map.queryTerrainElevation (made absolute), but fast. MapLibre looks up the DEM
// tile from scratch on every call; draping a scene's ground asks for tens of thousands of points
// at once, which froze the page for a second or more each time a scene came into view. Here the
// tile lookup is cached for the rest of the current task (the tile set can change between tasks).
// Mirrors Terrain.getElevationForLngLatZoom / getDEMElevation in MapLibre 4.7.1.
const EXTENT = 8192;
const demCache = new Map();
let demCacheArmed = false;
// Bumped whenever a terrain tile arrives (see SiteLayer.groundAt).
let demGen = 0;
function terrainAt(map, lng, lat) {
  const t = map.terrain;
  if (!t) return null;
  const z = map.transform.tileZoom;
  const mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat]);
  const ws = 2 ** z * EXTENT;
  const mx = mc.x * ws, my = mc.y * ws;
  const key = z + "/" + Math.floor(mx / EXTENT) + "/" + Math.floor(my / EXTENT);
  let td = demCache.get(key);
  if (td === undefined) {
    const { tileID } = t._getOverscaledTileIDFromLngLatZoom(new maplibregl.LngLat(lng, lat), z);
    td = t.getTerrainData(tileID);
    demCache.set(key, td);
    if (!demCacheArmed) {
      demCacheArmed = true;
      queueMicrotask(() => {
        demCache.clear();
        demCacheArmed = false;
      });
    }
  }
  const dem = td.tile?.dem;
  if (!dem) return 0;
  const x = mx % EXTENT, y = my % EXTENT, m = td.u_terrain_matrix;
  const px = (m[0] * x + m[4] * y + m[12]) * dem.dim;
  const py = (m[1] * x + m[5] * y + m[13]) * dem.dim;
  const cx = Math.floor(px), cy = Math.floor(py), fx = px - cx, fy = py - cy;
  const h =
    dem.get(cx, cy) * (1 - fx) * (1 - fy) +
    dem.get(cx + 1, cy) * fx * (1 - fy) +
    dem.get(cx, cy + 1) * (1 - fx) * fy +
    dem.get(cx + 1, cy + 1) * fx * fy;
  return h * t.exaggeration;
}

export class SiteLayer {
  constructor({ id, lngLat, minZoom = 12.5, build }) {
    this.id = id;
    this.type = "custom";
    this.renderingMode = "3d";
    this.lngLat = lngLat;
    this.minZoom = minZoom;
    this.build = build;
    this.clock = new THREE.Clock();
    this.updaters = [];
    this.altitude = null;
    // Meters to raise the origin above the terrain at lngLat (to level a site built on a slope).
    this.lift = 0;
  }

  onAdd(map, gl) {
    this.map = map;
    if (!map.__demWatch) {
      map.__demWatch = true;
      map.on("data", (e) => {
        if (e.sourceId === "dem" && e.tile) demGen++;
      });
    }
    this.camera = new THREE.Camera();
    // The view is set by hand every frame (see render), so three must not recompute it.
    this.camera.matrixWorldAutoUpdate = false;
    this.scene = new THREE.Scene();
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.build(this);
  }

  // Meters east/north of the origin -> [lng, lat].
  toLngLat(x, z) {
    const lat = this.lngLat[1] - z / 111320;
    const lng = this.lngLat[0] + x / (111320 * Math.cos((this.lngLat[1] * Math.PI) / 180));
    return [lng, lat];
  }

  // Absolute terrain elevation in meters at [lng, lat]. Null until terrain exists.
  absElevation(lngLat) {
    return terrainAt(this.map, lngLat[0], lngLat[1]);
  }

  // Ground elevation in meters at a local point, relative to the origin. Null until terrain is loaded.
  // Cached per half-meter cell: figures ask for the same spots every frame, and a drape asks for
  // tens of thousands. The cache resets when a terrain tile arrives or the tile zoom changes.
  groundAt(x, z) {
    if (this.altitude == null) return null;
    const tz = this.map.transform.tileZoom;
    if (this._hcGen !== demGen || this._hcZ !== tz || this._hc.size > 400000) {
      this._hc = new Map();
      this._hcGen = demGen;
      this._hcZ = tz;
    }
    const key = (Math.round(x * 2) + 262144) * 524288 + Math.round(z * 2) + 262144;
    let e = this._hc.get(key);
    if (e === undefined) {
      e = this.absElevation(this.toLngLat(x, z));
      if (e == null) return null;
      this._hc.set(key, e);
    }
    return e - this.altitude;
  }

  onUpdate(fn) {
    this.updaters.push(fn);
  }

  render(gl, matrix) {
    // Skip sites that are zoomed out or far from the view center (several sites share a page).
    const c = this.map.getCenter();
    const far = Math.abs(c.lng - this.lngLat[0]) > 0.08 || Math.abs(c.lat - this.lngLat[1]) > 0.08;
    const visible = this.map.getZoom() >= this.minZoom && !far;
    const dt = Math.min(this.clock.getDelta(), 0.1);
    if (!visible) return;

    const raw = this.absElevation(this.lngLat);
    const elev = raw == null ? null : raw + this.lift;
    if (elev != null && (this.altitude == null || Math.abs(elev - this.altitude) > 1)) {
      this.altitude = elev;
      this.onAltitude?.();
    }
    if (this.altitude == null) return;

    for (const fn of this.updaters) fn(dt);

    // The custom-layer matrix is also relative to the center elevation.
    const mc = maplibregl.MercatorCoordinate.fromLngLat(this.lngLat, this.altitude - (this.map.transform.elevation ?? 0));
    const s = mc.meterInMercatorCoordinateUnits();
    const l = new THREE.Matrix4()
      .makeTranslation(mc.x, mc.y, mc.z)
      .scale(new THREE.Vector3(s, -s, s))
      .multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    // MapLibre gives one combined matrix. Split it into a view at the real eye position plus a
    // projection, so lighting and specular highlights are computed from where the viewer is
    // (otherwise three assumes the eye sits at the scene origin and paints bright streaks there).
    const M = new THREE.Matrix4().fromArray(matrix).multiply(l);
    const e = new THREE.Vector4(0, 0, 1, 0).applyMatrix4(M.clone().invert());
    if (Math.abs(e.w) > 1e-12) {
      const eye = new THREE.Vector3(e.x / e.w, e.y / e.w, e.z / e.w);
      this.camera.matrixWorld.makeTranslation(eye.x, eye.y, eye.z);
      this.camera.matrixWorldInverse.makeTranslation(-eye.x, -eye.y, -eye.z);
      this.camera.projectionMatrix = M.multiply(new THREE.Matrix4().makeTranslation(eye.x, eye.y, eye.z));
    } else {
      this.camera.matrixWorld.identity();
      this.camera.matrixWorldInverse.identity();
      this.camera.projectionMatrix = M;
    }
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();

    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
    // three.js leaves texture-upload flags and bindings that break MapLibre's tile uploads.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    if (gl.bindVertexArray) gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.map.painter?.context?.setDirty?.();
    this.map.triggerRepaint();
  }
}

// A camera-facing quad. THREE.Sprite does not billboard under MapLibre's combined projection
// matrix, so these are plain planes turned toward the map bearing every frame (see faceCamera).
export function billboard(map, opts = {}) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...opts }),
  );
  mesh.userData.billboard = true;
  return mesh;
}

export function faceCamera(site, group) {
  const b = (-site.map.getBearing() * Math.PI) / 180;
  for (const o of group.children) if (o.userData.billboard) o.rotation.y = b;
}

// Canvas texture helper.
export function canvasTexture(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  // Phones: GPU memory is tight (iOS drops the WebGL context), so halve big textures.
  let src = c;
  if (innerWidth <= 640 && w * h > 1024 * 1024) {
    src = document.createElement("canvas");
    src.width = w >> 1;
    src.height = h >> 1;
    src.getContext("2d").drawImage(c, 0, 0, src.width, src.height);
  }
  const t = new THREE.CanvasTexture(src);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Deterministic random so the scene is the same on every visit.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Low, warm sun with sky fill. `azimuth` in degrees from north, clockwise; `elevation` in degrees.
export function addSun(site, { azimuth = 250, elevation = 8, color = 0xffb070, intensity = 2.6, range = 350 } = {}) {
  const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x5a4630, 0.9);
  site.scene.add(hemi);
  const sun = new THREE.DirectionalLight(color, intensity);
  const az = (azimuth * Math.PI) / 180;
  const el = (elevation * Math.PI) / 180;
  const d = 600;
  sun.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, -Math.cos(az) * Math.cos(el) * d);
  sun.castShadow = true;
  const s = innerWidth <= 640 ? 1024 : 2048; // phones: smaller shadow map
  sun.shadow.mapSize.set(s, s);
  Object.assign(sun.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: 1, far: 2000 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.4;
  site.scene.add(sun, sun.target);
  return { sun, hemi };
}

// A square of period ground draped over the terrain, fading out at the edges.
// Returns { mesh, drape() }; drape() returns true once every sample was available.
export function drapedGround(site, size, map, { segments = 110, lift = 1.2 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, segments, segments).rotateX(-Math.PI / 2);
  const alpha = canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, w * 0.32, w / 2, h / 2, w * 0.5);
    grad.addColorStop(0, "#fff");
    grad.addColorStop(1, "#000");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }, { srgb: false });
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, alphaMap: alpha, transparent: true, roughness: 1 }));
  mesh.receiveShadow = true;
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
      geo.computeVertexNormals();
      return ok;
    },
  };
}

// Seat each instance of an InstancedMesh on the terrain, plus offsetFn(i).
export function liftInstances(site, mesh, offsetFn = () => 0) {
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    v.setFromMatrixPosition(m);
    const y = site.groundAt(v.x, v.z);
    if (y == null) continue;
    m.elements[13] = y + offsetFn(i);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// Run `drape` whenever the origin altitude is known, and again after moves until it succeeds.
export function keepDraped(site, drape, minZoom = 13) {
  let done = false;
  site.onAltitude = () => (done = drape());
  site.map.on("moveend", () =>
    setTimeout(() => {
      if (!done && site.altitude != null && site.map.getZoom() > minZoom) done = drape();
    }, 1500),
  );
}

// Rising smoke columns (and optional fire glow) at given local points.
export function smokeColumns(site, points, { fire = true, height = 120 } = {}) {
  const tex = canvasTexture(64, 64, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(150,144,136,0.95)");
    grad.addColorStop(0.5, "rgba(120,114,106,0.5)");
    grad.addColorStop(1, "rgba(110,104,96,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const glowTex = canvasTexture(64, 64, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(255,170,60,1)");
    grad.addColorStop(0.4, "rgba(255,90,20,0.6)");
    grad.addColorStop(1, "rgba(255,60,10,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const group = new THREE.Group();
  site.root.add(group);
  const puffs = [];
  const r = rng(99);
  for (const p of points) {
    if (fire) {
      const glow = billboard(glowTex, { blending: THREE.AdditiveBlending });
      glow.scale.set(22, 16, 1);
      glow.userData.base = p;
      glow.userData.glow = true;
      group.add(glow);
      puffs.push({ s: glow, glow: true, p, t: r() * 10 });
    }
    for (let k = 0; k < 10; k++) {
      const s = billboard(tex);
      group.add(s);
      puffs.push({ s, p, life: k / 10, speed: 0.06 + r() * 0.04, drift: (r() - 0.5) * 6 });
    }
  }
  const update = (dt) => {
    if (!group.visible) return;
    faceCamera(site, group);
    for (const q of puffs) {
      const gy = site.groundAt(q.p[0], q.p[1]) ?? 0;
      if (q.glow) {
        q.t += dt;
        q.s.position.set(q.p[0], gy + 8, q.p[1]);
        const f = 0.8 + Math.sin(q.t * 9) * 0.1 + Math.sin(q.t * 23) * 0.06;
        q.s.scale.set(22 * f, 16 * f, 1);
        continue;
      }
      q.life += dt * q.speed;
      if (q.life > 1) q.life -= 1;
      const y = gy + 4 + q.life * height;
      q.s.position.set(q.p[0] + q.drift * q.life * 6 + q.life * q.life * 90, y, q.p[1] + q.life * 20);
      const sc = 16 + q.life * 95;
      q.s.scale.set(sc, sc, 1);
      q.s.material.opacity = Math.min(1, (1 - q.life) * 1.3) * Math.min(1, q.life * 6);
    }
  };
  site.onUpdate(update);
  return group;
}
