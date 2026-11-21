# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely>=2", "pyproj", "numpy"]
# ///
"""Who permits a closure on each road in Olomouc.

Writes closure-authority-olomouc.csv: every OSM road inside the Olomouc municipal boundary with its road class,
the office that permits a closure (zákon 13/1997 Sb. §24 + §40), the road owner and administrator, and who else the
office must consult. Method and sources: README.md.

    uv run build.py            # downloads are cached in .cache/ (delete it to refresh)
"""
import csv
import json
import re
import time
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import shape

HERE = Path(__file__).parent
CACHE = HERE / '.cache'
OUT = HERE / 'closure-authority-olomouc.csv'
HEADERS = {'User-Agent': 'hackathon-upol-research/1.0', 'Accept': '*/*'}

OLOMOUC_RUIAN = 500496
RUIAN_OBEC = 'https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/MapServer/12'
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

SAMPLE_STEP = 5.0   # m between sample points along a road
MATCH_TOL = 15.0    # m, OSM centre line ↔ ŘSD / ZABAGED centre line (covers dual carriageways)
MAX_ANGLE = 30.0    # degrees, sample must run roughly parallel to the matched line
MIN_SHARE = 0.5     # share of a road's samples that must match a numbered road

MAGISTRAT = 'Magistrát města Olomouce, odbor stavební, oddělení dopravních a technických staveb a úřadů v dopravě'
AUTHORITY = {  # class -> (office, legal basis in zákon 13/1997 Sb.)
    'D': ('Ministerstvo dopravy', '§24 + §40(2)(c)'),
    'I': ('Krajský úřad Olomouckého kraje, odbor dopravy a silničního hospodářství', '§24 + §40(3)(d)'),
    'II': (MAGISTRAT + ' (as ORP office)', '§24 + §40(4)(a)'),
    'III': (MAGISTRAT + ' (as ORP office)', '§24 + §40(4)(a)'),
    'MK': (MAGISTRAT + ' (as municipal office)', '§24 + §40(5)(b)'),
    'public': (MAGISTRAT, '§24 + §40(5)(b) if a local road, §40(4)(a) if a public purpose road'),
    'private': ('none: not a public road, the owner decides', '§24 does not apply'),
}


# ---------------------------------------------------------------- download

def http_json(url, data=None):
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, data=data, headers=HEADERS)
            return json.load(urllib.request.urlopen(req, timeout=300))
        except Exception:
            if attempt == 2:
                raise
            time.sleep(10)


def cached(name, fetch):
    path = CACHE / name
    if not path.exists():
        CACHE.mkdir(exist_ok=True)
        path.write_text(json.dumps(fetch()))
    return json.loads(path.read_text())


def arcgis(url, bbox=None, where='1=1', paged=True):
    """GeoJSON features (WGS84) of an ArcGIS REST layer, optionally limited to a bbox."""
    feats, offset = [], 0
    while True:
        q = {'where': where, 'outFields': '*', 'outSR': 4326, 'f': 'geojson'}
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


def overpass(bbox):
    w, s, e, n = bbox
    b = f'{s},{w},{n},{e}'
    q = (f'[out:json][timeout:240];(way["highway"~"^({ROAD_TYPES})$"]({b});way["railway"="tram"]({b});'
         f'node["railway"~"^(level_crossing|tram_level_crossing)$"]({b}););out tags geom;')
    return http_json(OVERPASS, data=urllib.parse.urlencode({'data': q}).encode())


# ---------------------------------------------------------------- geometry helpers

to_m = Transformer.from_crs(4326, 32633, always_xy=True)
to_deg = Transformer.from_crs(32633, 4326, always_xy=True)


def project(geom, tr=to_m):
    return shapely.transform(geom, lambda xy: np.column_stack(tr.transform(xy[:, 0], xy[:, 1])))


def lines_of(geom):
    """LineString parts of any geometry."""
    if geom.is_empty:
        return []
    if geom.geom_type == 'LineString':
        return [geom]
    if hasattr(geom, 'geoms'):
        return [p for g in geom.geoms for p in lines_of(g)]
    return []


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


# ---------------------------------------------------------------- road numbers

def base_number(s):
    m = re.match(r'\s*(D?\d+)', s or '')
    return m.group(1) if m else None


def class_of_number(num):
    if num.startswith('D'):
        return 'D'
    return {1: 'I', 2: 'I', 3: 'II'}.get(len(num), 'III')


