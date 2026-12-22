# يحوّل معالم OSM (geojsonseq) إلى ملف مضغوط: [[name, en, lat, lon, kindCode, wiki], ...]
import json, sys
KINDS = {"castle":"c","palace":"c","manor":"c","fort":"f","ruins":"r","archaeological_site":"a",
 "city_gate":"g","citywalls":"g","tower":"t","monument":"m","memorial":"m","tomb":"b","well":"w",
 "mosque":"q","wayside_shrine":"q"}
TOUR = {"museum":"M","gallery":"M","viewpoint":"V","zoo":"Z","theme_park":"Z","attraction":"A"}
def centroid(g):
    t = g["type"]; c = g["coordinates"]
    if t == "Point": return c[1], c[0]
    pts = c if t == "LineString" else (c[0] if t == "Polygon" else c[0][0])
    return sum(p[1] for p in pts)/len(pts), sum(p[0] for p in pts)/len(pts)
out = []; seen = set()
for line in open(sys.argv[1], encoding="utf-8"):
    line = line.strip().lstrip("\x1e")
    if not line: continue
    f = json.loads(line); p = f.get("properties", {})
    name = p.get("name:ar") or p.get("name") or p.get("name:en")
    if not name: continue
    h = p.get("historic", ""); t = p.get("tourism", "")
    if h: k = KINDS.get(h, "h")
    elif t in TOUR: k = TOUR[t]
    elif p.get("heritage"): k = "h"
    else: continue
    try: la, lo = centroid(f["geometry"])
    except Exception: continue
    key = (name, round(la, 3), round(lo, 3))
    if key in seen: continue
    seen.add(key)
    en = p.get("name:en", "")
    out.append([name, en if en != name else "", round(la, 5), round(lo, 5), k, p.get("wikipedia", "")])
json.dump({"v": 1, "src": "© OpenStreetMap contributors (ODbL)", "items": out}, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "items")
