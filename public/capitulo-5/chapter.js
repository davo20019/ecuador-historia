import { runStory, off } from "/story.js?v=6";
import { quito5Layer, ORIGIN as QUITO, xz } from "@scenes/ch5-quito";
import { guayaquilLayer, ORIGIN as GYE } from "@scenes/ch5-guayaquil";
import { pichinchaLayer, ORIGIN as PICH } from "@scenes/ch5-pichincha";

// Chapter 5: Independencia, 1809–1822. Data for the shared story runtime (/story.js).
// Coordinates are [lng, lat]. Routes are approximate.

// A point in Quito's street grid (u along the streets to the northeast, v to the southeast).
const Q = (u, v) => off(QUITO, ...xz(u, v));

const P = {
  quito: [-78.512, -0.22],
  guayaquil: [-79.88, -2.19],
  cuenca: [-79.005, -2.9],
  riobamba: [-78.65, -1.67],
  tapi: [-78.67, -1.69],
  latacunga: [-78.615, -0.93],
  ambato: [-78.62, -1.25],
  huachi: [-78.63, -1.3],
  guaranda: [-79.0, -1.59],
  tanizahua: [-79.03, -1.63],
  caminoReal: [-79.12, -1.72],
  babahoyo: [-79.53, -1.8],
  yaguachi: [-79.69, -2.1],
  machala: [-79.96, -3.26],
  cotopaxi: [-78.437, -0.68],
  chillos: [-78.45, -0.31],
  puengasi: [-78.495, -0.245],
  chillogallo: [-78.556, -0.278],
  pichincha: [-78.598, -0.171],
  ibarra: [-78.12, 0.35],
  pasto: [-77.28, 1.21],
  popayan: [-76.6, 2.44],
  lima: [-77.04, -12.05],
};

const ROUTES = {
  // The División Protectora de Quito, from Guayaquil up to the sierra (1820).
  protectora: { color: "#4fa3dc", path: [P.guayaquil, P.babahoyo, P.caminoReal, P.guaranda, P.ambato, P.huachi] },
  // Sucre's campaign of 1822: Machala, Cuenca, Riobamba, Latacunga, east of Cotopaxi, Los Chillos.
  sucre: {
    color: "#f4c400",
    path: [P.machala, [-79.6, -3.3], [-79.3, -3.1], P.cuenca, [-78.85, -2.3], P.riobamba, P.latacunga, [-78.43, -0.75], [-78.42, -0.5], P.chillos, P.puengasi, P.chillogallo],
  },
};

const PLACES = [
  ["quito", "Quito", true], ["guayaquil", "Guayaquil", true], ["cuenca", "Cuenca"], ["riobamba", "Riobamba"],
  ["latacunga", "Latacunga"], ["huachi", "Huachi"], ["tanizahua", "Tanizahua"], ["caminoReal", "Camino Real"],
  ["yaguachi", "Yaguachi"], ["machala", "Machala"], ["tapi", "Tapi"], ["cotopaxi", "Cotopaxi"], ["chillos", "Los Chillos"],
  ["chillogallo", "Chillogallo"], ["pichincha", "Pichincha"], ["ibarra", "Ibarra"], ["pasto", "Pasto"], ["popayan", "Popayán"],
];

