import { runStory, off } from "/story.js?v=4";
import { cajamarcaLayer, ORIGIN as CAJAMARCA } from "@scenes/cajamarca";
import { quitoLayer, ORIGIN as QUITO } from "@scenes/quito";
import { tiocajasLayer, ORIGIN as TIOCAJAS } from "@scenes/tiocajas";
import { alvaradoLayer, ORIGIN as ALVARADO } from "@scenes/ch3-alvarado";
import { tumbesCoastLayer, tumbesTownLayer, ORIGIN_COAST as TUMBES_COAST, ORIGIN_TOWN as TUMBES_TOWN } from "@scenes/ch3-tumbes";

// Chapter 3: La caída de Quito, 1527–1535. Data for the shared story runtime (/story.js).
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
  qhapaq: { color: "#f5e6b8", path: QHAPAQ_NAN, dashed: true },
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
  // Tumbes (scenes/ch3-tumbes.js): the camera is over the sea, looking east-south-east at the beach.
  pizarro: { cam: { center: off(TUMBES_COAST, -100, -40), zoom: 18.2, pitch: 68, bearing: 112 }, year: "1532", places: [], routes: [], site: "tumbesCoast", scene: "landing" },
  // The ruined town; the camera is north of it over the river plain, looking toward the hills.
  tumbes: { cam: { center: off(TUMBES_TOWN, 20, 10), zoom: 18.4, pitch: 64, bearing: 190 }, year: "1532", places: [], routes: [], site: "tumbesTown", scene: "ruins" },
  piura: { cam: { center: [-79.6, -5.4], zoom: 6.6, pitch: 60, bearing: 10 }, year: "1532", places: ["tumbes", "sanMiguel", "cajamarca"], routes: ["qhapaq", "pizarro"] },
  "caj-arrive": { cam: { center: off(CAJAMARCA, 0, 0), zoom: 16.4, pitch: 62, bearing: -80 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "empty", sky: "day" },
  "caj-approach": { cam: { center: off(CAJAMARCA, 200, 30), zoom: 16.6, pitch: 70, bearing: -100 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "approach", sky: "day" },
  "caj-enter": { cam: { center: off(CAJAMARCA, 30, 20), zoom: 17, pitch: 68, bearing: -70 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "enter", sky: "dusk" },
  // Close view of Valverde and Atahualpa, side on. The centre sits ~9 m beyond them: the map centre is
  // on the bare terrain, their heads 3–4 m above it (measured so they land mid-screen).
  "caj-valverde": { cam: { center: off(CAJAMARCA, 3.3, 5.9), zoom: 22.2, pitch: 62, bearing: -55 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "valverde", sky: "dusk" },
  "caj-attack": { cam: { center: off(CAJAMARCA, 10, -10), zoom: 17.3, pitch: 64, bearing: -50 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "attack", sky: "dusk" },
  "caj-after": { cam: { center: off(CAJAMARCA, 0, 0), zoom: 16.8, pitch: 60, bearing: -110 }, year: "1532", places: [], routes: [], site: "cajamarca", scene: "after", sky: "night" },
  // The ransom room, behind the west hall (scenes/ch3-rescate.js). Camera over the town to the
  // west-northwest, looking toward the plaza.
  ransom: { cam: { center: off(CAJAMARCA, -96.8, -66.8), zoom: 21.1, pitch: 62, bearing: 142 }, year: "1533", places: [], routes: [], site: "cajamarca", scene: "ransom", sky: "day" },
  ruminahui: { cam: { center: [-78.9, -3.8], zoom: 5.9, pitch: 60, bearing: -10 }, year: "1533", places: ["cajamarca", "tomebamba", "quito", "llanganates"], routes: ["qhapaq", "ruminahui"] },
  benalcazar: { cam: { center: [-79.4, -3.3], zoom: 6.6, pitch: 62, bearing: 15 }, year: "1534", places: ["sanMiguel", "tomebamba", "ingapirca", "tiocajas"], routes: ["qhapaq", "benalcazar"] },
  "tio-lines": { cam: { center: off(TIOCAJAS, 40, 0), zoom: 16.7, pitch: 66, bearing: -15 }, year: "1534", places: [], routes: [], site: "tiocajas", scene: "lines" },
  // Close on the melee (scenes/tiocajas.js MELEE = [40, -22]): camera to the south-west, behind
  // the Cañari, looking north-east at the Inca front; the cavalry charges on the right.
  "tio-battle": { cam: { center: off(TIOCAJAS, 58, -27), zoom: 21.2, pitch: 72, bearing: 30 }, year: "1534", places: [], routes: [], site: "tiocajas", scene: "battle" },
  // The snowy pass (scenes/ch3-alvarado.js): camera to the west, over the lower slope, looking up
  // toward Chimborazo.
  alvarado: { cam: { center: off(ALVARADO, 20, 0), zoom: 19.2, pitch: 68, bearing: 80 }, year: "1534", places: [], routes: [], site: "alvarado", scene: "pass" },
  "quito-burn": { cam: { center: off(QUITO, 100, 0), zoom: 16.2, pitch: 66, bearing: -90 }, year: "1534", places: [], routes: [], site: "quito", scene: "burning", sky: "dusk" },
  "quito-arrive": { cam: { center: off(QUITO, 120, 250), zoom: 16.4, pitch: 64, bearing: -30 }, year: "1534", places: [], routes: [], site: "quito", scene: "arrive" },
  // Quito, June 1535 (scenes/quito.js "end"): the prisoners are led into the old plaza.
  end: { cam: { center: off(QUITO, -8, -12), zoom: 19.3, pitch: 64, bearing: -25 }, year: "1535", places: [], routes: [], site: "quito", scene: "end" },
  why: { cam: { center: [-78.4, -1.6], zoom: 6.2, pitch: 45, bearing: 0 }, year: "", places: ["quito", "tomebamba", "cajamarca"], routes: ["qhapaq", "pizarro", "ruminahui", "benalcazar", "benalcazar2", "alvarado"] },
  outro: { cam: { center: [-78.4, -1.6], zoom: 5.8, pitch: 30, bearing: 0 }, year: "", places: [], routes: [] },
};


runStory({
  points: P,
  places: PLACES,
  routes: ROUTES,
  steps: STEPS,
  sites: { cajamarca: cajamarcaLayer(), quito: quitoLayer(), tiocajas: tiocajasLayer(), tumbesCoast: tumbesCoastLayer(), tumbesTown: tumbesTownLayer(), alvarado: alvaradoLayer() },
  legend: [
    ["#ffd100", "Ejércitos incas"],
    ["#ff5a4e", "Españoles"],
    ["#ff9a3c", "Alvarado"],
    ["#f5e6b8", "Qhapaq Ñan"],
  ],
});
