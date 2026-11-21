"""Olomouc city transport model 2025 (Dopravní model města Olomouce, City Traffic s.r.o., PTV Visum), current state.

The city publishes link-volume maps (kartogramy) as vector PDFs at https://kam.olomouc.eu/s/model-dopravy/: every
labelled link shows daily two-way vehicles as OA (cars), LNV (light goods) and TNV (heavy goods). This module reads
the labels and snaps them to the OSMnx network so they can be used as model-based targets next to the counts.

1. Labels: characters are grouped into numbers by colour (blue OA, orange LNV, dark red TNV), angle and position;
   each label box (white polygon) gives the label centre on its link.
2. Georeferencing: the city map (soucasny_mesto) is placed with three control points (D35 x D46 interchange, the
   D35 / Holická roundabout, road 35 at Lipenská) and refined by ICP of its volume bands to the OSM major roads.
   The other maps are fitted to it with labels that carry the same unique values (RANSAC), then ICP on the bands.
3. Snapping: a label belongs to the OSM edge within 30 m whose direction is within 20 deg of the label; the
   opposite direction (reverse edge or the other carriageway) is added. Labels on Visum zone connectors and on
   roads outside the network do not snap and are dropped. The most detailed map wins where maps overlap.
"""
import json
import math
from collections import Counter, OrderedDict
from pathlib import Path

import numpy as np
import pdfplumber
import requests
from scipy.spatial import cKDTree
from shapely.geometry import Point, Polygon
from shapely.strtree import STRtree

CACHE = Path(__file__).resolve().parent / ".cache" / "citymodel"
BASE = "https://kam.olomouc.eu/wp-content/uploads/2025/11/"
# Most detailed first: where two maps label the same link, the first one is kept.
MAPS = ["soucasny_stred", "soucasny_SV", "soucasny_SZ", "soucasny_JV", "soucasny_JZ", "soucasny_mesto", "soucasny_Olomouc"]
REFERENCE = "soucasny_mesto"
# PDF point (x, y from the top) -> lon, lat; picked on the map and on OSM, then refined by ICP.
CONTROL_POINTS = [((235, 577), (17.214314, 49.570021)), ((712, 412), (17.289404, 49.590168)),
                  ((515, 757), (17.262993, 49.552778))]
COLOURS = {(0.0, 0.0, 1.0): "OA", (1.0, 0.407843, 0.12549): "LNV", (0.545098, 0.0, 0.0): "TNV"}
MAJOR = {"motorway", "trunk", "primary", "secondary", "tertiary", "motorway_link", "trunk_link", "primary_link",
         "secondary_link"}
SNAP_M, SNAP_DEG = 30, 20
R = 6378137.0


def merc(lon, lat):
    return R * math.radians(lon), R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def unmerc(x, y):
    return math.degrees(x / R), math.degrees(2 * math.atan(math.exp(y / R)) - math.pi / 2)


def download(name):
    path = CACHE / f"{name}.pdf"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        r = requests.get(BASE + f"{name}.pdf", timeout=120, headers={"User-Agent": "Mozilla/5.0"})
        r.raise_for_status()
        if not r.content.startswith(b"%PDF"):
            raise RuntimeError(f"{name}: not a PDF")
        path.write_bytes(r.content)
    return path


