/* ValidusCast: menu and video behaviour */
(function () {
  var nav = document.querySelector('.nav'), toggle = document.querySelector('.nav-toggle');
  if (toggle) toggle.addEventListener('click', function () {
    toggle.setAttribute('aria-expanded', nav.classList.toggle('open'));
  });

  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Each .clip has a video, a play button and an input/result row.
     data-result is the second at which the video moves from input to result. */
  document.querySelectorAll('.clip').forEach(function (clip) {
    var v = clip.querySelector('video'), btn = clip.querySelector('.play');
    var cells = clip.querySelectorAll('.io > div'), at = parseFloat(clip.dataset.result);
    var userPaused = still;

    function label() {
      btn.classList.toggle('paused', v.paused);
      btn.setAttribute('aria-label', v.paused ? 'Play video' : 'Pause video');
    }
    function mark() {
      var r = v.currentTime >= at;
      cells[0].classList.toggle('on', !r);
      cells[1].classList.toggle('on', r);
    }
    function play() { var p = v.play(); if (p) p.catch(label); }

    v.addEventListener('play', label);
    v.addEventListener('pause', label);
    v.addEventListener('timeupdate', mark);
    btn.addEventListener('click', function () {
      userPaused = !v.paused;
      if (v.paused) play(); else v.pause();
    });
    label();

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) {
        if (e[0].isIntersecting) { if (!userPaused) play(); } else v.pause();
      }, { threshold: 0.25 }).observe(v);
    } else if (!still) play();
  });
})();

/* About page: filling video plays while in view; the counter shows ms after the metal reaches the gates (54 ms in total) */
(function () {
  var v = document.querySelector('.fill-video'), out = document.querySelector('.fill-t');
  if (!v) return;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick() { if (v.duration) out.textContent = (v.currentTime / v.duration * 54).toFixed(1); if (!v.paused) requestAnimationFrame(tick); }
  v.addEventListener('play', tick); v.addEventListener('seeked', tick);
  v.addEventListener('click', function () { if (v.paused) v.play(); else v.pause(); });
  if ('IntersectionObserver' in window && !still) {
    new IntersectionObserver(function (e) { if (e[0].isIntersecting) { var p = v.play(); if (p) p.catch(function () {}); } else v.pause(); }, { threshold: 0.3 }).observe(v);
  }
})();

/* About page: the flow video plays while in view */
(function () {
  var v = document.querySelector('.flow video');
  if (!v || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (e) { if (e[0].isIntersecting) { var p = v.play(); if (p) p.catch(function () {}); } else v.pause(); }, { threshold: 0.3 }).observe(v);
})();
