# Building a chapter

Each chapter is a scroll story over a live 3D terrain map (MapLibre GL 4.7.1) with 3D scenes
(three.js 0.169) placed on the real terrain. Chapter 3 (`public/capitulo-3/`) is the reference:
read its `index.html`, `chapter.js`, and `public/scenes/cajamarca.js` before starting.

## Accuracy rules (the point of the project)

- Every story panel ends with a `<p class="src">` line naming its sources and linking to the
  chapter's `fuentes.html`.
- Use primary sources where they exist (chroniclers, archaeology reports, period documents) and
  respected secondary works. Cite author, work, year, and a URL when there is one.
- When sources disagree, say so in the panel. When nothing is known, say so.
- `fuentes.html` has a table for every scene: element / what the source says / what the model does,
  tagged `Fuente`, `Estimación` or `Desconocido` (copy the styles from `capitulo-3/fuentes.html`).
- Never invent names, numbers, dates or quotes. Approximate locations are fine if marked.
- Violence: show what happened, without gore (fallen figures, no blood).
- Spanish (Ecuador), plain and direct. Short panels: two short paragraphs at most.

## Realism (required)

Scenes must look realistic, not toy-like:

- No flat single colors: canvas textures with variation on every surface (stone courses, adobe,
  thatch, roof tiles, plaster, wood, cloth, earth, grass), MeshStandardMaterial with sensible
  roughness/metalness, per-instance tints for variety.
- Real proportions and period details from the sources: wall thickness, roof pitch and eaves,
  doorways and windows set into walls, steps, terraces, courtyards, plinths. Buildings seated on the
  terrain with foundations.
- People 1.5–1.7 m, varied skin and cloth tones, clothing and objects from the sources, natural
  spacing (rigid grids only for troops in formation), some idle variation.
- Period ground and vegetation that fit the place (no eucalyptus before the 1860s); water, smoke,
  fire where relevant.
- Sun direction and color for the time of day, shadows, hemisphere fill so nothing is pure black,
  matching sky.
- At least one close camera per scene (zoom 18–19.5 over open ground) plus a wider establishing view.
- Realism never invents facts: details not in the sources are marked as estimates.

## Files

```
public/
  story.js            runtime: runStory({ points, places, routes, steps, sites, legend })
  styles.css          shared styles (panels, .src, .place labels, legend)
  scenes/engine.js    SiteLayer, drapedGround, liftInstances, keepDraped, smokeColumns,
                      billboard/faceCamera, canvasTexture, rng, addSun
  scenes/figures.js   Crowd (instanced people/horses), at/cyl/sph/cap/merge geometry helpers,
                      checkerTunic, clothTexture
  capitulo-N/index.html   page: panels (<section class="step" data-step="...">) + importmap
  capitulo-N/chapter.js   data: points, places, routes, steps, sites -> runStory(...)
  capitulo-N/fuentes.html sources and model decisions
  scenes/<name>.js        one file per 3D scene, exporting ORIGIN and <name>Layer()
```

Do not edit `story.js`, `engine.js`, `figures.js` or `styles.css`: other chapters are being built
at the same time. If you need new figure types (clothing, uniforms, animals, boats), build them in
your own scene file and pass a parts array to `new Crowd(parent, parts, count, opts)`:
`parts = [{ geo, mat, tint?: true, skin?: true }]`, geometry in meters around the feet, forward = +z,
made with the exported `at, cyl, sph, cap, merge` helpers. Add page-specific CSS in a `<style>` in
your page. Prefix your scene file names with something unique to your chapter.

Figure conventions (figures.js v24): Crowd draws figures mirrored in x, so a part at local +x is the
figure's right hand (sword arm, lance) and anything a scene places beside that hand goes at local -x
rotated by the heading. Faces: use `faceGeo(y, z, { r, jaw, nose })` (`.skin` into the skin part,
`.dark` as its own dark part); its shading shell only shows on Crowd figures (or with
`shadeFaces(mat)` on a plain mesh). A second weapon per figure: tag its pieces with
`altWeapon(geos)` (and the main weapon with `altWeapon(geos, false)`), set `crowd.alt[i] = 1`.

