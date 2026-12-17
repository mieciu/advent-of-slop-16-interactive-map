# Serek Słodowiecki · District Atlas

[Open the interactive map](https://mieciu.github.io/advent-of-slop-16-interactive-map/)

A browser-based 3D neighbourhood map of Warsaw. Start at the triangle bounded by Sacharowa, Marymoncka and Żeromskiego. Select a landmark in the directory or on the map to fly to it. Drag to orbit, Shift-drag to pan and scroll to zoom. On a touchscreen, drag with one finger and pan or pinch with two.

Choose **Summer** or **Winter** in the map toolbar. Winter simulates snow on the ground and rooftops, changes the sky and lighting, and replaces the leafy tree portraits with bare branches. Both seasons work in the aerial views and on foot.

**GTA walk** starts on the plaza facing the southern Słodowiec metro entrance. Walk with WASD, turn with a mouse drag or the arrow keys, and use the movement pad and a second finger to look around on touchscreens. Walking follows ground elevations and stops at building footprints and pond boundaries. **Exit walk** or Escape restores the previous map camera.

## Coverage and expansion plan

| Stage | Area | Geometry and checks |
| --- | --- | --- |
| 1 · Residential core | Słodowiec City, Sacharowa and Marymoncka 6 | Check street alignment and building outlines from overhead. Inspect the different roof levels, courtyard spaces and street-facing elevations at an oblique angle. |
| 2 · Valley | Dolinka Marymoncka and the Marymoncka crossing | Carry the same metre coordinate system into the park. Sample ground and canopy separately. Compare the paths and valley floor to the aerial photograph with trees switched off. |
| 3 · Ponds | Park Stawy Kellera | Preserve both pond outlines and the island. Check the banks at close range and verify the full route between the landmarks without a scene reload. |
| Next expansion | One adjoining block at a time | Acquire an overlapping survey tile. Align the shared streets, terrain and building IDs at the seam. Validate roofs and façades against dated photographs before adding a landmark. Load distant tiles at lower detail and repeat the desktop and mobile checks. |

The detailed area covers about 1.95 × 1.56 km and contains 2,084 mapped building volumes. Of these, 1,364 use matched LoD2 geometry, 46 use roof sections reconstructed from the surface survey, and 674 use simplified footprint extrusions. A wider aerial image provides context at its edges. The local scene uses metres east and south of 20.964° E, 52.277° N. Heights are metres relative to a 90 m elevation datum offset. Everything needed to explore is bundled with the site.

## Sources and reconstruction

- Aerial photographs for the ground and rooftops come from GUGiK’s standard- and high-resolution orthophoto services. [Polish national orthophotomap](https://www.geoportal.gov.pl/pl/dane/ortofotomapa-orto/)
- Ground elevations and above-ground surface measurements come from the 2025 Warsaw surveys in PL-EVRF2007-NH, sheets N-34-138-B-b-4-1 through 4-4. Canopy positions and sizes are estimated from local surface peaks and the vegetation visible in the imagery. [Terrain model](https://www.geoportal.gov.pl/pl/dane/numeryczny-model-terenu-nmt/) · [Surface model](https://www.geoportal.gov.pl/pl/dane/numeryczny-model-pokrycia-terenu-nmpt/)
- Building outlines, addresses, storey tags, streets and shorelines are © OpenStreetMap contributors, available under ODbL 1.0. The derived vector layers are available as [building data](./public/map/buildings.json) and [street and water data](./public/map/map.json). [OpenStreetMap](https://www.openstreetmap.org/#map=17/52.2761/20.9629) · [Copyright and licence](https://www.openstreetmap.org/copyright)
- Roof planes and eaves adapt the GUGiK Warsaw 2017 LoD2 models where the footprints and heights agree with the newer survey. Słodowiec City and Marymoncka 6 use terraces fitted to the 2025 surface model. Other buildings use the mapped footprint and a surveyed or estimated height. [Warsaw CityGML archive](https://opendata.geoportal.gov.pl/InneDane/Budynki3D/LOD2/1465_gml.zip) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Façade paint estimates for 579 building volumes use RGB laser returns classified as building surfaces, sampled around footprint edges between the ground and the eaves. Where wall samples are insufficient, the model uses an approximate material. [GUGiK laser survey, 27 April 2025, dataset 83230](https://www.geoportal.gov.pl/pl/dane/dane-pomiarowe-lidar/)
- Roof-image alignment uses local offsets on 176 volumes in the detailed centre. These correct for building lean in the aerial photograph.
- The landmark façades are original reconstructions. References show Słodowiec City’s graphite and amber street panels and white courtyard frames, and the light cladding, black railings and glass screens at Marymoncka. [Słodowiec City photographs](https://budowaroku.pl/pdf/Budowa_Roku_2015_katalog.pdf#page=20) · [Marymoncka construction photographs](https://www.modzelewskirodek.com.pl/marnymoncka/) · [Apartamenty Marymoncka](https://www.apartamentymarymoncka.pl/)
- Willa Aero and Willa Fiore use materials based on their developers’ references. [Willa Aero](https://www.cornatti.pl/willa-aero/) · [Willa Fiore](https://modernbau.pl/investments/willa-fiore-stare-bielany/)
- Both Słodowiec metro pavilions follow their individual OSM outlines and the 2025 roof-height profiles. The entry, fascia, glazing and stone textures are rectified and cropped adaptations of *Metro słodowiec1.JPG* by Adamon, 23 April 2008. The door texture also mirrors an unobstructed door leaf. These historic photographic details are used on both reconstructions. [Entrance photograph](https://commons.wikimedia.org/wiki/File:Metro_s%C5%82odowiec1.JPG) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- Słodowiec City’s balcony bays and shop glazing use perspective-corrected crops of Raf24~commonswiki’s street photograph. The crops are rearranged into a repeating façade, with neutral variants for some panels. Other apartment blocks use selected glass details and scanned render over their reconstructed layouts. [Żeromskiego, WAW.jpg](https://commons.wikimedia.org/wiki/File:%C5%BBeromskiego,_WAW.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- In walking mode, OSM surface tags and approximate path widths place scanned materials underfoot. The scans show representative materials. Their colour, normal and occlusion maps are combined for local detail, while the Warsaw orthophoto supplies larger shadows and road markings. [Asphalt](https://polyhaven.com/a/asphalt_04) · [Brick pavers](https://polyhaven.com/a/brick_pavement_04) · [Concrete slabs](https://polyhaven.com/a/concrete_pavement_02) · [Grass](https://polyhaven.com/a/leafy_grass) · [Gravel](https://polyhaven.com/a/gravel_road) · [Snow](https://polyhaven.com/a/snow_02) · [Plaster](https://polyhaven.com/a/grey_plaster_02) · [Poly Haven CC0 licence](https://polyhaven.com/license)
- The sky uses the upper hemisphere of a photographic panorama, colour-graded for winter and dusk. The ponds sample the same sky for reflections. [Kloofendal partly cloudy sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)
- The winter atlas uses the same tree models and camera angles with the leaf materials hidden. The seasonal snow cover is illustrative.
- Tree portraits were rendered from CC0 models at three viewing angles. They represent the observed canopy distribution. Species and individual branch arrangements are illustrative. [Tree Small 02](https://polyhaven.com/a/tree_small_02) · [Island Tree 01](https://polyhaven.com/a/island_tree_01)
- Local typefaces are Barlow Condensed and DM Sans under the SIL Open Font License. [Barlow Condensed](https://github.com/google/fonts/tree/main/ofl/barlowcondensed) · [DM Sans](https://github.com/google/fonts/tree/main/ofl/dmsans)

## Building and updating the map

Run `pnpm install --frozen-lockfile`, then `pnpm dev` for local development or `pnpm build` for a typechecked production build. Pushing to `main` publishes that build through GitHub Actions.

For a survey refresh, `python scripts/prepare_map.py INPUT public/map` prepares the baseline layers using NumPy, Pillow, pyproj, rasterio, SciPy and Shapely. Supply OSM API XML extracts under `INPUT/osm/`, the four 1 m terrain sheets under `INPUT/dtm/` and the four 0.5 m surface sheets under `INPUT/dsm/` as Arc/Info ASCII grids in EPSG:2180. The source rasters listed below are WMS GetMap JPEGs in EPSG:4326, with longitude and latitude ordered as west, south, east, north.

| File | Bounds | Pixels |
| --- | --- | --- |
| aerial.jpg | 20.9505, 52.2695, 20.9790, 52.2835 | 4096 × 3290 |
| core.jpg | 20.9565, 52.2730, 20.9715, 52.2805 | 4096 × 3340 |
| context.jpg | 20.9130, 52.2480, 21.0170, 52.3040 | 3072 × 2700 |

Run `python scripts/build_roofs.py INPUT/dsm CITYGML_DIRECTORY` after refreshing the footprints. The roof payload includes a fingerprint tying the geometry and wall edges to that revision of the building layer.

## How it was made

Built with TypeScript, Three.js and Vite by Codex (GPT-6.2 Astra) in T3 Code, with specialist Codex agents for building geometry, façades and alignment. The renderer batches the neighbourhood into shared meshes and uses instanced tree portraits so the city can run directly on GitHub Pages.

The Codex session counters at 2026-12-17 14:39 UTC, including the three building specialists, recorded 61,809,716 input tokens (61,187,043 cached) and 152,836 output tokens through the release build.
