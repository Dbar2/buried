# Devpost submission text

Copy for each field of the Kiroween 2026 submission form, in the form's order. Facts are from `README.md` and `kiro-writeup.md` as of Nov 25. Fields that only the submitter can answer are marked "yours".

## Project overview

**Project name**

Buried

**Elevator pitch** (200 characters max)

Type an address and dig down through century-old fire-insurance plans to see what stood on that land, with the scan that proves it. Forgotten maps, rebuilt with proof.

**Thumbnail:** `docs/submission/media/devpost-thumbnail.jpg`

## Project details

**About the project**

```markdown
**Buried tells you what stood on your land a century ago, and shows you the proof.**

- **What it is:** a lot check. Type an address and dig down through old fire-insurance plans to see what was lettered on that lot: a coal yard, a machine shop, a factory.
- **Who it is for:** anyone about to buy, dig or plant on an old city lot, and the neighbours, gardeners and local historians who ask "what was here?"
- **Why it matters:** the answer is public and nobody reads it. On the one block we cover, six present-day addresses stand on a former coal and wood yard.

Try it in ten seconds: open [buried.pages.dev](https://buried.pages.dev), type `2a p`, press Enter.

## The problem

People buy houses, dig gardens and plant on old city lots without knowing what stood there before. Often somebody wrote it down. Fire-insurance plans from the early 1900s lettered every coal yard and factory, lot by lot. The scans are public, but nobody opens a 1911 atlas sheet before buying a house. The plans are a dead technology with a live use, which is why Buried is in **Resurrection**.

## What it does

1. **You type an address**, or pick a lot that glows. A ghost watchman tells you what to do next.
2. **The dig.** You lower a lantern through the plans yourself, by scrolling. It swings, and at each plan a paper slip shows what that plan says.
3. **The record.** "Here stood: Coal & Wood Yard, recorded on the plans of 1911 and 1931-35", with a rubber stamp for the verdict.
4. **Then and now.** Step through the years (1911 plan, 1931-35 plan, 1939 aerial photograph, today) and hold the lantern over the picture to see today showing through.
5. **The proof.** The plan's own lettering, cropped from the scan, beside every claim. One button gives you the record on a single page.
6. **The map.** Drag and zoom around the whole block on the old plan, switch years, and click any lot that glows to dig there. Everything the records don't reach is under fog marked "Not dug yet".

Buried screens; it doesn't certify. It says nothing about soil today. Every record says "draft, not yet reviewed" until a named person reviews it. Where the plans don't reach, it says "Not dug yet" instead of guessing.

## How we built it with Kiro

Every build session ran through **Kiro CLI** from a written brief. All 64 briefs and the whole `/.kiro` directory are in the repository.

| Kiro feature | How we used it |
|---|---|
| **Steering** | Seventeen numbered honesty rules that every session reads: banned words, "on this lot" versus "near", names are the plan's lettering. Tests enforce them. |
| **Specs** | Eight specs with EARS requirements, correctness properties and tasks. Spec 08, the lot check: 19 requirements, 22 properties and 39 tasks, with pure modules and their properties before any page. |
| **Property-based testing** | fast-check and Hypothesis. Example: a "Past industrial use recorded" stamp always has a trigger whose lettering holds a word from the list. |
| **Agent hooks** | Seven. They validate evidence on save, check source rights, run the banned-word tests, untick a task whose tests fail, and refuse any agent write that puts our held-out test plate in a tuning file. |
| **Custom agents** | Six, each with narrow permissions: an architect that writes specs and runs nothing, a builder with a command allowlist, readers that can question the evidence and never write it. |
| **MCP** | Our own read-only server, `buried-evidence`, so agents can query the committed evidence. |

**What we would not have built without Kiro:** a product that changed direction three times in two weeks (a 3D block, a street-level walk, then the lot check) and kept its rules and tests each time. The steering and specs carried over. Only the pages were thrown away.

**Where Kiro surprised us:** it measured a colour pairing we asked for at 1.6 to 1 contrast and banned it. It flagged a label that would have claimed more than our data supports.

## Design: a little mischief, then make it easy

The whole site is a night dig. The wait for a result is the fun part: you lower a lantern through the earth yourself, with a few quiet sound effects, and a paper slip shows what each plan says. A ghost watchman with a lantern says what to tap next, and the error for an unknown address reads "Nobody by that name in my ledger. I only haunt one block so far." It works on a phone, by keyboard, with reduced motion, and needs no WebGL.

## What is new here

- A historical map you can ask a question of by address, with the scan as proof beside the answer.
- Honesty as a tested feature: the verdict comes from code and one short word list, never from a picture or a model.
- Imagined views of the past that are always labelled "Not a photograph" and are never evidence.

## Built to outlive the hackathon

Buried is open source under the MIT licence. The pipeline that aligns a plan to today's map, the evidence format and the honesty rules are not specific to Toronto. Most old North American cities have plans like these, and a local history group could add its own block.

## Challenges we ran into

Our first two products looked impressive and gave a visitor no reason to care. Old plans also do not line up with today's map on their own: each plate is aligned from control points, and every outline carries its own position error, which decides whether the page may say "on this lot" or only "next to".

## Accomplishments that we're proud of

A page that shows its proof. 1,331 unit and property tests and 121 browser tests pass on the deployed build. The landing's headline number was recounted a second, independent way and held.

## What we learned

Name the visitor's first action before writing a spec. Write the rules once, in steering, and let every session inherit them. A spec whose task order puts properties before pages gives an agent a stopping rule.

## What's next

A named person reviewing the records so they stop saying "draft". More blocks of Toronto, then other cities.
```

