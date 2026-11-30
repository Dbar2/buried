# Session 057: the years, the lantern lens and the watchman (builder)

Agent: `builder`. The maintainer used the live Result and said: switching between the pictures is
confusing, it is not clear what the buttons mean or do, and the page should be more immersive and
have some fun in it. A judge's words for what we are after: "Scare me, then make it easy. I want an
interface with a little mischief in it, like a ghost that guides me or an error message that makes
me laugh. If I smile and still know what to tap next, you've won me over."

What is wrong today, from screenshots of `/lot/5451729`:

- Six equal buttons in two rows ("1911 plan", "1931-35 plan", "1939 photo", "Imagined, about 1911",
  "Today, photo", "Today, outlines") with tiny "Then" and "Now" labels. Nothing says what they do.
- Nothing says the divider can be dragged.
- The imagined top-down view sits tilted in the frame with an empty wedge beside it.
- The picture is small (about 540 px) while a tall column of text runs beside it.
- On a phone the suggestion list on the Landing covers the "Dig" button.

## Read first, and only these

- `.kiro/specs/08-lot-check/requirements.md` requirements 5, 7, 11 and 12; `design.md` only the
  parts on the compare view; `tasks.md`.
- `.kiro/steering/product.md` section "Pictures (session 055)" and honesty rule 17;
  `.kiro/steering/design.md` only the motion rules and the tokens.
- `web/src/lotcheck/CompareView.tsx`, `compare.ts`, `divider.ts`, `LotPage.tsx`, `Postcard.tsx`,
  `LandingPage.tsx`, `AddressCombobox.tsx`, `copy.ts`, `web/src/styles/lotcheck.css`,
  `web/e2e/photos.spec.ts`, `web/e2e/lotcheck.spec.ts`.
- `web/public/lotcheck/art/art.json` (a new entry, `watchman.webp`, is the ghost).

Do not touch `unity/`, `pipeline/`, `data/`, the hooks or the agents. Commit each numbered part on
its own with `git commit -m "<message>" -- <paths>`. No Co-Authored-By line.

## 1. Spec and steering first

Amend spec 08 before any code. Replace requirement 11.1 and add requirements 13 and 14 as below (EARS
wording, numbered, properties marked `[PBT]` where a pure function decides something). Add the
matching design notes and tasks. In `product.md` "Pictures", change "The compare view can show ...
views imagined from the plans" so it says the imagined view is shown only as the labelled picture
"As it may have looked", never inside the then-and-now frame. In `design.md` add the motion rules
for the lens and the watchman (durations below, all off under reduced motion).

## 2. One picture, a row of years

Replace the two rows of buttons and the divider with this:

- **One frame**, as wide as the record sheet allows (aim for 760 px or more at 1440 wide; full width
  on a phone). Move "What the plans show" so it no longer squeezes the frame: under the frame, or a
  narrower column. The frame keeps the lot outline and the "where it stood" outline on top.
- **A row of years under the frame**, drawn as stops on one line, like depth marks: one stop per
  plan covering the lot, then "1939", then "Today". Each stop has the year large and a plain label
  under it: "fire-insurance plan", "aerial photograph", "aerial photograph". It is one radio group
  (arrow keys move, 44 px targets, announced politely). The first plan is the default.
- **Choosing a year crossfades** the frame to that picture in 400 ms.
- **One instruction line** above the frame, in body text: "Step through the years. Hold the
  lantern over the picture to see what stands there today."
- The caption under the frame names what is on screen in plain words, as requirement 11.3 does now
  ("placed approximately" stays for 1939).
- Remove "Today, outlines" as a choice. Until today's photograph has loaded, show the outlines
  (requirement 11.4 stays).
- Remove the imagined top-down view from the frame. `imagined.json` keeps its entries; nothing
  reads the top-down ones after this.

Pure function, with a property test: given a lot's layers, the list of year stops is in time
order, has no duplicates, always ends with Today, and never contains an imagined view.

## 3. The lantern lens

- When the pointer is over the frame, a round lens (radius about 120 px, soft amber rim and glow,
  `--lantern`) follows it and shows **today's photograph** inside the circle, in register with the
  picture under it. When the chosen year is Today, the lens shows the **first plan** instead, and
  the instruction line reads "Hold the lantern over the picture to see what stood here."