## Scenes

A scene module exports `ORIGIN` ([lng, lat]) and a function returning
`{ layer: new SiteLayer({...}), setPhase(name) }`. Local frame: meters, +x east, +y up, +z south.
Follow `cajamarca.js` / `quito.js` / `tiocajas.js`:

- Build in `build(site)`: lights with `addSun`, the period ground with `drapedGround` (a canvas
  texture that hides the modern city), buildings, crowds. Drape and seat things with
  `keepDraped(site, () => { ground.drape(); liftInstances(...); return ok; })`.
- `site.groundAt(x, z)` gives terrain height relative to the origin (null until tiles load).
  Seat buildings on the lowest ground under their footprint and give them deep foundations
  (walls extending 6–10 m below) so slopes never show gaps. Set crowd.ground to
  `(x, z) => (site.groundAt(x, z) ?? 0) + 1.2` (the ground mesh is draped 1.2 m above terrain).
- Animate with `site.onUpdate(dt => ...)` and `Crowd.moveTo / route / place / fallen / visible`.
- `setPhase` must work when called before `build` ran (store it as pending, like the others).
- Smoke, fire, glows: use `billboard()` + `faceCamera()` (THREE.Sprite does not face the camera
  under MapLibre's projection).
- Keep triangle counts reasonable: thousands of figures are fine; crowds over 200 do not cast
  shadows (handled by Crowd).

## Steps and cameras

- A step with `site` and `scene` drives that scene's phase. Zoom 16–19.5, pitch 60–75.
- The camera sits behind `center` opposite to `bearing`, roughly
  `distance ≈ 600 m × 2^(17 − zoom)` away. Make sure it is over lower ground (a valley, a plain,
  the sea), never inside a mountain: MapLibre clamps the pitch/zoom if the camera would be under the
  terrain, and the view breaks. Look toward the mountains, not from them.
- Map-only steps (zoom 4–10) are fine for transitions between scenes, but most panels should
  show a 3D scene: the user wants the history shown, not only text.
- Each 3D site renders only when the view center is within ~8 km of its ORIGIN and zoom >= its
  minZoom, so several sites can share a page.

## Page

Copy `capitulo-3/index.html` as the template: head, fonts, maplibre css/js, `/styles.css`,
the `#map`, `#year`, `.top` header (with links to ecuadorabierto.com and `/`), the panels in
`<main id="story">`, and the importmap:

```html
<script type="importmap">
{ "imports": {
  "three": "https://unpkg.com/three@0.169.0/build/three.module.js",
  "three/addons/": "https://unpkg.com/three@0.169.0/examples/jsm/",
  "@scenes/engine": "/scenes/engine.js?v=23",
  "@scenes/figures": "/scenes/figures.js?v=24",
  "@scenes/<yours>": "/scenes/<yours>.js?v=1"
} }
</script>
<script type="module" src="/capitulo-N/chapter.js?v=1"></script>
```

Keep the engine/figures URLs exactly as above so the browser shares one copy. Bump your own
`?v=` when you change a file (the browser caches modules). End the chapter with an outro panel
linking to `/`, the previous and the next chapter.

## Testing

A dev server serves `public/` at http://localhost:8840 (`npx wrangler dev --port 8840` from the
repo root if it is not running). Open your page in the built-in browser in your own tab, scroll
each panel into view (`document.querySelector('[data-step=...]').scrollIntoView({block:'center'})`),
wait for the flight (~4 s, longer if the pane is hidden), check `window.__historia.map.getPitch()`
and `getZoom()` match the step (if not, the camera hit terrain: move it), check the console for
errors, and take a screenshot. A hidden pane throttles to ~1 fps; to see animations, step them by
calling `layer.updaters.forEach(u => u(0.05))` in a loop. `node --check file.js` catches syntax
errors.
