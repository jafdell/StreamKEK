// The home page's script, for what CSS alone can't work: picking a theme, the Theme animations
// switch, the Ambient theme's light in the first drawing, the slider and buttons on floating chat
// and dragging its window, the emote picker, and chat that keeps moving. The page reads the same
// without it.
(() => {
  'use strict';

  const root = document.documentElement;
  const browserColor = document.querySelector('meta[name="theme-color"]');
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function span(className) {
    return Object.assign(document.createElement('span'), { className });
  }

  // Names the theme on <html>, as the extension does on its own pages, and palettes.css, a copy of
  // src/features/themes/palettes.css, gives the page that theme's colors. `base` is whether it's
  // a dark or a light one.
  function apply(theme, base) {
    root.dataset.skekTheme = theme;
    root.dataset.skekThemeBase = base;
    // The color a phone's browser gives its own bars.
    if (browserColor) browserColor.content = getComputedStyle(root).getPropertyValue('--skek-t-bg').trim();
  }

  // The themes are radio buttons drawn as small pictures, as in the settings window. They're off
  // in the page until they can work, and none is picked: the page starts in Twitch's own Dark.
  function followThemes(picker) {
    for (const radio of picker.querySelectorAll('input')) {
      radio.checked = radio.value === root.dataset.skekTheme;
      radio.addEventListener('change', () => apply(radio.value, radio.dataset.base));
      radio.disabled = false;
    }
  }

  // The Theme animations switch says on <html> whether the seasons and specials move, where the
  // extension says which of its settings are on, and effects.css looks there. Its row is hidden
  // until it can work.
  function followSwitch(toggle) {
    const say = () => root.setAttribute('data-skek-on', toggle.checked ? 'themeAnimations' : '');
    toggle.addEventListener('change', say);
    say();
    toggle.closest('[hidden]')?.removeAttribute('hidden');
  }

  // The slider on floating chat's bar fades the window's background, as the one in the extension
  // does. A browser can bring back where it was left, so the drawing is set from it right away.
  // It's off in the page until it can work.
  function followSlider(slider) {
    const shot = slider.closest('.shot');
    const fade = () => shot.style.setProperty('--skek-float-opacity', String(slider.value / 100));
    slider.addEventListener('input', fade);
    fade();
    slider.disabled = false;
  }

  // The two buttons on floating chat's bar, as in the extension: one lines the messages up on the
  // right or back on the left, and the other puts the background behind each message only.
  // They're off in the page until they can work.
  function followFloatButtons(align, messages) {
    const shot = align.closest('.shot');
    const icon = align.querySelector('use');
    align.addEventListener('click', () => {
      const right = shot.dataset.floatAlign !== 'right';
      shot.dataset.floatAlign = right ? 'right' : 'left';
      icon.setAttribute('href', right ? '#i-align-right' : '#i-align-left');
      align.title = align.ariaLabel = right ? 'Line messages up on the left' : 'Line messages up on the right';
    });
    messages.addEventListener('click', () => {
      messages.ariaPressed = String(shot.toggleAttribute('data-float-messages'));
    });
    align.disabled = false;
    messages.disabled = false;
  }

  // The floating chat window moves when dragged by its bar, and stays inside its stream. A window
  // that changes size puts it back where it started, since its place may no longer be inside.
  function makeDraggable(floating) {
    const bar = floating.querySelector('.skek-float__bar');
    let grip = null;
    bar.addEventListener('pointerdown', (event) => {
      if (event.target.closest('input, button')) return;
      grip = { x: event.clientX - floating.offsetLeft, y: event.clientY - floating.offsetTop };
      bar.setPointerCapture(event.pointerId);
    });
    bar.addEventListener('pointermove', (event) => {
      if (!grip) return;
      const area = floating.offsetParent;
      const left = Math.min(Math.max(event.clientX - grip.x, 0), area.clientWidth - floating.offsetWidth);
      const top = Math.min(Math.max(event.clientY - grip.y, 0), area.clientHeight - floating.offsetHeight);
      floating.style.left = `${left}px`;
      floating.style.top = `${top}px`;
    });
    const drop = () => { grip = null; };
    bar.addEventListener('pointerup', drop);
    bar.addEventListener('pointercancel', drop);
    // Only a change of width: a phone's window gets taller and shorter as its address bar goes.
    let width = innerWidth;
    addEventListener('resize', () => {
      if (innerWidth === width) return;
      width = innerWidth;
      floating.style.removeProperty('left');
      floating.style.removeProperty('top');
    });
  }

  // The empty chat box shows the name of the emote chat used last, as it does with the extension:
  // the one in the newest message that has any.
  function showLatestEmote(chat) {
    const box = chat.closest('.twchat')?.querySelector('[data-latest-emote]');
    const names = chat.querySelectorAll('.emote-name');
    if (box && names.length) box.textContent = names[names.length - 1].textContent;
  }

  // An emote in the picker is sent to the chat beside it. The buttons are off in the page until
  // they can work.
  function followEmotes(picker, lines) {
    for (const button of picker.querySelectorAll('button')) {
      button.disabled = false;
      button.addEventListener('click', () => {
        const line = document.createElement('p');
        line.className = 'twchat__line';
        line.dataset.own = '';
        const name = document.createElement('b');
        name.className = 'twchat__name--you';
        name.textContent = 'you';
        const emote = button.querySelector('img').cloneNode();
        emote.alt = '';
        const word = span('emote-name');
        word.textContent = button.dataset.name;
        line.append(name, ': ', emote, word);
        lines.append(line);
        showLatestEmote(lines);
      });
    }
  }

  // A chat taller than its messages gets them again above, as older ones, so it's full. Not the
  // ones a switch has hidden, or the visitor's own.
  function fill(chat) {
    const shown = [...chat.children].filter((message) => message.offsetHeight && !('own' in message.dataset));
    if (!shown.length) return;
    let height = [...chat.children].reduce((sum, message) => sum + message.offsetHeight, 0);
    for (let i = shown.length - 1, added = 0; height < chat.clientHeight && added < 80; i = (i || shown.length) - 1, added += 1) {
      chat.prepend(shown[i].cloneNode(true));
      height += shown[i].offsetHeight;
    }
  }

  // The chats in the drawings keep moving: each one's oldest message comes back as its newest,
  // except the visitor's own, which goes. Only the ones on screen, and not for someone who asked
  // for less motion.
  function runChats(chats) {
    const onScreen = new Set();
    const watcher = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) {
          onScreen.delete(target);
          continue;
        }
        onScreen.add(target);
        fill(target);
      }
    });
    for (const chat of chats) watcher.observe(chat);
    // A wider window makes some of them taller, a switch can take messages away, and another
    // number of streams changes their chat's height, over a moment.
    const refill = () => onScreen.forEach(fill);
    addEventListener('resize', refill);
    document.addEventListener('change', () => {
      refill();
      setTimeout(refill, 300);
    });
    setInterval(() => {
      if (lessMotion.matches || document.hidden) return;
      for (const chat of onScreen) {
        const oldest = chat.firstElementChild;
        if (!oldest || Math.random() > 0.65) continue;
        if ('own' in oldest.dataset) oldest.remove();
        else chat.append(oldest);
        showLatestEmote(chat);
      }
    }, 1300);
  }

  // The numbers of the Ambient theme's light, from src/features/themes/twitch-ambient.js. Its
  // light there is 96 points wide over the whole window, about 20 pixels each on a common screen.
  // A drawing is smaller than a window, so its light gets as many points as keeps them that size,
  // or it would be sharper here than it is on Twitch.
  const AMBIENT = {
    frame: { width: 32, height: 18, edgeX: 3, edgeY: 2 },
    pointPx: 20,
    blur: 1.5,
    opacity: 0.4,
    far: 0.3,
    falloffPx: 480,
    lift: 0.45,
    black: 0.03,
    saturation: 1.5,
  };

  function canvas({ width, height }) {
    const node = document.createElement('canvas');
    node.width = width;
    node.height = height;
    return [node, node.getContext('2d')];
  }

  // A stream's picture, very small, with each point brightened by its own amount and its colors
  // made stronger.
  function lifted(picture) {
    const { width, height } = AMBIENT.frame;
    const [node, context] = canvas(AMBIENT.frame);
    context.drawImage(picture, 0, 0, width, height);
    const small = context.getImageData(0, 0, width, height);
    const { data } = small;
    for (let i = 0; i < data.length; i += 4) {
      const brightness = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
      const gain = brightness < AMBIENT.black ? 0 : brightness ** AMBIENT.lift / brightness;
      const red = data[i] * gain;
      const green = data[i + 1] * gain;
      const blue = data[i + 2] * gain;
      const grey = (red + green + blue) / 3;
      data[i] = grey + (red - grey) * AMBIENT.saturation;
      data[i + 1] = grey + (green - grey) * AMBIENT.saturation;
      data[i + 2] = grey + (blue - grey) * AMBIENT.saturation;
    }
    context.putImageData(small, 0, 0);
    return node;
  }

  // The light for an area with the picture at `box` in it: the small picture where the picture
  // is, its edges and corners stretched out to the area's, darker far from the picture, and all
  // of it dim on black.
  function lightAround(small, box, area) {
    const light = {
      width: Math.max(8, Math.round(area.width / AMBIENT.pointPx)),
      height: Math.max(8, Math.round(area.height / AMBIENT.pointPx)),
    };
    const [drawn, context] = canvas(light);
    const scaleX = light.width / area.width;
    const scaleY = light.height / area.height;
    const x = (box.left - area.left) * scaleX;
    const y = (box.top - area.top) * scaleY;
    const x2 = x + box.width * scaleX;
    const y2 = y + box.height * scaleY;
    const { width, height, edgeX, edgeY } = AMBIENT.frame;
    const columns = [[0, edgeX, 0, x], [0, width, x, x2 - x], [width - edgeX, edgeX, x2, light.width - x2]];
    const rows = [[0, edgeY, 0, y], [0, height, y, y2 - y], [height - edgeY, edgeY, y2, light.height - y2]];
    for (const [sourceX, sourceWidth, toX, toWidth] of columns) {
      for (const [sourceY, sourceHeight, toY, toHeight] of rows) {
        if (toWidth <= 0 || toHeight <= 0) continue;
        context.drawImage(small, sourceX, sourceY, sourceWidth, sourceHeight, toX, toY, toWidth, toHeight);
      }
    }
    const dim = (fromX, fromY, toX, toY, atX, atY, atWidth, atHeight) => {
      if (atWidth <= 0 || atHeight <= 0) return;
      const gradient = context.createLinearGradient(fromX, fromY, toX, toY);
      gradient.addColorStop(0, 'rgb(0 0 0 / 0)');
      gradient.addColorStop(1, `rgb(0 0 0 / ${1 - AMBIENT.far})`);
      context.fillStyle = gradient;
      context.fillRect(atX, atY, atWidth, atHeight);
    };
    const farX = AMBIENT.falloffPx * scaleX;
    const farY = AMBIENT.falloffPx * scaleY;
    dim(x, 0, x - farX, 0, 0, 0, x, light.height);
    dim(x2, 0, x2 + farX, 0, x2, 0, light.width - x2, light.height);
    dim(0, y, 0, y - farY, x, 0, x2 - x, y);
    dim(0, y2, 0, y2 + farY, x, y2, x2 - x, light.height - y2);

    const [shown, shownContext] = canvas(light);
    shownContext.fillRect(0, 0, light.width, light.height);
    shownContext.globalAlpha = AMBIENT.opacity;
    shownContext.filter = `blur(${AMBIENT.blur}px)`;
    shownContext.drawImage(drawn, 0, 0);
    return shown;
  }

  // The Ambient theme's light in the first drawing. The extension draws it from the stream four
  // times a second, and here it's drawn from the stream's picture whenever that, the theme or the
  // drawing's size changes. It goes behind the drawing's panels, and styles.css makes those
  // see-through while the drawing says it's lit, as twitch-ambient.css does on Twitch. Only as in
  // the extension: with it on, in that theme, with Theme animations on, and not for someone who
  // asked for less motion.
  function followLight(frame, power) {
    const holder = Object.assign(document.createElement('div'), { className: 'frame__light' });
    frame.prepend(holder);
    const wanted = () => power.checked
      && root.dataset.skekTheme === 'ambient'
      && root.matches("[data-skek-on~='themeAnimations']")
      && !lessMotion.matches;

    // `gently` fades the new light in over the one before, for another stream.
    function sync(gently) {
      const picture = wanted() && [...frame.querySelectorAll('.pic')].find((pic) => pic.offsetWidth);
      if (!picture) {
        frame.removeAttribute('data-lit');
        return;
      }
      if (!picture.complete || !picture.naturalWidth) {
        picture.addEventListener('load', () => sync(gently), { once: true });
        return;
      }
      let light;
      try {
        light = lightAround(lifted(picture), picture.getBoundingClientRect(), holder.getBoundingClientRect());
      } catch {
        // A browser that won't hand over the picture's colors gets the theme without its light.
        frame.removeAttribute('data-lit');
        return;
      }
      const before = [...holder.children];
      const clear = () => before.forEach((old) => old.remove());
      holder.append(light);
      if (gently && before.length && frame.hasAttribute('data-lit')) {
        light.animate({ opacity: [0, 1] }, 500).finished.then(clear, clear);
      } else {
        clear();
      }
      frame.setAttribute('data-lit', '');
    }

    // The theme, its switch, the extension's switch and the channels are all inputs, and the
    // ones that name the theme on <html> have done that by the time this hears of it.
    document.addEventListener('change', () => sync(true));
    lessMotion.addEventListener('change', () => sync(false));
    // Also draws the first one, when the page opens in the theme.
    new ResizeObserver(() => sync(false)).observe(frame);
  }

  // Switching the extension off in the first drawing shows a Twitch channel, so that one is picked
  // there too. Switched back on, it's the same stream and chat, to compare.
  const power = document.getElementById('skek-on');
  const twitch = document.getElementById('watch-chess');
  if (power && twitch) {
    power.addEventListener('change', () => {
      if (!power.checked) twitch.checked = true;
    });
  }

  const themes = document.getElementById('themes-picker');
  if (themes) followThemes(themes);
  const animations = document.getElementById('theme-animations');
  if (animations) followSwitch(animations);
  const slider = document.getElementById('float-opacity');
  if (slider) followSlider(slider);
  const floatAlign = document.getElementById('float-align');
  const floatMessages = document.getElementById('float-messages');
  if (floatAlign && floatMessages) followFloatButtons(floatAlign, floatMessages);
  const floating = document.getElementById('float-window');
  if (floating) makeDraggable(floating);
  const firstDrawing = document.querySelector('.frame');
  if (firstDrawing && power) followLight(firstDrawing, power);
  const emotes = document.querySelector('.skek-picker');
  const lines = document.getElementById('lab-lines');
  if (emotes && lines) followEmotes(emotes, lines);
  runChats(document.querySelectorAll('[data-live-chat]'));
})();
