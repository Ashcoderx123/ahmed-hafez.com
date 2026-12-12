(function () {
  var root = document.getElementById('lunar');
  if (!root) return;
  var canvas = root.querySelector('.lunar-stars');
  var rig = root.querySelector('.eclipse-rig');
  var eclipse = root.querySelector('.eclipse');
  if (!canvas || !canvas.getContext || !rig || !eclipse) return;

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
  var photoBox = null;
  var scrollP = 0;
  var ambient = 0;
  var lastDraw = 0;
  var active = false;
  var raf = 0;
  var pointer = { x: 0.38, y: 0.34, tx: 0.38, ty: 0.34, seen: false };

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

  function buildStars() {
    var rand = rnd(2026);
    var count = clamp(Math.round((w * h) / (coarse ? 14000 : 11000)), coarse ? 36 : 70, coarse ? 90 : 160);
    var list = [];
    for (var i = 0; i < count; i++) {
      list.push({
        x: rand(),
        y: rand(),
        r: rand() < 0.08 ? 1.05 + rand() * 0.55 : 0.35 + rand() * 0.55,
        a: 0.14 + rand() * (rand() < 0.1 ? 0.5 : 0.28),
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
    buildStars();
    measurePhoto();
    readScroll();
  }

  function readScroll() {
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollP = clamp(window.scrollY / max, 0, 1);
    measurePhoto();
  }

  function shift() {
    if (reduce) return { x: 0, y: 0 };
    var breathe = Math.sin(ambient);
    var ease = scrollP * scrollP * (3 - 2 * scrollP);
    var x = (pointer.x - 0.38) * (coarse ? 10 : 22) + breathe * 3 + ease * (coarse ? -18 : -36);
    var y = (pointer.y - 0.34) * (coarse ? 8 : 16) + Math.sin(scrollP * Math.PI) * (coarse ? 10 : 22) + ease * (coarse ? 28 : 48);
    if (photoBox && photoBox.bottom > -40 && photoBox.top < h + 40) {
      var cx = rig.offsetLeft + x;
      var cy = rig.offsetTop + y;
      var er = eclipse.offsetWidth / 2 + 48;
      var dx = cx - photoBox.cx;
      var dy = cy - photoBox.cy;
      var dist = Math.hypot(dx, dy) || 1;
      var minDist = photoBox.r + er;
      if (dist < minDist) {
        x = photoBox.cx + (dx / dist) * minDist - rig.offsetLeft;
        y = photoBox.cy + (dy / dist) * minDist - rig.offsetTop;
      }
    }
    return { x: x, y: y };
  }

  function draw(now) {
    var moved = shift();
    rig.style.transform = 'translate3d(' + moved.x.toFixed(2) + 'px,' + moved.y.toFixed(2) + 'px,0)';

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var starX = reduce ? 0 : moved.x * 0.35;
    var starY = reduce ? 0 : moved.y * 0.35;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = reduce || coarse ? 1 : 0.62 + 0.38 * Math.sin(now * 0.001 * s.sp + s.tw);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(s.x * w + starX, s.y * h + starY, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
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
          pointer.tx = 0.38 + Math.sin(ambient * 0.65) * 0.04;
          pointer.ty = 0.34 + Math.cos(ambient * 0.5) * 0.03;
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
