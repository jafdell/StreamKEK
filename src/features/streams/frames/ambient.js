// Runs in a site's player frame, for the Ambient theme, which lights the Twitch page with the
// stream's colors. That page can't read a picture in another site's frame, so this reads it when
// features/themes/twitch-ambient.js asks, and answers with the picture, very small, its real size,
// and where it is in this frame. It does nothing until asked.
(() => {
  'use strict';

  const twitch = location.ancestorOrigins[0];
  if (!twitch?.endsWith('.twitch.tv')) return;

  // All the page gets of the picture: enough for its colors, and nothing you could watch.
  const WIDTH = 32;
  const HEIGHT = 18;

  let context = null;

  // The stream: the biggest video with a picture. A player can keep a second, empty one.
  function mainVideo() {
    let best = null;
    let bestArea = 0;
    for (const video of document.querySelectorAll('video')) {
      if (video.readyState < 2 || !video.videoWidth) continue;
      const { width, height } = video.getBoundingClientRect();
      if (width * height > bestArea) {
        best = video;
        bestArea = width * height;
      }
    }
    return best;
  }

  addEventListener('message', (event) => {
    if (event.source !== parent || event.origin !== twitch || event.data?.skekAmbient !== 'read') return;
    const video = mainVideo();
    if (!video) return;
    if (!context) {
      const canvas = document.createElement('canvas');
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      context = canvas.getContext('2d', { willReadFrequently: true });
    }
    let pixels;
    try {
      context.drawImage(video, 0, 0, WIDTH, HEIGHT);
      pixels = context.getImageData(0, 0, WIDTH, HEIGHT);
    } catch {
      // A picture the browser won't hand over. No answer, so the page shows no light. Nothing
      // drawn on that canvas can be read after it, so the next picture gets a new one.
      context = null;
      return;
    }
    const { left, top, width, height } = video.getBoundingClientRect();
    parent.postMessage(
      {
        skekFrame: 'ambient',
        picture: {
          pixels: { width: WIDTH, height: HEIGHT, data: pixels.data },
          width: video.videoWidth,
          height: video.videoHeight,
          box: { left, top, width, height },
        },
      },
      twitch,
    );
  });
})();
