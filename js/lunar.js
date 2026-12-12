(function () {
  var canvas = document.getElementById('lunar-arch-canvas');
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

  function draw(now) {
    var isMobile = w < 768;
    var curX = reduce ? 0 : pointer.x - 0.5;
    var curY = reduce ? 0 : pointer.y - 0.5;
    var R = isMobile ? w * 1.18 : Math.max(w * 0.76, 1080);
    var peakBase = isMobile ? h * 0.57 : h * 0.55;
    var scrollShift = reduce ? 0 : Math.min(scrollY * 0.18, h * 0.28);
    var cx = w * 0.5 + curX * (isMobile ? 10 : 24);
    var peakY = peakBase + scrollShift + curY * (isMobile ? 6 : 12);
    var cy = peakY + R;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    var starX = curX * (isMobile ? 16 : 28);
    var starY = curY * (isMobile ? 8 : 14) - scrollShift * 0.12;
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      var tw = reduce || isMobile ? 1 : 0.62 + 0.38 * Math.sin(now * 0.001 * st.sp + st.tw);
      ctx.globalAlpha = st.a * tw;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(st.x * w + starX, st.y * h + starY, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    var glowCenterX = cx + curX * (isMobile ? 25 : 95);
    var outerGlow = ctx.createRadialGradient(glowCenterX, peakY + 10, 4, cx, peakY + 10, isMobile ? w * 0.88 : w * 0.54);
    outerGlow.addColorStop(0, 'rgba(236, 242, 252, 0.28)');
    outerGlow.addColorStop(0.24, 'rgba(218, 228, 242, 0.13)');
    outerGlow.addColorStop(0.55, 'rgba(200, 212, 228, 0.04)');
    outerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = outerGlow;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.075)';
    ctx.beginPath();
    ctx.arc(cx, cy, R + (isMobile ? 68 : 115), Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.038)';
    ctx.beginPath();
    ctx.arc(cx, cy, R + (isMobile ? 145 : 245), Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(235, 242, 255, 0.65)';
    ctx.shadowBlur = isMobile ? 42 : 68;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = '#000000';
    ctx.fill();
    ctx.restore();

    var interior = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R);
    interior.addColorStop(0, '#000000');
    interior.addColorStop(0.72, '#020204');
    interior.addColorStop(0.94, '#090b10');
    interior.addColorStop(1, 'rgba(220, 230, 246, 0.18)');
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = interior;
    ctx.fill();

    var p = clamp(0.5 + curX * 0.22, 0.08, 0.92);
    var rim = ctx.createLinearGradient(0, 0, w, 0);
    rim.addColorStop(0, 'rgba(255,255,255,0.02)');
    rim.addColorStop(Math.max(0.02, p - 0.3), 'rgba(255,255,255,0.08)');
    rim.addColorStop(Math.max(0.04, p - 0.1), 'rgba(255,255,255,0.45)');
    rim.addColorStop(p, 'rgba(255,255,255,0.92)');
    rim.addColorStop(Math.min(0.96, p + 0.1), 'rgba(255,255,255,0.45)');
    rim.addColorStop(Math.min(0.98, p + 0.3), 'rgba(255,255,255,0.08)');
    rim.addColorStop(1, 'rgba(255,255,255,0.02)');
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = rim;
    ctx.beginPath();
    ctx.arc(cx, cy, R, Math.PI * 1.08, Math.PI * 1.92);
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
