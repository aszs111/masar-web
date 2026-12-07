// تحديد منطقة على الخريطة: ضغطتان لزاويتين، ثم الخدمات: المساحة، أكثف غطاء نباتي، أكثر أمطار، تغيرات الأرض
'use strict';
(() => {
  let c1 = null, rect = null, mark = null, area = null; // area = [w,s,e,n]

  const onClick = e => {
    if (M.tool !== 'area') return;
    if (!c1 || area) { c1 = e.latlng; area = null; rect?.remove(); mark?.remove(); rect = L.circleMarker(c1, { radius: 6, color: '#ef6c00' }).addTo(M.map); M.toast('اضغط الزاوية المقابلة'); return; }
    const b = L.latLngBounds(c1, e.latlng);
    rect.remove(); rect = L.rectangle(b, { color: '#ef6c00', weight: 2, fillOpacity: .08 }).addTo(M.map);
    area = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
    sheet();
  };

  const size = () => {
    const w = M.dist([area[1], area[0]], [area[1], area[2]]), h = M.dist([area[1], area[0]], [area[3], area[0]]);
    return { w, h };
  };

  function sheet(extra = '') {
    const { w, h } = size();
    M.sheet('المنطقة المحددة', `
      <div class="mute">عرضها ${M.fmtDist(w)} وطولها ${M.fmtDist(h)} · مساحتها ${M.fmtArea(w * h)}</div>
      <div class="btns">
        <button class="btn" id="aGreen">🌿 أكثف منطقة غطاء نباتي أخضر</button>
        <button class="btn" id="aRain">💧 أكثر منطقة كمية أمطار</button>
        <button class="btn" id="aEarth">🛰 تغيرات الأرض فيها</button>
        <button class="btn" id="aNew">⬚ منطقة أخرى</button>
      </div>
      <div id="aOut">${extra}</div>`);
    M.$('#aGreen').onclick = green;
    M.$('#aRain').onclick = rain;
    M.$('#aEarth').onclick = () => { const b = area; M.closeTool(); M.openEarth(b); };
    M.$('#aNew').onclick = () => { c1 = null; area = null; rect?.remove(); mark?.remove(); M.hideSheet(); M.toast('اضغط الزاوية الأولى'); };
    M.$('#sheetClose').onclick = () => M.closeTool();
  }
  const out = h => { const o = M.$('#aOut'); if (o) o.innerHTML = h; };
  const goBtn = (lat, lon, name) => `<div class="btns"><button class="btn pri" id="aGo">اذهب للموقع</button><button class="btn" id="aRoute">↱ طريق إليه</button></div>`;
  const bindGo = (lat, lon, name) => {
    mark?.remove();
    mark = L.marker([lat, lon], { icon: L.divIcon({ className: '', html: '<div class="pin">📍</div>', iconSize: [28, 28], iconAnchor: [14, 28] }) }).addTo(M.map);
    M.$('#aGo').onclick = () => M.map.setView([lat, lon], 15);
    M.$('#aRoute').onclick = () => M.routeTo({ name, lat, lon });
  };

  async function green() {
    out('<p class="mute">أحسب الخضرة من صور القمر الصناعي…</p>');
    try {
      const now = new Date(), from = new Date(now - 45 * 864e5);
      const sc = (await M.scenes(area, from, now, 30)).sort((a, b) => a.cloud - b.cloud || b.date - a.date);
      if (!sc.length) return out('<p>ما فيه صورة صافية بآخر ٤٥ يومًا.</p>');
      const g = await M.densestGreen(sc[0], area);
      if (!g) return out('<p>ما قدرت أحسب الخضرة لهذه المنطقة.</p>');
      out(`<p><b>أكثف خضرة: ${M.greenLevel(g.ndvi)}</b> (مؤشر ${M.ar(g.ndvi.toFixed(2))})<br>نسبة الخضرة الجيدة بالمنطقة: ${M.ar(g.goodPct)}٪<br>
        <span class="mute">من صورة سنتنل-٢ بتاريخ ${M.dateAr(g.date)}</span></p>` + goBtn());
      bindGo(g.lat, g.lon, 'أكثف خضرة');
    } catch (e) { console.warn(e); out('<p>تعذّر الوصول لصور القمر الصناعي. تأكد من الإنترنت وجرّب منطقة أصغر.</p>'); }
  }

  async function rain() {
    out('<p class="mute">أجمع كميات المطر لآخر ٣٠ يومًا…</p>');
    const n = 6, pts = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++)
      pts.push([area[1] + (i + .5) / n * (area[3] - area[1]), area[0] + (j + .5) / n * (area[2] - area[0])]);
    try {
      const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + pts.map(p => p[0].toFixed(4)).join(',') + '&longitude=' + pts.map(p => p[1].toFixed(4)).join(',') +
        '&daily=precipitation_sum&past_days=30&forecast_days=1&timezone=auto';
      let j = await M.json(u); if (!Array.isArray(j)) j = [j];
      const today = new Date().toISOString().slice(0, 10);
      let best = -1, bi = 0, tot = 0, from = '', to = '';
      j.forEach((o, i) => {
        let s = 0; (o.daily?.time || []).forEach((t, k) => { if (t > today) return; from = from && from < t ? from : t; to = to > t ? to : t; s += o.daily.precipitation_sum[k] || 0; });
        tot += s; if (s > best) { best = s; bi = i; }
      });
      if (best < .1) return out('<p>ما نزل مطر يُذكر بالمنطقة بآخر ٣٠ يومًا.</p>');
      out(`<p><b>أكثر مطر: ${M.ar(best.toFixed(1))} ملم</b><br>متوسط المنطقة: ${M.ar((tot / j.length).toFixed(1))} ملم<br>
        <span class="mute">من ${M.ar(from)} إلى ${M.ar(to)} (تقديري من Open-Meteo)</span></p>` + goBtn());
      bindGo(pts[bi][0], pts[bi][1], 'أكثر مطر');
    } catch { out('<p>تعذّر جلب الأمطار. تأكد من الإنترنت.</p>'); }
  }

  M.tools.area = {
    title: 'تحديد منطقة',
    open() { c1 = null; area = null; M.hideSheet(); M.map.on('click', onClick); M.toast('اضغط الزاوية الأولى للمنطقة على الخريطة'); },
    close() { M.map.off('click', onClick); rect?.remove(); mark?.remove(); rect = mark = null; },
  };
})();
