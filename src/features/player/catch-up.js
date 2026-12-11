// Catch up to live on Twitch's own player: how far behind live the stream is, in the player
// controls after the volume, and a click on it to go back to live. catch-up-player.js, in the
// page itself, reads the delay from Twitch's player and does the catching up. They talk through
// <html>: data-skek-live-delay is the delay in seconds and data-skek-live-mode is 'low' or
// 'normal', for Twitch's Low Latency setting, both only while a live stream plays.
// data-skek-catch-up asks the player to catch up, and catch-up-player.js takes it away again.
// catch-up.css shows the button only while there's a delay.
// Twitch's player only, not a video, multi-stream, YouTube or Kick.
(() => {
  'use strict';

  // From this delay on, in seconds, the button stands out. Twitch keeps a stream about 1.5 to 2.5
  // seconds behind with Low Latency on, and about 6 with it off.
  const BEHIND_FROM = { low: 3.5, normal: 9 };

  const isBehind = (seconds, mode) => seconds >= (BEHIND_FROM[mode] ?? BEHIND_FROM.normal);

  // 1.8 s, 12 s.
  const delayText = (seconds) => `${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)} s`;

  skek.catchUp = { isBehind, delayText };

  // The tests have no page, and only need the functions above.
  if (typeof document === 'undefined') return;

  const { el, onBodyReady, onPageChange } = skek.helpers;
  const { theatreItems, buildButton } = skek.playerButtons;

  const CATCH_UP_CLASS = 'skek-catch-up';
  const BEHIND_CLASS = `${CATCH_UP_CLASS}--behind`;
  const DELAY = 'data-skek-live-delay';
  const MODE = 'data-skek-live-mode';
  const REQUEST = 'data-skek-catch-up';
  const LEFT_CONTROLS = '.player-controls__left-control-group';
  const root = document.documentElement;

  function updateButtons() {
    const seconds = Number(root.getAttribute(DELAY));
    const shown = root.hasAttribute(DELAY) && Number.isFinite(seconds);
    const text = shown ? delayText(seconds) : '';
    const behind = shown && isBehind(seconds, root.getAttribute(MODE));
    const label = shown ? `${text} behind live. Catch up` : 'Catch up to live';
    for (const item of document.querySelectorAll(`.${CATCH_UP_CLASS}`)) {
      if (item.classList.contains(BEHIND_CLASS) !== behind) item.classList.toggle(BEHIND_CLASS, behind);
      const button = item.querySelector('button');
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      const value = item.querySelector(`.${CATCH_UP_CLASS}__delay`);
      if (value.textContent !== text) value.textContent = text;
    }
  }

  function buildItem(theatre) {
    const item = buildButton(theatre, {
      classes: [CATCH_UP_CLASS],
      tooltip: 'Catch up to live',
      icon: 'clock',
      onClick: () => root.setAttribute(REQUEST, ''),
    });
    item.querySelector('button').append(el('span', { class: `${CATCH_UP_CLASS}__delay` }));
    return item;
  }

  function addButtons() {
    // Only the player on a channel's page, which has chat beside it, as audio-only.js does.
    if (!document.querySelector('.right-column')) return;
    for (const theatre of theatreItems()) {
      const controls = theatre.closest("[data-a-target='player-controls']")?.querySelector(LEFT_CONTROLS);
      if (!controls || controls.querySelector(`:scope > .${CATCH_UP_CLASS}`)) continue;
      // Last of the left controls, after the volume and volume boost.
      controls.append(buildItem(theatre));
      updateButtons();
    }
  }

  onBodyReady(() => {
    new MutationObserver(updateButtons).observe(root, { attributeFilter: [DELAY, MODE] });
    onPageChange(addButtons);
  });
})();
