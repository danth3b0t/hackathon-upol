import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from 'maplibre-gl';
import type { EdgeJson } from '../data';
import { displayFactor, hash01, linkTraffic, metersPerUnit, mercX, mercY, pointAt, vcColor, type EdgeGeom } from './model';

/** Cars are drawn from this zoom on. */
export const CARS_MIN_ZOOM = 15;
const MAX_DOTS = 7000;
const FPS = 30;
const STRIDE = 8; // floats per car: x, y, dx, dy, r, g, b, two-way flag

const VERT = `#version 300 es
uniform mat4 u_matrix;
uniform vec2 u_viewport;
uniform float u_eps;
uniform float u_off;
uniform float u_size;
in vec2 a_pos;
in vec2 a_dir;
in vec3 a_color;
in float a_twoway;
out vec2 v_dir;
out vec3 v_color;
void main() {
  vec4 p = u_matrix * vec4(a_pos, 0.0, 1.0);
  vec4 q = u_matrix * vec4(a_pos + a_dir * u_eps, 0.0, 1.0);
  vec2 d = (q.xy / q.w - p.xy / p.w) * u_viewport;
  float l = length(d);
  d = l > 1e-6 ? d / l : vec2(1.0, 0.0);
  // Right-hand traffic: shift two-way roads to the right of the direction of travel (screen y up).
  p.xy += vec2(d.y, -d.x) * a_twoway * u_off * 2.0 / u_viewport * p.w;
  gl_Position = p;
  gl_PointSize = u_size;
  v_dir = d;
  v_color = a_color;
}`;

