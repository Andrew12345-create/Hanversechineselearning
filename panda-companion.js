/* HanVerse companion panda.
   A small floating HanPan that reflects what the learner is doing, using the
   five mascot states that already ship as WebP. It reads real page signals
   rather than guessing: a quiz grading shows `thinking`, an audio drill shows
   `listening`, a streak shows `happy`, a first visit shows `waving`.

   Opt in with <body data-panda="companion">. Opt out with data-panda="off".
   Pages that already draw a large HanPan can leave it off. */
(function () {
  'use strict';

  var STATES = ['idle', 'happy', 'thinking', 'listening', 'waving'];
  var BASE = 'assets/mascot/states/hanpan-';

  var TIPS = {
    idle: 'Ready when you are.',
    happy: 'Nice work — keep the streak going!',
    thinking: 'Checking your answer…',
    listening: 'Listen closely, then repeat.',
    waving: 'Welcome back to HanVerse!'
  };

  function src(state, size) {
    return BASE + state + '-' + size + '.webp';
  }

  function mount() {
    var body = document.body;
    if (!body) return null;
    var mode = body.dataset.panda;
    if (mode === 'off' || mode === 'none') return null;
    if (mode !== 'companion') return null;
    if (document.querySelector('.panda-companion')) return null;

    var root = document.createElement('div');
    root.className = 'panda-companion';
    root.dataset.state = 'idle';

    var bubble = document.createElement('div');
    bubble.className = 'panda-bubble';
    bubble.setAttribute('role', 'status');
    bubble.setAttribute('aria-live', 'polite');
    bubble.textContent = TIPS.idle;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'panda-btn';
    btn.setAttribute('aria-label', 'HanPan tips');

    var img = document.createElement('img');
    img.src = src('idle', 200);
    img.srcset = src('idle', 200) + ' 200w, ' + src('idle', 400) + ' 400w';
    img.sizes = '56px';
    img.width = 56;
    img.height = 56;
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    btn.appendChild(img);

    root.appendChild(bubble);
    root.appendChild(btn);
    body.appendChild(root);

    var current = 'idle';
    var hideTimer = null;

    function setState(state, tip) {
      if (STATES.indexOf(state) === -1) state = 'idle';
      if (state === current) return;
      current = state;
      root.dataset.state = state;
      img.src = src(state, 200);
      img.srcset = src(state, 200) + ' 200w, ' + src(state, 400) + ' 400w';
      bubble.textContent = tip || TIPS[state];
    }

    function show() {
      root.classList.add('is-open');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () { root.classList.remove('is-open'); }, 6000);
    }

    btn.addEventListener('click', function () {
      root.classList.toggle('is-open');
      clearTimeout(hideTimer);
    });

    /* First visit in this browser gets a wave. */
    var seen = false;
    try { seen = localStorage.getItem('hanverse_panda_seen') === '1'; } catch (e) { /* private mode */ }
    if (!seen) {
      setState('waving');
      show();
      try { localStorage.setItem('hanverse_panda_seen', '1'); } catch (e) { /* ignore */ }
    }

    /* A streak of two or more days is worth a happy panda. */
    try {
      var streak = Number(localStorage.getItem('hanverse_streak') || 0);
      if (streak >= 2) setState('happy');
    } catch (e) { /* ignore */ }

    /* React to what the page is doing. */
    document.addEventListener('hanverse:grading', function () { setState('thinking'); show(); });
    document.addEventListener('hanverse:listening', function () { setState('listening'); show(); });
    document.addEventListener('hanverse:correct', function () { setState('happy', 'Correct!'); show(); });
    document.addEventListener('hanverse:wrong', function () { setState('idle', 'Not quite — try again.'); show(); });

    return {
      setState: setState,
      show: show,
      destroy: function () { root.remove(); }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  window.HanVersePanda = { mount: mount, STATES: STATES };
})();
