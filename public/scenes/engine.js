// A three.js scene anchored to a real place on the MapLibre terrain.
// Local frame, in meters: +x east, +y up, +z south, origin at `lngLat` on the ground.
import * as THREE from "three";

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
    this.camera = new THREE.Camera();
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

  // MapLibre's queryTerrainElevation is relative to the camera's center elevation; make it absolute.
  absElevation(lngLat) {
    const e = this.map.queryTerrainElevation(lngLat);
    return e == null ? null : e + (this.map.transform.elevation ?? 0);
  }

  // Ground elevation in meters at a local point, relative to the origin. Null until terrain is loaded.
  groundAt(x, z) {
    const e = this.absElevation(this.toLngLat(x, z));
    if (e == null || this.altitude == null) return null;
    return e - this.altitude;
  }

  onUpdate(fn) {
    this.updaters.push(fn);
  }

  render(gl, matrix) {
    const visible = this.map.getZoom() >= this.minZoom;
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
    this.camera.projectionMatrix = new THREE.Matrix4().fromArray(matrix).multiply(l);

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

// Canvas texture helper.
export function canvasTexture(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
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
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: 1, far: 2000 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.4;
  site.scene.add(sun, sun.target);
  return { sun, hemi };
}
