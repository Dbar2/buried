import { BuriedMark } from './BuriedMark';

/**
 * The header mark, the loading mark and the social card's mark: the lantern over the strata (session 060,
 * `BuriedMark.tsx`). It replaced the core-sample circle. `Mark` is kept as the name the pages already import.
 */
export const Mark = BuriedMark;

/** The loading mark: the mark above a short line of text. Used where a page waits for its records. */
export function Loading({ text }: { text: string }) {
  return (
    <p className="loading-mark" role="status">
      <Mark size={20} />
      <span>{text}</span>
    </p>
  );
}