- Touch: the lens appears where the finger is while it is down and can be dragged. It must not
  block page scrolling when the finger moves mostly up or down.
- Keyboard and no pointer: a button beside the years, "Show today underneath" (pressed state,
  `aria-pressed`), swaps the whole frame to the lens's picture while pressed on, and the caption
  says so.
- The lens eases toward the pointer (about 80 ms). Under reduced motion it follows without easing
  and the crossfade is instant.
- A small label rides on the lens rim: "today" or the plan's year, so nobody has to guess what the
  circle is showing.
- The lens picture loads only after the Result's text and the plan are on screen (11.4).

Pure function, with a property test: for any chosen year, the lens layer is never the same layer
as the frame, and is never an imagined view.

## 4. "As it may have looked" moves up

Put the street picture directly under the years, inside the record sheet, at a good size, with its
caption and "Imagined from the <plan> plan. Not a photograph." It still opens larger in a dialog,
is never cropped, and appears only where 12.1 allows.

## 5. Plain section headings

The Result reads top to bottom as three steps, each with a small numbered heading in the page's
label style: "1 What stood here" (the inscription and stamp), "2 Then and now" (frame, years,
picture), "3 The proof" (the lettering crops and the provenance strip). The record button and
"Share this check" follow. In "The proof", write "Counts as industrial use (matched: coal)" as
"The word "coal" is on our industrial list." Keep every honesty line and the "draft, not yet
reviewed" status.

## 6. The watchman

`web/public/lotcheck/art/watchman.webp` is a small ghost with a watchman's cap and a lantern, on a
transparent background. He is the guide. He is decoration and says only what to do next: he never
states a finding (honesty rule 17 covers him, say so in the spec).

- He is about 88 px tall (64 px on a phone), sits at the bottom left of the window, bobs slowly
  (6 px, 4 s), and has a small paper speech slip beside him with one short line. A close button on
  the slip dismisses him for the visit (remember it in `sessionStorage`). The slip is real text,
  `role="status"`, and never covers a control: if it would, it sits above the control.
- Lines, exactly:
  - Landing, on arrival: "Evening. Type an address, or pick a lot that glows. I'll hold the lantern."
  - Landing, after 12 s with nothing typed: "Not sure? Try 2A Percy St."
  - The dig: he is not shown.
  - Result, on arrival: "Found something. Step through the years, then hold my lantern over the picture."
  - Result, after the lens is first used: "That's today, showing through."
  - "Not dug yet" page: "My spade hasn't reached this far. One block so far, and I'm only one ghost."
  - Unknown route (404): "Nothing down this hole. Back to the street?" with a link to the Landing.
- **Errors with a smile.** When the address field is submitted with text that matches no address:
  the field's message reads "Nobody by that name in my ledger. I only haunt one block so far: try
  2A Percy St." It is tied to the field with `aria-describedby`, and "2A Percy St" in it is a
  button that fills the field.
- He drifts up from the bottom edge when he first appears (500 ms) and the slip unfolds after him
  (200 ms). Under reduced motion he is simply there. He is hidden in print and on the Report.
- Put all his lines in `copy.ts` with a test that none holds a banned word and none is longer than
  90 characters.

## 7. Small fixes

- Phone Landing: the suggestion list must not cover the "Dig" button. Put the button above the
  list's reach, or let the list push it down.
- Give the "Dig" button and the lit lots a short press effect (the lantern flares for 150 ms).
- Sources page: add the watchman to the list of decorative illustrations.

## Tests

Unit and property tests for the two pure functions, the watchman's lines and the address error.
Browser tests in the lot-check config at desktop and 390 px: the years change the picture; the
lens shows a different layer from the frame under the pointer; the keyboard button works; the
watchman appears, can be dismissed and stays dismissed; the unknown-address message appears and
its button fills the field; nothing overlaps the "Dig" button on a phone; reduced motion still
passes. Update the tests that named the old buttons and the divider. Remove code that nothing
uses any more.

## At the end, once

`npm --prefix web test`, `npm --prefix web run typecheck`, `npm --prefix web run build`,
`npx playwright test -c playwright.lotcheck.config.ts` from `web/`. Open the screenshots of the
Result at 1440 and at 390 and look at them: is it obvious in five seconds what to tap? Fix what is
not. Write `docs/kiro-sessions/057-notes.md`: what was built, every departure from this brief and
why, what still looks wrong, the test counts.
