import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import * as copy from './copy';
import { liftAbove } from './lens';
import type { Rect } from './lens';
import { ART } from './night';
import { dismiss, isDismissed } from './watchman';

const storage = (): Storage | null => {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
};

/** Whether he has been sent away for this visit, and the way to send him. */
export function useWatchmanDismissed(): [boolean, () => void] {
  const [gone, setGone] = useState(() => isDismissed(storage()));
  const send = useCallback(() => {
    dismiss(storage());
    setGone(true);
  }, []);
  return [gone, send];
}

const CONTROLS = 'a[href], button, input, select, textarea, summary, [role="button"], [tabindex]:not([tabindex="-1"])';

/** The rectangles of the page's visible controls, outside the watchman himself. */
function controlRects(own: Element | null): Rect[] {
  const out: Rect[] = [];
  for (const el of Array.from(document.querySelectorAll(CONTROLS))) {
    if (own?.contains(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > window.innerHeight) continue;
    out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  }
  return out;
}

/**
 * The watchman (requirement 14): a small ghost with a watchman's cap and a lantern at the bottom left of the window,
 * with a paper speech slip beside him. He is decoration: his line says what to do next and never a finding. The
 * slip is real text in a polite live region with a close button that sends him away for the visit. Where the slip
 * would cover a control it is lifted above it (`liftAbove`). He is hidden in print (CSS). With no `line` he is not
 * drawn, and he is not drawn once dismissed.
 */
export function Watchman({ line, action }: { line: string | null; action?: ReactNode }) {
  const [gone, send] = useWatchmanDismissed();
  const root = useRef<HTMLElement>(null);
  const slip = useRef<HTMLDivElement>(null);
  const lift = useRef(0);
  const [lifted, setLifted] = useState(0);

  const measure = useCallback(() => {
    const el = slip.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // The slip as it would sit without any lift.
    const rest: Rect = { left: r.left, right: r.right, top: r.top + lift.current, bottom: r.bottom + lift.current };
    const next = Math.round(liftAbove(rest, controlRects(root.current)));
    if (next !== lift.current) {
      lift.current = next;
      setLifted(next);
    }
  }, []);

  useEffect(() => {
    if (gone || line === null) return;
    let frame = 0;
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    soon();
    window.addEventListener('resize', soon);
    document.addEventListener('scroll', soon, true);
    document.addEventListener('focusin', soon);
    // The page's layout moves as its data arrives and as lists open; a slow check keeps the slip clear of them.
    const timer = window.setInterval(soon, 400);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', soon);
      document.removeEventListener('scroll', soon, true);
      document.removeEventListener('focusin', soon);
      window.clearInterval(timer);
    };
  }, [gone, line, measure]);

  if (gone || line === null) return null;
  return (
    <aside ref={root} className="lc-watchman" aria-label={copy.WATCHMAN_UI.name} data-testid="lc-watchman">
      <img className="lc-watchman-figure" src={ART.watchman} alt="" width={353} height={480} decoding="async" />
      <div className="lc-slip-lift" style={{ transform: lifted > 0 ? `translateY(${-lifted}px)` : undefined }} data-lift={lifted}>
        <div ref={slip} className="lc-slip" data-testid="lc-slip">
          <div className="lc-slip-body">
            <p role="status" className="lc-slip-text" data-testid="lc-slip-text">
              {line}
            </p>
            {action}
          </div>
          <button type="button" className="lc-slip-close" onClick={send} aria-label={copy.WATCHMAN_UI.close} data-testid="lc-slip-close">
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
