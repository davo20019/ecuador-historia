import { runStory, off } from "/story.js?v=5";
import { quitoLayer, ORIGIN as QUITO, PLAZA, UNIVERSITY_DOOR, BOLIVAR_AT, BOLIVAR_BEARING } from "@scenes/ch6-quito";
import { guayaquilLayer, ORIGIN as GYE, HOUSE as GYE_HOUSE } from "@scenes/ch6-guayaquil";
import { tarquiLayer, ORIGIN as TARQUI, CLASH } from "@scenes/ch6-tarqui";
import { riobambaLayer, ORIGIN as RIOBAMBA, CONVENT } from "@scenes/ch6-riobamba";

// Chapter 6: La Gran Colombia y la República, 1822–1830. Data for the shared story runtime.
// Coordinates are [lng, lat]. Routes are approximate.

const P = {
  bogota: [-74.07, 4.71],
  popayan: [-76.61, 2.44],
  pasto: [-77.28, 1.21],
  berruecos: [-77.15, 1.55],
  tulcan: [-77.72, 0.81],
  ibarra: [-78.12, 0.35],
  quito: [-78.512, -0.22],
  latacunga: [-78.62, -0.93],
  riobamba: [-78.65, -1.672],
  guaranda: [-79.0, -1.59],
  babahoyo: [-79.53, -1.8],
  guayaquil: [-79.879, -2.193],
  puna: [-80.15, -2.75],
  cuenca: [-79.005, -2.9],
  tarqui: [-79.034, -3.014],
  portete: [-79.107, -3.105],
  giron: [-79.146, -3.16],
  saraguro: [-79.24, -3.62],
  loja: [-79.2, -4.0],
  macara: [-79.95, -4.38],
  piura: [-80.63, -5.19],
  chimborazo: [-78.82, -1.47],
};

const ROUTES = {
  bolivarN: { color: "#ffd100", path: [P.pasto, P.tulcan, P.ibarra, P.quito] },
  bolivarS: { color: "#ffd100", dashed: true, path: [P.quito, P.latacunga, P.riobamba, P.guaranda, P.babahoyo, P.guayaquil] },
  sanmartin: { color: "#e8475d", dashed: true, path: [[-77.6, -12.0], [-79.6, -8.0], [-81.4, -4.6], [-80.6, -3.1], P.puna, P.guayaquil] },
  peru: { color: "#e8475d", path: [P.piura, P.macara, P.loja, P.saraguro, [-79.17, -3.45], [-79.27, -3.23], [-79.25, -3.15], P.giron] },
  colombia: { color: "#ffd100", path: [P.quito, P.latacunga, P.riobamba, [-78.85, -2.4], P.cuenca, P.tarqui, P.portete] },
  sucre1830: { color: "#ffd100", path: [P.bogota, [-75.3, 4.1], P.popayan, [-76.9, 1.9], P.berruecos] },
};

const PLACES = [
  ["quito", "Quito", true], ["guayaquil", "Guayaquil", true], ["cuenca", "Cuenca", true],
  ["pasto", "Pasto"], ["riobamba", "Riobamba"], ["loja", "Loja"], ["saraguro", "Saraguro"],
  ["giron", "Girón"], ["portete", "Portete de Tarqui", true], ["tarqui", "Tarqui"], ["piura", "Piura"],
  ["berruecos", "Berruecos (aprox.)", true], ["popayan", "Popayán"], ["bogota", "Bogotá"],
  ["chimborazo", "Chimborazo"], ["ibarra", "Ibarra"], ["babahoyo", "Babahoyo"],
];

const L = (o, dx, dz) => off(o, dx, dz);

// Close views: the map centre sits on the bare terrain, but the figures stand on the scene's ground
// (lifted above it) and their heads are higher still. Move the centre ahead along the view by
// h·tan(pitch) so a head h metres above the terrain lands in the middle of the view.
const lead = ([x, z], { bearing, pitch }, h) => {
  const k = h * Math.tan((pitch * Math.PI) / 180);
  const b = (bearing * Math.PI) / 180;
  return [x + Math.sin(b) * k, z - Math.cos(b) * k];
};

