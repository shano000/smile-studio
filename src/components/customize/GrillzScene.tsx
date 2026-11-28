import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls, useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useState } from "react";
import { Box3, Color, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3, type Object3D } from "three";
import { MATERIAL_META, useOrder } from "@/lib/order-store";

// WAYS dental configurator (exported from the WAYS Blender master, Draco-compressed).
// 32 selectable teeth (extras.tooth_id 1–32) with separate grillz overlays (extras.overlay_for).
const MODEL = "/models/ways-configurator.glb";
const DRACO = "/draco/";

const FINISH_ROUGHNESS: Record<string, number> = {
  polish: 0.08,
  matte: 0.5,
  "diamond-cut": 0.18,
  "two-tone": 0.12,
  honeycomb: 0.3,
};

function metalMaterial(color: string, finish: string | null) {
  return new MeshPhysicalMaterial({
    color: new Color(color),
    metalness: 1,
    roughness: FINISH_ROUGHNESS[finish ?? "polish"] ?? 0.14,
    clearcoat: finish === "matte" ? 0 : 0.6,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.4,
  });
}

function Mouth() {
  const { scene } = useGLTF(MODEL, DRACO);
  const teeth = useOrder((s) => s.teeth);
  const toggleTooth = useOrder((s) => s.toggleTooth);
  const material = useOrder((s) => s.material);
  const finish = useOrder((s) => s.finish);
  const placement = useOrder((s) => s.placement);
  const [hover, setHover] = useState<number | null>(null);

  // Own copy of the scene + per-mesh materials so highlighting never leaks between renders.
  const root = useMemo(() => {
    const r = scene.clone(true);
    r.traverse((o: Object3D) => {
      if (o instanceof Mesh) {
        o.material = (o.material as MeshStandardMaterial).clone();
        o.userData.baseMaterial = o.material;
        o.castShadow = true;
      }
    });
    // Recentre the configurator (it sits at its spot in the WAYS venue) and normalise its size,
    // so the camera framing is deterministic: mouth centred at the origin, ~2 units wide, facing -Z.
    const cfg = r.getObjectByName("CFG_Root") ?? r;
    const box = new Box3().setFromObject(cfg);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    const wrap = new Group();
    const scale = 2 / Math.max(size.x, size.z, 1e-6);
    cfg.position.sub(center);
    wrap.add(cfg);
    wrap.scale.setScalar(scale);
    return wrap;
  }, [scene]);

  const metal = useMemo(() => {
    const m = MATERIAL_META[material ?? "14k"];
    return metalMaterial(m.color, finish);
  }, [material, finish]);

  const hoverMat = useMemo(() => new MeshStandardMaterial({ color: "#f4e3a8", emissive: new Color("#d4af37"), emissiveIntensity: 0.25, roughness: 0.4 }), []);

  useEffect(() => {
    const selected = new Set(teeth.map((i) => i + 1)); // store uses 0–31; model uses tooth_id 1–32
    root.traverse((o) => {
      if (o.name === "CFG_Arch_lower") o.visible = placement !== "top" && placement !== "single";
      if (o.name === "CFG_Arch_upper") o.visible = placement !== "bottom";
      if (!(o instanceof Mesh)) return;
      const toothId = o.userData?.tooth_id as number | undefined;
      const overlayFor = o.userData?.overlay_for as number | undefined;
      if (overlayFor) {
        o.visible = selected.has(overlayFor);
        o.material = metal;
      } else if (toothId) {
        // Selected teeth are plated directly too: the overlay shells sit tight to the enamel.
        o.material = selected.has(toothId) ? metal : hover === toothId ? hoverMat : o.userData.baseMaterial;
      }
    });
  }, [root, teeth, metal, hover, hoverMat, placement]);

  const idFromEvent = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    const u = e.object.userData ?? {};
    return (u.tooth_id as number | undefined) ?? (u.overlay_for as number | undefined) ?? null;
  };

  return (
    <primitive
      object={root}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        const id = idFromEvent(e);
        if (!id) return;
        e.stopPropagation();
        toggleTooth(id - 1);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        const id = idFromEvent(e);
        if (!id) return;
        e.stopPropagation();
        setHover(id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(null);
        document.body.style.cursor = "";
      }}
    />
  );
}

export default function GrillzScene() {
  return (
    <Canvas shadows camera={{ position: [0, 0.9, -3.4], fov: 35, near: 0.01, far: 100 }} dpr={[1, 2]}>
      <color attach="background" args={["#0a0a0a"]} />
      <ambientLight intensity={0.35} />
      <spotLight position={[1.5, 2, -2]} intensity={40} angle={0.5} penumbra={0.6} color="#fff2c8" castShadow />
      <spotLight position={[-2, 1, 1.5]} intensity={18} color="#c8dcff" />
      <Environment preset="studio" />
      <Mouth />
      <ContactShadows position={[0, -0.75, 0]} opacity={0.45} scale={5} blur={2.5} far={2} />
      <OrbitControls makeDefault enablePan={false} minDistance={2} maxDistance={7} minPolarAngle={0.5} maxPolarAngle={2.3} />
    </Canvas>
  );
}

useGLTF.preload(MODEL, DRACO);