def read_map(name):
    """Labels (page coords, y down) and volume-band outline points of one PDF map."""
    page = pdfplumber.open(download(name)).pages[0]
    H = page.height
    glyphs = {}
    for c in page.chars:
        col = COLOURS.get(tuple(round(v, 6) for v in (c["non_stroking_color"] or ())))
        if col:  # glyph origin in PDF space (y up) is matrix (e, f); direction from (a, b)
            glyphs.setdefault(col, []).append((math.atan2(c["matrix"][1], c["matrix"][0]), c["matrix"][4],
                                               c["matrix"][5], c["text"], c["size"]))
    tokens = []
    for col, cs in glyphs.items():
        tree, used = cKDTree([(x, y) for _, x, y, _, _ in cs]), [False] * len(cs)
        for i in range(len(cs)):
            if used[i]:
                continue
            group, stack, used[i] = [i], [i], True
            while stack:
                aj, xj, yj, _, sj = cs[stack.pop()]
                for k in tree.query_ball_point((xj, yj), 1.2 * sj):
                    ak, xk, yk, _, _ = cs[k]
                    if used[k] or abs(math.remainder(ak - aj, math.tau)) > 0.06:
                        continue
                    if abs(-(xk - xj) * math.sin(aj) + (yk - yj) * math.cos(aj)) > 0.35 * sj:
                        continue
                    used[k] = True
                    group.append(k)
                    stack.append(k)
            a0 = cs[group[0]][0]
            group.sort(key=lambda k: cs[k][1] * math.cos(a0) + cs[k][2] * math.sin(a0))
            text = "".join(cs[k][3] for k in group)
            if text.isdigit():
                tokens.append({"col": col, "v": int(text), "ang": a0, "size": cs[group[0]][4],
                               "x": float(np.mean([cs[k][1] for k in group])),
                               "y": float(np.mean([cs[k][2] for k in group]))})
    boxes = []
    for c in page.curves + page.rects:
        if c.get("fill") and str(c.get("non_stroking_color")) == "(1.0, 1.0, 1.0)":
            pts = c.get("pts") or [(c["x0"], c["top"]), (c["x1"], c["top"]), (c["x1"], c["bottom"]), (c["x0"], c["bottom"])]
            if len(pts) >= 4:
                poly = Polygon(pts)
                if poly.is_valid and 0 < poly.area < 2000:
                    boxes.append(poly)
    box_tree = STRtree(boxes)
    labels = []
    for t in (t for t in tokens if t["col"] == "OA"):
        lab = {"OA": t["v"], "LNV": 0, "TNV": 0}
        for col in ("LNV", "TNV"):  # the LNV / TNV lines sit below OA in the same box
            best = None
            for o in tokens:
                if o["col"] != col or abs(math.remainder(o["ang"] - t["ang"], math.tau)) > 0.06:
                    continue
                dx, dy = o["x"] - t["x"], o["y"] - t["y"]
                along = dx * math.cos(t["ang"]) + dy * math.sin(t["ang"])
                perp = -dx * math.sin(t["ang"]) + dy * math.cos(t["ang"])
                if -3.2 * t["size"] < perp < -0.5 * t["size"] and abs(along) < 3 * t["size"]:
                    if best is None or abs(perp) + abs(along) < best[0]:
                        best = (abs(perp) + abs(along), o["v"])
            if best:
                lab[col] = best[1]
        p = Point(t["x"], H - t["y"])
        near = [boxes[i] for i in box_tree.query(p.buffer(6)) if boxes[i].distance(p) < 6]
        if not near:
            continue
        b = min(near, key=lambda b: b.centroid.distance(p)).centroid
        lab.update(x=b.x, y=b.y, ang=-t["ang"])  # page coords, y down
        labels.append(lab)
    bands = []
    for c in page.curves:
        if c.get("fill") and str(c.get("non_stroking_color")) == "(0.0, 0.0, 1.0)" and len(c["pts"]) >= 4:
            poly = Polygon(c["pts"])
            if poly.is_valid and poly.area > 0 and 2 * poly.area / poly.length >= 0.3:
                pts = c["pts"]
                for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                    n = max(1, int(math.hypot(x1 - x0, y1 - y0) / 0.7))
                    bands += [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n + 1)]
    return labels, np.array(bands)


def fit_affine(src, dst):
    """Least-squares similarity transform (scale, rotation, shift; Umeyama 1991): both maps are conformal
    projections, so a full affine fit would only add shear that ICP can drift into."""
    src, dst = np.asarray(src, float), np.asarray(dst, float)
    ms, md = src.mean(0), dst.mean(0)
    S, D = src - ms, dst - md
    U, sig, Vt = np.linalg.svd(D.T @ S / len(src))
    E = np.diag([1, np.sign(np.linalg.det(U @ Vt))])
    Rm = U @ E @ Vt
    scale = np.trace(np.diag(sig) @ E) / (S ** 2).sum(1).mean()
    return np.c_[scale * Rm, md - scale * Rm @ ms]


def fit_page(src, dst):
    """Page (y down) -> map (y up): similarity fit on mirrored page coordinates, folded back into one matrix."""
    M = np.diag([1.0, -1.0])
    A = fit_affine(np.asarray(src, float) @ M, dst)
    return np.c_[A[:, :2] @ M, A[:, 2]]


def apply(A, P):
    return np.c_[P, np.ones(len(P))] @ A.T


