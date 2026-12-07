// الطريق: من موقعي (أو نقطة) إلى الوجهة، بالسيارة، مع البدائل والتعليمات
'use strict';
(() => {
  let line = null, alts = [], dest = null, from = null, routes = [], sel = 0;
  const TURN = {
    'turn': 'انعطف', 'new name': 'تابع', 'depart': 'انطلق', 'arrive': 'وصلت', 'merge': 'اندمج', 'on ramp': 'ادخل المنحدر',
    'off ramp': 'اخرج من المخرج', 'fork': 'عند التفرع', 'end of road': 'في نهاية الطريق', 'continue': 'تابع',
    'roundabout': 'في الدوار', 'rotary': 'في الدوار', 'roundabout turn': 'في الدوار', 'notification': 'تابع', 'exit roundabout': 'اخرج من الدوار', 'exit rotary': 'اخرج من الدوار',
  };
  const MOD = { 'uturn': 'دوران للخلف', 'sharp right': 'يمينًا بحدة', 'right': 'يمينًا', 'slight right': 'يمينًا قليلًا', 'straight': 'إلى الأمام', 'slight left': 'يسارًا قليلًا', 'left': 'يسارًا', 'sharp left': 'يسارًا بحدة' };
  const say = s => {
    const t = s.maneuver.type, m = s.maneuver.modifier;
    let txt = TURN[t] || 'تابع';
    if (t === 'roundabout' || t === 'rotary') txt += s.maneuver.exit ? ' خذ المخرج ' + M.ar(s.maneuver.exit) : '';
    else if (m && t !== 'arrive' && t !== 'depart') txt += ' ' + (MOD[m] || '');
    if (s.name) txt += ' إلى ' + s.name;
    return txt;
  };

  function clear() { [line, ...alts].forEach(l => l?.remove()); line = null; alts = []; }

  function draw() {
    clear();
    routes.forEach((r, i) => {
      if (i === sel) return;
      const l = L.geoJSON(r.geometry, { style: { color: '#78909c', weight: 6, opacity: .8 } }).addTo(M.map);
      l.on('click', () => { sel = i; draw(); panel(); });
      alts.push(l);
    });
    const r = routes[sel];
    line = L.featureGroup([
      L.geoJSON(r.geometry, { style: { color: '#ffffff', weight: 10, opacity: 1 } }),
      L.geoJSON(r.geometry, { style: { color: '#1565c0', weight: 6, opacity: 1 } }),
    ]).addTo(M.map);
  }

  function panel() {
    const r = routes[sel];
    const steps = r.legs.flatMap(l => l.steps).filter(s => s.distance > 0 || s.maneuver.type === 'arrive');
    M.sheet('الطريق إلى ' + (dest.name || 'الوجهة'), `
      <div class="big">${M.fmtTime(r.duration)} · ${M.fmtDist(r.distance)}</div>
      <div class="mute">من ${M.esc(from.name)}${routes.length > 1 ? ' · ' + M.ar(routes.length) + ' طرق (اضغط الرمادي للتبديل)' : ''}</div>
      <div class="btns">
        ${routes.map((x, i) => `<button class="btn ${i === sel ? 'pri' : ''}" data-r="${i}">${M.fmtTime(x.duration)} · ${M.fmtDist(x.distance)}</button>`).join('')}
      </div>
      <div class="btns">
        <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${dest.lat},${dest.lon}">افتح في خرائط Google</a>
        <button class="btn" id="rFrom">ابدأ من وسط الخريطة</button>
      </div>
      <div class="list">${steps.map(s => `<div>${M.esc(say(s))}<span class="mute"> · ${M.fmtDist(s.distance)}</span></div>`).join('')}</div>
      <p class="mute">الطريق من خادم OSRM التجريبي (للاستعمال الخفيف).</p>`);
    M.$('#sheetBody').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { sel = +b.dataset.r; draw(); panel(); });
    M.$('#rFrom').onclick = () => { const c = M.map.getCenter(); go({ name: 'وسط الخريطة', lat: c.lat, lon: c.lng }); };
    M.$('#sheetClose').onclick = () => { clear(); M.hideSheet(); };
  }

  async function go(f) {
    from = f;
    M.sheet('الطريق', '<div class="mute">أحسب الطريق…</div>');
    try {
      const u = `https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${dest.lon},${dest.lat}?overview=full&geometries=geojson&steps=true&alternatives=true`;
      const j = await M.json(u);
      if (j.code !== 'Ok' || !j.routes?.length) throw new Error(j.code);
      routes = j.routes; sel = 0; draw(); panel();
      M.map.fitBounds(line.getBounds(), { padding: [40, 40], paddingBottomRight: [40, 260] });
    } catch {
      M.sheet('الطريق', `<p>تعذّر حساب الطريق بالسيارة. قد تكون الوجهة في البر بعيدًا عن الطرق.</p>
        <div class="big">${M.fmtDist(M.dist([from.lat, from.lon], [dest.lat, dest.lon]))}</div>
        <div class="mute">مسافة مستقيمة نحو ${M.dir8(M.bearing([from.lat, from.lon], [dest.lat, dest.lon]))}</div>`);
      clear();
      line = L.polyline([[from.lat, from.lon], [dest.lat, dest.lon]], { color: '#1565c0', dashArray: '8 8', weight: 4 }).addTo(M.map);
    }
  }

  M.routeTo = p => {
    dest = p;
    if (M.me) return go({ name: 'موقعك', lat: M.me.lat, lon: M.me.lon });
    M.startLoc();
    M.sheet('الطريق', '<div class="mute">أحدد موقعك… (أو ابدأ من وسط الخريطة)</div><div class="btns"><button class="btn" id="rC">من وسط الخريطة</button></div>');
    M.$('#rC').onclick = () => { const c = M.map.getCenter(); go({ name: 'وسط الخريطة', lat: c.lat, lon: c.lng }); };
    const wait = () => { M.onLoc = M.onLoc.filter(f => f !== wait); if (dest === p && !from) go({ name: 'موقعك', lat: M.me.lat, lon: M.me.lon }); };
    from = null; M.onLoc.push(wait);
  };

  M.tools.route = {
    title: 'الطريق',
    open(b) {
      b.innerHTML = `<p>ابحث عن وجهتك من المربع في الأعلى ثم اضغط «طريق إلى هنا»، أو اضغط مطوّلًا على أي نقطة في الخريطة.</p>
        ${M.favs().length ? '<p class="mute">أو اختر من المفضلة:</p><div class="list">' + M.favs().map((f, i) => `<button class="row" data-f="${i}">★ ${M.esc(f.name)}</button>`).join('') + '</div>' : ''}`;
      b.querySelectorAll('[data-f]').forEach(x => x.onclick = () => M.routeTo(M.favs()[+x.dataset.f]));
    },
    close() { },
  };
})();
