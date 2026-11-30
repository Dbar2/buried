# Session 059: README and write-up for the judges (architect)

Agent: `architect`. Sessions 057 and 058 changed the Result: one frame with a row of years, the
lantern lens, three numbered steps, the watchman, the ledger message and the unknown-route page.
The README and the write-up still describe the divider and the old buttons. Bring both up to date
and make them pass what the organisers ask for:

- "Could a stranger understand what it does, who it is for, and why it matters in 30 seconds?"
- "Judges should never have to hunt for proof that you used Kiro." Name each Kiro feature and
  where it is in the repository.
- One judge: "something that solves a real problem and makes me think, I wouldn't have imagined
  building this before Kiro." Another: "Scare me, then make it easy ... a ghost that guides me or
  an error message that makes me laugh." Another: things that "outlive the hackathon", open
  source, useful to a specific community.

## Read first, and only these

- `README.md`, `docs/submission/kiro-writeup.md`.
- `docs/kiro-sessions/057-years-lens-and-watchman.md`, `057-notes.md` (it has a "Session 058"
  part), `058-years-punch-list.md`.
- `.kiro/specs/08-lot-check/requirements.md` requirements 11 to 14 only.

## Write

1. `docs/submission/README-draft.md`: the whole new README (you cannot write `README.md`; the
   maintainer moves it). Keep what is still true. Change:
   - The top: three short lines, "What it is", "Who it is for", "Why it matters", then the live
     link and "Try it in ten seconds: type `2a p`, press Enter". Category: Resurrection (the
     fire-insurance atlas is the dead technology).
   - Screenshots: `docs/progress/lot-check-landing.png`, `lot-check-dig.png`,
     `lot-check-result.png` and the new `lot-check-years.png` (the years row and the lens). Alt
     text and captions for what they show now.
   - "Try it": the years, the lens, "Show today underneath", the picture "As it may have looked".
     No divider, no "Today, outlines", no imagined view inside the frame.
   - A short section "The watchman": what he is, that he only says what to do next and never
     states a finding, and the ledger message quoted.
   - "Built with Kiro" directly after "Try it", as a table: feature, what we did with it, where
     it is in the repository. Sessions are 001 to 059.
   - A short section "Built to outlive the hackathon": MIT licence; the pipeline, the evidence
     format and the honesty rules are not specific to Toronto; what someone would need to add
     their own block (name the commands, from the existing "Run it locally").
   - "Where it stands": counts are 1,286 unit tests and 74 lot-check browser tests, from the
     maintainer's runs of Nov 29 on the deployed build. Everything else in that table stays
     unless the notes contradict it.
   - Add one line: the demo video's scripts are in `video/`.
2. `docs/submission/kiro-writeup.md`, in place. Keep it under 1,800 words. Change the counts and
   the session range, add 057 and 058 to "Changing direction" as the fourth step ("the years"),
   and add to the fitting sections, from the notes only: the spec was amended before code again;
   the builder found the brief contradicting requirement 14.4 (the watchman never states a year)
   and amended 14.3 and 14.4 instead of silently breaking the property; the builder cannot delete
   files, so two stubs were left for the maintainer; the multiply blend had not been working and
   why. Do not mention any assistant or model other than Kiro. Claim nothing the notes do not say.

Plain words, short sentences, no superlatives. Say where each figure comes from.
