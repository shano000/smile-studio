// Adult human dentition — average crown dimensions (mm) from standard dental-anatomy tables.
// Indexing matches the order store: 0–15 upper (#1–#16), 16–31 lower (#17–#32), Universal numbering.
// #1 = upper right third molar … #8 upper right central, #9 upper left central … #16.
// #17 = lower left third molar … #24 lower left central, #25 lower right central … #32.

export type ToothType = "central" | "lateral" | "canine" | "pm1" | "pm2" | "m1" | "m2" | "m3";
export const TYPE_ORDER: ToothType[] = ["central", "lateral", "canine", "pm1", "pm2", "m1", "m2", "m3"];

/** w = mesiodistal width, d = labio-lingual depth, h = crown height, tilt = labial crown inclination (deg). */
export type Dim = { w: number; d: number; h: number; tilt: number };

export const UPPER: Record<ToothType, Dim> = {
  central: { w: 8.6, d: 7.0, h: 10.6, tilt: 16 },
  lateral: { w: 6.6, d: 6.0, h: 9.0, tilt: 14 },
  canine: { w: 7.6, d: 8.0, h: 10.2, tilt: 8 },
  pm1: { w: 7.0, d: 9.0, h: 8.4, tilt: 2 },
  pm2: { w: 6.6, d: 9.0, h: 7.8, tilt: 0 },
  m1: { w: 10.4, d: 11.0, h: 7.4, tilt: -2 },
  m2: { w: 9.4, d: 11.0, h: 7.0, tilt: -3 },
  m3: { w: 8.6, d: 10.4, h: 6.5, tilt: -4 },
};

export const LOWER: Record<ToothType, Dim> = {
  central: { w: 5.4, d: 5.8, h: 9.0, tilt: 8 },
  lateral: { w: 5.9, d: 6.1, h: 9.4, tilt: 7 },
  canine: { w: 6.9, d: 7.6, h: 10.8, tilt: 5 },
  pm1: { w: 7.0, d: 7.7, h: 8.4, tilt: -2 },
  pm2: { w: 7.1, d: 8.0, h: 8.0, tilt: -5 },
  m1: { w: 11.2, d: 10.4, h: 7.5, tilt: -10 },
  m2: { w: 10.5, d: 10.1, h: 7.0, tilt: -12 },
  m3: { w: 10.0, d: 9.8, h: 6.6, tilt: -12 },
};

export type ToothInfo = {
  index: number; // 0–31 (store)
  number: number; // Universal #1–#32
  upper: boolean;
  side: 1 | -1; // +1 = viewer's right (patient's left)
  k: number; // 0 = central … 7 = third molar
  type: ToothType;
};

export function toothInfo(index: number): ToothInfo {
  const upper = index < 16;
  const j = upper ? index : index - 16;
  let k: number;
  let side: 1 | -1;
  if (upper) {
    // #1–#8 patient right (viewer left), #9–#16 patient left (viewer right)
    side = j < 8 ? -1 : 1;
    k = j < 8 ? 7 - j : j - 8;
  } else {
    // #17–#24 patient left (viewer right), #25–#32 patient right (viewer left)
    side = j < 8 ? 1 : -1;
    k = j < 8 ? 7 - j : j - 8;
  }
  return { index, number: index + 1, upper, side, k, type: TYPE_ORDER[k] };
}

export const ALL_TEETH = Array.from({ length: 32 }, (_, i) => toothInfo(i));

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** Coverage presets (store indices). */
export const PRESETS = {
  top6: range(5, 10),
  top8: range(4, 11),
  bottom6: range(21, 26),
  bottom8: range(20, 27),
  full6: [...range(5, 10), ...range(21, 26)],
  full8: [...range(4, 11), ...range(20, 27)],
  fangs: [5, 10],
  single: [8],
} as const;
export type PresetKey = keyof typeof PRESETS;

/** Placement implied by a tooth selection. */
export function placementFor(teeth: number[]): "single" | "top" | "bottom" | "full" | "custom" {
  if (teeth.length === 0) return "custom";
  if (teeth.length === 1) return "single";
  const up = teeth.some((t) => t < 16);
  const low = teeth.some((t) => t >= 16);
  return up && low ? "full" : up ? "top" : "bottom";
}

/* ---------------- arch layout ---------------- */

type P2 = [number, number];

