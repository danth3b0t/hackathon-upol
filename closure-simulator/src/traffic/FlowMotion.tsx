import { useEffect, useRef } from 'react';
import type { Map as MlMap } from 'maplibre-gl';
import type { EdgeReading } from './TrafficMap';
import type { Roads } from './segments';

/** One illustrative particle on a sample of busy directed edges, not a vehicle trajectory. */
export function FlowMotion({ map, roads, readings }: { map: MlMap; roads: Roads; readings: Map<string, EdgeReading> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frame = 0;
    type Particle = { points: {x:number; y:number}[]; along: number[]; pxPerSec: number; phase: number };
    let particles: Particle[] = [];
    function project() {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      const box = map.getBounds();
      const sample = roads.features.filter(r => {
        const s = readings.get(r.properties.id);
        return s && s.flow > 0 && s.speed && r.properties.passenger && r.geometry.coordinates.some(p => box.contains([p[0], p[1]]));
      }).sort((a,b) => readings.get(b.properties.id)!.flow - readings.get(a.properties.id)!.flow);
      particles = [];
      for (const r of sample) {
        const points = r.geometry.coordinates.map(p => map.project([p[0], p[1]]));
        const along = [0];
        for (let j = 1; j < points.length; j++) along.push(along[j-1] + points[j].dist(points[j-1]));
        if (along[along.length-1] < 13) continue;
        const mPerPx = 40075017 * Math.cos(r.geometry.coordinates[0][1] * Math.PI / 180) / (512 * 2 ** map.getZoom());
        particles.push({ points, along, pxPerSec: 8 * readings.get(r.properties.id)!.speed! / 3.6 / mPerPx,
          phase: particles.length * 7.13 });
        if (particles.length >= 140) break;
      }
    }
    let last = 0;
    function draw(t: number) {
      frame = requestAnimationFrame(draw);
      if (t - last < 40) return;
      last = t;
      ctx!.clearRect(0, 0, canvas.width, canvas.height);
      if (map.isMoving()) return;
      ctx!.fillStyle = '#fcfff8'; ctx!.strokeStyle = '#274f4a'; ctx!.lineWidth = 1;
      for (const {points, along, pxPerSec, phase} of particles) {
        const d = (phase + t * pxPerSec / 1000) % along[along.length - 1];
        const j = along.findIndex(n => n > d);
        if (j < 1) continue;
        const k = (d - along[j-1]) / (along[j]-along[j-1]);
        const a = points[j-1], b = points[j];
        ctx!.beginPath(); ctx!.arc(a.x + k*(b.x-a.x), a.y + k*(b.y-a.y), 1.8, 0, 2*Math.PI); ctx!.fill(); ctx!.stroke();
      }
    }
    project(); map.on('moveend', project); map.on('resize', project);
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); map.off('moveend', project); map.off('resize', project); };
  }, [map, roads, readings]);
  return <canvas ref={ref} className="flow-motion" aria-hidden="true"/>;
}
