import { Canvas } from "@react-three/fiber";
import { Bounds, Environment, OrbitControls, useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import { Box3, Color, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3 } from "three";

// One style from the WAYS 17-style grillz library (exported from the WAYS Blender master).
const LIBRARY = "/models/ways-grillz-library.glb";
const DRACO = "/draco/";

export { STYLE_3D_OPTIONS } from "./ProductModel.options";

function Style({ style, metal }: { style: string; metal: string }) {
  const { scene } = useGLTF(LIBRARY, DRACO);
  const object = useMemo(() => {
    const src = scene.getObjectByName(`JEWL_GRZ_${style}`);
    if (!src) return null;
    const copy = src.clone(true);
    copy.position.set(0, 0, 0);
    copy.updateMatrixWorld(true);
    const center = new Box3().setFromObject(copy).getCenter(new Vector3());
    copy.position.sub(center);
    const gold = new MeshPhysicalMaterial({ color: new Color(metal), metalness: 1, roughness: 0.1, clearcoat: 0.6, envMapIntensity: 1.5 });
    copy.traverse((o) => {
      if (o instanceof Mesh) {
        const name = (o.material as MeshStandardMaterial).name ?? "";
        // Keep stones and enamel accents as authored; swap the metal.
        if (/Gold|Silver/i.test(name)) o.material = gold;
      }
    });
    return copy;
  }, [scene, style, metal]);
  if (!object) return null;
  return <primitive object={object} />;
}

export default function ProductModel({ style, metal = "#e0b64a" }: { style: string; metal?: string }) {
  return (
    <Canvas camera={{ position: [0, 0.1, -1], fov: 30, near: 0.001, far: 50 }} dpr={[1, 2]}>
      <color attach="background" args={["#0b0b0b"]} />
      <ambientLight intensity={0.4} />
      <spotLight position={[1.5, 2, -2]} intensity={40} angle={0.5} penumbra={0.6} color="#fff2c8" />
      <Environment preset="studio" />
      <Bounds fit clip observe margin={1.3}>
        <Style style={style} metal={metal} />
      </Bounds>
      <OrbitControls makeDefault enablePan={false} autoRotate autoRotateSpeed={1.2} />
    </Canvas>
  );
}
