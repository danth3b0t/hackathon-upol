# Closure simulator · milestone 1: observed replay

Observed EnCLOD counts on 17. listopadu (JIH, Sever) before and during the ŘSD 1+1 works on I/35 Velkomoravská
from 3 Nov 2025. Nothing here is simulated.

```sh
npm install
npm run data        # raw cache -> public/data/replay.json (DuckDB; refuses changed input rows)
npm run dev         # open the printed URL
npm test            # pipeline tests + build + browser tests
```

No shared cache (`../route-optimizer/scripts/.cache/enclod_autumn2025.json`)? `npm run data:fetch` pulls only the two
profiles from the regional ArcGIS service into `data/raw/` (ignored); the pinned row hash is identical.

- `pipeline/replay.py`: raw rows -> Parquet -> Europe/Prague quarter-hour grid -> legacy and complete-window results.
- `src/`: React + MapLibre + Observable Plot; it only displays `replay.json`.
- The timestamp is read as the start of the quarter (provider undocumented; same as the legacy code).
