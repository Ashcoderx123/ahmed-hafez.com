(function () {
  var canvas = document.getElementById('lunar');
  if (!canvas || !canvas.getContext) return;

  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var coarseQuery = window.matchMedia('(pointer: coarse), (max-width: 800px)');
  var reduce = reduceQuery.matches;
  var coarse = coarseQuery.matches;

  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  var dpr = 1;
  var w = 0;
  var h = 0;
  var stars = [];
  var moon = null;
  var photoBox = null;
  var scrollP = 0;
  var ambient = 0;
  var lastDraw = 0;
  var active = false;
  var raf = 0;
  var pointer = { x: 0.62, y: 0.38, tx: 0.62, ty: 0.38, seen: false };

  function rnd(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function buildMoon(size) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var cx = size / 2;
    var cy = size / 2;
    var r = size * 0.46;
    var rand = rnd(0x51a7);

    g.clearRect(0, 0, size, size);
    g.save();
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.clip();

    var base = g.createRadialGradient(cx - r * 0.28, cy - r * 0.32, r * 0.08, cx + r * 0.05, cy + r * 0.08, r * 1.05);
    base.addColorStop(0, '#fbfbfc');
    base.addColorStop(0.28, '#e7e7eb');
    base.addColorStop(0.55, '#c9c9d0');
    base.addColorStop(0.8, '#9d9da6');
    base.addColorStop(1, '#6d6d76');
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);

    var maria = [
      [-0.16, 0.02, 0.46, 0.38, 0.5],
      [0.2, 0.22, 0.34, 0.28, 0.42],
      [-0.32, 0.28, 0.22, 0.18, 0.36],
      [0.02, -0.3, 0.24, 0.16, 0.3],
      [0.28, -0.12, 0.16, 0.12, 0.28],
      [-0.08, 0.34, 0.2, 0.14, 0.26]
    ];
    for (var m = 0; m < maria.length; m++) {
      var mare = maria[m];
      var mx = cx + mare[0] * r;
      var my = cy + mare[1] * r;
      var rx = mare[2] * r;
      var ry = mare[3] * r;
      var shade = g.createRadialGradient(mx, my, rx * 0.1, mx, my, rx);
      shade.addColorStop(0, 'rgba(55,55,62,' + mare[4] + ')');
      shade.addColorStop(0.7, 'rgba(70,70,78,' + (mare[4] * 0.45) + ')');
      shade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = shade;
      g.beginPath();
      g.ellipse(mx, my, rx, ry, mare[0] * 0.6, 0, Math.PI * 2);
      g.fill();
    }

    function crater(x, y, cr) {
      var floor = g.createRadialGradient(x + cr * 0.18, y + cr * 0.2, cr * 0.05, x, y, cr * 0.92);
      floor.addColorStop(0, 'rgba(48,48,54,0.72)');
      floor.addColorStop(0.55, 'rgba(92,92,100,0.28)');
      floor.addColorStop(0.78, 'rgba(210,210,216,0.18)');
      floor.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = floor;
      g.beginPath();
      g.arc(x, y, cr, 0, Math.PI * 2);
      g.fill();

      g.beginPath();
      g.strokeStyle = 'rgba(255,255,255,0.55)';
      g.lineWidth = Math.max(0.8, cr * 0.09);
      g.arc(x - cr * 0.04, y - cr * 0.04, cr * 0.86, Math.PI * 0.95, Math.PI * 1.72);
      g.stroke();

      g.beginPath();
      g.strokeStyle = 'rgba(20,20,24,0.45)';
      g.lineWidth = Math.max(0.6, cr * 0.07);
      g.arc(x, y, cr * 0.72, -0.15, Math.PI * 0.62);
      g.stroke();
    }

    var big = [
      [-0.22, -0.18, 0.075],
      [0.3, -0.2, 0.05],
      [-0.38, 0.08, 0.04],
      [0.12, 0.32, 0.055],
      [0.34, 0.08, 0.034],
      [-0.08, -0.38, 0.03]
    ];
    for (var b = 0; b < big.length; b++) crater(cx + big[b][0] * r, cy + big[b][1] * r, big[b][2] * r);

    for (var k = 0; k < (coarse ? 54 : 86); k++) {
      var ang = rand() * Math.PI * 2;
      var dist = Math.sqrt(rand()) * r * 0.9;
      var cr = r * (k < 10 ? 0.02 + rand() * 0.028 : 0.006 + rand() * 0.016);
      crater(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, cr);
    }

    var limb = g.createRadialGradient(cx, cy, r * 0.62, cx, cy, r);
    limb.addColorStop(0, 'rgba(0,0,0,0)');
    limb.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = limb;
    g.fillRect(0, 0, size, size);
    g.restore();

    var img = g.getImageData(0, 0, size, size);
    var data = img.data;
    var noise = rnd(99);
    for (var p = 0; p < data.length; p += 4) {
      if (data[p + 3] < 8) continue;
      var n = (noise() - 0.5) * 14;
      data[p] = clamp(data[p] + n, 0, 255);
      data[p + 1] = clamp(data[p + 1] + n, 0, 255);
      data[p + 2] = clamp(data[p + 2] + n, 0, 255);
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function buildStars() {
    var rand = rnd(2026);
    var area = w * h;
    var count = Math.round(area / (coarse ? 14000 : 11000));
    count = clamp(count, coarse ? 36 : 60, coarse ? 90 : 160);
    var list = [];
    for (var i = 0; i < count; i++) {
      list.push({
        x: rand(),
        y: rand(),
        r: rand() < 0.07 ? 1.15 + rand() * 0.7 : 0.35 + rand() * 0.65,
        a: 0.12 + rand() * (rand() < 0.08 ? 0.55 : 0.28),
        tw: rand() * Math.PI * 2,
        sp: 0.35 + rand() * 1.1
      });
    }
    stars = list;
  }

  function measurePhoto() {
    var photo = document.querySelector('.hero-photo');
    if (!photo) {
      photoBox = null;
      return;
    }
    var rect = photo.getBoundingClientRect();
    photoBox = {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      r: rect.width / 2,
      top: rect.top,
      bottom: rect.bottom
    };
  }

  function resize() {
    coarse = coarseQuery.matches;
    dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!moon) moon = buildMoon(coarse ? 480 : 640);
    buildStars();
    measurePhoto();
    readScroll();
  }

  function readScroll() {
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollP = clamp(window.scrollY / max, 0, 1);
    measurePhoto();
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var breathe = reduce ? 0 : Math.sin(ambient);
    var phase = clamp((pointer.x - 0.62) * 0.72 + (scrollP - 0.15) * 0.62 + breathe * (coarse ? 0.14 : 0.055), -0.68, 0.68);
    var driftX = reduce ? 0 : (pointer.x - 0.62) * (coarse ? 10 : 22) + breathe * (coarse ? 5 : 2);
    var driftY = reduce ? 0 : (pointer.y - 0.38) * (coarse ? 8 : 16);

    var ease = scrollP * scrollP * (3 - 2 * scrollP);
    var arc = reduce ? 0 : Math.sin(scrollP * Math.PI) * (coarse ? 18 : 28);
    var radius = clamp(Math.min(w, h) * (coarse ? 0.2 : 0.23), 88, coarse ? 140 : 210);
    var startX = w + (coarse ? 28 : 64);
    var startY = coarse ? h * -0.02 : h * 0.02;
    var endX = w * (coarse ? 0.08 : 0.1);
    var endY = h * 0.74;
    var mx = startX + (endX - startX) * ease + driftX;
    var my = startY + (endY - startY) * ease + arc + driftY;
    if (photoBox && photoBox.bottom > -80 && photoBox.top < h + 80) {
      var dx = mx - photoBox.cx;
      var dy = my - photoBox.cy;
      var dist = Math.hypot(dx, dy) || 1;
      var minDist = photoBox.r + radius + 72;
      if (dist < minDist) {
        mx = photoBox.cx + (dx / dist) * minDist;
        my = photoBox.cy + (dy / dist) * minDist;
      }
    }

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = reduce || coarse ? 1 : 0.62 + 0.38 * Math.sin(now * 0.001 * s.sp + s.tw);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = '#f4f4f5';
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.globalAlpha = coarse ? 0.32 : 0.38;
    var glowR = radius * 1.16;
    var glow = ctx.createRadialGradient(mx, my, radius * 0.86, mx, my, glowR);
    glow.addColorStop(0, 'rgba(228,228,231,0.22)');
    glow.addColorStop(0.6, 'rgba(180,180,186,0.06)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = coarse ? 0.42 : 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(moon, mx - radius, my - radius, radius * 2, radius * 2);

    var ang = -0.7 + phase * 1.05 + (pointer.y - 0.38) * 0.45;
    var lx = Math.cos(ang);
    var ly = Math.sin(ang);
    var shade = ctx.createLinearGradient(mx - lx * radius, my - ly * radius, mx + lx * radius, my + ly * radius);
    var mid = clamp(0.58 + phase * 0.22, 0.28, 0.82);
    shade.addColorStop(0, '#ffffff');
    shade.addColorStop(clamp(mid - 0.22, 0.02, 0.9), '#f3f3f5');
    shade.addColorStop(mid, '#c4c4cc');
    shade.addColorStop(clamp(mid + 0.2, mid + 0.04, 0.98), '#6e6e78');
    shade.addColorStop(1, '#3c3c44');
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = shade;
    ctx.fillRect(mx - radius - 2, my - radius - 2, radius * 2 + 4, radius * 2 + 4);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(mx, my, radius - 0.8, ang - 1.05, ang + 1.05);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    var interval = coarse ? 1000 / 30 : 1000 / 60;
    if (now - lastDraw >= interval) {
      var ease = coarse ? 0.08 : 0.12;
      pointer.x += (pointer.tx - pointer.x) * ease;
      pointer.y += (pointer.ty - pointer.y) * ease;
      if (!pointer.seen || coarse) {
        ambient += coarse ? 0.012 : 0.008;
        if (!pointer.seen) {
          pointer.tx = 0.62 + Math.sin(ambient * 0.65) * 0.05;
          pointer.ty = 0.38 + Math.cos(ambient * 0.5) * 0.035;
        }
      } else {
        ambient += 0.006;
      }
      draw(now);
      lastDraw = now;
    }
    raf = requestAnimationFrame(frame);
  }

  function play() {
    if (reduce || active) return;
    active = true;
    raf = requestAnimationFrame(frame);
  }

  function pause() {
    active = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  window.addEventListener('pointermove', function (e) {
    if (reduce || coarse) return;
    pointer.tx = e.clientX / Math.max(1, w);
    pointer.ty = e.clientY / Math.max(1, h);
    pointer.seen = true;
  }, { passive: true });

  window.addEventListener('scroll', function () {
    if (reduce) return;
    readScroll();
  }, { passive: true });

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resize();
      if (reduce) draw(0);
    }, 80);
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pause();
    else play();
  });

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', function () {
      reduce = reduceQuery.matches;
      if (reduce) {
        pause();
        pointer.x = 0.62;
        pointer.y = 0.38;
        draw(0);
      } else {
        play();
      }
    });
  }

  function boot() {
    resize();
    if (reduce) draw(0);
    else play();
  }

  if (document.fonts && document.fonts.load) {
    document.fonts.load("700 16px Inter");
    document.fonts.load("700 13px 'JetBrains Mono'");
  }

  var booted = false;
  function start() {
    if (booted) return;
    booted = true;
    boot();
  }

  var fallback = setTimeout(start, 600);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      clearTimeout(fallback);
      start();
    });
  } else {
    start();
  }
})();
