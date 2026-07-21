import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { useFrame } from "@react-three/fiber";
import { MATERIAL_META, useOrder } from "@/lib/order-store";

function ArchTeeth({ y, count = 8, color, roughness }: { y: number; count?: number; color: string; roughness: number }) {
  const group = useRef<Group>(null);
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.15;
  });
  const teeth = useMemo(() => Array.from({ length: count }, (_, i) => i), [count]);
  const radius = 1.3;
  return (
    <group ref={group} position={[0, y, 0]}>
      {teeth.map((i) => {
        const angle = (i / (count - 1)) * Math.PI - Math.PI / 2;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        return (
          <mesh key={i} position={[x, 0, z]} rotation={[0, -angle + Math.PI / 2, 0]}>
            <boxGeometry args={[0.28, 0.5, 0.28]} />
            <meshStandardMaterial color={color} roughness={roughness} metalness={0.95} />
          </mesh>
        );
      })}
    </group>
  );
}

export default function GrillzScene() {
  const material = useOrder((s) => s.material);
  const placement = useOrder((s) => s.placement);
  const meta = material ? MATERIAL_META[material] : MATERIAL_META["14k"];
  const showTop = !placement || placement === "top" || placement === "full" || placement === "custom" || placement === "single";
  const showBottom = !placement || placement === "bottom" || placement === "full" || placement === "custom";
  return (
    <Canvas camera={{ position: [0, 0.5, 4], fov: 40 }} dpr={[1, 2]}>
      <color attach="background" args={["#0a0a0a"]} />
      <ambientLight intensity={0.35} />
      <spotLight position={[5, 5, 5]} intensity={2} angle={0.4} penumbra={0.5} color="#fff2c8" />
      <spotLight position={[-4, 3, -3]} intensity={1.2} color="#c8dcff" />
      <Environment preset="studio" />
      {showTop && <ArchTeeth y={0.4} color={meta.color} roughness={meta.roughness} />}
      {showBottom && <ArchTeeth y={-0.4} color={meta.color} roughness={meta.roughness} />}
      <OrbitControls enablePan={false} enableZoom autoRotate={false} minDistance={2.5} maxDistance={7} />
    </Canvas>
  );
}
