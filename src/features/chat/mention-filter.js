// The Filter chat by @name setting, in Twitch's live chat. While the chat box has @ and a name, or the
// start of one, chat shows only messages from chatters whose login starts with it, with no sub notices
// or anything else, so what they said last is easy to find while you write to them. It reads only the
// messages already in the page and keeps nothing. Removing the @ or sending the message shows everyone
// again, at the newest message. A CSS rule does the hiding, so new messages from those chatters show as
// they come and nothing else does, and a selector that stops matching just leaves chat as it was.
(() => {
  'use strict';

  // The name after an @ in the chat box's text, or null. While you type the rest of a message to someone,
  // it's the @name closest before the cursor, and with none before it, the first one after it. Twitch's
  // logins are only letters, digits and underscores, and an @ inside a word doesn't count.
  function mentionName(text, caret) {
    const names = [...text.matchAll(/(?:^|\s)@(\w+)(?=\s|$)/g)].map((match) => ({
      name: match[1],
      start: match.index + match[0].length - match[1].length - 1,
    }));
    return (names.findLast(({ start }) => start < caret) ?? names[0])?.name ?? null;
  }

  // The tests have no page, and only need the function above.
  if (typeof document === 'undefined') {
    globalThis.skekMentionFilter = { mentionName };
    return;
  }

  // Twitch's chat, also in the multi-stream view's frames, but not in that chat on other websites.
  if (window !== window.top && !location.ancestorOrigins[0]?.endsWith('.twitch.tv')) return;

  const ON = "[data-skek-on~='chatMentionFilter']";
  const BOX = "[data-a-target='chat-input']";
  const LINE = "[data-a-target='chat-line-message']";
  const ROWS = '.chat-scrollable-area__message-container';
  const SCROLLER = "[data-a-target='chat-scroller']";
  const CARDS = '.community-highlight-stack__card';
  const CARDS_CHECK_MS = 500;
  const root = document.documentElement;
  // Twitch's editor keeps an invisible character in empty pieces of text.
  const textOf = (range) => range.toString().replace(/\uFEFF/g, '');

  let style = null;
  let shown = null;
  let cardsTimer = null;

  function typedName() {
    const box = document.querySelector(BOX);
    if (!box || !root.matches(ON)) return null;
    const all = document.createRange();
    all.selectNodeContents(box);
    const text = textOf(all);
    const selection = getSelection();
    // While you click or scroll in chat the box keeps its text, so the filter stays until it changes.
    if (!selection.rangeCount || !box.contains(selection.anchorNode)) return mentionName(text, text.length);
    const before = document.createRange();
    before.selectNodeContents(box);
    before.setEnd(selection.anchorNode, selection.anchorOffset);
    return mentionName(text, textOf(before).length);
  }

  // The newest messages, after chat changes size under Twitch, which otherwise leaves it where the
  // scroll happened to land: at the oldest message, once chat comes back from a few. Twitch sees chat is
  // at the bottom and keeps following new messages.
  function showNewest() {
    const scroller = document.querySelector(ROWS)?.closest(SCROLLER);
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }

  // Twitch makes room at the top of chat for the cards over it, like a prediction, and keeps that room
  // for a card StreamKEK hides, like a pinned message. That left a gap above the few messages a filter
  // leaves, so while it's on, the room is only as tall as the cards that show, and 10px, Twitch's own,
  // without any.
  function fitCards() {
    const scroller = document.querySelector(ROWS)?.closest(SCROLLER);
    const cards = scroller && document.querySelector(CARDS);
    const bottom = cards ? cards.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top : 0;
    const top = `${Math.max(10, Math.round(bottom))}px`;
    if (root.style.getPropertyValue('--skek-mention-top') !== top) root.style.setProperty('--skek-mention-top', top);
  }

  function update() {
    const name = typedName()?.toLowerCase() ?? null;
    if (name === shown) return;
    shown = name;
    if (!name) {
      style?.remove();
      clearInterval(cardsTimer);
      cardsTimer = null;
      showNewest();
      return;
    }
    if (!style) {
      style = document.createElement('style');
      style.id = 'skek-mention-filter';
    }
    // Every row of chat goes, sub notices and announcements too, except messages from those chatters.
    // Only while chat has messages Twitch's way, so if its markup changes, chat stays as it was. The name
    // is only letters, digits and underscores, so it's safe inside the quotes.
    const rows = `${ROWS}:has(${LINE})`;
    style.textContent = `${rows} > :not(:has(${LINE}[data-a-user^='${name}' i])) { display: none !important; }
${rows} { padding-top: var(--skek-mention-top, 10px) !important; }`;
    fitCards();
    // Cards come, go and open while the filter is on.
    cardsTimer ??= setInterval(fitCards, CARDS_CHECK_MS);
    if (!style.isConnected) (document.head ?? root).append(style);
    showNewest();
  }

  // Typing and moving the cursor move the selection. Twitch empties the box itself after a message is
  // sent, which the box's own observer sees.
  const boxObserver = new MutationObserver(update);
  let watchedBox = null;
  document.addEventListener('focusin', (event) => {
    const box = event.target.closest?.(BOX);
    if (!box || box === watchedBox) return;
    watchedBox = box;
    boxObserver.disconnect();
    boxObserver.observe(box, { childList: true, subtree: true, characterData: true });
  });
  document.addEventListener('selectionchange', update);
  document.addEventListener('input', update, true);
  new MutationObserver(update).observe(root, { attributeFilter: ['data-skek-on'] });
})();
