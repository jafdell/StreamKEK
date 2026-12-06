// The tip when hovering a live Twitch channel in the sidebar: what Twitch's own balloon says, with a
// still image of the stream under it, in one box. It looks like the YouTube and Kick tip in
// streams/twitch/stream-tip.js and uses its classes. preview.css hides Twitch's balloon meanwhile.
(() => {
  'use strict';

  const { el, onBodyReady, onPageChange } = skek.helpers;

  // Twitch's attributes on these cards are missing while the sidebar is collapsed, unlike the classes.
  const CARD = '[data-test-selector="side-nav"] .side-nav-card a[href]';
  // If this ever misses, the tip is only the image, and Twitch's balloon stays, on top of it.
  // The second is for a stream with guests.
  const BALLOON = '.tw-dialog-layer :is(.online-side-nav-channel-tooltip__body, .side-nav-guest-star-tooltip__body)';
  const SPACING = 8;
  // How long to wait for Twitch's balloon, so the tip doesn't open without its text and then grow.
  const BALLOON_WAIT = 500;
  const BALLOON_CHECK = 50;

  let anchor = null;
  let tip = null;
  let image = null;
  let shown = '';
  let stale = null;
  let waiting = null;

  // Null for the sidebar's cards that aren't channels, like Recommended Categories.
  function previewUrl(card) {
    const login = new URL(card.href).pathname.slice(1).toLowerCase();
    return /^\w+$/.test(login) ? `https://static-cdn.jtvnw.net/previews-ttv/live_user_${login}-440x248.jpg` : null;
  }

  // Offline channels only have a placeholder image.
  function isLive(card) {
    return !card.querySelector("[class*='side-nav-card__avatar--offline']");
  }

  // Twitch's balloon takes a moment to follow the mouse to a new card, so what's there when it
  // arrives is still the card before's. Twitch then replaces it or only changes what it says.
  function findBalloon() {
    const balloon = document.querySelector(BALLOON);
    return balloon?.textContent === stale ? null : balloon;
  }

  function texts(root) {
    return [...root.querySelectorAll('*')].filter((node) => !node.childElementCount && node.textContent.trim());
  }

  // A channel's row in the balloon of a stream with guests: the most of the balloon around this
  // text that has one avatar in it. Null for any other text.
  function rowOf(node, balloon) {
    let row = null;
    for (let up = node.parentElement; up !== balloon; up = up.parentElement) {
      if (up.querySelectorAll('.tw-avatar').length === 1) row = up;
    }
    return row;
  }

  function channelRow(row) {
    const [name, ...viewers] = texts(row).map((node) => node.textContent);
    const avatar = row.querySelector('.tw-avatar img');
    return el(
      'div',
      { class: 'skek-tip__channel' },
      avatar ? el('img', { src: avatar.src, alt: '', referrerPolicy: 'no-referrer' }) : null,
      el('span', { class: 'skek-tip__channel-name' }, name),
      el('span', { class: 'skek-tip__stream-viewers' }, el('span', { class: 'skek-dot' }), el('span', {}, viewers.join(' '))),
    );
  }

  // Each piece of text in the balloon as a line of the tip. The balloon's own lines are the title
  // and, in a collapsed sidebar, the channel, which are bold in the other sites' tip too.
  function lines(balloon) {
    const rows = new Set();
    return texts(balloon)
      .map((node) => {
        const row = rowOf(node, balloon);
        if (!row) return el('div', { class: node.parentElement === balloon ? 'skek-tip__title' : 'skek-tip__meta' }, node.textContent);
        if (rows.has(row)) return null;
        rows.add(row);
        return channelRow(row);
      })
      .filter(Boolean);
  }

  // Beside the card and centered on it, like the other sites' tip.
  function place() {
    const card = anchor.getBoundingClientRect();
    const top = card.top + card.height / 2 - tip.offsetHeight / 2;
    tip.style.left = `${card.right + SPACING}px`;
    tip.style.top = `${Math.max(SPACING, Math.min(top, innerHeight - tip.offsetHeight - SPACING))}px`;
  }

  function fill() {
    const balloon = findBalloon();
    shown = balloon?.textContent ?? '';
    tip.replaceChildren(...(balloon ? lines(balloon) : []), image);
    place();
  }

  function open(url) {
    image = el('img', { class: 'skek-preview-img', src: url, alt: '', referrerPolicy: 'no-referrer', on: { error: hide } });
    tip = el('div', { class: 'skek-tip skek-tip--twitch' });
    document.body.append(tip);
    fill();
  }

  function show(card) {
    hide();
    const url = document.documentElement.matches("[data-skek-on~='sidebarPreviews']") ? previewUrl(card) : null;
    if (!url) return;
    anchor = card;
    stale = document.querySelector(BALLOON)?.textContent;
    document.documentElement.setAttribute('data-skek-sidebar-tip', '');
    const started = Date.now();
    waiting = setInterval(() => {
      if (!findBalloon() && Date.now() - started < BALLOON_WAIT) return;
      clearInterval(waiting);
      // Two channels in a row can have the same title.
      stale = null;
      open(url);
    }, BALLOON_CHECK);
  }

  function hide() {
    clearInterval(waiting);
    document.documentElement.removeAttribute('data-skek-sidebar-tip');
    tip?.remove();
    tip = null;
    image = null;
    anchor = null;
    stale = null;
  }

  // Twitch can replace or move a card under a mouse that isn't moving, and its balloon can fill in
  // after it opens, like its summary of the stream.
  function check() {
    if (!anchor) return;
    if (!anchor.isConnected || !anchor.matches(':hover')) hide();
    else if (tip && (findBalloon()?.textContent ?? '') !== shown) fill();
    else if (tip) place();
  }

  onBodyReady(() => {
    document.addEventListener('mouseover', (event) => {
      const card = event.target.closest(CARD);
      if (card === anchor) return;
      if (card && isLive(card)) show(card);
      else hide();
    });
    document.documentElement.addEventListener('mouseleave', hide);
    document.addEventListener('click', hide, true);
    document.addEventListener('dragstart', hide, true);
    // Chat scrolls all the time, so only the sidebar's own scrolling counts.
    addEventListener('scroll', (event) => {
      if (anchor && event.target.contains?.(anchor)) hide();
    }, true);
    onPageChange(check);
  });
})();
