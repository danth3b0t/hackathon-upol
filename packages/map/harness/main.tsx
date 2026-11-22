import "maplibre-gl/dist/maplibre-gl.css";
import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  MapStage,
  type HourlyTraffic,
  type SegmentCard,
  type TrafficMode,
  draftModule,
  entry,
  hourReadings,
  indexNetwork,
  buildTopology,
  legendFor,
  trafficModule,
  useMapCard,
  useNetwork,
  useProjected,
  plannedModule,
  LegendSwatch,
  DETOUR_CATEGORIES,
  detoursLegend,
  detoursModule,
  detourRoutes,
  gehModule,
  buildingsModule,
  setPitch3D,
  type DetourResultLike,
  type GehCounter,
  type PlannedClosure,
  type Network,
} from "../src/index";

const indexes = new WeakMap<Network, ReturnType<typeof indexNetwork>>();
/** One index per network object. */
function index0(network: Network | null) {
  if (!network) return null;
  if (!indexes.has(network)) indexes.set(network, indexNetwork(network));
  return indexes.get(network)!;
}

const VIEW = {
  id: "harness",
  label: "Mapa uzavírek v Olomouci",
  bounds: [
    [17.21, 49.565],
    [17.305, 49.623],
  ] as [number, number][],
  doubleClickZoom: false,
  padding: () => ({ top: 40, bottom: 40, left: 40, right: window.innerWidth > 820 ? 340 : 40 }),
};

function Card() {
  const card = useMapCard<SegmentCard>();
  const at = useProjected(card?.lngLat);
  if (!card?.card || !at || card.card.kind !== "segment") return null;
  const c = card.card;
  return (
    <div
      className="card"
      data-testid="segment-card"
      style={{
        left: Math.min(at.x + 12, innerWidth - 292),
        top: Math.min(at.y + 12, innerHeight - 200),
      }}
    >
      <b>{c.street}</b>
      {c.extent && <small>{c.extent}</small>}
      {c.directions.map((d, i) => (
        <div className="dir" key={i}>
          <i style={{ background: d.color }} />
          <div>
            <small style={{ margin: 0 }}>{d.label}</small>
            {d.value}
          </div>
        </div>
      ))}
      {c.hint && <div className="hint">{c.hint}</div>}
    </div>
  );
}

