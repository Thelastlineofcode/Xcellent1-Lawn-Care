/* Xcellent1 hero atmosphere — drifting leaf motes over the hero only.
   Technique: Meng To "ambient-section-particles" skill (MIT, MengTo/Skills),
   adapted: bounded canvas layer inside one section, single rAF loop,
   IntersectionObserver + visibility pausing, ResizeObserver, DPR cap,
   area-scaled density clamped for mobile, recycle mode, and a sparse
   static render under prefers-reduced-motion. Decorative only:
   pointer-events none, aria-hidden, never over the lead form's controls
   (canvas sits behind hero content, which keeps its own stacking). */
(function () {
  "use strict";

  var canvas = document.getElementById("hero-particles");
  if (!canvas) return;
  var section = canvas.closest(".hero-home") || canvas.parentElement;
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var config = {
    gravity: 7,          // px/s^2 gentle fall
    wind: -3,            // px/s drift
    sway: 16,            // px sway amplitude
    speed: [8, 18],      // px/s fall speed range
    size: [4, 11],       // px leaf length range
    opacity: [0.16, 0.5],
    rotation: [-0.9, 0.9],
    mode: "recycle",
    maxDpr: 1.5,
    densityPer100k: 5,   // particles per 100k CSS px of hero area
    minCount: 10,
    maxCount: 36
  };

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var W = 0, H = 0, dpr = 1, parts = [], raf = null, last = 0, running = false;

  function rand(min, max) { return min + Math.random() * (max - min); }

  function makeParticle(anywhere) {
    return {
      x: rand(0, W),
      y: anywhere ? rand(0, H) : rand(-20, -4),
      len: rand(config.size[0], config.size[1]),
      vy: rand(config.speed[0], config.speed[1]),
      phase: rand(0, Math.PI * 2),
      swaySpeed: rand(0.4, 0.9),
      rot: rand(config.rotation[0], config.rotation[1]),
      vr: rand(-0.25, 0.25),
      alpha: rand(config.opacity[0], config.opacity[1]),
      gold: Math.random() < 0.22
    };
  }

  function seed() {
    var area = W * H;
    var count = Math.round(area / 100000 * config.densityPer100k);
    count = Math.max(config.minCount, Math.min(config.maxCount, count));
    parts = [];
    for (var i = 0; i < count; i++) parts.push(makeParticle(true));
  }

  function resize() {
    var rect = section.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, config.maxDpr);
    W = Math.max(1, Math.round(rect.width));
    H = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced.matches) { seed(); drawStatic(); }
  }

  function drawLeaf(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.gold ? "#d9a44e" : "#7fc98f";
    // Simple leaf: two quadratic curves meeting at the tips.
    ctx.beginPath();
    ctx.moveTo(0, -p.len / 2);
    ctx.quadraticCurveTo(p.len / 2, 0, 0, p.len / 2);
    ctx.quadraticCurveTo(-p.len / 2, 0, 0, -p.len / 2);
    ctx.fill();
    ctx.restore();
  }

  function drawStatic() {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < parts.length; i++) drawLeaf(parts[i]);
  }

  function frame(ts) {
    if (!running) return;
    var dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016);
    last = ts;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.phase += p.swaySpeed * dt;
      p.y += (p.vy + config.gravity * 0.12) * dt;
      p.x += (config.wind + Math.sin(p.phase) * config.sway * 0.35) * dt;
      p.rot += p.vr * dt;
      if (p.y > H + 14 || p.x < -16 || p.x > W + 16) {
        parts[i] = makeParticle(false);
        if (p.x < -16) parts[i].x = W + 8;
        if (p.x > W + 16) parts[i].x = -8;
      }
      drawLeaf(parts[i]);
    }
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduced.matches) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  var io = new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting && !document.hidden) start();
      else stop();
    }
  }, { threshold: 0.02 });
  io.observe(section);

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
    else if (!reduced.matches) start();
  });

  if ("ResizeObserver" in window) {
    var ticking = false;
    new ResizeObserver(function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; resize(); if (!reduced.matches && parts.length === 0) seed(); });
    }).observe(section);
  } else {
    window.addEventListener("resize", resize);
  }

  if (typeof reduced.addEventListener === "function") {
    reduced.addEventListener("change", function () {
      stop();
      resize();
      if (!reduced.matches) { seed(); start(); }
    });
  }

  resize();
  seed();
  if (reduced.matches) drawStatic();
})();
