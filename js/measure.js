// قياس المسافة والمساحة — مثل التطبيق: نقاط حرة، زر شفاف «انتهيت»، تحريك النقاط بالسحب، مربع المنتصف يضيف نقطة،
// طول كل ضلع مكتوب بموازاة خطه، الإغلاق التلقائي، القياس بالمشي، والحفظ والتصدير
'use strict';
(() => {
  let pts = [], closed = false, done = false, walk = false, layer = null;
  const CLOSE_M = 15;

  const ringClosed = () => closed && pts.length >= 3;
  const segs = () => { const n = pts.length, k = ringClosed() ? n : n - 1; return Array.from({ length: Math.max(0, k) }, (_, i) => [i, (i + 1) % n]); };
  const total = () => segs().reduce((s, [a, b]) => s + M.dist(pts[a], pts[b]), 0);
  const area = () => {
    if (!ringClosed()) return 0;
    const lat0 = M.rad(pts.reduce((s, p) => s + p[0], 0) / pts.length);
    const xy = pts.map(p => [M.rad(p[1]) * M.R * Math.cos(lat0), M.rad(p[0]) * M.R]);
    let s = 0; xy.forEach((p, i) => { const q = xy[(i + 1) % xy.length]; s += p[0] * q[1] - q[0] * p[1]; });
    return Math.abs(s) / 2;
  };
  const sides = () => {
    const c = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
    return segs().map(([a, b]) => {
      const m = [(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2];
      const SIDE = { 'الشمال': 'الشمالي', 'الشمال الشرقي': 'الشمالي الشرقي', 'الشرق': 'الشرقي', 'الجنوب الشرقي': 'الجنوبي الشرقي',
        'الجنوب': 'الجنوبي', 'الجنوب الغربي': 'الجنوبي الغربي', 'الغرب': 'الغربي', 'الشمال الغربي': 'الشمالي الغربي' };
      return { a, b, len: M.dist(pts[a], pts[b]), label: 'الضلع ' + SIDE[M.dir8(M.bearing(c, m))] };
    });
  };

  let lg = null;
  function draw() { layer?.remove(); layer = L.layerGroup().addTo(M.map); lg = L.layerGroup().addTo(layer); drawLines(); drawPoints(); }
  function drawLines() {
    lg.clearLayers();
    const layer = lg;
    if (pts.length >= 2) {
      const ll = ringClosed() ? [...pts, pts[0]] : pts;
      L.polyline(ll, { color: '#fff', weight: 7, interactive: false }).addTo(layer);
      L.polyline(ll, { color: '#7b1fa2', weight: 4, dashArray: '12 7', interactive: false }).addTo(layer);
      if (ringClosed()) L.polygon(pts, { color: '#7b1fa2', weight: 0, fillOpacity: .12, interactive: false }).addTo(layer);
    }
    // طول كل ضلع موازيًا لخطه
    segs().forEach(([a, b]) => {
      const pa = M.map.latLngToContainerPoint(pts[a]), pb = M.map.latLngToContainerPoint(pts[b]);
      let ang = Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180 / Math.PI;
      if (ang > 90) ang -= 180; else if (ang < -90) ang += 180;
      const r = (ang - 90) * Math.PI / 180, off = 16;
      const mid = M.map.containerPointToLatLng([(pa.x + pb.x) / 2 + Math.cos(r) * off, (pa.y + pb.y) / 2 + Math.sin(r) * off]);
      L.marker(mid, { interactive: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="len" style="transform:translate(-50%,-50%) rotate(${ang}deg)">${M.fmtDist(M.dist(pts[a], pts[b]))}</div>` }) }).addTo(layer);
      if (!walk) {
        const m = L.marker([(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2], { icon: L.divIcon({ className: '', html: '<div class="mid"></div>', iconSize: [12, 12] }) }).addTo(layer);
        m.on('click', e => { L.DomEvent.stop(e); pts.splice(a + 1, 0, [m.getLatLng().lat, m.getLatLng().lng]); update(); });
      }
    });
  }
  function drawPoints() {
    pts.forEach((p, i) => {
      const mk = L.marker(p, { draggable: true, icon: L.divIcon({ className: '', html: `<div class="num">${M.ar(i + 1)}</div>`, iconSize: [24, 24] }) }).addTo(layer);
      mk.on('drag', e => { pts[i] = [e.latlng.lat, e.latlng.lng]; drawLight(); });
      mk.on('dragend', () => update());
      mk.on('contextmenu', e => { L.DomEvent.stop(e); pts.splice(i, 1); if (pts.length < 3) closed = false; update(); });
    });
  }
  let raf = 0;
  const drawLight = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { drawLines(); bar(); }); };

  function update() {
    if (!closed && pts.length >= 4 && M.dist(pts[pts.length - 1], pts[0]) <= CLOSE_M && total() > 4 * CLOSE_M) {
      pts.pop(); closed = true; walk = false; M.toast('رجعت لنقطة البداية: أُغلق الشكل');
    }
    draw(); bar(); if (done) panel();
  }

  function bar() {
    const f = M.$('#float');
    if (done) { f.hidden = true; return; }
    const v = pts.length >= 2 ? ' · ' + (ringClosed() ? M.fmtArea(area()) : M.fmtDist(total())) : '';
    f.innerHTML = `<button class="glass" id="mDone">✓ انتهيت${v}</button>
      ${pts.length ? '<button class="glass c" id="mUndo" title="تراجع">↶</button>' : ''}
      <button class="glass c" id="mWalk" title="القياس بالمشي" style="${walk ? 'background:#2e7d32cc' : ''}">🚶</button>
      <button class="glass c" id="mX" title="إغلاق">✕</button>`;
    f.hidden = false;
    M.$('#mDone').onclick = () => { done = true; walk = false; panel(); bar(); };
    if (M.$('#mUndo')) M.$('#mUndo').onclick = () => { pts.pop(); if (pts.length < 3) closed = false; update(); };
    M.$('#mWalk').onclick = () => { walk = !walk; if (walk) { M.startLoc(); M.toast('القياس بالمشي: نقطة كل ٥ م من موقعك'); } update(); };
    M.$('#mX').onclick = () => M.closeTool();
  }

  function panel() {
    const s = ringClosed() ? sides() : [];
    M.sheet('قياس المسافة والمساحة', `
      ${pts.length < 2 ? '<p>ضع نقطتين على الأقل.</p>' : ringClosed()
        ? `<div class="big">${M.fmtArea(area())}</div><div class="mute">المساحة · المحيط ${M.fmtDist(total())}</div>`
        : `<div class="big">${M.fmtDist(total())}</div><div class="mute">الطول الكلي</div>`}
      <table>${ringClosed() ? s.map(x => `<tr><td>${x.label} (${M.ar(x.a + 1)}←${M.ar(x.b + 1)})</td><td class="n">${M.fmtDist(x.len)}</td></tr>`).join('')
        : segs().map(([a, b]) => `<tr><td>من ${M.ar(a + 1)} إلى ${M.ar(b + 1)} · نحو ${M.dir8(M.bearing(pts[a], pts[b]))}</td><td class="n">${M.fmtDist(M.dist(pts[a], pts[b]))}</td></tr>`).join('')}</table>
      <div class="btns">
        ${pts.length >= 3 ? `<button class="btn ${closed ? 'pri' : ''}" id="mClose">${closed ? 'شكل مغلق ✓' : 'إغلاق الشكل'}</button>` : ''}
        <button class="btn" id="mMore">✏️ متابعة الرسم</button>
        <button class="btn" id="mSave">★ حفظ</button>
        <button class="btn" id="mKml">تنزيل KML</button>
        <button class="btn" id="mGpx">GPX</button>
        <button class="btn" id="mCopy">نسخ النتيجة</button>
      </div>
      <p class="mute">اسحب أي نقطة لتحريكها، واضغط المربع بين نقطتين لإضافة نقطة، وضغطة مطوّلة على نقطة تحذفها.</p>`);
    const q = id => M.$(id);
    if (q('#mClose')) q('#mClose').onclick = () => { closed = !closed; update(); };
    q('#mMore').onclick = () => { done = false; M.hideSheet(); bar(); };
    q('#mSave').onclick = () => M.addFav({ name: ringClosed() ? 'أرض ' + M.fmtArea(area()) : 'قياس ' + M.fmtDist(total()), lat: pts[0][0], lon: pts[0][1], shape: { pts, closed: ringClosed() } });
    q('#mKml').onclick = () => M.download('masar-measure.kml', kml(), 'application/vnd.google-earth.kml+xml');
    q('#mGpx').onclick = () => M.download('masar-measure.gpx', gpx(), 'application/gpx+xml');
    q('#mCopy').onclick = () => M.copy(summary());
    q('#sheetClose').onclick = () => M.closeTool();
  }
  const summary = () => (ringClosed() ? 'المساحة ' + M.fmtArea(area()) + '\nالمحيط ' + M.fmtDist(total()) + '\n' + sides().map(x => x.label + ': ' + M.fmtDist(x.len)).join('\n')
    : 'الطول ' + M.fmtDist(total())) + '\n' + pts.map((p, i) => (i + 1) + ': ' + p[0].toFixed(6) + ', ' + p[1].toFixed(6)).join('\n');
  const kml = () => {
    const ll = (ringClosed() ? [...pts, pts[0]] : pts).map(p => p[1] + ',' + p[0]).join(' ');
    return `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>مسار — قياس</name><description>${M.esc(summary())}</description>
<Placemark><name>${ringClosed() ? 'أرض' : 'قياس'}</name>${ringClosed() ? `<Polygon><outerBoundaryIs><LinearRing><coordinates>${ll}</coordinates></LinearRing></outerBoundaryIs></Polygon>` : `<LineString><coordinates>${ll}</coordinates></LineString>`}</Placemark>
${pts.map((p, i) => `<Placemark><name>نقطة ${i + 1}</name><Point><coordinates>${p[1]},${p[0]}</coordinates></Point></Placemark>`).join('')}</Document></kml>`;
  };
  const gpx = () => `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Masar" xmlns="http://www.topografix.com/GPX/1/1">
${pts.map((p, i) => `<wpt lat="${p[0]}" lon="${p[1]}"><name>نقطة ${i + 1}</name></wpt>`).join('')}
<trk><name>قياس</name><trkseg>${(ringClosed() ? [...pts, pts[0]] : pts).map(p => `<trkpt lat="${p[0]}" lon="${p[1]}"/>`).join('')}</trkseg></trk></gpx>`;

  const onClick = e => { if (M.tool !== 'measure') return; if (done) return; pts.push([e.latlng.lat, e.latlng.lng]); update(); };
  const onZoom = () => { if (M.tool === 'measure') draw(); };
  const onLoc = me => {
    if (M.tool !== 'measure' || !walk || (me.acc || 0) > 25) return;
    const last = pts[pts.length - 1];
    if (!last || M.dist(last, [me.lat, me.lon]) >= 5) { pts.push([me.lat, me.lon]); update(); }
  };
  M.onLoc.push(onLoc);

  M.tools.measure = {
    title: 'قياس المسافة والمساحة',
    open() {
      pts = []; closed = false; done = false; walk = false;
      M.hideSheet(); bar(); draw();
      M.map.on('click', onClick); M.map.on('zoomend', onZoom);
      M.toast('اضغط على الخريطة لوضع النقاط بحرية، ثم «انتهيت»');
    },
    close() { M.map.off('click', onClick); M.map.off('zoomend', onZoom); layer?.remove(); layer = null; walk = false; },
  };
  M.showShape = s => { M.openTool('measure'); pts = s.pts.map(p => [...p]); closed = s.closed; done = true; update(); M.map.fitBounds(L.latLngBounds(pts), { padding: [40, 40] }); };
})();
