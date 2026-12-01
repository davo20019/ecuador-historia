// Story runtime shared by every chapter: a MapLibre 3D terrain map driven by scroll.
// A chapter passes its places, routes, steps and 3D site layers; each `.step` section in the
// page whose data-step matches a key in `steps` moves the camera there when it scrolls into view.
//
// Step fields:
//   cam     { center, zoom, pitch, bearing }   required
//   year    big label in the corner
//   places  keys of `places` to label
//   routes  keys of `routes` to draw (animated when they first appear)
//   site    key of `sites` whose 3D scene to drive, with `scene` = the phase name
//   sky     "day" | "dusk" | "night"
//
// Terrain and imagery stream live from public tile services; nothing is stored.

// Offset a [lng, lat] by meters east (dx) and south (dz).
export function off([lng, lat], dx, dz) {
  return [lng + dx / (111320 * Math.cos((lat * Math.PI) / 180)), lat - dz / 111320];
}

const SKIES = {
  day: { "sky-color": "#7fb2e5", "horizon-color": "#dfe9f3", "fog-color": "#dfe9f3" },
  dusk: { "sky-color": "#4f6fa8", "horizon-color": "#f2b27a", "fog-color": "#e7b48c" },
  night: { "sky-color": "#1b2540", "horizon-color": "#8a5a4a", "fog-color": "#4a3a40" },
};

/**
 * @param {object} o
 * @param {Record<string, [number, number]>} o.points  named [lng, lat]
 * @param {Array<[string, string, boolean?]>} o.places  [pointKey, label, isKey]
 * @param {Record<string, {color: string, path: Array<[number, number]>, dashed?: boolean, width?: number}>} o.routes
 * @param {Record<string, object>} o.steps
 * @param {Record<string, {layer: object, setPhase: (p: string) => void}>} o.sites
 * @param {Array<[string, string]>} [o.legend]  [color, label]
 */
