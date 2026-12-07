// تغيرات الأرض: صور سنتنل-٢ الحقيقية للمكان بالتواريخ، تقدّم وتأخّر، وحفظ الصورة بالاسم والتاريخ
'use strict';
(() => {
  let box = null, list = [], idx = 0, overlay = null, canvas = null, place = '', opacity = 1, busy = false;

  const viewBox = () => {
    const b = M.map.getBounds();
    // نحدّ الحجم: الصور الكبيرة ثقيلة على المتصفح
    const c = b.getCenter(), dLat = Math.min(b.getNorth() - c.lat, .12), dLon = Math.min(b.getEast() - c.lng, .12 / Math.cos(M.rad(c.lat)));
    return [c.lng - dLon, c.lat - dLat, c.lng + dLon, c.lat + dLat];
  };

  async function load(b) {
    box = b; list = []; idx = 0;
    M.sheet('تغيرات الأرض', '<p class="mute">أبحث عن صور القمر الصناعي لهذا المكان…</p>');
    M.$('#sheetClose').onclick = () => M.closeTool();
    try {
      const now = new Date(), from = new Date(now - 540 * 864e5);
      const sc = await M.scenes(box, from, now, 25, 300);
      // صورة واحدة لكل يوم
      const seen = new Set();
      list = sc.filter(s => { const d = s.date.toISOString().slice(0, 10); if (seen.has(d)) return false; seen.add(d); return true; });
      if (!list.length) return M.sheet('تغيرات الأرض', '<p>ما وجدت صورًا صافية لهذا المكان بآخر سنة ونصف.</p>');
      M.placeName((box[1] + box[3]) / 2, (box[0] + box[2]) / 2, 12).then(n => { place = n; panel(); });
      show(0);
    } catch (e) { console.warn(e); M.sheet('تغيرات الأرض', '<p>تعذّر الوصول لفهرس صور القمر الصناعي. تأكد من الإنترنت.</p>'); }
  }

  async function show(i) {
    if (busy) return; busy = true; idx = i; panel('أحمّل الصورة…');
    try {
      canvas = await M.trueColor(list[idx], box, Math.min(900, Math.round(innerWidth * devicePixelRatio)));
      overlay?.remove();
      overlay = L.imageOverlay(canvas.toDataURL('image/jpeg', .9), [[box[1], box[0]], [box[3], box[2]]], { opacity }).addTo(M.map);
      panel();
    } catch (e) { console.warn(e); panel('تعذّر تحميل هذه الصورة، جرّب تاريخًا آخر.'); }
    busy = false;
  }

  // أقرب صورة قبل/بعد بفارق يوم أو شهر أو سنة
  const jump = days => {
    const t = list[idx].date.getTime() - days * 864e5; // القائمة من الأحدث للأقدم
    if (days > 0) { const k = list.findIndex(s => s.date.getTime() <= t); if (k >= 0) show(k); else M.toast('لا صور أقدم'); }
    else { let k = -1; for (let j = list.length - 1; j >= 0; j--) if (list[j].date.getTime() >= t) { k = j; break; } if (k >= 0 && k !== idx) show(k); else M.toast('لا صور أحدث'); }
  };

  function panel(msg = '') {
    if (!list.length) return;
    const s = list[idx];
    M.sheet('تغيرات الأرض' + (place ? ' — ' + place : ''), `
      <div class="big">${M.dateAr(s.date)}</div>
      <div class="mute">${M.esc(M.hijri(s.date))} · سحب ${M.ar(Math.round(s.cloud))}٪ · ${M.ar(idx + 1)} من ${M.ar(list.length)}</div>
      ${msg ? `<p class="mute">${M.esc(msg)}</p>` : ''}
      <div class="btns">
        <button class="btn" data-j="365">سنة قبل</button><button class="btn" data-j="30">شهر قبل</button><button class="btn pri" data-j="1">◀ أقدم</button>
        <button class="btn pri" data-j="-1">أحدث ▶</button><button class="btn" data-j="-30">شهر بعد</button><button class="btn" data-j="-365">سنة بعد</button>
      </div>
      <label class="mute">الشفافية</label><input type="range" id="eOp" min="0" max="100" value="${opacity * 100}">
      <div class="btns">
        <button class="btn" id="eSave">⬇ حفظ الصورة</button>
        <button class="btn" id="eHere">📍 هذا المكان الآن</button>
      </div>
      <p class="mute">صور Copernicus Sentinel-2 بدقة ١٠ م. كبّر الخريطة على المكان ثم «هذا المكان الآن».</p>`);
    M.$('#sheetBody').querySelectorAll('[data-j]').forEach(b => b.onclick = () => jump(+b.dataset.j));
    M.$('#eOp').oninput = e => { opacity = e.target.value / 100; overlay?.setOpacity(opacity); };
    M.$('#eSave').onclick = save;
    M.$('#eHere').onclick = () => { overlay?.remove(); overlay = null; place = ''; load(viewBox()); };
    M.$('#sheetClose').onclick = () => M.closeTool();
  }

  // الصورة صافية، وفي أسفلها اسم المكان والتاريخ (ميلادي وهجري)
  function save() {
    if (!canvas) return;
    const s = list[idx], W = canvas.width, band = Math.round(W * .13);
    const c = document.createElement('canvas'); c.width = W; c.height = canvas.height;
    const x = c.getContext('2d'); x.drawImage(canvas, 0, 0);
    const g = x.createLinearGradient(0, c.height - band * 1.6, 0, c.height);
    g.addColorStop(0, '#0000'); g.addColorStop(1, '#000b'); x.fillStyle = g; x.fillRect(0, c.height - band * 1.6, W, band * 1.6);
    x.fillStyle = '#fff'; x.direction = 'rtl'; x.textAlign = 'right';
    x.font = `700 ${Math.round(band * .42)}px Mohanad, Tahoma`; x.fillText(place || 'المكان', W - band * .25, c.height - band * .62);
    x.font = `${Math.round(band * .26)}px Mohanad, Tahoma`; x.fillText(M.dateAr(s.date) + '  ·  ' + M.hijri(s.date), W - band * .25, c.height - band * .2);
    x.textAlign = 'left'; x.direction = 'ltr'; x.font = `${Math.round(band * .16)}px Tahoma`; x.fillStyle = '#fffc';
    x.fillText('Copernicus Sentinel ' + s.date.getFullYear(), band * .2, c.height - band * .2);
    M.download((place || 'المكان') + ' ' + s.date.toISOString().slice(0, 10) + '.jpg', c.toDataURL('image/jpeg', .92));
  }

  let pending = null;
  M.openEarth = b => { pending = b; M.openTool('earth'); };
  M.tools.earth = {
    title: 'تغيرات الأرض',
    open() {
      const b = pending; pending = null;
      if (b) return load(b);
      if (M.map.getZoom() < 10) M.map.setZoom(12);
      setTimeout(() => { if (M.tool === 'earth') load(viewBox()); }, 400);
    },
    close() { overlay?.remove(); overlay = null; list = []; canvas = null; place = ''; },
  };
})();
