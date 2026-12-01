# Session 060 notes: the map, a dig you control, sound, the outlines, a new mark

Builder session, from `060-map-dig-sound-logo.md`. Seven commits, one per part, tests green between them.

## What was built

0. **Spec and steering.** Spec 08 requirements 15 to 19, changes to 9.1, 9.3, 14.2 and 14.3, design notes, P19 to
   P22, tasks 32 to 39. `product.md`: the map and the dig by hand in "The lot check", sound, honesty rules 18
   (wider photographs are for looking), 19 (fog means "not dug yet") and 20 (sound is decoration). `design.md`: the new
   mark, the map's look, the dig's and the map's motion, a "Sound" section, reduced motion. `tech.md`: the new spec,
   `/map`, `gen:map-lots`, the sound hooks.
1. **Bugs.** The watchman's slip was re-measured on every scroll event (and every 400 ms), so `liftAbove` moved it as
   controls passed under it, and on a phone the "no room above" rule hid and showed it. It is now placed when it
   opens, once 600 ms later (the page's data arrives), on a resize and on a focus change; never on a scroll. The
   suggestion list: the coverage line (`z-index: 1`, later in the page) painted over the list inside the text column
   (also `z-index: 1`). The text column now has its own stacking context at 45, above the map, the spade and the
   watchman. Browser tests for both at 1440 and 390.
2. **The outlines.** `outlines.ts` (`outlineLegend`, `todayLotLine`, P19). Chips on the frame ("Your lot today" under
   the lot outline; "Where the 1911 and 1931-35 plans letter “Coal & Wood Yard”" above the dashed one), fading out of
   the lens's way. A legend under the caption with the two line styles; hovering or focusing a row thickens that
   outline. The dashed line is darker and wider than before. Step 1 has "Today's lot: 2A, 2B, 2C and 2D Percy St.
   Today's buildings are in the photograph under step 2." A lot that is only next to a use now shows that use's
   dashed outline (it showed none) and the "next to this lot" sentence.
3. **The dig.** `digDepth.ts` (P20) and a rewritten `DigOverlay`: wheel, touch drag, arrow keys, Page Up and Down,
   Space and the rail drive the depth; eased; a damped pendulum swing (at most 6 degrees); a soft catch at each plan,
   whose slip stays; "Lower it for me" (2.5 s a plan); the watchman's line after 6 s untouched; the spade jolt at the
   bottom. Reduced motion: no swing or easing, one plan per step, a "Next plan" button. Wheel and touchmove are
   taken by the dig (`passive: false`, `overscroll-behavior: none`, `touch-action: none`).
4. **The map.** `/map`, "The block by lantern": `mapView.ts` (P21), `mapLots.ts` (P22), `MapPage.tsx`, `map.css`.
   One transformed container with the pictures and one SVG; drag, wheel, pinch, buttons and keys; years 1911,
   1931-35, 1939, Today; fog with a soft edge and "Not dug yet" labels; recorded lots glow with a lantern pin and a
   chip; next-to lots dashed; the rest thin; the lens and "Show today underneath"; the paper card ("11 lots with
   something recorded. 168 lots on this block. One block of Toronto so far."); the list of recorded lots; the dig
   from a lot. Ways in: "Explore the map" beside "Dig", "Open the map" on the Landing's plan (its margin opens the
   map too), "Map" in the header, "See this lot on the map" on the Result (`/map?lot=<id>`). Sources: "Wider
   photographs for the map". First view transfers 3.7 MB.
5. **Sound.** `sound.ts` (Web Audio, fetched on first use, failures ignored), `SoundToggle` in the header of the night
   pages, `localStorage` key `buried.sound`, hooks `window.__buriedSounds` and `window.__buriedSoundPlay` (webdriver
   only), the Sources line.
6. **The mark.** `BuriedMark.tsx`: a lantern on a rope over three stepped strata, the lowest broken by a solid square;
   flame in `--lantern`. Header, loading mark, dig, favicon, social card (regenerated), `docs/brand/buried-mark.svg`.
   `Mark` is kept as an alias so the pages' imports did not change.

## Departures from the brief, and why

- **Numbering.** Spec 08 already had "Small fixes (session 057)" as 15.1 to 15.3. They are now S.1 to S.3 so the new
  requirements could be 15 to 19 as the brief asks.
- **One dashed outline, not one per use.** On 2A Percy St the plans letter two uses on the lot (the yard and a "Coal
  Shed"); two chips stacked over each other. The frame now draws only the use the inscription names; every use stays
  in "3 The proof". Requirement 15.1 says so.
- **Enter no longer skips the dig.** Escape and "Skip" do. Enter is not a lantern key and the brief keeps the rule
  that the press that started the dig never skips it. The old 7 s cap is gone while the visitor drives (9.3).
- **Reduced motion now opens the dig** (stepping), because the brief defines how it behaves there. Requirement 9.1
  changed; three browser tests that went straight to the Result now press "Skip".
- **The map's lot classes come from a committed file** for "next to" (`public/lotcheck/map-lots.json`, written by
  `npm run gen:map-lots` from `computeLotCheck` for every lot). Running the lot check for all 1,591 lots takes about
  20 s, too slow for the browser. A test compares the file with a fresh run. "Recorded" is the Landing's own
  `industrialLots`, so the count is the Landing's by construction. The one lot tagged "A past use is lettered" is
  drawn as "none" on the map, because the brief's count (11) is the industrial count.
- **"168 lots on this block"** is the lots the lot check reads (kind `check`); the present-day layer holds 1,591 lots
  clipped to the project bounds. Only the 168 are drawn.
- **Weight.** The brief said to give `/map` its own budget; requirement 17.9 says 4.5 MB (measured 3.7 MB: the 1911
  plate 2.2 MB and today's wider photograph 0.86 MB). It was written as 2.5 MB first and corrected after measuring.
- **The map's lens is for a mouse only.** On touch a drag pans, so the lens would fight it; "Show today underneath"
  is the touch way.
- **On the map the watchman's slip is not lifted** (`noLift`): the map view is a focusable control as large as the
  screen, and lifting over it put the slip on the years row.
- **On phones under 440 px the header shows the mark without the word "Buried"** (the link keeps its name), so Map,
  How it works, Sources and the sound button fit at 320 px with 44 px targets.
- **The 1939 wider photograph is marked "placed approximately"** by its source URL (`cot_historic_`), because its
  index entry has no `approximate` flag.

## What still looks wrong or is unproven

- **The stamp and ghost sounds almost never play.** The Result and every page are full page loads, and nothing may
  play before a press on that page; the stamp lands 1 s after load and the watchman appears on load, before any
  press. The dig's sounds (flare, rope, paper, thud) do play, since the dig starts from a press. A real fix needs a
  decision (for example, remembering the first press for the visit), which the brief does not make.
- The fog's "first zoom into fog" watchman line is not covered by a browser test.
- At 16 px the lantern is small; the strata and the square read, the lantern reads as a light. Judge
  `e2e/output/mark-sizes.png`.
- The map's plates are bright white scans on parchment; they are not toned (the compare view's rule: untouched scans).
- The map's year change is not crossfaded (it cuts), and a pinch does not ease. Design.md lists a 400 ms crossfade.
- On the phone dig the action buttons moved to the bottom, under the caption, because the rope ran through them at the
  top.
- Sound was not listened to: tests record requests and play nothing.

## Test counts

- `npm --prefix web test`: 147 files, 1,308 passed, 1 todo (after fixing the contrast test's lantern list; the run
  before had 1 failure there).
- `npm --prefix web run typecheck`: clean. `npm --prefix web run build`: built.
- `npx playwright test -c playwright.lotcheck.config.ts` from `web/`: 95 tests; the full run had 90 passed, 2 skipped
  (by design: touch on desktop, the idle line on phone) and 3 failed (a header target of 27 px and a 5 px overflow at
  320 px from the new "Map" link and sound button, and a Sources test that found two 1939 caveats); after the fixes
  those 3 and the 20 dig and map tests were rerun and pass.

## Files now unused

- `digTimeline.ts`'s timing (`stateAt`, `holdTime`, `skipTo`, `MAX_TOTAL_MS`, `GROUND_MS` and the rest): only its
  tests use them now; the overlay uses `buildDigTimeline` for the marks and slips and `digDepth.ts` for movement.
- `@keyframes dg-sway` in `web/src/styles/night.css` (the old looping sway).

## Session 061

Builder session, from `061-map-punch-list.md`. All eight items are done. Spec 08 has a new section, "Changes after the
map (session 061)": 1.6, 14.9, 17.13 to 17.17, 18.7 and 18.8. The browser tests are in `web/e2e/session061.spec.ts`,
which `playwright.lotcheck.config.ts` now runs.

1. **Opening view.** The frame now runs from under the years to 24 px above the window's bottom (at least 520 px; on a
   phone at least 60 per cent of the window). It is measured again once the years row is drawn. At the opening view
   the plans' block (the bounding box of the plates' map areas, not of the 168 lots, which spill past the plates)
   fills 80 per cent of the free room, centred in the part of the frame the count card leaves clear. The card stays
   at the lower right on a wide window, because the watchman holds the lower left. On a phone the card sits under
   the map, folded to its count, with a "Show the key" button. Pure helpers are in `mapView.ts` (`openingView`,
   `boxInView`, `frameHeight`, `isDoubleTap`, `hitRadius`).
