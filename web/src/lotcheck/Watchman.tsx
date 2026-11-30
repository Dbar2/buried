// The watchman component is in WatchmanFigure.tsx: `Watchman.tsx` and `watchman.ts` differ only in case, which a
// case-insensitive file system (macOS) cannot hold apart. The builder could not delete this file (no `rm` or `git rm`
// in the approved shell shapes). Nothing imports it. The maintainer deletes it: `git rm web/src/lotcheck/Watchman.tsx`.
export {};
