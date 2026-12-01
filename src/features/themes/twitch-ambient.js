// The Ambient theme's light: the colors of the stream, on the page around Twitch's player, the way
// lights behind a TV color the wall. A few times a second it reads the video's picture, very small,
// and draws it over the whole window with each edge of the picture stretched out to the window's
// edge, softened until it's only color. twitch-ambient.css lays that over the page. The picture's
// own place is cut out, so the video is never touched.
//
// Reading the picture is the one thing here that costs something, about 5ms each time, so it's
// done only four times a second, and the light fades from each reading to the next without a
// script: one canvas holds the last light and another fades in over it with the new one.
//
// Only Twitch's own player. A YouTube or Kick stream is in a frame, whose picture this page can't
// read, and so are the players in multi-stream. The Theme animations setting turns it off, and so
// does asking your computer for less motion.
(() => {
  'use strict';

  const { el, onBodyReady } = skek.helpers;

  const root = document.documentElement;
  const VIDEO = '.video-ref video';
  const LIT = 'skek-ambient--lit';
  const SAMPLE_MS = 250;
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
  // The player has to be at least this much of the window's width, which leaves out the small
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
  // What shows: the last light, and the new one over it. Both are black where there's no light,
  // which adds nothing to the page under them.
  let underContext;
  let over;
  let overContext;
  let light;

  function build() {
    const canvas = ({ width, height }, settings) => {
      const node = el('canvas', { width, height });
      return [node, node.getContext('2d', settings)];
    };
    let under;
    lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
    [, frameContext] = canvas(FRAME, { willReadFrequently: true });
    [lit, litContext] = canvas(FRAME);
    [drawn, drawnContext] = canvas(LIGHT, { alpha: false });
    [under, underContext] = canvas(LIGHT, { alpha: false });
    [over, overContext] = canvas(LIGHT, { alpha: false });
    light = el('div', { id: 'skek-ambient' }, under, over);
  }

  let timer = null;
  // No picture kept yet that's worth mixing a new one into.
  let empty = true;
  let placed = '';
  let fading = null;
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

  // Mixes the video's picture into the one that's kept, then works out the light it gives: each
  // point is brightened by its own amount, all three colors alike, so it keeps its color.
  function read(video) {
    frameContext.globalAlpha = empty ? 1 : EASE;
    try {
      frameContext.drawImage(video, 0, 0, FRAME.width, FRAME.height);
    } catch {
      // A picture the browser won't hand over. The light stays as it was.
      return false;
    }
    empty = false;
    const picture = frameContext.getImageData(0, 0, FRAME.width, FRAME.height);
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
  // window's, and cuts the picture's place out of what shows.
  function draw(video) {
    const area = light.getBoundingClientRect();
    const box = video.getBoundingClientRect();
    // The picture keeps its shape inside the video's box, so a box of another shape has black bars
    // beside or above it. The light starts at the picture and covers those.
    const scale = Math.min(box.width / video.videoWidth, box.height / video.videoHeight);
    const pictureWidth = video.videoWidth * scale;
    const pictureHeight = video.videoHeight * scale;
    const left = Math.round(box.left + (box.width - pictureWidth) / 2 - area.left);
    const top = Math.round(box.top + (box.height - pictureHeight) / 2 - area.top);
    const right = Math.round(left + pictureWidth);
    const bottom = Math.round(top + pictureHeight);

    const place = `${area.width},${area.height},${left},${top},${right},${bottom}`;
    if (place !== placed) {
      placed = place;
      light.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ${left}px ${bottom}px, ${left}px ${top}px)`;
    }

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
  function show(video, gently) {
    draw(video);
    fading?.cancel();
    fading = null;
    if (gently) underContext.drawImage(over, 0, 0);
    overContext.filter = 'none';
    overContext.fillRect(0, 0, LIGHT.width, LIGHT.height);
    overContext.filter = `blur(${LIGHT.blur}px)`;
    overContext.drawImage(drawn, 0, 0);
    if (gently) fading = over.animate({ opacity: [0, 1] }, SAMPLE_MS * 0.9);
  }

  function tick() {
    const video = playerVideo();
    // It fades in, so it's on the page, unlit, one reading before it's lit.
    const onPage = light.isConnected;
    if (!onPage) document.body.append(light);
    if (!video) {
      light.classList.remove(LIT);
      // The next picture is another scene, or another channel.
      empty = true;
      return;
    }
    const first = empty;
    if (!read(video)) return;
    show(video, !first);
    light.classList.toggle(LIT, onPage);
  }

  // The player moves when the page scrolls or the window changes size, and the light has to move
  // with it sooner than the next reading.
  function follow(event) {
    if (moving || timer === null) return;
    if (event.type === 'scroll' && !event.target.querySelector?.(VIDEO)) return;
    moving = true;
    requestAnimationFrame(() => {
      moving = false;
      const video = timer !== null && !empty && playerVideo();
      if (video) show(video, false);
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
    empty = true;
    placed = '';
    light.classList.remove(LIT);
    light.remove();
  }

  onBodyReady(() => {
    build();
    sync();
    // page-sync.js keeps the theme and the settings on <html>.
    new MutationObserver(sync).observe(root, { attributeFilter: ['data-skek-theme', 'data-skek-on'] });
    lessMotion.addEventListener('change', sync);
    document.addEventListener('scroll', follow, { capture: true, passive: true });
    addEventListener('resize', follow);
  });
})();
