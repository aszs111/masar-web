// ربط الواجهة
'use strict';
(() => {
  const VERSION = '1.0';
  document.querySelectorAll('#tools button').forEach(b => b.onclick = () => M.tool === b.dataset.tool ? M.closeTool() : M.openTool(b.dataset.tool));
  M.$('#sheetClose').onclick = () => M.tool ? M.closeTool() : M.hideSheet();
  M.$('#zin').onclick = () => M.map.zoomIn();
  M.$('#zout').onclick = () => M.map.zoomOut();

  const order = ['osm', 'sat', 'topo'];
  M.$('#layerBtn').onclick = () => { const k = order[(order.indexOf(M.base) + 1) % order.length]; M.setBase(k); M.toast(M.baseNames[k]); };

  M.$('#locBtn').onclick = () => {
    M.startLoc();
    M.follow = true; M.$('#locBtn').classList.add('on');
    if (M.me) M.map.setView([M.me.lat, M.me.lon], Math.max(M.map.getZoom(), 16));
  };

  M.$('#menuBtn').onclick = () => {
    if (M.tool) M.closeTool();
    M.sheet('مسار للويب', `
      <p>نسخة «مسار» للمتصفح: الخريطة والبحث والطريق، القياس وتحديد المنطقة، تغيرات الأرض، الطقس، والقبلة والصلاة.</p>
      <div class="btns">${Object.entries(M.baseNames).map(([k, v]) => `<button class="btn ${k === M.base ? 'pri' : ''}" data-b="${k}">${v}</button>`).join('')}</div>
      <ul class="mute">
        <li>ضغطة مطوّلة على الخريطة: بطاقة النقطة (طريق، حفظ، إحداثيات).</li>
        <li>اكتب إحداثيات في البحث مثل ٢٤٫٧١، ٤٦٫٦٧ لتذهب إليها.</li>
        <li>المفضلة تُحفظ في هذا المتصفح؛ انقلها بالتصدير والاستيراد.</li>
        <li>على الجوال: أضفها للشاشة الرئيسية من قائمة المتصفح لتفتح كتطبيق.</li>
      </ul>
      <p class="mute">المصادر: OpenStreetMap وNominatim وOSRM، Esri للقمر الصناعي، Copernicus Sentinel-2 عبر Element84، Open-Meteo، وadhan لأوقات الصلاة. الإصدار ${VERSION}.</p>`);
    M.$('#sheetBody').querySelectorAll('[data-b]').forEach(b => b.onclick = () => { M.setBase(b.dataset.b); M.$('#menuBtn').click(); });
    M.$('#sheetClose').onclick = () => M.hideSheet();
  };

  // رابط مشاركة: #lat,lon
  const h = location.hash.slice(1).split(',').map(Number);
  if (h.length === 2 && h.every(isFinite)) M.showPlace({ name: 'نقطة', lat: h[0], lon: h[1] });
})();
