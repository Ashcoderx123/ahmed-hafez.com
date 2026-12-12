(function () {
  var canvas = document.getElementById('lunar-arch-canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  var dpr = 1;
  var w = 0;
  var h = 0;
  var mobile = false;
  var stars = [];

  function rnd(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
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
        a: 0.18 + rand() * 0.45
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

  function draw() {
    var isMobile = w < 768;
    var R = isMobile ? w * 1.18 : Math.max(w * 0.76, 1080);
    var peakY = isMobile ? h * 0.57 : h * 0.55;
    var cx = w * 0.5;
    var cy = peakY + R;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      ctx.globalAlpha = st.a;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    var outerGlow = ctx.createRadialGradient(cx, peakY + 10, 4, cx, peakY + 10, isMobile ? w * 0.88 : w * 0.54);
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

    var rim = ctx.createLinearGradient(0, 0, w, 0);
    rim.addColorStop(0, 'rgba(255,255,255,0.02)');
    rim.addColorStop(0.2, 'rgba(255,255,255,0.08)');
    rim.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    rim.addColorStop(0.5, 'rgba(255,255,255,0.92)');
    rim.addColorStop(0.6, 'rgba(255,255,255,0.45)');
    rim.addColorStop(0.8, 'rgba(255,255,255,0.08)');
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

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resize();
      draw();
    }, 120);
  });

  resize();
  draw();
})();
