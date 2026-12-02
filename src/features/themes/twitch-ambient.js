// The Ambient theme's light: the colors of the stream, on the page around the player, the way
// lights behind a TV color the wall. A few times a second it reads the video's picture, very small,
// and draws it as big as the window with each edge of the picture stretched out to the window's
// edge, softened until it's only color. twitch-ambient.css puts that behind the page and makes the
// panels around the player see-through while it's lit, which data-skek-lit on <html> says. So the
// light colors their backgrounds, and everything on them, text, pictures and buttons, stays as it
// is.
//
// Reading the picture is the one thing here that costs something, about 5ms each time, so it's
// done only four times a second, and the light fades from each reading to the next without a
// script: one canvas holds the last light and another fades in over it with the new one.
//
// For Twitch's own player, and a YouTube or Kick stream in the stream view. Those are in a frame,
// whose picture this page can't read, so streams/frames/ambient.js reads it in there and answers
// when this asks. The stream view covers Twitch's page, so it has a light of its own inside it,
// showing the same thing. Not multi-stream, which has several pictures. The Theme animations
// setting turns it off, and so does asking your computer for less motion.
(() => {
  'use strict';

  const { el, onBodyReady } = skek.helpers;

  const root = document.documentElement;
  const VIDEO = '.video-ref video';
  // The player's frame of a YouTube or Kick stream, in the stream view.
  const FRAME_PLAYER = '#skek-view:not(.skek-multi) .skek-player__frame';
  const LIT = 'skek-ambient--lit';
  // On <html> while there's light, for twitch-ambient.css.
  const LIT_PAGE = 'data-skek-lit';
  const SAMPLE_MS = 250;
  // A frame that hasn't answered for this long has no picture, so its light goes out.
  const SILENCE_MS = 1000;
  // The most a frame's picture can be, each way. It sends 32 by 18.
  const MOST_PIXELS = 64;
  // How much of a new picture goes into the one that's kept, so a flickering stream doesn't
  // flicker the page.
  const EASE = 0.5;
  // The picture as it's kept, and how much of each side counts as its edge.
  const FRAME = { width: 32, height: 18, edgeX: 3, edgeY: 2 };
  // The light over the window, and how far it's blurred, in its own pixels. Stretched over the
  // window, that's all the softness it needs, which saves the browser blurring the whole window.
  const LIGHT = { width: 96, height: 54, blur: 1.5 };
  // The light is at full strength against the picture and fades to this much of it, this far away.
  const FAR = 0.3;
  const FALLOFF_PX = 480;
  // Twitch's player has to be at least this much of the window's width, which leaves out the small
  // player in the corner while you browse, and the one on the front page.
  const MIN_WIDTH = 0.4;
  // A picture's brightness is raised to this power, which lifts a dark one far more than a bright
  // one: a dim scene still gives some light, and a white one doesn't give so much that text gets
  // hard to read. Under BLACK it gives none, or the grain in a black picture would show as color.
  const LIFT = 0.45;
  const BLACK = 0.03;
  // And its colors are made this much stronger, since light this soft looks grey otherwise.
  const SATURATION = 1.5;

  // Whether your computer is set to show less motion.
  let lessMotion;
  // The picture as it's kept, then as the light it gives, then drawn over the window.
  let frameContext;
  let lit;
  let litContext;
  let drawn;
  let drawnContext;
  // A frame's picture as it arrived.
  let received;
  let receivedContext;
  // The two lights, behind Twitch's page and inside the stream view. Each shows the last light with
  // the new one over it, both black where there's no light.
  let page;
  let inView;
  // What the stream view's light is in, which keeps it inside the view.
  let viewWindow;

  function canvas({ width, height }, settings) {
    const node = el('canvas', { width, height });
    return [node, node.getContext('2d', settings)];
  }

  function build() {
    const lamp = (id) => {
      const [under, underContext] = canvas(LIGHT, { alpha: false });
      const [over, overContext] = canvas(LIGHT, { alpha: false });
      const node = el('div', { id, class: 'skek-ambient' }, el('div', { class: 'skek-ambient__light' }, under, over));
      return { node, underContext, over, overContext, fading: null };
    };
    lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
    [, frameContext] = canvas(FRAME, { willReadFrequently: true });
    [lit, litContext] = canvas(FRAME);
    [drawn, drawnContext] = canvas(LIGHT, { alpha: false });
    [received, receivedContext] = canvas(FRAME);
    page = lamp('skek-ambient');
    inView = lamp('skek-ambient-view');
    viewWindow = el('div', { class: 'skek-ambient-window' }, inView.node);
  }

  let timer = null;
  // No picture kept yet that's worth mixing a new one into.
  let empty = true;
  // Whose picture the light is for: { video } for Twitch's, or { frame, width, height, box } for a
  // frame's, with what it last said about its picture.
  let shown = null;
  // When a frame last answered.
  let answered = 0;
  let moving = false;

  function wanted() {
    return root.dataset.skekTheme === 'ambient' && root.matches("[data-skek-on~='themeAnimations']") && !lessMotion.matches;
  }

  // Twitch's video, while it's showing a picture in its normal place. Not behind a YouTube or Kick
  // stream or multi-stream, where it's paused and covered, and not in fullscreen, where there's no
  // page around it.
  function playerVideo() {
    if (document.hidden || document.fullscreenElement || document.getElementById('skek-view')) return null;
    const video = document.querySelector(VIDEO);
    if (!video || video.readyState < 2 || !video.videoWidth) return null;
    const box = video.getBoundingClientRect();
    if (box.width < innerWidth * MIN_WIDTH || box.bottom <= 0 || box.top >= innerHeight) return null;
    return video;
  }

  function playerFrame() {
    if (document.hidden || document.fullscreenElement) return null;
    return document.querySelector(FRAME_PLAYER);
  }

  // Mixes a picture, a video's or a canvas's, into the one that's kept, then works out the light it
  // gives: each point is brightened by its own amount, all three colors alike, so it keeps its
  // color.
  function mix(image) {
    frameContext.globalAlpha = empty ? 1 : EASE;
    let picture;
    try {
      frameContext.drawImage(image, 0, 0, FRAME.width, FRAME.height);
      picture = frameContext.getImageData(0, 0, FRAME.width, FRAME.height);
    } catch {
      // A picture the browser won't hand over, like a video from another site. Drawing it works,
      // reading it back is what's refused, and from then on for anything drawn on that canvas. So
      // the next picture gets a new one.
      [, frameContext] = canvas(FRAME, { willReadFrequently: true });
      return false;
    }
    empty = false;
    const { data } = picture;
    for (let i = 0; i < data.length; i += 4) {
      const brightness = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
      const gain = brightness < BLACK ? 0 : brightness ** LIFT / brightness;
      const red = data[i] * gain;
      const green = data[i + 1] * gain;
      const blue = data[i + 2] * gain;
      const grey = (red + green + blue) / 3;
      data[i] = grey + (red - grey) * SATURATION;
      data[i + 1] = grey + (green - grey) * SATURATION;
      data[i + 2] = grey + (blue - grey) * SATURATION;
    }
    litContext.putImageData(picture, 0, 0);
    return true;
  }

  // The video's box in the window, and the picture's real size. A frame says where its video is
  // inside itself.
  function where(source) {
    if (source.video) return { box: source.video.getBoundingClientRect(), width: source.video.videoWidth, height: source.video.videoHeight };
    const frame = source.frame.getBoundingClientRect();
    const { left, top, width, height } = source.box;
    return { box: { left: frame.left + left, top: frame.top + top, width, height }, width: source.width, height: source.height };
  }

  // Darkens the light where it's far from the picture: `from` and `to` are the two ends of the
  // fade, and the rest is the part of the canvas it's for.
  function dim(fromX, fromY, toX, toY, x, y, width, height) {
    if (width <= 0 || height <= 0) return;
    const gradient = drawnContext.createLinearGradient(fromX, fromY, toX, toY);
    gradient.addColorStop(0, 'rgb(0 0 0 / 0)');
    gradient.addColorStop(1, `rgb(0 0 0 / ${1 - FAR})`);
    drawnContext.fillStyle = gradient;
    drawnContext.fillRect(x, y, width, height);
  }

  // Draws the light where the picture is, with its edges and corners stretched out to the
  // window's. Both lights are the same size in the same place, so one drawing does for both.
  function draw(source) {
    const area = page.node.getBoundingClientRect();
    const picture = where(source);
    const { box } = picture;
    // The picture keeps its shape inside the video's box, so a box of another shape has black bars
    // beside or above it. The light starts at the picture and covers those.
    const scale = Math.min(box.width / picture.width, box.height / picture.height);
    const pictureWidth = picture.width * scale;
    const pictureHeight = picture.height * scale;
    const left = Math.round(box.left + (box.width - pictureWidth) / 2 - area.left);
    const top = Math.round(box.top + (box.height - pictureHeight) / 2 - area.top);
    const right = Math.round(left + pictureWidth);
    const bottom = Math.round(top + pictureHeight);

    // The same four numbers in the canvas's own pixels.
    const scaleX = LIGHT.width / area.width;
    const scaleY = LIGHT.height / area.height;
    const x = Math.min(LIGHT.width, Math.max(0, left * scaleX));
    const y = Math.min(LIGHT.height, Math.max(0, top * scaleY));
    const x2 = Math.min(LIGHT.width, Math.max(x, right * scaleX));
    const y2 = Math.min(LIGHT.height, Math.max(y, bottom * scaleY));
    const { width, height, edgeX, edgeY } = FRAME;
    // Each column and row of the picture: where it's taken from, and where it goes.
    const columns = [[0, edgeX, 0, x], [0, width, x, x2 - x], [width - edgeX, edgeX, x2, LIGHT.width - x2]];
    const rows = [[0, edgeY, 0, y], [0, height, y, y2 - y], [height - edgeY, edgeY, y2, LIGHT.height - y2]];
    for (const [sourceX, sourceWidth, toX, toWidth] of columns) {
      for (const [sourceY, sourceHeight, toY, toHeight] of rows) {
        if (toWidth <= 0 || toHeight <= 0) continue;
        drawnContext.drawImage(lit, sourceX, sourceY, sourceWidth, sourceHeight, toX, toY, toWidth, toHeight);
      }
    }

    const farX = FALLOFF_PX * scaleX;
    const farY = FALLOFF_PX * scaleY;
    dim(x, 0, x - farX, 0, 0, 0, x, LIGHT.height);
    dim(x2, 0, x2 + farX, 0, x2, 0, LIGHT.width - x2, LIGHT.height);
    dim(0, y, 0, y - farY, x, 0, x2 - x, y);
    dim(0, y2, 0, y2 + farY, x, y2, x2 - x, LIGHT.height - y2);
  }

  // Shows the light for the picture that's kept. `gently` fades to it from the light before, and
  // otherwise it's there at once, for when the player has moved.
  function show(source, gently) {
    draw(source);
    for (const lamp of source.frame ? [page, inView] : [page]) {
      lamp.fading?.cancel();
      lamp.fading = null;
      if (gently) lamp.underContext.drawImage(lamp.over, 0, 0);
      lamp.overContext.filter = 'none';
      lamp.overContext.fillRect(0, 0, LIGHT.width, LIGHT.height);
      lamp.overContext.filter = `blur(${LIGHT.blur}px)`;
      lamp.overContext.drawImage(drawn, 0, 0);
      if (gently) lamp.fading = lamp.over.animate({ opacity: [0, 1] }, SAMPLE_MS * 0.9);
    }
  }

  function light(on) {
    page.node.classList.toggle(LIT, on);
    inView.node.classList.toggle(LIT, on);
    if (root.hasAttribute(LIT_PAGE) === on) return;
    root.toggleAttribute(LIT_PAGE, on);
    // The stream view's chat is another site's page in a frame, which has to be told to stop
    // drawing its own background.
    skek.streams.syncChatFrame();
  }

  // A new picture from `source`, as a video or a canvas, and whether to light the page with it yet.
  function reading(source, image, lighting) {
    const first = empty;
    // No picture, so no light: the one before may be another stream's.
    if (!mix(image)) {
      dark();
      return;
    }
    shown = source;
    show(source, !first);
    light(lighting);
  }

  function dark() {
    light(false);
    // The next picture is another scene, or another channel.
    empty = true;
    shown = null;
  }

  function tick() {
    // It fades in, so it's on the page, unlit, one reading before it's lit.
    const onPage = page.node.isConnected;
    if (!onPage) document.body.append(page.node);
    const frame = playerFrame();
    if (frame) {
      const view = frame.closest('#skek-view');
      if (viewWindow.parentNode !== view) view.prepend(viewWindow);
      // Until the site's page has loaded in it, a frame holds a blank page of Twitch's own, which
      // this page can see into, and a message for the site would be refused there with an error.
      // The answer comes to hear().
      if (!frame.contentDocument) frame.contentWindow?.postMessage({ skekAmbient: 'read' }, new URL(frame.src).origin);
      if (performance.now() - answered > SILENCE_MS) dark();
      return;
    }
    const video = playerVideo();
    if (video) reading({ video }, video, onPage);
    else dark();
  }

  // A frame's answer: its picture, the picture's real size, and where its video is in the frame.
  // The site's own page could send anything from there, so it's only used if it's what
  // streams/frames/ambient.js sends.
  function hear(event) {
    if (timer === null || event.data?.skekFrame !== 'ambient') return;
    const frame = playerFrame();
    if (!frame || frame.contentWindow !== event.source) return;
    const { pixels, width, height, box } = event.data.picture ?? {};
    const sizes = [pixels?.width, pixels?.height, width, height, box?.width, box?.height];
    if (!sizes.every((size) => Number.isFinite(size) && size > 0)) return;
    if (!Number.isFinite(box.left) || !Number.isFinite(box.top)) return;
    if (!Number.isInteger(pixels.width) || !Number.isInteger(pixels.height) || pixels.width > MOST_PIXELS || pixels.height > MOST_PIXELS) return;
    if (!ArrayBuffer.isView(pixels.data) || pixels.data.length !== pixels.width * pixels.height * 4) return;
    answered = performance.now();
    received.width = pixels.width;
    received.height = pixels.height;
    receivedContext.putImageData(new ImageData(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height), 0, 0);
    reading({ frame, width, height, box: { left: box.left, top: box.top, width: box.width, height: box.height } }, received, true);
  }

  // The player moves when the page scrolls or the window changes size, and the light has to move
  // with it sooner than the next reading.
  function follow(event) {
    const node = shown?.video ?? shown?.frame;
    if (moving || !node) return;
    if (event.type === 'scroll' && !event.target.contains?.(node)) return;
    moving = true;
    requestAnimationFrame(() => {
      moving = false;
      if (!shown || empty) return;
      const still = shown.video ? playerVideo() === shown.video : playerFrame() === shown.frame;
      if (still) show(shown, false);
    });
  }

  function sync() {
    if (wanted() === (timer !== null)) return;
    if (timer === null) {
      timer = setInterval(tick, SAMPLE_MS);
      tick();
      return;
    }
    clearInterval(timer);
    timer = null;
    dark();
    page.node.remove();
    viewWindow.remove();
  }

  onBodyReady(() => {
    build();
    sync();
    // page-sync.js keeps the theme and the settings on <html>.
    new MutationObserver(sync).observe(root, { attributeFilter: ['data-skek-theme', 'data-skek-on'] });
    lessMotion.addEventListener('change', sync);
    addEventListener('message', hear);
    // In fullscreen twitch-effects.js stops saying the page is in theatre mode, at once, so the
    // light is no longer over the page under chat. It goes out now, not at the next reading, or
    // that page would show through the see-through panels until then, as it would at the start of
    // floating chat.
    document.addEventListener('fullscreenchange', () => {
      if (timer !== null && document.fullscreenElement) dark();
    });
    document.addEventListener('scroll', follow, { capture: true, passive: true });
    addEventListener('resize', follow);
  });
})();
