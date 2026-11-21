"""ŘSD traffic census 2025 sections (geoportal WMS_objekty layer 16) around Olomouc, geometry in WGS84."""
from urllib.parse import urlencode

from .common import arcgis_attributes, sql_list, sql_str, write_table

FEED = "rsd"
URL = "https://geoportal.rsd.cz/arcgis/rest/services/WMS_objekty/MapServer/16"
# Olomouc municipality (OSM relation 437057, Nominatim bounding box 49.5347-49.6620 N, 17.1621-17.3961 E,
# 21 Nov 2026) widened by 3 km: 0.027 deg of latitude, 0.0416 deg of longitude at 49.6 N.
BBOX = (17.1205, 49.5077, 17.4377, 49.6889)
SOURCE = {
    "sources": [URL, "https://rsd.cz/web/guest/silnice-a-dalnice/scitani-dopravy"],
    "licence": "Public ArcGIS map service; no licence stated on the layer",
    "attribution": "Ředitelství silnic a dálnic ČR, Celostátní sčítání dopravy 2025",
}


def complete(page):
    if not isinstance(page.get("features"), list) or page.get("exceededTransferLimit"):
        raise ValueError("ŘSD query: no features list or more sections than one page")


def archive(client, con, work):
    client.get_json(f"{FEED}/layer16.json.gz", f"{URL}?f=json")
    rel = f"{FEED}/census2025_bbox.json.gz"
    params = {"where": "1=1", "geometry": ",".join(map(str, BBOX)), "geometryType": "esriGeometryEnvelope",
              "inSR": 4326, "spatialRel": "esriSpatialRelIntersects", "outFields": "*", "returnGeometry": "true",
              "outSR": 4326, "orderByFields": "OBJECTID", "f": "json"}
    page = client.get_json(rel, f"{URL}/query?{urlencode(params)}", check=complete)
    features = f"STRUCT(attributes {arcgis_attributes(page['fields'])}, geometry STRUCT(paths DOUBLE[][][]))[]"
    table = write_table(con, work, "rsd_census2025", f"""
        SELECT unnest(f.attributes),
               to_json({{'type': 'MultiLineString', 'coordinates': f.geometry.paths}})::VARCHAR AS geometry
        FROM (SELECT unnest(features) AS f FROM read_json({sql_list([client.raw / rel])}, format='auto',
                                                          maximum_object_size=268435456,
                                                          columns={{features: {sql_str(features)}}}))""")
    s = con.execute("""SELECT count(*) FILTER (WHERE "SV" IS NULL OR "SV" = 0), count(DISTINCT "CIS_SU"),
                              string_agg(DISTINCT trim("PKOD_TR_K"), ',' ORDER BY trim("PKOD_TR_K"))
                       FROM rsd_census2025""").fetchone()
    notes = [
        f"Sections intersecting the WGS84 envelope {BBOX} (Olomouc municipality + ~3 km), one request.",
        f"{s[1]} distinct section numbers; road classes PKOD_TR_K: {s[2]}; sections without SV (all vehicles/24 h, "
        f"annual average): {s[0]}.",
        "Counting season 2025, labelled preliminary by ŘSD. Annual average daily traffic, both directions; no "
        "timestamps.",
    ]
    return {**SOURCE, "tables": [table], "notes": notes}
