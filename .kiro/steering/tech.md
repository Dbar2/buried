---
inclusion: always
---

# Tech

## Stack

| Part | Choice |
|---|---|
| Web shell | Vite + React + TypeScript |
| 2D map in the Studio | MapLibre GL JS (today's map for plate alignment and review) |
| Explorer 3D | Unity 6 (6000.3.26f1), URP, WebGL build, embedded in the web shell |
| Hero props, video stills | Blender, exported as GLB. Never the source of building geometry. |
| Pipeline | Python 3.12: rasterio/GDAL, OpenCV, shapely, pyproj, pyogrio. Run from the terminal via Kiro CLI. |
| Studio service | FastAPI app in `pipeline/buried_pipeline/service/`, same package and functions as the CLI (spec 04) |
| Evidence store | Versioned JSON/GeoJSON files under `data/evidence/`, validated by one JSON Schema |
| Tests | Vitest + fast-check (TS), pytest + Hypothesis (Python), Unity EditMode tests (C#) |

Three.js is not used. PostGIS is not used now; a database can come later. The evidence files are
the contract between the pipeline, the shell and Unity, whatever comes later.

### Decided

- **Present-day data:** City of Toronto Open Data, Open Government Licence - Toronto, checked
  2026-11-12. Building outlines (`topographic-mapping-building-outlines`) for today's buildings,
  property boundaries (`property-boundaries`) for lots, address points
  (`address-points-municipal-toronto-one-address-repository`) for search, and the intersection
  file (`intersection-file-city-of-toronto`) for alignment control points. Source ids and
  attribution are in `sources.md`. Fetched and clipped by `buried present` (spec 02). Reason:
  one publisher and one licence for all four layers, published as current City data, with no
  login.
- **Present-day heights:** optional, from City of Toronto 3D massing once its licence is
  confirmed; otherwise a fixed storey height. The Explorer spec sets the value.
- **Hosting** (spec 04): the static site (shell, Unity build, fonts, `data/` contract files,
  tiles) on Cloudflare Pages; the Studio service on Railway from a Dockerfile in `pipeline/`.
  Reason: the site has no server-side code, and the service needs GDAL in a container. Both are
  swappable. The Explorer, the Report and the Sources page work with the service down.
- **API server** (spec 04): one, the Studio service. It is stateless and exposes the pipeline's own
  pure functions (inspect, align, extract, match, publish with validation) plus label assist. It
  never computes dates, lot relations or confidence wording. The only other server is the
  `buried-evidence` MCP server (session 025): a local, read-only stdio process that Kiro starts,
  not a network service. It serves facts from the committed files and computes no dates, lot
  relations or confidence wording either.
- **Runtime AI provider** (spec 04): Amazon Bedrock, behind a label provider interface in the
  service, for label assist only (product rule 9). The model id comes from
  `BURIED_LABEL_MODEL_ID` and must be a vision-capable Anthropic Claude model enabled in the
  account's Bedrock region. There is no default model id in code. Without credentials the provider
  is `none` and the Studio falls back to manual entry. No model writes Report text.
- **Basemap** (spec 04): none from a third party. Today's map is drawn from Buried's own
  `data/present/` layers, styled with the palette tokens. No tile provider, no API key.
- **PDF rendering** (spec 05): the browser's print-to-PDF from a print stylesheet. No server.

### Not decided yet

Anything not listed under "Decided" is open. Do not pick it in passing. The spec that needs it
decides it and records why.

## Responsibilities

- **Web shell** owns all DOM UI: search, depth gauge, evidence card, Report, and the whole Studio.
- **Unity** renders the 3D Explorer scene. It draws what it is given. It does not decide dates,
  confidence or "on this lot"; those results arrive over the bridge, computed elsewhere.
- **Pipeline** fetches plates, checks alignment, segments footprints and writes evidence. The same
  package also runs as the Studio service, which calls the same functions.
- Date logic and honesty rules have a single implementation. Do not copy them into a second
  language.

## Unity scene rules

- The scene is built at runtime from evidence data. Footprints are extruded procedurally. Rasters
  are draped on ground quads. Nothing in the showcase area is hand-modelled in the editor.
- Unity units are metres. Axes: x = east, z = north, y = up.

## Coordinate systems

- **EPSG:26917** (NAD83 / UTM zone 17N, metres) for all stored data, all pipeline maths and Unity.
- **EPSG:4326 / EPSG:3857** only at the web map edge (MapLibre and geocoded search input).
  Convert at that edge in one module and nowhere else. Never store lon/lat in evidence.
- Distances, areas and buffers are computed in EPSG:26917, never in degrees.

## Project origin rule

- One fixed project origin (E0, N0) in EPSG:26917, defined once in one shared file that the
  pipeline, the shell and Unity all read. Its value and path are set by the spec that creates it.
- Unity world position = (easting - E0, height, northing - N0).
- Subtract in double precision before converting to float.
- The origin never changes once evidence is published. Changing it is a migration, not an edit.
- No per-object offsets, manual nudges or editor-placed alignment fixes. Alignment is exact by
  construction or it is a bug.

## Shell-to-Unity bridge rule

- Exactly one typed bridge: a `.jslib` plugin (Unity to JS) plus `SendMessage` (JS to Unity).
- One message schema, shared by both sides. TypeScript types and C# types are generated from it
  or checked against it in tests.
- No other channel: no globals, no ad hoc `SendMessage` calls, no string-built JSON outside the
  bridge module on either side.
- Every message is validated on receipt. Unknown or malformed messages are logged and dropped.

## Testing rules

- The property tests below are requirements. A feature is not done until its properties pass.
  - A feature is never drawn outside its evidence window.
  - A vanish window is only closed by a clear absence.
  - "On this lot" never appears when the overlap is smaller than the position error.
  - An alignment transform round-trips control points within the reported error.
  - Every finding has at least one source, and report text never contains a banned word.
  - "Nothing found" always lists the records and years checked.
- TypeScript: Vitest, with fast-check for properties. Python: pytest, with Hypothesis for
  properties. C#: Unity EditMode tests for bridge parsing, coordinate conversion and mesh building.
- A test fails if any extraction tuning fixture or parameter set references plate 232 (1935).
- Pure functions for transforms, intervals and overlap tests, so they can be property-tested.
- Tests never hit the network. Use small fixtures committed under the owning package.

## Secrets and data

- Secrets live in `.env` (gitignored). Commit `.env.example` with names only.
- `data/raw/` and `data/work/` are gitignored. Never commit raw archival downloads.

## Commands

No tooling exists yet. Each command below is to be added by the spec that creates it. Do not
invent commands; when one is added, record it here.

- Web package (spec 01), all run from `web/`:
  - Install: `npm install`. Tests: `npm test` (Vitest + fast-check). Type check:
    `npm run typecheck`.
  - Regenerate `src/evidence/types.generated.ts` from the Schema: `npm run gen:types`. A test
    fails if the committed file differs from a fresh generation.
  - Dev server and build (spec 03): `npm run dev`, `npm run build` (type check, then Vite build),
    `npm run preview`.
  - Regenerate the bridge types and the generated bridge samples (spec 03): `npm run gen:bridge-types`
    and `npm run gen:bridge-samples`. Tests fail if the committed files differ from a fresh run.
  - Explorer gate test (spec 03): `npm run test:e2e` (builds, then runs Playwright against
    `vite preview` with the real Unity build in `web/public/unity/`). One-time browser install:
    `npm exec -- playwright install chromium`. Screenshots and pixel deltas go to
    `web/e2e/output/` (gitignored).
  - Drape placement check (spec 03 task 17.4, requirement 25.5): `npx playwright test e2e/drape.spec.ts`
    after `npm run build`. Opens `/?debug=1&markers=0`, sets the camera over each control point through
    the debug-only form and correlates the canvas with the tile's own pixels. Results go to
    `web/e2e/output/drape-ncc.json`. `DRAPE_MARGIN_M` overrides the inside-the-map-area margin for a
    measuring run (the default is the design's 25 m). Helper tests: `npm test` runs `e2e/support/*.test.ts`.
  - Art pass (session 023): `npx playwright test e2e/art.spec.ts` after `npm run build`. Writes `web/e2e/output/art-1911-pinned.png`,
    `art-estimated-close.png`, `art-today.png` and `art-*.json` (edge patterns, the pinned lot, frame times). The frame-time test also
    launches a GPU Chromium (`--use-angle=metal`) and holds that one to 60 fps, and 30 fps under 4x CPU throttling.
    Bridge 0.5.0 adds `scene/focusLot`, `scene/clearLot` and `scene/setDrapeMode`; the page `/?lot=<id>` pins a lot.
  - Lantern and Show Evidence (session 028, bridge 0.6.0): `npx playwright test e2e/lantern.spec.ts` after `npm run build`. Writes
    `web/e2e/output/lantern-today.png`, `evidence-bank.png` and `lantern-measures.json`, `evidence-measures.json`, `lantern-frame-times.json`.
    The page takes `?lanternEra=<era id>` (the era inside the lens; default the era at depth 1) and `?showEvidence=<feature id>`
    (until the evidence card has its own button). Space held, `L` (toggle), arrow keys and Escape drive the lens; the Lantern button
    is the toggle for touch.
  - Look check (spec 03 task 16.7, requirement 26): `npx playwright test e2e/look.spec.ts` after
    `npm run build`. Opens the page without `?debug=1` at 1280 × 800 and saves
    `web/e2e/output/look-*.png` for the maintainer to judge against requirement 26. The web build
    copies `web/public/unity/` into `dist/`, so run `npm run build` after every Unity build, and
    only once `web/public/unity/Build/` has stopped changing (the Unity build was seen to finish
    writing its data file after the command returned).
  - Lot check pages (spec 08, session 051; `/`, `/lot/<lot id>`, `/place?lot=`, `/how`; `/block` and `/find/<slug>` are the Block page, `/walk` is not routed):
    from `web/`, after `npm run build`: `npx playwright test -c playwright.lotcheck.config.ts` (a Chromium with no WebGL; own `vite preview`
    on port 4178; writes `e2e/output/lotcheck-*.png` and `lotcheck-sizes.json`, the Brotli-compressed bytes each page transfers). `npm run gen:landing-plan`
    writes the Landing's plan crop and its corners to `public/lotcheck/landing-plan.jpg` and `.json`; `npm run gen:how-pictures` writes the four
    How page pictures `public/lotcheck/how-*.jpg`. Both cut from the committed tiles and evidence; commit the files they write.
    `/report?lot=<id>&print=1` opens the browser's print dialog once the Report is built (the "Download the one-page record" target).
    Session 053 (the night dig): the same config also runs `e2e/night.spec.ts`, which writes `e2e/output/night-*.png` (the Landing after its
    entrance, the suggestion list, the dig held at its second mark, the Result after the stamp; 1440 by 900 and 390 by 844). `e2e/lotcheck.spec.ts`
    runs under reduced motion (no dig, no sweep). Test hook: `window.__buriedDigHold = <mark index>` (set with `addInitScript`) freezes the dig
    inside that mark's pause. Limits (spec 08 1.4): Landing 950 KB, Result 700 KB before the tile. The skyline, the spade and the earth
    cross-section load once the Landing is idle; the Result's lantern loads after its text.
    Session 055 (photographs and imagined views): the same config runs `e2e/photos.spec.ts` (`npx playwright test -c playwright.lotcheck.config.ts photos`),
    which writes `e2e/output/photos-*.png` (each Then and Now pair, the postcard and its larger dialog, the dig's thumbnail, the Sources page, a phone
    pass) and checks that no photograph is requested before the plan tile or on the Landing. The pictures and their two indexes are committed under
    `web/public/lotcheck/aerial/` and `imagined/`; they are made outside the builder's sessions and are not regenerated.
    Session 057 (the years, the lantern lens and the watchman): the same config also runs `e2e/years.spec.ts` (`npx playwright test -c playwright.lotcheck.config.ts years`),
    which writes `e2e/output/years-*.png` (the lens over a plan and over Today, on desktop and by touch; the watchman on the Landing, the Result and the unknown-route
    page; the ledger message; the phone suggestion list). `photos.spec.ts` now covers the row of years. It waits 12 s once, for the watchman's idle line. Any path
    nothing serves, with no query, is the watchman's page (`routeFor` gives `notfound`).
    Session 060 (the map, the dig by hand, sound, the outlines, the mark): the same config runs `e2e/session060.spec.ts`
    (`npx playwright test -c playwright.lotcheck.config.ts session060`), which writes `e2e/output/map-*.png`, `dig-*.png`,
    `outlines-*.png`, `mark-*.png` and `map-sizes.json` (the map's first view, limit 4.5 MB). The map is `/map`
    (`/map?lot=<id>` centres on a lot and lights it). `npm run gen:map-lots` writes `public/lotcheck/map-lots.json` (the
    block's lots and those next to a recorded site, from the lot check of every lot; commit it, and rerun it when the
    evidence changes: a test compares it with a fresh run). Test hooks: `window.__buriedSounds` (the sounds asked for)
    and `window.__buriedSoundPlay = true` (let them play), both only under `navigator.webdriver`.
  - Block page, the first visit (spec 06, sessions 042 to 045), from `web/` after `npm run build`:
    `npx playwright test -c playwright.blockflat.config.ts` (no WebGL; port 4175; no Unity build
    needed) and `npx playwright test -c playwright.block.config.ts` (the `@unity` specs, against
    the real Player in `web/public/unity/`; port 4176). Screenshots go to `web/e2e/output/block-*.png`.
    `npm run gen:still-scene` writes `data/work/still/scene.json` from the repository's `data/`
    (input to the Still render below). `npm run test:e2e:landuse` runs the land-use browser test
    (session 045).
  - Still render (spec 06 U9, sessions 040 and 043), from the repository root:
    `tools/unity.sh exec Buried.Editor.Still.Render` writes `web/public/still/block-wide.jpg`,
    `block-tall.jpg` and `block.json` (committed), and `data/work/still/block-*-raised.jpg` (not
    committed, for checking the raised look by eye). It needs a graphics device, so `tools/unity.sh`
    starts the editor without `-nographics` for this method only. Order: `npm --prefix web run
    gen:still-scene`, then `tools/unity.sh exec Buried.Editor.Setup.Run` after any token change,
    then the render. Do not commit `unity/Assets/Buried/Scenes/Bootstrap.unity` or the
    `ProjectSettings` files that `Setup.Run` touches. Rerun both generators when `data/finds.json`
    or the evidence changes, or `block.json` keeps stale anchors.
  - The walk test (spec 07, session 049; the page is `/walk`, linked from nowhere; bridge 0.9.0). The corner is
    `unity/Assets/Buried/Walk/corner_1911.glb` (made in Blender by `tools/blender/corner_1911.py`, not committed by
    the builder) with `corner_1911.json`. `tools/unity.sh exec Buried.Editor.Setup.Run` imports it (glTFast,
    `com.unity.cloud.gltfast`), places it on the manifest and writes the prefab and `WalkAsset` under
    `unity/Assets/Buried/Walk/Generated/` (gitignored); `tools/unity.sh exec Buried.Editor.WalkInspect.Dump`
    writes the model's node list to `data/work/walk/inspect.txt`; `tools/unity.sh exec Buried.Editor.WalkStill.Render`
    (graphics, like `Still.Render`) writes five 1600 by 1000 stills to `data/work/walk/`. From `web/`, after
    `npm run build`: `npx playwright test -c playwright.walk.config.ts` (own `vite preview` on port 4177, a GPU
    Chromium; writes `e2e/output/walk-*.png` and `walk-frame-times.json`). `/walk?debug=1` adds a teleport box and a
    pose read-out for the test.
- Pipeline (spec 02), all run from `pipeline/`:
  - Environment: `uv sync` (Python 3.12).
  - Tests: `uv run pytest`. Lint: `uv run ruff check .`.
  - Fetch the showcase plates and the registered 1947 aerials into `data/raw/`:
    `uv run buried fetch [SOURCE_ID ...]`. List the 1947 aerial records whose footprints touch
    the plates (downloads no imagery; needs `buried inspect` reports of the plates; more than 10
    records is an error): `uv run buried fetch --aerial-candidates`, which writes
    `data/work/aerial_candidates.json`. A person lists the chosen ids in `sources.md`, then
    registers them in `data/sources.json`.
  - Read georeferencing of fetched rasters: `uv run buried inspect [SOURCE_ID ...]`. Add
    `--propose-origin` to print the project origin and bounds (writes nothing).
  - Clip the present-day City of Toronto layers into `data/present/`:
    `uv run buried present [SOURCE_ID ...]` (`--recheck` downloads again and compares).
  - Measure a raster's alignment error from `data/control/<id>.json`:
    `uv run buried align-check <SOURCE_ID>`. The record also states the control hull; with a map
    area file the summary shows the share of the map area inside it.
  - Write PNG crops around each City intersection inside a plate, for picking control points by
    eye (output in `data/work/control/<id>/`, writes no control file):
    `uv run buried control-crops <SOURCE_ID>`.
  - Check every contract file under `data/` against the Schema and the cross-file rules:
    `uv run buried validate [PATH ...]` (exit 1 on any error; with paths, reports only those
    files but judges them against the whole `data/` tree). It also checks
    `data/plate_manifest.json` (shape, then one entry per registered plate, URL, file paths, one
    raster, sorted; `validate/plate_manifest.py`).
  - Write the committed plate manifest, `data/plate_manifest.json`, from `data/raw/manifest.json`:
    `uv run buried manifest` (session 030). It holds, for each registered plate, the URL, file
    names, sizes and SHA-256 and no raster, the held-out plate included (a hash is not a result).
    It checks that the files in `data/raw/` still match their recorded hashes, refuses otherwise,
    and gives the same bytes when run twice. It is not part of the Studio data version. Run it
    again after `buried fetch` fetches a plate for the first time.
  - Write each plate's map-area tile as a JPEG (long edge at most 4096 px) plus a sidecar with
    exact EPSG:26917 corners, `crop_px` and `map_area`, and its whole photograph as
    `<id>_full.jpg` (long edge at most 2048 px, for the Sources page), into `data/tiles/`:
    `uv run buried tile [SOURCE_ID ...]`. Needs the plate's alignment record and its map area
    file `data/control/map_area/<id>.json` (written by a person; no command writes it); plates
    only until aerials are registered. With no ids it tiles every plate that has both and names
    the ones it skipped.
  - Propose building footprints from a plate's map area, deterministic image processing only:
    `uv run buried extract <SOURCE_ID> [--preview]`. Needs the plate's alignment record and map
    area file. Writes `data/work/proposals/<id>.geojson` (gitignored) and prints counts, score
    quartiles, tone classes, weakness flags and run time. `--preview` also writes
    `data/work/extract/<id>_preview.jpg`: the map area with every proposal outlined, coloured by
    quality band (a debugging aid, spec 02 requirement 21). Thresholds are in
    `pipeline/buried_pipeline/extract/params/v1.json`.
  - Write accepted proposals as evidence: `uv run buried publish <SOURCE_ID> [--decisions PATH]`.
    Reads `data/work/proposals/<id>.geojson`, the decisions file (default
    `data/work/review/<id>.json`, spec 02 design "Decisions file"; the Studio's v2 file is read
    for accept, reject and `trace` with `kind: land_use` (session 030); merge, split and other
    traces are refused by name) and the alignment record, then writes
    `data/evidence/<id>.geojson` atomically, only if the would-be `data/` state passes the
    Validator. Refuses: unregistered or unconfirmed source, a stale alignment record, no reviewed
    area, an undecided proposal inside a reviewed area, `material` without a read, `documented`
    without storeys, a land-use area without its lettered `use` and the crop it was read from, or
    not wholly inside the plate's map area. A land-use trace becomes a `use_<source>_<NNNN>`
    feature (review item id `<source>_t_<12 hex>` in `provenance.proposal_id`, no
    `extraction_params_id` or `tone_class`). Prints counts. Running it twice gives the same file.
    Since schema 1.2.0 (session 038) it also writes `provenance.review`: `reviewed` with the
    decision's reviewer and the date part of its `confirmed_at`.
  - Review-state migration (session 038, evidence schema 1.2.0), from the repository root:
    `uv --directory pipeline run python -m buried_pipeline.migrate.review_state [--dry-run]`.
    Idempotent. Sets `provenance.review` on every feature in `data/evidence/*.geojson`:
    `draft_hand` where `confirmed_by` names a hand tracing or a gate draft (13 features),
    `draft_rule` for the rest (162), `reviewed` for none. Evidence files carry
    `EVIDENCE_SCHEMA_VERSION` 1.2.0; every other contract file stays at 1.1.0, because a control
    file's hash is pinned in its alignment record. `buried validate` also checks
    `data/finds.json` against `data/schema/finds.schema.json` (spec 06) and rejects an evidence
    file stamped below 1.2.0. `npm run gen:types` (from `web/`) also writes
    `src/evidence/finds.types.generated.ts`.
  - Add observations and links to published buildings from every other source that covers them:
    `uv run buried match [--decisions PATH]`. Reads every `data/evidence/*.geojson`, the plates'
    alignment records, the tile sidecars of registered aerials that have an alignment record, and
    the decisions file (default `data/work/review/match.json`, optional; spec 02 design "Match
    decisions file"). Writes only `observations` and `same_as` in the evidence files, and only
    if the would-be `data/` state passes the Validator (otherwise nothing). Removes and
    recomputes every `match_auto` result on each run, so running it twice gives the same bytes.
    Writes `data/work/match/review.json` (cases for a person, and pending aerial checks) and
    prints counts per source pair. Aerials without an alignment record or tile sidecar are
    skipped and named. Code writes `not_covered` for an aerial and nothing else. For two plates that
    share at least four control references, plate-to-plate tests register plate B onto plate A with
    a fitted transform (similarity for four or five references, affine for six or more) and use the
    pairwise error `ceil_0.1(max(0.5, 2 x leave-one-out RMS))` (spec 02 13.15) instead of the sum of
    their absolute errors; published geometry is never changed. A match is the best overlap score
    (largest IoU under shifts up to `e`) at least 0.5 with the second-best under 0.3; a clear
    absence needs F wholly inside one reviewed area and no footprint covering 10 per cent of it
    under any shift (spec 02 13.2 to 13.4). Each run writes the figures it used to
    `data/work/match/pairwise.json`.
  - Held-out write hook (spec 02 task 17), run by `.kiro/hooks/held-out.json` (`"enabled": true`, since session 025's script landed): `uv --directory pipeline run python -m
    buried_pipeline.hooks.held_out_write`. Reads the hook event as JSON on standard input; exits 2
    with a message when a write under `pipeline/buried_pipeline/extract/params/`,
    `pipeline/tests/fixtures/extract/` or `data/control/map_area/` names plate 232 (1935), else 0.
    The patterns are `HELD_OUT_PATTERNS` in `extract/params.py`.
  - Evidence MCP server (session 025), read-only, stdio: `uv --directory pipeline run python -m
    buried_pipeline.mcp` (from the repository root; `BURIED_REPO_ROOT` overrides the root, default
    the nearest ancestor with `.kiro/`). Tools: `find_places`, `features_near`, `plate_features`,
    `list_sources`, `plate_alignment`, `plate_work`. `find_places` returns matching finds (slug, tag,
    readings, each feature's `provenance.review` as stored) before addresses (session 038). It reads `data/` and `data/work/` and writes
    nothing. No result is larger than 20 KB: lists are paged (`limit`, `cursor`; the result says
    `total`, `returned`, `more` and `next_cursor`). `features_near` takes `source`, `compact` (rows
    under a shared `columns` list, about 100 per page) and `cursor`; `plate_features` gives one
    source's published features in that short form with `inside_control_hull` for each (a
    shapely point-in-polygon test against the alignment record's hull); `plate_work` also lists
    the flagged proposals (id, flags, score, area, crop rectangle) in pages. It is
    hand-written JSON-RPC over lines on stdin and stdout, so the pipeline gains no dependency.
    Tests: `uv run pytest tests/mcp`. Register it for Kiro in `.kiro/settings/mcp.json` (the
    builder's write there was refused by a permission rule in session 025; the maintainer adds it):
    `{"mcpServers": {"buried-evidence": {"command": "uv", "args": ["--directory", "pipeline",
    "run", "python", "-m", "buried_pipeline.mcp"], "autoApprove": ["find_places",
    "features_near", "plate_features", "list_sources", "plate_alignment", "plate_work"]}}}`.
- Unity (spec 03), run from the repository root with `tools/unity.sh` (headless Unity 6000.3.26f1;
  set `UNITY_BIN` to override the editor path; logs in `unity/Logs/`):
  - `tools/unity.sh exec Buried.Editor.Setup.Run`: creates the palette asset, URP assets, player
    settings and the Bootstrap scene. First run imports packages.
  - `tools/unity.sh test`: EditMode tests, results in `unity/Logs/editmode-results.xml`.
  - `tools/unity.sh build`: WebGL build into `web/public/unity/` (gitignored).
  - Equivalent raw commands: `Unity -batchmode -quit -projectPath unity -executeMethod Buried.Editor.Build.WebGL`
    and `Unity -batchmode -projectPath unity -runTests -testPlatform EditMode -testResults unity/Logs/editmode-results.xml`.
- Studio service (spec 04), run from `pipeline/`:
  - Install the server: `uv sync --extra service` (adds `uvicorn`; `fastapi` is also in the dev
    group, so `uv run pytest tests/service` needs no extra). A plain `uv sync` removes `uvicorn`
    again.
  - Dev server: `uv run uvicorn buried_pipeline.service.app:create_app --factory --reload`
    (add `--port N`; reads the environment: `BURIED_REPO_ROOT` (default: nearest ancestor with
    `.kiro/`), `BURIED_ALLOWED_ORIGINS` (comma-separated, for CORS), `BURIED_TEST_MODE=1`).
    Endpoints that exist: `GET /v1/health`, `GET /v1/plates/registered`, `POST /v1/extract`,
    `POST /v1/publish`. Plate rasters are read from `data/raw/<id>/` on the machine the Service
    runs on; the image has none, so extract and publish need the plate fetch (spec 04 task 4).
    The Service writes nothing under `data/`.
    Plate fetch for a Service with an empty `data/raw/` (sessions 025 and 026, spec 04 task 4.1 fetch
    part): `buried_pipeline.service.plates.PlateFetcher.ensure(source_id, live=False)` downloads one
    registered plate into a cache directory laid out like `data/raw/`, checks size and SHA-256
    against a manifest when one has an entry, and refuses any other host. The held-out plate needs
    `live=True`. Set `BURIED_CACHE_DIR` (the Docker image sets `/var/cache/buried`) and
    `POST /v1/extract` and `POST /v1/publish` fetch the plate they are asked about when it is in
    neither `data/raw/` nor the cache, always as a live request, never at startup and never from a
    listing. A fetched raster must hash to the `plate_ref` of the request or the request is a 404.
    `BURIED_PLATE_MANIFEST` (optional) names a manifest in the shape of `data/raw/manifest.json`;
    without it the default is the committed `data/plate_manifest.json` (`buried manifest`,
    session 030), which holds each registered plate's hashes, so a deployment with an empty
    `data/raw/` knows every `plate_ref`. The cache directory's own `manifest.json` is read as
    well. `GET /v1/plates/registered` never
    reads the held-out plate's raster: its `plate_ref` comes from a manifest or is null. Another
    plate not on the machine also has a null `plate_ref` unless a manifest has it, and the Studio
    will not start on a plate with a null `plate_ref`.
  - Tests: `uv run pytest tests/service`. Docker image (spec 04 task 3.4), from the repository
    root: `docker build -f pipeline/Dockerfile .`. Its context is set by
    `pipeline/Dockerfile.dockerignore` (BuildKit reads it next to the Dockerfile; a
    `pipeline/.dockerignore` would not be read for a root context). The image build and deploy
    steps have not been run (spec 04 task 15.2). Deploy steps for the Service, to run by the
    maintainer (session 026; `pipeline/railway.json` holds the build and health check settings):
    1. Railway: new project, "Deploy from GitHub repo", this repository, the branch to deploy.
       Service settings: root directory the repository root (the image copies `data/`), "Config
       file path" `/pipeline/railway.json` (builder Dockerfile, `pipeline/Dockerfile`, health
       check `/v1/health`). Confirm in the first build log that BuildKit read
       `pipeline/Dockerfile.dockerignore`: the image must hold no raster and no `data/work/` file.
    2. Variables: `BURIED_ALLOWED_ORIGINS` = the site's origin, e.g. `https://<project>.pages.dev`
       (no trailing slash; comma-separated for more); leave `BURIED_TEST_MODE`,
       `BURIED_LABEL_PROVIDER` and `BURIED_TEST_PLATES_DIR` unset. Railway sets `PORT`; the image
       listens on it. `BURIED_CACHE_DIR` is already `/var/cache/buried` in the image.
    3. Optional: a volume mounted at `/var/cache/buried`, so a restart keeps fetched plates. The
       image carries the committed `data/plate_manifest.json`, which the Service reads by default,
       so every `plate_ref` is known before any plate is fetched and nothing needs copying. Run
       `buried manifest` and commit the file again if a plate is added or re-fetched. (An older
       way still works: copy `data/raw/manifest.json` into the volume as `manifest.json`, or
       point `BURIED_PLATE_MANIFEST` at a manifest.)
    4. Check: `curl https://<service>.up.railway.app/v1/health` shows a `data_version` equal to
       `uv --directory pipeline run python -c "from pathlib import Path; from
       buried_pipeline.service.data_version import data_version_of as v; print(v(Path('../data')))"`
       run from the repository root at the deployed commit, and
       `curl .../v1/plates/registered` lists the four plates.
    5. Cloudflare Pages: set `VITE_STUDIO_SERVICE_URL` to the Service URL, deploy the site from
       the same commit, then open `/studio`.
    Not verified: that Railway reads `pipeline/Dockerfile.dockerignore` for a root-directory build
    (BuildKit does; Railway's wrapper was not checked), the first image build, and a live
    fetch from the U of T host.
  - The Service API Schema is `data/schema/studio_api.schema.json`; its fixtures are in
    `data/schema/studio_api_fixtures/`. TypeScript types: `npx tsx scripts/genStudioApiTypes.ts`
    from `web/`, which writes `web/src/studio/service/types.generated.ts` (no `npm run` alias yet).
  - Studio end-to-end tests (`npm run test:e2e:studio`, from `web/`): builds, then runs
    `playwright.studio.config.ts`, which starts the Studio service itself
    (`uv --directory ../pipeline run --extra service uvicorn ... --port 8765`) beside `vite preview`;
    `BURIED_SERVICE_URL` tells the preview where `/v1` goes (default `http://127.0.0.1:8000`; the dev
    server and `vite preview` both proxy `/v1`, so the Studio calls the Service on its own origin).
    Needs the plate rasters in `data/raw/`. Screenshots go to `web/e2e/output/studio-*.png`. The Studio
    page is `/studio`; the Explorer opens at an era with `/?era=<era id>`. The Service limits
    `POST /v1/publish` to 120 requests an hour per address, and the Studio's dry runs count.
    Report print tests (`npm run test:e2e:report`) by spec 05 task 7.3.
  - Report (spec 05, session 021), from `web/`: the page is `/report?lot=<lot id>&era=<era id>`. After
    `npm run build`, `npx playwright test e2e/report.spec.ts` opens the Report for the lot with the
    committed building, saves `web/e2e/output/report-screen.png`, `report-print.png`,
    `report-letter.pdf` and `report-a4.pdf`, and fails if either PDF is more than one page. The ghost
    close-up measure is in `e2e/look.spec.ts` (`-g "ghost at close"`), which writes
    `look-ghost-close.png` and `look-ghost-contrast.json`. Studio export: the "Export a bundle for
    review" button after a workspace publish (spec 04 task 14).
- Static site on Cloudflare Pages (spec 04 group 15, session 027), from `web/`:
  - `npm run build` makes `web/dist/`, ready to upload as it is. `public/_headers` (copied into
    `dist/`) gives `/assets/*` a year of caching, `/data/index.json` `no-cache`, and the three
    Brotli Unity files (`unity.data.unityweb`, `unity.framework.js.unityweb`,
    `unity.wasm.unityweb`) their type and `Content-Encoding: br`. If a host drops those headers
    the Unity loader's JavaScript decompression fallback still starts the Player. There is no
    `public/_redirects` and there must be no top-level `404.html`: with no `404.html`, Pages serves
    `index.html` for `/place`, `/report`, `/studio`, `/sources` and `/explorer` on its own. A rule
    `/place /index.html 200` was tried first (session 027) and on the live site Pages answered
    `/place?lot=...` with a 308 to `/?lot=...`, which opens the wrong page; with the file removed all
    four deep links returned 200 (session 031). `vite/hosting.test.ts` asserts neither file exists. The build prints a size report (largest files, total); `npm run size [DIR]` prints it again.
  - The Studio service address is `VITE_STUDIO_SERVICE_URL`, read when the site is built: an
    `https://` address, or `/` for the page's own origin (the dev server and `vite preview` proxy
    `/v1`; `npm run test:e2e:studio` builds with `/`). Unset in a production build, the Studio says
    the service is unavailable and makes no request. The Service must list the site's origin in
    `BURIED_ALLOWED_ORIGINS`.
  - Deploy (maintainer; run from the repository root, after `tools/unity.sh build`):
    `VITE_STUDIO_SERVICE_URL=https://<service host> npm --prefix web run build` then
    `npx wrangler pages deploy web/dist --project-name buried --branch main`. This is the command
    that worked for the live site, `https://buried.pages.dev` (session 031). The Studio service is
    not deployed.
  - Sharing and first load (session 031), from `web/`: `index.html` carries the title, the description and
    the Open Graph tags a crawler reads without running the script; each route sets its own title and
    description in the browser (`src/shell/pageTitle.ts`, "541 and 543 Queen St E · Buried"), so a link
    preview of a deep link shows the generic card text, not the address. The card image is
    `public/social-card.png`, rendered once from `social/card.css` and the palette tokens by
    `npm run gen:social-card` and committed. `npx playwright test e2e/firstload.spec.ts` measures the
    landing (field, examples and scene times, with and without 4x CPU throttling, to
    `e2e/output/firstload.json`); `npx playwright test e2e/phone.spec.ts` is the 390 px touch pass
    (`phone-landing.png`, `phone-place.png`, `phone-card.png`, `phone-fallback.png`). Checkouts that
    run beside each other share port 4173 and `reuseExistingServer` then serves another checkout's
    build; `npx playwright test -c playwright.isolated.config.ts <spec>` uses port 4183 and never
    reuses a server (not for `brand.spec.ts` or `art.spec.ts`, which hold 4173 in a constant).
  - Check: `npm run build`, then `npx playwright test -c playwright.hosting.config.ts`. It starts its
    own `vite preview` on port 4174 (never reusing a server on 4173), loads `/place?lot=...`,
    `/report`, `/sources` and `/studio` as first requests, and writes
    `web/e2e/output/polish-landing.png`, `polish-place.png` and `polish-sources.png`.

## Model use in Kiro

- Opus: specs and design decisions.
- Sonnet: implementation.
- Haiku: mechanical edits.
