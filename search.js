/* search.js — site-wide search palette for HanVerse.

   Adds a search button to the shared nav and a Ctrl/Cmd+K palette that
   searches the app's pages and, for Chinese input, the dictionary API.

   Usage: load after shared-nav.js on any page that mounts #app-nav.
     <script src="search.js?v=1"></script>
*/
(function () {
  'use strict';

  if (window.__hvSearchLoaded) return;
  window.__hvSearchLoaded = true;

  var APP = 'https://learn-hanverse.netlify.app';

  /* Static page index. Keywords are what a learner would actually type. */
  var PAGES = [
    { title: 'Learn', href: APP + '/learn.html', icon: 'learn', keys: 'lessons course study curriculum yct' },
    { title: 'Lesson', href: APP + '/lesson.html', icon: 'book', keys: 'lesson exercise quiz vocabulary grammar' },
    { title: 'Practice', href: APP + '/practice.html', icon: 'practice', keys: 'games play drill writing characters' },
    { title: 'Roadmap', href: APP + '/roadmap.html', icon: 'route', keys: 'progress levels yct path plan' },
    { title: 'Dictionary', href: APP + '/dictionary.html', icon: 'search', keys: 'word hanzi pinyin meaning translate lookup' },
    { title: 'My Words', href: APP + '/vocabulary.html', icon: 'notebook', keys: 'vocabulary saved words review flashcards' },
    { title: 'Explore', href: APP + '/explore.html', icon: 'compass', keys: 'stories culture history places china' },
    { title: 'HanPan\u2019s World', href: APP + '/adventures.html', icon: 'spark', keys: 'adventures games panda world quests' },
    { title: 'Talk', href: APP + '/talk.html', icon: 'talk', keys: 'speaking conversation pronunciation voice' },
    { title: 'Classroom', href: APP + '/class.html', icon: 'school', keys: 'class teacher students join code' },
    { title: 'Worksheets', href: APP + '/worksheets.html', icon: 'print', keys: 'print worksheet tracing practice sheet' },
    { title: 'Placement test', href: APP + '/placement.html', icon: 'target', keys: 'level test quiz start where begin' },
    { title: 'Parents', href: APP + '/parents.html', icon: 'users', keys: 'family children controls privacy digest' },
    { title: 'Profile', href: APP + '/profile.html', icon: 'user', keys: 'account settings avatar name' },
    { title: 'Settings', href: APP + '/settings.html', icon: 'settings', keys: 'preferences reminder goal language appearance' },
    { title: 'Notifications', href: APP + '/notifications.html', icon: 'bell', keys: 'alerts streak achievements messages' },
    { title: 'Pricing', href: APP + '/pricing.html', icon: 'credit', keys: 'plans cost premium subscription price' },
    { title: 'Dashboard', href: APP + '/dashboard.html', icon: 'chart', keys: 'overview stats progress home' }
  ];

  function icon(name) {
    return '<svg class="hv-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      '<use href="#i-' + name + '"/></svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var overlay = null;
  var input = null;
  var list = null;
  var items = [];
  var active = 0;
  var lastFocus = null;
  var seq = 0;

  function build() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = 'hv-search-overlay';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="hv-search-card" role="dialog" aria-modal="true" aria-label="Search HanVerse">' +
        '<div class="hv-search-bar">' +
          icon('search') +
          '<input class="hv-search-input" type="search" autocomplete="off" spellcheck="false" ' +
            'placeholder="Search pages or a Chinese word\u2026" aria-label="Search HanVerse" ' +
            'aria-controls="hvSearchResults" aria-expanded="true" role="combobox">' +
          '<button class="hv-search-close" type="button" aria-label="Close search">' +
            icon('close') + '</button>' +
        '</div>' +
        '<ul class="hv-search-results" id="hvSearchResults" role="listbox" aria-label="Search results"></ul>' +
        '<p class="hv-search-hint">Enter to open \u00b7 Esc to close</p>' +
      '</div>';
    document.body.appendChild(overlay);

    input = overlay.querySelector('.hv-search-input');
    list = overlay.querySelector('.hv-search-results');

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });
    overlay.querySelector('.hv-search-close').addEventListener('click', close);
    input.addEventListener('input', onInput);
    input.addEventListener('keydown', onKey);
  }

  function open() {
    build();
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add('hv-search-open');
    input.value = '';
    render(PAGES.slice(0, 8), '');
    input.focus();
  }

  function close() {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.classList.remove('hv-search-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function render(rows, query) {
    items = rows;
    active = 0;
    if (!rows.length) {
      list.innerHTML = '<li class="hv-search-empty">No matches for \u201c' + esc(query) + '\u201d</li>';
      return;
    }
    list.innerHTML = rows.map(function (r, i) {
      return '<li class="hv-search-item' + (i === 0 ? ' is-active' : '') + '" role="option" ' +
        'aria-selected="' + (i === 0) + '" data-i="' + i + '">' +
        '<span class="hv-search-item-icon">' + icon(r.icon || 'search') + '</span>' +
        '<span class="hv-search-item-copy"><b>' + esc(r.title) + '</b>' +
        (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</span>' +
        '</li>';
    }).join('');
    Array.prototype.forEach.call(list.children, function (el) {
      el.addEventListener('click', function () { go(Number(el.dataset.i)); });
    });
  }

  function go(i) {
    var r = items[i];
    if (!r) return;
    if (r.href) { window.location.href = r.href; return; }
    if (r.word) { window.location.href = APP + '/dictionary.html?q=' + encodeURIComponent(r.word); }
  }

  function setActive(i) {
    if (!items.length) return;
    active = (i + items.length) % items.length;
    Array.prototype.forEach.call(list.children, function (el, idx) {
      var on = idx === active;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-selected', String(on));
      if (on && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); go(active); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  }

  var timer = null;
  function onInput() {
    var q = input.value.trim();
    clearTimeout(timer);
    if (!q) { render(PAGES.slice(0, 8), ''); return; }

    var lower = q.toLowerCase();
    var local = PAGES.filter(function (p) {
      return (p.title + ' ' + p.keys).toLowerCase().indexOf(lower) !== -1;
    });

    var hasCjk = /[\u3400-\u9FFF]/.test(q);
    if (!hasCjk) { render(local, q); return; }

    render(local, q);
    var mine = ++seq;
    fetch('/api/dictionary/search?q=' + encodeURIComponent(q) + '&limit=5', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (mine !== seq || !data) return;
        var words = (data.results || data.entries || []).slice(0, 5).map(function (w) {
          return {
            title: w.word || w.simplified || w.hanzi,
            sub: [w.pinyin, (w.definitions || w.meaning || [])[0] || ''].filter(Boolean).join(' \u00b7 '),
            icon: 'book',
            word: w.word || w.simplified || w.hanzi
          };
        });
        render(local.concat(words), q);
      })
      .catch(function () { /* offline or no API — local results stand */ });
  }

  function makeButton() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hv-search-btn';
    btn.setAttribute('aria-label', 'Search HanVerse (Ctrl+K)');
    btn.innerHTML = icon('search');
    btn.addEventListener('click', open);
    return btn;
  }

  function mountButton() {
    if (document.querySelector('.hv-search-btn')) return;
    var btn = makeButton();

    /* A page can nominate its own mount point, e.g. the 404 page's action row,
       which has no nav, HUD or header to fall back to. data-search-mount="off"
       means the page wires its own trigger and nothing should be injected. */
    var slot = document.querySelector('[data-search-mount]');
    if (slot) {
      if (slot.getAttribute('data-search-mount') === 'off') return;
      slot.appendChild(btn);
      return;
    }

    /* hanverse.css hides the top nav at <=1024px in favour of the HUD strip
       and tab bar. Decide from the media query rather than computed style:
       at script time the stylesheet may not have applied yet, which made the
       nav look visible and left the button inside a hidden element. */
    var narrow = window.matchMedia('(max-width: 1024px)').matches;
    var nav = document.getElementById('navbar');

    /* .nav-auth is exempt from the hide rule, and data-topnav="keep" opts a
       page out of it entirely, so both stay visible on phones. */
    var keepTopnav = document.body && document.body.dataset.topnav === 'keep';
    var navStaysVisible = nav && (nav.classList.contains('nav-auth') || keepTopnav || !narrow);

    if (navStaysVisible) {
      var links = nav.querySelector('.nav-links');
      (links || nav).appendChild(btn);
      return;
    }

    var hud = document.querySelector('.hud');
    if (hud) { btn.classList.add('hv-search-btn-hud'); hud.appendChild(btn); return; }

    /* App-shell pages (class, settings, notifications) keep their own header
       and opt out of the HUD with data-hud="off". */
    var header = document.querySelector('.app-header, .header-inner, .header');
    if (header) { header.appendChild(btn); return; }

    /* bottom-nav.js injects the HUD after this script runs. */
    var tries = 0;
    var timer = setInterval(function () {
      if (document.querySelector('.hv-search-btn') || ++tries > 20) { clearInterval(timer); return; }
      var h = document.querySelector('.hud');
      if (h) { btn.classList.add('hv-search-btn-hud'); h.appendChild(btn); clearInterval(timer); }
    }, 150);
  }

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (overlay && !overlay.hidden) close(); else open();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountButton);
  } else {
    mountButton();
  }

  window.hvSearch = { open: open, close: close };
})();
