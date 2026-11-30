# Requirements: 08 Lot check

The lot check is the product (product.md "The lot check"). It reuses spec 05's `Report`, spec 06's
sheet transform and the Evidence Library. It changes no schema, pipeline command or evidence file.

**Glossary.** *Landing*, *Result*, *How page*: `/`, `/lot/<lot id>`, `/how`. *Trigger*: a feature on
or near the lot whose lettered use contains an entry of the *Industrial list* (the one reviewed list
in the Evidence Library). *Coverage area*: lots for which `buildReport` does not answer
`not_reconstructed`.

## Requirement 1: Routes and weight

1.1 THE Shell SHALL show the Landing at `/` (no query) and at `/place` without `lot`; the Result at
    `/lot/<lot id>` and `/place?lot=<lot id>`; the How page at `/how`; the Block page at `/block`
    and `/find/<slug>`. `/report`, `/studio`, `/sources` and `/explorer` stay as they are.
1.2 THE Shell SHALL NOT route `/walk`, and no page SHALL link to it.
1.3 THE Landing, Result and How page SHALL NOT request a URL under `/unity/`, load the bridge or
    create a WebGL context.
1.4 THE Landing SHALL transfer at most 950 KB (compressed HTML, script, CSS, fonts, images) before
    the visitor acts. THE Result SHALL transfer at most 700 KB before the plan tile is requested,
    and SHALL request the tile only after its text is on screen. (Session 053: the night art, about
    600 KB of WebP, is most of the new weight; the earth cross-section loads after the Landing is
    idle. Before it the figures were 600 and 550 KB; session 052 had raised the Result's from 400,
    because the schema validator is most of its weight.) (Session 055: the Result's figure stays 700 KB; the
    two picture indexes add about 5 KB. The photographs and imagined pictures are requested after the text
    and after the plan tile, never on the Landing, and are not counted in it.)

## Requirement 2: The Landing

2.1 THE Landing SHALL show, in order: header, kicker, headline, one sentence, the address field and
    "Dig", "or dig somewhere at random", the computed fact, the coverage line and the lit plan
    picture, with the texts in product.md (session 053 changed the headline, the sentence and the
    button; the "Try:" examples are replaced by the suggestions of requirement 8).
2.2 WHEN the address typed matches an address point inside the coverage area, THE Landing SHALL
    open that lot's Result. WHEN it matches none, THE Landing SHALL say "Not reconstructed yet." and
    nothing else. It SHALL reuse the existing address search.
2.3 THE plan picture SHALL outline each lot that has something recorded (the lots `industrialLots`
    finds, as the tag "Past industrial use recorded" decides), show its lettering on hover or focus,
    and dig there on a click. Its caption says how many lots on the block have something recorded.
    (`pickExamples` stays in `landing.ts`, no longer used by the page.)
2.4 THE fact SHALL come from `landingFact`, built with the sentence builder and checked. WHEN its
    count is 0 THE Landing SHALL omit it. [PBT: the count equals the address points inside areas
    lettered with that use]
2.5 THE coverage line SHALL take its years from the source registry. THE plan picture SHALL be the untouched scan with the fact's yard outlined from evidence
    geometry, not a drawn shape.

## Requirement 3: The Result

3.1 THE Result SHALL show, in order: title, tag, sentence, compare view, provenance strip, "What the
    plans show", "What this does not tell you", actions. On a desktop the compare view and the
    provenance strip are the left column and the rest the right. Under 900 px the order is the
    compare view, actions, "What the plans show", "What this does not tell you", the provenance
    strip, so the button is reached without passing the lettering crops (session 052).
3.2 THE title SHALL be `Report.place.heading`. THE tag SHALL be one of the five in 4.2 to 4.7, decided by
    `buildLotCheck` (requirement 4).
