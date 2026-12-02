/* HanVerse handwriting scorer.
   Draws a character on a canvas and scores each stroke against the reference
   medians from /dictionary/strokes/:char (hanzi-writer-data, 1024x1024 grid).

   Usage:
     const hw = HanVerseHandwriting.mount(el, { char: '好', size: 300 });
     hw.onScore = (result) => { ... };   // { score, strokes, total }

   Scoring is deliberately forgiving: it measures how close the drawn path runs
   to the reference median, not whether the shape is pixel-perfect. A learner
   tracing roughly the right route scores well; a scribble does not. */
(function () {
  'use strict';

  var GRID = 1024;          // reference coordinate space
  var SAMPLE = 24;          // points resampled per stroke
  var TOLERANCE = 90;       // grid units of average deviation for a zero score

  function dist(a, b) {
    var dx = a[0] - b[0], dy = a[1] - b[1];
    return Math.sqrt(dx * dx + dy * dy);
  }

  /* Resample a polyline to a fixed number of evenly spaced points. */
  function resample(points, n) {
    if (points.length < 2) return points.slice();
    var total = 0, i;
    for (i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
    if (total === 0) return [points[0]];

    var step = total / (n - 1);
    var out = [points[0]];
    var carry = 0;
    for (i = 1; i < points.length; i++) {
      var seg = dist(points[i - 1], points[i]);
      var remaining = seg;
      while (carry + remaining >= step && out.length < n) {
        var need = step - carry;
        var t = need / seg;
        out.push([
          points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t,
          points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t
        ]);
        remaining -= need;
        carry = 0;
      }
      carry += remaining;
    }
    while (out.length < n) out.push(points[points.length - 1]);
    return out;
  }

  /* Distance from a point to a line segment. */
  function pointSegDist(p, a, b) {
    var vx = b[0] - a[0], vy = b[1] - a[1];
    var wx = p[0] - a[0], wy = p[1] - a[1];
    var len2 = vx * vx + vy * vy;
    var t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
    var dx = p[0] - (a[0] + t * vx);
    var dy = p[1] - (a[1] + t * vy);
    return Math.sqrt(dx * dx + dy * dy);
  }

  /* Distance from a point to the nearest segment of a polyline. */
  function distToPolyline(p, poly) {
    if (poly.length === 1) return dist(p, poly[0]);
    var best = Infinity;
    for (var i = 1; i < poly.length; i++) {
      var d = pointSegDist(p, poly[i - 1], poly[i]);
      if (d < best) best = d;
    }
    return best;
  }

  function polylineLength(poly) {
    var total = 0;
    for (var i = 1; i < poly.length; i++) total += dist(poly[i - 1], poly[i]);
    return total;
  }

  /* How well the drawn path covers the reference route.
     Sampling the reference (not the drawing) means overshooting past the end of
     a stroke costs nothing, which is what a learner actually does. A scribble
     that wanders far from the route still scores badly because the reference
     points stay far from it. */
  function strokeDistance(drawn, reference) {
    var refPts = resample(reference, SAMPLE);
    var sum = 0;
    for (var i = 0; i < refPts.length; i++) sum += distToPolyline(refPts[i], drawn);
    return sum / refPts.length;
  }

  function scoreStroke(drawn, reference) {
    var d = strokeDistance(drawn, reference);
    var score = Math.max(0, Math.round(100 * (1 - d / TOLERANCE)));

    /* A path far longer than the reference is a scribble that happens to cross
       the route, so scale it down rather than rewarding the coverage. */
    var refLen = polylineLength(reference);
    var drawnLen = polylineLength(drawn);
    if (refLen > 0 && drawnLen > refLen * 2.5) {
      score = Math.round(score * (refLen * 2.5) / drawnLen);
    }
    return { score: score, deviation: Math.round(d) };
  }

  function mount(container, options) {
    options = options || {};
    var char = options.char;
    var size = options.size || 300;
    var scale = size / GRID;

    container.innerHTML = '';
    container.classList.add('hw-root');

    var wrap = document.createElement('div');
    wrap.className = 'hw-wrap';
    wrap.style.width = size + 'px';
    wrap.style.height = size + 'px';

    var guide = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    guide.setAttribute('viewBox', '0 0 ' + GRID + ' ' + GRID);
    guide.setAttribute('class', 'hw-guide');
    guide.setAttribute('aria-hidden', 'true');

    var canvas = document.createElement('canvas');
    canvas.width = size * (window.devicePixelRatio || 1);
    canvas.height = size * (window.devicePixelRatio || 1);
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    canvas.className = 'hw-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Handwriting practice area for ' + char);

    wrap.appendChild(guide);
    wrap.appendChild(canvas);
    container.appendChild(wrap);

    var status = document.createElement('p');
    status.className = 'hw-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.textContent = 'Loading strokes…';
    container.appendChild(status);

    var controls = document.createElement('div');
    controls.className = 'hw-controls';
    var clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';
    var checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'btn btn-primary';
    checkBtn.textContent = 'Check';
    checkBtn.disabled = true;
    controls.appendChild(clearBtn);
    controls.appendChild(checkBtn);
    container.appendChild(controls);

    var ctx = canvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 12 * scale * dpr;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = getComputedStyle(document.documentElement)
      .getPropertyValue('--ink').trim() || '#1E3A5F';

    var strokes = [];
    var current = null;
    var drawing = false;
    var reference = null;

    function toGrid(evt) {
      var r = canvas.getBoundingClientRect();
      return [
        ((evt.clientX - r.left) / r.width) * GRID,
        ((evt.clientY - r.top) / r.height) * GRID
      ];
    }

    function redraw() {
      ctx.clearRect(0, 0, size, size);
      ctx.beginPath();
      for (var i = 0; i < strokes.length; i++) {
        var s = strokes[i];
        if (!s.length) continue;
        ctx.moveTo(s[0][0] * scale, s[0][1] * scale);
        for (var j = 1; j < s.length; j++) {
          ctx.lineTo(s[j][0] * scale, s[j][1] * scale);
        }
      }
      ctx.stroke();
    }

    function onDown(evt) {
      if (!reference) return;
      evt.preventDefault();
      canvas.setPointerCapture && canvas.setPointerCapture(evt.pointerId);
      drawing = true;
      current = [toGrid(evt)];
      strokes.push(current);
      redraw();
    }

    function onMove(evt) {
      if (!drawing) return;
      evt.preventDefault();
      current.push(toGrid(evt));
      redraw();
    }

    function onUp(evt) {
      if (!drawing) return;
      drawing = false;
      if (evt && evt.preventDefault) evt.preventDefault();
      current = null;
      checkBtn.disabled = strokes.length === 0;
      status.textContent = strokes.length + ' stroke' + (strokes.length === 1 ? '' : 's') + ' drawn.';
    }

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('pointerleave', onUp);

    clearBtn.addEventListener('click', function () {
      strokes = [];
      current = null;
      drawing = false;
      checkBtn.disabled = true;
      redraw();
      status.textContent = 'Cleared. Draw the character again.';
    });

    checkBtn.addEventListener('click', function () {
      if (!reference || !strokes.length) return;
      var results = [];
      var used = {};
      var total = 0;
      for (var i = 0; i < strokes.length; i++) {
        var best = null;
        for (var j = 0; j < reference.length; j++) {
          if (used[j]) continue;
          var r = scoreStroke(strokes[i], reference[j].medians);
          if (!best || r.score > best.score) best = { score: r.score, index: j, deviation: r.deviation };
        }
        if (best) { used[best.index] = true; total += best.score; results.push(best); }
      }
      var score = Math.round(total / Math.max(reference.length, strokes.length));
      var out = {
        score: score,
        strokes: results,
        total: reference.length,
        drawn: strokes.length
      };
      status.textContent = 'Score ' + score + '/100 — ' + strokes.length + ' of ' +
        reference.length + ' strokes drawn.';
      if (typeof api.onScore === 'function') api.onScore(out);
    });

    var api = {
      onScore: null,
      clear: function () { clearBtn.click(); },
      check: function () { checkBtn.click(); },
      destroy: function () {
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onUp);
        canvas.removeEventListener('pointerleave', onUp);
        container.innerHTML = '';
      }
    };

    fetch('/api/dictionary/strokes/' + encodeURIComponent(char), { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var list = data && (data.strokes || data);
        if (!Array.isArray(list) || !list.length) throw new Error('no strokes');
        reference = list.filter(function (s) { return s && s.medians && s.medians.length; });
        if (!reference.length) throw new Error('no medians');

        var paths = '';
        for (var i = 0; i < list.length; i++) {
          var d = list[i].strokes && list[i].strokes[0];
          if (d) paths += '<path d="' + d + '"/>';
        }
        guide.innerHTML = paths;
        status.textContent = 'Trace the character. ' + reference.length + ' strokes.';
        checkBtn.disabled = strokes.length === 0;
      })
      .catch(function () {
        status.textContent = 'Stroke data is unavailable for this character.';
        checkBtn.disabled = true;
      });

    return api;
  }

  window.HanVerseHandwriting = { mount: mount, scoreStroke: scoreStroke, resample: resample };
})();
