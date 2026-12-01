import { runStory, off } from "/story.js?v=6";
import { ch4QuitoLayer, ORIGIN as QUITO, W, CALLE_TALK } from "@scenes/ch4-quito";
import { ch4ObrajeLayer, ORIGIN as OBRAJE } from "@scenes/ch4-obraje";
import { ch4YaruquiLayer, ORIGIN as OYAMBARO, TEAM } from "@scenes/ch4-yaruqui";
import { ch4PichinchaLayer, ORIGIN as PICHINCHA } from "@scenes/ch4-pichincha";

// Chapter 4: La Real Audiencia de Quito, 1534–1808. Data for the shared story runtime (/story.js).
// Coordinates are [lng, lat].

// A point of colonial Quito in grid coordinates (u along the streets toward ESE, v toward NNE).
const Q = (u, v) => off(QUITO, ...W(u, v));

const P = {
  quito: [-78.512, -0.22],
  pasto: [-77.28, 1.21],
  popayan: [-76.61, 2.44],
  guayaquil: [-79.89, -2.19],
  cuenca: [-79.0, -2.9],
  loja: [-79.2, -4.0],
  jaen: [-78.81, -5.71],
  borja: [-77.55, -4.47],
  baeza: [-77.88, -0.46],
  macas: [-78.12, -2.31],
  riobamba: [-78.65, -1.67],
  ambato: [-78.62, -1.24],
  latacunga: [-78.62, -0.93],
  obraje: [-78.5403, -1.2998],
  caraburo: [-78.3646, -0.0988],
  oyambaro: [-78.3284, -0.2034],
  pichincha: [-78.5667, -0.1627],
  pambamarca: [-78.21, -0.08],
  corazon: [-78.66, -0.53],
  cotopaxi: [-78.44, -0.68],
  ilinizas: [-78.71, -0.66],
  quilindana: [-78.33, -0.79],
  carihuairazo: [-78.75, -1.4],
  tungurahua: [-78.44, -1.47],
  chimborazo: [-78.82, -1.47],
  sangay: [-78.34, -2.0],
  azuay: [-78.95, -2.6],
  canar: [-78.75, -2.5],
  tarqui: [-79.04, -2.99],
};

const ROUTES = {
  base: { color: "#ffd100", path: [P.caraburo, P.oyambaro], width: 5 },
  // Schematic chain of triangles: alternating stations on the two cordilleras (not the real vertices).
  chainW: { color: "#f5e6b8", dashed: true, path: [P.caraburo, P.pichincha, P.oyambaro, P.corazon, P.cotopaxi, P.ilinizas, P.quilindana, P.carihuairazo, P.tungurahua, P.chimborazo, P.sangay, P.azuay, P.canar, P.tarqui] },
  chainE: { color: "#f5e6b8", dashed: true, path: [P.caraburo, P.pambamarca, P.oyambaro, P.pichincha, P.corazon, P.ilinizas, P.cotopaxi, P.carihuairazo, P.quilindana, P.tungurahua, P.chimborazo, P.azuay, P.tarqui] },
  lima: { color: "#ff9a3c", path: [P.obraje, P.riobamba, [-79.2, -2.3], P.guayaquil] },
};

const PLACES = [
  ["quito", "Quito", true], ["pasto", "Pasto"], ["popayan", "Popayán"], ["guayaquil", "Guayaquil"],
  ["cuenca", "Cuenca"], ["loja", "Loja"], ["jaen", "Jaén"], ["borja", "Maynas (Borja)"], ["baeza", "Quijos (Baeza)"],
  ["macas", "Macas"], ["riobamba", "Riobamba"], ["ambato", "Ambato"], ["latacunga", "Latacunga"],
  ["caraburo", "Caraburo"], ["oyambaro", "Oyambaro"], ["pichincha", "Pichincha", true], ["pambamarca", "Pambamarca"],
  ["cotopaxi", "Cotopaxi"], ["chimborazo", "Chimborazo"], ["tarqui", "Tarqui", true],
];

// Close views: the map centre sits on the bare terrain, but the figures stand on the scene's ground
// (lifted above it) and their heads are higher still. Move the centre ahead along the view by
// h·tan(pitch) so a head h metres above the terrain lands in the middle of the view.
const lead = ([x, z], { bearing, pitch }, h) => {
  const k = h * Math.tan((pitch * Math.PI) / 180);
  const b = (bearing * Math.PI) / 180;
  return [x + Math.sin(b) * k, z - Math.cos(b) * k];
};

