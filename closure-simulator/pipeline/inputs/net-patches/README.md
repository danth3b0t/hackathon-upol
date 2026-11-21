# Network patches

Manual fixes to the OSM import, re-applied by `python -m network` on every build. Add a patch only for a problem that
blocks a check (non-reproducible build, deadlock, a wrong connection that strands traffic). Every patch set
`NN-short-name.*` needs its reason as one line in `NN-short-name.reason.txt`; the build refuses it otherwise.
Sets are applied in name order.

- `NN-short-name.osm.xml`: whole OSM ways that replace the extract's ways of the same id (netconvert keeps the first
  definition of a way, so these load first). Node lists must match the extract; only tags may change.
- `NN-short-name.{nod,edg,con,tll}.xml`: fixes made in netedit on `data/work/net/build/net.net.xml`, exported with
  `python $SUMO_HOME/tools/net/netdiff.py -i data/work/net/build/net.net.xml fixed.net.xml pipeline/inputs/net-patches/NN-short-name`
  and loaded through `--node-files`, `--edge-files`, `--connection-files` and `--tllogic-files`.

| Patch | Reason |
|---|---|
| `01-two-way-roundabouts` | See its reason file: three two-way rings tagged `junction=roundabout` made rebuilds differ. |
