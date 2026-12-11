// The Hide extra badges setting, in Twitch's chat on streams and videos. Only the badges in KEPT
// stay next to a chatter's name. Each badge is an image whose address holds an id for that one
// badge, so this asks Twitch's API which ids belong to the kept kinds, Twitch's own badges and the
// channel's subscriber badges, and writes a rule that hides every other badge. Badge names aren't
// used, so it works in every language. Until both lists have answered, or if either fails, no
// rule is written and every badge shows.
(() => {
  'use strict';

  // Twitch's names for the kinds of badge that stay. `partner` is the Verified badge.
  const KEPT = new Set(['broadcaster', 'lead_moderator', 'moderator', 'vip', 'artist-badge', 'subscriber', 'founder', 'staff', 'admin', 'global_mod', 'partner']);
  const BADGE_ID = /\/badges\/v1\/([0-9a-f-]+)\//i;
  // Live chat wraps each badge in a button, chat on videos doesn't. Either way, the box around it
  // goes, which takes its margin with it.
  const SCOPE = "html[data-skek-on~='hideChatBadges'] :is([data-a-target='chat-line-message'], .vod-message)";

  // The ids of the kept badges, from a list Twitch's API gave.
  function keptBadgeIds(badges) {
    const ids = new Set();
    for (const badge of Array.isArray(badges) ? badges : []) {
      if (!KEPT.has(badge?.setID) || typeof badge.imageURL !== 'string') continue;
      const id = badge.imageURL.match(BADGE_ID)?.[1];
      if (id) ids.add(id.toLowerCase());
    }
    return [...ids].sort();
  }

  // Ids are only hex digits and dashes, so they're safe in a selector.
  function badgeRule(ids) {
    const kept = ids.filter((id) => /^[0-9a-f-]+$/.test(id)).map((id) => `[src*='/${id}/']`).join(', ');
    const badge = kept ? `img.chat-badge:not(${kept})` : 'img.chat-badge';
    return `${SCOPE} div:has(> ${badge}), ${SCOPE} div:has(> [data-a-target='chat-badge'] > ${badge}) { display: none !important; }`;
  }

  skek.hideBadges = { keptBadgeIds, badgeRule };

  // Twitch's chat, also in the multi-stream view's frames, but not in that chat on other websites.
  if (window !== window.top && !location.ancestorOrigins[0]?.endsWith('.twitch.tv')) return;
  if (window === window.top && location.hostname !== 'www.twitch.tv') return;

  const ON = "[data-skek-on~='hideChatBadges']";
  const FIELDS = 'setID imageURL(size:NORMAL)';
  const GLOBAL_QUERY = `query{badges{${FIELDS}}}`;
  const CHANNEL_QUERY = `query($login:String!){user(login:$login){broadcastBadges{${FIELDS}}}}`;
  const VIDEO_QUERY = `query($id:ID!){video(id:$id){owner{broadcastBadges{${FIELDS}}}}}`;
  const CHECK_MS = 500;
  const root = document.documentElement;
  const { channelFromPath, videoFromPath } = skek.chatEmotes;

  let globalIds = null;
  let place = null;
  let loading = null;
  let timer = null;
  let style = null;

  function setRule(css) {
    if (!css) {
      style?.remove();
      return;
    }
    if (!style) {
      style = document.createElement('style');
      style.id = 'skek-hide-badges';
    }
    if (style.textContent !== css) style.textContent = css;
    if (!style.isConnected) (document.head ?? root).append(style);
  }

  async function channelBadges(login, videoId, signal) {
    if (videoId) {
      const data = await skek.twitchGql(VIDEO_QUERY, { id: videoId }, signal);
      return data?.video ? data.video.owner?.broadcastBadges ?? [] : null;
    }
    const data = await skek.twitchGql(CHANNEL_QUERY, { login }, signal);
    return data?.user ? data.user.broadcastBadges ?? [] : null;
  }

  async function load(login, videoId) {
    loading?.abort();
    setRule(null);
    if (!login && !videoId) return;
    const controller = new AbortController();
    loading = controller;
    try {
      if (!globalIds) {
        const data = await skek.twitchGql(GLOBAL_QUERY, {}, controller.signal);
        if (!Array.isArray(data?.badges)) return;
        globalIds = keptBadgeIds(data.badges);
      }
      const channel = await channelBadges(login, videoId, controller.signal);
      if (!channel || controller.signal.aborted) return;
      setRule(badgeRule([...globalIds, ...keptBadgeIds(channel)]));
    } catch {
      // Then every badge shows, and the next channel tries again.
    } finally {
      if (loading === controller) loading = null;
    }
  }

  // Twitch changes channel without reloading the page. The stream view's address, like
  // /kick/<channel>, isn't a Twitch channel.
  function sync() {
    const inView = !!document.getElementById('skek-view');
    const videoId = inView ? null : videoFromPath(location.pathname);
    const login = inView || videoId ? null : channelFromPath(location.pathname);
    const next = videoId ? `video ${videoId}` : login;
    if (next === place) return;
    place = next;
    load(login, videoId);
  }

  // Only asks Twitch anything while the setting is on. src/twitch/page-sync.js sets the attribute.
  function update() {
    const on = root.matches(ON);
    if (on === !!timer) return;
    if (on) {
      sync();
      timer = setInterval(sync, CHECK_MS);
    } else {
      clearInterval(timer);
      timer = null;
      place = null;
      loading?.abort();
      loading = null;
      setRule(null);
    }
  }

  new MutationObserver(update).observe(root, { attributeFilter: ['data-skek-on'] });
  update();
})();
