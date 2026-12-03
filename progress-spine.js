/* HanVerse progress spine: one "you are here" strip shared by learn, roadmap
   and lesson, so a learner never has to work out where they are.

   Mount with <div data-progress-spine></div>. Reads /api/my/progress, which
   returns { success, progress: [{ lesson_id, course_level, completed, xp_earned,
   completed_at }] }. Streak is derived from completed_at dates because the
   route does not return a streak field. */
(function () {
  'use strict';

  if (window.__hanverseProgressSpine) return;
  window.__hanverseProgressSpine = true;

  var DAY = 86400000;

  function dayKey(d) {
    return new Date(d).toISOString().slice(0, 10);
  }

  /* Consecutive days ending today or yesterday. */
  function streakFrom(rows) {
    var days = {};
    rows.forEach(function (r) {
      if (r.completed_at) days[dayKey(r.completed_at)] = true;
    });
    var keys = Object.keys(days).sort().reverse();
    if (!keys.length) return 0;

    var today = dayKey(Date.now());
    var yesterday = dayKey(Date.now() - DAY);
    if (keys[0] !== today && keys[0] !== yesterday) return 0;

    var streak = 1;
    var cursor = new Date(keys[0] + 'T00:00:00Z').getTime();
    for (var i = 1; i < keys.length; i++) {
      cursor -= DAY;
      if (keys[i] === dayKey(cursor)) streak++;
      else break;
    }
    return streak;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render(host, data) {
    var rows = (data && data.progress) || [];
    var done = rows.filter(function (r) { return r.completed; });
    var xp = done.reduce(function (sum, r) { return sum + (Number(r.xp_earned) || 0); }, 0);
    var streak = streakFrom(done);
    var level = done.length ? done[0].course_level : null;

    host.className = 'hv-spine';
    host.innerHTML =
      '<span class="hv-spine-item">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-book"/></svg>' +
        '<b>' + done.length + '</b> lessons' +
      '</span>' +
      '<span class="hv-spine-item">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-trophy"/></svg>' +
        '<b>' + xp + '</b> XP' +
      '</span>' +
      '<span class="hv-spine-item">' +
        '<svg class="icon" aria-hidden="true"><use href="#i-flame"/></svg>' +
        '<b>' + streak + '</b> day streak' +
      '</span>' +
      (level ? '<span class="hv-spine-item hv-spine-level">YCT ' + esc(level) + '</span>' : '') +
      '<a class="hv-spine-next" href="learn.html#pathSection">Continue learning →</a>';
  }

  function mount() {
    var hosts = document.querySelectorAll('[data-progress-spine]');
    if (!hosts.length) return;

    fetch('/api/my/progress', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        Array.prototype.forEach.call(hosts, function (h) { render(h, data); });
      })
      .catch(function () {
        /* Signed out or offline: keep the spine out of the way rather than
           showing zeros that look like lost progress. */
        Array.prototype.forEach.call(hosts, function (h) { h.hidden = true; });
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  window.hvProgressSpine = { streakFrom: streakFrom };
})();
