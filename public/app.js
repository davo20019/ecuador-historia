import { cajamarcaLayer, ORIGIN as CAJAMARCA } from "@scenes/cajamarca";
import { quitoLayer, ORIGIN as QUITO } from "@scenes/quito";
import { tiocajasLayer, ORIGIN as TIOCAJAS } from "@scenes/tiocajas";

// Historia del Ecuador en 3D. Chapter 3: La caída de Quito, 1527–1535.
// Terrain and imagery stream live from public tile services; nothing is stored here.
// Coordinates are [lng, lat]. Routes are approximate, drawn along the Qhapaq Ñan.

const P = {
  cusco: [-71.97, -13.52],
  vilcas: [-73.95, -13.65],
  jauja: [-75.5, -11.78],
  huanucoPampa: [-76.6, -9.88],
  huamachuco: [-78.05, -7.82],
  cajamarca: [-78.51, -7.16],
  huancabamba: [-79.45, -5.24],
  tumbes: [-80.45, -3.57],
  sanMiguel: [-80.7, -4.9],
  motux: [-79.85, -6.45],
  loja: [-79.2, -4.0],
  tomebamba: [-79.0, -2.9],
  ingapirca: [-78.88, -2.54],
  tiocajas: [-78.74, -1.95],
  colta: [-78.76, -1.73],
  riobamba: [-78.65, -1.67],
  latacunga: [-78.62, -0.93],
  quito: [-78.51, -0.22],
  yahuarcocha: [-78.1, 0.37],
  puertoViejo: [-80.45, -1.05],
  chimborazo: [-78.82, -1.47],
  llanganates: [-78.33, -1.15],
};

const QHAPAQ_NAN = [
  P.cusco, P.vilcas, P.jauja, P.huanucoPampa, P.huamachuco, P.cajamarca,
  P.huancabamba, P.loja, P.tomebamba, P.ingapirca, P.tiocajas, P.riobamba,
  P.latacunga, P.quito, P.yahuarcocha,
];

const ROUTES = {
  generals: { color: "#ffd100", path: [P.quito, P.tomebamba, P.huancabamba, P.cajamarca, P.huamachuco, P.huanucoPampa, P.jauja, P.vilcas, P.cusco] },
  pizarro: { color: "#ff5a4e", path: [P.tumbes, P.sanMiguel, [-80.1, -5.3], P.motux, [-79.1, -6.85], P.cajamarca] },
  ruminahui: { color: "#ffd100", path: [P.cajamarca, P.huancabamba, P.loja, P.tomebamba, P.ingapirca, P.riobamba, P.latacunga, P.quito] },
  benalcazar: { color: "#ff5a4e", path: [P.sanMiguel, [-79.9, -4.3], P.loja, P.tomebamba, P.ingapirca, P.tiocajas] },
  benalcazar2: { color: "#ff5a4e", path: [P.tiocajas, P.riobamba, P.latacunga, P.quito] },
  alvarado: { color: "#ff9a3c", path: [P.puertoViejo, [-79.8, -1.15], [-79.25, -1.35], P.chimborazo, P.colta] },
};

const PLACES = [
  ["cusco", "Cusco"], ["cajamarca", "Cajamarca", true], ["tumbes", "Tumbes"],
  ["sanMiguel", "San Miguel de Piura"], ["tomebamba", "Tomebamba (Cuenca)"],
  ["ingapirca", "Ingapirca"], ["tiocajas", "Tiocajas", true], ["colta", "Santiago de Quito (Colta)"],
  ["quito", "Quito", true], ["yahuarcocha", "Yahuarcocha"], ["puertoViejo", "Puerto Viejo"],
  ["chimborazo", "Chimborazo"], ["llanganates", "Llanganates"], ["huamachuco", "Huamachuco"],
];