const FRAG = `#version 300 es
precision highp float;
uniform float u_size;
uniform vec2 u_half;
uniform float u_px;
in vec2 v_dir;
in vec3 v_color;
out vec4 o;
void main() {
  vec2 pc = (gl_PointCoord - 0.5) * u_size;
  pc.y = -pc.y;
  vec2 loc = vec2(dot(pc, v_dir), dot(pc, vec2(-v_dir.y, v_dir.x)));
  float r = min(u_half.y, 1.5 * u_px);
  vec2 q = abs(loc) - u_half + r;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float a = clamp(0.5 - sd, 0.0, 1.0);
  if (a <= 0.0) discard;
  float rim = clamp((sd + 1.1 * u_px) / u_px, 0.0, 1.0);
  vec3 c = mix(v_color, vec3(0.1, 0.12, 0.14), rim * 0.85);
  o = vec4(c * a, a);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('viz shader: ' + gl.getShaderInfoLog(s));
  return s;
}

export interface ParticleOptions {
  edges: EdgeJson[];
  geom: EdgeGeom[];
  twoWay: Uint8Array;
  origin: [number, number];
  reducedMotion: () => boolean;
  /** Called when the dots-per-vehicle factor changes (for the legend). */
  onScale: (vehiclesPerDot: number) => void;
}

/**
 * Animated car particles as a MapLibre custom WebGL layer. Stateless streams: each directed edge carries
 * evenly spaced cars (gap = speed / flow) with a fixed per-car jitter, moving at the BPR congested speed.
 */
export class FlowParticles implements CustomLayerInterface {
  readonly id = 'viz-cars';
  readonly type = 'custom' as const;
  readonly renderingMode = '2d' as const;
  private map?: MapLibreMap;
  private o: ParticleOptions;
  private prog?: WebGLProgram;
  private vao?: WebGLVertexArrayObject;
  private buf?: WebGLBuffer;
  private uni: Record<string, WebGLUniformLocation | null> = {};
  private data = new Float32Array(MAX_DOTS * STRIDE);
  private phase: Float64Array; // metres travelled by each edge's stream
  private speed: Float64Array; // m/s
  private spacing: Float64Array; // m between cars, Infinity = no cars
  private vehicles: Float64Array;
  private color: Float32Array;
  private hasFlows = false;
  private raf = 0;
  private last = 0;
  private lastPaint = 0;
  private factor = 1;
  private readonly tmp = { x: 0, y: 0, dx: 0, dy: 0 };

  constructor(o: ParticleOptions) {
    this.o = o;
    const E = o.edges.length;
    this.phase = Float64Array.from({ length: E }, (_, i) => hash01(i, 7) * 1000);
    this.speed = new Float64Array(E);
    this.spacing = new Float64Array(E).fill(Infinity);
    this.vehicles = new Float64Array(E);
    this.color = new Float32Array(E * 3);
  }

  setFlows(flows: Float64Array, closed: Set<number>) {
    const { edges } = this.o;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const f = closed.has(i) ? 0 : flows[i] ?? 0;
      const tr = linkTraffic(e.len, e.t0, e.cap, f);
      this.speed[i] = tr.speed;
      this.spacing[i] = f >= 1 ? tr.spacing : Infinity;
      this.vehicles[i] = f >= 1 ? tr.vehicles : 0;
      const c = vcColor(e.cap > 0 ? f / e.cap : 0);
      this.color.set(c, i * 3);
    }
    this.hasFlows = true;
    this.kick();
  }

  onAdd(map: MapLibreMap, gl: WebGL2RenderingContext) {
    this.map = map;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('viz program: ' + gl.getProgramInfoLog(prog));
    this.prog = prog;
    for (const u of ['u_matrix', 'u_viewport', 'u_eps', 'u_off', 'u_size', 'u_half', 'u_px']) this.uni[u] = gl.getUniformLocation(prog, u);
    this.vao = gl.createVertexArray()!;
    this.buf = gl.createBuffer()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    const attr = (name: string, size: number, offset: number) => {
      const loc = gl.getAttribLocation(prog, name);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
    };
    attr('a_pos', 2, 0); attr('a_dir', 2, 2); attr('a_color', 3, 4); attr('a_twoway', 1, 7);
    gl.bindVertexArray(null);
    map.on('zoom', this.kick);
    map.on('move', this.kick);
    document.addEventListener('visibilitychange', this.kick);
    this.kick();
  }

  onRemove(_map: MapLibreMap, gl: WebGL2RenderingContext) {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.map?.off('zoom', this.kick);
    this.map?.off('move', this.kick);
    document.removeEventListener('visibilitychange', this.kick);
    if (this.buf) gl.deleteBuffer(this.buf);
    if (this.vao) gl.deleteVertexArray(this.vao);
    if (this.prog) gl.deleteProgram(this.prog);
  }

  private active() {
    return !!this.map && this.hasFlows && !document.hidden && this.map.getZoom() >= CARS_MIN_ZOOM;
  }

  /** (Re)start the animation loop when it should run. */
  private kick = () => {
    if (this.raf || !this.active() || this.o.reducedMotion()) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  };

  private tick = (now: number) => {
    this.raf = 0;
    if (!this.active() || this.o.reducedMotion()) { this.map?.triggerRepaint(); return; }
    if (now - this.lastPaint >= 1000 / FPS - 2) {
      const dt = Math.min(now - this.last, 100) / 1000;
      this.last = now;
      this.lastPaint = now;
      for (let i = 0; i < this.phase.length; i++) if (this.spacing[i] < Infinity) this.phase[i] += this.speed[i] * dt;
      this.map!.triggerRepaint();
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  /** Fill the vertex array with the cars inside [minX,maxX]×[minY,maxY] (origin-relative Mercator). */
  private build(minX: number, minY: number, maxX: number, maxY: number): number {
    const { geom, edges, twoWay } = this.o;
    const visible: number[] = [];
    let total = 0;
    for (let i = 0; i < geom.length; i++) {
      const g = geom[i];
      if (this.spacing[i] === Infinity || g.maxX < minX || g.minX > maxX || g.maxY < minY || g.minY > maxY) continue;
      visible.push(i);
      total += this.vehicles[i];
    }
    const k = displayFactor(total, MAX_DOTS);
    if (k !== this.factor) { this.factor = k; this.o.onScale(k); }
    let n = 0;
    const out = this.data, p = this.tmp;
    for (const i of visible) {
      const g = geom[i], len = edges[i].len > 0 ? edges[i].len : g.length;
      const d = this.spacing[i] * k, phi = this.phase[i];
      const mHi = Math.floor(phi / d), mLo = Math.ceil((phi - len) / d) - 1;
      for (let m = mLo; m <= mHi + 1; m++) {
        const s = phi - m * d + (hash01(i, m) - 0.5) * 0.6 * Math.min(d, 60);
        if (s < 0 || s > len) continue;
        if (n >= MAX_DOTS) return n;
        pointAt(g, (s / len) * g.length, p);
        const o = n * STRIDE;
        out[o] = p.x; out[o + 1] = p.y; out[o + 2] = p.dx; out[o + 3] = p.dy;
        out[o + 4] = this.color[i * 3]; out[o + 5] = this.color[i * 3 + 1]; out[o + 6] = this.color[i * 3 + 2];
        out[o + 7] = twoWay[i];
        n++;
      }
    }
    return n;
  }

  render(gl: WebGL2RenderingContext, opts: CustomRenderMethodInput) {
    const map = this.map;
    if (!map || !this.prog || !this.hasFlows) return;
    const zoom = map.getZoom();
    if (zoom < CARS_MIN_ZOOM) return;
    const [ox, oy] = this.o.origin;
    const b = map.getBounds();
    const pad = 0.0005 * Math.pow(2, 15 - zoom);
    const n = this.build(mercX(b.getWest()) - ox - pad, mercY(b.getNorth()) - oy - pad, mercX(b.getEast()) - ox + pad, mercY(b.getSouth()) - oy + pad);
    if (!n) return;

    // Car size: real 4.5 × 1.9 m, at least 4 × 2.4 css px, at most 22 px long.
    const lat = map.getCenter().lat;
    const mpp = metersPerUnit(lat) / (512 * Math.pow(2, zoom));
    const dpr = map.getPixelRatio();
    const halfL = (Math.min(22, Math.max(4, 4.5 / mpp)) / 2) * dpr;
    const halfW = (Math.min(9, Math.max(2.4, 1.9 / mpp)) / 2) * dpr;
    const size = Math.ceil(Math.hypot(halfL, halfW) * 2 + 2 * dpr);
    // Same right-hand offset as the flow lines (line-offset 4 px from z16), at least half a lane.
    const off = Math.max(zoom >= 16 ? 4 : 1 + 3 * (zoom - 12) / 4, 1.7 / mpp) * dpr;

    const M = opts.defaultProjectionData.mainMatrix as ArrayLike<number>;
    const m = new Float32Array(16);
    for (let k = 0; k < 16; k++) m[k] = M[k];
    for (let r = 0; r < 4; r++) m[12 + r] = M[r] * ox + M[4 + r] * oy + M[12 + r]; // × translate(origin)

    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.uni.u_matrix, false, m);
    gl.uniform2f(this.uni.u_viewport, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform1f(this.uni.u_eps, 5 / metersPerUnit(lat));
    gl.uniform1f(this.uni.u_off, off);
    gl.uniform1f(this.uni.u_size, size);
    gl.uniform2f(this.uni.u_half, halfL, halfW);
    gl.uniform1f(this.uni.u_px, dpr);
    gl.bindVertexArray(this.vao!);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf!);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, n * STRIDE);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, n);
    gl.bindVertexArray(null);
  }
}

/** Origin for float32-safe vertex positions (city centre in Mercator units). */
export function originOf(nodes: [number, number][]): [number, number] {
  let lon = 0, lat = 0;
  for (const [x, y] of nodes) { lon += x; lat += y; }
  return [mercX(lon / nodes.length), mercY(lat / nodes.length)];
}
