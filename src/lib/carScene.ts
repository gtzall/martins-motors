import {
  AmbientLight,
  BackSide,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { MM_PATH } from "../components/Logo";

const MODEL = "/models/hatch.glb";
const WHEEL_RADIUS = 0.302;

export type CarPose = { yaw: number; travel: number };
export type CarScene = {
  setPose: (pose: CarPose) => void;
  setPaint: (hex: string) => void;
  setPointer: (x: number) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
};

/** The shop's own plate: amber MM on black, as on the cars in its photos. */
function plateTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 168;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0c0d0f";
  g.fillRect(0, 0, 512, 168);
  g.fillStyle = "#f7b52c";
  g.save();
  g.translate(146, 14);
  g.scale(0.26, 0.26);
  g.fill(new Path2D(MM_PATH));
  g.restore();
  g.font = "600 27px 'Archivo Variable', sans-serif";
  g.textAlign = "center";
  g.fillText("Martins Multimarcas", 256, 152);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Street at dusk for the reflections: sky bands, one long amber sign, lamp heads, dark asphalt. */
function duskEnvironment(renderer: WebGLRenderer) {
  const world = new Scene();
  const box = new BoxGeometry();
  const add = (hex: string, power: number, pos: [number, number, number], size: [number, number, number], side?: typeof BackSide) => {
    const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(power), ...(side ? { side } : {}) }));
    m.position.set(...pos);
    m.scale.set(...size);
    world.add(m);
  };
  add("#4b6475", 0.55, [0, 10, 0], [40, 20, 40], BackSide);
  add("#2a3138", 0.35, [0, -0.6, 0], [40, 0.2, 40]);
  add("#e99a5a", 1.5, [0, 1.1, -18], [38, 1.6, 0.2]);
  add("#e99a5a", 0.9, [-18, 1.1, 0], [0.2, 1.6, 38]);
  add("#9fb6c4", 2, [0, 4.4, 18], [38, 5, 0.2]);
  add("#dce8ef", 9, [0, 1.5, 17], [38, 0.32, 0.2]); // lit shopfront across the street: the line that draws a dark car
  add("#c7d6df", 2.4, [0, 0.95, 17], [38, 0.7, 0.2]);
  add("#a9c0cd", 2.6, [18, 2.6, 8], [0.2, 2.6, 22]);
  add("#f7b52c", 7, [0, 5, -12], [15, 1.6, 0.2]);
  // What the near flank and side windows mirror while the car is parked: bright sky between dark roofs.
  add("#b9cfdb", 2.6, [-18, 5.2, 5], [0.2, 7, 17]);
  for (const [z, w, h] of [[-2.2, 2.2, 5.4], [0.6, 1.5, 4.2], [2.6, 0.9, 6.6], [4.4, 1.7, 3.8], [6.1, 0.35, 9], [7.8, 2.2, 5], [10.6, 1.6, 6.2]]) add("#16202a", 1, [-17, h / 2, z], [0.2, h, w]);
  for (const x of [-9, -3, 3, 9]) add("#ffffff", 14, [x, 7, 3], [2.4, 0.1, 0.5]);
  add("#ffffff", 5, [0, 8.5, -1], [12, 0.1, 1.2]);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(world, 0.015, 0.1, 60);
  pmrem.dispose();
  box.dispose();
  return target.texture;
}

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.filter = "blur(12px)";
  g.fillStyle = "#000";
  g.beginPath();
  g.roundRect(34, 34, 60, 188, 22);
  g.fill();
  return new CanvasTexture(c);
}

