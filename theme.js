/* HanVerse theme: applies the saved preference before first paint and mounts a
   toggle into the shared nav. The CSS lives in hanverse.css under
   html[data-theme="dark"], so this file only sets the attribute. */
(function () {
  var KEY = 'hanverse_theme';
  var root = document.documentElement;

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function systemPrefersDark() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function resolve() {
    var saved = stored();
    if (saved === 'dark' || saved === 'light') return saved;
    return systemPrefersDark() ? 'dark' : 'light';
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B1B33' : '#F5F9FF');
  }

  /* Apply immediately: this script is not deferred, so the attribute is set
     before the body paints and there is no light-to-dark flash. */
  apply(resolve());

  function makeToggle() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle';
    btn.setAttribute('aria-label', 'Switch to dark theme');
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-moon"/></svg>';
    return btn;
  }

  function sync(btn) {
    var dark = root.getAttribute('data-theme') === 'dark';
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    var use = btn.querySelector('use');
    if (use) use.setAttribute('href', dark ? '#i-sun' : '#i-moon');
  }

  function mount() {
    if (document.querySelector('.theme-toggle')) return;
    /* admin.html ships its own #themeToggle; a second one would be a duplicate. */
    if (document.getElementById('themeToggle')) return;
    /* Shared-nav pages expose #navbar. App-shell pages (class, settings,
       notifications, worksheets) and the admin console have their own header,
       so fall back to those before giving up. */
    var host = document.getElementById('navbar') ||
               document.querySelector('.header-inner') ||
               document.querySelector('.app-header') ||
               document.querySelector('.top-actions') ||
               document.querySelector('.topbar');
    var btn = makeToggle();
    sync(btn);
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) { /* private mode */ }
      sync(btn);
    });
    if (!host) {
      /* 404, banned, offline and worksheets have no header at all. Float the
         toggle so the theme is still reachable on every page. */
      btn.classList.add('is-floating');
      document.body.appendChild(btn);
      return;
    }
    /* Append to the header itself, not .nav-links: that row scrolls
       horizontally, which pushed the toggle off-screen at phone widths. */
    host.appendChild(btn);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  /* shared-nav.js replaces the mount element, so the nav can appear after this
     script runs. Re-mount once it does. */
  var tries = 0;
  var timer = setInterval(function () {
    if (document.querySelector('.theme-toggle') || ++tries > 20) { clearInterval(timer); return; }
    mount();
  }, 150);

  window.hvTheme = { apply: apply, current: function () { return root.getAttribute('data-theme'); } };
})();