// Half-arch centre lines (x = toward patient's left, z = toward the lips), measured on the
// labial/buccal–lingual midline of each crown. Shapes follow a typical ovoid adult arch form.
const UPPER_ARCH: P2[] = [
  [0, 0],
  [8, -1.6],
  [15, -5.6],
  [19.6, -11.2],
  [22.2, -18.2],
  [24.6, -26.4],
  [26.4, -36],
  [27.4, -45],
];
const LOWER_ARCH: P2[] = [
  [0, 0],
  [5.5, -1.2],
  [11, -3.9],
  [15.4, -8.4],
  [18.8, -14.8],
  [21.4, -22.4],
  [23.4, -32.6],
  [24.4, -43],
];

function catmull(points: P2[], t: number): P2 {
  const n = points.length - 1;
  const f = Math.min(Math.max(t, 0), 1) * n;
  const i = Math.min(Math.floor(f), n - 1);
  const u = f - i;
  const p0 = points[Math.max(i - 1, 0)];
  const p1 = points[i];
  const p2 = points[i + 1];
  const p3 = points[Math.min(i + 2, n)];
  const c = (a: number, b: number, c2: number, d: number) =>
    0.5 * (2 * b + (-a + c2) * u + (2 * a - 5 * b + 4 * c2 - d) * u * u + (-a + 3 * b - 3 * c2 + d) * u * u * u);
  return [c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])];
}

/** Arc-length parameterised half arch, z-scaled so its length matches the sum of crown widths. */
export class HalfArch {
  private samples: { s: number; p: P2 }[] = [];
  readonly length: number;
  constructor(base: P2[], targetLength: number, zOffset: number) {
    const build = (zs: number) => {
      const pts = base.map(([x, z]) => [x, z * zs] as P2);
      const out: { s: number; p: P2 }[] = [];
      let s = 0;
      let prev = catmull(pts, 0);
      out.push({ s: 0, p: prev });
      for (let i = 1; i <= 400; i++) {
        const p = catmull(pts, i / 400);
        s += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
        out.push({ s, p });
        prev = p;
      }
      return { out, s };
    };
    let lo = 0.4;
    let hi = 2.2;
    let best = build(1);
    for (let it = 0; it < 30; it++) {
      const mid = (lo + hi) / 2;
      best = build(mid);
      if (best.s < targetLength) lo = mid;
      else hi = mid;
    }
    this.samples = best.out.map(({ s, p }) => ({ s, p: [p[0], p[1] + zOffset] }));
    this.length = best.s;
  }
  /** Position and outward (labial/buccal) normal at arc length s (can exceed range slightly). */
  at(s: number) {
    const a = this.samples;
    const last = a.length - 1;
    const clamped = Math.min(Math.max(s, 0), a[last].s);
    let lo = 0;
    let hi = last;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (a[m].s < clamped) lo = m;
      else hi = m;
    }
    const A = a[lo];
    const B = a[hi];
    const u = B.s === A.s ? 0 : (clamped - A.s) / (B.s - A.s);
    let x = A.p[0] + (B.p[0] - A.p[0]) * u;
    let z = A.p[1] + (B.p[1] - A.p[1]) * u;
    let tx = B.p[0] - A.p[0];
    let tz = B.p[1] - A.p[1];
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    if (s > a[last].s) {
      x += tx * (s - a[last].s);
      z += tz * (s - a[last].s);
    }
    // outward normal (toward lips/cheeks): tangent × up, tangent pointing distally on the +x half
    return { x, z, tx, tz, nx: -tz, nz: tx };
  }
}

export type ArchLayout = {
  arch: HalfArch;
  /** arc-length centre of each crown by k (0 central … 7 third molar) */
  centers: number[];
  dims: Dim[];
  contacts: number[]; // arc-length of the contact point distal to crown k
};

export function layoutArch(upper: boolean): ArchLayout {
  const table = upper ? UPPER : LOWER;
  const dims = TYPE_ORDER.map((t) => table[t]);
  const total = dims.reduce((n, d) => n + d.w, 0);
  const arch = new HalfArch(upper ? UPPER_ARCH : LOWER_ARCH, total, upper ? 0 : -2.2);
  const centers: number[] = [];
  const contacts: number[] = [];
  let s = 0;
  for (const d of dims) {
    centers.push(s + d.w / 2);
    s += d.w;
    contacts.push(s);
  }
  return { arch, centers, dims, contacts };
}
