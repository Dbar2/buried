# Session 061: punch list after the map (builder)

Agent: `builder`. Session 060 landed all six parts; the maintainer reran everything (1,308 unit,
93 browser passed, 2 skipped) and looked at the screenshots. This is what is left.

## Read first, and only these

- `docs/kiro-sessions/060-notes.md`.
- `web/src/lotcheck/MapPage.tsx`, `mapView.ts`, `sound.ts`, `watchman.ts`, `WatchmanFigure.tsx`,
  `DigOverlay.tsx`, `LotPage.tsx`, the lot-check CSS files, `web/src/App.tsx`, the specs in
  `web/e2e/` that 060 added.

Do not touch `unity/`, `pipeline/`, `data/`, the hooks or the agents. One commit per item with
`git commit -m "<message>" -- <paths>`. No Co-Authored-By line. Amend spec 08 where an item changes a
requirement.

## The list

1. **The map opens too small.** At 1440 by 900 the block fills about a third of the frame. Open
   with the block filling about 80 percent of the frame's shorter side. Make the frame as tall as
   the window allows (from under the years to about 24 px above the bottom edge, at least 520 px;
   on a phone at least 60 percent of the window height). The count card must not cover the block
   at the opening view; put it bottom left on desktop if that is clearer, and make it foldable on
   a phone.
2. **Years on the map crossfade** in 400 ms like the Result (instant under reduced motion).
3. **The lens on touch**, on the map: a press-and-hold of 250 ms without movement shows the lens
   under the finger and it follows until release; a drag that starts moving sooner pans as now.
   Say so in the instruction line on a phone: "Press and hold for the lantern."
4. **Double click or double tap zooms in** about the point; a "Back to the block" button appears
   whenever the block is not fully in view and returns to the opening view.
5. **Sound that actually plays.** The stamp and the ghost almost never sound because every page
   is a fresh load. Do both of these:
   - Go from the dig to the Result, and between Landing, Map and Result links, without a full page
     load (History API navigation in `App.tsx`; the URLs, titles, focus handling and scroll reset
     stay correct, and a real reload on any URL still works).
   - Remember "the visitor has pressed something during this visit" in `sessionStorage`. On a
     fresh load with that flag, try to play; if the browser refuses, queue the sound and play it
     on the next press if that comes within 1.5 s, otherwise drop it.
   Add a hover sound on the map's lit lots: reuse `paper`, at most once per 600 ms.
6. **The watchman's slip on the Result** folds as soon as the visitor scrolls more than 200 px,
   so it never sits over the legend or the picture. The ghost stays and unfolds it on a tap.
7. **A browser test for the watchman's fog line** on the map.
8. **The lit lots on the map are easy to hit:** the hit area of a lit lot is at least 44 px at
   the opening zoom (grow an invisible target around small ones); the chip on hover names the
   addresses and the lettering and says "Click to dig here".

## At the end, once

`npm --prefix web test`, `npm --prefix web run typecheck`, `npm --prefix web run build`, the whole
`npx playwright test -c playwright.lotcheck.config.ts` from `web/` (rerun it whole after your last
fix). Look at `map-*.png`. Append to `docs/kiro-sessions/060-notes.md` under "Session 061".
