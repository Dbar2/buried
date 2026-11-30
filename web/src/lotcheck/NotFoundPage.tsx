import { useEffect } from 'react';
import { SITE_NAME } from '../shell/pageTitle';
import * as copy from './copy';
import { Fog, ART } from './night';
import { watchmanLine } from './watchman';
import '../styles/lotcheck.css';
import '../styles/night.css';

/**
 * The page for a path nothing serves (requirement 14.7). The watchman stands large in the middle of it (about 220 px),
 * above the heading, with his line under the heading and the way back to the Landing as a button. There is no small
 * watchman in the corner and no slip to fold or dismiss: the page is his. No data is loaded.
 */
export function NotFoundPage() {
  useEffect(() => {
    document.title = `Nothing here · ${SITE_NAME}`;
  }, []);
  return (
    <main className="lc-lost" data-testid="lc-notfound">
      <Fog />
      <img className="lc-lost-figure" src={ART.watchman} alt="" width={353} height={480} decoding="async" data-testid="lc-lost-figure" />
      <p className="lc-kicker">{copy.WATCHMAN_UI.notFoundKicker}</p>
      <h1>{copy.WATCHMAN_UI.notFoundHeading}</h1>
      <p className="lc-lost-line" data-testid="lc-lost-line">
        {watchmanLine({ page: 'not_found' })}
      </p>
      <p>
        <a className="lc-button" href="/" data-testid="lc-notfound-home">
          {copy.WATCHMAN_UI.backToStreet}
        </a>
      </p>
    </main>
  );
}
