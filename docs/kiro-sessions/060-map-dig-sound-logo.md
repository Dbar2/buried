# Session 060: the map, a dig you control, sound, the outlines, a new mark (builder)

Agent: `builder`. Two people used the live site on Nov 30 and talked while they did. What they said,
in their words:

- "It looks sick. It looks like a game." "It's cool how when you put the thing on, it shows you the
  circle with the satellite view."
- **Bug:** "this part's broken when you're going up and down ... all the text box the little ghost
  has ... it glitches when you scroll up and down."
- **Bug:** "when you search ... the footer is coming up on the drop-down menu." (The line "Covered
  so far: one block of Toronto ..." shows through the suggestion list on the Landing.)
- **Confusion:** "what is this outline right now? Is that the old building how it was? Or is that
  the parking lot? ... the real buildings that are there take up all this. I'm confused."
- **The dig:** "it should let you go down as you want, scroll down as you want, instead of just
  flashing through it ... it's kind of forced and quick, I can't even read it ... if you scroll
  down and it goes down, that would be better. And maybe it swings a little side to side."
- **Sound:** "adding sound effects when it's doing stuff."
- **A map:** "you can only go to a specific address ... what if, how Google is, you can scroll
  around ... have the old map, 1911, and move through it. For stuff you don't have, maybe it's
  blank, or some sort of fog or mist over it, and you have these specific areas you can click and
  it takes you to that place and shows you the details. And then you switch to 1931."
- The maintainer: "make a better logo, the one we have doesn't make sense."

Use the plan below. This is a large session: work in the order given, commit each part on its own,
and keep the tests green between parts.

## Read first, and only these

- `.kiro/specs/08-lot-check/requirements.md` requirements 8 to 14; `design.md` the parts on the
  dig, the compare view and the watchman; `tasks.md`.
- `.kiro/steering/product.md` sections "The lot check", "Pictures" and the honesty rules;
  `.kiro/steering/design.md` motion rules and tokens.
- `web/src/lotcheck/` (the files each part names), `web/src/shell/Header.tsx`, `web/src/App.tsx`,
  the lot-check CSS files, `web/e2e/years.spec.ts`, `night.spec.ts`, `lotcheck.spec.ts`.
- New assets, already on disk: `web/public/lotcheck/aerial/aerial.json` (a new `context` list:
  `context-2025.jpg` and `context-1939.jpg`, 1.6 km wide at 1 m per pixel, with `bounds` in
  EPSG:26917) and `web/public/lotcheck/sound/sound.json` (six short mp3 files).

Do not touch `unity/`, `pipeline/`, `data/`, the hooks or the agents. Commit with
`git commit -m "<message>" -- <paths>`. No Co-Authored-By line. You cannot delete files: if a file
becomes unused, list it in the notes.

## 0. Spec and steering first

Add requirements 15 to 19 to spec 08 (EARS, numbered, `[PBT]` where a pure function decides
something), with design notes and tasks: 15 the outlines explained, 16 the dig the visitor
controls, 17 the map, 18 sound, 19 the mark. Amend 9 and 14 where this brief changes them. In
`product.md` add the map and sound to "The lot check" and add honesty rules: the map's wider
photographs are for looking and never produce a finding; fog means "not dug yet", never "nothing
here"; sound is decoration. In `design.md` add the motion and sound rules below.

## 1. Two bugs

- **The watchman's slip flickers while the page scrolls.** Find the cause (it is probably the
  "never cover a control" placement recomputing on every scroll event, or the fold timer
  restarting). The slip's position and visibility must not change during a scroll: decide once
  when it opens and on resize. Browser test: scroll the Result from top to bottom in steps and
  assert the slip's visibility changes at most once.
- **The suggestion list must sit above everything on the Landing.** The coverage line and any
  other text must never show through or over it. Give the list an opaque background and its own
  stacking context above the page content. Browser test at 1440 and 390 that samples what is on
  top at points inside the list.

## 2. The outlines explained