const STEPS = {
  intro: { cam: { center: [-78.7, -1.6], zoom: 6.1, pitch: 45, bearing: 0 }, year: "1822", places: ["quito", "guayaquil", "cuenca"], routes: [] },

  "q-entry": { cam: { center: L(QUITO, 130, -70), zoom: 18.0, pitch: 66, bearing: -140 }, year: "1822", places: [], routes: [], site: "quito", scene: "entry", sky: "day" },
  "q-bolivar": { cam: { center: L(QUITO, ...lead(BOLIVAR_AT, { bearing: BOLIVAR_BEARING, pitch: 78 }, 1.9)), zoom: 22.6, pitch: 78, bearing: BOLIVAR_BEARING }, year: "1822", places: [], routes: [], site: "quito", scene: "bolivar", sky: "day" },
  "q-ball": { cam: { center: L(QUITO, PLAZA[0], PLAZA[1]), zoom: 18.2, pitch: 66, bearing: -160 }, year: "1822", places: [], routes: [], site: "quito", scene: "ball", sky: "night" },

  "gye-bolivar": { cam: { center: L(GYE, 100, 76), zoom: 16.8, pitch: 64, bearing: -75 }, year: "1822", places: [], routes: [], site: "guayaquil", scene: "bolivar", sky: "day" },
  "gye-sanmartin": { cam: { center: L(GYE, 90, -20), zoom: 17.6, pitch: 66, bearing: -60 }, year: "1822", places: [], routes: [], site: "guayaquil", scene: "sanmartin", sky: "day" },
  "gye-interview": { cam: { center: L(GYE, GYE_HOUSE[0], GYE_HOUSE[1]), zoom: 19.2, pitch: 70, bearing: -80 }, year: "1822", places: [], routes: [], site: "guayaquil", scene: "interview", sky: "day" },
  "gye-depart": { cam: { center: L(GYE, 120, 60), zoom: 17.2, pitch: 64, bearing: -110 }, year: "1822", places: [], routes: [], site: "guayaquil", scene: "depart", sky: "night" },

  distrito: { cam: { center: [-78.9, -1.9], zoom: 6.3, pitch: 40, bearing: 0 }, year: "1824", places: ["quito", "guayaquil", "cuenca", "riobamba", "loja", "pasto", "ibarra", "babahoyo"], routes: ["bolivarN", "bolivarS"] },
  war: { cam: { center: [-79.35, -3.55], zoom: 7.1, pitch: 58, bearing: 15 }, year: "1829", places: ["cuenca", "loja", "saraguro", "giron", "tarqui", "piura", "guayaquil"], routes: ["peru", "colombia"] },

  "tq-night": { cam: { center: L(TARQUI, 75, -80), zoom: 19.2, pitch: 68, bearing: -140 }, year: "1829", places: [], routes: [], site: "tarqui", scene: "night", sky: "night" },
  "tq-attack": { cam: { center: L(TARQUI, 40, -52), zoom: 20.2, pitch: 70, bearing: -150 }, year: "1829", places: [], routes: [], site: "tarqui", scene: "attack", sky: "dusk" },
  "tq-cavalry": { cam: { center: L(TARQUI, CLASH[0], CLASH[1]), zoom: 20.6, pitch: 74, bearing: -60 }, year: "1829", places: [], routes: [], site: "tarqui", scene: "cavalry", sky: "day" },
  "tq-after": { cam: { center: L(TARQUI, 10, 20), zoom: 18.4, pitch: 68, bearing: -130 }, year: "1829", places: [], routes: [], site: "tarqui", scene: "after", sky: "day" },

  berruecos: { cam: { center: [-76.6, 2.0], zoom: 6.9, pitch: 55, bearing: -20 }, year: "1830", places: ["bogota", "popayan", "pasto", "berruecos", "quito"], routes: ["sucre1830"] },

  "q-1830": { cam: { center: L(QUITO, UNIVERSITY_DOOR[0] + 10, UNIVERSITY_DOOR[1]), zoom: 18.6, pitch: 68, bearing: -110 }, year: "1830", places: [], routes: [], site: "quito", scene: "assembly", sky: "day" },
  "rb-congress": { cam: { center: L(RIOBAMBA, 40, 40), zoom: 16.8, pitch: 72, bearing: -40 }, year: "1830", places: [], routes: [], site: "riobamba", scene: "congress", sky: "day" },
  "rb-constitution": { cam: { center: L(RIOBAMBA, CONVENT[0], CONVENT[1]), zoom: 18.7, pitch: 70, bearing: 125 }, year: "1830", places: [], routes: [], site: "riobamba", scene: "constitution", sky: "dusk" },

  outro: { cam: { center: [-78.7, -1.6], zoom: 5.9, pitch: 30, bearing: 0 }, year: "", places: ["quito", "guayaquil", "cuenca", "riobamba"], routes: [] },
};

runStory({
  points: P,
  places: PLACES,
  routes: ROUTES,
  steps: STEPS,
  sites: { quito: quitoLayer(), guayaquil: guayaquilLayer(), tarqui: tarquiLayer(), riobamba: riobambaLayer() },
  legend: [
    ["#ffd100", "Colombia (Bolívar, Sucre)"],
    ["#e8475d", "Perú"],
  ],
});
