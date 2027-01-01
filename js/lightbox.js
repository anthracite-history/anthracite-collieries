/* Full-screen photo viewer, used by the map and the Photos page. */
(function () {
  'use strict';

  // Swipe or arrow keys to move between photos; pinch, double-tap or mouse wheel to zoom;
  // drag to look around a zoomed photo; swipe down or Esc to close.

  var lb = document.createElement('div');
  lb.id = 'lightbox';
  lb.className = 'lightbox';
  lb.hidden = true;
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.setAttribute('aria-label', 'Photo viewer');
  lb.innerHTML = '' +
    '<div class="lb-stage" id="lb-stage">' +
    '<img class="lb-img" id="lb-img" alt="" draggable="false">' +
    '</div>' +
    '<button type="button" class="lb-btn lb-close" id="lb-close" aria-label="Close photo viewer">&times;</button>' +
    '<button type="button" class="lb-btn lb-nav lb-prev" id="lb-prev" aria-label="Previous photo">&#8249;</button>' +
    '<button type="button" class="lb-btn lb-nav lb-next" id="lb-next" aria-label="Next photo">&#8250;</button>' +
    '<div class="lb-info">' +
    '<div class="lb-top-row">' +
    '<span class="lb-count" id="lb-count"></span>' +
    '<a id="lb-place" hidden></a>' +
    '<span class="lb-hint" id="lb-hint">Pinch or double-tap to zoom</span>' +
    '<a class="lb-original" id="lb-original" target="_blank" rel="noopener">Open original ↗</a>' +
    '</div>' +
    '<p class="lb-caption" id="lb-caption"></p>' +
    '<p class="lb-credit" id="lb-credit"></p>' +
    '</div>';
  document.body.appendChild(lb);

  var gallery = [];        // { url, caption, credit, name?, href? }
  var options = {};
  var lbImg = document.getElementById('lb-img');
  var lbStage = document.getElementById('lb-stage');
  var lbIndex = 0;
  var zoom = { scale: 1, x: 0, y: 0 };
  var lbReturnFocus = null;

  function applyZoom(animate) {
    lbImg.style.transition = animate ? 'transform 0.2s ease' : 'none';
    lbImg.style.transform = 'translate(' + zoom.x + 'px,' + zoom.y + 'px) scale(' + zoom.scale + ')';
    lb.classList.toggle('is-zoomed', zoom.scale > 1.01);
  }

  function resetZoom(animate) {
    zoom.scale = 1; zoom.x = 0; zoom.y = 0;
    applyZoom(animate);
  }

  // Zoom toward a point on screen, keeping that point under the finger or cursor.
  function zoomAt(newScale, clientX, clientY, animate) {
    newScale = Math.min(5, Math.max(1, newScale));
    var rect = lbStage.getBoundingClientRect();
    var cx = clientX - rect.left - rect.width / 2;
    var cy = clientY - rect.top - rect.height / 2;
    var ratio = newScale / zoom.scale;
    zoom.x = cx - (cx - zoom.x) * ratio;
    zoom.y = cy - (cy - zoom.y) * ratio;
    zoom.scale = newScale;
    if (newScale === 1) { zoom.x = 0; zoom.y = 0; }
    applyZoom(animate);
  }

  function showLightboxPhoto(index) {
    var count = gallery.length;
    lbIndex = (index + count) % count;
    var ph = gallery[lbIndex];
    resetZoom(false);
    lbImg.src = ph.url;
    var name = ph.name || options.name || '';
    lbImg.alt = ph.caption || 'Photo of ' + name;
    document.getElementById('lb-caption').textContent = ph.caption || name;
    var place = document.getElementById('lb-place');
    place.hidden = !ph.href;
    if (ph.href) { place.href = ph.href; place.textContent = ph.name; }
    document.getElementById('lb-credit').textContent = ph.credit ? 'Credit: ' + ph.credit : '';
    document.getElementById('lb-count').textContent = count > 1 ? (lbIndex + 1) + ' / ' + count : '';
    document.getElementById('lb-original').href = ph.url;
    document.getElementById('lb-prev').hidden = count < 2;
    document.getElementById('lb-next').hidden = count < 2;
    // Load the neighbors in the background so swiping feels instant.
    if (count > 1) {
      new Image().src = gallery[(lbIndex + 1) % count].url;
      new Image().src = gallery[(lbIndex - 1 + count) % count].url;
    }
  }

  // options: name (used when a photo has none), phone (which hint to show), onClose(last index).
  function openLightbox(photos, index, opts) {
    gallery = photos;
    options = opts || {};
    lbReturnFocus = document.activeElement;
    lb.hidden = false;
    document.body.classList.add('lightbox-open');
    document.getElementById('lb-hint').textContent = options.phone
      ? 'Swipe for more · pinch or double-tap to zoom'
      : '← → for more · scroll or double-click to zoom';
    showLightboxPhoto(index);
    document.getElementById('lb-close').focus();
  }

  function closeLightbox() {
    if (lb.hidden) return;
    lb.hidden = true;
    document.body.classList.remove('lightbox-open');
    if (options.onClose) options.onClose(lbIndex);
    if (lbReturnFocus && lbReturnFocus.focus) lbReturnFocus.focus();
  }

  function lightboxStep(delta) {
    if (gallery.length > 1) showLightboxPhoto(lbIndex + delta);
  }

  document.getElementById('lb-close').addEventListener('click', closeLightbox);
  document.getElementById('lb-prev').addEventListener('click', function () { lightboxStep(-1); });
  document.getElementById('lb-next').addEventListener('click', function () { lightboxStep(1); });

  // Clicking the dark background (not the photo) closes it. The stage captures the pointer, so every
  // click arrives with the stage as its target: compare the position with the photo instead.
  var gestureMoved = false;
  var lastPointerType = '';
  lbStage.addEventListener('click', function (e) {
    var r = lbImg.getBoundingClientRect();
    var onPhoto = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!onPhoto && !gestureMoved && zoom.scale === 1) closeLightbox();
  });

  lbStage.addEventListener('dblclick', function (e) {
    if (lastPointerType === 'touch') return;   // double-tap is handled in endPointer
    zoomAt(zoom.scale > 1.01 ? 1 : 2.5, e.clientX, e.clientY, true);
  });

  lbStage.addEventListener('wheel', function (e) {
    e.preventDefault();
    zoomAt(zoom.scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY, false);
  }, { passive: false });

  // Touch and mouse: one finger swipes (or pans when zoomed); two fingers pinch.
  var pointers = {};
  var gesture = null;
  var lastTap = 0;

  function pointerList() { return Object.keys(pointers).map(function (k) { return pointers[k]; }); }

  lbStage.addEventListener('pointerdown', function (e) {
    lastPointerType = e.pointerType;
    lbStage.setPointerCapture(e.pointerId);
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var pts = pointerList();
    gestureMoved = pts.length > 1;
    if (pts.length === 2) {
      gesture = {
        type: 'pinch',
        startDist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        startScale: zoom.scale
      };
    } else if (pts.length === 1) {
      gesture = { type: 'drag', startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
    }
  });

  lbStage.addEventListener('pointermove', function (e) {
    if (!pointers[e.pointerId] || !gesture) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var pts = pointerList();
    if (gesture.type === 'pinch' && pts.length === 2) {
      var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      zoomAt(gesture.startScale * dist / gesture.startDist, (pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2, false);
    } else if (gesture.type === 'drag') {
      if (Math.abs(e.clientX - gesture.startX) > 6 || Math.abs(e.clientY - gesture.startY) > 6) gesture.moved = gestureMoved = true;
      if (zoom.scale > 1.01) {
        zoom.x += e.clientX - gesture.lastX;
        zoom.y += e.clientY - gesture.lastY;
        applyZoom(false);
      } else {
        // Follow the finger a little so the swipe feels connected.
        lbImg.style.transition = 'none';
        lbImg.style.transform = 'translate(' + (e.clientX - gesture.startX) * 0.6 + 'px,' + Math.max(0, e.clientY - gesture.startY) * 0.6 + 'px)';
      }
      gesture.lastX = e.clientX;
      gesture.lastY = e.clientY;
    }
  });

  function endPointer(e) {
    if (!pointers[e.pointerId]) return;
    delete pointers[e.pointerId];
    if (!gesture) return;
    if (gesture.type === 'pinch') {
      if (pointerList().length === 0) gesture = null;
      if (zoom.scale < 1.05) resetZoom(true);
      return;
    }
    var dx = e.clientX - gesture.startX;
    var dy = e.clientY - gesture.startY;
    var wasMoved = gesture.moved;
    gesture = null;
    if (zoom.scale > 1.01) return;
    if (!wasMoved && e.pointerType === 'touch') {
      // Double-tap to zoom on touch screens.
      var now = Date.now();
      if (now - lastTap < 300) { zoomAt(2.5, e.clientX, e.clientY, true); lastTap = 0; return; }
      lastTap = now;
    }
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) lightboxStep(dx < 0 ? 1 : -1);
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) closeLightbox();
    else resetZoom(true); // snap back
  }
  lbStage.addEventListener('pointerup', endPointer);
  lbStage.addEventListener('pointercancel', endPointer);

  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    // Escape stops here, so it doesn't also close what is behind the photo.
    if (e.key === 'Escape') { closeLightbox(); e.stopImmediatePropagation(); }
    else if (e.key === 'ArrowRight') { lightboxStep(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { lightboxStep(-1); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') zoomAt(zoom.scale * 1.4, innerWidth / 2, innerHeight / 2, true);
    else if (e.key === '-') zoomAt(zoom.scale / 1.4, innerWidth / 2, innerHeight / 2, true);
  });

  window.CollieryLightbox = { open: openLightbox };
})();
