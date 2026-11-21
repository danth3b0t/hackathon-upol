export type Roads = GeoJSON.FeatureCollection<GeoJSON.LineString, { id: string; name: string | null; class: string; passenger: boolean }>;
export type Road = Roads['features'][number];
export const twin = (id: string) => id.startsWith('-') ? id.slice(1) : '-' + id;
export const roadName = (r: Road) => r.properties.name || ({
  motorway: 'Dálnice', motorway_link: 'Dálniční větev', primary_link: 'Spojovací větev', secondary_link: 'Spojovací větev',
  tertiary_link: 'Spojovací větev', primary: 'Silnice I. třídy', secondary: 'Silnice II. třídy', residential: 'Obytná ulice',
}[r.properties.class] ?? 'Silnice bez názvu');

const ends = (r: Road) => [r.geometry.coordinates[0], r.geometry.coordinates.at(-1)!];
const location = (p: number[]) => p[1].toFixed(5) + '° N, ' + p[0].toFixed(5) + '° E';

// SUMO ends stop short of the junction centre. Use nearby named endpoints as landmarks,
// not as claims of connectivity (parallel and grade-separated roads exist).
export function indexSegments(network: Roads | null) {
  const byId = new Map(network?.features.filter(r => r.properties.passenger).map(r => [r.properties.id, r]));
  const grid = new Map<string, { p: number[]; name: string }[]>();
  const cell = (v: number) => Math.floor(v * 2000);
  byId.forEach(r => {
    const name = r.properties.name;
    if (!name) return;
    for (const p of ends(r)) {
      const key = cell(p[0]) + ':' + cell(p[1]);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key)!.push({ p, name });
    }
  });
  function landmark(p: number[], own: string | null) {
    let nearest = '', best = 30 ** 2;
    for (let x = cell(p[0])-1; x <= cell(p[0])+1; x++) {
      for (let y = cell(p[1])-1; y <= cell(p[1])+1; y++) {
        for (const other of grid.get(x + ':' + y) ?? []) {
          if (other.name === own) continue;
          // Local metres per degree in Olomouc.
          const d = ((other.p[0]-p[0])*72200)**2 + ((other.p[1]-p[1])*111200)**2;
          if (d < best) { best = d; nearest = other.name; }
        }
      }
    }
    return nearest && 'u ' + nearest;
  }
  function describe(r: Road, directed = false) {
    const [a,b] = ends(r);
    const first = landmark(a, r.properties.name), last = landmark(b, r.properties.name);
    const both = !directed && byId.has(twin(r.properties.id));
    const bearing = Math.atan2((b[0]-a[0])*72200, (b[1]-a[1])*111200);
    const heading = ['sever', 'severovýchod', 'východ', 'jihovýchod', 'jih', 'jihozápad', 'západ', 'severozápad'][(Math.round(bearing / (Math.PI/4)) + 8) % 8];
    return {
      extent: (first || location(a)) + (both ? ' ↔ ' : ' → ') + (last && last !== first ? last : location(b)),
      direction: both ? 'oba směry' : 'směr ' + heading,
    };
  }
  function sectionId(id: string) {
    return id.startsWith('-') && byId.has(twin(id)) ? twin(id) : id;
  }
  function section(id: string) {
    return [id, twin(id)].flatMap(edge => byId.get(edge) ?? []);
  }
  return { byId, describe, sectionId, section };
}
