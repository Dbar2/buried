# Buried

**What it is.** Type a Toronto address. Buried shows what the old fire-insurance plans lettered on that lot, such as "Coal & Wood Yard", and the scan it was read from.

**Who it is for.** Someone about to buy, dig or plant on an old city lot. Curious residents and local-history teachers get the same page.

**Why it matters.** The old plans record yards, works and garages that nothing on the land shows today. Buried finds them, shows the proof, and says what the records cannot tell you. It screens; it doesn't certify.

Live site: <https://buried.pages.dev>. **Try it in ten seconds: type `2a p`, press Enter.**

Entry for Kiroween 2026, category **Resurrection**. The dead technology is the fire-insurance atlas: sheets drawn by hand in 1911 and 1931-35, brought back as a lookup. Tagline: "Forgotten maps, rebuilt with proof."

![The Buried landing page at night: the headline "What is buried under your address?", an address field with a "Dig" button, and an old plan lying on paper under a lantern with the recorded lots outlined](docs/progress/lot-check-landing.png)

*The landing. Type an address, pick a suggestion, or click a lit lot on the plan.*

![The dig: a lantern on a rope lowered through layers of earth, with a paper slip beside it showing what one plan letters on the lot](docs/progress/lot-check-dig.png)

*The dig, about 4.5 seconds. At each plan's depth a paper slip shows what that plan letters on the lot.*

![The record for 2A Percy St: a parchment sheet headed "HERE STOOD, Coal & Wood Yard" with a red rubber stamp reading "Past industrial use recorded"](docs/progress/lot-check-result.png)

*The record. The lettering as the plan prints it, and the stamp.*

![The then-and-now frame: a row of years (1911 plan, 1931-35 plan, 1939 photograph, Today) above one picture, with a round lantern lens over it showing a different layer](docs/progress/lot-check-years.png)

*Then and now. One picture, a row of years above it, and the lantern lens showing what lies under the pointer.*

## Try it

1. Open the live site, type `2a p`, choose "2A Percy St" (it is marked "something recorded") and press Enter or "Dig".
2. A lantern is lowered through the plans. Skip or Escape ends it. The record opens in three steps. Step 1, "What stood here": "HERE STOOD / Coal & Wood Yard", the sentence quoting both plans, and the stamp "Past industrial use recorded".
3. Step 2, "Then and now". Choose a year in the row above the picture: the 1911 plan, the 1931-35 plan, the 1939 photograph or Today. Arrow keys move along the row. The picture crossfades, and the lot is outlined on every one.
4. Hold the pointer, or a finger, over the picture. A round lantern lens shows what lies under it: today's photograph, or the first plan when Today is chosen. A label on its rim says which. **"Show today underneath"** does the same for the keyboard: it swaps the whole picture while it is on.
5. Below the caption, **"As it may have looked"** is a picture imagined from the plan. It is captioned "Imagined from the <plan> plan. Not a photograph.", it opens larger on a click, and it appears only where the plans letter a use on the lot.
6. Step 3, "The proof": the crop of the plan each lettering was read from, and who scanned it, how well it is placed, and its review status.
7. "Download the one-page record" gives the printable Report. "Share this check" copies the link.
8. To meet the error message, type nonsense in the address field and press Enter.

The dig is an animation. The lookup itself is instant.

## Built with Kiro

Every session ran through Kiro CLI. The brief for each is in `docs/kiro-sessions/` (001 to 059), with `*-notes.md` files where a builder recorded what it found.

| Kiro feature | What we did with it | Where |
|---|---|---|
| Steering | Six files. `product.md` numbers 17 honesty rules (banned words, verdict rules, "the dig is presentation"); `design.md` holds the palette and its contrast pairs; `evidence.md` has the date and "on this lot" rules. Steering was changed before code each time. | `.kiro/steering/` |
| Specs | Eight specs, each with requirements, design and tasks. Spec 08, the lot check, has 14 requirements, 18 properties and 31 tasks. Pure modules and their properties come before the pages. A task is ticked only when its tests pass. | `.kiro/specs/` |
| Hooks | Seven. They validate evidence on save, check source rights, run the banned-word tests, regenerate the bridge types and untick a task whose suites fail. One refuses an agent write that puts the held-out plate 232 in a tuning file. | `.kiro/hooks/` (what each guards: `.kiro/hooks/README.md`); the held-out script: `pipeline/buried_pipeline/hooks/held_out_write.py` |
| Custom agents | Six, each with narrow permissions. `architect` writes specs and steering and runs no commands. `builder` writes code and runs the allowed commands. `plate-qa` and `archivist` read evidence and never write it. | `.kiro/agents/` |
| MCP | `buried-evidence`: a local, read-only server over the committed evidence files. It computes no dates, lot relations or confidence wording. Results are paged and under 20 KB. | `pipeline/buried_pipeline/mcp/`, tests in `pipeline/tests/mcp` |
| Property-based tests | Spec 08 lists P1 to P18. P1: a "Past industrial use recorded" tag always has a trigger whose lettering holds a list word. P3: no generated sentence holds a banned word. P4: the landing's count equals an independent count of address points inside the shrunk areas. P14: the years are in time order and end with Today. P15: the lens never shows the layer the frame shows. P17: no watchman line holds a banned word or runs past 90 characters. | Properties in `.kiro/specs/08-lot-check/`; Vitest with fast-check beside the modules in `web/src/`; Hypothesis in `pipeline/tests/` |
| Session briefs | One written brief per session, naming the files to read and the commands that work. | `docs/kiro-sessions/` |

