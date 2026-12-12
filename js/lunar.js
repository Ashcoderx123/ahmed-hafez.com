(function () {
  var canvas = document.getElementById('lunar');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = reduceQuery.matches;
  var dpr = 1;
  var w = 0;
  var h = 0;
  var mobile = false;
  var stars = [];
  var scrollY = 0;
  var ambient = 0;
  var lastDraw = 0;
  var active = false;
  var raf = 0;
  var pointer = { x: 0.5, y: 0.55, tx: 0.5, ty: 0.55, seen: false };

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
    var count = mobile ? 70 : 140;
    var list = [];
    for (var i = 0; i < count; i++) {
      list.push({
        x: rand(),
        y: rand() * 0.72,
        r: rand() < 0.08 ? 1.1 + rand() * 0.45 : 0.35 + rand() * 0.5,
        a: 0.18 + rand() * 0.45,
        tw: rand() * Math.PI * 2,
        sp: 0.4 + rand() * 1.1
      });
    }
    stars = list;
  }

  function resize() {
    mobile = window.innerWidth <= 768;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildStars();
  }

  function scene() {
    var isMobile = w <= 768;
    var R = isMobile ? w * 1.18 : Math.max(w * 0.76, 1080);
    var peakBase = isMobile ? h * 0.57 : h * 0.55;
    var drift = reduce ? 0 : Math.min(scrollY * 0.18, h * 0.28);
    var px = reduce ? 0 : (pointer.x - 0.5) * (isMobile ? 8 : 14);
    var py = reduce ? 0 : (pointer.y - 0.5) * (isMobile ? 5 : 8);
    var peakY = peakBase + drift + py;
    return {
      isMobile: isMobile,
      R: R,
      cx: w / 2 + px,
      cy: peakY + R,
      peakY: peakY,
      px: px
    };
  }

  function upperAngle(x, cx, cy, radius) {
    var dx = x - cx;
    var inside = Math.max(0, radius * radius - dx * dx);
    var y = cy - Math.sqrt(inside);
    return Math.atan2(y - cy, dx);
  }

  function traceUpper(cx, cy, radius) {
    var x0 = Math.max(-8, cx - radius);
    var x1 = Math.min(w + 8, cx + radius);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, upperAngle(x0, cx, cy, radius), upperAngle(x1, cx, cy, radius), true);
  }

  function draw(now) {
    var s = scene();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var starX = reduce ? 0 : (pointer.x - 0.5) * 22;
    var starY = reduce ? 0 : (pointer.y - 0.5) * 12 - Math.min(scrollY * 0.04, 24);
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      var tw = reduce || s.isMobile ? 1 : 0.62 + 0.38 * Math.sin(now * 0.001 * st.sp + st.tw);
      ctx.globalAlpha = st.a * tw;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(st.x * w + starX, st.y * h + starY, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(236,242,252,0.28)';
    ctx.lineWidth = s.isMobile ? 22 : 34;
    traceUpper(s.cx, s.cy, s.R);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(236,242,252,0.08)';
    ctx.lineWidth = s.isMobile ? 48 : 72;
    traceUpper(s.cx, s.cy, s.R);
    ctx.stroke();
    ctx.restore();

    var body = ctx.createRadialGradient(s.cx, s.cy, 0, s.cx, s.cy, s.R);
    body.addColorStop(0, '#000000');
    body.addColorStop(0.42, '#020204');
    body.addColorStop(0.72, '#090b10');
    body.addColorStop(0.9, 'rgba(220,230,246,0.18)');
    body.addColorStop(1, 'rgba(220,230,246,0.18)');
    ctx.fillStyle = body;
    traceUpper(s.cx, s.cy, s.R);
    ctx.lineTo(w + 20, h + 40);
    ctx.lineTo(-20, h + 40);
    ctx.closePath();
    ctx.fill();

    var far = s.isMobile ? 145 : 245;
    var near = s.isMobile ? 68 : 115;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.038)';
    traceUpper(s.cx + s.px * 0.35, s.cy, s.R + far);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.075)';
    traceUpper(s.cx + s.px * 0.2, s.cy, s.R + near);
    ctx.stroke();

    var hx = clamp(reduce ? 0.5 : pointer.x, 0.04, 0.96);
    var grad = ctx.createLinearGradient(0, 0, w, 0);
    var edge = 'rgba(255,255,255,0.02)';
    var peak = 'rgba(255,255,255,0.92)';
    grad.addColorStop(0, edge);
    grad.addColorStop(Math.max(0.001, hx - 0.34), 'rgba(255,255,255,0.08)');
    grad.addColorStop(Math.max(0.002, hx - 0.12), 'rgba(255,255,255,0.45)');
    grad.addColorStop(hx, peak);
    grad.addColorStop(Math.min(0.998, hx + 0.12), 'rgba(255,255,255,0.45)');
    grad.addColorStop(Math.min(0.999, hx + 0.34), 'rgba(255,255,255,0.08)');
    grad.addColorStop(1, edge);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.8;
    traceUpper(s.cx, s.cy, s.R);
    ctx.stroke();
    ctx.restore();
  }

  function frame(now) {
    raf = 0;
    if (!active) return;
    var interval = w <= 768 ? 1000 / 30 : 1000 / 60;
    if (now - lastDraw >= interval) {
      var k = w <= 768 ? 0.08 : 0.12;
      pointer.x += (pointer.tx - pointer.x) * k;
      pointer.y += (pointer.ty - pointer.y) * k;
      if (!pointer.seen || w <= 768) {
        ambient += 0.008;
        if (!pointer.seen) {
          pointer.tx = 0.5 + Math.sin(ambient * 0.6) * 0.05;
          pointer.ty = 0.55 + Math.cos(ambient * 0.45) * 0.03;
        }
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
    if (reduce || w <= 768) return;
    pointer.tx = e.clientX / Math.max(1, w);
    pointer.ty = e.clientY / Math.max(1, h);
    pointer.seen = true;
  }, { passive: true });

  window.addEventListener('scroll', function () {
    if (reduce) return;
    scrollY = window.scrollY || 0;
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
        pointer.x = 0.5;
        pointer.y = 0.55;
        scrollY = 0;
        draw(0);
      } else {
        play();
      }
    });
  }

  function boot() {
    resize();
    scrollY = window.scrollY || 0;
    if (reduce) draw(0);
    else play();
  }

  var booted = false;
  function start() {
    if (booted) return;
    booted = true;
    boot();
  }
  var fallback = setTimeout(start, 400);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      clearTimeout(fallback);
      start();
    });
  } else {
    start();
  }
})();
