/**
 * Fixed texts of the lot check pages (spec 08). Every string here passes `findBannedWords`
 * (copy.test.ts) and holds no figure or id, so none needs a fact pack. Figures and names are built
 * with the sentence builder where they are used.
 */
import { plainYears } from '../evidence';
import type { SourceRegistry } from '../evidence';
import { joined, listOf, sentence, words } from '../report/sentence';
import type { Sentence, Slot } from '../report/sentence';

/** The five tags (product.md "The lot check", spec 08 requirement 4). */
export type LotTag = 'past_industrial' | 'industrial_next' | 'past_use' | 'no_industrial' | 'not_covered';

export const TAG_TEXT: Record<LotTag, string> = {
  past_industrial: 'Past industrial use recorded',
  industrial_next: 'Industrial use recorded next to this lot',
  past_use: 'A past use is lettered on these plans',
  no_industrial: 'No industrial use lettered on these plans',
  not_covered: 'Not covered yet',
};

/** Beside the tag "No industrial use lettered on these plans" (product rule 15). */
export const NOT_A_CLEARANCE = 'This is not a clearance. It says nothing about the land today.';

export const NOT_RECONSTRUCTED = 'Not reconstructed yet.';
export const COULD_NOT_PRODUCE = 'This check could not be produced.';

/** The row of a plan whose lettering holds a word this site does not print. */
export const WORDING_NOT_REPRODUCED = 'Its wording is not reproduced here. The crop shows it as lettered.';

/** The line under a use that the Industrial list matched (session 057; it was "Counts as industrial use (matched: coal)"). */
export const countsAsIndustrial = (matched: string): string => (matched.includes(' ') ? `The words "${matched}" are on our industrial list.` : `The word "${matched}" is on our industrial list.`);

export const LOADING_PLAN = 'Loading the plan.';
export const LOADING_PICTURE = 'Loading the picture.';

/** Pictures (session 055). The caption of an imagined picture is built in photos.ts from the plan's name. */
export const PICTURES = {
  heading: 'As it may have looked',
  open: 'Open the picture larger',
  close: 'Close',
  imagined: 'imagined',
  /** The Landing's line under the map caption: what a dig shows. */
  landing: 'Each dig shows the old plan, a 1939 aerial photograph, and a photograph of what stands there today.',
} as const;

/**
 * The three lines under "What this does not tell you" (session 052). The longer text stays in the one-page record
 * (the Report's `cannotTell` and `beforeYouDig`), word for word. The link follows `NOT_A_LOCATE_LEAD` and a full stop.
 */
export const CANNOT_TELL_SOIL = 'It does not say what is in the soil, water or structures today.';
export const NOT_A_LOCATE_LEAD = 'It is not a utility locate. Before you dig, request locates through';

/** The note where the compare frame reaches past the sheet's map area: "edge of sheet 229". */
export const edgeOfSheet = (sheet: string): string => `edge of sheet ${sheet}`;

export const SECTION = {
  plans: 'What the plans show',
  cannotTell: 'What this does not tell you',
  provenance: 'Where this comes from',
} as const;

/** The three steps of the Result (requirement 13.11): a number and a heading, in the kicker style. */
export const STEPS = {
  stood: { number: '1', heading: 'What stood here' },
  then: { number: '2', heading: 'Then and now' },
  proof: { number: '3', heading: 'The proof' },
} as const;

/** The row of years and the lantern lens (requirement 13). */
export const YEARS = {
  groupLabel: 'Years',
  instruction: 'Step through the years. Hold the lantern over the picture to see what stands there today.',
  instructionToday: 'Hold the lantern over the picture to see what stood here.',
  showToday: 'Show today underneath',
  showPlan: 'Show the plan underneath',
  underneathToday: 'Showing today underneath.',
  underneathPlan: 'Showing the plan underneath.',
} as const;

/**
 * The watchman's lines (requirement 14.3), exactly as the brief gives them. He says what to do next and never a
 * finding. One line is added for a Result with nothing lettered on the lot (`resultQuiet`): "Found something" would
 * contradict the stamp there.
 */
export const WATCHMAN = {
  landing: "Evening. Type an address, or pick a lot that glows. I'll hold the lantern.",
  landingIdle: 'Not sure? Try 2A Percy St.',
  result: 'Found something. Step through the years, then hold my lantern over the picture.',
  resultQuiet: 'Step through the years, then hold my lantern over the picture.',
  lensUsed: "That's today, showing through.",
  notDug: "My spade hasn't reached this far. One block so far, and I'm only one ghost.",
  notFound: 'Nothing down this hole. Back to the street?',
  /** Session 060: in the dig, after 6 s untouched at the top (16.5), and on the map (17.10). */
  digIdle: "Go on. Scroll down. I'll hold the rope.",
  map: 'Drag to wander. The lit lots have something under them.',
  mapFog: "Fog means I haven't dug there. Yet.",
  /** In the map's frame until its first picture has loaded (session 062). */
  mapLoading: 'Unrolling the map…',
} as const;

/**
 * Said when the lens shows a plan, which happens only over Today (session 058): the year is the plan's own label
 * ("1911", "1931-35"), the name of the picture under the lens. It is not a finding.
 */
export const lensUsedPlan = (year: string): string => `That's ${year}, showing through.`;

/** The address the watchman suggests. It is an address in the committed address points (a test checks). */
export const WATCHMAN_EXAMPLE = '2A Percy St';
export const WATCHMAN_UI = {
  name: 'The watchman',
  close: 'Dismiss the watchman',
  show: 'The watchman: show the hint',
  backToStreet: 'Back to the street',
  notFoundKicker: 'There is no page here',
  notFoundHeading: 'This address leads nowhere.',
} as const;