We did not use Kiro IDE, Kiro Web, Crew or powers for the build. The write-up, with what worked and what did not, is `docs/submission/kiro-writeup.md`. The demo script is `docs/submission/demo-script.md`, and the demo video's scripts are in `video/`.

## The watchman

A small ghost in a watchman's cap, with a lantern, stands at the bottom left of the Landing, the Result and the "Not dug yet" page. He is decoration and he guides. He says what to do next and never states a finding, a use or a tag. His lines are fixed copy in `web/src/lotcheck/copy.ts`, and a test fails if one holds a banned word or runs past 90 characters. His slip folds away after 7 seconds, he can be dismissed for the visit, and he never covers a control.

The one line that names a year is the lens line. When the lens shows a plan, he says "That's 1911, showing through." That is the name of the picture, as the label on the lens rim is.

Type an address the book does not hold and the field says:

> Nobody by that name in my ledger. I only haunt one block so far: try 2A Percy St.

"2A Percy St" in that message is a button that fills the field. A path that leads nowhere gets a page of his own: "This address leads nowhere."

## What it tells you, and what it does not

- **Buried screens; it doesn't certify.** It says nothing about soil, water or structures today. It is not a utility locate. Before you dig, request locates through [Ontario Dig Authority](https://ontariodigauthority.ca/).
- **The verdict is one of five tags**, decided by code from the plan's lettering: "Past industrial use recorded", "Industrial use recorded next to this lot", "A past use is lettered on these plans", "No industrial use lettered on these plans" and "Not covered yet".
- **"Industrial" comes from one short word list** in `web/src/evidence/industrialUse.ts`, matched on whole words. The tag always appears with the lettering that triggered it and the crop of the plan it was read from. The list's header says "Reviewed by: not yet".
- **"On this lot" and "next to this lot (within X m)"** follow the position-error rule in `.kiro/steering/evidence.md`. "Next to" uses a 30 m radius.
- **Names are the plan's lettering, quoted.** Buried never names a business or use the plan does not letter.
- **"No industrial use lettered" is not a clearance.** The page says so beside it.
- **Photographs and imagined views never produce a finding.** The aerial photographs (2025 and 1939) are for looking. The 1939 photograph is placed approximately, on the City's own caveat. The imagined views are made with an image model from the plans, carry "IMAGINED" in the picture, and are captioned "Not a photograph". A visitor has to choose one, and none is drawn inside the then-and-now frame.
- **Coverage: one block of Toronto, two plans.** The block has 168 lots. On the committed data 11 get "Past industrial use recorded", 83 "Industrial use recorded next to this lot", 1 "A past use is lettered on these plans" and 73 "Not covered yet". None gets "No industrial use lettered": the reviewed areas attest buildings only (session 051 notes). Outside the block the page says "Not reconstructed yet."

## Where it stands

The unit and browser counts are from the maintainer's runs of Nov 29 on the deployed build. The pipeline and `buried validate` figures are from the runs of Nov 25. None is a continuous check.

| State | What |
|---|---|
| Works today | Landing, suggestions, the dig, the Result with its row of years and lantern lens, the "As it may have looked" postcard, the watchman, the How page, the Sources page and the printable Report, at `buried.pages.dev`. They need no WebGL, work on a phone and request nothing outside the site. |
| Works today | 1,286 Vitest tests pass. The lot-check browser config passes 74 (desktop, 390 px, reduced motion, no WebGL). Pipeline pytest passes. `buried validate` is OK on 18 files and 178 features. |
| Works today | The pipeline (`fetch`, `inspect`, `present`, `align-check`, `tile`, `extract`, `publish`, `match`, `validate`), the `buried-evidence` MCP server, and the Studio on a maintainer's machine (it needs the Studio service run locally). |
| Draft | All 178 features. None has been reviewed by a named person, so every record says "draft, not yet reviewed". |
| Draft | The Industrial word list ("Reviewed by: not yet"). The landing's sentence ("On this block, six addresses stand on a former coal and wood yard.") is computed from the data and is only as good as the traced areas. |
| Draft | Control points for the plates, picked by eye in the northern two-thirds of plate 229. Position error is less certain outside their hull. |
| Parked | The raised 3D block and the walk test. Nothing on the site links to them. The Unity Player is not deployed. |
| Not built | A second block or city, 1947 imagery (two aerial records are registered, none is aligned or shown), a deployed Studio service, any claim about present-day condition. |
| Not built | A test on a real touch device. The phone passes run in Chromium at 390 px. |

