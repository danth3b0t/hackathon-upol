# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely>=2", "pyproj", "numpy"]
# ///
"""Who permits a closure on each road of the Olomouc traffic simulation.

Writes closure-authority-olomouc.csv: every OSM road the simulator (route-optimizer/scripts/build_data.py) uses,
every other road inside the city of Olomouc, and every road a cached detour runs on – each with its road class,
municipality, the office that permits a closure (zákon 13/1997 Sb. §24 + §40), the road owner and administrator, and
who else the office must consult. A road that crosses a municipal boundary or the edge of the simulation is split
there. Method and sources: README.md.

    uv run build.py            # downloads are cached in .cache/ (delete it to refresh)
"""
import csv
import hashlib
import json
import math
import re
import time
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer
from shapely import affinity
from shapely.geometry import shape
from shapely.ops import unary_union

HERE = Path(__file__).parent
REPO = HERE.parent
CACHE = HERE / '.cache'
OUT = HERE / 'closure-authority-olomouc.csv'
HEADERS = {'User-Agent': 'hackathon-upol-research/1.0', 'Accept': '*/*'}

# Simulation scope – must match route-optimizer/scripts/build_data.py (ZONES_URL, main(), CUSTOM_FILTER,
# REGION_KM, REGION_FILTER)
ZONES_URL = ('https://services1.arcgis.com/AGrMjSBR7fxJYLfU/arcgis/rest/services/Agregace_hotovo_v2_gdb/'
             'FeatureServer/2')
ZONE_BUFFER_DEG = 0.02
REGION_KM = 25
SIM_CITY_TYPES = r'^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(unclassified|residential|living_street)$'
SIM_REGION_TYPES = r'^(motorway|trunk|primary|secondary)(_link)?$'
SIM_NO_ACCESS = r'private|no'  # Overpass `!~` in build_data.py: unanchored, applied to access (and motor_vehicle)
# Cached detour results (route-optimizer/detours, branch omar-detour); missing folders are skipped
DETOUR_GLOBS = ['route-optimizer/public/detours/cache/*.json', 'route-optimizer/public/detours/examples/*.json']
DETOUR_TOL = 10.0      # m, OSM road ↔ detour line
DETOUR_MIN_LEN = 30.0  # m of a road the detour must run along

OLOMOUC_RUIAN = 500496
RUIAN = 'https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/MapServer'  # 12 obec, 14 ORP, 15 okres, 17 kraj
ULS = 'https://geoportal.rsd.cz/arcgis/rest/services/WMS_ULS/MapServer'
ULS_LAYERS = {3: 'D', 5: 'I', 7: 'I', 9: 'II', 11: 'III'}  # 5 = silnice pro motorová vozidla (class I)
ULS_MK_AS_ROAD = 13                                          # local road temporarily serving as a silnice
ZABAGED_ROADS = 'https://ags.cuzk.gov.cz/arcgis/rest/services/ZABAGED_POLOHOPIS/MapServer/79'
CITY = 'https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services'
CITY_WINTER_MK = CITY + '/' + urllib.parse.quote('Zimní_údržba_komunikací_view') + '/FeatureServer/4'
CITY_PARCELS = [CITY + '/Pozemky_SMOl/FeatureServer/65', CITY + '/Pozemky_SMOl/FeatureServer/64']
OVERPASS = 'https://overpass-api.de/api/interpreter'

ROAD_TYPES = ('motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|'
              'tertiary|tertiary_link|unclassified|residential|living_street|service|pedestrian|road|busway')
SKIP_SERVICE = {'driveway', 'parking_aisle', 'drive-through'}
MAJOR = {'motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary',
         'secondary_link', 'tertiary', 'tertiary_link'}
STREET_TYPES = {'residential', 'living_street', 'unclassified', 'tertiary', 'tertiary_link', 'secondary',
                'secondary_link', 'primary', 'primary_link', 'pedestrian'}

SAMPLE_STEP = 5.0   # m between sample points along a road
MATCH_TOL = 15.0    # m, OSM centre line ↔ ŘSD / ZABAGED centre line (covers dual carriageways)
MAX_ANGLE = 30.0    # degrees, sample must run roughly parallel to the matched line
MIN_SHARE = 0.5     # share of a road's samples that must match a numbered road