2. **Crossfade.** The last year's pictures sit above the new ones and fade out over 400 ms. Lot lines stay on top.
   Under reduced motion the change is a cut.
3. **Touch lens.** A press held 250 ms with less than 6 px of movement shows the lens, which follows the finger until
   release. A move larger than that before 250 ms pans. The release after a hold does not open the lot under the
   finger, and a long press does not open the browser's menu. On a phone the instruction line ends "Press and hold for
   the lantern."
4. **Double click or tap, "Back to the block".** Both zoom in 1.6 times about the point. The button shows whenever the
   block is not wholly in view and returns to the opening view. On a lit lot the first click or tap already starts
   the dig, so the zoom only works off the lit lots. Items 3 and 4 went into one commit because they share the pointer
   handlers.
5. **Sound.** `web/src/shell/navigate.ts` moves between the Landing, the map and the Result in place with
   `history.pushState`, both at the end of the dig and on plain link clicks (a document click handler in `App.tsx`).
   Each location gets a fresh, keyed page tree. Scroll goes back to the top, and focus moves to the new page's `h1`
   unless the page moves it itself (the Landing's field after "Dig another address"). Back works, and so does a reload
   on any URL. Every other route is still a full load. `sound.ts` stores `buried.pressed` in `sessionStorage` on the
   first press. On a fresh load with that flag it tries the sound and waits 120 ms to see whether the audio starts. If
   it does not start, the sound is queued and plays on a press within 1.5 s, and is dropped after that. The ghost
   sounds once per page (path and query), not once per load. Pointing at a lit lot on the map plays `paper`, at most
   once per 600 ms.
6. **Slip on scroll.** On the Result a scroll of more than 200 px from where the slip opened folds it. The ghost stays.
   Departure: the fold is its own event (`scroll` in `slipReduce`), which does not hold back the next line. The full
   run showed why: with the phone's "use" fold, the lens's line ("That's today, showing through.") never appeared,
   because a hover scrolls the frame into view first. A new line therefore unfolds the slip again.
7. **Fog line test.** The map is panned with the arrow keys so the block moves off to one side, then zoomed with "+".
   The test checks that the line becomes "Fog means I haven't dug there. Yet." and saves `map-fog-*.png`.
8. **Hit areas and chip.** A lit lot smaller than 44 px on screen gets an invisible circle 44 px across at its
   centre, at any zoom. The chip now has a third line, "Click to dig here".

Found in the full run and fixed: at the phone's opening view none of the fixed "Not dug yet" labels was in the frame
(they sit 120 m outside the block). When none is on screen, one more label goes on a spot of the view that is checked
to be outside the plans' map areas.

Still open:
- The queued sound is unit-tested with a fake audio context but has not been heard in a real browser. Tests record
  requests and play nothing.
- The 80 per cent figure is measured on the bounding box of the map areas. The plates are slanted, so the drawn block
  looks a little smaller than that box.
- A double tap on a lit lot digs, because its first tap already does.

Test counts: `npm --prefix web test` 148 files, 1,324 passed, 1 todo (the lot check and shell files were rerun after
the last fix: 221 passed). Typecheck and build are clean. `npx playwright test -c playwright.lotcheck.config.ts`:
113 tests, 109 passed, 4 skipped by design. The whole run was repeated after the last fix.

## Session 062

Builder session, from `062-dig-stuck-and-map-polish.md`. Spec 08 has a new section, "Changes after the live walk
(session 062)": 16.10 to 16.12 and 17.18 to 17.22. The browser tests are in `web/e2e/session062.spec.ts`, which
`playwright.lotcheck.config.ts` now runs.

1. **The dig that never opened the Result.** Cause: session 060's soft catch. Whenever no input had come for 160 ms
   (`SETTLE_MS`), a target within 0.3 marks of a mark snapped onto it. A notch was 120 / 400 = 0.3 marks, and in
   floating point 2 + 0.3 - 2 is 0.29999…, which is under 0.3. So with notches 200 ms apart, every notch past the last
   plan was pulled back to the plan before the next one came, and the lantern sat between 2.175 and 2.176 for ever.
   The fix removes the timed snap. `digDepth.ts` now counts the wheel and the touch drag as travel in wheel pixels and
   maps travel to depth piecewise, with no timer: 240 px to the ground, a 120 px hold at Today, then per plan 720 px
   of movement and a 240 px hold (the detent), then 240 px to the bottom. Two plans take 2,520 px, 21 notches of 120;
   six notches leave the lantern halfway to the first plan. On touch one plan (960 px of travel) is 60 per cent of the
   window's height. Keys move 320 px a press; Page Down, Space, the rail and reduced motion still step mark to mark.
   At the last plan "See what stood here" shows under the slip, and after 4 s at rest with no input the dig goes on to
   the bottom by itself. While the button shows, the caption under the lantern hides, because at 1440 by 900 it lay
   over the button and took its clicks. On a phone the button takes the place of "Lower it for me", beside "Skip",
   and a slip with a thumbnail puts the picture above its words (the words were clipped at 390 px wide before this).
   Property test: any non-negative wheel deltas that add up to the full travel end at the bottom. The session 060
   wheel and touch tests were moved to the new pace (300 px to Today, 800 more to the first plan, a drag of 0.75 of
   the window).
2. **Small things.**
   1. The Landing's "Open the map" chip is removed. It sat under the lantern and showed as a blank pale box. "Explore
      the map" is the way in, and the paper's margin still opens `/map`.
   2. The map's lens over Today draws the first plan on parchment, without today's photograph under it, and says
      "off this sheet" when its centre is off the plates. The parchment ground needed a more specific selector than
      `.map-ground`, which comes later in `map.css`; the test checks the computed fill.
   3. Until the first plate has loaded, the frame shows the fog and the watchman's slip "Unrolling the map…". "Map
      ready" is announced once it has loaded. The test delays the tiles by 2.5 s.
   4. The plan is multiplied onto parchment. The parchment now sits inside the plate's clipped group, because a clip
      path isolates the group and the scan had only transparency to blend with. Under each sheet there is a blurred
      shadow, and round it a soft `--parchment-dim` edge.
   5. The opening view leaves a 6 per cent margin round the plans' outline (it filled 80 per cent before). The view
      never rotates, so the outline's extent on screen is the bounding box of the map areas' own points, which is what
      it already used; the gain is the margin. The count card keeps its place at the lower right and is clear of the
      sheet at both sizes (tested).

Items 2.2 to 2.4 went into one commit because they share `MapPage.tsx` and `map.css`.

Still open:
- The 4 s end and the button are the one part of the dig that advances by itself (16.11). Nothing else does.
- On a phone "See what stood here" is in the actions row, not directly under the slip, because the slip with its
  thumbnail reaches the bottom of the window there.
- The shadow under the sheet is mostly under the fog's soft edge, so it shows only faintly.

Test counts: `npm --prefix web test` 148 files, 1,328 passed, 1 todo (rerun whole after the two inventory tests were
updated for the new watchman line and the button's focus ring). Typecheck and build are clean.
`npx playwright test -c playwright.lotcheck.config.ts`: 124 tests, 119 passed, 5 skipped by design.

## Session 063

Quieter sound, after the maintainer's listen on the live site ("they play too often, it gets annoying on the map").
Requirement 18.2 was amended first and 18.2a added.

- The looping `rope` is gone from `sound.ts` and `DigOverlay.tsx` (its file stays in `public/lotcheck/sound/`, marked
  retired in `sound.json`, and is never fetched). The map's hover sound on lit lots is gone.
- The dig: `flare` at the start; `earth` (gain 0.35) the first time the lantern moves down; `scoop` on arriving at a
  plan while going down (not on leaving, not coming back up), `paper` 150 ms after it; `thud` at the bottom.
- The watchman's `ghost` is asked for once per visit (`sessionStorage` key `buried.ghost`), and only once a sound may
  be tried, so a first page with no press does not use it up.
- `Limiter` in `sound.ts`: the same sound is dropped within 1.2 s, and a third sound is dropped while two play (a sound
  counts as playing until its `onended`). Master gain 0.4.
- The Sources page's Sound section lists the seven effects and says none is a loop.
- Tests: `sound.test.ts` (the limiter, the gains, once per visit); `e2e/session063.spec.ts` (a wheel dig asks for
  exactly `flare`, `earth`, `scoop` and `paper` per plan, `thud`; ten lit lots hovered ask for nothing; one `ghost`
  across Landing, map and Result). The session 061 hover test was removed and session 060's sound test now expects
  `earth`, `scoop` and `paper` and no `rope`.

Test counts: `npm --prefix web test` 148 files, 1,331 passed, 1 todo. Typecheck and build clean.
`npx playwright test -c playwright.lotcheck.config.ts`: 125 tests, 121 passed, 4 skipped by design.
