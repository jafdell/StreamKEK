// Tells twitch-effects.css when none of its motion could be seen, so it can stop: in fullscreen, in
// Twitch's theatre mode, and when the stream view or the multi-stream view fills the window. It puts
// data-skek-covered on <html> then, which also tells twitch-ambient.css when Twitch is in theatre
// mode.
(() => {
  'use strict';

  const { onBodyReady, onPageChange } = skek.helpers;

  const COVERED = 'data-skek-covered';
  // Twitch's player in theatre mode, and either view, with the class it has while it fills the
  // window.
  const THEATRE = '.persistent-player--theatre';
  const VIEW_ID = 'skek-view';
  const VIEW_COVERING = 'skek-view--full-window';
  // What those classes come and go on.
  const CHANGING = '.persistent-player, #skek-view';
  const root = document.documentElement;
  const watched = new WeakSet();

  // The attribute also says what covers the page, for twitch-ambient.css: 'fullscreen', 'view' or
  // 'theatre'. Twitch's player can still be in theatre mode under a view, of either size, and then
  // it's 'view': 'theatre' puts the Ambient theme's light over everything under Twitch's player,
  // which would be over the view too. The view is found by its id, which doesn't search the page
  // as a class does, and this runs for every change to the page.
  function update() {
    const view = document.getElementById(VIEW_ID);
    let covered = null;
    if (document.fullscreenElement) covered = 'fullscreen';
    else if (view?.classList.contains(VIEW_COVERING)) covered = 'view';
    else if (document.querySelector(THEATRE)) covered = view ? 'view' : 'theatre';
    if (root.getAttribute(COVERED) === covered) return;
    if (covered) root.setAttribute(COVERED, covered);
    else root.removeAttribute(COVERED);
  }

  // A class changing isn't a page change, so each of them is watched for it.
  const classWatcher = new MutationObserver(update);

  function watch() {
    for (const node of document.querySelectorAll(CHANGING)) {
      if (watched.has(node)) continue;
      watched.add(node);
      classWatcher.observe(node, { attributeFilter: ['class'] });
    }
    update();
  }

  onBodyReady(() => {
    watch();
    onPageChange(watch);
    document.addEventListener('fullscreenchange', update);
  });
})();
