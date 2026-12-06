// Lets Kick's cookie prompt save your answer inside Twitch. Kick's player waits for that answer before
// it starts, but the prompt saves it in SameSite=Lax cookies, which browsers refuse to save on a page
// framed inside another site, so the prompt never says it's done and the stream never loads. This
// saves those few cookies partitioned instead, which browsers allow and only send to Kick under Twitch.
// Your answer on kick.com itself is copied in by kick/background/twitch-frame-cookies.js and takes
// precedence. Runs in the page itself, before Kick's own scripts, since they write the cookies.
(() => {
  'use strict';

  // By the top of the frame chain, as watch.js does.
  if (!location.ancestorOrigins[location.ancestorOrigins.length - 1]?.endsWith('.twitch.tv')) return;

  // Keep in step with the consent cookies in twitch-frame-cookies.js. Nothing else is changed.
  const CONSENT = new Set([
    'cookie_preferences_set_v1',
    'cookie_preferences_set_v2',
    'OptanonAlertBoxClosed',
    'OptanonConsent',
    'OTAdditionalConsentString',
    'eupubconsent-v2',
  ]);

  const native = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
  if (!native?.set || !native.configurable) return;

  function partitioned(value) {
    const [pair, ...attributes] = String(value).split(';');
    if (!CONSENT.has(pair.split('=')[0].trim())) return value;
    const kept = attributes.filter((a) => !/^\s*(samesite|secure|partitioned)\b/i.test(a));
    return [pair, ...kept, ' SameSite=None', ' Secure', ' Partitioned'].join(';');
  }

  Object.defineProperty(Document.prototype, 'cookie', {
    ...native,
    set(value) {
      native.set.call(this, partitioned(value));
    },
  });
})();
