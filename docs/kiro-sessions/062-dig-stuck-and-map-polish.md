# Session 062: the dig gets stuck, and map polish (builder)

Agent: `builder`. Session 061 is deployed. The maintainer walked the live site with real wheel
events and found one serious bug and five small things.

## Read first, and only these

- `docs/kiro-sessions/060-notes.md` (it has the "Session 061" part).
- `web/src/lotcheck/DigOverlay.tsx`, `digDepth.ts`, `LandingPage.tsx`, `MapPage.tsx`, `mapView.ts`,
  the lot-check CSS files, `web/e2e/session061.spec.ts` and the dig tests 060 added.

Do not touch `unity/`, `pipeline/`, `data/`, the hooks or the agents. One commit per item with
`git commit -m "<message>" -- <paths>`. No Co-Authored-By line. Amend spec 08 where an item changes a
requirement.

## 1. The dig never opens the Result (serious)

Reproduce on the built site, at 1440 by 900: open `/`, type "2a p", click the first suggestion,
wait 1 s, then send `mouse.wheel(0, 120)` every 200 ms. The overlay's `data-depth` goes -0.204,
1.855 after six notches, 2.175 after twelve, and then stays at 2.175 to 2.176 for the next 48
notches. The Result never opens and the lantern sits at the 1911 plan for ever. In the session
060 build the same wheel events reached the Result.

- Find the cause and fix it. Reaching the last plan and continuing downward must always open the
  Result.
- Make the ending forgiving as well: when the lantern rests on the last plan, show a clear button
  under its slip, "See what stood here", and after the last slip has been on screen for 4 s
  without input, the spade jolt plays and the Result opens by itself.
- **It is still too fast.** Six notches carried the lantern almost to the bottom, so a visitor
  cannot read the first slip. The whole descent through two plans should take about 2,400 px of
  wheel travel (about 20 notches of 120), spread evenly per plan, with the detent holding the
  lantern at each plan until a further 240 px is scrolled. On touch, one plan is about 60 percent
  of the window height of drag.
- Tests: a browser test that sends real wheel events at 200 ms spacing and asserts (a) after six
  notches the lantern is at or before the first plan, (b) the Result opens within 40 notches;
  one with wheel events at 16 ms spacing (a trackpad flick) with the same end; one that stops at
  the last plan and waits for the Result; one that presses the button. Property test: for any
  sequence of non-negative wheel deltas whose sum is at least the full travel, the final state is
  "done".

## 2. Small things

1. **Landing:** there is a blank pale chip at the top right of the plan's paper, near the
   lantern. It is the "Open the map" label with no readable text. Make it a readable paper label
   that does not sit under the lantern, or remove it and rely on the "Explore the map" button.
2. **Map, lens over Today:** where the first plan has no picture the lens shows black. Show
   parchment there with the words "off this sheet" in small type instead.
3. **Map, first load:** the frame is empty for several seconds on a slow connection. Until the
   first picture has loaded show the watchman's line in the frame, "Unrolling the map...", on
   the fog, and announce "Map ready" politely when it is.
4. **Map, the plan looks washed out white** against the fog. Lay it on parchment (the same
   multiply treatment as the Result) and give the plate a soft paper edge and shadow so it reads
   as a sheet lying on the dark ground.
5. **Map:** at the opening view the block still fills only about half the frame's height. Size
   the opening view on the plates' real outline (the rotated quadrilateral), not its bounding
   box, so the sheet nearly fills the frame with a margin of about 6 percent, and move the count
   card off the sheet.

## At the end, once

`npm --prefix web test`, `npm --prefix web run typecheck`, `npm --prefix web run build`, the whole
`npx playwright test -c playwright.lotcheck.config.ts` from `web/`, rerun whole after the last fix.
Append to `docs/kiro-sessions/060-notes.md` under "Session 062".
