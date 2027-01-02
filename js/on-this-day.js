/* On this day: a small card on the map with what happened on today's date in an earlier year.
   Fires come from data/fires.json, names from data/memorial.json, openings and closings from data/milestones.json.
   Closing it hides it until tomorrow. On a date with nothing recorded it does not appear. */
(function () {
  'use strict';

  var KEY = 'collieries:onThisDayClosed';
  var U = window.CollieryUtil;
  var esc = U.escapeHtml;
  var now = new Date();
  var two = function (n) { return (n < 10 ? '0' : '') + n; };
  var day = two(now.getMonth() + 1) + '-' + two(now.getDate());
  var today = now.getFullYear() + '-' + day;

  function closedToday() { try { return localStorage.getItem(KEY) === today; } catch (e) { return false; } }
  if (location.hash.length > 1 || closedToday()) return;   // they came for one colliery, or have closed it

  function get(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
  }
  function onDay(date) { return date.length === 10 && date.slice(5) === day; }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function link(href, text) { return '<a href="' + esc(href) + '">' + esc(text) + '</a>'; }

  Promise.all([get('data/fires.json'), get('data/milestones.json'), get('data/memorial.json')]).then(function (d) {
    var events = d[0].fires.filter(function (x) { return onDay(x.date) && !x.unsure; }).map(function (x) {
      return { year: x.date.slice(0, 4), text: 'Fire at the ' + x.name + (/breaker$/i.test(x.name) ? '.' : ' breaker.'),
        href: x.colliery ? '#' + x.colliery : 'fires.html?q=' + encodeURIComponent(x.name) };
    }).concat(d[1].milestones.filter(function (m) { return onDay(m[0]); }).map(function (m) {
      return { year: m[0].slice(0, 4), text: m[2], href: '#' + m[1] };
    }));
    var people = d[2].people.filter(function (r) { return onDay(r[0]); });
    if (!events.length && !people.length) return;

    var html = '';
    if (events.length) {
      var e = pick(events);
      html += '<p><b>' + e.year + '</b> ' + esc(e.text) + ' ' + link(e.href, 'See it') + '</p>';
    }
    if (people.length) {
      var p = pick(people), others = people.length - 1;
      var who = esc(p[1]) + (p[2] ? ', ' + esc(p[2]) : '') + (p[3] ? ', ' + esc(p[3]) : '');
      html += '<p><b>' + p[0].slice(0, 4) + '</b> Remembering ' + who + '. ' +
        link('memorial.html?q=' + encodeURIComponent(p[1]), 'See the name') +
        (others ? ' <span class="today-more">' + others + ' more ' + (others === 1 ? 'person' : 'people') + ' in the memorial died on this date.</span>' : '') + '</p>';
    }

    var card = document.createElement('section');
    card.className = 'today-card';
    card.setAttribute('aria-labelledby', 'today-title');
    card.innerHTML = '<h2 id="today-title">On this day, ' +
      esc(now.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })) + '</h2>' + html +
      '<button type="button" class="today-close" aria-label="Close On this day">&times;</button>';
    document.querySelector('.stage').appendChild(card);

    card.querySelector('.today-close').addEventListener('click', function () {
      try { localStorage.setItem(KEY, today); } catch (err) { /* storage blocked: it only closes for now */ }
      card.remove();
      document.getElementById('map').focus();
    });
  }).catch(function () { /* an extra: the map works without it */ });
})();
