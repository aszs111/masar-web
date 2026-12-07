// الطقس: الآن، اليوم، سبعة أيام، والأمطار — من Open-Meteo (مجاني بلا مفتاح)
'use strict';
(() => {
  const CODES = { 0: ['صحو', '☀️'], 1: ['صحو غالبًا', '🌤'], 2: ['غائم جزئيًا', '⛅'], 3: ['غائم', '☁️'], 45: ['ضباب', '🌫'], 48: ['ضباب', '🌫'],
    51: ['رذاذ', '🌦'], 53: ['رذاذ', '🌦'], 55: ['رذاذ', '🌦'], 61: ['مطر خفيف', '🌧'], 63: ['مطر', '🌧'], 65: ['مطر غزير', '🌧'], 66: ['مطر متجمد', '🌧'], 67: ['مطر متجمد', '🌧'],
    71: ['ثلج', '🌨'], 73: ['ثلج', '🌨'], 75: ['ثلج كثيف', '🌨'], 80: ['زخات مطر', '🌦'], 81: ['زخات مطر', '🌦'], 82: ['زخات غزيرة', '⛈'], 95: ['عاصفة رعدية', '⛈'], 96: ['عاصفة وبرد', '⛈'], 99: ['عاصفة وبرد', '⛈'] };
  const code = c => CODES[c] || ['—', '🌡'];
  const T = t => M.ar(Math.round(t)) + '°';
  const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  async function load(lat, lon, label) {
    M.sheet('الطقس', '<p class="mute">أجلب الطقس…</p>');
    try {
      const j = await M.json(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset&timezone=auto&forecast_days=7`);
      const c = j.current, d = j.daily, [desc, ic] = code(c.weather_code);
      const rain3 = d.precipitation_sum.slice(0, 3).reduce((s, x) => s + (x || 0), 0);
      const hm = s => M.ar(s.slice(11, 16));
      M.sheet('الطقس' + (label ? ' — ' + label : ''), `
        <div style="display:flex;align-items:center;gap:14px"><div style="font-size:44px">${ic}</div>
          <div><div class="big">${T(c.temperature_2m)} ${desc}</div>
          <div class="mute">الإحساس ${T(c.apparent_temperature)} · رطوبة ${M.ar(c.relative_humidity_2m)}٪ · رياح ${M.ar(Math.round(c.wind_speed_10m))} كم/س من ${M.dir8(c.wind_direction_10m)}</div></div></div>
        <p>${rain3 >= .5 ? '🌧 أمطار متوقعة في الأيام الثلاثة القادمة: ' + M.ar(rain3.toFixed(1)) + ' ملم' : 'لا أمطار تُذكر في الأيام الثلاثة القادمة'}</p>
        <p class="mute">الشروق ${hm(d.sunrise[0])} · الغروب ${hm(d.sunset[0])}</p>
        <table>${d.time.map((t, i) => { const dt = new Date(t + 'T12:00'); const [ds, di] = code(d.weather_code[i]);
          return `<tr><td>${i === 0 ? 'اليوم' : days[dt.getDay()]}</td><td>${di} ${ds}</td><td class="n">${T(d.temperature_2m_max[i])} / ${T(d.temperature_2m_min[i])}</td>
            <td class="n">${d.precipitation_sum[i] >= .1 ? '💧' + M.ar(d.precipitation_sum[i].toFixed(1)) : M.ar(d.precipitation_probability_max[i] ?? 0) + '٪'}</td></tr>`; }).join('')}</table>
        <div class="btns"><button class="btn" id="wHere">طقس وسط الخريطة</button></div>
        <p class="mute">البيانات من Open-Meteo.</p>`);
      M.$('#wHere').onclick = () => { const p = M.map.getCenter(); M.placeName(p.lat, p.lng).then(n => load(p.lat, p.lng, n)); };
      M.$('#sheetClose').onclick = () => M.closeTool();
    } catch { M.sheet('الطقس', '<p>تعذّر جلب الطقس. تأكد من الإنترنت.</p>'); }
  }

  M.tools.weather = {
    title: 'الطقس',
    open() { const [la, lo] = M.here(); M.placeName(la, lo).then(n => { if (M.tool === 'weather') load(la, lo, n); }); load(la, lo, M.me ? 'موقعك' : 'وسط الخريطة'); },
    close() { },
  };
})();
