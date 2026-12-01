import { Mark } from './Mark';
import { SoundToggle } from './SoundToggle';

/**
 * The Shell's header (design.md "Identity", "The lot check pages"; spec 08): the core-sample mark and
 * the wordmark "Buried" in Libre Baskerville at the left, a link to `/`, then the address of the place
 * on screen when there is one, then "How it works" and "Sources". Nothing else: the Studio and the
 * Explorer have no link here (the Sources page links the workshop). No router library: a link is a
 * full page load. `current` says which page is on screen; only How it works and Sources are nav items,
 * so only they can be marked.
 */
export type HeaderPage = 'landing' | 'lot' | 'how' | 'map' | 'block' | 'search' | 'explorer' | 'studio' | 'report' | 'place' | 'sources';

export function Header({ current, address, era }: { current: HeaderPage; address?: string | null; era?: string | null }) {
  return (
    <header className="site-header">
      <a className="wordmark" href="/" data-testid="wordmark" aria-label="Buried, home">
        <Mark size={26} />
        <span>Buried</span>
      </a>
      {address ? (
        <p className="header-address" data-testid="header-address">
          {address}
        </p>
      ) : null}
      {era ? (
        <p className="header-era" data-testid="header-era">
          {era}
        </p>
      ) : null}
      <nav className="site-nav" aria-label="Pages">
        <a href="/map" aria-current={current === 'map' ? 'page' : undefined} data-testid="nav-map">
          Map
        </a>
        <a href="/how" aria-current={current === 'how' ? 'page' : undefined} data-testid="nav-how">
          How it works
        </a>
        <a href="/sources" aria-current={current === 'sources' ? 'page' : undefined} data-testid="nav-sources">
          Sources
        </a>
      </nav>
      {/* Sound is for the night pages only; the Report, the Studio and the 3D pages have none. */}
      {current === 'landing' || current === 'lot' || current === 'how' || current === 'map' ? <SoundToggle /> : null}
    </header>
  );
}
