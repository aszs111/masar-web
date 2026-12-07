// القبلة وأوقات الصلاة: اتجاه مكة من موقعك وخط على الخريطة، وبوصلة الجوال إن سمح، والأوقات بطريقة الحساب المختارة
'use strict';
(() => {
  const KAABA = [21.4225, 39.8262];
  let line = null, heading = null, listening = false;
  const METHODS = { UmmAlQura: 'أم القرى (السعودية)', MuslimWorldLeague: 'رابطة العالم الإسلامي', Egyptian: 'الهيئة المصرية', Karachi: 'جامعة كراتشي', Dubai: 'دبي', Kuwait: 'الكويت', Qatar: 'قطر', Turkey: 'تركيا', NorthAmerica: 'أمريكا الشمالية', Singapore: 'سنغافورة/إندونيسيا' };
  const NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };

  // خط الدائرة العظمى نحو الكعبة
  const gc = (a, b, n = 64) => {
    const [p1, l1, p2, l2] = [M.rad(a[0]), M.rad(a[1]), M.rad(b[0]), M.rad(b[1])];
    const d = 2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2));
    return Array.from({ length: n + 1 }, (_, i) => {
      const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2), y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2), z = A * Math.sin(p1) + B * Math.sin(p2);
      return [M.deg(Math.atan2(z, Math.hypot(x, y))), M.deg(Math.atan2(y, x))];
    });
  };

  function onOrient(e) {
    let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.absolute && e.alpha != null ? 360 - e.alpha : null);
    if (h == null) return;
    heading = h; const a = M.$('#qArrow'); if (a) a.style.transform = `rotate(${(qib() - heading + 360) % 360}deg)`;
    const t = M.$('#qHint'); if (t) { const diff = ((qib() - heading + 540) % 360) - 180; t.textContent = Math.abs(diff) < 4 ? '✓ أنت باتجاه القبلة' : (diff > 0 ? 'استدر يمينًا ' : 'استدر يسارًا ') + M.ar(Math.round(Math.abs(diff))) + '°'; }
  }
  async function compass() {
    try { if (typeof DeviceOrientationEvent?.requestPermission === 'function' && (await DeviceOrientationEvent.requestPermission()) !== 'granted') throw 0; } catch { M.toast('لم يُسمح بالبوصلة'); return; }
    if (!listening) { addEventListener('deviceorientationabsolute', onOrient); addEventListener('deviceorientation', onOrient); listening = true; }
    M.toast('امسك الجوال مسطحًا');
  }
  const qib = () => M.bearing(M.here(), KAABA);

  function render() {
    const here = M.here(), q = qib(), d = M.dist(here, KAABA);
    line?.remove(); line = L.polyline(gc(here, KAABA), { color: '#b8860b', weight: 4, dashArray: '10 8' }).addTo(M.map);
    const method = M.store.get('prayerMethod', 'UmmAlQura');
    let rows = '', next = '';
    try {
      const params = adhan.CalculationMethod[method]();
      const pt = new adhan.PrayerTimes(new adhan.Coordinates(here[0], here[1]), new Date(), params);
      const fmt = t => M.ar(t.toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' }));
      const nx = pt.nextPrayer(); if (nx !== 'none') next = `الصلاة القادمة: <b>${NAMES[nx]}</b> ${fmt(pt.timeForPrayer(nx))}`;
      rows = Object.keys(NAMES).map(k => `<tr${k === nx ? ' style="font-weight:700;color:var(--g)"' : ''}><td>${NAMES[k]}</td><td class="n">${fmt(pt[k])}</td></tr>`).join('');
    } catch (e) { console.warn(e); }
    M.sheet('القبلة والصلاة', `
      <div style="display:flex;align-items:center;gap:16px">
        <svg width="110" height="110" viewBox="0 0 110 110"><circle cx="55" cy="55" r="52" fill="none" stroke="var(--line)" stroke-width="3"/>
          <text x="55" y="16" text-anchor="middle" font-size="12" fill="#d32f2f">ش</text>
          <g id="qArrow" class="qarrow" style="transform-origin:55px 55px;transform:rotate(${q}deg)"><path d="M55 14 L64 58 L55 52 L46 58 Z" fill="#2e7d32"/><rect x="50" y="12" width="10" height="9" fill="#111"/></g></svg>
        <div><div class="big">${M.ar(Math.round(q))}°</div><div class="mute">اتجاه القبلة من الشمال (${M.dir8(q)})<br>المسافة إلى مكة ${M.fmtDist(d)}</div>
          <div id="qHint" class="mute"></div></div></div>
      <div class="btns"><button class="btn pri" id="qComp">🧭 بوصلة الجوال</button>${M.me ? '' : '<button class="btn" id="qLoc">◎ استعمل موقعي</button>'}</div>
      <p>${next}</p>
      <table>${rows}</table>
      <label class="mute">طريقة الحساب</label>
      <select id="qMethod">${Object.entries(METHODS).map(([k, v]) => `<option value="${k}" ${k === method ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <p class="mute">الخط الذهبي على الخريطة يتجه إلى الكعبة. ${M.me ? 'من موقعك.' : 'من وسط الخريطة.'}</p>`);
    M.$('#qComp').onclick = compass;
    if (M.$('#qLoc')) M.$('#qLoc').onclick = () => { M.startLoc(); M.onLoc.push(function f() { M.onLoc = M.onLoc.filter(x => x !== f); if (M.tool === 'qibla') render(); }); };
    M.$('#qMethod').onchange = e => { M.store.set('prayerMethod', e.target.value); render(); };
    M.$('#sheetClose').onclick = () => M.closeTool();
  }

  M.tools.qibla = {
    title: 'القبلة والصلاة',
    open() {
      if (!M.store.get('prayerMethod', null)) { const [la, lo] = M.here(); if (!(la > 12 && la < 33 && lo > 34 && lo < 60)) M.store.set('prayerMethod', 'MuslimWorldLeague'); }
      render();
    },
    close() { line?.remove(); line = null; if (listening) { removeEventListener('deviceorientationabsolute', onOrient); removeEventListener('deviceorientation', onOrient); listening = false; } },
  };
})();
