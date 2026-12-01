/**
 * The Buried mark (session 060, spec 08 requirement 19; design.md "Identity"): a small lantern hanging on a short rope
 * above three ground lines that step down like strata, the lowest broken by a small solid square, the thing that is
 * buried. One colour (the current text colour), with the flame in `--lantern`. Drawn on a 32-unit grid with strokes
 * of 1.6 so it reads at 16 px (the favicon), 28 px (the header) and 96 px. `docs/brand/buried-mark.svg` and
 * `public/favicon.svg` are plain copies of these paths.
 */
export const MARK_PATHS = {
  /** The rope, the lantern's ring, cap, glass and base. */
  lantern: 'M16 1.5v3.2M14.2 6.2a1.8 1.8 0 0 1 3.6 0M12.6 8.4h6.8l-1-1.9h-4.8zM13 8.4v7.2h6v-7.2M12.4 17.4h7.2l-.8-1.8h-5.6z',
  /** The three ground lines, stepping down to the right; the lowest is broken round the square. */
  strata: 'M3 21.5h26M7 25.5h22M10 29.5h7.2M22.8 29.5H29',
  /** The thing that is buried. */
  square: 'M18.4 27.9h3.2v3.2h-3.2z',
  /** The flame. */
  flame: 'M16 9.6c1.3 1.4 1.6 2.4 1.6 3.3a1.6 1.6 0 0 1-3.2 0c0-.9.3-1.9 1.6-3.3z',
} as const;

export function BuriedMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={className ? `mark ${className}` : 'mark'}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-testid="mark"
    >
      <path d={MARK_PATHS.lantern} />
      <path d={MARK_PATHS.strata} />
      <path d={MARK_PATHS.square} fill="currentColor" stroke="none" />
      <path className="mark-flame" d={MARK_PATHS.flame} fill="var(--lantern)" stroke="none" />
    </svg>
  );
}
