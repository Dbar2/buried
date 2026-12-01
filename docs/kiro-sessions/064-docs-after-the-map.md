# Session 064: README and write-up after the map (architect)

Agent: `architect`. Sessions 060 to 063 added the map, a dig the visitor controls, sound, the
outline labels and a new mark. Bring the README and the write-up up to date. Keep the shape
session 059 gave them (what it is, who it is for, why it matters; Kiro impossible to miss).

## Read first, and only these

- `README.md`, `docs/submission/kiro-writeup.md`.
- `docs/kiro-sessions/060-map-dig-sound-logo.md`, `060-notes.md` (it has parts for sessions 061,
  062 and 063), `062-dig-stuck-and-map-polish.md`, `063-quieter-sound.md`.
- `.kiro/specs/08-lot-check/requirements.md` requirements 15 to 19 and the sections after them.

## Write

1. `docs/submission/README-draft.md`: the whole new README (the maintainer moves it into place).
   Change only what is no longer true or is missing:
   - Screenshots: `docs/progress/lot-check-landing.png`, `lot-check-dig.png`,
     `lot-check-result.png`, `lot-check-years.png` and the new `lot-check-map.png`. They were all
     retaken on Dec 1 from the live site. Alt text and captions for what they show now.
   - "Try it": the dig is lowered by the visitor (scroll, drag, arrow keys, or "Lower it for me");
     the outline labels and legend; the map at `/map` (drag, zoom, years, the lens, lit lots, fog
     marked "Not dug yet"); the sound button.
   - The Kiro table: sessions 001 to 064; spec 08's real totals (count them from the
     requirements file you read; say if you could not count tasks); the builder ran on
     `claude-opus-5.5` from session 060.
   - "Where it stands": 1,331 unit tests and 121 lot-check browser tests (4 skipped by design),
     from the maintainer's runs of Dec 1 on the deployed build. Coverage is still one block:
     11 lots with something recorded, 168 lots. Sound effects are generated and are decoration.
   - "Built to outlive the hackathon": add that the map shows plainly how far the records reach.
2. `docs/submission/kiro-writeup.md`, in place, under 1,900 words. Add a fifth step to "Changing
   direction" ("the map and the dig by hand", from two visitors' spoken feedback), and add from
   the notes only: the dig got stuck at the last plan on the live site and no test caught it,
   because no test sent wheel events at a real mouse's pace, and what was changed (the cause, as
   the notes give it, and the new tests); the "next to" lots are precomputed into a committed
   file with a test that fails if it is stale; one session was cut off by a network error and
   was restarted from the working tree; commands the builder was refused (`rm`, `git rm`, `sed`,
   `git grep`, `git commit --amend`) and how briefs work around that. Update counts and the
   session range. Do not mention any assistant or model maker other than Kiro and the model ids
   Kiro runs. Claim nothing the notes do not say.

Plain words, short sentences, no superlatives.
