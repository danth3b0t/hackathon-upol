# Hackathon UPOL data index

20 November 2026 · [Hackathon catalogue](<https://hackathon.upol.cz/data/>)

The catalogue has 32 entries from nine providers, pointing to 25 distinct destinations. The numbers below follow the catalogue order. Original Czech titles, filenames and service identifiers are retained. Each entry distinguishes the catalogue description from the contents visible at its destination.

| Catalogue type | Entries |
| --- | --- |
| Tables | 10 |
| Spatial data | 11 |
| Dashboards / APIs | 4 |
| Documents | 1 |
| Data portals | 6 |

**Contents**

- [EnCLOD](#entry-01) · 01–08
- [Univerzita Palackého](#entry-09) · 09–16
- [Město Olomouc](#entry-17) · 17–21
- [Olomoucký kraj](#entry-22) · 22–25
- [FN Olomouc](#entry-26) · 26
- [Pocitové mapování](#entry-27) · 27–28
- [Telraam](#entry-29) · 29–30
- [Ministerstvo vnitra ČR](#entry-31) · 31
- [Vodafone × KGI UP](#entry-32) · 32

Shared destinations have a single contents list. For broad external catalogues, the index links to the live directory and identifies the records inspected. A link can identify a published file or service even where the provider did not return its contents.

## EnCLOD

<a id="entry-01"></a>

### 01 · EnCLOD senzorická síť města Olomouc

**Dashboard / API** · City sensor network dashboard. [Catalogue destination](<https://doprava.digital/d/df1d3519-ca97-4a4b-9086-7330f6629e4f/landing-page?orgId=1>)

The Grafana landing page did not expose its panel list during inspection. The project publishes individually linked dashboards in [Data a aplikace](#entry-04).

<a id="entry-02"></a>

### 02 · Tepelné ostrovy a parkoviště

**Dashboard / API** · Urban heat islands and parking. The destination is the CITIQ documentation hub. [Catalogue destination](<https://iot.citiq.cloud/portal/docs/>)

The card opens the public CITIQ hub. Its Olomouc heat-island and parking file views are listed below. The full hub inventory is in [entry 08](#entry-08).

| CITIQ view | View type | Manifest formats |
| --- | --- | --- |
| [Kontrolní měření teplených ostrovů Olomouc](<https://iot.citiq.cloud/portal/docs/manual-measurmetn-enclod-olomouc/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/manual-measurmetn-enclod-olomouc/>) | File | Unspecified |
| [Obsazenost parkovacích ploch v Olomouci](<https://iot.citiq.cloud/portal/docs/area-occupancy-olomouc/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/area-occupancy-olomouc/>) | File | CSV |

The heat-island control-measurement view lists zero files. The parking view contains 49 monthly data and description files, indexed in [entry 05](#entry-05).

<a id="entry-03"></a>

### 03 · Mikrozóny Olomouce – agregované ukazatele

**Spatial data** · 61 microzones. Age groups, day and night population, buildings and dwellings, services, businesses, greenery, forests, surface temperature, footpaths, cycleways, parking spaces, lighting and utility networks. Catalogue formats include CSV, Excel, SHP, GeoJSON, KML and FileGDB. [Catalogue destination](<https://www.arcgis.com/home/item.html?id=2e8b95151fd04363ad3df2a31062fc44>)

The catalogue names three layer versions, `v1`, `v1_2` and `v2`. The linked ArcGIS item did not expose individual layer IDs during inspection.

<a id="entry-04"></a>

### 04 · Meteorologická data senzorové sítě

**Table** · Air pressure, relative humidity, wind direction and speed, air temperature and soil temperatures at several depths. [Catalogue destination](<https://olomouc.digital/data-aplikace/>)

Entries 04–07 open the same project page. Its contents below follow the page’s own headings.


**Aplikace**

- [Městské tepelné ostrovy v Olomouci](<https://doprava.digital/d/enclod-wrapper/enclod-digtal-tools?from=1787274206504&orgId=1&to=1787295806504&var-selected_page=https%3A%2F%2Fiot.citiq.cloud%2Fdashboard%2Fenvironmental%2Fheat-islands%2F>)
- [Tropické noci v Olomouci](<https://doprava.digital/d/enclod-wrapper/enclod-digtal-tools?from=1787274206504&orgId=1&to=1787295806504&var-selected_page=https%3A%2F%2Fremix-olomouc-meteo-dashboard-78908245901.europe-west1.run.app>)
- [Sledování mrazu a tání na komunikacích](<https://doprava.digital/d/enclod-wrapper/enclod-digtal-tools?from=1787274206504&orgId=1&to=1787295806504&var-selected_page=https%3A%2F%2Fremix-frost-thaw-olomouc-78908245901.europe-west1.run.app>)
- [Diurnal Temperature Range pro město Olomouc](<https://doprava.digital/d/enclod-wrapper/enclod-digtal-tools?from=1787274206504&orgId=1&to=1787295806504&var-selected_page=https%3A%2F%2Fremix-dtr-olomouc-78908245901.europe-west1.run.app>)
- [Heating Degree Days a Cooling Degree Days pro město Olomouc](<https://doprava.digital/d/enclod-wrapper/enclod-digtal-tools?from=1787274206504&orgId=1&to=1787295806504&var-selected_page=https%3A%2F%2Fremix-citiq-cdd-hdd-dashboard-78908245901.europe-west1.run.app>)
- [Mikrozóny v Olomouci](<https://kgi-upol.maps.arcgis.com/apps/dashboards/54f9fe79fe6c480fa85afbcfc61e4e54>)
- [Mikrozóny v Debrecen](<https://www.arcgis.com/apps/dashboards/e41d819486c14b1385919b9fa592a310>)
- [Mikrozóny v Nova Gorica](<https://www.arcgis.com/apps/dashboards/03433511e0cf4de68d5d723ae63d163b>)
- [Mikrozóny v Žilina](<https://www.arcgis.com/apps/dashboards/4382b05e1b624a2db442ae17f36aa6a8>)

**Dopravní dashboardy**

- [Únor 2025](<https://doprava.digital/dashboard/snapshot/eAJymTZfWKpHl1dimAgsl4fPrYV02pE0>)
- [Březen 2025](<https://doprava.digital/dashboard/snapshot/1CqnmZn0QQAoO7y9jcjasReXXGSMNPBK>)
- [Duben 2025](<https://doprava.digital/dashboard/snapshot/Ijc9UjyjMMmgKi5I2980CF8c2TY3RpV9>)
- [Květen 2025](<https://doprava.digital/dashboard/snapshot/utq8o9ViHFjnKxHhiKq5zfLr0oFOdk98>)
- [Říjen–Prosinec 2024](<https://doprava.digital/dashboard/snapshot/AthPv3s0BWXHhkLFfJ4YjNx6DzYNULML>)

**Ukázky dat**

- [Dopravní profily (hodinový nájezd)](<https://olomouc.digital/wp-content/uploads/2025/10/dopravni_profily_olomouc_hodinovy_najezd.csv>) · `dopravni_profily_olomouc_hodinovy_najezd.csv`
- [Dopravní profily (hodinový nájezd + směr)](<https://olomouc.digital/wp-content/uploads/2025/10/ukazda_dopravni_profily_najezd1h_smer.csv>) · `ukazda_dopravni_profily_najezd1h_smer.csv`
- [Dopravní detektory (15m)](<https://olomouc.digital/wp-content/uploads/2025/10/ukazka_dopravni_detektory_15m.csv>) · `ukazka_dopravni_detektory_15m.csv`
- [Meteostanice (min/max)](<https://olomouc.digital/wp-content/uploads/2025/10/ukazka_dat_15m_min_max_sum.csv>) · `ukazka_dat_15m_min_max_sum.csv`
- [Meteostanice (týdenní data)](<https://olomouc.digital/wp-content/uploads/2025/10/meteostanice_last7d_mean_max_min.csv>) · `meteostanice_last7d_mean_max_min.csv`
- [Meteostanice (geoJSON)](<https://olomouc.digital/wp-content/uploads/2025/10/ukazka_last_data_meteostanice.zip>) · `ukazka_last_data_meteostanice.zip`
- [Metadata (json)](<https://olomouc.digital/wp-content/uploads/2025/10/ukazka_metadata_oblasti.zip>) · `ukazka_metadata_oblasti.zip`

**Studentské práce**

- [Mobility at the Envelopa Campus, Olomouc](<https://mariaannaa.github.io/envelopa_dashboard/>)
  - [Dashboard](<https://mariaannaa.github.io/envelopa_dashboard/dashboard.html>)
  - [Time Comparison](<https://mariaannaa.github.io/envelopa_dashboard/time_comparison.html>)
  - [Sensor Comparison](<https://mariaannaa.github.io/envelopa_dashboard/sensor_comparison.html>)
  - [Other Findings](<https://mariaannaa.github.io/envelopa_dashboard/analysis.html>)
  - Dashboard layers include EnCLOD counts (12 May 2025–10 May 2026), Telraam counts (31 October 2025–10 May 2026), Nextbike assumed routes (12 May–30 November 2025) and the campus boundary.
- [Urban Heat Islands in Olomouc](<https://experience.arcgis.com/experience/bd0cb55005cf4592a6a077444d34ed48>)

<a id="entry-05"></a>

### 05 · Obsazenost parkovacích ploch

**Table** · Capacity, vehicle entries and exits by day and month, and occupancy by hour. The catalogue describes eight car parks. [Catalogue destination](<https://olomouc.digital/data-aplikace/>)

The linked page’s [files and dashboards are indexed in entry 04](#entry-04).

The separate CITIQ file view describes nine parking areas. [Provider view directory](<https://iot.citiq.cloud/portal/docs/>)

**Monthly downloads**

| Month | Occupancy summary | Occupancy time series | Dataset description |
| --- | --- | --- | --- |
| 2025-10 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/145/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/146/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/144/>) |
| 2025-09 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/147/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/148/>) | — |
| 2025-08 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/149/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/150/>) | — |
| 2025-07 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/152/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/153/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/151/>) |
| 2025-06 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/155/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/156/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/154/>) |
| 2025-05 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/158/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/159/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/157/>) |
| 2025-04 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/161/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/162/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/160/>) |
| 2025-03 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/164/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/165/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/163/>) |
| 2025-02 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/167/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/168/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/166/>) |
| 2025-01 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/170/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/171/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/169/>) |
| 2024-12 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/173/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/174/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/172/>) |
| 2024-11 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/176/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/177/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/175/>) |
| 2024-10 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/179/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/180/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/178/>) |
| 2024-09 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/182/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/183/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/181/>) |
| 2024-08 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/185/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/186/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/184/>) |
| 2024-07 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/188/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/189/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/187/>) |
| 2024-06 | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/191/>) | [CSV](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/192/>) | [MD](<https://iot.citiq.cloud/portal/docs/file/area-occupancy-olomouc/download/190/>) |

<a id="entry-06"></a>

### 06 · Počty průjezdů dopravními profily

**Table** · Traffic by lane, hour and day, 15-minute detail, vehicle classes and speed bands across roughly 30 profiles. [Catalogue destination](<https://olomouc.digital/data-aplikace/>)

The linked page’s [files and dashboards are indexed in entry 04](#entry-04).

- [Dopravní profily (hodinový nájezd)](<https://olomouc.digital/wp-content/uploads/2025/10/dopravni_profily_olomouc_hodinovy_najezd.csv>)
- [Dopravní profily (hodinový nájezd + směr)](<https://olomouc.digital/wp-content/uploads/2025/10/ukazda_dopravni_profily_najezd1h_smer.csv>)
- [Dopravní detektory (15m)](<https://olomouc.digital/wp-content/uploads/2025/10/ukazka_dopravni_detektory_15m.csv>)

<a id="entry-07"></a>

### 07 · Základní ukazatele za mikrozóny

**Table** · About 30 static indicators per microzone covering population, amenities, road and utility network lengths, and greenery. [Catalogue destination](<https://olomouc.digital/data-aplikace/>)

The linked page’s [files and dashboards are indexed in entry 04](#entry-04).

- [Mikrozóny v Olomouci](<https://kgi-upol.maps.arcgis.com/apps/dashboards/54f9fe79fe6c480fa85afbcfc61e4e54>)

<a id="entry-08"></a>

### 08 · CITIQ IoT portál – dokumentace

**Data portal** · Sensor data views, formats and access documentation. [Catalogue destination](<https://iot.citiq.cloud/portal/docs/>)

The provider manifest lists 20 public views. Its “FILE” entries represent published files. Formats below are the formats named for each view. [Manifest and measurement dictionary](<https://iot.citiq.cloud/portal/docs/manifest/>)

| Public view / endpoint | View type | Manifest formats |
| --- | --- | --- |
| [Doprava - Olomouc](<https://iot.citiq.cloud/portal/docs/olomouc-traffic/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/olomouc-traffic/>) | Latest value | JSON, GeoJSON, CSV |
| [Doprava Olomouc - Historické hodnoty](<https://iot.citiq.cloud/portal/docs/olomouc-traffic-history/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/olomouc-traffic-history/>) | Time series | JSON, CSV |
| [Doprava Orlová](<https://iot.citiq.cloud/portal/docs/traffic-orlova/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/traffic-orlova/>) | Time series | CSV |
| [Doprava Žilina - Clevernet](<https://iot.citiq.cloud/portal/docs/doprava-zilina/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/doprava-zilina/>) | Time series | JSON, CSV |
| [Doprava Žilina - Enclod](<https://iot.citiq.cloud/portal/docs/enclod-traffic-zilina/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/enclod-traffic-zilina/>) | Time series | JSON, CSV |
| [Doprava Žilina - NXTLVL Parking](<https://iot.citiq.cloud/portal/docs/doprava-zilina-nxtlvl/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/doprava-zilina-nxtlvl/>) | Time series | JSON, CSV |
| [Dopravní brány Olomouc - Celkový přehled](<https://iot.citiq.cloud/portal/docs/dopravni-brany-olomouc/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/dopravni-brany-olomouc/>) | Time series | JSON, CSV, ArcGIS |
| [Dopravní profily Olomouc](<https://iot.citiq.cloud/portal/docs/olomouc-traffic-gates/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/olomouc-traffic-gates/>) | Time series | JSON, CSV |
| [Dopravní senzory Olomouc - Detailní přehled](<https://iot.citiq.cloud/portal/docs/dopravni-senzory-olomouc/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/dopravni-senzory-olomouc/>) | Time series | JSON, CSV, ArcGIS |
| [Kontrolní měření teplených ostrovů Olomouc](<https://iot.citiq.cloud/portal/docs/manual-measurmetn-enclod-olomouc/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/manual-measurmetn-enclod-olomouc/>) | File | Unspecified |
| [Meteorologická data Olomouc](<https://iot.citiq.cloud/portal/docs/meteorological-data-olomouc/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/meteorological-data-olomouc/>) | Time series | JSON, CSV |
| [Meteostanice Olomouc](<https://iot.citiq.cloud/portal/docs/verejny-prehled-teploty/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/verejny-prehled-teploty/>) | Latest value | JSON, GeoJSON, CSV |
| [Meteostanice Olomouc - Historické hodnoty](<https://iot.citiq.cloud/portal/docs/olomouc-meteostanice/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/olomouc-meteostanice/>) | Time series | JSON, CSV |
| [Meteostanice Žilina](<https://iot.citiq.cloud/portal/docs/meteorological-data-zilina/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/meteorological-data-zilina/>) | Time series | JSON, CSV |
| [Mikrozony Žilina](<https://iot.citiq.cloud/portal/docs/microzones-zilina/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/microzones-zilina/>) | File | GeoJSON, CSV |
| [Obsazenost parkovacích ploch v Olomouci](<https://iot.citiq.cloud/portal/docs/area-occupancy-olomouc/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/area-occupancy-olomouc/>) | File | CSV |
| [Obsazenost sídliště Hájik](<https://iot.citiq.cloud/portal/docs/occupancy_hajik/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/occupancy_hajik/>) | File | CSV |
| [Passport přechodů - Žilina](<https://iot.citiq.cloud/portal/docs/crosswalks-zilina_2026/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/crosswalks-zilina_2026/>) | File | CSV |
| [Pozice senzorů - Žilina](<https://iot.citiq.cloud/portal/docs/sensors-locations-zilina/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/sensors-locations-zilina/>) | File | CSV |
| [Traffic Debrecen - EnCLOD](<https://iot.citiq.cloud/portal/docs/traffic-debrecen-enclod/>) · [API](<https://iot.citiq.cloud/portal/api/v2/view/traffic-debrecen-enclod/>) | Time series | JSON, CSV |

**Files in the other file views**

- Pozice senzorů - Žilina
  - [metadata_zarizeni · ZIP](<https://iot.citiq.cloud/portal/docs/file/sensors-locations-zilina/download/202/>)
- Mikrozony Žilina
  - [Mikrozony Žilina · GEOJSON](<https://iot.citiq.cloud/portal/docs/file/microzones-zilina/download/210/>)
- Passport přechodů - Žilina
  - [Passport přechodů 05.10.2026 · GEOJSON](<https://iot.citiq.cloud/portal/docs/file/crosswalks-zilina_2026/download/208/>)
  - [Passport přechodů 05.10.2026 · CSV](<https://iot.citiq.cloud/portal/docs/file/crosswalks-zilina_2026/download/209/>)
  - [Priechody Žilina - základné parametre · KML](<https://iot.citiq.cloud/portal/docs/file/crosswalks-zilina_2026/download/198/>)
  - [Priechody Žilina - základné parametre (xlsx) · XLSX](<https://iot.citiq.cloud/portal/docs/file/crosswalks-zilina_2026/download/199/>)
- Obsazenost sídliště Hájik
  - [obsazenost_01_03_2026 · CSV](<https://iot.citiq.cloud/portal/docs/file/occupancy_hajik/download/207/>)
  - [obsazenost_01_06_2025 · CSV](<https://iot.citiq.cloud/portal/docs/file/occupancy_hajik/download/205/>)
  - [obsazenost_06_09_2024 · CSV](<https://iot.citiq.cloud/portal/docs/file/occupancy_hajik/download/203/>)
  - [obsazenost_06_12_2025 · CSV](<https://iot.citiq.cloud/portal/docs/file/occupancy_hajik/download/206/>)
  - [obsazenost_09_12_2024 · CSV](<https://iot.citiq.cloud/portal/docs/file/occupancy_hajik/download/204/>)

The Olomouc parking files are indexed by month in [entry 05](#entry-05). The heat-island control-measurement view has no files listed.

## Univerzita Palackého

<a id="entry-09"></a>

### 09 · OpenStreetMap – základní topografická data (2023)

**Spatial data** · Roads, railways, administrative boundaries, forests and points of interest. The card lists SHP and FileGDB and links to Geofabrik’s Europe directory. [Catalogue destination](<https://download.geofabrik.de/europe.html>)

Geofabrik publishes a current regional extract and a dated file archive. The catalogue year and the provider’s latest downloads have different dates.

- [Czech Republic · country extract and regional directory](<https://download.geofabrik.de/europe/czech-republic.html>)
- [Olomoucký kraj · regional extract and dated files](<https://download.geofabrik.de/europe/czech-republic/olomoucky/>)
  - [olomoucky-latest.osm.pbf](<https://download.geofabrik.de/europe/czech-republic/olomoucky/olomoucky-latest.osm.pbf>)
  - [olomoucky-latest-free.shp.zip](<https://download.geofabrik.de/europe/czech-republic/olomoucky/olomoucky-latest-free.shp.zip>)
  - [olomoucky-latest-free.gpkg.zip](<https://download.geofabrik.de/europe/czech-republic/olomoucky/olomoucky-latest-free.gpkg.zip>)
  - [olomoucky.geojson](<https://download.geofabrik.de/europe/czech-republic/olomoucky/olomoucky.geojson>) · extent polygon
  - [Incremental changes (.osc.gz)](<https://download.geofabrik.de/europe/czech-republic/olomoucky/updates/>)

<a id="entry-10"></a>

### 10 · Zahraniční studenti v českých programech UP (2024)

**Table** · Counts of international students enrolled in Czech-taught UP programmes. [Catalogue destination](<https://docs.google.com/spreadsheets/d/1hreORnxzBoxitxeLe9vs1R9RubUorFab/edit?usp=drive_link&ouid=112558220386519013353&rtpof=true&sd=true>)

- [zahranicni_studenti_ceske_programy_24.xls](<https://docs.google.com/spreadsheets/d/1hreORnxzBoxitxeLe9vs1R9RubUorFab/edit?usp=drivesdk&ouid=112166033854405249866&rtpof=true&sd=true>) · legacy Excel workbook. Worksheet `dopis (2)`.

<a id="entry-11"></a>

### 11 · Open Transport Map – navigační data (2023)

**Spatial data** · Routable road network. The catalogue lists SHP and FileGDB. [Catalogue destination](<https://opentransportmap.info/download/>)

The catalogue’s download URL returned HTTP 404. No downloadable 2023 file was verified there.

<a id="entry-12"></a>

### 12 · Cyklotrasy

**Spatial data** · Olomouc cycle routes. [Catalogue destination](<https://drive.google.com/drive/folders/1ydLadkPsboPwtShVrP6ZUp5gBmJDdS3O?usp=drive_link>)

- [cyklo_krovak.zip](<https://drive.google.com/file/d/1FhPNEVXmsFwdDoXaaqSpeLqQ6Sat-FQj/view?usp=drivesdk>) · ZIP
  - `cyklo_krovak/cyklotrasy.shp` with `.cpg`, `.dbf`, `.prj`, `.sbn`, `.sbx`, `.shp.xml` and `.shx` companion files.
- [cyklotrasy_metadata](<https://docs.google.com/document/d/1ABtxAll1bMmeQw8agcTJuo1XR461SMQtyVSRiL4Hbuk/edit?usp=drivesdk>) · Google Docs
  - Route attributes and legend, including the implementation-status field `STAV_REAL`.

<a id="entry-13"></a>

### 13 · Počty studentů UP (2022)

**Table** · Student counts by university workplace. [Catalogue destination](<https://drive.google.com/drive/folders/1ItkOpHCp25I6J6ViKAQCQNZPVLW-3tn_?usp=drive_link>)

- [studenti_katedry_2022](<https://docs.google.com/spreadsheets/d/1W8_rf5xsdqo48pt9wcMzt38mWFOHgZPfqZuSWG8K-ZU/edit?usp=drivesdk>) · Google Sheets
  - [studenti](<https://docs.google.com/spreadsheets/d/1W8_rf5xsdqo48pt9wcMzt38mWFOHgZPfqZuSWG8K-ZU/edit#gid=1209569413>). Faculty or department, student count on 31 December 2022, share without an assigned guarantor department.

<a id="entry-14"></a>

### 14 · Pracoviště UP (2023)

**Table** · University workplaces, names, coordinates and addresses. [Catalogue destination](<https://drive.google.com/drive/folders/1_GAGlSFYhhtd-gdIP_p_fR_SEW9pk0Cn?usp=drive_link>)

- [pracoviste](<https://docs.google.com/spreadsheets/d/122CD20WQJu9j8SE0sJzzYe-WoCYLBE3as60EaLoQOdw/edit?usp=drivesdk>) · Google Sheets
  - [mapy_budova](<https://docs.google.com/spreadsheets/d/122CD20WQJu9j8SE0sJzzYe-WoCYLBE3as60EaLoQOdw/edit#gid=1822730273>). Kod Budovy, Budova, Kod fakulty, Adresa, Lat, Lon, Web.
  - [mapy_pracoviste](<https://docs.google.com/spreadsheets/d/122CD20WQJu9j8SE0sJzzYe-WoCYLBE3as60EaLoQOdw/edit#gid=506422562>). ID pracoviste, Kod fakulty, Nazev, Kod budovy, Adresa, Lat, Lon, Web.

<a id="entry-15"></a>

### 15 · Spotřeba energií UP (2023)

**Table** · Gas, heat, water and electricity consumption and costs by building. The catalogue labels the period 2021–2023. [Catalogue destination](<https://drive.google.com/drive/folders/1faiQn97tuGtG7rn-XDlvLLbYSO6EyuUQ?usp=drive_link>)

- [Energie 2020](<https://docs.google.com/spreadsheets/d/1fpWHeii9zdlWppLDqcUo_GMqkOpwrZnmLJBaQmlZ7WQ/edit?usp=drivesdk>) · Google Sheets
  - [Sheet1](<https://docs.google.com/spreadsheets/d/1fpWHeii9zdlWppLDqcUo_GMqkOpwrZnmLJBaQmlZ7WQ/edit#gid=402685375>). Consumption point, reporting period, quantities and amounts by utility, total amount.
- [Energie 2021](<https://docs.google.com/spreadsheets/d/1hZ-0Ly2KTqq4VI2sky6Rm4fSt7jXYQS1L-DpS6Fa2AI/edit?usp=drivesdk>) · Google Sheets
  - [Sheet1](<https://docs.google.com/spreadsheets/d/1hZ-0Ly2KTqq4VI2sky6Rm4fSt7jXYQS1L-DpS6Fa2AI/edit#gid=1691875118>). Consumption point, reporting period, quantities and amounts by utility, total amount.
- [energie 2022](<https://docs.google.com/spreadsheets/d/1BOts71xxbgDBQrzYNCfh4nByTzabBfxxTJhpOQTpSdM/edit?usp=drivesdk>) · Google Sheets
  - [Sheet1](<https://docs.google.com/spreadsheets/d/1BOts71xxbgDBQrzYNCfh4nByTzabBfxxTJhpOQTpSdM/edit#gid=355925075>). Consumption point, reporting period, quantities and amounts by utility, total amount.

The three file titles cover 2020–2022. No 2023 worksheet was listed in this folder.

<a id="entry-16"></a>

### 16 · Report udržitelného rozvoje UP 2023

**Document** · University sustainability report for 2023, including tables. PDF, 28 pages. [Catalogue destination](<https://udrzitelna.upol.cz/files/cm/Udrzitelna_univerzita/Report_udrzitelneho_rozvoje_UP_2023.pdf>)

The linked PDF is the report itself. It covers the university’s 2022–2023 sustainability action plan and its 2023 reporting year.

## Město Olomouc

<a id="entry-17"></a>

### 17 · Cyklostezky Olomouc – trasy

**Spatial data** · Cycle path lines. The city cards list CSV, KML, SHP, GeoJSON and GDB. [Catalogue destination](<https://opendata.olomouc.eu/>)

Service names below appear in the [city’s ArcGIS REST directory](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/>). The links use those service names. Individual service responses were unavailable for some entries.

- [cyklostezky_olm](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/cyklostezky_olm/FeatureServer>)
- [Cyklostezky_Olomouc](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/Cyklostezky_Olomouc/FeatureServer>)

- [Cyklostezky_Olomouc · layer 0](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/ArcGIS/rest/services/Cyklostezky_Olomouc/FeatureServer/0>)

<a id="entry-18"></a>

### 18 · Cyklostezky Olomouc – stojany na kola

**Spatial data** · Bicycle rack locations. The catalogue lists CSV, KML, SHP, GeoJSON and GDB. [Catalogue destination](<https://opendata.olomouc.eu/>)

Service names below appear in the [city’s ArcGIS REST directory](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/>). The links use those service names. Individual service responses were unavailable for some entries.

- [cyklisticke_stojany_olm](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/cyklisticke_stojany_olm/FeatureServer>)
- [Cyklostojany_SMOl_view](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/Cyklostojany_SMOl_view/FeatureServer>)

<a id="entry-19"></a>

### 19 · Brownfieldy Olomouc

**Spatial data** · Brownfield polygons, names, descriptions and areas. The catalogue lists CSV, KML, SHP, GeoJSON and GDB. [Catalogue destination](<https://opendata.olomouc.eu/>)

Service names below appear in the [city’s ArcGIS REST directory](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/>). The links use those service names. Individual service responses were unavailable for some entries.

- [Brownfield](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/Brownfield/FeatureServer>)
- [Brownfieldy](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/Brownfieldy/FeatureServer>)

<a id="entry-20"></a>

### 20 · Cenová mapa 2006–2023

**Spatial data** · Building-land valuation maps. The catalogue lists CSV, KML, SHP, GeoJSON and GDB. [Catalogue destination](<https://opendata.olomouc.eu/>)

Service names below appear in the [city’s ArcGIS REST directory](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/>). The links use those service names. Individual service responses were unavailable for some entries.

- [CM_2006_2007](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2006_2007/FeatureServer>)
- [CM_2007_2008](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2007_2008/FeatureServer>)
- [CM_2008_2009](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2008_2009/FeatureServer>)
- [CM_2009_2010](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2009_2010/FeatureServer>)
- [CM_2010_2011](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2010_2011/FeatureServer>)
- [CM_2011_2012](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2011_2012/FeatureServer>)
- [CM_2012_2013](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2012_2013/FeatureServer>)
- [CM_2013_2014](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2013_2014/FeatureServer>)
- [CM_2014_2015](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2014_2015/FeatureServer>)
- [CM_2015_2016](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2015_2016/FeatureServer>)
- [CM_2016_2017](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2016_2017/FeatureServer>)
- [CM_2018](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2018/FeatureServer>)
- [CM_2019](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2019/FeatureServer>)
- [CM_2020](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2020/FeatureServer>)
- [CM_2021](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2021/FeatureServer>)
- [CM2022](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM2022/FeatureServer>)
- [CM_2023](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/CM_2023/FeatureServer>)

<a id="entry-21"></a>

### 21 · Otevřená data ze senzorů města Olomouce (portál Invipo)

**Data portal** · Traffic detector occupancy, load and aggregates, and historical weather measurements. JSON API. [Catalogue destination](<https://data-ol.invipo.partners/>)

The linked Invipo portal did not return a readable endpoint directory. The data types above come from the hackathon card.

## Olomoucký kraj

<a id="entry-22"></a>

### 22 · Portál otevřených dat Olomouckého kraje

**Data portal** · Regional open-data catalogue. Examples on the hackathon card include education, regional development plans and winter road maintenance. [Catalogue destination](<https://www.dataok.cz/>)

The regional website links to its [dataset search](<https://www.dataok.cz/search?collection=dataset>). Its interactive listing did not render. The national catalogue’s provider listing reports 86 records. The table below identifies the 60 regional records verified here. A record link opens its detail page where available, or the national results page that lists it. [Full provider listing](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>)

| Regional record | Service or layer |
| --- | --- |
| [certifikované produkty pod regionálními značkami Olomouckého kraje](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [datový katalog](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [datový katalog beta](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [dobrovolné svazky obcí Olomouckého kraje - sídla](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fbd7a2df83ff5ab6e884bd3839cd17860>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/dobrovolne_svazky_obci_sidla/FeatureServer/0>) |
| [dopravní profily v Olomouci](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Ff7bd8c41b0ba3fcd2d92d4151d3e123e>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/dopravn%C3%AD_profily_v_Olomouci/FeatureServer/0>) |
| [Dostupnost dětských lékařů v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [Dostupnost gynekologů v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [Dostupnost lékáren v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [Dostupnost mateřských škol v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F08202a3cd0bf36518ed7bd6f36620ffc>) | — |
| [Dostupnost pošt v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [Dostupnost praktických lékařů pro dospělé v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [Dostupnost středních škol v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [Dostupnost zastávek MHD a VLD v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [Dostupnost zubních lékařů v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [Dostupnost základních škol v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [Dostupnost železničních stanic a zastávek v Olomouckém kraji](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [hledani AI](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [konzervatoře](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fef2203bfb4c7066fa6b3074393261d86>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/konzervato%C5%99e/FeatureServer/4>) |
| [linky hromadné dopravy v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fbc5b2ae368e826f00c09c01d6a58e0a7>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/linky_hromadn%C3%A9_dopravy_v_Olomouck%C3%A9m_kraji/FeatureServer/1>) |
| [lékařská a lékárenská pohotovostní služba v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F5fd37b621ac004ab1690ac3761dbe654>) | — |
| [mateřské školy](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F739a49c3b19e87f8a444414c0de4a941>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/mate%C5%99sk%C3%A9_%C5%A1koly/FeatureServer/1>) |
| [meteorologická data senzorové sítě města Olomouc](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fe8d969adbccd93434babf106f248ee5f>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/meteorologick%C3%A1_data_senzorov%C3%A9_s%C3%ADt%C4%9B_m%C4%9Bsta_Olomouc/FeatureServer/0>) |
| [meteostanice města Olomouc](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fd1a39bd073b2d570908e6139aa2cfb5c>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/meteostanice_m%C4%9Bsta_Olomouc/FeatureServer/0>) |
| [Migrační koridory](<https://data.gov.cz/datov%C3%A9-sady?poskytovatel=https%3A%2F%2Frpp-opendata.egon.gov.cz%2Fodrpp%2Fzdroj%2Forg%C3%A1n-ve%C5%99ejn%C3%A9-moci%2F60609460>) | — |
| [místní akční skupiny - sídla](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F18bafa1d6cb6382705937f30066e800a>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/M%C3%ADstn%C3%AD_ak%C4%8Dn%C3%AD_skupiny__s%C3%ADdla/FeatureServer/0>) |
| [místní akční skupiny - územní působnost](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F2abee09ca38bd3ffcad61a41d852059b>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/M%C3%ADstn%C3%AD_ak%C4%8Dn%C3%AD_skupiny___%C3%BAzemn%C3%AD_p%C5%AFsobnost/FeatureServer/1>) |
| [návštěvnosti vybraných turistických cílů v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F11a128767602f21358e8ad9b907e3aa2>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/n%C3%A1v%C5%A1t%C4%9Bvnosti_vybran%C3%BDch_turistick%C3%BDch_c%C3%ADl%C5%AF_v_Olomouck%C3%A9m_kraji/FeatureServer/0>) |
| [oceněné produkty soutěže Regionální potravina Olomouckého kraje](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F9e3596fe9b79c7d15e7513d814a3bc13>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/ocen%C4%9Bn%C3%A9_produkty_sout%C4%9B%C5%BEe_Region%C3%A1ln%C3%AD_potravina_Olomouck%C3%A9ho_kraje/FeatureServer/2>) |
| [oceněné produkty soutěže Výrobek Olomouckého kraje](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F7d8cfc4857004f82b645aeb8715d080c>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/ocen%C4%9Bn%C3%A9_produkty_sout%C4%9B%C5%BEe_V%C3%BDrobek_Olomouck%C3%A9ho_kraje/FeatureServer/2>) |
| [organizační struktura Krajského úřadu Olomouckého kraje](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Faff1a94d44cbf3b435591fb60d609237>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/Hosted/organiza%C4%8Dn%C3%AD_struktura_K%C3%9AOK/FeatureServer/0>) |
| [parkovací zóny v Olomouci](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F8318a928d894660d7a6f966643a7ad9f>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/parkovac%C3%AD_z%C3%B3ny_v_Olomouci/FeatureServer/0>) |
| [plán zimní údržby silnic Olomouckého kraje](<https://data.gov.cz/datov%C3%A9-sady?form%C3%A1ty=http%3A%2F%2Fpublications.europa.eu%2Fresource%2Fauthority%2Ffile-type%2FGEOJSON&kl%C3%AD%C4%8Dov%C3%A1-slova=opendata&po%C4%8Det-form%C3%A1t%C5%AF=48&po%C4%8Det-kategorie-hvd=36&po%C4%8Det-poskytovatel%C5%AF=24&t%C3%A9mata=http%3A%2F%2Fpublications.europa.eu%2Fresource%2Fauthority%2Fdata-theme%2FTRAN>) | — |
| [počty průjezdů automobilů dopravními profily v Olomouci](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fb8e4b0f61b20d6d120a55e77e604630a>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/po%C4%8Dty_pr%C5%AFjezd%C5%AF_automobil%C5%AF_dopravn%C3%ADmi_profily_v_Olomouci/FeatureServer/0>) |
| [provozovatelé kulturně kreativních odvětví](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F07482eadc7d31c2f016ee2dc6eb835f9>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/provozovatel%C3%A9_kulturn%C4%9B_kreativn%C3%ADch_odv%C4%9Btv%C3%AD/FeatureServer/0>) |
| [publikační plán Olomouckého kraje](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F950f8792c975c4229db3963af190a386>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/publika%C4%8Dn%C3%AD_pl%C3%A1n_Olomouck%C3%A9ho_kraje/FeatureServer/0>) |
| [přírodní parky v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F2b2b684a459254835ea7754ef3b1725b>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/ZIPR_prirodni_parky/FeatureServer/0>) |
| [příspěvkové organizace Olomouckého kraje - areály (bod)](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F1af551a20d017d881786c4add18ce0f2>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/KUOK_PO_arealy_b/FeatureServer/1>) |
| [příspěvkové organizace Olomouckého kraje - budovy](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F37adb1e06a6427d0bbbfc0cde0c7ca8d>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/KUOK_PO_budovy_p/FeatureServer/2>) |
| [příspěvkové organizace Olomouckého kraje - parcely](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F1c7cf7c0057a7abda042ce6175bf16bf>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/KUOK_PO_parcely_p/FeatureServer/4>) |
| [příspěvkové organizace Olomouckého kraje - plochy areálů](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fd66b446bba66f1657ac18a27f93ff277>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/KUOK_PO_arealy_p/FeatureServer/3>) |
| [příspěvkové organizace Olomouckého kraje - sídla](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F60859a76f3834320d8ec7197c7bf2877>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/KUOK_PO_sidla_b/FeatureServer/0>) |
| [stavební úřady v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F4ce25471f928791d3e3a3125750c50f2>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/stavebn%C3%AD_%C3%BA%C5%99ady_v_Olomouck%C3%A9m_kraji/FeatureServer/0>) |
| [střední školy](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fdbf68cafed64f2c9c93070adf3ddb2e0>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/st%C5%99edn%C3%AD_%C5%A1koly/FeatureServer/3>) |
| [sídla škol a školských zařízení](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F4d6f12abf8b5adff2436378ce812b07f>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/s%C3%ADdla_%C5%A1kol_a_%C5%A1kolsk%C3%BDch_za%C5%99%C3%ADzen%C3%AD/FeatureServer/0>) |
| [turistická informační centra v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fc217df8cc801c7dcc54520f6cdf89cfd>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/Turistick%C3%A1_informa%C4%8Dn%C3%AD_centra_v_Olomouck%C3%A9m_kraji/FeatureServer/0>) |
| [veřejná pohřebiště v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F8d7aebb018465b1e09081e112cb01507>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/ve%C5%99ejn%C3%A1_poh%C5%99ebi%C5%A1t%C4%9B_v_Olomouck%C3%A9m_kraji/FeatureServer/0>) |
| [veřejné zakázky Olomouckého kraje](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F5ded2264260c3e11c6b468e8e8479451>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/ve%C5%99ejn%C3%A9_zak%C3%A1zky_Olomouck%C3%A9ho_kraje/FeatureServer/0>) |
| [veřejné zakázky Správy silnic Olomouckého kraje](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F5f2fc934810dba8b9fd32a142015a6d6>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/ve%C5%99ejn%C3%A9_zak%C3%A1zky_Spr%C3%A1vy_silnic_Olomouck%C3%A9ho_kraje/FeatureServer/1>) |
| [vyšší odborné školy](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F3acd499e64c8608d007f20daa14be685>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/vy%C5%A1%C5%A1%C3%AD_odborn%C3%A9_%C5%A1koly/FeatureServer/5>) |
| [výchovná a ubytovací zařízení](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fcf19356386e7852bda00d9b0b5b7d906>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/v%C3%BDchovn%C3%A1_a_ubytovac%C3%AD_za%C5%99%C3%ADzen%C3%AD/FeatureServer/8>) |
| [výzkum kulturní participace obyvatel Olomouckého kraje](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fdfcb0071d4a312b925989b560e0ce6d2>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/Hosted/v%C3%BDzkum_kulturn%C3%AD_participace_obyvatel_Olomouck%C3%A9ho_kraje/FeatureServer/0>) |
| [zastávky hromadné dopravy v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F2f45d1af07f3b3b6b2ecb3cc7e28855b>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/zast%C3%A1vky_hromadn%C3%A9_dopravy_v_Olomouck%C3%A9m_kraji/FeatureServer/0>) |
| [zařízení pro ústavní výchovu](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fee7c0cea5d9729991b1ba01c14590942>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/za%C5%99%C3%ADzen%C3%AD_pro_%C3%BAstavn%C3%AD_v%C3%BDchovu/FeatureServer/9>) |
| [zařízení školního stravování](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F7438f7953ca3761ec77b5857cd1a374c>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/za%C5%99%C3%ADzen%C3%AD_%C5%A1koln%C3%ADho_stravov%C3%A1n%C3%AD/FeatureServer/11>) |
| [zájmová a další vzdělávací zařízení](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F66a9af549cff78776c96f0260842b4e8>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/z%C3%A1jmov%C3%A1_a_dal%C5%A1%C3%AD_vzd%C4%9Bl%C3%A1vac%C3%AD_za%C5%99%C3%ADzen%C3%AD/FeatureServer/7>) |
| [základní umělecké a jazykové školy](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fd28cc200ad50f078e9fad7e25b0b9cfb>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/z%C3%A1kladn%C3%AD_um%C4%9Bleck%C3%A9_a_jazykov%C3%A9_%C5%A1koly/FeatureServer/6>) |
| [základní školy](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F8a6b92d63a08b4f73f119d3d99d71093>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/z%C3%A1kladn%C3%AD_%C5%A1koly/FeatureServer/2>) |
| [územní působnost stavebních úřadů v Olomouckém kraji](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F288f98c1446ffb49623b46db94a0ca83>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/%C3%BAzemn%C3%AD_p%C5%AFsobnost_stavebn%C3%ADch_%C3%BA%C5%99ad%C5%AF_v_Olomouck%C3%A9m_kraji/FeatureServer/1>) |
| [školská poradenská zařízení](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F5234f8f047a947b079f68482dfbd9390>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/%C5%A1kolsk%C3%A1_poradensk%C3%A1_za%C5%99%C3%ADzen%C3%AD/FeatureServer/10>) |
| [školská účelová zařízení](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Feec7389f5eb1a32e341851335a207c7e>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/%C5%A1kolsk%C3%A1_%C3%BA%C4%8Delov%C3%A1_za%C5%99%C3%ADzen%C3%AD/FeatureServer/12>) |

<a id="entry-23"></a>

### 23 · Senzorická data (Olomoucký kraj × EnCLOD)

**Data portal** · Weather, traffic volumes and profiles, weather stations and parking areas. Regional catalogue filtered by the ENCLOD tag. [Catalogue destination](<https://www.dataok.cz/search?collection=dataset&sort=Date%20Created%7Ccreated%7Cdesc&tags=ENCLOD>)

The national catalogue returns five EnCLOD-tagged regional datasets. The record pages list their available distributions. [Filtered records](<https://data.gov.cz/datov%C3%A9-sady?kl%C3%AD%C4%8Dov%C3%A1-slova=ENCLOD&kl%C3%AD%C4%8Dov%C3%A1-slova=opendata&po%C4%8Det-form%C3%A1t%C5%AF=48&po%C4%8Det-kl%C3%AD%C4%8Dov%C3%BDch-slov=96&po%C4%8Det-poskytovatel%C5%AF=60&po%C4%8Det-t%C3%A9mat=36>)

| Regional dataset | Service or layer |
| --- | --- |
| [dopravní profily v Olomouci](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Ff7bd8c41b0ba3fcd2d92d4151d3e123e>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/dopravn%C3%AD_profily_v_Olomouci/FeatureServer/0>) |
| [meteorologická data senzorové sítě města Olomouc](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fe8d969adbccd93434babf106f248ee5f>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/meteorologick%C3%A1_data_senzorov%C3%A9_s%C3%ADt%C4%9B_m%C4%9Bsta_Olomouc/FeatureServer/0>) |
| [meteostanice města Olomouc](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fd1a39bd073b2d570908e6139aa2cfb5c>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/meteostanice_m%C4%9Bsta_Olomouc/FeatureServer/0>) |
| [parkovací zóny v Olomouci](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2F8318a928d894660d7a6f966643a7ad9f>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/parkovac%C3%AD_z%C3%B3ny_v_Olomouci/FeatureServer/0>) |
| [počty průjezdů automobilů dopravními profily v Olomouci](<https://data.gov.cz/datov%C3%A1-sada?iri=https%3A%2F%2Fdata.gov.cz%2Fzdroj%2Fdatov%C3%A9-sady%2F60609460%2Fb8e4b0f61b20d6d120a55e77e604630a>) | [ArcGIS REST](<https://gisint.kr-olomoucky.cz/int/rest/services/OpenData/po%C4%8Dty_pr%C5%AFjezd%C5%AF_automobil%C5%AF_dopravn%C3%ADmi_profily_v_Olomouci/FeatureServer/0>) |

<a id="entry-24"></a>

### 24 · Dostupnost veřejné infrastruktury

**Spatial data** · The card describes walking and driving access to social services, post offices, schools and healthcare, with distance or time zones. Advertised formats are SHP and GeoJSON. [Catalogue destination](<https://drive.google.com/drive/folders/1NHTDq4391MfdcCbvN9pGcPOgDyj6FRGF?usp=sharing>)

- [datovy_model_statistika_2022.zip](<https://drive.google.com/file/d/1iBjXTw_s6M5ADFbHjJ6ZfQJ07ansdu8R/view?usp=drivesdk>) · ZIP
  - Archive members and workbook sheets are listed in [entry 25](#entry-25). This was the folder’s only item. The advertised accessibility layers were not present as separate downloads in this folder.

<a id="entry-25"></a>

### 25 · ČSÚ – demografie obcí Olomouckého kraje

**Table** · Population, births, deaths, natural change, migration, marriages and divorces by municipality and district. The card lists XLSX, 1971–2022. [Catalogue destination](<https://drive.google.com/file/d/1iBjXTw_s6M5ADFbHjJ6ZfQJ07ansdu8R/view?usp=sharing>)

- [datovy_model_statistika_2022.zip](<https://drive.google.com/file/d/1iBjXTw_s6M5ADFbHjJ6ZfQJ07ansdu8R/view?usp=drivesdk>) · ZIP, also listed in [entry 24](#entry-24).
  - `datovy_model_statistika_2022.xlsx` · 9 worksheets
    - `datovy model`
    - `ST_struktura`
    - `ST_obyvatelstvo`
    - `ST_bydleni`
    - `ST_ekonomika`
    - `ST_uzemi`
    - `RURU_struktura`
    - `RURU_vyhodnoceni_vyvazenosti_vz`
    - `RURU_aplikace`
  - `datovy_model_statistika_2022_v1.gdb/` · Esri file geodatabase with six user tables
    - `RURU_vyhodnoceni_vyvazenosti_uz`
    - `ST_bydleni`
    - `ST_ekonomika`
    - `ST_obyvatelstvo`
    - `ST_struktura`
    - `ST_uzemi`

## FN Olomouc

<a id="entry-26"></a>

### 26 · Pohyb vozidel v areálu FN Olomouc

**Table** · Anonymised vehicle entries and exits. Day, place, vehicle type and GPS. The catalogue also lists a legend and campus map. [Catalogue destination](<https://drive.google.com/drive/folders/1OecLfG-UyxkymMd-g98GN0gSVjV0xucD?usp=drive_link>)

- [Analýza pohybu vozidel v areálu Fakultní nemocnice Olomouc Hackathon UP 2024.docx](<https://docs.google.com/document/d/1z_KpSNz-kfULQWzj26hU315t1DfkbBRv/edit?usp=drivesdk&ouid=112166033854405249866&rtpof=true&sd=true>) · DOCX
- [HackathonUP-dataFNOL.xlsx](<https://docs.google.com/spreadsheets/d/1OBbVsLWMmsEz9qVjCWD3yzTaUI7CF31X/edit?usp=drivesdk&ouid=112166033854405249866&rtpof=true&sd=true>) · XLSX
  - The accompanying DOCX identifies a first-sheet legend, anonymised gate records and a campus map showing gates and parking areas.

## Pocitové mapování

<a id="entry-27"></a>

### 27 · Pocitové mapování města Olomouce

**Spatial data** · Resident-reported perceptions of temperature, safe travel, cycling infrastructure, flood protection, fear and the city overall. [Catalogue destination](<https://drive.google.com/drive/folders/1KOO1qDsLyiD1GQR376Gc2xfeijFLI0Xd?usp=sharing>)

- ['cyklistika-v-olomouci.geojson'](<https://drive.google.com/file/d/1igQ9ufFlN12TkRm3pJfJQuViZZjuxiw2/view?usp=drivesdk>) · GEOJSON
- ['pocit-nebezpeci-olomouc-2.geojson'](<https://drive.google.com/file/d/1pye_v4VMthjxMkJrnR7eJDFUxWiSs4sN/view?usp=drivesdk>) · GEOJSON
- ['pocitova-mapa-olomouce-3.geojson'](<https://drive.google.com/file/d/12nzyj39x4nKtJW2XmOcRHIjzBAbb93ZY/view?usp=drivesdk>) · GEOJSON
- ['pocitova-mapa-olomouce-4.geojson'](<https://drive.google.com/file/d/1IMA816Xxbtu8quX-8EywKvQOcQ9TjgTB/view?usp=drivesdk>) · GEOJSON
- [pocitova-teplotni-mapa-olomouce-2.geojson](<https://drive.google.com/file/d/1fMxndNcu6FM77LdcvpYPCAx-pe98YO1d/view?usp=drivesdk>) · GEOJSON
- [pocitova-teplotni-mapa-zimni-olomouce-4.geojson](<https://drive.google.com/file/d/1gn2r4MyB4ZJMmhpLnAIJTpf9ERoefzfg/view?usp=drivesdk>) · GEOJSON

<a id="entry-28"></a>

### 28 · Portál pocitového mapování Olomouce

**Data portal** · City portal for participatory perception maps and their results. [Catalogue destination](<https://pocitove-mapovani-olomouce-smol.hub.arcgis.com/>)

Service names below appear in the [city’s ArcGIS REST directory](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/>). The links use those service names. Individual service responses were unavailable for some entries.

- [cyklistika_v_Olomouci_–_body](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/cyklistika_v_Olomouci_%E2%80%93_body/FeatureServer>)
- [cyklistika_v_Olomouci_–_linie](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/cyklistika_v_Olomouci_%E2%80%93_linie/FeatureServer>)
- [letní_teplotní_pocitová_mapa_Olomouce_–_body](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/letn%C3%AD_teplotn%C3%AD_pocitov%C3%A1_mapa_Olomouce_%E2%80%93_body/FeatureServer>)
- [letní_teplotní_pocitová_mapa_Olomouce_–_polygony](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/letn%C3%AD_teplotn%C3%AD_pocitov%C3%A1_mapa_Olomouce_%E2%80%93_polygony/FeatureServer>)
- [pocit_nebezpečí_v_Olomouci](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/pocit_nebezpe%C4%8D%C3%AD_v_Olomouci/FeatureServer>)
- [pocitová_mapa_Olomouce_–_body](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/pocitov%C3%A1_mapa_Olomouce_%E2%80%93_body/FeatureServer>)
- [pocitová_mapa_Olomouce_–_linie](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/pocitov%C3%A1_mapa_Olomouce_%E2%80%93_linie/FeatureServer>)
- [pocitová_mapa_Olomouce_–_polygony](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/pocitov%C3%A1_mapa_Olomouce_%E2%80%93_polygony/FeatureServer>)
- [projekt_bezepecna_cesta_2026_view](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/projekt_bezepecna_cesta_2026_view/FeatureServer>)
- [zimní_teplotní_pocitová_mapa_Olomouce_–_body](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/zimn%C3%AD_teplotn%C3%AD_pocitov%C3%A1_mapa_Olomouce_%E2%80%93_body/FeatureServer>)
- [zimní_teplotní_pocitová_mapa_Olomouce_–_polygony](<https://services3.arcgis.com/W4pu2xsRj3cVEctz/arcgis/rest/services/zimn%C3%AD_teplotn%C3%AD_pocitov%C3%A1_mapa_Olomouce_%E2%80%93_polygony/FeatureServer>)

The portal groups maps under fear, the urban environment and cycling. The individually shared GeoJSON files are in [entry 27](#entry-27).

## Telraam

<a id="entry-29"></a>

### 29 · Telraam – napojení přes API a telraam.net

**Dashboard / API** · Hourly traffic counts for three Olomouc sensors, public sensor pages and API documentation. [Catalogue destination](<https://telraam-api.net/>)

The landing page links to [Telraam API documentation](<https://app.swaggerhub.com/apis-docs/telraam/Telraam-API/>). That documentation URL returned HTTP 404 during inspection. [Provider’s API access guide](<https://faq.telraam.net/article/27/you-wish-more-data-and-statistics-using-the-telraam-api>)

<a id="entry-30"></a>

### 30 · Telraam – tři senzory v Olomouci (dashboard mobility)

**Dashboard / API** · Directional counts of pedestrians, bicycles, cars and larger vehicles at Pevnost poznání and the main Faculty of Science building. Dashboard includes a table view. [Catalogue destination](<https://olomouc.digital/mobilita>)

The linked dashboard did not return a readable sensor list. Individual sensor IDs could not be verified from this destination.

## Ministerstvo vnitra ČR

<a id="entry-31"></a>

### 31 · Portál geolokačních mobilních dat (Kam dojíždíme)

**Data portal** · Municipal population and commuter counts, origin–destination matrices and hourly presence. Four 28-day periods across autumn 2021, spring 2022, summer 2022 and winter 2022/23. Mainly CSV. [Catalogue destination](<https://www.kamdojizdime.cz/portal-geolokacnich-dat>)

The provider lists three databases for each of the four periods. [O datech](<https://www.kamdojizdime.cz/o-datech>)

- Municipal resident counts and travel categories, including residents without a SIM, commuting frequency, second homes and visitors.
- Intermunicipal origin–destination counts by movement category.
- Hourly presence by municipality, hour of day, day of week and population category.

**Map views and project files**

- [Meziobecní dojížďka · four seasonal maps. Regionalizace · microregional and submicroregional views.](<https://www.kamdojizdime.cz/mapove-aplikace>)
- [Model mobility · ArcGIS application](<https://experience.arcgis.com/experience/780c878ee0a04bfb857d891f0c3988ec/page/%C4%8Cesk%C3%A1-republika/>)
- [Výstupy projektu · methodology by period](<https://www.kamdojizdime.cz/vystupy-projektu>)
  - [Podzim 2021 · methodology PDF](<https://www.kamdojizdime.cz/content/pages/184_ke-stazeni/modules/files/24_metodicky-postup-reseni-podzim-2021.pdf>)
  - [Jaro 2022 · methodology PDF](<https://www.kamdojizdime.cz/content/pages/184_ke-stazeni/modules/files/25_metodicky-postup-reseni-jaro-2022.pdf>)
  - [Léto 2022 · methodology PDF](<https://www.kamdojizdime.cz/content/pages/184_ke-stazeni/modules/files/26_metodicky-postup-reseni-leto-2022.pdf>)
  - [Zima 2022/2023 · methodology PDF](<https://www.kamdojizdime.cz/content/pages/184_ke-stazeni/modules/files/27_metodicky-postup-reseni-zima-2022-2023.pdf>)

## Vodafone × KGI UP

<a id="entry-32"></a>

### 32 · Mobilní data Vodafone – Olomoucký kraj (zaheslovaný soubor)

**Spatial data** · Aggregated SIM counts for residents, hourly presence, movements and commuting by municipality and Olomouc cadastral area, including a 10 km buffer around the region. Four four-week periods in summer and autumn of 2020 and 2022. The catalogue specifies 48 FileGDB layers in S-JTSK. Participant password supplied by email. [Catalogue destination](<https://drive.google.com/file/d/1TEX3wXDddJbtqQztFgY3-xLWfvFi9uk4/view?usp=sharing>)

- [Vodafone_data_26.zip](<https://drive.google.com/file/d/1TEX3wXDddJbtqQztFgY3-xLWfvFi9uk4/view?usp=drivesdk>) · password-protected ZIP, 83,494,129 bytes. The 48-layer count comes from the catalogue. Individual layer names were unavailable.
