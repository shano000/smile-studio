import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from "three";
import { ALL_TEETH, layoutArch, TYPE_ORDER, type ArchLayout, type Dim, type ToothType } from "./anatomy";

/* ---------------- helpers ---------------- */

type Knots = [number, number][];

/** Smooth piecewise-cubic interpolation through knots (monotone-ish Hermite). */
function interp(knots: Knots, t: number) {
  if (t <= knots[0][0]) return knots[0][1];
  const n = knots.length - 1;
  if (t >= knots[n][0]) return knots[n][1];
  let i = 0;
  while (t > knots[i + 1][0]) i++;
  const [x0, y0] = knots[i];
  const [x1, y1] = knots[i + 1];
  const h = x1 - x0;
  const sec = (y1 - y0) / h;
  const slope = (j: number) => {
    if (j <= 0 || j >= n) return sec;
    const a = (knots[j][1] - knots[j - 1][1]) / (knots[j][0] - knots[j - 1][0]);
    const b = (knots[j + 1][1] - knots[j][1]) / (knots[j + 1][0] - knots[j][0]);
    return a * b <= 0 ? 0 : (a + b) / 2;
  };
  const m0 = slope(i) * h;
  const m1 = slope(i + 1) * h;
  const u = (t - x0) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * m1;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const g2 = (a: number, b: number) => Math.exp(-(a * a + b * b));

/* ---------------- crown anatomy ---------------- */

type Family = "incisor" | "canine" | "premolar" | "molar";
const family = (t: ToothType): Family =>
  t === "central" || t === "lateral" ? "incisor" : t === "canine" ? "canine" : t === "pm1" || t === "pm2" ? "premolar" : "molar";

type Profile = { n: number; ra: Knots; rbLab: Knots; rbLing: Knots; height: (X: number, Z: number, h: number) => number };

const PROFILES: Record<Family, Profile> = {
  incisor: {
    n: 2.3,
    ra: [[0, 0.72], [0.35, 0.98], [0.75, 1], [1, 0.95]],
    rbLab: [[0, 0.94], [0.25, 1], [0.62, 0.78], [1, 0.2]],
    rbLing: [[0, 0.94], [0.17, 1], [0.45, 0.52], [0.8, 0.32], [1, 0.2]],
    height: (X, Z, h) => h - 0.55 * Math.abs(X) ** 3 - 1.4 * Z * Z,
  },
  canine: {
    n: 2.1,
    ra: [[0, 0.7], [0.45, 1], [0.8, 0.84], [1, 0.52]],
    rbLab: [[0, 0.92], [0.35, 1], [0.78, 0.74], [1, 0.4]],
    rbLing: [[0, 0.92], [0.25, 1], [0.62, 0.7], [1, 0.4]],
    height: (X, Z, h) => h - 1.75 * Math.abs(X) ** 1.25 - 1.1 * Z * Z,
  },
  premolar: {
    n: 2.4,
    ra: [[0, 0.72], [0.5, 1], [0.82, 0.97], [1, 0.86]],
    rbLab: [[0, 0.8], [0.4, 1], [0.82, 0.92], [1, 0.8]],
    rbLing: [[0, 0.8], [0.4, 1], [0.82, 0.92], [1, 0.8]],
    height: (X, Z, h) =>
      h -
      1.9 +
      1.9 * g2(X / 0.62, (Z - 0.42) / 0.36) +
      1.35 * g2(X / 0.6, (Z + 0.42) / 0.34) +
      0.45 * g2((Math.abs(X) - 0.85) / 0.2, Z / 0.7) - // marginal ridges
      0.55 * Math.exp(-((Z / 0.1) ** 2)) * (1 - X * X),
  },
  molar: {
    n: 2.9,
    ra: [[0, 0.82], [0.5, 1], [0.82, 0.97], [1, 0.9]],
    rbLab: [[0, 0.84], [0.35, 1], [0.82, 0.92], [1, 0.84]],
    rbLing: [[0, 0.84], [0.35, 1], [0.82, 0.92], [1, 0.84]],
    height: (X, Z, h) => {
      const inside = Math.max(0, 1 - Math.max(Math.abs(X), Math.abs(Z)) ** 4);
      return (
        h -
        1.7 +
        1.65 * g2((X - 0.45) / 0.38, (Z - 0.42) / 0.36) +
        1.5 * g2((X + 0.45) / 0.38, (Z - 0.42) / 0.36) +
        1.8 * g2((X - 0.45) / 0.4, (Z + 0.42) / 0.38) +
        1.15 * g2((X + 0.45) / 0.36, (Z + 0.42) / 0.34) -
        0.5 * (Math.exp(-((Z / 0.09) ** 2)) + Math.exp(-((X / 0.09) ** 2))) * inside
      );
    },
  },
};

export type SurfaceOpts = {
  offset?: number; // inflate outward (grill shell)
  fang?: number; // extend the tip into a fang (mm)
};

export type SurfacePoint = { x: number; y: number; z: number; t: number; sx: number; sz: number; cap: number };

export const ROOT_V = 0.16;
export const RIM_V = 0.72;

/** Parametric crown+root surface. v ∈ [0,1] runs root tip → CEJ → incisal/occlusal centre; φ around. */
export function toothSurface(type: ToothType, dim: Dim, opts: SurfaceOpts = {}) {
  const fam = family(type);
  const P = PROFILES[fam];
  const off = opts.offset ?? 0;
  const ha = dim.w / 2;
  const hb = dim.d / 2;
  const root = Math.max(6, dim.h * 0.8);
  const e = 2 / P.n;
  const H = (X: number, Z: number) => P.height(X, Z, dim.h) + (fam === "canine" ? 0.4 : 0);

  return (v: number, phi: number): SurfacePoint => {
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const sx = Math.sign(c) * Math.abs(c) ** e;
    const sz = Math.sign(s) * Math.abs(s) ** e;
    const rb = (t: number) => (sz >= 0 ? interp(P.rbLab, t) : interp(P.rbLing, t));
    let x: number;
    let y: number;
    let z: number;
    let t: number;
    let cap = 0;
    if (v < ROOT_V) {
      const r = v / ROOT_V; // 0 tip → 1 CEJ
      const k = 0.28 + (1 - 0.28) * Math.pow(r, 0.55);
      x = (ha * interp(P.ra, 0) * k + off) * sx;
      z = (hb * rb(0) * k + off) * sz;
      y = -root * (1 - r);
      t = r - 1;
    } else if (v <= RIM_V) {
      t = (v - ROOT_V) / (RIM_V - ROOT_V);
      const X = interp(P.ra, t) * sx;
      const Zn = rb(t) * sz;
      x = ha * X + off * sx;
      z = hb * Zn + off * sz;
      // incisal lobes on the labial face of incisors
      if (fam === "incisor" && sz > 0) z += 0.07 * Math.cos(X * 3 * Math.PI) * smooth(0.35, 0.9, t) * sz;
      const rimY = H(interp(P.ra, 1) * sx, rb(1) * sz);
      y = rimY * t + off * smooth(0.85, 1, t);
    } else {
      const q = (v - RIM_V) / (1 - RIM_V);
      cap = q;
      t = 1;
      const k = Math.cos((q * Math.PI) / 2);
      const X = interp(P.ra, 1) * sx * k;
      const Zn = rb(1) * sz * k;
      x = ha * X + off * sx * k;
      z = hb * Zn + off * sz * k;
      y = H(X, Zn) + off;
    }
    if (opts.fang && fam === "canine") {
      const y0 = dim.h * 0.5;
      if (y > y0) {
        const f = Math.min(1, (y - y0) / (dim.h + 0.4 - y0));
        const p = f ** 1.6;
        y += opts.fang * p;
        x *= 1 - 0.55 * p;
        z *= 1 - 0.45 * p;
      }
    }
    return { x, y, z, t, sx, sz, cap };
  };
}

/* ---------------- mesh building ---------------- */

export type Mask = (p: SurfacePoint) => boolean;

export function surfaceGeometry(
  surf: (v: number, phi: number) => SurfacePoint,
  opts: { segments?: number; rings?: number; vStart?: number; mask?: Mask; color?: (p: SurfacePoint) => Color; flat?: boolean } = {},
) {
  const S = opts.segments ?? 48;
  const R = opts.rings ?? 60;
  const v0 = opts.vStart ?? 0;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const pts: SurfacePoint[] = [];
  for (let r = 0; r <= R; r++) {
    const v = v0 + ((1 - v0) * r) / R;
    for (let j = 0; j <= S; j++) {
      const p = surf(v, (j / S) * Math.PI * 2);
      pts.push(p);
      pos.push(p.x, p.y, p.z);
      uv.push(j / S, Math.min(1, Math.max(0, p.t)));
      if (opts.color) {
        const c = opts.color(p);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const idx: number[] = [];
  const row = S + 1;
  for (let r = 0; r < R; r++) {
    for (let j = 0; j < S; j++) {
      const a = r * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      if (opts.mask) {
        const pa = pts[a];
        const pd = pts[d];
        const mid: SurfacePoint = {
          x: 0,
          y: 0,
          z: 0,
          t: (pa.t + pd.t) / 2,
          sx: (pa.sx + pts[b].sx + pts[c].sx + pd.sx) / 4,
          sz: (pa.sz + pts[b].sz + pts[c].sz + pd.sz) / 4,
          cap: (pa.cap + pd.cap) / 2,
        };
        if (!opts.mask(mid)) continue;
      }
      // counter-clockwise seen from outside (φ increases toward +z from +x; v increases upward)
      idx.push(a, c, b, b, c, d);
    }
  }
  let geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  if (col.length) geo.setAttribute("color", new Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  if (opts.flat) geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  return geo;
}

/* ---------------- enamel colour ---------------- */

const CERVICAL = new Color("#dccdae");
const BODY = new Color("#ece6da");
const INCISAL = new Color("#c9d2da");
const ROOTC = new Color("#e2d2b4");

export function enamelColor(type: ToothType) {
  const anterior = family(type) === "incisor" || family(type) === "canine";
  return (p: SurfacePoint) => {
    if (p.t < 0) return ROOTC.clone();
    const c = CERVICAL.clone().lerp(BODY, smooth(0.02, 0.35, p.t));
    if (anterior) c.lerp(INCISAL, smooth(0.66, 1, p.t) * 0.85 + p.cap * 0.15);
    else c.lerp(new Color("#e2dccd"), p.cap * 0.6); // occlusal fissures read slightly darker
    // baked occlusion: contact areas between teeth and the gumline sit in shadow
    const ao = 1 - 0.3 * smooth(0.68, 1, Math.abs(p.sx)) - 0.16 * (1 - smooth(0, 0.25, p.t));
    return c.multiplyScalar(ao);
  };
}

/* ---------------- placement in the arch ---------------- */

export type PlacedTooth = {
  index: number;
  type: ToothType;
  dim: Dim;
  matrix: Matrix4; // arch frame (crown up, occlusal plane y=0, gum toward −y)
  upper: boolean;
  side: 1 | -1;
};

export function placeTeeth(upper: boolean, layout: ArchLayout = layoutArch(upper)): PlacedTooth[] {
  return ALL_TEETH.filter((t) => t.upper === upper).map((info) => {
    const dim = layout.dims[info.k];
    const a = layout.arch.at(layout.centers[info.k]);
    const side = info.side;
    // local basis: X toward viewer's right at the front, Y up (crown), Z outward (labial/buccal)
    const xAxis = side > 0 ? new Vector3(a.tx, 0, a.tz) : new Vector3(a.tx, 0, -a.tz);
    const zAxis = new Vector3(a.nx * side, 0, a.nz);
    const yAxis = new Vector3(0, 1, 0);
    const basis = new Matrix4().makeBasis(xAxis, yAxis, zAxis);
    const tilt = new Matrix4().makeRotationX((dim.tilt * Math.PI) / 180);
    const tipLift = info.type === "canine" ? 0.4 : 0;
    const height = dim.h + tipLift;
    const pos = new Matrix4().makeTranslation(a.x * side, -height * Math.cos((dim.tilt * Math.PI) / 180), a.z);
    const matrix = pos.multiply(basis).multiply(tilt);
    return { index: info.index, type: info.type, dim, matrix, upper, side };
  });
}

/* ---------------- gums ---------------- */

const GUM_MARGIN = new Color("#c9686c");
const GUM_DEEP = new Color("#8a2f3e");
const PALATE = new Color("#c56a70");

export function gumGeometry(upper: boolean, layout: ArchLayout = layoutArch(upper)) {
  const { arch, centers, dims, contacts } = layout;
  const L = contacts[contacts.length - 1];
  const tip = (k: number) => (TYPE_ORDER[k] === "canine" ? 0.4 : 0);
  const neckY = (k: number) => -(dims[k].h + tip(k)) * Math.cos((dims[k].tilt * Math.PI) / 180);

  // Gum margin (y) along the arch: dips at crown centres, papillae rise between teeth.
  const marginKnots: Knots = [];
  const depthKnots: Knots = [];
  for (let k = 0; k < 8; k++) {
    const pap = k < 3 ? 3.4 : k < 5 ? 2.4 : 1.6;
    if (k === 0) {
      marginKnots.push([0, Math.max(neckY(0) + 0.8 + pap, neckY(0) + 0.8 + pap)]);
    }
    marginKnots.push([centers[k], neckY(k) + 0.8]);
    const next = Math.min(k + 1, 7);
    marginKnots.push([contacts[k], (neckY(k) + neckY(next)) / 2 + 0.8 + (k === 7 ? 0 : pap)]);
    depthKnots.push([centers[k], (dims[k].d / 2) * 0.93]);
  }
  depthKnots.unshift([0, depthKnots[0][1]]);
  depthKnots.push([L + 2, depthKnots[depthKnots.length - 1][1]]);
  // scallop shape: parabolic between centre and contact
  const margin = (s: number) => {
    const a = Math.abs(s);
    let k = 0;
    while (k < 7 && a > contacts[k]) k++;
    const start = k === 0 ? -contacts[0] + centers[0] * 0 : contacts[k - 1];
    const c = centers[k];
    const half = dims[k].w / 2;
    const f = Math.min(1, Math.abs(a - c) / half);
    const yc = interp(marginKnots, c);
    const edge = a < c ? (k === 0 ? interp(marginKnots, 0) : interp(marginKnots, start)) : interp(marginKnots, contacts[k]);
    return yc + (edge - yc) * f ** 2.2;
  };

  const N = 220;
  const sMax = L + 1.5;
  // cross-section: [crest, labial…, base, …lingual]  (n = outward offset, y)
  const section = (s: number) => {
    const b = interp(depthKnots, Math.abs(s));
    const m = margin(s);
    const base = Math.min(neckY(0), neckY(5)) - 10.5;
    const crest: [number, number, number][] = [
      [0, m - 0.15, 0],
      [b * 0.55, m - 0.05, 0],
      [b + 0.25, m, 0],
      [b + 0.95, m - 1.1, 0.12],
      [b + 1.75, m - 3.8, 0.35],
      [b + 2.0, m - 6, 0.6],
      [b + 1.7, base + 2, 0.85],
      [b + 0.9, base, 1],
      [-(b + 0.9), base, 1],
      [-(b + 1.7), base + 2, 0.85],
      [-(b + 2.2), m - 6, 0.55],
      [-(b + 1.6), m - 3.2, 0.3],
      [-(b + 0.8), m - 1, 0.1],
      [-(b + 0.25), m, 0],
      [-b * 0.55, m - 0.05, 0],
    ];
    return crest;
  };

  const pos: number[] = [];
  const col: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let M = 0;
  for (let i = 0; i <= N; i++) {
    const s = -sMax + (2 * sMax * i) / N;
    const side = s < 0 ? -1 : 1;
    const a = arch.at(Math.abs(s));
    const nx = a.nx * side;
    const nz = a.nz;
    const px = a.x * side;
    const sec = section(s);
    M = sec.length;
    sec.forEach(([n, y, deep], j) => {
      uvs.push((s + sMax) / 6, j / 3);
      pos.push(px + nx * n, y, a.z + nz * n);
      const c = GUM_MARGIN.clone().lerp(GUM_DEEP, smooth(0, 1, deep));
      col.push(c.r, c.g, c.b);
    });
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = i * M + ((j + 1) % M);
      const c = a + M;
      const d = b + M;
      idx.push(a, b, c, b, d, c);
    }
  }
  // end caps
  for (const ring of [0, N]) {
    const centre = pos.length / 3;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let j = 0; j < M; j++) {
      cx += pos[(ring * M + j) * 3];
      cy += pos[(ring * M + j) * 3 + 1];
      cz += pos[(ring * M + j) * 3 + 2];
    }
    pos.push(cx / M, cy / M, cz / M);
    uvs.push(0, 0);
    col.push(GUM_DEEP.r, GUM_DEEP.g, GUM_DEEP.b);
    for (let j = 0; j < M; j++) {
      const a = ring * M + j;
      const b = ring * M + ((j + 1) % M);
      if (ring === 0) idx.push(centre, a, b);
      else idx.push(centre, b, a);
    }
  }

  // palate (upper) / floor of mouth (lower): spans between the lingual walls
  const PN = 70;
  const PR = 18;
  const pStart = pos.length / 3;
  for (let i = 0; i <= PN; i++) {
    const s = (sMax * i) / PN;
    const a = arch.at(s);
    const b = interp(depthKnots, s);
    const m = margin(s);
    const edgeY = m - 6;
    const lx = a.x - a.nx * (b + 2.2);
    const lz = a.z - a.nz * (b + 2.2);
    for (let r = 0; r <= PR; r++) {
      const u = r / PR; // 0 = left wall, 1 = right wall
      const x = lx * (1 - 2 * u);
      const dome = Math.sin(Math.PI * u) ** 0.7;
      const y = upper ? edgeY - 4.5 * dome * (0.55 + 0.45 * smooth(0, 18, s)) : edgeY - 2.5 * dome;
      pos.push(x, y, lz);
      uvs.push(x / 6, lz / 6);
      const c = PALATE.clone().lerp(GUM_DEEP, 0.25 * dome);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < PN; i++) {
    for (let r = 0; r < PR; r++) {
      const a = pStart + i * (PR + 1) + r;
      const b = a + 1;
      const c = a + PR + 1;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
