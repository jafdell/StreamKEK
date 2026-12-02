// The stream view's two frames, a stream's player and its chat.
(() => {
  'use strict';

  const shared = skek.streams;
  const { el, theme, themeBase } = skek.helpers;
  const { state, siteOf } = shared;

  function frame(className, src, allow) {
    return el('iframe', {
      class: className,
      src,
      allow,
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
  }

  // The sizes behind Twitch's own chat font size setting.
  const TWITCH_CHAT_FONT_SIZES = { small: 12, default: 14, bigger: 16, biggest: 18 };

  // The chat frame can't read Twitch's storage, so it gets this in its address.
  function twitchChatFontSize() {
    try {
      const preference = JSON.parse(localStorage.getItem('chatSettings'))?.fontSizePreference;
      return TWITCH_CHAT_FONT_SIZES[preference] ?? TWITCH_CHAT_FONT_SIZES.default;
    } catch {
      return TWITCH_CHAT_FONT_SIZES.default;
    }
  }

  // What a chat frame gets in its address.
  function chatSettings() {
    return `#skek-theme=${theme()}&skek-theme-base=${themeBase()}&skek-twitch-font=${twitchChatFontSize()}`;
  }

  function loadStream(channel, stream) {
    const { view } = state;
    const { refs } = view;
    const key = stream ? `${channel?.id}/${stream.videoId}` : null;
    if (view.streamKey === key) return;
    view.streamKey = key;

    if (!stream) {
      refs.player.replaceChildren(
        el('div', { class: 'skek-offline' }, el('p', {}, `${channel?.name ?? 'This channel'} is offline.`)),
      );
      refs.chat.replaceChildren(el('p', { class: 'skek-chat__empty' }, 'Chat is available while the channel is live.'));
      return;
    }

    const urls = siteOf(channel).frameUrls(channel, stream, chatSettings());
    refs.player.replaceChildren(
      frame('skek-player__frame', urls.player, 'autoplay; encrypted-media; picture-in-picture; fullscreen'),
    );
    const chatFrame = frame('skek-chat__frame', urls.chat, 'clipboard-write');
    chatFrame.addEventListener('load', syncChatFrame);
    refs.chat.replaceChildren(chatFrame);
  }

  // In floating chat the window draws the background, so the frame has to stop drawing its own.
  // The frame also lines up its messages and draws their backgrounds, as the window's switches say.
  // In theatre mode, stacked mode and floating chat, chat is dark whichever theme is on. And while
  // the Ambient theme's light is on, which themes/twitch-ambient.js marks on <html>, the frame lets
  // it show through.
  function syncChatFrame() {
    const { view } = state;
    const chatFrame = view?.refs.chat.querySelector('iframe');
    // Until the site's page has loaded in it, a frame holds a blank page of Twitch's own, which
    // this page can see into, and a message for the site would be refused there with an error.
    // This runs again when it has loaded.
    if (!chatFrame || chatFrame.contentDocument) return;
    chatFrame.contentWindow?.postMessage(
      {
        skekChatTransparent: view.layout === 'floating',
        skekChatDark: !!view.layout,
        skekChatFloat: skek.floatingWindow.look(),
        skekChatLit: document.documentElement.hasAttribute('data-skek-lit'),
      },
      new URL(chatFrame.src).origin,
    );
  }

  Object.assign(shared, { frame, chatSettings, loadStream, syncChatFrame });
})();
