import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  CanvasTexture,
  Color,
  DoubleSide,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshPhysicalMaterial,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Group,
} from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { MATERIAL_META, useOrder, type Finish, type Material } from "@/lib/order-store";
import { layoutArch } from "./dental/anatomy";
import {
  enamelColor,
  gumGeometry,
  placeTeeth,
  RIM_V,
  ROOT_V,
  surfaceGeometry,
  toothSurface,
  type Mask,
  type PlacedTooth,
  type SurfacePoint,
} from "./dental/geometry";
import { useStudio, type ViewName } from "./studio-store";

/* ------------------------------------------------------------------ *
 * Anatomy (built once): procedurally modelled adult dentition in mm.  *
 * ------------------------------------------------------------------ */

type ArchData = { teeth: (PlacedTooth & { enamel: BufferGeometry })[]; gum: BufferGeometry };

let ANATOMY: { upper: ArchData; lower: ArchData } | null = null;
function anatomy() {
  if (ANATOMY) return ANATOMY;
  const build = (upper: boolean): ArchData => {
    const layout = layoutArch(upper);
    const teeth = placeTeeth(upper, layout).map((t) => ({
      ...t,
      enamel: surfaceGeometry(toothSurface(t.type, t.dim), { segments: 48, rings: 60, color: enamelColor(t.type) }),
    }));
    return { teeth, gum: gumGeometry(upper, layout) };
  };
  ANATOMY = { upper: build(true), lower: build(false) };
  return ANATOMY;
}

/* ---------------- grill shells ---------------- */

const SHELL = 0.32; // mm the metal sits proud of the enamel
const CAP_START = ROOT_V + 0.02 * (RIM_V - ROOT_V);

function dripLine(sx: number, seed: number) {
  const c = [-0.62 + (seed % 3) * 0.06, -0.08 + (seed % 2) * 0.05, 0.46 - (seed % 4) * 0.04];
  const drop = Math.max(...c.map((x) => Math.exp(-(((sx - x) / 0.11) ** 2))));
  return 0.36 + 0.44 * drop;
}

function capMask(finish: Finish | null, seed: number): Mask | undefined {
  if (finish === "open-face") return (p) => !(p.cap === 0 && p.sz > 0.42 && Math.abs(p.sx) < 0.6 && p.t > 0.2 && p.t < 0.84);
  if (finish === "drip") return (p) => !(p.cap === 0 && p.sz > 0.1 && p.t > dripLine(p.sx, seed));
  return undefined;
}

function capGeometry(t: PlacedTooth, finish: Finish | null, primary: Color, secondary: Color) {
  const surf = toothSurface(t.type, t.dim, { offset: SHELL, fang: finish === "fangs" ? 3.2 : 0 });
  const flat = finish === "diamond-cut";
  const twoTone = finish === "two-tone";
  const color = (p: SurfacePoint) => {
    if (!twoTone) return primary;
    const edge = p.t < 0.14 || (p.cap === 0 && p.t > 0.9) || Math.abs(p.sx) > 0.86;
    return edge ? secondary : primary;
  };
  return surfaceGeometry(surf, {
    segments: flat ? 72 : 56,
    rings: flat ? 60 : 56,
    vStart: CAP_START,
    mask: capMask(finish, t.index),
    color,
    flat,
  });
}

/* ---------------- textures ---------------- */

let HEX: CanvasTexture | null = null;
function honeycombTexture() {
  if (HEX) return HEX;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#000";
  g.lineWidth = 7;
  const r = 256 / 6 / Math.sqrt(3);
  const w = Math.sqrt(3) * r;
  for (let row = -1; row < 9; row++) {
    for (let col = -1; col < 8; col++) {
      const cx = col * w + (row % 2 ? w / 2 : 0);
      const cy = row * r * 1.5;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const x = cx + r * Math.cos(a);
        const y = cy + r * Math.sin(a);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.stroke();
    }
  }
  HEX = new CanvasTexture(c);
  HEX.wrapS = HEX.wrapT = RepeatWrapping;
  HEX.repeat.set(9, 4);
  return HEX;
}

function noiseCanvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

