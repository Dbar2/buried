import { useEffect } from 'react';
import { SITE_NAME } from '../shell/pageTitle';
import * as copy from './copy';
import { Fog } from './night';
import { Watchman } from './WatchmanFigure';
import { watchmanLine } from './watchman';
import '../styles/lotcheck.css';
import '../styles/night.css';

/**
 * The page for a path nothing serves (requirement 14.7). The watchman asks "Back to the street?" with a link to the
 * Landing. The way back is in the page as well, so it is still there when he has been sent away. No data is loaded.
 */
export function NotFoundPage() {
  useEffect(() => {
    document.title = `Nothing here · ${SITE_NAME}`;
  }, []);
  return (
    <main className="lc-lost" data-testid="lc-notfound">
      <Fog />
      <p className="lc-kicker">{copy.WATCHMAN_UI.notFoundKicker}</p>
      <h1>{copy.WATCHMAN_UI.notFoundHeading}</h1>
      <p>
        <a className="lc-button" href="/" data-testid="lc-notfound-home">
          {copy.WATCHMAN_UI.backToStreet}
        </a>
      </p>
      <Watchman
        line={watchmanLine({ page: 'not_found' })}
        action={
          <a href="/" data-testid="lc-watchman-link">
            {copy.WATCHMAN_UI.backToStreet}
          </a>
        }
      />
    </main>
  );
}
