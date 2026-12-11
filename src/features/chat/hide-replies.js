// The Hide replies setting, in Twitch's live chat. A reply has a line above the message saying
// "Replying to @Name: ..." with the name of whoever it answers. This marks each reply to someone
// else with an attribute that hide-replies.css acts on, so replies to you, your own replies and
// every other message still show. That line has only generated class names, so it's recognised by
// its shape: a paragraph outside the message's text whose first name starts with @. If Twitch's
// markup changes, nothing matches and chat just shows every reply.
(() => {
  'use strict';

  // Twitch's chat, also in the multi-stream view's frames, but not in that chat on other websites.
  if (window !== window.top && !location.ancestorOrigins[0]?.endsWith('.twitch.tv')) return;

  const ON = "[data-skek-on~='hideChatReplies']";
  const LINE = "[data-a-target='chat-line-message']";
  const BODY = "[data-a-target='chat-line-message-body']";
  const HEADER = '.chat-line__message-container p';
  const HIDDEN = 'data-skek-reply-hidden';
  const QUERY = 'query($login:String!){user(login:$login){displayName}}';
  const root = document.documentElement;

  // Your login and display name, in lower case. The reply line shows the display name, which only
  // differs from the login in more than case for names in other alphabets.
  let ownNames = new Set();
  let namesLoaded = false;
  let checked = new WeakMap();
  let watching = false;
  let queued = false;

  // The name a reply answers, in lower case, or null for a message that isn't a reply.
  function repliedTo(line) {
    for (const header of line.querySelectorAll(HEADER)) {
      if (header.closest(BODY)) continue;
      const name = header.querySelector(":scope > span[dir='auto']")?.textContent.trim();
      if (name?.length > 1 && name.startsWith('@')) return name.slice(1).toLowerCase();
    }
    return null;
  }

  function checkLine(line) {
    // Twitch's label for the line changes with its message, so a line it reuses is checked again.
    const label = line.getAttribute('aria-label');
    if (label && checked.get(line) === label) return;
    checked.set(line, label);
    const name = repliedTo(line);
    const hide = !!name && !ownNames.has(name) && !ownNames.has(line.dataset.aUser?.toLowerCase());
    if (line.hasAttribute(HIDDEN) !== hide) line.toggleAttribute(HIDDEN, hide);
  }

  function checkAll() {
    for (const line of document.querySelectorAll(LINE)) checkLine(line);
  }

  function recheck() {
    checked = new WeakMap();
    if (watching) checkAll();
  }

  // Your display name comes from Twitch's API, which needs no sign-in for it. Until it answers,
  // the login is enough for every name in the Latin alphabet.
  async function loadNames() {
    if (namesLoaded) return;
    namesLoaded = true;
    const login = skek.twitchLogin();
    if (!login) return;
    ownNames = new Set([login]);
    recheck();
    try {
      const displayName = (await skek.twitchGql(QUERY, { login }))?.user?.displayName;
      if (typeof displayName !== 'string' || !displayName) return;
      ownNames.add(displayName.toLowerCase());
      recheck();
    } catch {
      // Then replies to a display name that isn't the login still hide.
    }
  }

  // On the next frame, before the browser paints, so a reply never shows before it's hidden.
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      checkAll();
    });
  });

  // Only watches chat while the setting is on. src/twitch/page-sync.js sets the attribute.
  function update() {
    const on = root.matches(ON);
    if (on === watching) return;
    watching = on;
    if (on) {
      loadNames();
      recheck();
      observer.observe(root, { childList: true, subtree: true });
    } else {
      observer.disconnect();
    }
  }

  new MutationObserver(update).observe(root, { attributeFilter: ['data-skek-on'] });
  update();
})();
