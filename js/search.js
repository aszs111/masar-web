// البحث وبطاقة المكان
'use strict';
(() => {
  const box = M.$('#results'), q = M.$('#q');
  let pin = null;

  // إحداثيات مكتوبة: 24.71, 46.67 أو 24.71 46.67 أو ٢٤٫٧١، ٤٦٫٦٧
  M.parseCoords = s => {
    const t = s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[،,;]/g, ' ');
    const m = t.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s+(-?\d{1,3}(?:\.\d+)?)\s*$/);
    if (!m) return null;
    const a = +m[1], b = +m[2];
    return Math.abs(a) <= 90 && Math.abs(b) <= 180 ? [a, b] : null;
  };

  const hist = () => M.store.get('searchHist', []);
  const addHist = s => { const h = hist().filter(x => x !== s); h.unshift(s); M.store.set('searchHist', h.slice(0, 12)); };

  function showList(items) {
    if (!items.length) { box.innerHTML = '<div class="row mute">ما وجدت شيئًا</div>'; box.hidden = false; return; }
    box.innerHTML = items.map((it, i) => `<button class="row" data-i="${i}">${M.esc(it.name)}<small>${M.esc(it.sub || '')}</small></button>`).join('');
    box.hidden = false;
    box.querySelectorAll('.row[data-i]').forEach(b => b.onclick = () => { box.hidden = true; items[+b.dataset.i].go(); });
  }

  function showHist() {
    const h = hist(); if (!h.length || q.value) return;
    showList(h.map(s => ({ name: '🕘 ' + s, go: () => { q.value = s; run(s); } })));
  }
  q.addEventListener('focus', showHist);
  q.addEventListener('input', () => { if (!q.value) showHist(); });
  document.addEventListener('pointerdown', e => { if (!M.$('#top').contains(e.target)) box.hidden = true; });

  async function run(s) {
    s = s.trim(); if (!s) return;
    addHist(s);
    const c = M.parseCoords(s);
    if (c) { M.showPlace({ name: 'إحداثيات', lat: c[0], lon: c[1] }); return; }
    box.innerHTML = '<div class="row mute">أبحث…</div>'; box.hidden = false;
    const ce = M.map.getCenter(), b = M.map.getBounds().pad(4);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&accept-language=ar&limit=12&q=${encodeURIComponent(s)}` +
        `&viewbox=${b.getWest()},${b.getNorth()},${b.getEast()},${b.getSouth()}`;
      const r = await M.json(url);
      r.sort((x, y) => M.dist([ce.lat, ce.lng], [+x.lat, +x.lon]) - M.dist([ce.lat, ce.lng], [+y.lat, +y.lon]));
      const here = M.here();
      showList(r.map(p => {
        const name = p.name || p.display_name.split('،')[0].split(',')[0];
        const sub = p.display_name.replace(name, '').replace(/^[،,\s]+/, '').slice(0, 90) + ' · ' + M.fmtDist(M.dist(here, [+p.lat, +p.lon]));
        return { name, sub, go: () => M.showPlace({ name, lat: +p.lat, lon: +p.lon, sub: p.display_name }) };
      }));
    } catch { box.innerHTML = '<div class="row mute">تعذّر البحث، تأكد من الإنترنت</div>'; }
  }
  M.$('#searchForm').onsubmit = e => { e.preventDefault(); q.blur(); run(q.value); };

  // بطاقة المكان
  M.showPlace = (p, zoom = true) => {
    if (pin) pin.remove();
    pin = L.marker([p.lat, p.lon], { icon: L.divIcon({ className: '', html: '<div class="pin">📍</div>', iconSize: [28, 28], iconAnchor: [14, 28] }) }).addTo(M.map);
    if (zoom) M.map.setView([p.lat, p.lon], Math.max(M.map.getZoom(), 15));
    if (M.tool) M.closeTool();
    const d = M.me ? ' · يبعد ' + M.fmtDist(M.dist(M.here(), [p.lat, p.lon])) : '';
    M.sheet(p.name, `
      <div class="mute">${M.esc(p.sub || '')}</div>
      <div class="mute" dir="ltr" style="text-align:right">${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}${M.esc(d)}</div>
      <div class="btns">
        <button class="btn pri" id="pGo">↱ طريق إلى هنا</button>
        <button class="btn" id="pSave">★ احفظ</button>
        <button class="btn" id="pCopy">نسخ الإحداثيات</button>
        <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${p.lat},${p.lon}">خرائط Google</a>
      </div>`);
    M.$('#pGo').onclick = () => M.routeTo(p);
    M.$('#pSave').onclick = () => M.addFav(p);
    M.$('#pCopy').onclick = () => M.copy(`${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`);
    M.$('#sheetClose').onclick = () => { M.hideSheet(); pin?.remove(); pin = null; };
  };

  // ضغطة مطوّلة (أو زر الفأرة الأيمن) على الخريطة = بطاقة النقطة
  M.map.on('contextmenu', e => {
    if (M.tool === 'measure' || M.tool === 'area') return;
    const p = { name: 'نقطة على الخريطة', lat: e.latlng.lat, lon: e.latlng.lng };
    M.showPlace(p, false);
    M.placeName(p.lat, p.lon, 16).then(n => { if (n) M.$('#sheetTitle').textContent = n; p.name = n || p.name; });
  });
})();
