/* Animated interpretation of assets/brand-line.svg. No dependencies or network requests. */
(() => {
  'use strict';
  const canvas = document.querySelector('#brand-line');
  const ctx = canvas?.getContext('2d', { alpha: false });
  const slides = [...document.querySelectorAll('.slides > .slide')];
  if (!ctx || !slides.length) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const COUNT = 240;
  const random = (min, max) => min + Math.random() * (max - min);
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
  // Underdamped spring: the tip arrives late, overshoots, then rings down.
  function spring(time, zeta, omega) {
    if (time <= 0) return 0;
    const z = Math.min(.92, Math.max(.05, zeta));
    const wd = omega * Math.sqrt(1 - z * z);
    const decay = Math.exp(-z * omega * time);
    return 1 - decay * (Math.cos(wd * time) + (z * omega / wd) * Math.sin(wd * time));
  }
  function pixelNormal(list, i) {
    const a = list[Math.max(0, i - 1)];
    const b = list[Math.min(COUNT - 1, i + 1)];
    const dx = (b.x - a.x) * width;
    const dy = (b.y - a.y) * height;
    const len = Math.hypot(dx, dy) || 1;
    return { x: -dy / len, y: dx / len };
  }
  function offsetNormal(list, i) {
    const n = pixelNormal(list, i);
    const scale = Math.min(width, height);
    return { x: n.x * scale / width, y: n.y * scale / height };
  }
  const source = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  source.setAttribute('d', 'M2124.69 247.519C1914.69 45.2036 950.452 -65.3526 654.277 63.612C418.93 166.09 563.525 380.716 841.508 490.635C1543.12 768.063 2154.03 493.548 1283.2 247.519C412.368 1.48999 125.58 325.512 5.2023 423.957');
  const length = source.getTotalLength();
  const brand = Array.from({ length: COUNT }, (_, i) => {
    const p = source.getPointAtLength(length * i / (COUNT - 1));
    return { x: (p.x - 1065.5) / 2131, y: (p.y - 308) / 2131 };
  });
  let width = 1;
  let height = 1;
  let fields = [];
  let points = [];
  let transition = null;
  let rest = null;
  let hiddenAt = null;
  let frame = 0;
  let scrolling = false;
  let scrollTimer = 0;
  let lastScrollY = scrollY;
  let bag = [];
  let lastShape = 'brand';

  // Equal arc-length spacing keeps a long curl from collapsing into a few vertices.
  function resample(raw) {
    const distances = [0];
    for (let i = 1; i < raw.length; i++) {
      distances[i] = distances[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
    }
    let segment = 1;
    return Array.from({ length: COUNT }, (_, i) => {
      const distance = distances.at(-1) * i / (COUNT - 1);
      while (segment < raw.length - 1 && distances[segment] < distance) segment++;
      const t = (distance - distances[segment - 1]) / (distances[segment] - distances[segment - 1] || 1);
      return { x: mix(raw[segment - 1].x, raw[segment].x, t), y: mix(raw[segment - 1].y, raw[segment].y, t) };
    });
  }

  function curve(kind) {
    if (kind === 'brand') return brand;
    const turns = random(1.6, 3.3);
    const lobes = Math.floor(random(2, 5));
    const phase = random(-.22, .22);
    const raw = Array.from({ length: 900 }, (_, i) => {
      const t = i / 899;
      const a = TAU * t;
      if (kind === 'heart') return {
        x: 16 * Math.sin(a) ** 3 / 34,
        y: -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 34
      };
      if (kind === 'ouroboros') {
        const r = .43 + .025 * Math.sin(3 * a + phase) * Math.sin(a / 2) ** 2;
        return { x: r * Math.cos(a), y: r * Math.sin(a) };
      }
      if (kind === 'spiral') {
        const r = mix(.045, .48, t);
        return { x: r * Math.cos(a * turns), y: r * Math.sin(a * turns) };
      }
      if (kind === 'infinity') return { x: .5 * Math.cos(a), y: .26 * Math.sin(2 * a) };
      if (kind === 'lash') {
        const curl = Math.max(0, (t - .46) / .54);
        const radius = .24 * curl * (1.08 - .78 * curl);
        const turns = 2.2;
        return {
          x: mix(-.62, .3, t ** .82) + radius * Math.cos(TAU * turns * curl),
          y: .07 * Math.sin(t * Math.PI) + radius * .9 * Math.sin(TAU * turns * curl)
        };
      }
      if (kind === 'wave') {
        const env = Math.sin(Math.PI * t) ** .7;
        return {
          x: mix(-.58, .58, t),
          y: env * mix(.04, .36, t ** 1.2) * Math.sin(TAU * mix(.7, 5.4, t ** 1.4))
        };
      }
      if (kind === 'ribbon') return {
        x: mix(-.56, .56, t),
        y: .2 * Math.sin(a) + (.045 + .11 * t) * Math.sin(a * 5.5 + phase)
      };
      if (kind === 'lissajous') return {
        x: .48 * Math.sin((lobes - 1) * a + phase),
        y: .32 * Math.sin(lobes * a)
      };
      if (kind === 'lasso') {
        if (t < .64) {
          const spin = t / .64 * TAU;
          return { x: -.06 + .22 * Math.cos(spin), y: .16 * Math.sin(spin) };
        }
        const tail = (t - .64) / .36;
        return { x: mix(.16, .58, tail), y: mix(0, .24, tail ** 1.15) };
      }
      return { x: mix(-.55, .55, t) + .2 * Math.sin(a * lobes), y: .24 * Math.cos(a * lobes) + .07 * Math.sin(a) };
    });
    return resample(raw);
  }

  function chooseShape() {
    if (!bag.length) bag = ['brand', 'heart', 'ouroboros', 'spiral', 'curls', 'infinity', 'lash', 'wave', 'ribbon', 'lissajous', 'lasso'];
    const options = bag.filter(kind => kind !== lastShape);
    const kind = options[Math.floor(Math.random() * options.length)] || bag[0];
    bag.splice(bag.indexOf(kind), 1);
    lastShape = kind;
    return kind;
  }

  function pose(kind, initial = false) {
    const size = kind === 'brand' ? width * (initial ? 1.2 : random(.85, 1.3)) : Math.min(width, height) * random(.72, 1.14);
    const angle = initial ? -.15 : random(-Math.PI, Math.PI) * (kind === 'heart' ? .12 : 1);
    const cx = initial ? .62 : random(.25, .85);
    const cy = initial ? .65 : random(.28, .78);
    return curve(kind).map(p => ({
      x: cx + (p.x * Math.cos(angle) - p.y * Math.sin(angle)) * size / width,
      y: cy + (p.x * Math.sin(angle) + p.y * Math.cos(angle)) * size / height
    }));
  }

  function normalize(list) {
    const x = Math.floor(list.reduce((sum, p) => sum + p.x, 0) / COUNT);
    const y = Math.floor(list.reduce((sum, p) => sum + p.y, 0) / COUNT);
    return list.map(p => ({ x: p.x - x, y: p.y - y }));
  }

  function livelyShape(kind) {
    return kind === 'lash' || kind === 'wave' || kind === 'ribbon' || kind === 'lasso' || kind === 'lissajous';
  }

  function settle(now, impulse = 0) {
    rest = { points, start: now, impulse };
  }

  function sample(now) {
    if (!transition) {
      if (!rest || motion.matches) return;
      const elapsed = Math.max(0, now - rest.start);
      const lively = livelyShape(lastShape);
      const phase = (elapsed / (lastShape === 'heart' ? 4800 : lively ? 3400 : 7500)) % 1;
      const fade = ease(Math.min(1, elapsed / 1800));
      // Under 1% expansion: a soft double pulse for the heart, slow breathing elsewhere.
      const pulse = (.5 + .5 * Math.cos(TAU * (phase - .24))) ** 24
        + .45 * (.5 + .5 * Math.cos(TAU * (phase - .46))) ** 36;
      const expansion = fade * (lastShape === 'heart'
        ? .009 * pulse
        : .008 * (.5 - .5 * Math.cos(TAU * phase)));
      const cx = rest.points.reduce((sum, p) => sum + p.x, 0) / COUNT;
      const cy = rest.points.reduce((sum, p) => sum + p.y, 0) / COUNT;
      const amp = lively ? .014 : lastShape === 'heart' ? .0045 : .007;
      const waves = lively ? 2.6 : 1.35;
      const kick = rest.impulse * Math.exp(-elapsed / 420);
      points = rest.points.map((p, i) => {
        const u = i / (COUNT - 1);
        const n = offsetNormal(rest.points, i);
        const travel = Math.sin(u * TAU * waves - phase * TAU * (lively ? 1.7 : .75));
        const sway = travel * amp * (.2 + .8 * u * u);
        const flick = Math.sin(elapsed / 150 - u * 8) * kick * u ** 3;
        return {
          x: cx + (p.x - cx) * (1 + expansion) + n.x * (sway + flick),
          y: cy + (p.y - cy) * (1 + expansion) + n.y * (sway + flick)
        };
      });
      return;
    }
    const t = Math.min(1, (now - transition.start) / transition.duration);
    const mode = transition.mode;
    points = transition.from.map((from, i) => {
      const to = transition.to[i];
      const u = i / (COUNT - 1);
      if (mode === 'whip') {
        const delay = u ** 1.15 * .55;
        const local = clamp((t - delay) / (1 - delay), 0, 1);
        const time = local * mix(5.5, 9.5, u * u);
        const zeta = mix(.78, .16, u ** 1.6);
        const omega = mix(2.4, 4.2, u);
        const along = spring(time, zeta, omega);
        const over = clamp(along - 1, -.35, .7);
        const progress = along > 1 ? 1 + over : along;
        const front = t / .62;
        const sigma = mix(.11, .032, u * u);
        const delta = (front - u) / sigma;
        const crack = Math.exp(-.5 * delta * delta) * transition.crack * (.15 + .85 * u * u);
        const n = offsetNormal(transition.to, i);
        return {
          x: mix(from.x, to.x, progress) + n.x * transition.side * crack,
          y: mix(from.y, to.y, progress) + n.y * transition.side * crack
        };
      }
      const progress = ease(t);
      if (mode === 'ripple') {
        const wobble = Math.sin(u * TAU * 2.5 - t * TAU * 2.2) * Math.sin(Math.PI * t);
        const n = offsetNormal(transition.to, i);
        const amp = transition.bend * (.35 + u);
        return {
          x: mix(from.x, to.x, progress) + n.x * wobble * amp,
          y: mix(from.y, to.y, progress) + n.y * wobble * amp
        };
      }
      const bend = Math.sin(Math.PI * t) * transition.bend;
      return {
        x: mix(from.x, to.x, progress) + Math.sin(u * TAU + t * TAU) * bend * height / width,
        y: mix(from.y, to.y, progress) + Math.cos(u * TAU + t * TAU) * bend
      };
    });
    if (t === 1) {
      points = normalize(transition.to);
      const impulse = mode === 'whip' ? transition.impulse : 0;
      transition = null;
      settle(now, impulse);
      canvas.dataset.moving = 'false';
    }
  }

  function move() {
    const now = performance.now();
    sample(now);
    rest = null;
    points = normalize(points);
    const kind = chooseShape();
    const to = pose(kind);
    const wrap = Math.random() < .38;
    const axis = Math.random() < .5 ? 'x' : 'y';
    const direction = Math.random() < .5 ? -1 : 1;
    if (wrap) to.forEach(p => { p[axis] += direction; });
    let mode = 'morph';
    if (!motion.matches) {
      const roll = Math.random();
      if (!wrap) mode = roll < .62 ? 'whip' : roll < .88 ? 'ripple' : 'morph';
      else mode = roll < .55 ? 'ripple' : 'morph';
    }
    const duration = mode === 'whip' ? random(1200, 1900) : mode === 'ripple' ? random(1600, 2500) : random(2200, 3400);
    canvas.dataset.shape = kind;
    canvas.dataset.route = wrap ? `wrap-${axis}` : mode;
    if (motion.matches) {
      points = normalize(to);
      transition = null;
      canvas.dataset.moving = 'false';
    } else {
      transition = {
        from: points,
        to,
        start: now,
        duration,
        mode,
        bend: mode === 'ripple' ? random(.04, .09) : random(.012, .04),
        crack: random(.05, .11),
        side: Math.random() < .5 ? -1 : 1,
        impulse: random(.04, .09)
      };
      canvas.dataset.moving = 'true';
    }
    requestDraw();
  }

  function draw() {
    ctx.globalAlpha = 1;
    ctx.fillStyle = fields[0].color;
    ctx.fillRect(0, 0, width, height);
    // Move the original theme fields with native scrolling, behind the fixed strand.
    for (const field of fields) {
      const top = field.top - scrollY;
      if (top < height && top + field.height > 0) {
        ctx.fillStyle = field.color;
        ctx.fillRect(0, Math.floor(top), width, Math.ceil(field.height) + 1);
      }
    }
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    ctx.lineWidth = Math.max(3, Math.min(13, width * 16.4333 / 2131));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = .48;
    // Tile whole paths, never modulo individual vertices: no line across a seam.
    const pad = ctx.lineWidth / Math.min(width, height);
    for (let x = Math.ceil(-maxX - pad); x <= Math.floor(1 - minX + pad); x++) {
      for (let y = Math.ceil(-maxY - pad); y <= Math.floor(1 - minY + pad); y++) {
        const gradient = ctx.createLinearGradient(
          (minX + x) * width, (maxY + y) * height,
          (maxX + x) * width, (minY + y) * height
        );
        gradient.addColorStop(.128422, '#FF0066');
        gradient.addColorStop(.478017, '#C19BE2');
        gradient.addColorStop(.940358, '#00ADEE');
        ctx.strokeStyle = gradient;
        ctx.beginPath();
        points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo']((p.x + x) * width, (p.y + y) * height));
        ctx.stroke();
      }
    }
  }

  function tick(now) {
    frame = 0;
    sample(now);
    draw();
    if (transition || (rest && !motion.matches)) requestDraw();
  }

  function requestDraw() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function resize() {
    const previousWidth = width;
    const previousHeight = height;
    width = innerWidth;
    height = innerHeight;
    // Preserve the shape's proportions when rotating a phone or entering fullscreen.
    const scale = Math.min(width, height) / Math.min(previousWidth, previousHeight);
    function reproject(list) {
      const cx = list.reduce((sum, p) => sum + p.x, 0) / COUNT;
      const cy = list.reduce((sum, p) => sum + p.y, 0) / COUNT;
      return list.map(p => ({
        x: cx + (p.x - cx) * previousWidth * scale / width,
        y: cy + (p.y - cy) * previousHeight * scale / height
      }));
    }
    if (points.length) points = reproject(points);
    if (rest) rest.points = reproject(rest.points);
    if (transition) {
      transition.from = reproject(transition.from);
      transition.to = reproject(transition.to);
    }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fields = slides.map(slide => {
      const rect = slide.getBoundingClientRect();
      return { top: rect.top + scrollY, height: rect.height, color: getComputedStyle(slide).getPropertyValue('--bg').trim() };
    });
    // CSS custom properties can contain var(); computed background resolves the palette.
    for (let i = 0; i < fields.length; i++) {
      const style = getComputedStyle(slides[i]);
      const variable = fields[i].color.match(/^var\((--[\w-]+)\)$/)?.[1];
      if (variable) fields[i].color = style.getPropertyValue(variable).trim();
    }
    if (!points.length) points = pose('brand', true);
    requestDraw();
  }

  function beginScroll() {
    scrolling = true;
    clearTimeout(scrollTimer);
    // Fallback for browsers without scrollend; refreshed by every actual scroll event.
    scrollTimer = setTimeout(endScroll, 180);
  }
  function endScroll() {
    scrolling = false;
    clearTimeout(scrollTimer);
  }
  document.addEventListener('slide:move', () => { move(); beginScroll(); });
  addEventListener('scroll', () => {
    if (Math.abs(scrollY - lastScrollY) < .5) return;
    lastScrollY = scrollY;
    if (!scrolling) move();
    beginScroll();
    requestDraw();
  }, { passive: true });
  addEventListener('scrollend', endScroll);
  addEventListener('resize', resize);
  motion.addEventListener('change', () => {
    if (motion.matches && transition) {
      points = normalize(transition.to);
      transition = null;
      canvas.dataset.moving = 'false';
    }
    // Freeze the visible geometry on reduced motion; resume gently when re-enabled.
    rest = null;
    if (!motion.matches) settle(performance.now());
    requestDraw();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = performance.now();
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      const pause = hiddenAt === null ? 0 : performance.now() - hiddenAt;
      if (rest) rest.start += pause;
      if (transition) transition.start += pause;
      hiddenAt = null;
      requestDraw();
    }
  });
  canvas.dataset.shape = 'brand';
  canvas.dataset.moving = 'false';
  resize();
  settle(performance.now());
  draw();
  document.body.classList.add('has-brand-line');
})();
