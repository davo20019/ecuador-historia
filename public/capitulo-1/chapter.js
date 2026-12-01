import { runStory, off } from "/story.js?v=2";
import { realAltoLayer, ORIGIN as REALALTO } from "@scenes/ch1-realalto";
import { tolitaLayer, ORIGIN as TOLITA } from "@scenes/ch1-tolita";
import { balsaLayer, ORIGIN as BALSA } from "@scenes/ch1-balsa";
import { cochasquiLayer, ORIGIN as COCHASQUI } from "@scenes/ch1-cochasqui";
import { pilalomaLayer, ORIGIN as PILALOMA } from "@scenes/ch1-pilaloma";

// Chapter 1: Los pueblos antes de los incas (c. 3500 a. C. – c. 1460). Coordinates are [lng, lat].
// Site positions are from published coordinates where they exist; the rest are marked approximate
// in /capitulo-1/fuentes.html.

const P = {
  realAlto: REALALTO,
  tolita: TOLITA,
  salango: [-80.835, -1.59],
  cochasqui: COCHASQUI,
  ingapirca: [-78.8761, -2.5403],
  quito: [-78.51, -0.22],
  tomebamba: [-79.0, -2.9],
  loja: [-79.2, -4.0],
  huancabamba: [-79.45, -5.24],
  caranqui: [-78.12, 0.33],
};

const ROUTES = {
  incas: { color: "#ffd100", path: [P.huancabamba, P.loja, P.tomebamba, P.ingapirca] },
};

const PLACES = [
  ["realAlto", "Real Alto", true],
  ["tolita", "La Tolita", true],
  ["salango", "Salango", true],
  ["cochasqui", "Cochasquí", true],
  ["ingapirca", "Ingapirca · Pilaloma", true],
  ["quito", "Quito"],
  ["tomebamba", "Tomebamba (Cuenca)"],
  ["caranqui", "Caranqui"],
];

const ALL = ["realAlto", "tolita", "salango", "cochasqui", "ingapirca", "quito"];

const STEPS = {
  intro: { cam: { center: [-79.2, -1.2], zoom: 6.1, pitch: 40, bearing: 0 }, year: "", places: ALL, routes: [] },
  "ra-aldea": { cam: { center: off(REALALTO, 20, 10), zoom: 16.3, pitch: 62, bearing: 70 }, year: "2500 a. C.", places: [], routes: [], site: "realalto", scene: "aldea" },
  "ra-plaza": { cam: { center: off(REALALTO, 0, 10), zoom: 18.4, pitch: 66, bearing: 15 }, year: "2500 a. C.", places: [], routes: [], site: "realalto", scene: "plaza" },
  "ra-casa": { cam: { center: off(REALALTO, 136, 132), zoom: 20.6, pitch: 72, bearing: 125 }, year: "2500 a. C.", places: [], routes: [], site: "realalto", scene: "casa" },
  pueblos: { cam: { center: [-79.4, -1.0], zoom: 6.6, pitch: 50, bearing: 10 }, year: "", places: [...ALL, "caranqui"], routes: [] },
  "tolita-isla": { cam: { center: off(TOLITA, 0, 0), zoom: 16.2, pitch: 62, bearing: -95 }, year: "100 d. C.", places: [], routes: [], site: "tolita", scene: "isla" },
  "tolita-oro": { cam: { center: off(TOLITA, 150, 23), zoom: 21, pitch: 63, bearing: -100 }, year: "100 d. C.", places: [], routes: [], site: "tolita", scene: "oro" },
  "manteno-mar": { cam: { center: off(BALSA, 60, 140), zoom: 19.7, pitch: 72, bearing: 80 }, year: "1400", places: [], routes: [], site: "balsa", scene: "comercio" },
  "manteno-1526": { cam: { center: off(BALSA, -14, 8), zoom: 19.4, pitch: 72, bearing: 10 }, year: "1526", places: [], routes: [], site: "balsa", scene: "ruiz" },
  cochasqui: { cam: { center: off(COCHASQUI, 0, 0), zoom: 16.1, pitch: 62, bearing: 30 }, year: "1400", places: [], routes: [], site: "cochasqui", scene: "piramides" },
  "cochasqui-rampa": { cam: { center: off(COCHASQUI, 0, -20), zoom: 18.9, pitch: 68, bearing: 15 }, year: "1400", places: [], routes: [], site: "cochasqui", scene: "rampa" },
  velasco: { cam: { center: [-78.4, -0.15], zoom: 8.4, pitch: 55, bearing: 20 }, year: "", places: ["quito", "cochasqui", "caranqui"], routes: [] },
  pilaloma: { cam: { center: off(PILALOMA, 5, -60), zoom: 18.0, pitch: 66, bearing: 80 }, year: "1200", places: [], routes: [], site: "pilaloma", scene: "patio" },
  "pilaloma-tumba": { cam: { center: off(PILALOMA, 0, -1), zoom: 20.7, pitch: 70, bearing: 70 }, year: "1200", places: [], routes: [], site: "pilaloma", scene: "tumba" },
  incas: { cam: { center: [-79.2, -3.4], zoom: 6.9, pitch: 55, bearing: -10 }, year: "1460", places: ["ingapirca", "tomebamba", "quito"], routes: ["incas"] },
  outro: { cam: { center: [-79.2, -1.2], zoom: 5.8, pitch: 30, bearing: 0 }, year: "", places: [], routes: [] },
};

runStory({
  points: P,
  places: PLACES,
  routes: ROUTES,
  steps: STEPS,
  sites: {
    realalto: realAltoLayer(),
    tolita: tolitaLayer(),
    balsa: balsaLayer(),
    cochasqui: cochasquiLayer(),
    pilaloma: pilalomaLayer(),
  },
  legend: [["#ffd100", "Avance inca, hacia 1460"]],
});
