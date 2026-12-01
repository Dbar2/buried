/**
 * Writes `public/lotcheck/map-lots.json`: the lots the map draws as "next to a recorded site" (spec 08 requirement
 * 17.4), from the lot check of every lot. Run `npm run gen:map-lots` after the evidence changes and commit the file.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData } from '../src/data/loadData';
import { diskFetch, REPOSITORY_DATA } from '../src/explorer/testing/diskFetch';
import { computeMapLots } from '../src/lotcheck/mapLotsIndex';

const WEB = fileURLToPath(new URL('..', import.meta.url));
const out = join(WEB, 'public', 'lotcheck', 'map-lots.json');
const data = await loadData(diskFetch(REPOSITORY_DATA));
const index = computeMapLots(data);
writeFileSync(out, `${JSON.stringify(index, null, 1)}\n`);
console.log(`wrote ${out}: ${index.next.length} lots next to a recorded site`);
