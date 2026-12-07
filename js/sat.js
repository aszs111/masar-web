// صور سنتنل-٢ من فهرس Element84 (STAC) وملفات COG مباشرة في المتصفح، مع تحويل UTM
'use strict';
(() => {
  const STAC = 'https://earth-search.aws.element84.com/v1/search';

  // ——— UTM (WGS84) ———
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  M.toUtm = (lat, lon, zone) => {
    const phi = M.rad(lat), lam = M.rad(lon), lam0 = M.rad((zone - 1) * 6 - 180 + 3);
    const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2), T = Math.tan(phi) ** 2, C = ep2 * Math.cos(phi) ** 2, A = Math.cos(phi) * (lam - lam0);
    const Mm = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * phi)
      + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * phi) - (35 * e2 ** 3 / 3072) * Math.sin(6 * phi));
    const x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000;
    let y = k0 * (Mm + N * Math.tan(phi) * (A ** 2 / 2 + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24 + (61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6 / 720));
    if (lat < 0) y += 10000000;
    return [x, y];
  };
  M.fromUtm = (x, y, zone, south) => {
    x -= 500000; if (south) y -= 10000000;
    const m = y / k0, mu = m / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
    const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
    const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
    const N1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2), T1 = Math.tan(p1) ** 2, C1 = ep2 * Math.cos(p1) ** 2;
    const R1 = a * (1 - e2) / (1 - e2 * Math.sin(p1) ** 2) ** 1.5, D = x / (N1 * k0);
    const lat = p1 - (N1 * Math.tan(p1) / R1) * (D ** 2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * ep2 - 3 * C1 ** 2) * D ** 6 / 720);
    const lon = (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * ep2 + 24 * T1 ** 2) * D ** 5 / 120) / Math.cos(p1);
    return [M.deg(lat), (zone - 1) * 6 - 180 + 3 + M.deg(lon)];
  };

  // ——— البحث عن مشاهد ———
  // bbox: [w,s,e,n]؛ يرجع المشاهد التي تغطي المنطقة بالأحدث أولًا، مع نسبة السحب
  M.scenes = async (bbox, fromDate, toDate, maxCloud = 60, limit = 200) => {
    const body = {
      collections: ['sentinel-2-l2a'], bbox, limit,
      datetime: fromDate.toISOString().slice(0, 10) + 'T00:00:00Z/' + toDate.toISOString().slice(0, 10) + 'T23:59:59Z',
      query: { 'eo:cloud_cover': { lt: maxCloud } }, sortby: [{ field: 'properties.datetime', direction: 'desc' }],
    };
    const j = await M.json(STAC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const all = (j.features || []).map(ft => ({
      id: ft.id, date: new Date(ft.properties.datetime), cloud: ft.properties['eo:cloud_cover'],
      epsg: ft.properties['proj:epsg'], assets: ft.assets, bbox: ft.bbox,
    })).filter(s => s.epsg);
    // الأفضل مشهد يغطي المنطقة كلها؛ وإلا ما يتقاطع معها
    const full = all.filter(s => s.bbox[0] <= bbox[0] && s.bbox[1] <= bbox[1] && s.bbox[2] >= bbox[2] && s.bbox[3] >= bbox[3]);
    return full.length ? full : all;
  };

  const tiffs = new Map();
  const open = url => { if (!tiffs.has(url)) tiffs.set(url, GeoTIFF.fromUrl(url)); return tiffs.get(url); };

  // يقرأ نافذة من COG بدقة مناسبة لعرض/ارتفاع مطلوب، ويرجع البيانات وتحويل البكسل ← UTM
  async function readWindow(url, epsg, bbox, outPx) {
    const zone = epsg % 100, south = Math.floor(epsg / 100) === 327;
    const tiff = await open(url), img0 = await tiff.getImage(0);
    const [ox, oy] = img0.getOrigin(), [rx, ry] = img0.getResolution(); // ry سالبة
    const corners = [[bbox[1], bbox[0]], [bbox[1], bbox[2]], [bbox[3], bbox[0]], [bbox[3], bbox[2]]].map(([la, lo]) => M.toUtm(la, lo, zone));
    const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
    const ux0 = Math.min(...xs), ux1 = Math.max(...xs), uy0 = Math.min(...ys), uy1 = Math.max(...ys);
    // أنسب مستوى: أقل دقة تعطي outPx بكسل على الأقل
    const n = await tiff.getImageCount();
    let lvl = 0, img = img0, scale = 1;
    for (let i = n - 1; i >= 0; i--) {
      const im = await tiff.getImage(i), sc = img0.getWidth() / im.getWidth();
      if ((ux1 - ux0) / (rx * sc) >= outPx || i === 0) { lvl = i; img = im; scale = sc; break; }
    }
    const res = rx * scale;
    const x0 = Math.max(0, Math.floor((ux0 - ox) / res)), x1 = Math.min(img.getWidth(), Math.ceil((ux1 - ox) / res));
    const y0 = Math.max(0, Math.floor((oy - uy1) / res)), y1 = Math.min(img.getHeight(), Math.ceil((oy - uy0) / res));
    if (x1 <= x0 || y1 <= y0) throw new Error('outside');
    const data = await img.readRasters({ window: [x0, y0, x1, y1], interleave: false });
    return { data, w: x1 - x0, h: y1 - y0, zone, south, toUtm: (px, py) => [ox + (x0 + px + .5) * res, oy - (y0 + py + .5) * res], x0, y0, res, ox, oy };
  }
  M.readWindow = readWindow;

  // صورة ملوّنة حقيقية مسقطة على مربع خطوط الطول والعرض (للعرض فوق الخريطة)
  M.trueColor = async (scene, bbox, outW = 700) => {
    const asset = scene.assets.visual?.href; if (!asset) throw new Error('no visual');
    const r = await readWindow(asset, scene.epsg, bbox, outW);
    const outH = Math.round(outW * (bbox[3] - bbox[1]) / ((bbox[2] - bbox[0]) * Math.cos(M.rad((bbox[1] + bbox[3]) / 2))));
    const cv = document.createElement('canvas'); cv.width = outW; cv.height = Math.max(1, outH);
    const ctx = cv.getContext('2d'), im = ctx.createImageData(cv.width, cv.height);
    const [R, G, B] = r.data;
    for (let j = 0; j < cv.height; j++) {
      const lat = bbox[3] - (j + .5) / cv.height * (bbox[3] - bbox[1]);
      for (let i = 0; i < cv.width; i++) {
        const lon = bbox[0] + (i + .5) / cv.width * (bbox[2] - bbox[0]);
        const [ux, uy] = M.toUtm(lat, lon, r.zone);
        const px = Math.floor((ux - r.ox) / r.res) - r.x0, py = Math.floor((r.oy - uy) / r.res) - r.y0;
        const o = (j * cv.width + i) * 4;
        if (px < 0 || py < 0 || px >= r.w || py >= r.h) { im.data[o + 3] = 0; continue; }
        const k = py * r.w + px;
        im.data[o] = R[k]; im.data[o + 1] = G[k]; im.data[o + 2] = B[k]; im.data[o + 3] = (R[k] | G[k] | B[k]) ? 255 : 0;
      }
    }
    ctx.putImageData(im, 0, 0);
    return cv;
  };

  // أكثف غطاء نباتي: NDVI من الأحمر والقريب من تحت الأحمر، ونافذة متوسطة أعلى قيمة
  M.densestGreen = async (scene, bbox) => {
    const red = await readWindow(scene.assets.red.href, scene.epsg, bbox, 300);
    const nir = await readWindow(scene.assets.nir.href, scene.epsg, bbox, 300);
    const w = Math.min(red.w, nir.w), h = Math.min(red.h, nir.h), R = red.data[0], N = nir.data[0];
    const nd = new Float32Array(w * h); let good = 0, cnt = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const r = R[y * red.w + x], n = N[y * nir.w + x];
      const v = (r + n) > 0 ? (n - r) / (n + r) : NaN; nd[y * w + x] = v;
      if (!isNaN(v)) { cnt++; if (v >= .25) good++; }
    }
    const k = Math.max(3, Math.round(Math.min(w, h) / 12));
    let best = null;
    for (let y = 0; y + k <= h; y += Math.max(1, k >> 1)) for (let x = 0; x + k <= w; x += Math.max(1, k >> 1)) {
      let s = 0, c = 0;
      for (let yy = y; yy < y + k; yy++) for (let xx = x; xx < x + k; xx++) { const v = nd[yy * w + xx]; if (!isNaN(v)) { s += v; c++; } }
      if (c * 2 >= k * k && (!best || s / c > best.v)) best = { x: x + k / 2, y: y + k / 2, v: s / c };
    }
    if (!best) return null;
    const [ux, uy] = red.toUtm(best.x, best.y);
    const [lat, lon] = M.fromUtm(ux, uy, red.zone, red.south);
    return { lat, lon, ndvi: best.v, goodPct: cnt ? Math.round(good * 100 / cnt) : 0, date: scene.date };
  };
  M.greenLevel = v => v >= .5 ? 'كثيف جدًا' : v >= .35 ? 'كثيف' : v >= .25 ? 'جيد' : v >= .15 ? 'خفيف' : 'شبه معدوم';
})();