// Each step: camera, year label, places to show, and routes drawn (animated when newly added).
const STEPS = {
  intro: { cam: { center: [-77.5, -6.5], zoom: 4.6, pitch: 40, bearing: 0 }, year: "", places: [], routes: [] },
  qhapaq: { cam: { center: [-76.8, -6.6], zoom: 4.9, pitch: 55, bearing: -15 }, year: "1500", places: ["cusco", "cajamarca", "tomebamba", "quito", "yahuarcocha"], routes: ["qhapaq"] },
  huaynacapac: { cam: { center: [-78.75, -1.6], zoom: 7.2, pitch: 65, bearing: -20 }, year: "1527", places: ["tomebamba", "ingapirca", "quito", "chimborazo"], routes: ["qhapaq"] },
  civilwar: { cam: { center: [-76.2, -7.2], zoom: 4.8, pitch: 50, bearing: 20 }, year: "1532", places: ["quito", "tomebamba", "cajamarca", "huamachuco", "cusco"], routes: ["qhapaq", "generals"] },
  pizarro: { cam: { center: [-79.6, -5.4], zoom: 6.6, pitch: 60, bearing: 10 }, year: "1532", places: ["tumbes", "sanMiguel", "cajamarca"], routes: ["qhapaq", "pizarro"] },
  "caj-arrive": { cam: { center: off(CAJAMARCA, 0, 0), zoom: 16.4, pitch: 62, bearing: -80 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "empty", sky: "day" },
  "caj-approach": { cam: { center: off(CAJAMARCA, 200, 30), zoom: 16.6, pitch: 70, bearing: -100 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "approach", sky: "day" },
  "caj-enter": { cam: { center: off(CAJAMARCA, 30, 20), zoom: 17, pitch: 68, bearing: -70 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "enter", sky: "dusk" },
  "caj-valverde": { cam: { center: off(CAJAMARCA, 12, 10), zoom: 19.6, pitch: 74, bearing: -85 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "valverde", sky: "dusk" },
  "caj-attack": { cam: { center: off(CAJAMARCA, 10, -10), zoom: 17.3, pitch: 64, bearing: -50 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "attack", sky: "dusk" },
  "caj-after": { cam: { center: off(CAJAMARCA, 0, 0), zoom: 16.8, pitch: 60, bearing: -110 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "after", sky: "night" },
  ransom: { cam: { center: P.cajamarca, zoom: 9, pitch: 60, bearing: -30 }, year: "1533", places: ["cajamarca"], routes: ["qhapaq"] },
  ruminahui: { cam: { center: [-78.9, -3.8], zoom: 5.9, pitch: 60, bearing: -10 }, year: "1533", places: ["cajamarca", "tomebamba", "quito", "llanganates"], routes: ["qhapaq", "ruminahui"] },
  benalcazar: { cam: { center: [-79.4, -3.3], zoom: 6.6, pitch: 62, bearing: 15 }, year: "1534", places: ["sanMiguel", "tomebamba", "ingapirca", "tiocajas"], routes: ["qhapaq", "benalcazar"] },
  "tio-lines": { cam: { center: off(TIOCAJAS, 40, 0), zoom: 16.7, pitch: 66, bearing: -15 }, year: "1534", places: [], routes: [], site: "tiocajas", scene: "lines" },
  "tio-battle": { cam: { center: off(TIOCAJAS, 80, -10), zoom: 17.4, pitch: 64, bearing: -35 }, year: "1534", places: [], routes: [], site: "tiocajas", scene: "battle" },
  alvarado: { cam: { center: [-79.2, -1.35], zoom: 7.6, pitch: 66, bearing: 70 }, year: "1534", places: ["puertoViejo", "chimborazo", "colta", "tiocajas"], routes: ["benalcazar", "alvarado"] },
  "quito-burn": { cam: { center: off(QUITO, 100, 0), zoom: 16.2, pitch: 66, bearing: -90 }, year: "1534", places: [], routes: [], site: "quito", scene: "burning", sky: "dusk" },
  "quito-arrive": { cam: { center: off(QUITO, 120, 250), zoom: 16.4, pitch: 64, bearing: -30 }, year: "1534", places: [], routes: [], site: "quito", scene: "arrive" },
  end: { cam: { center: [-78.45, -0.75], zoom: 8.2, pitch: 65, bearing: 10 }, year: "1535", places: ["quito", "llanganates"],routes: ["qhapaq"] },
  why: { cam: { center: [-78.4, -1.6], zoom: 6.2, pitch: 45, bearing: 0 }, year: "", places: ["quito", "tomebamba", "cajamarca"], routes: ["qhapaq", "pizarro", "ruminahui", "benalcazar", "benalcazar2", "alvarado"] },
  outro: { cam: { center: [-78.4, -1.6], zoom: 5.8, pitch: 30, bearing: 0 }, year: "", places: [], routes: [] },
};

// Offset a [lng, lat] by meters east (dx) and south (dz).
function off([lng, lat], dx, dz) {
  return [lng + dx / (111320 * Math.cos((lat * Math.PI) / 180)), lat - dz / 111320];
}

const SKIES = {
  day: { "sky-color": "#7fb2e5", "horizon-color": "#dfe9f3", "fog-color": "#dfe9f3" },
  dusk: { "sky-color": "#4f6fa8", "horizon-color": "#f2b27a", "fog-color": "#e7b48c" },
  night: { "sky-color": "#1b2540", "horizon-color": "#8a5a4a", "fog-color": "#4a3a40" },
};

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const map = new maplibregl.Map({
  container: "map",
  center: STEPS.intro.cam.center,
  zoom: STEPS.intro.cam.zoom,
  pitch: STEPS.intro.cam.pitch,
  maxPitch: 80,
  interactive: false,
  attributionControl: { compact: true },
  style: {
    version: 8,
    sky: {
      "sky-color": "#7fb2e5",
      "horizon-color": "#dfe9f3",
      "fog-color": "#dfe9f3",
      "sky-horizon-blend": 0.5,
      "horizon-fog-blend": 0.6,
      "fog-ground-blend": 0.85,
    },
    sources: {
      satellite: {
        type: "raster",
        tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"],
        tileSize: 256,
        maxzoom: 14,
        attribution:
          '<a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless</a> by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016)',
      },
      dem: {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 13,
        encoding: "terrarium",
        attribution:
          'Relieve: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen Terrain Tiles</a>',
      },
      hillshadeDem: {
        type: "raster-dem",
        tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 13,
        encoding: "terrarium",
      },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#0b2545" } },
      { id: "satellite", type: "raster", source: "satellite", paint: { "raster-saturation": -0.15, "raster-contrast": 0.1 } },
      {
        id: "hillshade",
        type: "hillshade",
        source: "hillshadeDem",
        paint: { "hillshade-exaggeration": 0.35, "hillshade-shadow-color": "#0b2545" },
      },
    ],
    terrain: { source: "dem", exaggeration: 1 },
  },
});

// Route layers: one source per route, drawn progressively with a growing slice of points.
const drawn = new Set();
const anims = new Map();

function densify(path, stepsPerSeg = 30) {
  const out = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = [path[i], path[i + 1]];
    for (let t = 0; t < stepsPerSeg; t++) {
      const f = t / stepsPerSeg;
      out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
  }
  out.push(path[path.length - 1]);
  return out;
}

const routeDefs = {
  qhapaq: { color: "#f5e6b8", path: QHAPAQ_NAN, dashed: true, width: 2 },
  ...Object.fromEntries(Object.entries(ROUTES).map(([k, v]) => [k, { ...v, width: 4 }])),
};

function lineData(coords) {
  return { type: "Feature", geometry: { type: "LineString", coordinates: coords }, properties: {} };
}

function addRoutes() {
  for (const [id, def] of Object.entries(routeDefs)) {
    def.full = densify(def.path);
    map.addSource(`r-${id}`, { type: "geojson", data: lineData([def.full[0], def.full[0]]) });
    if (!def.dashed) {
      map.addLayer({
        id: `r-${id}-glow`,
        type: "line",
        source: `r-${id}`,
        layout: { "line-cap": "round", "line-join": "round", visibility: "none" },
        paint: { "line-color": "#000", "line-width": def.width + 4, "line-opacity": 0.35, "line-blur": 2 },
      });
    }
    map.addLayer({
      id: `r-${id}`,
      type: "line",
      source: `r-${id}`,
      layout: { "line-cap": "round", "line-join": "round", visibility: "none" },
      paint: {
        "line-color": def.color,
        "line-width": def.width,
        ...(def.dashed ? { "line-dasharray": [2, 2], "line-opacity": 0.8 } : {}),
      },
    });
  }
}

function setVisible(id, on) {
  for (const layer of [`r-${id}`, `r-${id}-glow`]) {
    if (map.getLayer(layer)) map.setLayoutProperty(layer, "visibility", on ? "visible" : "none");
  }
}

function animateRoute(id) {
  const def = routeDefs[id];
  const src = map.getSource(`r-${id}`);
  cancelAnimationFrame(anims.get(id));
  if (reduceMotion) return src.setData(lineData(def.full));
  const duration = 2600;
  const start = performance.now();
  const tick = (now) => {
    const f = Math.min(1, (now - start) / duration);
    const n = Math.max(2, Math.ceil(def.full.length * f));
    src.setData(lineData(def.full.slice(0, n)));
    if (f < 1) anims.set(id, requestAnimationFrame(tick));
  };
  anims.set(id, requestAnimationFrame(tick));
}

function showRoutes(ids) {
  const want = new Set(ids);
  for (const id of Object.keys(routeDefs)) {
    if (want.has(id)) {
      setVisible(id, true);
      if (!drawn.has(id)) {
        drawn.add(id);
        animateRoute(id);
      }
    } else {
      setVisible(id, false);
      drawn.delete(id);
    }
  }
}

// Places.
const markers = {};
for (const [key, label, isKey] of PLACES) {
  // MapLibre writes opacity on the marker element itself, so fade an inner element instead.
  const wrap = document.createElement("div");
  const el = document.createElement("div");
  el.className = "place" + (isKey ? " key" : "");
  el.textContent = label;
  wrap.appendChild(el);
  markers[key] = { el, marker: new maplibregl.Marker({ element: wrap, anchor: "left", offset: [-6, 0] }).setLngLat(P[key]).addTo(map) };
}
function showPlaces(keys) {
  const want = new Set(keys);
  for (const [k, { el }] of Object.entries(markers)) el.classList.toggle("show", want.has(k));
}

// Burning Quito: a pulsing glow drawn as HTML so it sits on top of the 3D terrain.
const fireEl = document.createElement("div");
fireEl.className = "fire";
new maplibregl.Marker({ element: fireEl }).setLngLat(P.quito).addTo(map);

// Legend.
const legend = document.createElement("div");
legend.className = "legend";
legend.innerHTML =
  '<span><i style="background:#ffd100"></i>Ejércitos incas</span>' +
  '<span><i style="background:#ff5a4e"></i>Españoles</span>' +
  '<span><i style="background:#ff9a3c"></i>Alvarado</span>' +
  '<span><i style="background:#f5e6b8"></i>Qhapaq Ñan</span>';
document.body.appendChild(legend);

const yearEl = document.getElementById("year");
let current = null;
let first = true;

function settle(stepId, cam, tries) {
  // Not "idle": the 3D layer repaints every frame, so the map never goes idle.
  map.once("moveend", () => setTimeout(() => {
    if (current !== stepId || tries <= 0) return;
    const off = Math.abs(map.getPitch() - cam.pitch) > 2 || Math.abs(map.getZoom() - cam.zoom) > 0.1;
    if (!off) return;
    settle(stepId, cam, tries - 1);
    map.easeTo({ ...cam, duration: reduceMotion ? 0 : 1200 });
  }, 1500));
}

function go(stepId) {
  if (stepId === current) return;
  current = stepId;
  const s = STEPS[stepId];
  if (!s) return;
  // The first step jumps: flying while terrain is still loading drifts the camera.
  // The story panel sits on the left on wide screens and mid-screen on phones: keep the action clear of it.
  const padding = innerWidth > 640 ? { left: Math.min(480, innerWidth * 0.4), top: 0, right: 0, bottom: 0 } : { top: 0, left: 0, right: 0, bottom: innerHeight * 0.45 };
  const cam = { ...s.cam, padding };
  if (first || reduceMotion) map.jumpTo(cam);
  else map.flyTo({ ...cam, duration: 3200, essential: true, curve: 1.3 });
  // MapLibre clamps the camera when it arrives before the terrain tiles have loaded.
  // Once the map settles, ease back to the intended view (a few tries).
  settle(stepId, cam, 3);
  first = false;
  yearEl.textContent = s.year;
  map.setSky({ ...map.getStyle().sky, ...SKIES[s.sky ?? "day"] });
  if (s.site) SITES[s.site].setPhase(s.scene);
  showPlaces(s.places);
  showRoutes(s.routes);
  fireEl.classList.toggle("show", !!s.burn);
}

document.querySelector(".step").classList.add("active");

const cajamarca = cajamarcaLayer();
const SITES = { cajamarca, quito: quitoLayer(), tiocajas: tiocajasLayer() };

// MapLibre 4 freezes terrain elevation during a flight and only unfreezes it when the flight
// finishes. A flight interrupted by fast scrolling leaves it frozen at a stale value, which puts
// every later camera inside the mountains. Unfreeze once the camera has stopped.
map.on("moveend", () => {
  if (!map.isMoving() && map._elevationFreeze) {
    map._elevationFreeze = false;
    map.triggerRepaint();
  }
});

map.on("load", () => {
  addRoutes();
  for (const site of Object.values(SITES)) map.addLayer(site.layer);
  const steps = [...document.querySelectorAll(".step")];
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        steps.forEach((el) => el.classList.toggle("active", el === e.target));
        go(e.target.dataset.step);
      }
    },
    { rootMargin: "-45% 0px -45% 0px" },
  );
  steps.forEach((el) => io.observe(el));
  go("intro");
});

// Debug handle for the console.
window.__historia = { map, go, STEPS, cajamarca, SITES };