def icp(P, target, A, iterations, near, fit):
    tree = cKDTree(target)
    for it in range(iterations):
        dist, idx = tree.query(apply(A, P))
        m = dist < (max(near, np.percentile(dist, 50)) if it < iterations // 2 else near)
        if m.sum() < 500:
            break
        A = fit(P[m], target[idx[m]])
    return A, tree.query(apply(A, P))[0]


def citymodel_links(edges):
    """Labelled links snapped to edges: [{edges, OA, LNV, TNV, total, lon, lat, map}]."""
    segs = []
    for i, e in enumerate(edges):
        c = [merc(*p) for p in e["coords"]]
        segs += [(i, a, b) for a, b in zip(c, c[1:])]
    seg_tree = cKDTree([((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for _, a, b in segs])
    major = []
    for i, a, b in segs:
        if edges[i]["hwy"] in MAJOR:
            n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 8))
            major += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n + 1)]
    major = np.array(major)

    maps = {name: read_map(name) for name in MAPS}
    labels_ref, bands_ref = maps[REFERENCE]
    A0 = fit_page([p for p, _ in CONTROL_POINTS], [merc(*ll) for _, ll in CONTROL_POINTS])
    frame = apply(A0, bands_ref)  # only OSM roads inside the map frame can match its bands
    lo, hi = frame.min(0) - 500, frame.max(0) + 500
    major = major[((major >= lo) & (major <= hi)).all(axis=1)]
    A_ref, dist = icp(bands_ref, major, A0, 40, 30, fit_page)
    print(f"city model: {REFERENCE} georeferenced, scale {math.hypot(*A_ref[:, 0]):.2f} m/pt, "
          f"rotation {math.degrees(math.atan2(A_ref[1, 0], A_ref[0, 0])):.1f} deg")
    transforms = {REFERENCE: A_ref}
    ref_world = apply(A_ref, np.array([[l["x"], l["y"]] for l in labels_ref]))
    ref_bands = apply(A_ref, bands_ref)
    key = lambda l: (l["OA"], l["LNV"], l["TNV"])
    ref_count = Counter(key(l) for l in labels_ref)
    for name, (labels, bands) in maps.items():
        if name == REFERENCE:
            continue
        own = Counter(key(l) for l in labels)
        pairs = [(i, j) for i, l in enumerate(labels) for j, r in enumerate(labels_ref)
                 if key(l) == key(r) and own[key(l)] == 1 and ref_count[key(r)] == 1 and l["OA"] >= 800]
        src = np.array([[labels[i]["x"], labels[i]["y"]] for i, _ in pairs])
        dst = ref_world[[j for _, j in pairs]]
        rng, best = np.random.default_rng(1), None
        for _ in range(3000):
            s = rng.choice(len(pairs), 3, replace=False)
            inl = np.linalg.norm(apply(fit_page(src[s], dst[s]), src) - dst, axis=1) < 60
            if best is None or inl.sum() > best.sum():
                best = inl
        A, _ = icp(bands, ref_bands, fit_page(src[best], dst[best]), 30, 15, fit_page)
        transforms[name] = A
        print(f"city model: {name} fitted on {best.sum()}/{len(pairs)} shared labels")

    pair = {(e["u"], e["v"]): i for i, e in enumerate(edges)}

    def seg_dist(p, a, b):
        ax, ay = b[0] - a[0], b[1] - a[1]
        t = max(0, min(1, ((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / (ax * ax + ay * ay or 1e-9)))
        return math.hypot(p[0] - a[0] - t * ax, p[1] - a[1] - t * ay), math.atan2(ay, ax)

    found, labelled = OrderedDict(), 0
    for name in MAPS:
        A = transforms[name]
        for l in maps[name][0]:
            labelled += 1
            x, y = A @ [l["x"], l["y"], 1]
            ang = math.atan2(*(A[:, :2] @ [math.cos(l["ang"]), math.sin(l["ang"])])[::-1])
            best = None
            for k in seg_tree.query_ball_point((x, y), 120):
                i, a, b = segs[k]
                dist, sa = seg_dist((x, y), a, b)
                dd = abs(math.remainder(sa - ang, math.pi))
                if dist <= SNAP_M and dd <= math.radians(SNAP_DEG) and (best is None or dist + 60 * dd < best[0]):
                    best = (dist + 60 * dd, i, sa)
            if not best:
                continue
            _, i, sa = best
            e, chosen = edges[i], [i]
            if (e["v"], e["u"]) in pair:
                chosen.append(pair[(e["v"], e["u"])])
            else:  # dual carriageway: the nearest opposite-direction edge within the snap distance
                alt = None
                for k in seg_tree.query_ball_point((x, y), 120):
                    j, a, b = segs[k]
                    dist, sb = seg_dist((x, y), a, b)
                    if j != i and dist < SNAP_M + 15 and abs(math.remainder(sb - sa - math.pi, math.tau)) < math.radians(SNAP_DEG):
                        if alt is None or dist < alt[0]:
                            alt = (dist, j)
                if alt:
                    chosen.append(alt[1])
            k = tuple(sorted(chosen))
            if k not in found:
                lon, lat = unmerc(x, y)
                found[k] = {"edges": chosen, "OA": l["OA"], "LNV": l["LNV"], "TNV": l["TNV"],
                            "total": l["OA"] + l["LNV"] + l["TNV"], "lon": round(lon, 6), "lat": round(lat, 6), "map": name}
    print(f"city model: {labelled} labels, {len(found)} snapped to network links")
    return list(found.values())
