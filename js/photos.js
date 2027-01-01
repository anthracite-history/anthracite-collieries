/* Photos page: every picture in data/collieries.geojson, grouped by colliery, town or decade.
   photos.html?q=<words> opens with a search; ?by=town or ?by=decade picks the grouping. */
(function () {
  'use strict';

  var U = window.CollieryUtil;
  var esc = U.escapeHtml, plain = U.plain;
  var list = document.getElementById('photo-list');
  var search = document.getElementById('photo-search');
  var show = document.getElementById('photo-show');
  var group = document.getElementById('photo-group');
  var countEl = document.getElementById('photo-total');

  // Town groups. A colliery goes with the first of these its "nearest_town" mentions, or else
  // with the closest one on the map (longitude, latitude).
  var TOWNS = {
    'Shamokin': [-76.559, 40.789], 'Mount Carmel': [-76.412, 40.797], 'Kulpmont': [-76.472, 40.793],
    'Locust Gap': [-76.441, 40.772], 'Trevorton': [-76.673, 40.781], 'Centralia': [-76.341, 40.804],
    'Ashland': [-76.346, 40.782], 'Girardville': [-76.284, 40.791], 'Shenandoah': [-76.201, 40.820],
    'Gilberton': [-76.212, 40.800], 'Mahanoy City': [-76.142, 40.813], 'Sheppton': [-76.118, 40.898],
    'Nuremberg': [-76.172, 40.940], 'Hazleton': [-75.975, 40.958], 'Forksville': [-76.602, 41.487]
  };

  function townOf(p, lngLat) {
    var text = String(p.nearest_town || '');
    var best = null, at = Infinity;
    Object.keys(TOWNS).forEach(function (t) {
      var i = text.indexOf(t);
      if (i !== -1 && i < at) { at = i; best = t; }
    });
    if (best) return best;
    at = Infinity;
    Object.keys(TOWNS).forEach(function (t) {
      // A degree of longitude is about 3/4 as long as a degree of latitude here.
      var d = Math.hypot((TOWNS[t][0] - lngLat[0]) * 0.757, TOWNS[t][1] - lngLat[1]);
      if (d < at) { at = d; best = t; }
    });
    return best;
  }

  // The year a picture was made: its "year" in the data if given (null means not known),
  // otherwise the first year in the caption.
  function yearOf(ph) {
    if (ph.year !== undefined) return ph.year;
    var m = /\b(1[789]\d\d|20\d\d)(?=s?\b)/.exec(ph.caption || '');
    return m ? +m[1] : null;
  }

  // 'photo', 'aerial' or 'map' (maps, plans, drawings): "kind" in the data if given, otherwise from the caption.
  function kindOf(ph) {
    if (ph.kind) return ph.kind;
    var c = (ph.caption || '').toLowerCase();
    if (/aerial|overhead|from the air|around the colliery site/.test(c)) return 'aerial';
    if (/\bmaps?\b|\bsurvey\b|\bplans?\b|\bchart\b|\bprofile\b|drawing|drawn|engraving|bird.s-eye/.test(c)) return 'map';
    return 'photo';
  }

  var all = [];     // { url, caption, credit, name, href, id, town, year, kind, key }
  var shown = [];   // the pictures on screen, in order

  function groupOf(ph) {
    if (group.value === 'town') return ph.town;
    if (group.value === 'decade') return ph.year ? Math.floor(ph.year / 10) * 10 + 's' : 'Date not known';
    return ph.name;
  }

  function render() {
    var words = plain(search.value).split(' ').filter(Boolean);
    var kind = show.value;
    var found = all.filter(function (ph) {
      return (!kind || ph.kind === kind) && words.every(function (w) { return ph.key.indexOf(w) !== -1; });
    });

    var groups = {}, order = [];
    found.forEach(function (ph) {
      var g = groupOf(ph);
      if (!groups[g]) { groups[g] = []; order.push(g); }
      groups[g].push(ph);
    });
    // Decades sort by number, with "Date not known" (a letter) last.
    order.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
    if (group.value === 'decade') {
      order.forEach(function (g) { groups[g].sort(function (a, b) { return (a.year || 0) - (b.year || 0); }); });
    }

    countEl.textContent = found.length === all.length
      ? all.length + ' pictures'
      : found.length + ' of ' + all.length + ' pictures';
    shown = [];
    var byColliery = group.value === 'colliery';
    list.innerHTML = found.length ? order.map(function (g) {
      var title = byColliery ? '<a href="' + esc(groups[g][0].href) + '">' + esc(g) + '</a>' : esc(g);
      return '<section class="photo-group"><h2>' + title + ' <span class="section-intro">' + groups[g].length + '</span></h2>' +
        '<ul class="photo-grid">' + groups[g].map(function (ph) {
          var i = shown.push(ph) - 1;
          return '<li><button type="button" class="photo-card" data-i="' + i + '">' +
            '<img src="' + esc(ph.url) + '" alt="" loading="lazy" decoding="async">' +
            (byColliery ? '' : '<span class="photo-card-name">' + esc(ph.name) + '</span>') +
            '<span class="photo-card-caption">' + esc(ph.caption || ph.name) + '</span></button></li>';
        }).join('') + '</ul></section>';
    }).join('') : '<p class="section-intro">No pictures match.</p>';
  }

  // Keeps the address in step, so the page can be shared as it looks.
  function update() {
    var q = new URLSearchParams();
    if (search.value.trim()) q.set('q', search.value.trim());
    if (show.value) q.set('show', show.value);
    if (group.value !== 'colliery') q.set('by', group.value);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
    render();
  }

  list.addEventListener('click', function (e) {
    var card = e.target.closest('.photo-card');
    if (!card) return;
    window.CollieryLightbox.open(shown, +card.dataset.i, {
      phone: document.documentElement.getAttribute('data-layout') === 'phone'
    });
  });

  // "error" doesn't bubble, so listen on the way down.
  list.addEventListener('error', function (e) {
    var img = e.target;
    if (img.tagName !== 'IMG' || img.dataset.fallback) return;
    img.dataset.fallback = '1';
    img.src = 'icons/no-photo.svg';
  }, true);

  fetch('data/collieries.geojson', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (data) {
    (data.features || []).forEach(function (f) {
      var p = f.properties || {};
      var town = townOf(p, f.geometry.coordinates);
      U.photosOf(p).forEach(function (ph) {
        all.push({
          url: ph.url, caption: ph.caption || '', credit: ph.credit || '',
          name: p.name, href: 'index.html#' + encodeURIComponent(p.id), town: town, year: yearOf(ph), kind: kindOf(ph),
          key: plain([p.name, (p.other_names || []).join(' '), p.nearest_town, town, ph.caption].join(' '))
        });
      });
    });
    var q = new URLSearchParams(location.search);
    search.value = q.get('q') || '';
    if (/^(photo|aerial|map)$/.test(q.get('show'))) show.value = q.get('show');
    if (/^(town|decade)$/.test(q.get('by'))) group.value = q.get('by');
    render();
  }).catch(function (err) {
    console.error(err);
    var el = document.getElementById('status');
    el.innerHTML = '<strong>The photos could not load.</strong> Check your connection and try again.';
    el.hidden = false;
  });

  var typing = null;
  search.addEventListener('input', function () {
    clearTimeout(typing);
    typing = setTimeout(update, 200);
  });
  show.addEventListener('change', update);
  group.addEventListener('change', update);
})();
