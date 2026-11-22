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
  legendFor,
  trafficModule,
  useMapCard,
  useNetwork,
  useProjected,
} from "../src/index";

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
  if (!card?.card || !at) return null;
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
  useEffect(() => {
    void fetch("/data/traffic/base.json")
      .then((r) => r.json())
      .then(setTraffic);
  }, []);
  const index = useMemo(() => network && indexNetwork(network), [network]);
  const traffic_ = useMemo(
    () => network && index && trafficModule(network, index),
    [network, index],
  );
  const draft = useMemo(() => index && draftModule(index), [index]);
  // Fake change for the harness: ± flow difference from the previous hour.
  const readings = useMemo(
    () =>
      traffic
        ? hourReadings(traffic, hour, {
            flow: traffic.flow.map((f) => f.map((v, h) => v - (f[h - 1] ?? v))),
          })
        : new Map(),
    [traffic, hour],
  );
  const toggle = (s: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (!n.delete(s)) n.add(s);
      return n;
    });
  const modules =
    traffic_ && draft
      ? [
          entry(traffic_, { readings, mode, selected, onSection: toggle }),
          entry(draft, { sections: selected }),
        ]
      : [];
  const legend = legendFor(mode, { draft: selected.size > 0 });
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
              <i style={{ borderColor: r.color }} />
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
