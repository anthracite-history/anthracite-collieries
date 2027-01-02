/* Breaker Fires page, from data/fires.json. fires.html?q=<words> opens with a search; ?sort=new or ?sort=loss sets the order. */
(function () {
  'use strict';

  var U = window.CollieryUtil;
  var esc = U.escapeHtml;
  var list = document.getElementById('fire-list');
  var search = document.getElementById('fire-search');
  var sort = document.getElementById('fire-sort');
  var total = document.getElementById('fire-total');
  var fires = [];   // oldest first, as in the file

  function item(x) {
    var name = x.colliery
      ? '<a href="index.html#' + encodeURIComponent(x.colliery) + '">' + esc(x.name) + '</a>'
      : esc(x.name);
    var meta = [esc(x.when)];
    if (x.place) meta.push(esc(x.place));
    if (x.loss) meta.push('Loss about $' + x.loss.toLocaleString('en-US'));
    if (x.unsure) meta.push('Not certain');
    var src = x.source
      ? (U.isHttpUrl(x.source.url)
        ? '<a href="' + esc(x.source.url) + '" target="_blank" rel="noopener">' + esc(x.source.title) + '</a>'
        : esc(x.source.title))
      : 'see the colliery\u2019s page';
    return '<li><h3>' + name + '</h3><p class="fire-meta">' + meta.join(' \u00b7 ') + '</p>' +
      '<p>' + esc(x.text) + '</p><p class="fire-meta">Source: ' + src + (x.colliery ? '' : ' \u00b7 Not on the map') + '</p></li>';
  }

  function render() {
    var words = U.plain(search.value).split(' ').filter(Boolean);
    var found = fires.filter(function (x) {
      return words.every(function (w) { return x.key.indexOf(w) !== -1; });
    });
    total.textContent = found.length === fires.length ? fires.length + ' fires' : found.length + ' of ' + fires.length + ' fires';
    if (!found.length) { list.innerHTML = '<p class="section-intro">No fires match.</p>'; return; }

    if (sort.value === 'loss') {
      found.sort(function (a, b) { return (b.loss || 0) - (a.loss || 0); });
      list.innerHTML = '<ul class="fire-list">' + found.map(item).join('') + '</ul>';
      return;
    }
    if (sort.value === 'new') found.reverse();
    var html = '', decade = '';
    found.forEach(function (x) {
      var d = x.date.slice(0, 3) + '0s';
      if (d !== decade) {
        html += (decade ? '</ul>' : '') + '<h2>' + d + '</h2><ul class="fire-list">';
        decade = d;
      }
      html += item(x);
    });
    list.innerHTML = html + '</ul>';
  }

  // Keeps the address in step, so the page can be shared as it looks.
  function update() {
    var q = new URLSearchParams();
    if (search.value.trim()) q.set('q', search.value.trim());
    if (sort.value) q.set('sort', sort.value);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
    render();
  }

  fetch('data/fires.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (data) {
    fires = data.fires;
    fires.forEach(function (x) { x.key = U.plain([x.name, x.when, x.place, x.text].join(' ')); });
    var q = new URLSearchParams(location.search);
    search.value = q.get('q') || '';
    if (/^(new|loss)$/.test(q.get('sort'))) sort.value = q.get('sort');
    render();
  }).catch(function (err) {
    console.error(err);
    var el = document.getElementById('status');
    el.innerHTML = '<strong>The fires could not load.</strong> Check your connection and try again.';
    el.hidden = false;
  });

  var typing = null;
  search.addEventListener('input', function () {
    clearTimeout(typing);
    typing = setTimeout(update, 200);
  });
  sort.addEventListener('change', update);
})();
