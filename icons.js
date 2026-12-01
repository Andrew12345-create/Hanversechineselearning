/* icons.js — injects the HanVerse icon sprite so <svg class="icon"><use href="#i-home"/></svg>
   resolves on every page.

   The sprite is fetched once and cached by the service worker. Icons stay
   hidden until the sprite is in the DOM, so a slow fetch never shows an empty
   box where a glyph belongs; if the fetch fails the page is unchanged apart
   from the icons being absent.

   Usage:
     <script src="icons.js?v=1" defer></script>
     <svg class="icon" aria-hidden="true"><use href="#i-home"/></svg>
*/
(function () {
  var SRC = 'assets/icons/hanverse-icons.svg';
  var root = document.documentElement;

  function mount(svgText) {
    var holder = document.createElement('div');
    holder.setAttribute('data-hanverse-icons', '');
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    holder.innerHTML = svgText;
    document.body.insertBefore(holder, document.body.firstChild);
    root.classList.add('icons-ready');
  }

  function load() {
    if (document.querySelector('[data-hanverse-icons]')) {
      root.classList.add('icons-ready');
      return;
    }
    fetch(SRC, { credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) throw new Error('sprite ' + r.status);
        return r.text();
      })
      .then(mount)
      .catch(function () {
        /* Leave icons hidden rather than showing broken glyphs. */
        root.classList.add('icons-failed');
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load);
  } else {
    load();
  }
})();
