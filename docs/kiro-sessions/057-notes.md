# Session 057 notes: the years, the lantern lens and the watchman (builder)

## What was built

- Spec 08 requirements 13 (years, lens, three steps) and 14 (watchman) and small fixes 15; design notes; tasks 24 to 31; P14 to P18. `product.md` "Pictures" and rule 17, `design.md` (motion, the frame, the steps, the watchman), `tech.md` (commands).
- **One frame, a row of years** (`CompareView.tsx`, `photos.ts` `yearStops`). Stops: each plan, 1939, Today, with the year large and "fire-insurance plan" or "aerial photograph" under it. One radio group, 44 px stops, 400 ms crossfade, one instruction line, caption naming the picture. Every picture is drawn in the first plan's pixel frame (other plans by `tilePlacement` from their own corners), so the outline and viewBox never change with the year. The divider, the Then/Now groups, "Today, outlines" and the imagined top-down view are gone.
- **Lantern lens** (`lens.ts`, `CompareView.tsx`). 120 px radius (less on a narrow frame), eased 80 ms, label on the rim, touch by pointer events with `touch-action: pan-y`, "Show today underneath" toggle (`aria-pressed`, "Show the plan underneath" at Today).
- **Postcard** moved inside the record sheet under the years. **Steps** "1 What stood here", "2 Then and now", "3 The proof"; the proof (rows and provenance strip) lies under the sheet, the button and "What this does not tell you" beside it (sticky). Row wording is now `The word "coal" is on our industrial list.`
- **Watchman** (`watchman.ts`, `WatchmanFigure.tsx`, `NotFoundPage.tsx`): lines in `copy.ts`, dismissal in `sessionStorage`, slip lifted by `liftAbove`, hidden in print. Ledger message with the "2A Percy St" button. Press flare on "Dig" and lit lots. Phone suggestion list. Sources page lists him.

## Departures from the brief, and why

1. **No file could be deleted** (`rm`, `git rm` are not approved shapes). `web/src/lotcheck/divider.ts` and `web/src/lotcheck/Watchman.tsx` are now one-line stubs (`export {}`) with a comment. Please `git rm` both. The component is `WatchmanFigure.tsx` because `Watchman.tsx` and `watchman.ts` collide on a case-insensitive file system.
2. **Commits are grouped, not one per part.** Parts 2 to 5 share `CompareView.tsx`, `LotPage.tsx` and two CSS files, and parts 6 and 7 share `copy.ts` and `night.css`, so they went in three commits (spec and steering; years, lens, steps; watchman and small fixes) plus one for the tests and notes.
3. **Result line "Found something."** is said only for tags 4.2, 4.3 and 4.7. A lot with "No industrial use lettered" gets "Step through the years, then hold my lantern over the picture." (`WATCHMAN.resultQuiet`), because "Found something" would contradict the stamp (honesty rule 17). No lot in the committed data has that tag today (counts: not covered 73, next to 83, past industrial 11, past use 1), so the browser tests cannot reach it; a unit test covers it.
4. **"Not covered yet" lots that are a full check** (the plans exist but none is reviewed for the lot, like 153 Old Foundry Rd) get the "My spade hasn't reached this far" line, not "Found something".
5. **The watchman arrives on the Result once the plan tile has loaded**, not on first paint. His picture is 52 KB and put the Result over the 700 KB before-tile limit (756 KB). Before the tile it is now 636 to 704 KB across runs, so the margin is thin (limit 716 KB).
6. **Phone order:** the one-page record button follows step 2 and comes before step 3 (requirement 3.1's intent). On the desktop the button is in the side column. The brief's order puts the button after step 3.
7. **Phone suggestion list:** instead of pushing "Dig" down it opens under the button (the form is reordered with `display: contents`), so the button stays on the first screen.
8. **Unknown route page.** `routeFor` now gives `notfound` for any path nothing serves, with no query. Five existing route tests changed (`/lot`, `/lot/a/b`, `/walk`, `/find`, `/find/a/b` used to give the Landing).
9. **Spec 08 requirement 3.4's wording and 10.2 (the sweep) were edited**, since the divider and "Counts as industrial use" are gone. Contrast test allowlist: added `.lc-lens-disc`, `.lc-dig-button::after`, `.lc-lot-flare`; removed `.lc-grip` (copper is now only the registration crosses).
10. `Show today underneath` announces "Showing today underneath." (a fixed phrase) instead of the whole caption, because the picture may not have loaded yet when the key is pressed.
11. `docs/submission/devpost.md` showed as modified during the session. I did not touch it and did not commit it.

## What still looks wrong

- At 1440 by 900 the frame starts near y = 660, so only the top of the picture is on the first screen; the years row is below the fold. At 390 by 844 the frame is also below the first screen, and the watchman's slip covers the instruction line there. The lines "Step through the years" and the watchman's "Found something" are what point at it. A shorter step 1 (or a sticky years row) would help; I did not change the inscription.
- "recorded on the plans of 1911 and 1931-35" breaks at the hyphen on a phone (existing).
- The `Not covered yet` check page still draws a plan years row for lots with plans; that was already so.

## Tests

- `npm --prefix web test`: 141 files, 1278 tests passed (1 todo). New or rewritten: `lens.test.ts` (6), `watchman.test.tsx` (11), `photos.test.ts` (22, P12, P14, P15), `CompareView.test.tsx` (10, P5), `copy.test.ts` (8, P17, P18), `landing.realData.test.ts` (P18 on the committed addresses), route and Sources tests.
- `npm --prefix web run typecheck` and `npm --prefix web run build`: clean.
- `npx playwright test -c playwright.lotcheck.config.ts` from `web/`: 68 passed (lotcheck 14, night 23, photos 12, years 19), then 49 of them again after the last CSS change (phone stamp and heading colour). Screenshots in `web/e2e/output/` (`years-*.png`, `photos-*.png`, `night-result-*.png`).
- Not run: the other Playwright configs (hosting, block, phone, brand, art), Unity, pipeline.
