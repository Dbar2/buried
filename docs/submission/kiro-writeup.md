# How we used Kiro to build Buried

We built a lot check: type a Toronto address and see what the 1911-14 and 1931-35 fire-insurance plans lettered on that lot, with the scan it was read from. The product changed direction three times in two weeks (a raised 3D block, a walk-through test, then the lot check). Then the Result was rebuilt around a row of years, and two visitors' feedback led to a map and a dig the visitor controls. The specs and steering made that affordable, because the evidence model and the honesty rules carried over each time.

## 1. Kiro IDE, CLI, Web, Crew

Every session ran through Kiro CLI 3.1.0, non-interactively, from one written brief. The briefs are in `docs/kiro-sessions/` (001 to 064), with `*-notes.md` files where a builder recorded findings. From session 060 the builder ran on `claude-opus-5.5`. We installed the IDE (1.4.154) but did not use it, Kiro Web or Crew for the build, so we have no comparison between surfaces. The hackathon credit pool (4,000) was used up on Nov 25. Later sessions ran on plan credits.

A command outside an agent's allowlist is refused before it starts, so briefs name the command shapes that work. The builder was refused `rm`, `git rm`, `sed`, `git grep` and `git commit --amend`. In session 057 that left two one-line stubs, `divider.ts` and `Watchman.tsx`, for us to `git rm`. Since session 060 the briefs say the builder cannot delete files and ask it to list unused files in its notes. One session was cut off by a network error, and we restarted it from the working tree.

## 2. Custom agents

Six agents in `.kiro/agents/`, each with narrow permissions:

| Agent | May | May not |
|---|---|---|
| architect | Write steering, specs, hooks, `docs/` | Run commands, write code |
| builder | Write files; run `uv`, `npm`, `npx`, `tools/unity.sh`, `git add/commit` | `git push/reset/checkout/clean`, `rm -rf`, `curl` |
| coder, mechanic | Write files; mechanic edits `*.md` only | Run commands |
| archivist, plate-qa | Read through the MCP server; write notes | Write `data/` or `.kiro/`; publish |

A unit test cannot judge a page's look, so builders compared their screenshots with target pictures in `docs/brand/` and ended each notes file with what still looked wrong. The archivist has not been run.

## 3. Agent hooks

Seven files in `.kiro/hooks/`. They validate evidence on save, check source rights, run the banned-word tests, regenerate the bridge types, and untick a spec task whose suites fail. One refuses an agent write that puts plate 232 (1935, the held-out plate) in an extraction parameter file, a fixture or `data/control/map_area/`. No agent has tripped it in a real session, so we cannot say it changed anything.

Kiro refused the architect's writes under `.kiro/hooks/` (session 012) and the builder's write to `.kiro/settings/mcp.json` (session 025), though the permission rules allowed both.

## 4. Spec-driven development

Eight specs: evidence model, pipeline, Explorer, Studio, Report, first visit, walk test, lot check. Each has numbered EARS requirements, a design with Correctness Properties, and tasks that name files and requirements. A task is ticked only when its tests pass.

Spec 08 now has 19 requirements and 22 properties (P1 to P22). It had 39 tasks at the end of session 060; we did not recount them. Its task order is the point: pure modules and their properties first, pages after. On Dec 1 the maintainer's runs on the deployed build gave 1,331 unit tests and 121 passing lot-check browser tests, with 4 skipped by design.

For the years (sessions 057 and 058) the spec was amended before code. In 058 the builder found the brief contradicting the spec: requirement 14.4 and property P17 said the watchman never states a year, and the brief asked him to say "That's 1911, showing through." It amended 14.3 and 14.4 so the lens line may name the year of the plan the lens shows. The fixed lines still hold no digit.

The map (session 060) went the same way: requirements 15 to 19 and steering rules 18 to 20 came first.

We did not build both ways, so we cannot say whether specs beat vibe coding. Each brief since session 015 names the sections to read, because sessions that read every spec wasted credits.

## 5. Steering docs

Six files in `.kiro/steering/`: `product`, `tech`, `structure` and `sources` (always loaded), `evidence` (for `data/**`, `pipeline/**`) and `design` (for `web/**`, `unity/**`).

- **Twenty numbered honesty rules** in `product.md`: banned words, "on this lot" versus "near", no invented years, a find's name is the plate's lettering, "industrial" is decided by code from one list, the dig is presentation, fog means "not dug yet". The file says each is enforced in code and tests.
- **"The spec that needs a decision makes it."** `tech.md` lists what is decided. The rest stays open.

Steering changed before code each time. Session 055 wrote five rules for photographs and imagined views first. Session 057 extended rule 17 from the dig to the watchman, the small ghost who guides a visitor, before he existed.

## 6. MCP

`buried-evidence` is a local, read-only stdio server over the committed files. Results are paged and under 20 KB. It never derives dates or "on this lot", because the date logic has one implementation, in TypeScript. plate-qa's first real run failed: `features_near` returned 163 features as 199 KB with no paging (session 030). We added paging.

## 7. Property-based testing