**Built with** (tags)

kiro, typescript, react, vite, python, cloudflare-pages, fast-check, hypothesis, vitest, playwright, opencv, rasterio, shapely, mcp

**"Try it out" links**

- https://buried.pages.dev
- https://github.com/Dbar2/buried

**Image gallery:** `docs/progress/lot-check-landing.png`, `lot-check-dig.png`, `lot-check-result.png`, `lot-check-years.png`, `lot-check-map.png`

**Demo video URL:** the YouTube link, once the video is uploaded.

## YouTube

**Title**

Buried: what is buried under your address? (Kiroween 2026)

**Description**

```
Type an address and dig down through century-old fire-insurance plans to see what stood on that land, with the scan that proves it.

Try it: https://buried.pages.dev
Code: https://github.com/Dbar2/buried

Buried is a lot check for one block of Toronto, built with Kiro for Kiroween 2026. It screens; it doesn't certify.

0:00 What was there first?
0:13 Type an address
0:24 The dig, lowered by hand
0:32 The record and its proof
0:45 Then and now: the years and the lantern lens
1:07 Honest by design
1:21 Built with Kiro: steering, specs, property tests, hooks, agents, MCP
2:12 The map, and every old city has plans like these

Plans: University of Toronto Map & Data Library; Library and Archives Canada. Aerial photographs: City of Toronto, Open Government Licence - Toronto. Imagined views are made with an image model and labelled on screen. Narration and music generated with ElevenLabs.
```

Settings: visibility Public, "No, it's not made for kids", category Science & Technology. Thumbnail: `docs/submission/media/youtube-thumbnail.jpg`.

## Additional info

**Sponsor / Special Prizes:** yours. See "Bonus prizes" below.

**Submitter country of residence, age of majority, eligible jurisdiction:** yours.

**Category**

Resurrection. The dead technology is the fire-insurance atlas, brought back as something you can ask a question of.

**Public GitHub repo URL**

https://github.com/Dbar2/buried

**Working demo URL**

https://buried.pages.dev

**Testing instructions**

```
No login needed. Works in any current browser, on a phone too, without WebGL.
1. Open https://buried.pages.dev, type "2a p" and choose "2A Percy St".
2. Scroll down to lower the lantern through the plans (or press "Lower it for me"; Skip or Escape ends it).
3. On the record, step through the years (1911, 1931-35, 1939, Today) and hold the pointer or a finger over the picture: the lantern lens shows today through the plan.
4. Scroll down for the picture "As it may have looked" and step 3, "The proof". "Download the one-page record" opens the printable page.
5. Open "Map" in the header: drag, zoom, switch years, click a glowing lot.
Coverage is one block of Toronto. An address outside it shows "Not dug yet". Sound can be turned off in the header.
```

**How the project meets the main technology requirement**

```
Buried was built with Kiro CLI 3.1.0. Every build session ran non-interactively from a written brief; all 64 briefs are in docs/kiro-sessions/.

- Custom agents (.kiro/agents/, six): architect writes steering, specs and hooks and runs no commands; builder writes code and runs an allowlist of commands; coder and mechanic write files only; archivist and plate-qa read evidence through MCP and never write it.
- Hooks (.kiro/hooks/, seven): validate evidence on save, check source rights, run the banned-word tests, regenerate bridge types, untick a spec task whose tests fail, and refuse any agent write that puts the held-out plate into a tuning file.
- Specs (.kiro/specs/, eight): EARS requirements, a design with correctness properties, and tasks that name files and requirements. Spec 08 (the lot check) has 19 requirements, 22 properties and 39 tasks.
- Steering (.kiro/steering/, six files): seventeen numbered honesty rules, the tech decisions, the source rights table, the evidence rules and the design tokens with measured contrast pairs.
- MCP: our own local, read-only server, buried-evidence, with six tools over the committed evidence files.
- Property-based testing: fast-check in the web package and Hypothesis in the pipeline, for the properties marked [PBT] in the specs.
- Kiro powers: none used. Kiro IDE, Web and Crew: not used for the build.

The full write-up is docs/submission/kiro-writeup.md in the repository.
```

**Pre-existing code or work**

```
No pre-existing code. The project was started during the submission period.
Outside material, all listed with its rights on the site's Sources page: fire-insurance plan scans (University of Toronto Map & Data Library; Library and Archives Canada), City of Toronto open data (address points, property boundaries, building outlines, 2025 and 1939 aerial photographs; Open Government Licence - Toronto), open-source libraries and fonts.
Illustrations and the "imagined" views were generated with an image model during the hackathon and are labelled as such. The demo video's narration and music, and the site's sound effects, were generated with ElevenLabs.
```

**Bonus prizes**

- Best Demo: automatic.
- Social Blitz: needs a public post that starts with the hashtag. Draft below.
- Bonus Blog: needs a public post on a third-party platform. Draft in `blog-post.md`.
- Ghost of Kiroween Past: only if you registered for Kiroween 2025. Yours.
- Startup, Student, Kiro Crew: not entered.

**Social post draft**

```
#KiroweenHackathon26 My favourite thing about Kiro: steering. I wrote the honesty rules for my project once ("never name a use the old plan doesn't letter") and every session inherited them, with tests to hold them. That let me change direction three times in two weeks without starting over.

Buried: type an address, dig down through century-old fire-insurance plans, see what stood on that land, with the scan that proves it.
https://buried.pages.dev
```

**Registered for Kiroween 2025, submitter type, AWS employee, the two survey questions:** yours. Submitter type is Individual unless a teammate is added.