3.3 THE page SHALL print one sentence under the tag (session 052), about the use that covers the most
    of the lot (an area before a building when they cover the same; then the earlier plan), quoting
    its lettering with every plan that letters it in those words ("The 1911 and 1931-35 plans letter
    this lot “Coal & Wood Yard”."). The other uses are rows under "What the plans show".
3.4 "What the plans show" SHALL have one row per plan covering the lot and one for today. A plan row
    shows its lettering crop and a line from the record. A plan that letters nothing here says what
    that plan shows and states no finding. A use that matched the Industrial list says "The word
    “<entry>” is on our industrial list." (session 057; it was "Counts as industrial use (matched:
    <entry>)"). The row for today names the addresses on the lot and the
    number of City building outlines ("2A, 2B, 2C and 2D Percy St, 6 building outlines."). A
    lettering crop is at most 200 px wide, and at most 60 per cent of the column under 720 px.
3.5 "What this does not tell you" SHALL show three lines (session 052), begin with "Buried screens;
    it doesn't certify.", then "It does not say what is in the soil, water or structures today.",
    then "It is not a utility locate. Before you dig, request locates through Ontario Dig
    Authority." with the link of the Report's `beforeYouDigLink`. The Report's longer `cannotTell`
    and `beforeYouDig` lines stay in the one-page record, word for word.
3.6 THE actions SHALL be "Download the one-page record" (the Report for this lot; the one primary
    button), "Share this check" (copies `/lot/<id>`, with the data version as spec 05 does) and
    "See this block in 3D" (to `/block`; removed by task 10 if the Player is too large).
3.7 WHEN the lot is outside the coverage area, THE Result SHALL show the tag "Not covered yet", the
    sentence "Not reconstructed yet." and the coverage line, and nothing else.
3.8 THE provenance strip SHALL give, from the triggers' records (or the covering plans if none): the
    attribution line, "Positioned within about X m" (largest error), how the outline was traced and
    its review state (spec 05 `statusSentences`).

## Requirement 4: The verdict

4.1 THE Industrial list SHALL hold the entries in product.md rule 13 and nothing else, matched
    whole-word and case-insensitive on `lettering(use)` of buildings and areas. Session 052 adds
    `fac` (the surveyors' abbreviation of factory, lettered "Glove & Overall Fac." on the 1931-35
    plan) on the maintainer's decision. [PBT: only list entries trigger]
4.2 WHEN a trigger's relation is "on", THE tag SHALL be "Past industrial use recorded".
4.3 WHEN no trigger is on the lot and one is near it, THE tag SHALL be "Industrial use recorded next
    to this lot" and the sentence SHALL give "within X m" from the relation.
4.4 WHEN at least one plan is reviewed for the lot, no trigger exists and no use is lettered on the
    lot (4.7), THE tag SHALL be "No industrial use lettered on these plans", with "This is not a
    clearance. It says nothing about the land today." beside it.
4.5 WHEN no plan is reviewed for the lot (and 4.2, 4.3 and 4.7 do not apply), THE tag SHALL be "Not
    covered yet" with the Report's coverage sentence.
4.6 THE tags in 4.2 and 4.3 SHALL NOT appear without at least one trigger shown with its lettering
    and crop. WHEN the lettering has a banned word, THE page SHALL show the crop and name the plan,
    and not quote the words. [PBT]
4.7 (session 051, decision 1) WHEN no trigger exists and a use is lettered on the lot that matches no
    entry of the Industrial list, THE tag SHALL be "A past use is lettered on these plans" and the
    sentence SHALL quote that lettering. "Street cleaning" is not on the list, so a City works yard
    gets this tag and not 4.2. THE rows under "What the plans show" SHALL list every lettered use on
    or near the lot (within the Report's 30 m use radius), matched or not.

## Requirement 5: The compare view

(Session 057: the divider is gone. 5.1, 5.2, 5.4, 5.5 and 5.6 are replaced by requirement 13; 5.2's property
now reads: the outline path and the viewBox do not depend on the chosen year or the lens, P5. 5.3 holds.)

5.1 THE view SHALL draw the selected plan's untouched tile left of the divider, and today's building
    outlines and lot lines right of it, in one viewBox from one `SheetTransform`. [Replaced by 13.1.]
5.2 THE lot outline SHALL be the same on both sides, and the divider position SHALL NOT change the
    outline, the viewBox or which lot is outlined. [PBT] [Now: the year and the lens do not.]
5.3 THE view SHALL frame the lot's bounding box plus 15 m on each side, with the lot centred, and
    SHALL NOT draw evidence footprints on the scan. WHERE the frame reaches past the sheet's map
    area, THE view SHALL show parchment there and the note "edge of sheet <number>", not white.
5.4 THE plan switch SHALL list each plan covering the lot, earliest first. Choosing one changes the
    tile and the label only, and is announced to screen readers. [Replaced by 13.2.]
5.5 THE divider SHALL work by pointer, touch and keyboard, start at 50 per cent and clamp to 0..100.
    WHILE the tile loads, THE view SHALL show the frame, today's side and "Loading the plan." [Divider
    removed; the loading note stays.]
5.6 THE divider SHALL be one line with one round handle, and the lot outline SHALL be a 4 px
    `--lantern` stroke inside a 6 px `--ink` casing, the same on both sides. EACH corner label
    ("1911 plan", "Today") SHALL stay on its own side of the divider and SHALL be hidden when the
    divider leaves it no room, so no label touches the divider or the other label. [Replaced: the
    outline keeps its stroke and casing; there are no corner labels.]

## Requirement 6: How it works

6.1 THE How page SHALL show four steps (a plan is read; a person marks the outline; the outline is
    placed on today's map with a stated error; the lettering is checked against a reviewed word
    list), one picture each from committed scans, then "Built with Kiro" in at most five sentences.

## Requirement 7: Phone, keyboard and honesty

7.1 UNDER 720 px, THE pages SHALL use the single-column layout in design.md, with no sideways
    scroll at 320 px and touch targets of 44 px or more.
7.2 EVERY control SHALL work by keyboard with a visible focus ring.
7.3 NO text on the three pages SHALL contain a banned word or call a record "confirmed" that no
    named person reviewed, and every sentence SHALL pass `checkSentence`. [PBT]
7.4 "Buried screens; it doesn't certify." SHALL NOT be on the Landing. THE Studio SHALL be linked
    only from the Sources page.

## Requirement 8: Suggestions (session 053)

8.1 THE address field SHALL be an ARIA combobox with a listbox, arrow keys, Enter and Escape.
8.2 WHILE the visitor types, THE list SHALL hold at most seven addresses, each matching every token of
    the query: a token that starts with a digit matches the start of the house number, any other token
    the start of a word of the street name ("2a p", "percy", "king 52"). Addresses on a lot with
    something recorded SHALL come before any other, with a dot and the words "something recorded".
    [PBT: P7]
8.3 ON focus with nothing typed, THE list SHALL be headed "Try one of these" and hold the addresses
    with something recorded, one per lot, at most eight. "or dig somewhere at random" SHALL pick one.
8.4 WHEN nothing matches, THE page SHALL say "We have not dug there yet. Try one of these:" and show the
    same list. WHEN an address matches but its point lies in no lot, "Not reconstructed yet." stays.

## Requirement 9: The dig (session 053)

9.1 WHEN a visitor chooses an address on the Landing (field, suggestion, random or a lot on the plan),
    THE Landing SHALL play a full-window overlay, then open the Result. A direct visit to a Result
    SHALL NOT play it. UNDER `prefers-reduced-motion` there SHALL be no overlay.
9.2 THE depth ruler SHALL hold "Today" and then one mark per plan covering the lot, newest first, from
    the lot's `buildLotCheck` rows. At each mark the lantern SHALL pause and a slip SHALL show that row's
    first lettered use as the Result words it ("next door: ..." for a use near the lot), "nothing
    lettered here" when there is none, and for Today the address. [PBT: P8]
9.3 THE sequence SHALL take about 4.5 s with two plans (0.8 s to break ground, 1.2 s per layer, 0.8 s
    at the bottom, 0.5 s dark beat) and never more than 7 s. WHILE the lot check is built, THE lantern
    SHALL wait at the ground line with "Lighting the lamp…". "Skip", Escape and Enter SHALL go to the
    Result. [PBT: P9]
9.4 A polite live region SHALL say "Digging down through the plans" at the start and the verdict
    sentence at the end. Focus SHALL land on the Result's title.
9.5 THE dig SHALL show nothing the Result does not show, and the How page SHALL say so in one line.

## Requirement 10: The reveal (session 053)

10.1 THE record sheet SHALL open with an inscription from `buildLotCheck`: "HERE STOOD" for a use on the
     lot, "NEXT DOOR STOOD" with "within N m" for a use near it, "NOTHING LETTERED HERE" when the plans
     cover the lot and letter no use, "NOT DUG YET" outside the coverage. The verdict sentence and the
     not-a-clearance line stay under it. [PBT: P10]
10.2 THE tag SHALL be a rubber stamp with the same text. THE sheet SHALL rise in 0.6 s, the stamp land
     0.4 s later, the rows arrive one by one. (Session 057: the divider's sweep is gone.)
     UNDER reduced motion all of it SHALL be at its end state at once.
10.3 THE Result SHALL offer "Dig another address", back to the Landing with the field focused.

## Requirement 11: Photographs in the compare view (session 055)

11.1 THE compare view SHALL show one row of years (requirement 13) and, under it, one frame. The row
     SHALL hold one stop for each plan covering the lot (the first is the default), "1939" when its
     photograph holds the lot, and "Today". An imagined view SHALL NOT be a stop and SHALL NOT be drawn
     in the frame. [PBT: P14] (Session 057; it was two radio groups, Then and Now, with "Imagined,
     about 1911" among them. Session 058: the years are above the frame.)
11.2 THE photographs SHALL be placed by their `bounds` through the plan
     tile's own transform, and the lot outline and the "where it stood" outline SHALL stay on top of every
     layer with their dark casing. [PBT: P11]
11.3 UNDER the frame, one line SHALL name what is on screen, in plain words: "The 1911 plan, as digitized.",
     "2025 aerial photograph, City of Toronto." (the 1939 photograph adds "placed approximately"), or "Today's
     building outlines and lot lines, City of Toronto." While "Show today underneath" is on, the line begins
     "Showing today underneath." [PBT: P12] (Session 057; it named a left and a right layer.)
11.4 NO photograph SHALL load before the Result's text is on screen and the plan tile has loaded, and none
     SHALL load on the Landing. UNTIL a picture has loaded, the frame SHALL show today's outlines and lot
     lines (session 057: for a plan, the plan's own frame and "Loading the plan.").
11.5 NO finding, tag, sentence or inscription SHALL be taken from a photograph or an imagined view.
11.6 (Replaced by 13.4: no sweep; the Today stop fades from outlines to the photograph when it has loaded.)

## Requirement 12: Imagined views (session 055)

12.1 AN imagined view SHALL be offered only when one of its `feature_ids` is a lettered use on the lot, and
     SHALL never be the default. A lot that is only next to a recorded site SHALL get none. [PBT: P13]
12.2 THE Result SHALL show, directly under the years inside the record sheet (session 057; it was under
     the sheet and its provenance strip), "As it may have looked": the street picture, the
     index's caption and "Imagined from the <plan> plan. Not a photograph.". A click SHALL open it larger in
     a dialog (Escape closes, focus returns). THE picture SHALL never be cropped.
12.3 AT the layer where the plan letters a use on the lot, THE dig's slip SHALL carry a thumbnail of the
     street view of about 96 px, labelled "imagined".
12.4 THE Landing SHALL say what a dig shows (the plan, a 1939 aerial photograph, a photograph of today).
12.5 THE Sources page SHALL list the aerial photographs (licence, attribution, the City's caveat for 1939)
     and the imagined views (what they are, that they are not evidence, the sites that have one).

## Requirement 13: The years, the lantern lens and the three steps (session 057)

Why: on the live Result the six equal buttons did not say what they did, nothing said the divider could be
dragged, the imagined top-down view sat tilted with an empty wedge, and the picture was small beside a tall
column of text.

13.1 THE then-and-now frame SHALL show one picture at a time, as wide as the record sheet allows (at least
     760 px at a 1440 px window; the whole width on a phone), with the lot outline and the "where it
     stood" outlines drawn on top of it. (Session 058: at most 520 px tall, so on a wide window it is 3 to 2,
     780 by 520; on a phone it is square.) AT 1440 by 900, with the heading of step 2 at the top of the window,
     the heading, the instruction, the years and the whole frame SHALL be on screen together; ON a phone
     (390 by 844) the years and at least 300 px of the frame SHALL be.
13.2 ABOVE the frame, under the instruction line (13.3), THE Result SHALL show one row of years drawn as
     stops on one line: one for each plan
     covering the lot, then "1939" when its photograph holds the lot, then "Today". Each stop shows the
     year large and a plain label under it ("fire-insurance plan", "aerial photograph"). The row SHALL be
     one radio group (arrow keys move, targets of 44 px, changes announced politely), and the first plan
     SHALL be chosen at first. [PBT: P14. The stops are in time order, have no duplicate key, end with
     Today and never hold an imagined view.] (Session 058; it was under the frame.)
13.3 ABOVE the years THE Result SHALL show one line: "Step through the years. Hold the lantern over the
     picture to see what stands there today." WHEN Today is chosen it SHALL read "Hold the lantern over the
     picture to see what stood here."
13.4 WHEN a year is chosen THE frame SHALL crossfade to its picture in 400 ms (at once under reduced
     motion). UNTIL today's photograph has loaded THE Today stop SHALL show today's building outlines and
     lot lines. THERE SHALL be no "Today, outlines" choice.
13.5 WHILE the pointer is over the frame, a round lens of about 120 px radius with a `--lantern` rim and
     glow SHALL follow it and show the lens layer in register with the picture under it: today's picture for
     any plan or the 1939 photograph, the first plan when Today is chosen. [PBT: P15. The lens layer is
     never the frame's layer and never an imagined view.]
13.6 ON touch THE lens SHALL appear under the finger while it is down and follow a drag, and SHALL NOT stop
     the page scrolling when the finger moves mostly up or down.
13.7 A button beside the years (on the same row where there is room, right under them where there is not;
     session 058), "Show today underneath" (`aria-pressed`; "Show the plan underneath" when
     Today is chosen), SHALL swap the whole frame to the lens layer while it is pressed, and the caption
     SHALL say so. WHILE it is pressed the lens SHALL not follow the pointer.
13.8 THE lens SHALL ease toward the pointer in about 80 ms (no easing under reduced motion), and a small
     label on its rim SHALL read "today" or the plan's year.
13.9 THE lens layer's picture SHALL be requested only after the Result's text and the plan are on screen
     (11.4).
13.10 THE imagined street picture of requirement 12 SHALL sit directly under the frame's caption (session 058;
      it was under the years).
13.11 THE Result SHALL read top to bottom as three steps, each with a small numbered heading in the kicker
      style: "1 What stood here" (the inscription and stamp), "2 Then and now" (instruction, years, the
      "Show today underneath" button, frame, caption, picture), "3 The proof" (the lettering crops and the provenance strip). The one-page record button and
      "Share this check" follow (on a phone they follow step 2, as 3.1 says). Every honesty line and the
      review status stay.

## Requirement 14: The watchman (session 057)

14.1 THE Landing, the Result, the "Not dug yet" page and the page for an unknown route SHALL show the
     watchman, a small ghost with a watchman's cap and a lantern (`web/public/lotcheck/art/watchman.webp`),
     with a paper speech slip beside him. HE SHALL NOT appear during the dig, on the How page, the Sources
     page, the Studio, the Block page or the Report, nor in print.
14.2 HE SHALL be about 88 px tall (64 px under 720 px wide), at the bottom left of the window, and bob 6 px
     over 4 s. THE slip SHALL be real text in a polite live region (`role="status"`) with a close button of
     44 px. THE close button SHALL dismiss him for the visit (kept in `sessionStorage`). THE slip SHALL NOT
     cover a control: where it would, it sits above that control. [PBT: P16]
14.3 HIS lines are fixed copy (`copy.ts`) and are exactly these. Landing, on arrival: "Evening. Type an
     address, or pick a lot that glows. I'll hold the lantern." Landing, after 12 s with nothing typed: "Not
     sure? Try 2A Percy St." Result, on arrival: "Found something. Step through the years, then hold my
     lantern over the picture." Result, after the lens is first used: "That's today, showing through." WHEN
     the chosen year is Today, so that the lens shows a plan, it SHALL name that plan's year instead:
     "That's 1911, showing through." (session 058).
     "Not dug yet" page: "My spade hasn't reached this far. One block so far, and I'm only one ghost."
     Unknown route: "Nothing down this hole. Back to the street?" with a link to the Landing.
14.4 NO line SHALL hold a banned word or exceed 90 characters. THE watchman SHALL say what to do next and
     SHALL NOT state a finding, a use, a year, a tag or a source, EXCEPT that the lens line names the year
     of the plan the lens is showing (the name of the picture, as the lens's own label does): honesty rule 17 covers him as it covers
     the dig. [PBT: P17]
14.5 WHEN he first appears HE SHALL drift up from the bottom edge in 500 ms and the slip SHALL unfold
     after him in 200 ms. UNDER reduced motion he is simply there.
14.6 WHEN the address field is submitted with text that matches no address, the field's message SHALL read
     "Nobody by that name in my ledger. I only haunt one block so far: try 2A Percy St." It SHALL be tied
     to the field with `aria-describedby`, and "2A Percy St" in it SHALL be a button that fills the field.
     [PBT: P18. The example is an address in the address book.]
14.7 THE route for an unknown path (no query) SHALL show the watchman's line for it and a link to the
     Landing, not the Landing itself. (Session 058: on that page he stands large, about 220 px tall and
     centred, above the heading "This address leads nowhere.", with his line under the heading and the
     "Back to the street" button under that. There is no small corner watchman and no slip on that page.)
14.8 (Session 058.) THE slip SHALL fold away by itself 7 s after it appears, and at once when, on a phone, the
     visitor starts using the lens or the years. THE ghost SHALL stay, and SHALL be a button named "The
     watchman: show the hint": a tap or Enter on him SHALL unfold the last line again. A new line (the idle
     line, the lens line) SHALL unfold the slip, except after the visitor has started on the picture on a phone,
     when it waits for a tap. ON a phone THE slip SHALL NEVER cover the instruction line or the frame: it sits
     above them, and where there is no room above them it is not shown.

## Small fixes (session 057)

15.1 ON a phone THE suggestion list SHALL NOT cover the "Dig" button: the list (and the messages) open under it.
15.2 A press on "Dig" or on a lit lot SHALL flare the lantern for 150 ms (none under reduced motion).
15.3 THE Sources page SHALL list the watchman among the decorative illustrations.