const STEPS = {
  intro: { cam: { center: [-78.3, -1.4], zoom: 5.6, pitch: 40, bearing: 0 }, year: "", places: [], routes: [] },
  traza: { cam: { center: Q(-255, -226), zoom: 18.9, pitch: 62, bearing: -58 }, year: "1550", site: "quito", scene: "traza" },
  "audiencia-mapa": { cam: { center: [-78.2, -1.6], zoom: 5.5, pitch: 45, bearing: 0 }, year: "1563", places: ["quito", "pasto", "popayan", "guayaquil", "cuenca", "loja", "jaen", "borja", "baeza", "macas"], routes: [] },
  audiencia: { cam: { center: Q(-30, 0), zoom: 19.0, pitch: 66, bearing: -58 }, year: "1564", site: "quito", scene: "audiencia" },
  alcabalas: { cam: { center: Q(-20, 2), zoom: 18.9, pitch: 68, bearing: -62 }, year: "1592", site: "quito", scene: "alcabalas", sky: "night" },
  arana: { cam: { center: Q(-4, -8), zoom: 18.9, pitch: 64, bearing: -40 }, year: "1593", site: "quito", scene: "arana" },
  obraje: { cam: { center: off(OBRAJE, -6, -33), zoom: 20.1, pitch: 58, bearing: -6 }, year: "1665", site: "obraje", scene: "telares" },
  "obraje-recua": { cam: { center: off(OBRAJE, 18, 70), zoom: 18.7, pitch: 64, bearing: -15 }, year: "1700", site: "obraje", scene: "recua" },
  ciudad: { cam: { center: Q(-80, -60), zoom: 16.4, pitch: 68, bearing: -45 }, year: "1740", site: "quito", scene: "ciudad" },
  // The 1740 ground sits 9 m above the terrain (LIFT in ch4-quito): a lower zoom keeps the camera above it.
  calle: { cam: { center: off(QUITO, ...lead(W(...CALLE_TALK), { bearing: -58, pitch: 60 }, 10.5)), zoom: 21.6, pitch: 60, bearing: -58 }, year: "1740", site: "quito", scene: "calle" },
  quebrada: { cam: { center: Q(-200, -560), zoom: 18.5, pitch: 62, bearing: 12 }, year: "1740", site: "quito", scene: "quebrada" },
  mision: { cam: { center: [-78.45, -0.45], zoom: 8.6, pitch: 60, bearing: -20 }, year: "1736", places: ["quito", "caraburo", "oyambaro", "pichincha", "pambamarca", "cotopaxi"], routes: ["base"] },
  base: { cam: { center: off(OYAMBARO, TEAM[0] + 4, TEAM[1] + 10), zoom: 20.1, pitch: 62, bearing: 150 }, year: "1736", site: "yaruqui", scene: "base", routes: ["base"] },
  pichincha: { cam: { center: off(PICHINCHA, 58, 10), zoom: 19.8, pitch: 62, bearing: -80 }, year: "1737", site: "pichincha", scene: "hut" },
  triangulos: { cam: { center: [-78.55, -1.6], zoom: 7.5, pitch: 55, bearing: 10 }, year: "1739", places: ["quito", "pichincha", "cotopaxi", "chimborazo", "riobamba", "cuenca", "tarqui"], routes: ["base", "chainW", "chainE"] },
  piramides: { cam: { center: off(OYAMBARO, 1, -2), zoom: 19.8, pitch: 62, bearing: -25 }, year: "1742", site: "yaruqui", scene: "piramide" },
  legarda: { cam: { center: Q(-300, -226), zoom: 19.5, pitch: 60, bearing: 38 }, year: "1734", site: "quito", scene: "legarda" },
  estanco: { cam: { center: Q(-18, 316), zoom: 18.9, pitch: 66, bearing: -62 }, year: "1765", site: "quito", scene: "estanco", sky: "night" },
  barrios: { cam: { center: Q(-12, 0), zoom: 18.6, pitch: 64, bearing: -58 }, year: "1765", site: "quito", scene: "barrios", sky: "night" },
  fin: { cam: { center: Q(-60, -40), zoom: 15.6, pitch: 60, bearing: -45 }, year: "1808", site: "quito", scene: "ciudad" },
  outro: { cam: { center: [-78.3, -1.4], zoom: 5.8, pitch: 30, bearing: 0 }, year: "", places: [], routes: [] },
};
for (const s of Object.values(STEPS)) {
  s.places ??= [];
  s.routes ??= [];
}

const { map } = runStory({
  points: P,
  places: PLACES,
  routes: ROUTES,
  steps: STEPS,
  sites: { quito: ch4QuitoLayer(), obraje: ch4ObrajeLayer(), yaruqui: ch4YaruquiLayer(), pichincha: ch4PichinchaLayer() },
  legend: [
    ["#ffd100", "Base de Yaruquí"],
    ["#f5e6b8", "Triangulación (esquema)"],
  ],
});

// Night scenes: dim the satellite imagery so the terrain beyond the period ground is not lit like day.
const dim = () => {
  const id = document.querySelector(".step.active")?.dataset.step;
  const night = STEPS[id]?.sky === "night";
  if (!map.getLayer("satellite")) return;
  map.setPaintProperty("satellite", "raster-brightness-max", night ? 0.25 : 1);
  map.setPaintProperty("hillshade", "hillshade-exaggeration", night ? 0.1 : 0.35);
};
new MutationObserver(dim).observe(document.getElementById("story"), { subtree: true, attributes: true, attributeFilter: ["class"] });
map.on("load", dim);
