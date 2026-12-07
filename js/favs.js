// المفضلة: تُحفظ في هذا المتصفح، مع تصدير واستيراد (GPX/JSON) للنقل بين الأجهزة
'use strict';
(() => {
  M.favs = () => M.store.get('favs', []);
  const put = l => { M.store.set('favs', l); drawAll(); };
  let grp = null;
  function drawAll() {
    grp?.remove(); grp = L.layerGroup().addTo(M.map);
    M.favs().forEach(f => {
      L.marker([f.lat, f.lon], { icon: L.divIcon({ className: '', html: '<div class="pin" style="font-size:22px">⭐</div>', iconSize: [22, 22], iconAnchor: [11, 20] }), title: f.name })
        .on('click', () => f.shape ? M.showShape(f.shape) : M.showPlace(f)).addTo(grp);
    });
  }
  M.addFav = p => {
    const name = (window.prompt ? prompt('اسم المكان', p.name) : p.name);
    if (name === null) return;
    const l = M.favs(); l.unshift({ name: name || p.name, lat: p.lat, lon: p.lon, shape: p.shape, t: Date.now() }); put(l);
    M.toast('حُفظ في المفضلة');
  };

  const gpx = () => `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Masar" xmlns="http://www.topografix.com/GPX/1/1">\n` +
    M.favs().map(f => `<wpt lat="${f.lat}" lon="${f.lon}"><name>${M.esc(f.name)}</name></wpt>`).join('\n') + '\n</gpx>';

  function panel() {
    const l = M.favs();
    M.sheet('المفضلة', `
      ${l.length ? '<div class="list">' + l.map((f, i) => `<div style="display:flex;align-items:center;gap:6px">
        <button class="row" style="border:0;flex:1" data-o="${i}">${f.shape ? '📐' : '⭐'} ${M.esc(f.name)}<small>${M.here() ? M.fmtDist(M.dist(M.here(), [f.lat, f.lon])) : ''}</small></button>
        <button class="ico" data-g="${i}" title="طريق">↱</button><button class="ico" data-d="${i}" title="حذف">🗑</button></div>`).join('') + '</div>'
        : '<p>ما حفظت أماكن بعد. اضغط مطوّلًا على الخريطة أو ابحث عن مكان ثم «احفظ».</p>'}
      <div class="btns">
        <button class="btn" id="fGpx" ${l.length ? '' : 'disabled'}>تصدير GPX</button>
        <button class="btn" id="fJson" ${l.length ? '' : 'disabled'}>نسخة احتياطية</button>
        <label class="btn">استيراد GPX/JSON<input type="file" id="fIn" accept=".gpx,.json,application/json,application/gpx+xml" hidden></label>
      </div>
      <p class="mute">المفضلة محفوظة في هذا المتصفح. انقلها لجهاز آخر بالتصدير ثم الاستيراد، أو افتح ملف GPX من تطبيق «مسار».</p>`);
    const b = M.$('#sheetBody');
    b.querySelectorAll('[data-o]').forEach(x => x.onclick = () => { const f = l[+x.dataset.o]; f.shape ? M.showShape(f.shape) : M.showPlace(f); });
    b.querySelectorAll('[data-g]').forEach(x => x.onclick = () => M.routeTo(l[+x.dataset.g]));
    b.querySelectorAll('[data-d]').forEach(x => x.onclick = () => { const k = M.favs(); k.splice(+x.dataset.d, 1); put(k); panel(); });
    M.$('#fGpx').onclick = () => M.download('masar-favorites.gpx', gpx(), 'application/gpx+xml');
    M.$('#fJson').onclick = () => M.download('masar-favorites.json', JSON.stringify(M.favs()), 'application/json');
    M.$('#fIn').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const t = await f.text(); let add = [];
      try {
        if (t.trim().startsWith('[')) add = JSON.parse(t).filter(x => isFinite(x.lat) && isFinite(x.lon));
        else {
          const d = new DOMParser().parseFromString(t, 'application/xml');
          add = [...d.querySelectorAll('wpt')].map(w => ({ name: w.querySelector('name')?.textContent || 'نقطة', lat: +w.getAttribute('lat'), lon: +w.getAttribute('lon') }));
          d.querySelectorAll('Placemark').forEach(p => { const c = p.querySelector('Point coordinates')?.textContent.trim().split(','); if (c) add.push({ name: p.querySelector('name')?.textContent || 'نقطة', lat: +c[1], lon: +c[0] }); });
        }
      } catch { }
      if (!add.length) return M.toast('ما وجدت نقاطًا في الملف');
      put([...add, ...M.favs()]); M.toast('أُضيف ' + M.ar(add.length) + ' مكان'); panel();
    };
    M.$('#sheetClose').onclick = () => M.closeTool();
  }
  M.tools.favs = { title: 'المفضلة', open: panel, close() { } };
  drawAll();
})();
