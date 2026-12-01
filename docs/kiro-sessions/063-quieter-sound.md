# Session 063: quieter sound (builder)

Agent: `builder`. The maintainer listened on the live site: "you need different digging sound
effects as well; they play too often, it gets annoying on the map."

## Read first, and only these

- `web/public/lotcheck/sound/sound.json` (two new files, `scoop.mp3` and `earth.mp3`; `rope.mp3` is
  retired), `web/src/lotcheck/sound.ts` and its test, the places that call it (`DigOverlay.tsx`,
  `MapPage.tsx`, `LotPage.tsx`, `WatchmanFigure.tsx`, `LandingPage.tsx`), spec 08 requirement 18.

Do not touch anything else except tests and the Sources page line. One commit:
`git commit -m "<message>" -- <paths>`. No Co-Authored-By line. Amend requirement 18 first.

## The rule: few sounds, each tied to something the visitor did, never a loop

- **Remove** the looping `rope` sound entirely, and the hover sound on the map's lit lots.
- **The dig:** `flare` once when the dig starts. `earth` once, quietly (gain about 0.35), the
  first time the lantern starts moving down. `scoop` once each time the lantern arrives at a
  plan (not when leaving, not when passing back up), with `paper` 150 ms later as the slip
  unfolds. `thud` once at the bottom. Nothing else during the dig.
- **The Result:** `stamp` once when the stamp lands. Nothing on the years or the lens.
- **The map:** silent, except `flare` when a lit lot is clicked to start a dig.
- **The watchman:** `ghost` once per visit (remember it in `sessionStorage`), not once per page.
- **Never repeat:** the same sound cannot start again within 1.2 s, and no more than two sounds
  may be playing at once (drop the new one).
- Master gain 0.4.
- Tests: a unit test for the limiter (same sound within 1.2 s is dropped; a third concurrent sound
  is dropped), and browser tests with the test hook: a full dig by wheel requests exactly `flare`,
  `earth`, one `scoop` and one `paper` per plan, and `thud`, in that order; moving the pointer
  over ten lit lots on the map requests nothing; the ghost is requested once across Landing, Map
  and Result in one visit.

Run `npm --prefix web test`, typecheck, build and the whole lot-check browser config. Append to
`docs/kiro-sessions/060-notes.md` under "Session 063".
