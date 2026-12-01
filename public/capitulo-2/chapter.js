import { runStory, off } from "/story.js?v=3";
import { tomebambaLayer, ORIGIN as TOME } from "@scenes/ch2-tomebamba";
import { ingapircaLayer, ORIGIN as INGA } from "@scenes/ch2-ingapirca";
import { cochasquiLayer, ORIGIN as COCHA } from "@scenes/ch2-cochasqui";
import { yahuarcochaLayer, ORIGIN as YAHUAR } from "@scenes/ch2-yahuarcocha";
import { caranquiLayer, ORIGIN as CARANQUI } from "@scenes/ch2-caranqui";

// Chapter 2: La conquista inca del norte (c. 1460–1527). Data for the shared story runtime (/story.js).
// Coordinates are [lng, lat]. Routes are approximate, drawn along the Qhapaq Ñan.

const P = {
  cusco: [-71.97, -13.52],
  vilcas: [-73.95, -13.65],
  jauja: [-75.5, -11.78],
  huanucoPampa: [-76.6, -9.88],
  huamachuco: [-78.05, -7.82],
  cajamarca: [-78.51, -7.16],
  huancabamba: [-79.45, -5.24],
  loja: [-79.2, -4.0],
  saraguro: [-79.24, -3.62],
  tomebamba: [-78.996, -2.906],
  ingapirca: [-78.8756, -2.5422],
  riobamba: [-78.65, -1.67],
  latacunga: [-78.62, -0.93],
  quito: [-78.51, -0.22],
  cochasqui: [-78.3103, 0.0567],
  caranqui: [-78.1217, 0.3219],
  yahuarcocha: [-78.1, 0.375],
  pasto: [-77.28, 1.21],
  puna: [-80.17, -2.78],
  ambato: [-78.62, -1.25],
};

const QHAPAQ_NAN = [
  P.cusco, P.vilcas, P.jauja, P.huanucoPampa, P.huamachuco, P.cajamarca, P.huancabamba, P.loja, P.saraguro,
  P.tomebamba, P.ingapirca, P.riobamba, P.ambato, P.latacunga, P.quito, P.cochasqui, P.caranqui, P.pasto,
];

const ROUTES = {
  qhapaq: { color: "#f5e6b8", path: QHAPAQ_NAN, dashed: true },
  tupac: { color: "#ffd100", path: [P.cusco, P.vilcas, P.jauja, P.huanucoPampa, P.huamachuco, P.cajamarca, P.huancabamba, P.loja, P.saraguro, P.tomebamba] },
  tupacQuito: { color: "#ffd100", path: [P.tomebamba, P.ingapirca, P.riobamba, P.latacunga, P.quito] },
  huayna: { color: "#ffd100", path: [P.tomebamba, P.ingapirca, P.riobamba, P.latacunga, P.quito, P.cochasqui, P.caranqui, P.yahuarcocha, P.pasto] },
};

const PLACES = [
  ["cusco", "Cusco"], ["cajamarca", "Cajamarca"], ["tomebamba", "Tomebamba (Cuenca)", true],
  ["ingapirca", "Ingapirca (Hatun Cañar)", true], ["quito", "Quito", true], ["cochasqui", "Cochasquí"],
  ["caranqui", "Caranqui"], ["yahuarcocha", "Yahuarcocha"], ["pasto", "Pasto"], ["saraguro", "Saraguro"],
  ["loja", "Loja"], ["riobamba", "Riobamba"], ["ambato", "Ambato"],
];

const STEPS = {
  intro: { cam: { center: [-78.7, -1.6], zoom: 6.3, pitch: 45, bearing: 0 }, year: "", places: [], routes: [] },
  canari: { cam: { center: off(INGA, -25, 150), zoom: 19.5, pitch: 64, bearing: 60 }, year: "", places: [], routes: [], site: "ingapirca", scene: "canari" },
  tupac: { cam: { center: [-77.2, -7.8], zoom: 4.9, pitch: 50, bearing: -15 }, year: "1470", places: ["cusco", "cajamarca", "tomebamba", "quito"], routes: ["qhapaq", "tupac", "tupacQuito"] },
  war: { cam: { center: off(TOME, 20, -380), zoom: 17.8, pitch: 62, bearing: -15 }, year: "1470", places: [], routes: [], site: "tomebamba", scene: "war" },
  build: { cam: { center: off(TOME, -45, -35), zoom: 19.3, pitch: 62, bearing: 60 }, year: "1480", places: [], routes: [], site: "tomebamba", scene: "build" },
  ingapirca: { cam: { center: off(INGA, -10, 20), zoom: 18.7, pitch: 62, bearing: 70 }, year: "1500", places: [], routes: [], site: "ingapirca", scene: "inca" },
  height: { cam: { center: off(TOME, 0, -60), zoom: 16.7, pitch: 62, bearing: 0 }, year: "1515", places: [], routes: [], site: "tomebamba", scene: "height" },
  gold: { cam: { center: off(TOME, -6, -38), zoom: 19.5, pitch: 40, bearing: 180 }, year: "1515", places: [], routes: [], site: "tomebamba", scene: "gold" },
  north: { cam: { center: [-78.45, -0.9], zoom: 6.9, pitch: 60, bearing: 15 }, year: "1505", places: ["tomebamba", "quito", "cochasqui", "caranqui", "pasto"], routes: ["qhapaq", "huayna"] },
  cochasqui: { cam: { center: off(COCHA, -190, 20), zoom: 17.6, pitch: 64, bearing: 50 }, year: "1505", places: [], routes: [], site: "cochasqui", scene: "siege" },
  fortress: { cam: { center: off(YAHUAR, -190, 520), zoom: 17.7, pitch: 62, bearing: -90 }, year: "1510", places: [], routes: [], site: "yahuarcocha", scene: "fortress" },
  lake: { cam: { center: off(YAHUAR, 200, 135), zoom: 19.0, pitch: 64, bearing: -95 }, year: "1510", places: [], routes: [], site: "yahuarcocha", scene: "lake" },
  caranqui: { cam: { center: off(CARANQUI, -6, 2), zoom: 19.4, pitch: 58, bearing: 160 }, year: "1520", places: [], routes: [], site: "caranqui", scene: "pool" },
  death: { cam: { center: [-78.7, -1.4], zoom: 7.0, pitch: 60, bearing: -10 }, year: "1527", places: ["quito", "tomebamba", "cusco"], routes: ["qhapaq"] },
  funeral: { cam: { center: off(TOME, -70, -250), zoom: 18.6, pitch: 64, bearing: -20 }, year: "1527", places: [], routes: [], site: "tomebamba", scene: "mourning", sky: "dusk" },
  split: { cam: { center: [-76.0, -7.0], zoom: 4.8, pitch: 50, bearing: 15 }, year: "1529", places: ["cusco", "quito", "tomebamba", "ambato"], routes: ["qhapaq"] },
  outro: { cam: { center: [-78.4, -1.6], zoom: 5.8, pitch: 30, bearing: 0 }, year: "", places: [], routes: [] },
};

runStory({
  points: P,
  places: PLACES,
  routes: ROUTES,
  steps: STEPS,
  sites: {
    tomebamba: tomebambaLayer(),
    ingapirca: ingapircaLayer(),
    cochasqui: cochasquiLayer(),
    yahuarcocha: yahuarcochaLayer(),
    caranqui: caranquiLayer(),
  },
  legend: [
    ["#ffd100", "Ejércitos incas"],
    ["#f5e6b8", "Qhapaq Ñan"],
  ],
});
