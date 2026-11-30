# Session 058: years punch list (builder)

Agent: `builder`. Session 057 is a clear step up. The maintainer reran the tests (1,278 unit, 68
browser) and looked at `web/e2e/output/years-*.png`. Five small things remain.

## Read first, and only these

- `docs/kiro-sessions/057-notes.md`.
- `web/src/lotcheck/CompareView.tsx`, `watchman.ts`, `WatchmanFigure.tsx`, `NotFoundPage.tsx`,
  `copy.ts`, the lot-check CSS files, `web/e2e/years.spec.ts`.

Do not touch `unity/`, `pipeline/`, `data/`, the hooks or the agents. One commit per item with
`git commit -m "<message>" -- <paths>`. No Co-Authored-By line. Amend spec 08 where an item changes a
requirement.

## The list

1. **The years go above the picture.** Order in step 2: heading, instruction line, the row of
   years, the "Show today underneath" button on the same row or right under it, then the frame,
   then the caption. Cap the frame's height so that at 1440 by 900, with the step 2 heading at the
   top of the window, the heading, instruction, years and the whole frame are all on screen
   (frame height about 520 px). On a phone at 390 by 844 the years and at least 300 px of the
   frame are on screen together. Browser tests for both.
2. **The watchman names the right layer.** After the lens is first used he says "That's today,
   showing through." only when the lens shows today. When the chosen year is Today and the lens
   shows a plan, he says "That's 1911, showing through." (the plan's year). Unit test.
3. **His slip gets out of the way.** The slip folds away by itself 7 s after it appears (and at
   once when the visitor starts using the lens or the years on a phone). The ghost stays; a tap or
   Enter on him unfolds the last line again. He is a button with an accessible name, "The
   watchman: show the hint". The slip never covers the instruction line or the frame on a phone.
4. **The unknown-route page has a face.** Centre the watchman large (about 220 px) above the
   heading "This address leads nowhere." with his line under it and the "Back to the street"
   button. No small corner watchman on that page.
5. **The plan in the frame sits on paper**, not on a white box: lay it with
   `mix-blend-mode: multiply` over the parchment as before session 057, unless that hurts the
   lens. Say in the notes which you chose and why.

## At the end, once

`npm --prefix web test`, `npm --prefix web run typecheck`, `npm --prefix web run build`,
`npx playwright test -c playwright.lotcheck.config.ts` from `web/`. Look at the screenshots. Append
to `docs/kiro-sessions/057-notes.md` under a heading "Session 058".
