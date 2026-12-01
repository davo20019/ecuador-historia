# Historia del Ecuador en 3D

Companion to [Ecuador Abierto](https://ecuadorabierto.com), served at `historia.ecuadorabierto.com`.
Scroll-driven chapters over 3D terrain of the Andes (MapLibre GL).

Like the main site, it stores no data: terrain (Mapzen Terrain Tiles on AWS Open Data) and
imagery (EOX Sentinel-2 cloudless 2016, CC BY 4.0) stream live from public tile services.
Only the story text and approximate route coordinates live in this repo.

## Chapters

1. Los pueblos antes de los incas
2. La conquista inca del norte
3. **La caída de Quito, 1527–1535** (built)
4. La Real Audiencia de Quito
5. Independencia: del 10 de agosto al Pichincha
6. La Gran Colombia y la República, 1822–1830

## Develop

    npm install
    npx wrangler dev --port 8840

## Deploy

    npx wrangler deploy

`wrangler.jsonc` routes the Worker to the `historia.ecuadorabierto.com` custom domain.