MAGISTRAT = 'Magistrát města Olomouce, odbor stavební, oddělení dopravních a technických staveb a úřadů v dopravě'
STATUTORY_GENITIVE = {'Olomouc': 'Olomouce', 'Prostějov': 'Prostějova', 'Přerov': 'Přerova'}
BASIS = {
    'D': '§24 + §40(2)(c)', 'I': '§24 + §40(3)(d)', 'II': '§24 + §40(4)(a)', 'III': '§24 + §40(4)(a)',
    'MK': '§24 + §40(5)(b)', 'public': '§24 + §40(5)(b) if a local road, §40(4)(a) if a public purpose road',
    'private': '§24 does not apply',
}


# ---------------------------------------------------------------- download

def http_json(url, data=None):
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, data=data, headers=HEADERS)
            return json.load(urllib.request.urlopen(req, timeout=600))
        except Exception:
            if attempt == 2:
                raise
            time.sleep(15)


def cached(name, fetch):
    path = CACHE / name
    if not path.exists():
        CACHE.mkdir(exist_ok=True)
        path.write_text(json.dumps(fetch()))
    return json.loads(path.read_text())


def arcgis(url, bbox=None, where='1=1', fields='*', paged=True):
    """GeoJSON features (WGS84) of an ArcGIS REST layer, optionally limited to a bbox."""
    feats, offset = [], 0
    while True:
        q = {'where': where, 'outFields': fields, 'outSR': 4326, 'f': 'geojson'}
        if bbox:
            q |= {'geometry': ','.join(map(str, bbox)), 'geometryType': 'esriGeometryEnvelope', 'inSR': 4326,
                  'spatialRel': 'esriSpatialRelIntersects'}
        if paged:
            q |= {'resultOffset': offset, 'resultRecordCount': 1000}
        page = http_json(url + '/query?' + urllib.parse.urlencode(q))['features']
        feats += page
        if not paged or len(page) < 1000:
            return feats
        offset += len(page)


def overpass(query):
    return http_json(OVERPASS, data=urllib.parse.urlencode({'data': '[out:json][timeout:600];' + query}).encode())


def bbox_str(b):
    w, s, e, n = b
    return f'{s:.5f},{w:.5f},{n:.5f},{e:.5f}'


# ---------------------------------------------------------------- geometry helpers

to_m = Transformer.from_crs(4326, 32633, always_xy=True)
to_deg = Transformer.from_crs(32633, 4326, always_xy=True)


def project(geom, tr=to_m):
    return shapely.transform(geom, lambda xy: np.column_stack(tr.transform(xy[:, 0], xy[:, 1])))


def lines_of(geom):
    """LineString parts of any geometry."""
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == 'LineString':
        return [geom]
    if hasattr(geom, 'geoms'):
        return [p for g in geom.geoms for p in lines_of(g)]
    return []


def as_line(parts):
    return shapely.multilinestrings(parts) if len(parts) > 1 else parts[0]


def segments(lines):
    """Explode lines into 2-point segments; returns (segments, bearing in degrees, index of source line)."""
    segs, bearings, src = [], [], []
    for i, line in enumerate(lines):
        c = np.asarray(line.coords)[:, :2]
        for a, b in zip(c[:-1], c[1:]):
            if (a == b).all():
                continue
            segs.append(shapely.linestrings([a, b]))
            bearings.append(np.degrees(np.arctan2(b[1] - a[1], b[0] - a[0])))
            src.append(i)
    return np.array(segs, dtype=object), np.array(bearings), np.array(src)


def angle_diff(a, b):
    d = np.abs(a - b) % 180
    return np.minimum(d, 180 - d)