export function runStory({ points = {}, places = [], routes = {}, steps, sites = {}, legend = [] }) {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const firstId = document.querySelector(".step")?.dataset.step;
  const start = steps[firstId]?.cam ?? Object.values(steps)[0].cam;

  // Phones: portrait screens see far less width than the wide shots were framed for, and 3x
  // screens would render 9x the pixels. Pull close shots back a little and cap the pixel ratio.
  const phone = innerWidth <= 640;
  // Without a working 3D canvas (WebGL blocked, or the GPU ran out of memory) hide the map so the
  // page falls back to the dark background with the text readable, and say why.
  const no3d = (msg) => {
    document.body.classList.add("no-3d");
    if (document.getElementById("glLost")) return;
    const el = document.createElement("div");
    el.id = "glLost";
    el.className = "gl-lost";
    el.innerHTML = msg;
    document.body.appendChild(el);
  };
  let map;
  try {
    map = new maplibregl.Map({
      container: "map",
      pixelRatio: Math.min(devicePixelRatio || 1, phone ? 1.75 : 2),
      center: start.center,
      zoom: start.zoom,
      pitch: start.pitch,
      bearing: start.bearing ?? 0,
      maxPitch: 80,
      // Portrait close-ups go up to 22.8 (MapLibre caps at 22; from 23 its terrain lookup throws).
      maxZoom: 22.8,
      interactive: false,
      attributionControl: { compact: true },
      style: {
        version: 8,
        sky: {
          ...SKIES.day,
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
  } catch {
    no3d("Este navegador no pudo iniciar el 3D. El texto de la historia sigue aquí.");
    const noop = new Proxy(() => noop, { get: () => noop });
    return { map: noop, go: () => {} };
  }

  // ---- Routes ----
  const drawn = new Set();
  const anims = new Map();
  const densify = (path, n = 30) => {
    const out = [];
    for (let i = 0; i < path.length - 1; i++) {
      const [a, b] = [path[i], path[i + 1]];
      for (let t = 0; t < n; t++) out.push([a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n]);
    }
    out.push(path[path.length - 1]);
    return out;
  };
  const lineData = (c) => ({ type: "Feature", geometry: { type: "LineString", coordinates: c }, properties: {} });
  const routeDefs = Object.fromEntries(Object.entries(routes).map(([k, v]) => [k, { width: v.dashed ? 2 : 4, ...v }]));

  function addRoutes() {
    for (const [id, def] of Object.entries(routeDefs)) {
      def.full = densify(def.path);
      map.addSource(`r-${id}`, { type: "geojson", data: lineData([def.full[0], def.full[0]]) });
      if (!def.dashed)
        map.addLayer({
          id: `r-${id}-glow`,
          type: "line",
          source: `r-${id}`,
          layout: { "line-cap": "round", "line-join": "round", visibility: "none" },
          paint: { "line-color": "#000", "line-width": def.width + 4, "line-opacity": 0.35, "line-blur": 2 },
        });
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
  const setVisible = (id, on) => {
    for (const l of [`r-${id}`, `r-${id}-glow`]) if (map.getLayer(l)) map.setLayoutProperty(l, "visibility", on ? "visible" : "none");
  };
  function animateRoute(id) {
    const def = routeDefs[id];
    const src = map.getSource(`r-${id}`);
    cancelAnimationFrame(anims.get(id));
    if (reduceMotion) return src.setData(lineData(def.full));
    const t0 = performance.now();
    const tick = (now) => {
      const f = Math.min(1, (now - t0) / 2600);
      src.setData(lineData(def.full.slice(0, Math.max(2, Math.ceil(def.full.length * f)))));
      if (f < 1) anims.set(id, requestAnimationFrame(tick));
    };
    anims.set(id, requestAnimationFrame(tick));
  }
  function showRoutes(ids = []) {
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

  // ---- Place labels (HTML markers; MapLibre writes opacity on the marker, so fade an inner element) ----
  const markers = {};
  for (const [key, label, isKey] of places) {
    const wrap = document.createElement("div");
    const el = document.createElement("div");
    el.className = "place" + (isKey ? " key" : "");
    el.textContent = label;
    wrap.appendChild(el);
    new maplibregl.Marker({ element: wrap, anchor: "left", offset: [-6, 0] }).setLngLat(points[key]).addTo(map);
    markers[key] = el;
  }
  const showPlaces = (keys = []) => {
    const want = new Set(keys);
    for (const [k, el] of Object.entries(markers)) el.classList.toggle("show", want.has(k));
  };

  if (legend.length) {
    const el = document.createElement("div");
    el.className = "legend";
    el.innerHTML = legend.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join("");
    document.body.appendChild(el);
  }

  // ---- Camera ----
  const yearEl = document.getElementById("year");
  let current = null;
  let first = true;

  function settle(stepId, cam, tries) {
    // Not "idle": 3D layers repaint every frame, so the map never goes idle.
    map.once("moveend", () =>
      setTimeout(() => {
        if (current !== stepId || tries <= 0) return;
        const offCam = Math.abs(map.getPitch() - cam.pitch) > 2 || Math.abs(map.getZoom() - cam.zoom) > 0.1;
        if (!offCam) return;
        settle(stepId, cam, tries - 1);
        map.easeTo({ ...cam, duration: reduceMotion ? 0 : 1200 });
      }, 1500),
    );
  }

  function go(stepId) {
    if (stepId === current) return;
    const s = steps[stepId];
    if (!s) return;
    current = stepId;
    // The story panel sits on the left on wide screens and mid-screen on phones: keep the action clear of it.
    const padding =
      innerWidth > 640 ? { left: Math.min(480, innerWidth * 0.4), top: 0, right: 0, bottom: 0 } : { top: 60, left: 0, right: 0, bottom: innerHeight * 0.4 };
    const cam = { bearing: 0, ...s.cam, padding };
    if (phone && cam.zoom > 12) cam.zoom -= Math.min(0.6, (cam.zoom - 12) * 0.15);
    // The first step jumps: flying while terrain is still loading drifts the camera.
    if (first || reduceMotion) map.jumpTo(cam);
    else map.flyTo({ ...cam, duration: 3200, essential: true, curve: 1.3 });
    // MapLibre clamps the camera when it arrives before the terrain has loaded; ease back after.
    settle(stepId, cam, 3);
    first = false;
    if (yearEl) yearEl.textContent = s.year ?? "";
    map.setSky({ ...map.getStyle().sky, ...SKIES[s.sky ?? "day"] });
    if (s.site) sites[s.site]?.setPhase(s.scene);
    showPlaces(s.places);
    showRoutes(s.routes);
    // Once the camera has arrived, get the next two panels ready while this one is read.
    const ready = () => setTimeout(() => current === stepId && prepareAfter(stepId), 400);
    if (map.isMoving()) map.once("moveend", ready);
    else ready();
  }

  // ---- Getting ahead of the reader ----
  // Fetch the map tiles around the next panels' cameras (into the browser cache, at low priority)
  // and build their 3D scenes, so scrolling on does not wait for downloads or freeze on a build.
  const prefetched = new Set();
  function tileUrls(cam) {
    const [lng, lat] = cam.center;
    const urls = [];
    const add = (tmpl, z, r) => {
      const n = 2 ** z;
      const x0 = Math.floor(((lng + 180) / 360) * n);
      const rad = (lat * Math.PI) / 180;
      const y0 = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
      for (let dx = -r; dx <= r; dx++)
        for (let dy = -r; dy <= r; dy++) urls.push(tmpl.replace("{z}", z).replace("{x}", x0 + dx).replace("{y}", y0 + dy));
    };
    const sat = map.getSource("satellite")?.tiles?.[0];
    const dem = map.getSource("dem")?.tiles?.[0];
    const zc = Math.round(cam.zoom) + 1; // 256 px tiles load one level above the map zoom
    if (sat) for (const [z, r] of [[14, 2], [13, 1], [12, 1], [11, 1], [10, 1]]) if (z <= Math.max(zc, 10)) add(sat, Math.min(z, zc), r);
    if (dem) for (const [z, r] of [[13, 1], [12, 1], [11, 1], [10, 1]]) if (z <= Math.max(zc, 10)) add(dem, Math.min(z, zc), r);
    return [...new Set(urls)];
  }
  function prepareAfter(stepId) {
    const ids = [...document.querySelectorAll(".step")].map((el) => el.dataset.step);
    const i = ids.indexOf(stepId);
    for (const id of ids.slice(i + 1, i + 3)) {
      const s = steps[id];
      if (!s) continue;
      for (const url of tileUrls(s.cam)) {
        if (prefetched.has(url)) continue;
        prefetched.add(url);
        fetch(url, { priority: "low" }).catch(() => {});
      }
      const layer = s.site && sites[s.site]?.layer;
      if (layer?.prebuild) (window.requestIdleCallback ?? setTimeout)(() => layer.prebuild(), { timeout: 1500 });
    }
  }

  // MapLibre 4 freezes terrain elevation during a flight and unfreezes it only when the flight
  // finishes. A flight interrupted by fast scrolling leaves it frozen at a stale value, which puts
  // every later camera inside the mountains. Unfreeze once the camera has stopped.
  map.on("moveend", () => {
    if (!map.isMoving() && map._elevationFreeze) {
      map._elevationFreeze = false;
      map.triggerRepaint();
    }
  });

  document.querySelector(".step")?.classList.add("active");

  map.on("load", () => {
    // The map never takes input, so the compact attribution would stay expanded over the story.
    document.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
    addRoutes();
    for (const site of Object.values(sites)) map.addLayer(site.layer);
    const els = [...document.querySelectorAll(".step")];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          els.forEach((el) => el.classList.toggle("active", el === e.target));
          go(e.target.dataset.step);
        }
      },
      // Phones: a panel takes over once it reaches the lower part of the screen, so it is read
      // there while the scene stays visible above it.
      { rootMargin: innerWidth > 640 ? "-45% 0px -45% 0px" : "-62% 0px -28% 0px" },
    );
    els.forEach((el) => io.observe(el));
    if (firstId) go(firstId);
  });

  // If the GPU drops the context (phones under memory pressure), say so instead of a frozen map.
  map.getCanvas().addEventListener("webglcontextlost", () =>
    no3d('Tu dispositivo se quedó sin memoria para el 3D. <a href="">Recargar</a>'),
  );
  map.getCanvas().addEventListener("webglcontextrestored", () => {
    document.body.classList.remove("no-3d");
    document.getElementById("glLost")?.remove();
  });

  // Debug handle for the console and for tests.
  window.__historia = { map, go, steps, sites };
  return { map, go };
}