Plate 232 (1931-35) is held out. No extraction setting or fixture was tuned on it.

## Built to outlive the hackathon

The licence is MIT. Nothing here depends on a hackathon account or a paid service: the site is static files, and the pipeline runs on a laptop.

The pipeline, the evidence format and the honesty rules are not written for Toronto. Every feature carries a source, a position error in metres and a review state, and the same rules decide "on this lot", "next to this lot" and what a page may say. A local historian, an archive or a school could use them for another block. We have not tried another city, and two limits are real: all stored data is in EPSG:26917 (UTM zone 17N), and `buried present` fetches the City of Toronto's open data.

To add a block of your own, from `pipeline/` (commands as in "Run it locally"):

1. Agree each source in `.kiro/steering/sources.md` and register it in `data/sources.json`.
2. `uv run buried fetch` and `uv run buried inspect` fetch and read the plates.
3. `uv run buried present` clips the present-day layers to your bounds.
4. Read control points by hand into `data/control/<id>.json` (`uv run buried control-crops <id>` writes the crops to pick them from) and set the plate's map area in `data/control/map_area/<id>.json`. Then `uv run buried align-check <id>` measures the error in metres.
5. `uv run buried tile`, then `uv run buried extract <id> --preview` proposes footprints. A person reviews them. `uv run buried publish <id>` writes evidence, and only if it validates.
6. `uv run buried match` links buildings across plates. `uv run buried validate` checks every file.
7. In `web/`, `npm run gen:landing-plan` rebuilds the landing's plan crop.

The industrial word list in `web/src/evidence/industrialUse.ts` is the part a new community would want to review first.

## Run it locally

The lot check needs only the web package. From `web/`:

```
npm install
npm test
npm run typecheck
npm run dev
```

`npm test` runs Vitest with fast-check. The site reads the contract files under `data/`. To build it and run the lot-check browser tests (no WebGL, own port 4178):

```
npm run build
npm exec -- playwright install chromium
npx playwright test -c playwright.lotcheck.config.ts
```

Screenshots go to `web/e2e/output/` (gitignored).

Pipeline, from `pipeline/` (Python 3.12 with [uv](https://docs.astral.sh/uv/)):

```
uv sync
uv run pytest
uv run ruff check .
uv run buried validate
```

The other commands (`fetch`, `inspect`, `present`, `align-check`, `control-crops`, `tile`, `extract`, `publish`, `match`, `manifest`) are listed in `.kiro/steering/tech.md`. `fetch` writes to `data/raw/`, which is gitignored.

The parked 3D block needs Unity 6000.3.26f1. From the repository root, `tools/unity.sh exec Buried.Editor.Setup.Run`, `tools/unity.sh test` and `tools/unity.sh build` set up, test and build the WebGL Player into `web/public/unity/` (gitignored). Set `UNITY_BIN` if the editor is not found.

## Repository layout

```
web/        Vite + React + TypeScript: the lot check pages, Report, Sources, Studio, Evidence Library
unity/      Unity 6 project for the parked 3D block (not deployed)
pipeline/   Python 3.12 package `buried_pipeline` and the `buried` command
data/       Contract files: schema, source registry, evidence, control points, alignment, present-day layers, tiles
docs/       Concept brief, session briefs and notes, submission documents
video/      Scripts for the demo video
tools/      unity.sh, the headless Unity runner
.kiro/      Steering, specs, hooks and agent configurations
```

All stored coordinates are EPSG:26917 (metres). Longitude and latitude do not appear in evidence.

## Sources and credits

- **Plates.** Goad fire insurance plan, Volume 3, plates 229 and 232. 1911 edition (revised to 1914): "Digitized and georeferenced by the University of Toronto Map & Data Library." 1931 (revised to 1935) edition: "Library and Archives Canada, National Map Collection (NMC-0013999). Digitized and georeferenced by the University of Toronto Map & Data Library." U of T lists the plans as out of copyright. The 1931-35 photographs carry the archive's own reproduction notice, so we rate the risk low, credit both institutions, and the maintainer has yet to confirm it for submission.
- **Present-day layers** (building outlines, property boundaries, address points, intersections) and the **aerial photographs** of 2025 and 1939: City of Toronto Open Data, "Contains information licensed under the Open Government Licence - Toronto." The City says its historic aerial photographs were not orthorectified and are provided as is.
- **1947 aerial photographs** (registered, not shown): "1947 aerial photographs: City of Toronto Archives. Georeferenced by the University of Toronto Map & Data Library."
- **Illustrations** (lantern, earth cross-section, paper, skyline, spade, watchman) and the **imagined views** were made with an image model. They are decoration, not evidence, and the Sources page says so.
- **Fonts**: Libre Baskerville, Source Sans 3 and IBM Plex Mono, self-hosted, each under the SIL Open Font License 1.1.

Full licence and rights notes: `.kiro/steering/sources.md` and the Sources page. The plates are greyscale; no material is recorded unless the plan's lettering states it.

## Licence

MIT. See `LICENSE`.
