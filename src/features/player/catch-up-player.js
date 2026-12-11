// Catch up to live, the half in Twitch's own page: reads how far behind live Twitch's player is,
// and takes it back to live when asked. catch-up.js has the button and says how the two talk.
// Twitch's player falls behind when it stalls, and it can also start a stream a few seconds
// behind and never catch up. Pausing a live stream makes the player drop what it downloaded, and
// playing it again starts at live, so that's how it catches up. Jumping ahead within what's
// downloaded was tried too, but the player then stalls to refill and ends up further behind.
// Reaching the player means going through React's internals, as quality.js does. If they change,
// there's no delay on <html> and the button doesn't show.
// Not in Twitch's embedded player, so not in multi-stream.
(() => {
  'use strict';

  const CHECK_MS = 1000;
  const DELAY = 'data-skek-live-delay';
  const MODE = 'data-skek-live-mode';
  const REQUEST = 'data-skek-catch-up';
  const VIDEO = '.video-ref video';
  const root = document.documentElement;

  // The same way quality.js finds it.
  function findPlayer() {
    const element = document.querySelector('.video-ref');
    const fiberKey = element && Object.keys(element).find((key) => key.startsWith('__reactFiber$'));
    for (let fiber = element?.[fiberKey]; fiber; fiber = fiber.return) {
      const player = fiber.memoizedProps?.mediaPlayerInstance;
      if (player?.getLiveLatency && player.pause && player.play) return player;
    }
    return null;
  }

  function setAttribute(name, value) {
    if (value === null) root.removeAttribute(name);
    else if (root.getAttribute(name) !== value) root.setAttribute(name, value);
  }

  // A live stream has no end, where a video has its length. Behind the stream view, Twitch's
  // page is paused and isn't what's being watched.
  function check() {
    const player = findPlayer();
    const seconds = player?.getLiveLatency();
    const live =
      document.querySelector(VIDEO)?.duration === Infinity &&
      Number.isFinite(seconds) &&
      seconds > 0 &&
      !document.getElementById('skek-view');
    setAttribute(DELAY, live ? seconds.toFixed(1) : null);
    setAttribute(MODE, live ? (player.isLiveLowLatency?.() ? 'low' : 'normal') : null);
  }

  function catchUp() {
    if (!root.hasAttribute(REQUEST)) return;
    root.removeAttribute(REQUEST);
    const player = findPlayer();
    if (!player || !root.hasAttribute(DELAY)) return;
    player.pause();
    player.play();
  }

  setInterval(() => {
    try {
      check();
    } catch {
      // Twitch changed its player.
      setAttribute(DELAY, null);
      setAttribute(MODE, null);
    }
  }, CHECK_MS);
  new MutationObserver(catchUp).observe(root, { attributeFilter: [REQUEST] });
})();