let HATCH: CanvasTexture | null = null;
/** Diamond-cut: fine crossing V-grooves cut into the metal. */
function crosshatchTexture() {
  HATCH ??= noiseCanvas(256, 256, (g) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(0,0,0,0.9)";
    g.lineWidth = 2;
    for (let i = -256; i < 512; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 256, 256);
      g.stroke();
      g.beginPath();
      g.moveTo(i + 256, 0);
      g.lineTo(i, 256);
      g.stroke();
    }
  });
  HATCH.repeat.set(10, 3);
  return HATCH;
}

let ENAMEL_BUMP: CanvasTexture | null = null;
/** Perikymata: faint horizontal growth lines plus fine grain, as on real enamel. */
function enamelBump() {
  ENAMEL_BUMP ??= noiseCanvas(256, 512, (g) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 5 + Math.random() * 3) {
      g.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.06})`;
      g.fillRect(0, y, 256, 1.5);
    }
    for (let i = 0; i < 9000; i++) {
      const v = Math.random() > 0.5 ? 255 : 0;
      g.fillStyle = `rgba(${v},${v},${v},0.05)`;
      g.fillRect(Math.random() * 256, Math.random() * 512, 1.5, 1.5);
    }
  });
  return ENAMEL_BUMP;
}

let GUM_BUMP: CanvasTexture | null = null;
/** Gingival stippling (orange-peel texture of healthy attached gum). */
function gumBump() {
  GUM_BUMP ??= noiseCanvas(256, 256, (g) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const r = 1 + Math.random() * 2.2;
      const v = Math.random() > 0.5 ? 255 : 0;
      g.fillStyle = `rgba(${v},${v},${v},0.12)`;
      g.beginPath();
      g.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2);
      g.fill();
    }
  });
  return GUM_BUMP;
}

/** Engraved letter on the labial face. u wraps around the crown (labial centre u=0.25), v = crown height. */
function letterTextures(ch: string, upper: boolean) {
  const make = (bg: string, fg: string) => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 256);
    g.save();
    g.translate(128, 118);
    // u runs right→left across the face and the upper arch is mirrored vertically: pre-flip so it reads.
    g.scale(-1, upper ? -1 : 1);
    g.fillStyle = fg;
    g.font = "900 150px 'Bebas Neue', Impact, 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(ch, 0, 8);
    g.restore();
    const tex = new CanvasTexture(c);
    return tex;
  };
  const map = make("#c9c9c9", "#ffffff");
  map.colorSpace = SRGBColorSpace;
  return { map, bump: make("#000000", "#ffffff"), rough: make("#bdbdbd", "#0c0c0c") };
}

function metalMaterial(finish: Finish | null) {
  const matte = finish === "matte";
  const m = new MeshPhysicalMaterial({
    color: "#ffffff",
    vertexColors: true,
    metalness: 1,
    roughness: matte ? 0.42 : finish === "diamond-cut" ? 0.035 : 0.075,
    clearcoat: matte ? 0 : 0.85,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.5,
    side: DoubleSide,
    flatShading: finish === "diamond-cut",
  });
  if (matte) {
    m.anisotropy = 0.6;
  }
  if (finish === "diamond-cut") {
    const t = crosshatchTexture();
    m.bumpMap = t;
    m.bumpScale = 1.6;
  }
  if (finish === "honeycomb") {
    const t = honeycombTexture();
    m.bumpMap = t;
    m.bumpScale = 3;
    m.roughnessMap = t;
    m.roughness = 0.32;
  }
  return m;
}

/* ---------------- gems (pavé) ---------------- */

const GEM_GEO = (() => {
  const pts = [new Vector2(0.001, -0.86), new Vector2(1, 0), new Vector2(1, 0.05), new Vector2(0.56, 0.33), new Vector2(0.001, 0.33)];
  const g = new LatheGeometry(pts, 12).toNonIndexed();
  g.computeVertexNormals();
  return g;
})();

function gemMatrices(t: PlacedTooth): Matrix4[] {
  const surf = toothSurface(t.type, t.dim, { offset: SHELL });
  const out: Matrix4[] = [];
  const pitch = 0.98;
  const size = 0.56;
  const P = (tt: number, phi: number) => {
    const p = surf(ROOT_V + tt * (RIM_V - ROOT_V), phi);
    return new Vector3(p.x, p.y, p.z);
  };
  const crownH = t.dim.h * 0.95;
  let row = 0;
  for (let tt = 0.09; tt <= 0.95; tt += (pitch * 0.87) / crownH, row++) {
    let acc = row % 2 ? pitch / 2 : 0;
    let prev = P(tt, 0.06 * Math.PI);
    for (let i = 1; i <= 120; i++) {
      const phi = (0.06 + 0.88 * (i / 120)) * Math.PI;
      const cur = P(tt, phi);
      acc += cur.distanceTo(prev);
      prev = cur;
      if (acc < pitch) continue;
      acc -= pitch;
      const du = P(tt, phi + 0.01).sub(P(tt, phi - 0.01));
      const dv = P(Math.min(1, tt + 0.01), phi).sub(P(Math.max(0, tt - 0.01), phi));
      const n = new Vector3().crossVectors(dv, du).normalize();
      if (n.dot(new Vector3(cur.x, 0, cur.z)) < 0) n.negate();
      const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), n);
      const pos = cur.clone().addScaledVector(n, 0.02);
      out.push(t.matrix.clone().multiply(new Matrix4().compose(pos, q, new Vector3(size, size, size))));
    }
  }
  return out;
}

function Gems({ teeth }: { teeth: PlacedTooth[] }) {
  const ref = useRef<InstancedMesh>(null);
  const mats = useMemo(() => teeth.flatMap(gemMatrices), [teeth]);
  const material = useMemo(
    () =>
      new MeshPhysicalMaterial({
        // Opaque brilliant-cut look: crisp facets mirroring the light box, with iridescent "fire".
        color: "#cfd8e4",
        metalness: 0.2,
        roughness: 0,
        ior: 2.42,
        specularIntensity: 1,
        clearcoat: 1,
        clearcoatRoughness: 0,
        iridescence: 0.55,
        iridescenceIOR: 2.0,
        envMapIntensity: 4.2,
        flatShading: true,
      }),
    [],
  );
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    mats.forEach((mx, i) => m.setMatrixAt(i, mx));
    m.count = mats.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [mats]);
  if (!mats.length) return null;
  return <instancedMesh key={mats.length} ref={ref} args={[GEM_GEO, material, mats.length]} castShadow />;
}

/* ---------------- paint gesture (shared by both arches) ---------------- */

const paint = { down: false, value: null as boolean | null };
if (typeof window !== "undefined") {
  // capture phase: runs before the 3D handlers, so a fresh press always starts a new stroke
  window.addEventListener("pointerdown", () => ((paint.down = true), (paint.value = null)), true);
  window.addEventListener("pointerup", () => ((paint.down = false), (paint.value = null)), true);
  window.addEventListener("pointercancel", () => ((paint.down = false), (paint.value = null)), true);
}

function paintTooth(index: number) {
  const { teeth, setTooth } = useOrder.getState();
  if (paint.value === null) paint.value = !teeth.includes(index); // first tooth decides cover vs uncover
  setTooth(index, paint.value);
}

/* ---------------- one arch ---------------- */

const ENAMEL_HOVER = new Color("#d4af37");

function Arch({ upper, data }: { upper: boolean; data: ArchData }) {
  const group = useRef<Group>(null);
  const teeth = useOrder((s) => s.teeth);
  const material = useOrder((s) => s.material);
  const finish = useOrder((s) => s.finish);
  const engraving = useOrder((s) => s.engraving);
  const toggleTooth = useOrder((s) => s.toggleTooth);
  const hover = useStudio((s) => s.hover);
  const compare = useStudio((s) => s.compare);
  const view = useStudio((s) => s.view);

  const enamelMats = useMemo(
    () =>
      data.teeth.map(
        () =>
          new MeshPhysicalMaterial({
            color: "#ffffff",
            vertexColors: true,
            roughness: 0.3,
            clearcoat: 0.6,
            clearcoatRoughness: 0.18,
            ior: 1.62,
            specularIntensity: 0.45,
            sheen: 0.12,
            sheenColor: new Color("#fff6e6"),
            sheenRoughness: 0.5,
            envMapIntensity: 0.14,
            emissive: ENAMEL_HOVER,
            emissiveIntensity: 0,
            bumpMap: enamelBump(),
            bumpScale: 0.25,
          }),
      ),
    [data],
  );
  const gumMat = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: "#ffffff",
        vertexColors: true,
        roughness: 0.5,
        clearcoat: 0.4,
        clearcoatRoughness: 0.3,
        sheen: 0.2,
        sheenColor: new Color("#ffb4b4"),
        sheenRoughness: 0.6,
        side: DoubleSide,
        envMapIntensity: 0.16,
        bumpMap: gumBump(),
        bumpScale: 0.35,
      }),
    [],
  );

  useEffect(() => {
    data.teeth.forEach((t, i) => (enamelMats[i].emissiveIntensity = hover === t.index && !teeth.includes(t.index) ? 0.22 : 0));
  }, [hover, teeth, data, enamelMats]);

  const metal = (material ?? "14k") as Material;
  const primary = useMemo(() => new Color(MATERIAL_META[metal].color), [metal]);
  const secondary = useMemo(() => new Color(MATERIAL_META[metal === "silver" ? "14k" : "silver"].color), [metal]);
  const shellMat = useMemo(() => metalMaterial(finish), [finish]);

  const covered = useMemo(() => data.teeth.filter((t) => teeth.includes(t.index)), [data, teeth]);
  const caps = useMemo(
    () => new Map(covered.map((t) => [t.index, capGeometry(t, finish, primary, secondary)])),
    [covered, finish, primary, secondary],
  );
  useEffect(() => () => caps.forEach((g) => g.dispose()), [caps]);

  // Lettering: one character per covered tooth, upper arch first, read left → right from the front.
  const letters = useMemo(() => {
    const out = new Map<number, MeshPhysicalMaterial>();
    if (finish !== "lettering") return out;
    const chars = engraving.replace(/\s+/g, "").toUpperCase().split("");
    const all = useOrder.getState().teeth;
    const order = [...anatomy().upper.teeth, ...anatomy().lower.teeth]
      .filter((t) => all.includes(t.index))
      .sort((a, b) => (a.upper === b.upper ? new Vector3().setFromMatrixPosition(a.matrix).x - new Vector3().setFromMatrixPosition(b.matrix).x : a.upper ? -1 : 1));
    order.forEach((t, i) => {
      if (t.upper !== upper || !chars[i]) return;
      const tex = letterTextures(chars[i], upper);
      const m = metalMaterial("polish");
      m.map = tex.map;
      m.bumpMap = tex.bump;
      m.bumpScale = 2.5;
      m.roughnessMap = tex.rough;
      m.roughness = 1;
      out.set(t.index, m);
    });
    return out;
  }, [finish, engraving, teeth, upper]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const gap = 1.2 + useStudio.getState().open * 22;
    const y = upper ? gap / 2 : -gap / 2;
    g.position.y += (y - g.position.y) * (1 - Math.exp(-dt * 8));
  });

  const hidden = (upper && view === "lower") || (!upper && view === "upper");

  const handlers = (index: number) => ({
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (useStudio.getState().mode !== "rotate" || e.delta > 6) return;
      e.stopPropagation();
      toggleTooth(index);
    },
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      if (useStudio.getState().mode !== "paint") return;
      e.stopPropagation();
      paintTooth(index);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      useStudio.getState().set({ hover: index });
      document.body.style.cursor = useStudio.getState().mode === "paint" ? "crosshair" : "pointer";
      if (paint.down && useStudio.getState().mode === "paint") paintTooth(index);
    },
    onPointerOut: () => {
      if (useStudio.getState().hover === index) useStudio.getState().set({ hover: null });
      document.body.style.cursor = "";
    },
  });

  return (
    <group ref={group} scale={[1, upper ? -1 : 1, 1]} position={[0, upper ? 2 : -2, 0]} visible={!hidden}>
      <mesh geometry={data.gum} material={gumMat} receiveShadow />
      {data.teeth.map((t, i) => {
        const cap = caps.get(t.index);
        return (
          <group key={t.index} matrix={t.matrix} matrixAutoUpdate={false}>
            <mesh geometry={t.enamel} material={enamelMats[i]} castShadow receiveShadow userData={{ index: t.index }} {...handlers(t.index)} />
            {cap && !compare ? (
              <mesh geometry={cap} material={letters.get(t.index) ?? shellMat} castShadow receiveShadow {...handlers(t.index)} />
            ) : null}
          </group>
        );
      })}
      {finish === "gem-set" && !compare ? <Gems teeth={covered} /> : null}
    </group>
  );
}

/* ---------------- camera ---------------- */

const TARGET = new Vector3(0, 0, -17);
const VIEWS: Record<ViewName, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 6, 215], target: [0, 0, -17] },
  left: { pos: [-150, 14, 50], target: [0, 0, -19] },
  right: { pos: [150, 14, 50], target: [0, 0, -19] },
  upper: { pos: [0, -160, 34], target: [0, 4, -20] },
  lower: { pos: [0, 160, 34], target: [0, -4, -20] },
};

function CameraRig() {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const mode = useStudio((s) => s.mode);
  useEffect(() => {
    if (controls) controls.enabled = mode !== "paint"; // in paint mode every drag paints
  }, [controls, mode]);
  const view = useStudio((s) => s.view);
  const nonce = useStudio((s) => s.viewNonce);
  const goal = useRef<{ pos: Vector3; target: Vector3 } | null>(null);

  useEffect(() => {
    const v = VIEWS[view];
    goal.current = { pos: new Vector3(...v.pos), target: new Vector3(...v.target) };
  }, [view, nonce]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => (goal.current = null);
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    const k = 1 - Math.exp(-dt * 5);
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    if (camera.position.distanceTo(g.pos) < 0.2) goal.current = null;
  });
  return null;
}

/* ---------------- scene ---------------- */

function Studio() {
  // Jewellery-style light box: metals take their colour from what they reflect, so the
  // surroundings are a soft warm grey with large softboxes and a few crisp highlights.
  return (
    <Environment resolution={512} frames={1}>
      <color attach="background" args={["#6f6a64"]} />
      <Lightformer form="rect" intensity={2.4} position={[0, 80, 0]} rotation-x={Math.PI / 2} scale={[260, 260, 1]} />
      <Lightformer form="rect" intensity={1.2} color="#f3efe9" position={[0, -80, 0]} rotation-x={-Math.PI / 2} scale={[260, 260, 1]} />
      <Lightformer form="rect" intensity={3} position={[-110, 10, 20]} rotation-y={Math.PI / 2} scale={[40, 160, 1]} />
      <Lightformer form="rect" intensity={3} position={[110, 10, 20]} rotation-y={-Math.PI / 2} scale={[40, 160, 1]} />
      <Lightformer form="rect" intensity={1.5} color="#fff8ee" position={[0, 10, 170]} scale={[240, 120, 1]} />
      <Lightformer form="rect" intensity={0.5} color="#2a2724" position={[0, -35, 160]} scale={[240, 22, 1]} />
      <Lightformer form="rect" intensity={0.6} color="#1a1a1a" position={[0, 0, -170]} rotation-y={Math.PI} scale={[300, 160, 1]} />
      <Lightformer form="ring" intensity={5} position={[0, 30, 160]} scale={22} />
      <Lightformer form="circle" intensity={7} position={[70, 60, 110]} scale={10} />
      <Lightformer form="circle" intensity={5} position={[-80, 40, 100]} scale={8} />
    </Environment>
  );
}

function Mouth() {
  const data = anatomy();
  return (
    <group position={[0, 0, 0]}>
      <Arch upper data={data.upper} />
      <Arch upper={false} data={data.lower} />
    </group>
  );
}

export default function GrillzScene({ theme }: { theme: "dark" | "light" }) {
  const light = theme === "light";
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      onCreated={(state) => {
        state.gl.toneMappingExposure = 0.82;
        if (import.meta.env.DEV) (window as unknown as { __ways?: unknown }).__ways = state;
      }}
      camera={{ position: VIEWS.front.pos, fov: 26, near: 1, far: 2000 }}
      onPointerMissed={() => useStudio.getState().set({ hover: null })}
    >
      <color attach="background" args={[light ? "#ebe9e3" : "#0b0b0c"]} />
      <ambientLight intensity={light ? 0.12 : 0.06} />
      <directionalLight
        position={[50, 80, 120]}
        intensity={3.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.04}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
        shadow-camera-near={10}
        shadow-camera-far={400}
      />
      <directionalLight position={[-90, 10, 80]} intensity={1.1} color="#dde8ff" />
      <directionalLight position={[0, 60, -120]} intensity={1.6} color="#fff1dc" />
      <Studio />
      <Mouth />
      <ContactShadows position={[0, -30, -16]} scale={170} blur={2.8} opacity={light ? 0.35 : 0.55} far={70} resolution={512} />
      <CameraRig />
      <OrbitControls
        makeDefault
        target={TARGET}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={60}
        maxDistance={300}
        rotateSpeed={0.7}
      />
    </Canvas>
  );
}