def label(cls, num):
    return num if cls == 'D' else f'{cls}/{num}'


# ---------------------------------------------------------------- build

def main():
    boundary_fc = cached('boundary.json', lambda: arcgis(RUIAN_OBEC, where=f'kod={OLOMOUC_RUIAN}', paged=False))
    boundary_deg = shape(boundary_fc[0]['geometry'])
    w, s, e, n = boundary_deg.bounds
    bbox = (round(w - 0.01, 4), round(s - 0.01, 4), round(e + 0.01, 4), round(n + 0.01, 4))
    boundary = project(boundary_deg)
    shapely.prepare(boundary)

    uls_meta = cached('uls_layer.json', lambda: http_json(ULS + '/7?f=json'))
    domain = {f['name']: {str(c['code']): c['name'] for c in f['domain']['codedValues']}
              for f in uls_meta['fields'] if f.get('domain')}
    uls = []
    for lid, cls in ULS_LAYERS.items():
        for f in cached(f'uls_{lid}.json', lambda lid=lid: arcgis(f'{ULS}/{lid}', bbox, paged=False)):
            f['properties']['_class'] = cls
            uls.append(f)
    uls_mk = cached(f'uls_{ULS_MK_AS_ROAD}.json', lambda: arcgis(f'{ULS}/{ULS_MK_AS_ROAD}', bbox, paged=False))
    zabaged = cached('zabaged_79.json', lambda: arcgis(ZABAGED_ROADS, bbox))
    winter = cached('city_winter_mk.json', lambda: arcgis(CITY_WINTER_MK))
    parcels = [f for u in CITY_PARCELS for f in cached(u.rsplit('/', 3)[-3] + u[-2:] + '.json', lambda u=u: arcgis(u))]
    osm = cached('osm.json', lambda: overpass(bbox))
    print(f'ULS {len(uls)} sections (+{len(uls_mk)} MK as silnice), ZABAGED {len(zabaged)}, winter MK {len(winter)}, '
          f'city parcels {len(parcels)}, OSM {len(osm["elements"])} elements ({osm["osm3s"]["timestamp_osm_base"]})')
    if uls_mk:
        print('warning: ULS lists local roads serving as a silnice – not handled')

    # reference lines in metres, one entry per LineString part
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

    # OSM roads clipped to the city
    roads, trams, rail_x, tram_x = [], [], [], []
    for el in osm['elements']:
        t = el.get('tags', {})
        if el['type'] == 'node':
            pt = project(shapely.points(el['lon'], el['lat']))
            (tram_x if t['railway'] == 'tram_level_crossing' else rail_x).append(pt)
            continue
        geom = project(shapely.linestrings([(p['lon'], p['lat']) for p in el['geometry']]))
        if t.get('railway') == 'tram':
            trams.append(geom)
            continue
        if t.get('service') in SKIP_SERVICE or t.get('area') == 'yes':
            continue
        if not boundary.contains(geom):
            geom = shapely.intersection(geom, boundary)
        parts = [p for p in lines_of(geom) if p.length > 1]
        if parts:
            roads.append((el['id'], t, parts))
    print(f'{len(roads)} OSM roads inside Olomouc')

    parts, owner = [], []
    for i, (_, _, ps) in enumerate(roads):
        parts += ps
        owner += [i] * len(ps)
    pts, bearing, pt_road = samples(parts, owner)
    n_samples = np.bincount(pt_road, minlength=len(roads))

    def shares(best, keys):
        """Per road: Counter of matched reference keys (as share of the road's samples)."""
        out = [Counter() for _ in roads]
        for r, b in zip(pt_road[best >= 0], best[best >= 0]):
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
    city_land = np.bincount(pt_road, weights=in_parcel, minlength=len(roads)) / n_samples

    road_geoms = np.array([shapely.multilinestrings(ps) if len(ps) > 1 else ps[0] for _, _, ps in roads], dtype=object)
    tram_cross = np.zeros(len(roads), bool)
    if trams:
        ri, _ = shapely.STRtree(np.array(trams, dtype=object)).query(road_geoms, predicate='intersects')
        tram_cross[ri] = True
    def near_points(points, tol):
        hit = np.zeros(len(roads), bool)
        if points:
            ri, _ = shapely.STRtree(np.array(points, dtype=object)).query(road_geoms, predicate='dwithin', distance=tol)
            hit[ri] = True
        return hit
    rail_cross = near_points(rail_x, 2.0)
    tram_cross |= near_points(tram_x, 2.0)

    rows, stats = [], Counter()
    for i, (way_id, t, _) in enumerate(roads):
        hw = t.get('highway')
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

        private = t.get('access') in ('private', 'no') and not cls
        win_best, win_cov = (win_share[i].most_common(1) or [(None, 0)])[0]
        city_maintained = win_cov >= MIN_SHARE and 'neudržováno' not in (win_best or ('', ''))[1]
        on_city_land = city_land[i] >= MIN_SHARE

        if cls:
            category = {'D': 'motorway (dálnice)', 'I': 'class I road', 'II': 'class II road',
                        'III': 'class III road'}[cls]
            auth, basis = AUTHORITY[cls]
            if cls in ('D', 'I'):
                owner_ = 'Czech Republic (ŘSD manages the property)'
                administrator = 'ŘSD – ' + ', '.join(admin[1:]) if len(admin) > 1 else 'ŘSD'
            else:
                owner_ = 'Olomoucký kraj'
                administrator = 'Správa silnic Olomouckého kraje (SSOK)'
            if class_source != 'ŘSD ULS':
                owner_ += ' ⚠'
                administrator += ' ⚠'
        elif private:
            category, (auth, basis) = 'non-public purpose road (access=private in OSM)', AUTHORITY['private']
            owner_, administrator = 'private owner (check cadastre)', 'owner'
        elif on_city_land or city_maintained:
            category, (auth, basis) = 'local road (místní komunikace), presumed', AUTHORITY['MK']
            owner_ = 'Statutární město Olomouc' + ('' if on_city_land else ' ⚠ (land not city-owned in 2023 data)')
            administrator = 'city (odbor dopravy); maintenance TSMO'
        else:
            category, (auth, basis) = 'public road, owner unknown (local road or public purpose road)', AUTHORITY['public']
            owner_, administrator = 'unknown – check cadastre', 'unknown'

        consult = []
        if cls or category.startswith('public road'):
            consult.append('road owner')
        consult.append('Policie ČR, dopravní inspektorát Olomouc')
        if not category.startswith('local road') and not private:
            consult.append('Statutární město Olomouc as municipality (§24(2)(b))')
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

        geom = project(road_geoms[i], to_deg)
        mid = shapely.line_interpolate_point(lines_of(geom)[0], 0.5, normalized=True)
        number = '' if not cls else '; '.join([label(cls, num)] + [label(class_of_number(c), c) for c in concurrent])
        sections = sorted(k for k, v in uls_sections[i].items() if v >= 0.1) if class_source == 'ŘSD ULS' else []
        rows.append({
            'segment_id': f'osm-way-{way_id}',
            'osm_way_id': way_id,
            'name': t.get('name', ''),
            'osm_highway': hw,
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
            'city_land_share': round(float(city_land[i]), 2),
            'city_winter_maintenance': f'{win_best[0]} – {win_best[1]}' if win_cov >= MIN_SHARE else '',
            'class_source': class_source,
            'uls_match_share': round(uls_cov, 2) if class_source == 'ŘSD ULS' else '',
            'uls_sections': ' '.join(sections),
            'zabaged_ref': zab_ref,
            'osm_ref': t.get('ref', ''),
            'confidence': confidence,
            'notes': ' | '.join(notes),
            'length_m': round(road_geoms[i].length, 1),
            'mid_lat': round(mid.y, 6),
            'mid_lon': round(mid.x, 6),
            'wkt': shapely.to_wkt(geom, rounding_precision=6),
        })
        stats[(cls or rows[-1]['road_class'], auth)] += road_geoms[i].length

    rows.sort(key=lambda r: (['D', 'I', 'II', 'III', 'local', 'private'].index(r['road_class']), r['road_number'],
                             r['name'], r['osm_way_id']))
    with OUT.open('w', newline='', encoding='utf-8') as fh:
        writer = csv.DictWriter(fh, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f'wrote {OUT.name}: {len(rows)} roads')
    for (cls, auth), length in sorted(stats.items(), key=lambda x: -x[1]):
        print(f'  {cls:8} {length / 1000:7.1f} km  {auth}')
    print('confidence', Counter(r['confidence'] for r in rows))
    print('flagged', sum(1 for r in rows if r['notes']))


if __name__ == '__main__':
    main()
