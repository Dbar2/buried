/**
 * Navigation between the lot check pages without a full page load (session 061): the Landing, the map and the
 * Result. The dig ends on the Result this way, and links between those three pages are followed this way, so the
 * page's sound (which may only start after a press) carries on. Any other route, and any reload, is a full page load
 * as before. The URL, the title (each page sets its own on mount), the scroll position and the focus stay right.
 */
import { useSyncExternalStore } from 'react';
import { routeFor } from '../place/placeLink';
import type { Route } from '../place/placeLink';

/** The routes that move between each other in place. */
export const SOFT_ROUTES: ReadonlySet<Route> = new Set<Route>(['landing', 'lot', 'map']);

/** Whether going from one URL to another, on the same origin, can happen in place. Pure. */
export function isSoft(from: { pathname: string; search: string }, to: { pathname: string; search: string }): boolean {
  return SOFT_ROUTES.has(routeFor(from.pathname, from.search)) && SOFT_ROUTES.has(routeFor(to.pathname, to.search));
}

const listeners = new Set<() => void>();
function emit(): void {
  for (const l of listeners) l();
  window.dispatchEvent(new Event('buried:navigated'));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

/** The page's location without its hash: an in-page anchor is not a new page. */
const snapshot = (): string => `${window.location.pathname}${window.location.search}`;

/** The current location as one string; a component using it re-renders on every in-place navigation and on Back. */
export function useLocationKey(): string {
  return useSyncExternalStore(subscribe, snapshot, () => '');
}

/** Go to `url`: in place between the lot check pages, otherwise a full page load. */
export function navigate(url: string): void {
  const to = new URL(url, window.location.href);
  if (to.origin !== window.location.origin || !isSoft(window.location, to)) {
    window.location.assign(to.href);
    return;
  }
  settleNewPage();
  window.history.pushState(null, '', `${to.pathname}${to.search}${to.hash}`);
  emit();
}

/** Whether a click on a link should be followed in place: a plain left click on a same-origin link with no target. */
export function softLinkTarget(event: MouseEvent): string | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const a = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!a || (a.getAttribute('target') ?? '') !== '' || a.hasAttribute('download')) return null;
  const href = a.getAttribute('href') ?? '';
  if (href === '' || href.startsWith('#')) return null;
  const to = new URL(href, window.location.href);
  if (to.origin !== window.location.origin || !isSoft(window.location, to)) return null;
  return `${to.pathname}${to.search}${to.hash}`;
}

/**
 * After an in-place navigation: the new page starts at the top, and focus moves to its heading (as a screen reader
 * would land on a new page), once the page has drawn it.
 */
export function settleNewPage(): () => void {
  window.scrollTo(0, 0);
  const old = document.activeElement;
  const oldHeading = document.querySelector('main h1, h1');
  let tries = 0;
  let timer = 0;
  const look = () => {
    const scroller = document.querySelector('.page-scroll');
    if (scroller) scroller.scrollTop = 0;
    // The new page already moved focus itself (the Landing's field after "Dig another address"): leave it there.
    const active = document.activeElement;
    if (active && active !== document.body && active !== old && document.contains(active)) return;
    const h = document.querySelector<HTMLElement>('main h1, h1');
    if (h && h !== oldHeading) {
      if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
      h.focus({ preventScroll: true });
      return;
    }
    if (++tries < 60) timer = window.setTimeout(look, 50);
  };
  timer = window.setTimeout(look, 0);
  return () => window.clearTimeout(timer);
}