// Each step: camera, year label, places, routes; 3D steps drive a site's phase.
const STEPS = {
  intro: { cam: { center: [-78.9, -1.5], zoom: 6.2, pitch: 40, bearing: 0 }, year: "", places: [], routes: [] },
  crisis1808: { cam: { center: [-78.55, -0.3], zoom: 8.6, pitch: 55, bearing: -10 }, year: "1808", places: ["quito", "pichincha", "cotopaxi"], routes: [] },
  "q-night": { cam: { center: Q(0, -25), zoom: 19.2, pitch: 68, bearing: -52 }, year: "1809", site: "quito", scene: "night1809", sky: "dusk" },
  "q-junta": { cam: { center: Q(0, 0), zoom: 17.2, pitch: 62, bearing: -60 }, year: "1809", site: "quito", scene: "junta1809" },
  fall1809: { cam: { center: [-78.3, 0.2], zoom: 6.4, pitch: 45, bearing: 0 }, year: "1809", places: ["quito", "guayaquil", "cuenca", "pasto", "popayan"], routes: [] },
  "q-attack": { cam: { center: Q(-72, -52), zoom: 19.3, pitch: 66, bearing: -142 }, year: "1810", site: "quito", scene: "attack1810" },
  "q-after": { cam: { center: Q(-75, -70), zoom: 19, pitch: 62, bearing: -120 }, year: "1810", site: "quito", scene: "after1810" },
  estado: { cam: { center: [-78.3, 0.05], zoom: 8.2, pitch: 55, bearing: 10 }, year: "1812", places: ["quito", "ibarra", "pasto"], routes: [] },
  "g-night": { cam: { center: off(GYE, -110, 95), zoom: 19.3, pitch: 64, bearing: -8 }, year: "1820", site: "gye", scene: "night1820", sky: "night" },
  "g-day": { cam: { center: off(GYE, -515, 320), zoom: 18.7, pitch: 68, bearing: -100 }, year: "1820", site: "gye", scene: "day1820" },
  huachi: { cam: { center: [-79.15, -1.75], zoom: 7.6, pitch: 60, bearing: 20 }, year: "1821", places: ["guayaquil", "yaguachi", "caminoReal", "tanizahua", "huachi", "quito"], routes: ["protectora"] },
  campaign: { cam: { center: [-78.95, -1.9], zoom: 6.9, pitch: 58, bearing: 15 }, year: "1822", places: ["machala", "cuenca", "tapi", "latacunga", "cotopaxi", "chillos", "quito"], routes: ["sucre"] },
  // Close on the column on the path (scenes/ch5-pichincha.js TRAIL), camera downslope to the
  // north-east looking back along it.
  "p-march": { cam: { center: off(PICH, -421, 638), zoom: 21, pitch: 71, bearing: -150 }, year: "1822", site: "pich", scene: "march", sky: "night", routes: [] },
  "p-dawn": { cam: { center: off(PICH, -315, 60), zoom: 19.2, pitch: 68, bearing: -60 }, year: "1822", site: "pich", scene: "dawn" },
  "p-contact": { cam: { center: off(PICH, 25, -20), zoom: 18.4, pitch: 60, bearing: -100 }, year: "1822", site: "pich", scene: "contact" },
  // Close on the Yaguachi firing line from its north end, Calderón in front of his company.
  // Close view of Calderón (at -41, 50, facing east). The centre sits ~13 m beyond him, up the slope:
  // the map centre is on the bare terrain, his head ~5 m above it (measured so he lands mid-screen).
  "p-crisis": { cam: { center: off(PICH, -54.5, 52.7), zoom: 22.3, pitch: 60, bearing: -100 }, year: "1822", site: "pich", scene: "crisis" },
  // Behind the Aragón, looking up the slope at the Albion's line.
  "p-albion": { cam: { center: off(PICH, -242, -216), zoom: 20.6, pitch: 70, bearing: -100 }, year: "1822", site: "pich", scene: "albion" },
  "p-rout": { cam: { center: off(PICH, 150, 20), zoom: 18.2, pitch: 66, bearing: -80 }, year: "1822", site: "pich", scene: "rout" },
  "q-cap": { cam: { center: off(QUITO, -680, 1050), zoom: 18.2, pitch: 64, bearing: 15 }, year: "1822", site: "quito", scene: "capitulation1822" },
  outro: { cam: { center: [-78.9, -1.5], zoom: 6, pitch: 30, bearing: 0 }, year: "", places: ["quito", "guayaquil", "cuenca"], routes: ["protectora", "sucre"] },
};

const quito = quito5Layer();
const pich = pichinchaLayer();
// The city is visible below the battlefield: show it as it was in 1822, empty streets, the fort
// on El Panecillo (not the 1809–1810 crowds of the earlier panels).
const pichPhase = pich.setPhase;
pich.setPhase = (p) => {
  quito.setPhase("city1822");
  pichPhase(p);
};

runStory({
  points: P,
  places: PLACES,
  routes: ROUTES,
  steps: STEPS,
  sites: { quito, pich, gye: guayaquilLayer() },
  legend: [
    ["#4fa3dc", "División Protectora (Guayaquil)"],
    ["#f4c400", "Ejército de Sucre, 1822"],
  ],
});