- **Alignment at UTM scale** (session 008). Hypothesis broke "leave-one-out error is never optimistic" at northings near 4.8e6 m. We fit relative to a local origin and scaled the tolerance. The claim was not weakened.
- **A generator that was wrong** (session 038). "Published areas never reach outside the map area" failed on a 2 px area. `publish` was right: the test's helper attached a crop reaching x = 601 on a 600 px plate. We fixed the generator and kept the counterexample as an `@example`.
- **The lot check.** P1: a "Past industrial use recorded" tag always has a trigger whose lettering holds a list word. P3: no generated sentence holds a banned word.
- **The years.** P14: the row of years is in time order and ends with Today. P15: the lens never shows the layer the frame shows. P17: no watchman line holds a banned word or runs past 90 characters.
- **The map.** P21: screen to map and back is the identity, and a zoom about a point keeps that point still. P22: every lot is in exactly one class, and the recorded count equals the Landing's.

## 8. Kiro powers

We used none.

## Where Kiro surprised us

- **A contrast pair.** In the first-visit redesign (session 037) the architect measured nine colour pairs, found lantern on parchment at 1.6 to 1 and copper on parchment at 3.0, and banned both in steering. The lot outline is a lantern stroke inside an ink casing because of it.
- **A tag it flagged.** "No industrial use lettered on these plans" would claim a little more than the review attests, because the reviewed areas cover buildings only. The builder said so, and the tag appears for none of the 168 lots. The stricter test is one condition, left for us to decide.
- **A blend that did nothing.** The plan scan had `mix-blend-mode: multiply` and stayed a white box, because its container is a stacking context and gave the blend only transparency to multiply against. The builder gave each picture its own parchment background and added a browser test that fails if more than 1 per cent of the frame's pixels are near white (session 058).
- **A slow check, written to a file.** Running the lot check on all 1,591 lots takes about 20 s, too slow for a browser, so the map's "next to" lots are precomputed into a committed `map-lots.json`. A test compares it with a fresh run and fails if it is stale. The recorded lots come from the Landing's own function, so the two counts agree by construction.

A bug found on the live site in session 054: pressing Enter on a suggestion chose the address and skipped the dig, because the Enter was still travelling up to `window` when the overlay added its key listener. The fix ignores a key within 600 ms of the overlay mounting. The notes say the builder did not run the new tests against the old code to see them fail.

The second live-site bug, in session 062, got past every test. With real wheel events the lantern stopped at the 1911 plan and the Result never opened. The cause was the soft catch added in session 060. After 160 ms with no input, a target within 0.3 marks of a mark snapped onto it. A wheel notch was 0.3 marks, and in floating point 2 + 0.3 - 2 is 0.29999…, which is under 0.3. With notches 200 ms apart, each notch past the last plan was pulled back before the next came. No test had sent wheel events at a real mouse's pace. The fix removed the timed snap: wheel and touch travel now map to depth with no timer. New tests send wheel events 200 ms and 16 ms apart, stop at the last plan, and press a new "See what stood here" button. A property test covers any wheel deltas that add up to the full travel. The dig also ends by itself after 4 s at rest on the last plan.

## Changing direction

1. **First visit (spec 06, sessions 037 to 046).** A raised 3D block. Ten sessions, a Unity Player of about 81 MB.
2. **Walk test (spec 07, session 049).** A street-level walk through a Blender model. We parked it on Nov 25.
3. **Lot check (spec 08, sessions 050 to 055).** One address, one answer, no WebGL. Six sessions from the decision to the live site.
4. **The years (sessions 057 and 058).** Six equal buttons and a divider became one picture, a row of years above it and a lantern lens. A small ghost, the watchman, guides the visitor.
5. **The map and the dig by hand (sessions 060 to 063).** Two visitors used the live site on Nov 30 and talked while they did. They said the dig was too quick to read, asked what the two outlines were, and asked for a map to scroll around, with fog where there is no data, and for sound. Session 060 built `/map`, a dig driven by wheel, drag and keys, labelled outlines with a legend, sound effects and a new mark. Session 061 was a punch list. Session 062 fixed the stuck dig. In session 063, after the maintainer listened on the live site ("they play too often, it gets annoying on the map"), the looping rope sound and the map's hover sound went. The builder could not hear its work: its tests record which sounds were requested and play nothing.

Carried over each time: the evidence model and date logic, the honesty rules and their tests, the sheet transform that places a plan under today's outlines, and `buildReport`. The 3D block and the Studio stay in the repository.

## What we would do differently

- Run real data through each pipeline stage before specifying the next.
- Keep `tech.md` smaller. It loads every session and its command list grew with each one.
- Name a visitor's first action before writing a spec. We found the lot check on the third product.
- Check a brief against the spec before sending it. The watchman brief contradicted requirement 14.4.
- Send test input at human speed. Wheel events at a real mouse's pace would have caught the stuck dig.
- Have a named person review the records before the demo. None of the 178 features is reviewed.
- Run a new regression test against the old code to see it fail, and use the live site by hand after each deploy.