There are two outlines in the frame and nothing says which is which.

- On the picture, each outline carries a small paper chip tied to it by a short leader line:
  solid line: "Your lot today"; dashed line: "Where the 1911 plan letters <name>" (the plan's own
  lettering, quoted; the year is the plan's). Chips never cover the lens label, and move out of
  the lens's way.
- Under the frame, a two-row legend with the same two line styles drawn beside the same words,
  then one plain sentence from a pure function: when they overlap, "The dashed area is where the
  plan shows it. It overlaps your lot, so the record says 'on this lot'."; when it is only near,
  "... It does not reach your lot, so the record says 'next to this lot'." `[PBT]`: the sentence
  always agrees with the record's relation.
- Hovering or focusing a legend row thickens that outline in the picture.
- In "1 What stood here", add one line under the sentence: "Today's lot: <addresses>. Today's
  buildings are in the photograph under step 2." so nobody thinks the outline is a building.

## 3. A dig the visitor controls

Keep the dig's look. Change who drives it.

- The lantern's depth follows the visitor: mouse wheel or trackpad, touch drag up and down, the
  arrow keys, Page Down and Space. Scrolling down lowers it; scrolling up raises it. Movement is
  eased, and the lantern and rope swing side to side with the speed of the movement and settle
  when it stops (a damped pendulum, a few degrees).
- At each plan's depth the lantern catches for a moment (a soft detent) and that plan's slip
  unfolds and **stays until the visitor moves on**. Nothing advances by itself while a slip is
  being read.
- A depth rail at the side shows Today and each plan as marks, with the lantern's place on it.
  Clicking a mark lowers the lantern there.
- One line under the lantern at the start: "Scroll down to lower the lantern." It fades after the
  first movement. A button "Lower it for me" plays the old automatic descent, slower than now
  (about 2.5 s per plan). "Skip" and Escape still end the dig.
- If nothing is touched for 6 s at the top, the watchman's line appears beside the instruction:
  "Go on. Scroll down. I'll hold the rope."
- Reaching the bottom plays the spade jolt and opens the Result as now. The key press or click
  that started the dig still can never skip it (requirement from session 054).
- Reduced motion: no swing and no easing; each wheel notch, key press or button "Next plan" steps
  to the next plan.
- The dig must not scroll the page behind it, and on a phone a downward drag must not trigger
  pull-to-refresh.
- Pure function `[PBT]`: depth to state. For any depth in range it returns exactly one current
  plan or "between", the slips shown are a function of depth only, and depth never leaves the
  range. Browser tests drive it with wheel events, keys and touch.

## 4. The map

A new page, `/map`, titled "The block by lantern". It is the old plan as a place you can move
around in.

- A pan-and-zoom view with no WebGL: one transformed container holding images and an SVG layer.
  Drag to pan, wheel or pinch to zoom, buttons "+" and "−", arrow keys and "+", "−" on the
  keyboard. Zoom range from the whole 1.6 km context down to about 0.25 m per pixel on the block.
- **Layers by year**, with the same row of years as the Result (1911, 1931-35, 1939, Today):
  - 1911 and 1931-35: the plan plate laid in place on parchment (the existing tile and its
    transform), over the wider photograph of **today**, which is dimmed and covered with fog.
  - 1939: `context-1939.jpg`, with the block's sharper 1939 photograph over it. Caption says
    "placed approximately".
  - Today: `context-2025.jpg`, with the block's sharper 2025 photograph over it.
- **Fog.** Everywhere the plans do not cover is under a slow drifting fog (the Landing's fog, and
  an SVG mask with a soft edge around the covered area). On the fog, a few quiet labels: "Not dug
  yet". The fog is on every year, so it is always clear how far the records reach.
- **Lots.** Every lot on the block is drawn. Lots with something recorded on them glow (lantern
  colour, slow pulse, off under reduced motion) and carry a small lantern pin; hovering or
  focusing one shows a paper chip with its addresses and the plan's lettering; clicking it starts
  the dig for that lot. Lots that are only next to a recorded site have a faint outline and open
  their record without a pin. Lots with no record are thin grey lines and still open their page.
- **The lantern lens** works here as on the Result: over a plan it shows today, over Today it
  shows the first plan. The button "Show today underneath" is here too.
- **A count and a legend** in a paper card at the corner: "11 lots with something recorded. 168
  lots on this block. One block of Toronto so far." (computed from the data, not typed), the
  line styles, and "Fog: not dug yet".
- **A list for everyone who cannot use a map:** under the map, "Lots with something recorded", a
  plain list of links (addresses and the lettering), which is also what a screen reader gets.
- **Ways in:** on the Landing, a second button beside "Dig": "Explore the map". The Landing's
  plan picture gets a visible label "Open the map" and opens `/map` when its paper margin is
  clicked (its lit lots still start a dig). The header gets "Map" before "How it works". The
  Result gets "See this lot on the map", which opens `/map` centred on the lot with it lit.
- The watchman on the map, on arrival: "Drag to wander. The lit lots have something under them."
  After the first zoom into fog: "Fog means I haven't dug there. Yet."
- The wider photographs load only on `/map`, after the plan. Keep the Result's weight under its
  limit. Give `/map` its own budget and test.
- Pure functions `[PBT]`: the view transform (screen to map and back is the identity; zoom about
  a point keeps that point still; pan is clamped so the block can always be brought on screen);
  the lot classes (every lot is in exactly one of recorded, next to, none, and the count equals
  the Landing's).
- Sources page: add the two wider photographs (same licence and attribution as the others, the
  1939 caveat).

## 5. Sound

Files and what each is for are in `sound.json`. Rules:

- Nothing plays before the visitor's first click, tap or key press on the page. After that sound
  is on by default, quiet (master about 0.5), and a speaker button in the header turns it off and
  on ("Sound on" / "Sound off", `aria-pressed`), remembered in `localStorage`.
- Where: `flare` when a dig starts; `rope` looping while the lantern is moving, its volume
  following the lantern's speed and silent when still; `paper` when a slip unfolds; `thud` on the
  spade jolt; `stamp` when the stamp lands on the Result; `ghost` when the watchman first appears
  on a page (once per page, never on scroll).
- One small module owns playback (Web Audio, files fetched on first use, failures ignored). No
  sound under `prefers-reduced-motion` unless the visitor turns it on. Nothing plays in tests
  unless a test asks; expose a test hook that records which sounds were requested, honoured only
  when `navigator.webdriver` is true.
- Sources page: one line, "Sound effects: generated with ElevenLabs. Decoration."

## 6. A new mark

The mark beside the word "Buried" is a striped circle and says nothing. Draw a new one as SVG:
a small lantern hanging on a short rope above three ground lines that step down like strata,
the lowest one broken by a small solid square (the thing that is buried). One colour plus the
lantern's flame in `--lantern`. It must read at 16 px (favicon), 28 px (header) and 96 px. Use it
in the header, the favicon, the web manifest icons if there are any, and the social card if the
card carries the mark. Keep the wordmark's type. Put the source at
`web/src/shell/BuriedMark.tsx` and export a plain SVG file to `docs/brand/buried-mark.svg`.

## Tests and the end

Unit and property tests beside each pure module. Browser tests in the lot-check config at 1440
and 390 for every part, reduced motion included. Update tests the changes make wrong; never
weaken an honesty test. At the end, once: `npm --prefix web test`,
`npm --prefix web run typecheck`, `npm --prefix web run build`,
`npx playwright test -c playwright.lotcheck.config.ts` from `web/`. Save screenshots named
`map-*.png`, `dig-*.png`, `outlines-*.png`, `mark-*.png` in `web/e2e/output/` and look at them: is
it obvious what each thing is and what to do next? Fix what is not.

Write `docs/kiro-sessions/060-notes.md`: what was built, every departure from this brief and why,
what still looks wrong, the test counts, and any file that is now unused.
