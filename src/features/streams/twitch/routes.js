// Keeps the address bar and the open stream in step.
(() => {
  'use strict';

  const shared = skek.streams;
  const { isPlainClick } = skek.helpers;
  const { state, sites, platformOf, siteOf, parseMultiHash, multiHash } = shared;

  // A route is what follows the first / in these addresses: /<route prefix>/<channel>, plus
  // whatever else the site's routeTail allows, like /yt/<channel>/<video id> for a stream you
  // picked from the list.
  const siteEntries = Object.entries(sites);
  const routePatterns = siteEntries.map(([, { routePrefix, routeTail = '' }]) => `${routePrefix}/[^/]+${routeTail}`);
  const STREAM_PATH = new RegExp(`^/(${routePatterns.join('|')})/?$`);
  const SHORTENED_PATHS = siteEntries.map(([, { routePrefix }]) => `/${routePrefix}`);
  const FALLBACK_PATH = '/directory/following';
  const QUIET_PATH = '/directory';

  // Twitch's router doesn't see pushState, only popstate, and it reads the address as it handles
  // one. So leaving a Twitch page for a view first has Twitch show Browse behind it, then puts the
  // view's address back: a channel left behind the view would follow its raid, and take the view
  // with it. Closing the view has Twitch show the page you came from again, which returnUrl says.
  //
  // Twitch also sees /yt/... or /kick/... itself on a reload or back/forward, where it renders its
  // not-found page and shortens the address to /yt or /kick, sometimes before our popstate listener
  // runs. So each history entry also records its route in its state.
  //
  // The multi-stream view's address is the Following page, with its streams after the #. Not the
  // page you came from, because Twitch strips the # from a channel's page as it loads.
  const isMultiUrl = () => parseMultiHash(location.hash).length > 0;

  // Read synchronously while this file loads, before Twitch can shorten the address. Never move this behind init, a promise or a timer.
  let currentRoute = location.pathname.match(STREAM_PATH)?.[1] ?? null;
  let returnUrl = null;
  let movingTwitchPage = false;

  function slugFor(channel) {
    const name = channel.slug ?? channel.handle?.replace(/^@/, '') ?? channel.id;
    return encodeURIComponent(name.toLowerCase());
  }

  function routeFor(channel, videoId = null) {
    const route = `${siteOf(channel).routePrefix}/${slugFor(channel)}`;
    return videoId ? `${route}/${videoId}` : route;
  }

  function routeParts(route) {
    const [prefix, slug = '', videoId = null] = route.split('/');
    const platform = siteEntries.find(([, { routePrefix }]) => routePrefix === prefix)?.[0];
    const channel = state.channels.find((c) => platformOf(c) === platform && slugFor(c) === slug.toLowerCase());
    return { channel, videoId };
  }

  function stateWithRoute(route) {
    const { skekRoute: _old, ...rest } = history.state ?? {};
    return route ? { ...rest, skekRoute: route } : rest;
  }

  // A new history entry that Twitch's router shows too. Our popstate listener then syncs the view.
  function showTwitchPage(entryState, url) {
    history.pushState(entryState, '', url);
    dispatchEvent(new PopStateEvent('popstate'));
  }

  // A new history entry for one of our views, with Browse behind it if this is a Twitch page.
  function pushViewUrl(entryState, url) {
    if (!location.pathname.match(STREAM_PATH) && !isMultiUrl()) {
      // Twitch accepts an address like //example.com/x, which would leave Twitch if sent back to.
      returnUrl = location.pathname.replace(/^\/+/, '/') + location.search;
      movingTwitchPage = true;
      showTwitchPage(entryState, QUIET_PATH);
      movingTwitchPage = false;
      history.replaceState(entryState, '', url);
    } else {
      history.pushState(entryState, '', url);
    }
  }

  function navigateTo(id, videoId = null) {
    const channel = id && state.channels.find((c) => c.id === id);
    if (!channel) {
      showTwitchPage(stateWithRoute(null), returnUrl ?? FALLBACK_PATH);
      return;
    }
    const route = routeFor(channel, videoId);
    pushViewUrl(stateWithRoute(route), `/${route}`);
    syncWithUrl();
  }

  // Twitch keeps which view of a channel to show in the entry's state, so a copy of this page's
  // would open the channel's Home, with the stream in the picture at its top, from any page that
  // was on Home.
  function openTwitchChannel(channel) {
    showTwitchPage({ ...stateWithRoute(null), usr: { channelView: 'Watch' } }, `/${channel.login}`);
  }

  // Opens the multi-stream view with these streams, or changes the ones in it, which isn't a new
  // history entry: Back leaves the view rather than undoing each stream.
  function showMulti(entries) {
    const url = `${FALLBACK_PATH}${multiHash(entries)}`;
    if (isMultiUrl()) history.replaceState(history.state, '', url);
    else pushViewUrl(stateWithRoute(null), url);
    syncWithUrl();
  }

  // Leaves the view for the one stream left in it, or the page you came from if there's none.
  function leaveMulti(channel, videoId = null) {
    if (!channel) navigateTo(null);
    else if (platformOf(channel) === 'twitch') openTwitchChannel(channel);
    else navigateTo(channel.id, videoId);
  }

  // Takes the view out of this history entry, so Back doesn't come straight back to it. Only for an
  // address that never opened a view, so Twitch's page is the one it names.
  function forgetMultiUrl() {
    history.replaceState(stateWithRoute(null), '', `${location.pathname}${location.search}`);
  }

  // Keeps the address up to date when a YouTube channel moves on to its next stream.
  function rememberMulti(entries) {
    const hash = multiHash(entries);
    if (location.hash !== hash) history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
    state.multi.hash = hash;
  }

  function forgetRouteVideo(channel) {
    const route = routeFor(channel);
    history.replaceState(stateWithRoute(route), '', `/${route}`);
    currentRoute = route;
  }

  function syncWithUrl() {
    // Only the route's own site: /kick from a YouTube stream is a Twitch channel you clicked.
    if (SHORTENED_PATHS.includes(location.pathname) && currentRoute?.startsWith(`${location.pathname.slice(1)}/`)) {
      if (state.channelsLoaded && !routeParts(currentRoute).channel) currentRoute = null;
      else history.replaceState(stateWithRoute(currentRoute), '', `/${currentRoute}`);
    }

    currentRoute = location.pathname.match(STREAM_PATH)?.[1] ?? null;
    const multi = parseMultiHash(location.hash);

    shared.renderFollowing();
    if (!state.channelsLoaded) return;

    if (multi.length) {
      if (state.openId) shared.closeView();
      shared.syncMulti(multi, location.hash);
      return;
    }
    shared.closeMulti();

    const { channel, videoId } = currentRoute ? routeParts(currentRoute) : {};
    const id = channel?.id ?? null;
    if (!id) {
      if (state.openId) shared.closeView();
      return;
    }
    if (id === state.openId && videoId === state.routeVideoId) return;
    state.routeVideoId = videoId;
    shared.openView(id);
  }

  // What a stream's card links to: its address here on Twitch, so a ctrl or middle click opens the
  // stream view in a new tab. The view's own button goes to the stream on its site.
  function viewHref(channel, videoId = null) {
    return platformOf(channel) === 'twitch' ? siteOf(channel).streamUrl(channel) : `/${routeFor(channel, videoId)}`;
  }

  function openOnPlainClick(event, channelId, videoId = null) {
    // Let ctrl/middle click open the card's link as usual, which viewHref says.
    if (!isPlainClick(event)) return;
    event.preventDefault();
    shared.hideTip();
    navigateTo(channelId, videoId);
  }

  // Registered from init in main.js, not here: its order relative to Twitch's own
  // popstate listener matters (see the note above).
  function handlePopState(event) {
    // pushViewUrl's own popstate, while the address is Browse's for a moment.
    if (movingTwitchPage) return;
    const saved = event.state?.skekRoute;
    // Routes saved by older versions have no site in them, and were all YouTube.
    const hasSite = (route) => SHORTENED_PATHS.some((path) => route.startsWith(`${path.slice(1)}/`));
    const route = (saved && !hasSite(saved) ? `yt/${saved}` : saved) ?? location.pathname.match(STREAM_PATH)?.[1];
    if (route) currentRoute = route;
    syncWithUrl();
  }

  Object.assign(shared, {
    navigateTo,
    syncWithUrl,
    stateWithRoute,
    forgetRouteVideo,
    viewHref,
    openOnPlainClick,
    handlePopState,
    openTwitchChannel,
    showMulti,
    leaveMulti,
    forgetMultiUrl,
    rememberMulti,
  });
})();
