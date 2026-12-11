import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Center, ContactShadows, Environment, Lightformer, useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";

const MODEL = "/models/car.glb";

function plateTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const g = c.getContext("2d")!;
  g.fillStyle = "#171614";
  g.fillRect(0, 0, 512, 160);
  g.fillStyle = "#ece8e0";
  g.font = "800 92px 'Archivo Variable', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("MM", 256, 70);
  g.font = "600 26px 'Archivo Variable', sans-serif";
  g.fillText("Martins Multimarcas", 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  return t;
}

type Motion = { x: number; y: number; scroll: number };

function Car({ motion, onReady }: { motion: MutableRefObject<Motion>; onReady: () => void }) {
  const { scene } = useGLTF(MODEL);
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);

  const { model, scale } = useMemo(() => {
    const model = scene.clone(true);
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      // Replace the sample asset's plate (it carries third-party logos) with the dealer's own plate.
      if (mat?.name === "License") {
        mesh.material = new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.5 });
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = 5.4 / Math.max(size.x, size.z);
    return { model, scale };
  }, [scene]);

  useEffect(() => {
    invalidate();
    onReady();
  }, [invalidate, onReady]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const m = motion.current;
    const k = 1 - Math.exp(-dt * 4);
    const targetY = -0.65 + m.x * 0.28 + m.scroll * 1.4;
    const targetX = m.y * 0.05;
    g.rotation.y += (targetY - g.rotation.y) * k;
    g.rotation.x += (targetX - g.rotation.x) * k;
    g.position.z += (m.scroll * 1.6 - g.position.z) * k;
  });

  return (
    <group ref={group} rotation={[0, -0.65, 0]}>
      <group scale={scale}>
        <Center top>
          <primitive object={model} />
        </Center>
      </group>
    </group>
  );
}

/** Pulls the camera back on narrow screens so the whole car stays in frame. */
function Rig() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / size.height;
    const z = Math.max(10, 4.9 / (0.536 * aspect));
    camera.position.set(0, 1.9 * (z / 10), z);
    camera.lookAt(0, aspect < 1 ? 1.5 : 0.95, 0);
  }, [camera, size]);
  return null;
}

function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={["#d9d4ca"]} />
      <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[12, 3, 1]} />
      <Lightformer form="rect" intensity={1.6} position={[-6, 2, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 2, 1]} />
      <Lightformer form="rect" intensity={1.6} position={[6, 2, -2]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 2, 1]} />
      <Lightformer form="ring" color="#ffd9c2" intensity={2} position={[3, 3, 6]} scale={3} />
      <Lightformer form="rect" color="#c8361a" intensity={0.6} position={[0, 0.5, -7]} scale={[14, 1, 1]} />
    </Environment>
  );
}

export default function HeroCanvas({ onReady }: { onReady: () => void }) {
  const motion = useRef<Motion>({ x: 0, y: 0, scroll: 0 });
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      motion.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      motion.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const onScroll = () => {
      motion.current.scroll = Math.min(window.scrollY / window.innerHeight, 1.2);
    };
    onScroll();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (host.current) io.observe(host.current);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  return (
    <div ref={host} className="hero__canvas">
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={[1, 1.75]}
        camera={{ position: [0, 1.9, 10], fov: 30 }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, preserveDrawingBuffer: false }}
      >
        <Rig />
        <Studio />
        <Car motion={motion} onReady={onReady} />
        <ContactShadows position={[0, 0, 0]} opacity={0.55} scale={12} blur={2.4} far={3} resolution={512} color="#2a2520" />
      </Canvas>
    </div>
  );
}

useGLTF.preload(MODEL);
