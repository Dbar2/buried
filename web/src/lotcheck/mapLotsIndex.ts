/**
 * The index of lots that are next to a recorded site, for the map (requirement 17.4). It runs the lot check for every
 * lot, which takes seconds, so `npm run gen:map-lots` writes it once to `public/lotcheck/map-lots.json` and a test
 * checks the committed file against a fresh run.
 */
import type { LoadedData } from '../data/loadData';
import { PRESENT_SOURCES } from '../report/buildReport';
import { computeLotCheck } from './computeLotCheck';

export type MapLotsIndex = { note: string; covered: string[]; next: string[] };

export const MAP_LOTS_NOTE =
  'covered: the lots of the block (those the lot check reads, the Result\'s "check"); next: those whose check says "Industrial use recorded next to this lot". Written by npm run gen:map-lots from the evidence; do not edit.';

export function computeMapLots(data: LoadedData): MapLotsIndex {
  const lots = data.presentLayers.get(PRESENT_SOURCES.lots)?.features ?? [];
  const covered: string[] = [];
  const next: string[] = [];
  for (const lot of lots) {
    const check = computeLotCheck(data, lot.id, undefined, 'https://buried.example');
    if (check?.kind !== 'check') continue;
    covered.push(lot.id);
    if (check.verdict.tag === 'industrial_next') next.push(lot.id);
  }
  return { note: MAP_LOTS_NOTE, covered: covered.sort(), next: next.sort() };
}
