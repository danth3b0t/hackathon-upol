import type { GeoJSONSource, Map as CityMap } from 'maplibre-gl';
import schedule from './weekday.json';

type Platform = (typeof schedule.platforms)[number];
type Coordinate = [number, number];
const radiusM = 100;

/** Local tangent-plane distance in metres. The map covers the Olomouc region. */
export function distanceToRoad(lon: number, lat: number, road: Coordinate[]): number {
  const mx = 111_320 * Math.cos(lat * Math.PI / 180);
  const my = 111_195;
  let closest = Infinity;
  for (let i = 1; i < road.length; i++) {
    const ax = (road[i - 1][0] - lon) * mx, ay = (road[i - 1][1] - lat) * my;
    const dx = (road[i][0] - road[i - 1][0]) * mx, dy = (road[i][1] - road[i - 1][1]) * my;
    const length2 = dx * dx + dy * dy;
    const t = length2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length2)) : 0;
    closest = Math.min(closest, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return closest;
}

function serviceAt(platform: Platform, hour: number) {
  return platform.lines.filter(line => line.hours[hour] > 0);
}

export function attachTransit(map: CityMap) {
  const toggle = document.querySelector<HTMLInputElement>('#show-transit')!;
  const summary = document.querySelector<HTMLElement>('#transit-summary')!;
  const list = document.querySelector<HTMLUListElement>('#transit-nearby')!;
  const stamp = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(schedule.date));
  document.querySelector<HTMLElement>('#transit-date')!.textContent = stamp;
  const sourceId = 'scheduled-transit-stops';
  map.addSource(sourceId, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: sourceId, type: 'circle', source: sourceId, layout: { visibility: toggle.checked ? 'visible' : 'none' },
    paint: {
      'circle-color': ['case', ['get', 'nearby'], '#86265d', '#fffcf5'],
      'circle-stroke-color': '#752752', 'circle-stroke-width': 1.6,
      'circle-radius': ['case', ['get', 'nearby'], 6, 3.5],
    },
  }, 'counts');
  toggle.onchange = () => map.setLayoutProperty(sourceId, 'visibility', toggle.checked ? 'visible' : 'none');

  return (hour: number, roads: Coordinate[][]) => {
    const nearby: { platform: Platform; distance: number }[] = [];
    const features: GeoJSON.Feature<GeoJSON.Point>[] = [];
    for (const platform of schedule.platforms) {
      if (!serviceAt(platform, hour).length) continue;
      let distance = Infinity;
      for (const road of roads) distance = Math.min(distance, distanceToRoad(platform.lon, platform.lat, road));
      if (distance <= radiusM) nearby.push({ platform, distance });
      features.push({ type: 'Feature', id: platform.id, properties: { nearby: distance <= radiusM },
        geometry: { type: 'Point', coordinates: [platform.lon, platform.lat] } });
    }
    (map.getSource(sourceId) as GeoJSONSource).setData({ type: 'FeatureCollection', features });
    summary.textContent = !roads.length ? 'Vyberte uzavřený úsek. Uvidíte, které označníky mají v jeho okolí plánovanou obsluhu.'
      : nearby.length ? 'Označníky s plánovanou obsluhou do 100 m od vybraných uzavírek: ' + nearby.length + '.'
      : 'Do 100 m není v této hodině žádný obsluhovaný označník. Úsekem přesto může linka projíždět.';
    list.replaceChildren();
    for (const { platform, distance } of nearby.sort((a, b) => a.distance - b.distance)) {
      const row = document.createElement('li');
      const name = document.createElement('button');
      name.type = 'button';
      name.textContent = platform.name + ' · ' + Math.round(distance) + ' m';
      name.title = 'Zobrazit označník v mapě';
      name.onclick = () => {
        toggle.checked = true;
        map.setLayoutProperty(sourceId, 'visibility', 'visible');
        map.easeTo({ center: [platform.lon, platform.lat], zoom: Math.max(16, map.getZoom()), duration: 0 });
      };
      const times = document.createElement('span');
      times.textContent = serviceAt(platform, hour).map(line =>
        (line.mode === 'tram' ? 'Tram ' : 'Bus ') + line.name + ' × ' + line.hours[hour]).join(' · ');
      row.append(name, times);
      list.append(row);
    }
  };
}
