/* Home: the scroll story. The section is pinned while the visitor scrolls;
   scroll position picks the step and the frame. Frames are 240 stills
   (assets/story/000.webp to 239.webp). Steps 4 and 5 show videos instead. */
(function () {
  var root = document.querySelector('.story');
  if (!root) return;
  var cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  var steps = [].slice.call(root.querySelectorAll('.sstep'));
  var bars = [].slice.call(root.querySelectorAll('.story-bar i'));
  var vids = [].slice.call(root.querySelectorAll('.sv'));
  var legend = root.querySelector('.story-legend');
  var N = 240, imgs = new Array(N), cur = -1, shown = -1, step = -1;
  // [first frame, last frame, video layer or -1]
  var MAP = [[0, 47, -1], [48, 95, -1], [96, 143, -1], [143, 143, 0], [143, 143, 1], [144, 226, -1], [227, 239, -1]];
  var src = function (i) { return root.dataset.frames + ('00' + i).slice(-3) + '.webp'; };

  function load(i) {
    if (imgs[i]) return imgs[i];
    var im = new Image(); im.decoding = 'async'; im.src = src(i);
    im.onload = function () { if (i === cur) draw(i); };
    return (imgs[i] = im);
  }
  // load in a coarse-to-fine order so scrubbing works early
  var order = [];
  [16, 8, 4, 2, 1].forEach(function (s) { for (var i = 0; i < N; i += s) if (order.indexOf(i) < 0) order.push(i); });
  var started = false;
  function preload() {
    if (started) return; started = true;
    var k = 0;
    (function next() { for (var n = 0; n < 6 && k < order.length; n++, k++) load(order[k]); if (k < order.length) setTimeout(next, 60); })();
  }

  function size() {
    var r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); shown = -1; draw(cur);
  }
  function nearest(i) {
    for (var d = 0; d < N; d++) {
      var a = imgs[i - d], b = imgs[i + d];
      if (a && a.complete && a.naturalWidth) return a;
      if (b && b.complete && b.naturalWidth) return b;
    }
    return null;
  }
  function draw(i) {
    if (i < 0) return;
    var im = load(i); if (!(im.complete && im.naturalWidth)) im = nearest(i);
    if (!im || im === shown) return; shown = im;
    var W = cv.width, H = cv.height, s = Math.min(W / im.naturalWidth, H / im.naturalHeight);
    var w = im.naturalWidth * s, h = im.naturalHeight * s;
    ctx.fillStyle = '#f1f2ee'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  }
  function setStep(k) {
    if (k === step) return; step = k;
    steps.forEach(function (el, j) { el.classList.toggle('on', j === k); });
    vids.forEach(function (el, j) {
      var on = MAP[k][2] === j, v = el.querySelector('video');
      el.classList.toggle('on', on);
      if (on) { v.currentTime = 0; var p = v.play(); if (p) p.catch(function () {}); } else v.pause();
    });
    if (legend) legend.classList.toggle('on', k === 2 || k >= 5);
  }
  function update() {
    var r = root.getBoundingClientRect(), span = r.height - window.innerHeight;
    var p = Math.min(Math.max(-r.top / span, 0), 0.99999);
    var x = p * MAP.length, k = Math.floor(x), f = x - k, m = MAP[k];
    setStep(k);
    bars.forEach(function (b, j) { b.style.width = (j < k ? 100 : j === k ? f * 100 : 0) + '%'; });
    var i = Math.round(m[0] + (m[1] - m[0]) * Math.min(f * 1.15, 1));
    if (i !== cur) { cur = i; draw(i); }
  }
  var ticking = false;
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; update(); }); } }, { passive: true });
  window.addEventListener('resize', size);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { if (e[0].isIntersecting) preload(); }, { rootMargin: '150% 0px' }).observe(root);
  } else preload();
  load(0); size(); update();
})();