/** The message under the address field when nothing matches (requirement 14.6): lead, then the example as a button, then the full stop. */
export const LEDGER_LEAD = 'Nobody by that name in my ledger. I only haunt one block so far: try ';
export const ledgerMessage = (example: string): string => `${LEDGER_LEAD}${example}.`;

export const ACTIONS = {
  download: 'Download the one-page record',
  share: 'Share this check',
  copied: 'Link copied.',
  block: 'See this block in 3D',
  another: 'Dig another address',
  onMap: 'See this lot on the map',
} as const;

export const LANDING = {
  kicker: 'A LOT CHECK FROM OLD FIRE-INSURANCE PLANS',
  headline: 'What is buried under your address?',
  line: 'Type an address. We dig down through the old plans and show you what stood there.',
  button: 'Dig',
  fieldLabel: 'Address',
  placeholder: 'Type an address, e.g. 2A Percy St',
  random: 'or dig somewhere at random',
  /** Session 060: the ways into the map. */
  map: 'Explore the map',
} as const;

/** The address list under the field (requirement 8). */
export const SUGGEST = {
  tryOne: 'Try one of these',
  notDug: 'We have not dug there yet. Try one of these:',
  recorded: 'something recorded',
  listLabel: 'Matching addresses',
  loading: 'Loading the address list.',
} as const;

/** The dig (requirement 9). The caption with a year is built in digTimeline.ts with the sentence builder. */
export const DIG = {
  lighting: 'Lighting the lamp…',
  announceStart: 'Digging down through the plans',
  captionNoPlans: 'Digging down…',
  skip: 'Skip',
  today: 'Today',
  nothing: 'nothing lettered here',
  nextDoor: 'next door: ',
  overlayLabel: 'Digging down through the old plans',
  /** The dig the visitor drives (session 060, requirement 16). */
  instruction: 'Scroll down to lower the lantern.',
  auto: 'Lower it for me',
  next: 'Next plan',
  railLabel: 'Depth: choose a layer',
  /** Under the last plan's slip (session 062): ends the dig. */
  see: 'See what stood here',
} as const;

export const digGoTo = (label: string): string => `Lower the lantern to ${label}`;

/** The inscription at the top of the record sheet (requirement 10). */
export const INSCRIPTION = {
  here: 'HERE STOOD',
  next: 'NEXT DOOR STOOD',
  nothing: 'NOTHING LETTERED HERE',
  notDug: 'NOT DUG YET',
  notQuoted: 'A use this page does not quote',
} as const;

/** Every fixed string, for the banned-word test. */
export const ALL_FIXED_COPY: readonly string[] = [
  ...Object.values(TAG_TEXT),
  NOT_A_CLEARANCE,
  NOT_RECONSTRUCTED,
  COULD_NOT_PRODUCE,
  WORDING_NOT_REPRODUCED,
  LOADING_PLAN,
  LOADING_PICTURE,
  ...Object.values(PICTURES),
  CANNOT_TELL_SOIL,
  NOT_A_LOCATE_LEAD,
  ...Object.values(SECTION),
  ...Object.values(STEPS).map((s) => s.heading),
  ...Object.values(YEARS),
  ...Object.values(WATCHMAN),
  lensUsedPlan('1911'),
  lensUsedPlan('1931-35'),
  ...Object.values(WATCHMAN_UI),
  ledgerMessage(WATCHMAN_EXAMPLE),
  ...Object.values(ACTIONS),
  ...Object.values(LANDING),
  ...Object.values(SUGGEST),
  ...Object.values(DIG),
  ...Object.values(INSCRIPTION),
];

// ---------- coverage line ----------

/** "1911-14", "1931-35", "1947": the years of a source as the coverage line writes them. */
function rangeText(from: number, to: number): string {
  return from === to ? String(from) : `${from}-${String(to % 100).padStart(2, '0')}`;
}

/**
 * "Covered so far: one block of Toronto. Plans of 1911-14 and 1931-35." The years come from the
 * registry's confirmed fire insurance plans, earliest first, each range once.
 */
export function coverageSentences(registry: SourceRegistry | undefined): Sentence[] {
  const plans = (registry?.sources ?? [])
    .filter((s) => s.type === 'fire_insurance_plan' && s.attribution_status === 'confirmed' && s.year_from !== null)
    .map((s) => ({ from: s.year_from as number, to: s.year_to }))
    .sort((a, b) => a.from - b.from || a.to - b.to);
  const seen = new Set<string>();
  const slots: Slot[] = [];
  for (const p of plans) {
    const text = rangeText(p.from, p.to);
    if (seen.has(text)) continue;
    seen.add(text);
    slots.push({ text, numbers: text.match(/\d+/g) ?? [] });
  }
  const first = sentence`Covered so far: one block of Toronto.`;
  if (slots.length === 0) return [first];
  return [first, sentence`${words('Plans of ')}${listOf(slots)}.`];
}

/** The coverage sentences as one line of text. */
export const coverageText = (registry: SourceRegistry | undefined): string => coverageSentences(registry).map((s) => s.text).join(' ');

// ---------- plan lists ----------

/** "the 1911 and 1931-35 plans" (or "the 1911 plan"): a list of plan sources by their plain years. */
export function plansSlot(sources: ReadonlyArray<Parameters<typeof plainYears>[0]>, capital = false): Slot {
  const years: string[] = [];
  for (const s of sources) {
    const y = plainYears(s);
    if (!years.includes(y)) years.push(y);
  }
  const noun = years.length === 1 ? 'plan' : 'plans';
  const lead = capital ? 'The' : 'the';
  const slots = years.map((y): Slot => ({ text: y, numbers: y.match(/\d+/g) ?? [] }));
  return joined([words(`${lead} `), listOf(slots), words(` ${noun}`)], '');
}