def samples(lines, owner):
    """Points every SAMPLE_STEP m along each line, their local bearing and the owning road index."""
    geoms, dists, owners = [], [], []
    for line, o in zip(lines, owner):
        n = max(1, int(line.length // SAMPLE_STEP))
        d = (np.arange(n) + 0.5) * line.length / n
        geoms += [line] * n
        dists.append(d)
        owners += [o] * n
    geoms, dists = np.array(geoms, dtype=object), np.concatenate(dists)
    pts = shapely.line_interpolate_point(geoms, dists)
    p0 = shapely.get_coordinates(shapely.line_interpolate_point(geoms, np.maximum(dists - 2, 0)))
    p1 = shapely.get_coordinates(shapely.line_interpolate_point(geoms, dists + 2))
    bearing = np.degrees(np.arctan2(p1[:, 1] - p0[:, 1], p1[:, 0] - p0[:, 0]))
    return pts, bearing, np.array(owners)


def match(pts, bearing, ref_lines, tol=MATCH_TOL):
    """Index of the nearest parallel reference line per sample point, -1 where none is within tol."""
    best = np.full(len(pts), -1)
    if not ref_lines:
        return best
    segs, seg_bearing, seg_src = segments(ref_lines)
    pi, si = shapely.STRtree(segs).query(pts, predicate='dwithin', distance=tol)
    ok = angle_diff(bearing[pi], seg_bearing[si]) < MAX_ANGLE
    pi, si = pi[ok], si[ok]
    dist = shapely.distance(pts[pi], segs[si])
    order = np.lexsort((dist, pi))
    pi, si = pi[order], si[order]
    first = np.unique(pi, return_index=True)[1]
    best[pi[first]] = seg_src[si[first]]
    return best


# ---------------------------------------------------------------- road numbers and offices

def base_number(s):
    m = re.match(r'\s*(D?\d+)', s or '')
    return m.group(1) if m else None


def class_of_number(num):
    if num.startswith('D'):
        return 'D'
    return {1: 'I', 2: 'I', 3: 'II'}.get(len(num), 'III')


def label(cls, num):
    return num if cls == 'D' else f'{cls}/{num}'


def municipal_office(obec):
    """Office of a municipality (RÚIAN statuskod: 2 obec, 3 město, 4 statutární město, 6 městys)."""
    name, status = obec['nazev'], obec['statuskod']
    if obec['kod'] == OLOMOUC_RUIAN:
        return MAGISTRAT
    if status == 4:
        return f'Magistrát města {STATUTORY_GENITIVE.get(name, name)}'
    return {3: f'Městský úřad {name}', 6: f'Úřad městyse {name}'}.get(status, f'Obecní úřad {name}')


def municipality_as_owner(obec):
    prefix = {3: 'Město', 4: 'Statutární město', 6: 'Městys'}.get(obec['statuskod'], 'Obec')
    return f'{prefix} {obec["nazev"]}'


def regional_office(kraj):
    office = 'Krajský úřad ' + re.sub(r'ý kraj$', 'ého kraje', kraj)
    return office + (', odbor dopravy a silničního hospodářství' if kraj == 'Olomoucký kraj' else '')


def road_agency(kraj):
    return 'Správa silnic Olomouckého kraje (SSOK)' if kraj == 'Olomoucký kraj' else f'road agency of {kraj} ⚠'


# ---------------------------------------------------------------- detours

def detour_lines():
    """Detour routes from the cached detour results, in metres."""
    lines = []
    for pattern in DETOUR_GLOBS:
        for f in sorted(REPO.glob(pattern)):
            if f.name == 'index.json':
                continue
            for leg in json.loads(f.read_text()).get('legs', []):
                for res in leg.get('results', {}).values():
                    coords = (res.get('detour') or {}).get('coords') or []
                    if len(coords) > 1:
                        lines.append(project(shapely.linestrings(coords)))
    return lines


# ---------------------------------------------------------------- build

def main():
    # --- scope: the simulator's area, the city of Olomouc, the detours
    zones = cached('zones.json', lambda: arcgis(ZONES_URL, fields='id'))
    area = unary_union([shape(z['geometry']) for z in zones])
    area_buffered_deg = area.buffer(ZONE_BUFFER_DEG)
    center = area.centroid
    region_deg = affinity.scale(center.buffer(REGION_KM / 111), xfact=1 / math.cos(math.radians(center.y)), yfact=1)
    olomouc_deg = shape(cached('boundary.json', lambda: arcgis(f'{RUIAN}/12', where=f'kod={OLOMOUC_RUIAN}',
                                                             paged=False))[0]['geometry'])
    area_buffered, region, olomouc = (project(g) for g in (area_buffered_deg, region_deg, olomouc_deg))
    for g in (area_buffered, region, olomouc):
        shapely.prepare(g)
    city_bbox = unary_union([area_buffered_deg, olomouc_deg]).bounds
    region_bbox = region_deg.bounds
    detours = detour_lines()

    # --- administrative units: municipality, ORP district, okres, kraj
    obce = cached('ruian_obce_region.json', lambda: arcgis(f'{RUIAN}/12', region_bbox,
                                                           fields='kod,nazev,statuskod,okres'))
    orps = cached('ruian_orp_region.json', lambda: arcgis(f'{RUIAN}/14', region_bbox,
                                                          fields='kod,nazev,spravniobeckod,vusc'))
    obec_by_code = {o['properties']['kod']: o['properties'] for o in obce}
    seats = sorted({o['properties']['spravniobeckod'] for o in orps} - set(obec_by_code))
    if seats:
        for o in cached('ruian_orp_seats.json', lambda: arcgis(
                f'{RUIAN}/12', where=f'kod in ({",".join(map(str, seats))})',
                fields='kod,nazev,statuskod,okres', paged=False)):
            obec_by_code[o['properties']['kod']] = o['properties']
    okres_codes = sorted({o['properties']['okres'] for o in obce})
    okresy = {o['properties']['kod']: o['properties']['nazev'] for o in cached('ruian_okresy.json', lambda: arcgis(
        f'{RUIAN}/15', where=f'kod in ({",".join(map(str, okres_codes))})', fields='kod,nazev', paged=False))}
    kraje = cached('ruian_kraje_region.json', lambda: arcgis(f'{RUIAN}/17', region_bbox, fields='kod,nazev',
                                                             paged=False))
    obec_polys = np.array([project(shape(o['geometry'])) for o in obce], dtype=object)
    orp_polys = np.array([project(shape(o['geometry'])) for o in orps], dtype=object)
    kraj_polys = np.array([project(shape(o['geometry'])) for o in kraje], dtype=object)
    obec_tree, orp_tree, kraj_tree = (shapely.STRtree(p) for p in (obec_polys, orp_polys, kraj_polys))

    # --- reference data
    uls_meta = cached('uls_layer.json', lambda: http_json(ULS + '/7?f=json'))
    domain = {f['name']: {str(c['code']): c['name'] for c in f['domain']['codedValues']}
              for f in uls_meta['fields'] if f.get('domain')}
    uls = []
    for lid, cls in ULS_LAYERS.items():
        for f in cached(f'uls_{lid}_region.json', lambda lid=lid: arcgis(f'{ULS}/{lid}', region_bbox)):
            f['properties']['_class'] = cls
            uls.append(f)
    uls_mk = cached(f'uls_{ULS_MK_AS_ROAD}_region.json', lambda: arcgis(f'{ULS}/{ULS_MK_AS_ROAD}', region_bbox))
    zabaged = cached('zabaged_79_region.json', lambda: arcgis(ZABAGED_ROADS, region_bbox))
    winter = cached('city_winter_mk.json', lambda: arcgis(CITY_WINTER_MK))
    parcels = [f for u in CITY_PARCELS for f in cached(u.rsplit('/', 3)[-3] + u[-2:] + '.json', lambda u=u: arcgis(u))]

    # --- OSM: all roads around the city, major roads in the region, all roads along the detours
    rail = '|'.join(['level_crossing', 'tram_level_crossing'])
    osm_city = cached('osm_city.json', lambda: overpass(
        f'(way["highway"~"^({ROAD_TYPES})$"]({bbox_str(city_bbox)});way["railway"="tram"]({bbox_str(city_bbox)});'
        f'node["railway"~"^({rail})$"]({bbox_str(city_bbox)}););out tags geom;'))
    osm_region = cached('osm_region.json', lambda: overpass(
        f'(way["highway"~"{SIM_REGION_TYPES}"]({bbox_str(region_bbox)});'
        f'node["railway"~"^({rail})$"]({bbox_str(region_bbox)}););out tags geom;'))
    detour_boxes = [project(d, to_deg).buffer(0.001).bounds for d in detours]
    osm_detour = {'elements': []}
    if detour_boxes:
        key = hashlib.sha1(json.dumps(detour_boxes).encode()).hexdigest()[:12]
        osm_detour = cached(f'osm_detours_{key}.json', lambda: overpass(
            '(' + ''.join(f'way["highway"~"^({ROAD_TYPES})$"]({bbox_str(b)});' for b in detour_boxes) + ');'
            'out tags geom;'))
    print(f'ULS {len(uls)} sections (+{len(uls_mk)} MK as silnice), ZABAGED {len(zabaged)}, municipalities '
          f'{len(obce)}, ORP {len(orps)}, winter MK {len(winter)}, city parcels {len(parcels)}, detour lines '
          f'{len(detours)}, OSM {osm_city["osm3s"]["timestamp_osm_base"]}')
    if uls_mk:
        print('warning: ULS lists local roads serving as a silnice – not handled')

    ways, trams, rail_x, tram_x = {}, [], [], []
    for osm in (osm_city, osm_region, osm_detour):
        for el in osm['elements']:
            t = el.get('tags', {})
            if el['type'] == 'node':
                pt = project(shapely.points(el['lon'], el['lat']))
                (tram_x if t['railway'] == 'tram_level_crossing' else rail_x).append(pt)
            elif t.get('railway') == 'tram':
                trams.append(project(shapely.linestrings([(p['lon'], p['lat']) for p in el['geometry']])))
            elif el['id'] not in ways and t.get('service') not in SKIP_SERVICE and t.get('area') != 'yes':
                ways[el['id']] = (t, project(shapely.linestrings([(p['lon'], p['lat']) for p in el['geometry']])))

    # --- which roads a detour runs along
    on_detour = set()
    if detours:
        cand_ids = list(ways)
        geoms = np.array([ways[w][1] for w in cand_ids], dtype=object)
        near, _ = shapely.STRtree(np.array(detours, dtype=object)).query(geoms, predicate='dwithin',
                                                                          distance=DETOUR_TOL)
        near = sorted(set(near))
        pts, brg, own = samples([geoms[i] for i in near], near)
        hit = match(pts, brg, detours, tol=DETOUR_TOL) >= 0
        for i, n_hit in Counter(own[hit]).items():
            if n_hit * SAMPLE_STEP >= DETOUR_MIN_LEN:
                on_detour.add(cand_ids[i])

    # --- pieces: (way, scope) clipped to the simulation area, then split by municipality
    def no_access(t, keys=('access', 'motor_vehicle')):
        return any(re.search(SIM_NO_ACCESS, t.get(k, '')) for k in keys)

    pieces = []  # (way id, scope, geometry)
    for wid, (t, g) in ways.items():
        hw, scoped = t.get('highway', ''), []
        if re.match(SIM_REGION_TYPES, hw) and not no_access(t, ('access',)):
            scoped += [('city_streets', shapely.intersection(g, area_buffered)),
                       ('region_skeleton', shapely.difference(shapely.intersection(g, region), area_buffered))]
        elif re.match(SIM_CITY_TYPES, hw) and not no_access(t):
            scoped.append(('city_streets', shapely.intersection(g, area_buffered)))
        else:
            scoped.append(('olomouc_only', shapely.intersection(g, olomouc)))
        covered = [s for s in scoped if lines_of(s[1])]
        if wid in on_detour:
            rest = shapely.difference(g, unary_union([s[1] for s in covered]).buffer(0.5)) if covered else g
            covered.append(('detour', rest))
        for scope, geom in covered:
            parts = [p for p in lines_of(geom) if p.length > 1]
            if parts:
                pieces.append((wid, scope, as_line(parts)))

    rows_geo = []  # (way id, scope, obec code, geometry)
    for wid, scope, geom in pieces:
        hits = obec_tree.query(geom, predicate='intersects')
        if len(hits) == 1 and obec_polys[hits[0]].contains(geom):
            rows_geo.append((wid, scope, obce[hits[0]]['properties']['kod'], geom))
            continue
        for h in hits:
            parts = [p for p in lines_of(shapely.intersection(geom, obec_polys[h])) if p.length > 1]
            if parts:
                rows_geo.append((wid, scope, obce[h]['properties']['kod'], as_line(parts)))
    per_way = Counter(r[0] for r in rows_geo)
    print(f'{len(ways)} OSM roads -> {len(rows_geo)} rows; detour roads {len(on_detour)}')

    # --- ORP district of each row (at its midpoint)
    mids = shapely.line_interpolate_point(np.array([lines_of(r[3])[0] for r in rows_geo], dtype=object), 0.5,
                                          normalized=True)
    pi, oi = orp_tree.query(mids, predicate='within')
    row_orp = dict(zip(pi, oi))
    pi, ki = kraj_tree.query(mids, predicate='within')
    row_kraj = {p: kraje[k]['properties']['nazev'] for p, k in zip(pi, ki)}

    # --- reference lines in metres, one entry per LineString part
    def ref_lines(features, key):
        lines, keys = [], []
        for f in features:
            if not f.get('geometry'):
                continue
            for part in lines_of(project(shape(f['geometry']))):
                lines.append(part)
                keys.append(key(f['properties']))
        return lines, keys

    def uls_key(p):
        num = base_number(p['SILNICE'])
        concurrent = [base_number(p.get(k)) for k in ('PEAZ_KOM1', 'PEAZ_KOM2', 'PEAZ_KOM3', 'PEAZ_KOM4')]
        admin = [domain['SPRAVCE1'].get(str(p.get(k)), '') for k in ('SPRAVCE1', 'SPRAVCE2', 'SPRAVCE31')]
        return (p['_class'], num, tuple(c for c in concurrent if c), tuple(a for a in admin if a and a != 'nevyplněn'),
                p['CIS_USEKU'])
    uls_lines, uls_keys = ref_lines(uls, uls_key)

    def zabaged_key(p):
        m = re.match(r'(dálnice|silnice (I|II|III)\. třídy)', p['typsil_p'] or '')
        cls = 'D' if m and m.group(1) == 'dálnice' else (m.group(2) if m else None)
        return label(cls, base_number(p['silnice'])) if cls else None
    zab_lines, zab_keys = ref_lines(zabaged, zabaged_key)
    win_lines, win_keys = ref_lines(winter, lambda p: (p['STREET'], p['SEQUENCE']))
    parcel_polys = np.array([project(shape(f['geometry'])) for f in parcels if f.get('geometry')], dtype=object)

    # --- per-row evidence from sample points
    parts, owner = [], []
    for i, r in enumerate(rows_geo):
        for p in lines_of(r[3]):
            parts.append(p)
            owner.append(i)
    pts, bearing, pt_row = samples(parts, owner)
    n_rows = len(rows_geo)
    n_samples = np.bincount(pt_row, minlength=n_rows)

    def shares(best, keys):
        """Per row: Counter of matched reference keys (as share of the row's samples)."""
        out = [Counter() for _ in range(n_rows)]
        for r, b in zip(pt_row[best >= 0], best[best >= 0]):
            out[r][keys[b]] += 1
        return [Counter({k: v / n_samples[i] for k, v in c.items()}) for i, c in enumerate(out)]

    uls_best_line = match(pts, bearing, uls_lines)
    uls_share = shares(uls_best_line, [k[:4] for k in uls_keys])
    uls_sections = shares(uls_best_line, [k[4] for k in uls_keys])
    zab_share = shares(match(pts, bearing, zab_lines), zab_keys)
    win_share = shares(match(pts, bearing, win_lines, tol=10), win_keys)
    tram_share = shares(match(pts, bearing, trams, tol=5), [1] * len(trams))

    in_parcel = np.zeros(len(pts), bool)
    pi, _ = shapely.STRtree(parcel_polys).query(pts, predicate='within')
    in_parcel[pi] = True
    city_land = np.bincount(pt_row, weights=in_parcel, minlength=n_rows) / n_samples

    row_geoms = np.array([r[3] for r in rows_geo], dtype=object)

    def near_points(points, tol):
        hit = np.zeros(n_rows, bool)
        if points:
            ri, _ = shapely.STRtree(np.array(points, dtype=object)).query(row_geoms, predicate='dwithin', distance=tol)
            hit[ri] = True
        return hit
    tram_cross = np.zeros(n_rows, bool)
    if trams:
        ri, _ = shapely.STRtree(np.array(trams, dtype=object)).query(row_geoms, predicate='intersects')
        tram_cross[ri] = True
    tram_cross |= near_points(tram_x, 2.0)
    rail_cross = near_points(rail_x, 2.0)

    # --- rows
    rows, stats, way_part = [], Counter(), Counter()
    for i, (wid, scope, obec_code, geom_m) in enumerate(rows_geo):
        t = ways[wid][0]
        hw = t.get('highway')
        obec = obec_by_code[obec_code]
        in_olomouc = obec_code == OLOMOUC_RUIAN
        orp = orps[row_orp[i]]['properties'] if i in row_orp else None
        orp_office = municipal_office(obec_by_code[orp['spravniobeckod']]) if orp else 'ORP office ⚠ (not found)'
        kraj = row_kraj.get(i, '')
        police = f'Policie ČR, dopravní inspektorát {okresy.get(obec["okres"], "")}'.strip()
        osm_refs = [r for r in (base_number(x) for x in (t.get('ref') or '').split(';')) if r]
        notes = []

        uls_best, uls_cov = (uls_share[i].most_common(1) or [(None, 0)])[0]
        cls = num = None
        concurrent, admin = (), ()
        if uls_best and uls_cov >= MIN_SHARE:
            u_cls, u_num, concurrent, admin = uls_best
            if hw in MAJOR or u_num in osm_refs or (hw == 'unclassified' and uls_cov >= 0.9):
                cls, num = u_cls, u_num
            else:
                notes.append(f'runs within {MATCH_TOL:.0f} m of {label(u_cls, u_num)} but is a minor street in OSM '
                             '(street under a flyover or a parallel service road?) – check')
                concurrent, admin = (), ()
        class_source = 'ŘSD ULS' if cls else ''
        if not cls and osm_refs:
            cls, num = class_of_number(osm_refs[0]), osm_refs[0]
            class_source = 'OSM ref only'
            notes.append(f'OSM ref {t["ref"]} is not in ŘSD ULS 2026 here – reclassified or an OSM error?')

        zab_best, zab_cov = (zab_share[i].most_common(1) or [(None, 0)])[0]
        zab_ref = zab_best if zab_best and zab_cov >= MIN_SHARE else ''
        zab_agrees = osm_agrees = False
        if cls and class_source == 'ŘSD ULS':
            mine = label(cls, num)
            osm_classes = {class_of_number(r) for r in osm_refs}
            osm_agrees = num in osm_refs or osm_classes == {cls}
            if osm_refs and num not in osm_refs:
                notes.append(f'OSM ref {t["ref"]} ' + ('(same class, other number: concurrency or junction ramp)'
                             if osm_agrees else f'disagrees with ŘSD ({mine}); ŘSD is the official register'))
            zab_agrees = zab_ref == mine
            if zab_ref and not zab_agrees:
                notes.append(f'ZABAGED says {zab_ref}, ŘSD says {mine}')
                zab_agrees = zab_ref.split('/')[0] == cls  # same class, other number

        private = re.search(SIM_NO_ACCESS, t.get('access', '')) is not None and not cls
        win_best, win_cov = (win_share[i].most_common(1) or [(None, 0)])[0]
        city_maintained = in_olomouc and win_cov >= MIN_SHARE and 'neudržováno' not in (win_best or ('', ''))[1]
        on_city_land = in_olomouc and city_land[i] >= MIN_SHARE
        local_office = municipal_office(obec)
        local_owner = municipality_as_owner(obec)

        if cls:
            category = {'D': 'motorway (dálnice)', 'I': 'class I road', 'II': 'class II road',
                        'III': 'class III road'}[cls]
            basis = BASIS[cls]
            if cls == 'D':
                auth = 'Ministerstvo dopravy'
            elif cls == 'I':
                auth = regional_office(kraj) if kraj else 'Krajský úřad ⚠'
            else:
                auth = orp_office + ' (as ORP office)'
            if cls in ('D', 'I'):
                owner_ = 'Czech Republic (ŘSD manages the property)'
                administrator = 'ŘSD – ' + ', '.join(admin[1:]) if len(admin) > 1 else 'ŘSD'
            else:
                road_kraj = admin[0] if admin else kraj
                owner_, administrator = road_kraj, road_agency(road_kraj)
            if class_source != 'ŘSD ULS':
                owner_ += ' ⚠'
                administrator += ' ⚠'
        elif private:
            category, auth, basis = ('non-public purpose road (access=private in OSM)',
                                     'none: not a public road, the owner decides', BASIS['private'])
            owner_, administrator = 'private owner (check cadastre)', 'owner'
        elif on_city_land or city_maintained:
            category, auth, basis = 'local road (místní komunikace), presumed', local_office + \
                ' (as municipal office)', BASIS['MK']
            owner_ = local_owner + ('' if on_city_land else ' ⚠ (land not city-owned in 2023 data)')
            administrator = 'city (odbor dopravy); maintenance TSMO'
        elif not in_olomouc and hw in STREET_TYPES:
            category, auth, basis = ('local road (místní komunikace), presumed from the OSM road type',
                                     local_office + ' (as municipal office)', BASIS['MK'])
            owner_, administrator = local_owner + ' ⚠', local_owner + ' ⚠'
        else:
            category = 'public road, owner unknown (local road or public purpose road)'
            basis = BASIS['public']
            auth = (MAGISTRAT if in_olomouc else
                    f'{local_office} if a local road; {orp_office} if a public purpose road')
            owner_, administrator = 'unknown – check cadastre', 'unknown'

        consult = []
        if cls or category.startswith('public road'):
            consult.append('road owner')
        consult.append(police)
        if not category.startswith('local road') and not private:
            consult.append(f'{local_owner} as municipality (§24(2)(b))')
        tram_along = tram_share[i].get(1, 0) >= 0.3
        if tram_along or tram_cross[i]:
            consult.append('DPMO – tram ' + ('on this road' if tram_along else 'crossing') + ' (§24(2)(c))')
        if rail_cross[i]:
            consult.append('railway infrastructure manager at the level crossing, usually Správa železnic (§24(2)(c))')
        if not private:
            consult.append('owners of every road on the detour (§24(2)(a))')

        # high: ŘSD backed by ZABAGED (or by OSM where ZABAGED has no road); medium: one official source or
        # city land; low: inferred, or a geometry match that needs checking
        if class_source == 'ŘSD ULS' and (zab_agrees or (not zab_ref and osm_agrees)):
            confidence = 'high'
        elif class_source == 'ŘSD ULS' or (not cls and (on_city_land or private)):
            confidence = 'medium'
        else:
            confidence = 'low'
        if any('check' in n_ for n_ in notes):
            confidence = 'low'

        geom = project(geom_m, to_deg)
        mid = shapely.line_interpolate_point(lines_of(geom)[0], 0.5, normalized=True)
        number = '' if not cls else '; '.join([label(cls, num)] + [label(class_of_number(c), c) for c in concurrent])
        sections = sorted(k for k, v in uls_sections[i].items() if v >= 0.1) if class_source == 'ŘSD ULS' else []
        way_part[wid] += 1
        rows.append({
            'segment_id': f'osm-way-{wid}' + (f'-{way_part[wid]}' if per_way[wid] > 1 else ''),
            'osm_way_id': wid,
            'name': t.get('name', ''),
            'osm_highway': hw,
            'sim_scope': scope,
            'municipality': obec['nazev'],
            'municipality_code': obec_code,
            'orp': orp['nazev'] if orp else '',
            'kraj': kraj,
            'road_class': cls or ('private' if private else 'local'),
            'road_number': number,
            'category': category,
            'permit_authority': auth,
            'legal_basis': basis,
            'road_owner': owner_,
            'road_administrator': administrator,
            'also_consult': '; '.join(consult),
            'tram': 'along' if tram_along else ('crossing' if tram_cross[i] else ''),
            'rail_level_crossing': 'yes' if rail_cross[i] else '',
            'city_land_share': round(float(city_land[i]), 2) if in_olomouc else '',
            'city_winter_maintenance': f'{win_best[0]} – {win_best[1]}' if city_maintained or (
                in_olomouc and win_cov >= MIN_SHARE) else '',
            'class_source': class_source,
            'uls_match_share': round(uls_cov, 2) if class_source == 'ŘSD ULS' else '',
            'uls_sections': ' '.join(sections),
            'zabaged_ref': zab_ref,
            'osm_ref': t.get('ref', ''),
            'confidence': confidence,
            'notes': ' | '.join(notes),
            'length_m': round(geom_m.length, 1),
            'mid_lat': round(mid.y, 6),
            'mid_lon': round(mid.x, 6),
            'wkt': shapely.to_wkt(geom, rounding_precision=6),
        })
        stats[(scope, rows[-1]['road_class'])] += geom_m.length

    scopes = ['city_streets', 'region_skeleton', 'olomouc_only', 'detour']
    classes = ['D', 'I', 'II', 'III', 'local', 'private']
    rows.sort(key=lambda r: (scopes.index(r['sim_scope']), classes.index(r['road_class']), r['municipality'],
                             r['road_number'], r['name'], r['osm_way_id'], r['segment_id']))
    with OUT.open('w', newline='', encoding='utf-8') as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f'wrote {OUT.name}: {len(rows)} rows, {len({r["municipality_code"] for r in rows})} municipalities')
    for scope in scopes:
        km = {c: stats[(scope, c)] / 1000 for c in classes if stats[(scope, c)]}
        print(f'  {scope:16}', '  '.join(f'{c} {v:.1f} km' for c, v in km.items()))
    print('confidence', Counter(r['confidence'] for r in rows))
    print('flagged', sum(1 for r in rows if r['notes']))


if __name__ == '__main__':
    main()