function App() {
  const [network, error] = useNetwork("/data/network.geojson");
  const [traffic, setTraffic] = useState<HourlyTraffic | null>(null);
  const [hour, setHour] = useState(7);
  const [mode, setMode] = useState<TrafficMode>("traffic");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [extra, setExtra] = useState({
    planned: true,
    detours: true,
    geh: false,
    buildings: false,
    only: false,
  });
  const [detourResult, setDetourResult] = useState<DetourResultLike | null>(null);
  const [geh, setGeh] = useState<GehCounter[]>([]);
  const [hovered, setHovered] = useState<string | null>(null);
  useEffect(() => {
    void fetch("/data/detour.json")
      .then((r) => r.json())
      .then(setDetourResult);
    void fetch("/data/geh.json")
      .then((r) => r.json())
      .then((g) => setGeh(g.counters));
  }, []);
  const planned_ = useMemo(() => index0(network) && plannedModule(index0(network)!), [network]);
  const detours_ = useMemo(() => detoursModule(), []);
  const geh_ = useMemo(() => gehModule(), []);
  const buildings_ = useMemo(() => buildingsModule(), []);
  const routes = useMemo(
    () => DETOUR_CATEGORIES.flatMap((c) => detourRoutes(detourResult, c.id, 0)),
    [detourResult],
  );
  const closures = useMemo<PlannedClosure[]>(() => {
    const idx = index0(network);
    if (!idx) return [];
    const sections = [
      ...new Set(
        [...idx.byId.values()]
          .filter((r) => r.properties.name === "Švermova")
          .map((r) => idx.sectionId(r.properties.id)),
      ),
    ];
    return [
      {
        id: "a",
        sections,
        from: "2027-05-03",
        to: "2027-05-28",
        chip: "3. 5. – 28. 5.",
        title: "Rekonstrukce vodovodu – Švermova",
      },
    ];
  }, [network]);
  useEffect(() => {
    void fetch("/data/traffic/base.json")
      .then((r) => r.json())
      .then(setTraffic);
  }, []);
  const index = index0(network);
  const traffic_ = useMemo(
    () => network && index && trafficModule(network, index),
    [network, index],
  );
  const draft = useMemo(() => index && draftModule(index), [index]);
  // Fake change for the harness: ± flow difference from the previous hour.
  const delta = useMemo(
    () => traffic && { flow: traffic.flow.map((f) => f.map((v, h) => v - (f[h - 1] ?? v))) },
    [traffic],
  );
  const readings = useMemo(
    () => (traffic ? hourReadings(traffic, hour, delta) : new Map()),
    [traffic, hour, delta],
  );
  const topo = useMemo(() => network && buildTopology(network), [network]);
  // A click selects (or, when already selected, removes) the whole section chain, as the web app does.
  const expand = useMemo(
    () =>
      topo && index
        ? (s: string) => [...new Set((topo.sectionChain(s)?.edges ?? [s]).map(index.sectionId))]
        : undefined,
    [topo, index],
  );
  const toggle = (s: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      const chain = expand?.(s) ?? [s];
      if (prev.has(s)) chain.forEach((c) => n.delete(c));
      else chain.forEach((c) => n.add(c));
      return n;
    });
  const modules =
    traffic_ && draft
      ? [
          entry(traffic_, {
            readings,
            mode,
            selected,
            onSection: toggle,
            expand,
            hidden: extra.only,
          }),
          entry(draft, { sections: selected }),
          ...(extra.planned && planned_ ? [entry(planned_, { closures, date: "2027-05-10" })] : []),
          ...(extra.detours
            ? [entry(detours_, { routes, highlight: null, onHover: setHovered })]
            : []),
          ...(extra.geh ? [entry(geh_, { counters: geh, adjust: "car" as const })] : []),
          entry(buildings_, { enabled: extra.buildings }),
        ]
      : [];
  const legend = extra.only
    ? detoursLegend(
        routes.map((r) => ({ route: r.route, label: DETOUR_CATEGORIES[r.route - 1].label })),
        { draft: selected.size > 0 },
      )
    : legendFor(mode, {
        draft: selected.size > 0,
        planned: extra.planned,
        detours: extra.detours && routes.length > 0,
      });
  return (
    <div id="stage">
      <MapStage view={VIEW} modules={modules}>
        <div className="tools">
          {error && <p role="alert">Síť se nepodařilo načíst: {error}</p>}
          <label>
            Hodina {hour}:00{" "}
            <input
              id="hour"
              type="range"
              min={0}
              max={23}
              value={hour}
              onChange={(e) => setHour(+e.target.value)}
            />
          </label>
          <label>
            <input type="radio" checked={mode === "traffic"} onChange={() => setMode("traffic")} />{" "}
            Celkový provoz
          </label>
          <label>
            <input type="radio" checked={mode === "change"} onChange={() => setMode("change")} />{" "}
            Změna
          </label>
          <span>Vybráno úseků: {selected.size}</span>
          {(["planned", "detours", "geh", "buildings", "only"] as const).map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                name={k}
                checked={extra[k]}
                onChange={(e) => setExtra({ ...extra, [k]: e.target.checked })}
              />{" "}
              {k}
            </label>
          ))}
          <button type="button" onClick={() => setPitch3D(true)}>
            3D
          </button>
          <button type="button" onClick={() => setPitch3D(false)}>
            2D
          </button>
          <span data-testid="detour-hover">{hovered ?? ""}</span>
        </div>
        <div className="legend" aria-label="Legenda mapy">
          <b>{legend.title}</b>
          {legend.scale && (
            <>
              <div className="scale">
                {legend.scale.colors.map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </div>
              <div className="labels">
                {legend.scale.labels.map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </div>
            </>
          )}
          {legend.rows.map((r) => (
            <div className="row" key={r.label}>
              <LegendSwatch kind={r.kind} route={r.route} />
              {r.label}
            </div>
          ))}
        </div>
        <Card />
      </MapStage>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