export async function createCarScene(canvas: HTMLCanvasElement, opts: { paint: string; pose: CarPose; still: boolean; onLost: () => void }): Promise<CarScene> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: new URLSearchParams(location.search).has("3d") });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new Scene();
  scene.environment = duskEnvironment(renderer);
  scene.add(new AmbientLight("#b9cfdd", 1.5));
  const key = new DirectionalLight("#fff3e4", 3);
  key.position.set(-4, 5, 6);
  scene.add(key);

  // Rim light from behind, so roof and pillars part from the road even in black.
  const rim = new DirectionalLight("#ffc98a", 4);
  rim.position.set(5, 4, -7);
  scene.add(rim);

  const camera = new PerspectiveCamera(18, 2, 0.5, 60);
  camera.position.set(0, 1.2, 8.6);
  camera.lookAt(new Vector3(0, 0.62, 0));

  const car = new Group();
  scene.add(car);

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL);
  const body = gltf.scene;
  const inner = new Group();
  inner.add(body);
  car.add(inner);

  const paint = new MeshPhysicalMaterial({ color: opts.paint, metalness: 0.2, roughness: 0.3, ior: 1.9, clearcoat: 1, clearcoatRoughness: 0.04 });
  const plate = new MeshStandardMaterial({ map: plateTexture(), roughness: 0.5 });
  const wheels: Object3D[] = [];
  body.traverse((o) => {
    if (o.name.startsWith("Wheel_")) wheels.push(o);
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as MeshStandardMaterial;
    if (mat.name === "Paint") mesh.material = paint;
    else if (mat.name === "Rim") mat.side = DoubleSide;
    else if (mat.name === "Glass") {
      // Tinted glass acts as a dim mirror of the dusk sky and the lamps.
      mat.color.set("#5b7282");
      mat.metalness = 0.92;
      mat.roughness = 0.07;
    }
    else if (mat.name === "Bulb") {
      mat.emissive = new Color("#ffe9c4");
      mat.emissiveIntensity = 1.6;
    } else if (mat.name === "Tail") {
      mat.emissive = new Color("#ff2410");
      mat.emissiveIntensity = 0.45;
    }
  });
  const front = new Mesh(new PlaneGeometry(0.4, 0.13), plate);
  front.position.set(0, 0.515, 1.962);
  const rear = new Mesh(new PlaneGeometry(0.4, 0.13), plate);
  rear.position.set(0, 0.765, -1.9);
  rear.rotation.set(0.2, Math.PI, 0);
  body.add(front, rear);

  const shadow = new Mesh(new PlaneGeometry(2.9, 5.6), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.8, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  car.add(shadow);

  let target = { ...opts.pose };
  let pointer = 0;
  const now = { ...opts.pose, pointer: 0, pitch: 0 };
  const wanted = new Color(opts.paint);
  let visible = true;
  let raf = 0;
  let last = 0;
  let dead = false;

  const apply = () => {
    car.rotation.y = now.yaw + now.pointer * 0.09;
    inner.rotation.x = now.pitch;
    for (const w of wheels) w.rotation.x = now.travel / WHEEL_RADIUS;
    renderer.render(scene, camera);
  };

  const frame = (t: number) => {
    raf = 0;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    const k = opts.still ? 1 : 1 - Math.exp(-dt * 9);
    const step = target.travel - now.travel;
    now.travel += step * k;
    now.yaw += (target.yaw - now.yaw) * k;
    now.pointer += (pointer - now.pointer) * (1 - Math.exp(-dt * 4));
    // The nose lifts a little while the car gains speed and dips when it brakes.
    const pitch = Math.max(-0.018, Math.min(0.018, -step * 0.012));
    now.pitch += (pitch - now.pitch) * k;
    paint.color.lerp(wanted, opts.still ? 1 : 1 - Math.exp(-dt * 7));
    apply();
    const settled =
      Math.abs(step) < 0.002 &&
      Math.abs(target.yaw - now.yaw) < 0.0005 &&
      Math.abs(pointer - now.pointer) < 0.002 &&
      Math.abs(now.pitch) < 0.0002 &&
      Math.abs(wanted.r - paint.color.r) + Math.abs(wanted.g - paint.color.g) + Math.abs(wanted.b - paint.color.b) < 0.002;
    if (settled) last = 0;
    else wake();
  };
  // Draws only while something is still moving; a resting car costs nothing.
  const wake = () => {
    if (!raf && visible && !dead) raf = requestAnimationFrame(frame);
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    apply();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const onLost = (e: Event) => {
    e.preventDefault();
    opts.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  resize();

  return {
    setPose: (p) => {
      target = p;
      wake();
    },
    setPaint: (hex) => {
      wanted.set(hex);
      wake();
    },
    setPointer: (x) => {
      pointer = x;
      wake();
    },
    setVisible: (v) => {
      visible = v;
      if (v) wake();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      }
    },
    dispose: () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as MeshStandardMaterial).map?.dispose();
        (m.material as MeshStandardMaterial).dispose();
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
