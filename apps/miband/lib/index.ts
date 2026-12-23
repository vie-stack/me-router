// The band's entry: the app made once with the band's own modules, for every page to share.
import { createBand } from './band';
import { bandFetch, bandLanguage, bandStore, buzz, listenToPhone, watchLocation } from './platform';

export const band = createBand({ fetcher: bandFetch, store: bandStore, buzz, language: bandLanguage });

let started = false;
/** Starts the location and the phone link, once (app.ux calls it). */
export function start(): void {
  if (started) return;
  started = true;
  watchLocation(
    (fix) => band.setPosition(fix),
    () => band.setLocationOff(),
  );
  listenToPhone((m) => band.phoneMessage(m));
}

export default band;
