// مسار للويب — النواة: الخريطة، الطبقات، الموقع، اللوحة، أدوات مشتركة
'use strict';
const M = window.M = {};

// ——— أدوات ———
M.$ = s => document.querySelector(s);
M.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
M.ar = s => String(s).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace(/\./g, '٫');
M.store = {
  get(k, d) { try { const v = localStorage.getItem('masar.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('masar.' + k, JSON.stringify(v)); } catch { } },
};
M.toast = (t, ms = 2600) => {
  const el = M.$('#toast'); el.textContent = t; el.hidden = false;
  clearTimeout(M._tt); M._tt = setTimeout(() => el.hidden = true, ms);
};
M.R = 6371008.8;
M.rad = d => d * Math.PI / 180; M.deg = r => r * 180 / Math.PI;
M.dist = (a, b) => { // [lat,lon]
  const p1 = M.rad(a[0]), p2 = M.rad(b[0]), dp = p2 - p1, dl = M.rad(b[1] - a[1]);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * M.R * Math.asin(Math.min(1, Math.sqrt(h)));
};
M.bearing = (a, b) => {
  const p1 = M.rad(a[0]), p2 = M.rad(b[0]), dl = M.rad(b[1] - a[1]);
  return (M.deg(Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl))) + 360) % 360;
};
M.fmtDist = m => m < 1000 ? M.ar(Math.round(m)) + ' م' : M.ar((m / 1000).toFixed(m < 10000 ? 2 : 1)) + ' كم';
M.fmtTime = s => { const m = Math.round(s / 60); return m < 60 ? M.ar(m) + ' د' : M.ar(Math.floor(m / 60)) + ' س ' + M.ar(m % 60) + ' د'; };
M.fmtArea = m2 => m2 >= 1e6 ? M.ar((m2 / 1e6).toFixed(2)) + ' كم²'
  : m2 >= 1e4 ? M.ar(Math.round(m2).toLocaleString('en')) + ' م² (' + M.ar((m2 / 1e4).toFixed(2)) + ' هكتار)'
  : M.ar(Math.round(m2).toLocaleString('en')) + ' م²';
M.dir8 = b => ['الشمال', 'الشمال الشرقي', 'الشرق', 'الجنوب الشرقي', 'الجنوب', 'الجنوب الغربي', 'الغرب', 'الشمال الغربي'][Math.round(((b % 360) + 360) % 360 / 45) % 8];
M.dateAr = d => M.ar(d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear());
M.hijri = d => { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d); } catch { return ''; } };
M.json = async (url, opt) => { const r = await fetch(url, opt); if (!r.ok) throw new Error(r.status); return r.json(); };
M.download = (name, data, type) => {
  const a = document.createElement('a');
  a.href = typeof data === 'string' && data.startsWith('data:') ? data : URL.createObjectURL(new Blob([data], { type }));
  a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 500);
};
M.copy = async t => { try { await navigator.clipboard.writeText(t); M.toast('نُسخ'); } catch { M.toast(t, 6000); } };

// ——— الخريطة ———
const start = M.store.get('view', { c: [24.7136, 46.6753], z: 11 });
M.map = L.map('map', { zoomControl: false, attributionControl: true, worldCopyJump: true }).setView(start.c, start.z);
M.map.attributionControl.setPrefix('');
M.map.on('moveend', () => M.store.set('view', { c: [M.map.getCenter().lat, M.map.getCenter().lng], z: M.map.getZoom() }));

M.bases = {
  osm: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }),
  sat: L.layerGroup([
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Esri, Maxar, Earthstar' }),
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }),
  ]),
  topo: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© OpenTopoMap' }),
};
M.baseNames = { osm: 'خريطة', sat: 'قمر صناعي', topo: 'تضاريس' };
M.base = M.store.get('base', 'osm');
M.bases[M.base].addTo(M.map);
M.setBase = k => { M.bases[M.base].remove(); M.base = k; M.bases[k].addTo(M.map); M.bases[k].bringToBack?.(); M.store.set('base', k); };

// ——— موقعي ———
M.me = null;          // {lat, lon, acc}
M.follow = false;
const meMarker = L.marker([0, 0], { icon: L.divIcon({ className: '', html: '<div class="dot"></div>', iconSize: [18, 18] }), interactive: false, zIndexOffset: 1000 });
const meCircle = L.circle([0, 0], { radius: 1, weight: 0, fillColor: '#1e88e5', fillOpacity: .12, interactive: false });
M.onLoc = [];
M.startLoc = () => {
  if (M._watch != null || !navigator.geolocation) { if (!navigator.geolocation) M.toast('المتصفح لا يعطي الموقع'); return; }
  M._watch = navigator.geolocation.watchPosition(p => {
    const first = !M.me;
    M.me = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy };
    meMarker.setLatLng([M.me.lat, M.me.lon]).addTo(M.map);
    meCircle.setLatLng([M.me.lat, M.me.lon]).setRadius(M.me.acc || 1).addTo(M.map);
    if (first || M.follow) M.map.setView([M.me.lat, M.me.lon], first ? Math.max(M.map.getZoom(), 15) : M.map.getZoom());
    M.onLoc.forEach(f => { try { f(M.me); } catch (e) { console.warn(e); } });
  }, e => { M.toast(e.code === 1 ? 'اسمح للموقع من إعدادات المتصفح' : 'تعذّر تحديد الموقع'); M._watch = null; },
  { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
};
M.here = () => M.me ? [M.me.lat, M.me.lon] : [M.map.getCenter().lat, M.map.getCenter().lng];
M.map.on('dragstart', () => { if (M.follow) { M.follow = false; M.$('#locBtn').classList.remove('on'); } });

// ——— اللوحة السفلية ———
M.tool = null;
M.tools = {};   // name -> {title, open(body), close()}
M.openTool = name => {
  if (M.tool && M.tool !== name) M.closeTool();
  const t = M.tools[name]; if (!t) return;
  M.tool = name;
  document.querySelectorAll('#tools button').forEach(b => b.classList.toggle('on', b.dataset.tool === name));
  M.sheet(t.title, '');
  t.open(M.$('#sheetBody'));
};
M.closeTool = () => {
  const t = M.tools[M.tool]; M.tool = null;
  document.querySelectorAll('#tools button').forEach(b => b.classList.remove('on'));
  M.$('#sheet').hidden = true; M.$('#float').hidden = true; M.$('#float').innerHTML = '';
  try { t?.close?.(); } catch (e) { console.warn(e); }
};
M.sheet = (title, html) => { M.$('#sheetTitle').textContent = title; if (html != null) M.$('#sheetBody').innerHTML = html; M.$('#sheet').hidden = false; };
M.hideSheet = () => { M.$('#sheet').hidden = true; };
M.showSheet = () => { M.$('#sheet').hidden = false; };

// اسم المكان (للعناوين والصور المحفوظة)
M.placeName = async (lat, lon, zoom = 12) => {
  try {
    const j = await M.json(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=ar&zoom=${zoom}&lat=${lat}&lon=${lon}`);
    const a = j.address || {};
    return a.village || a.town || a.city || a.suburb || a.county || a.state || j.name || '';
  } catch { return ''; }
};
