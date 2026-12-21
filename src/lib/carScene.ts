import {
  AmbientLight,
  BackSide,
  BoxGeometry,
  AdditiveBlending,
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
  PointLight,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { MM_PATH } from "../components/Logo";
import { METALLIC } from "./paint";

const MODEL = "/models/hatch.glb";
const WHEEL_RADIUS = 0.302;
const BULB = 1.6;
const BLINK = 0.75; // seconds for both pulses

export type CarPose = { yaw: number; travel: number };
export type CarScene = {
  setPose: (pose: CarPose) => void;
  setPaint: (hex: string) => void;
  setPointer: (x: number) => void;
  setVisible: (visible: boolean) => void;
  /** Turns the car by hand; on release it springs back to the hero angle. */
  drag: (radians: number) => void;
  release: (velocity: number) => void;
  /** A push from a tap or an arrow key: the car swings and springs back. */
  nudge: (velocity: number) => void;
  /** The headlights blink twice, like a car being unlocked. */
  blink: () => void;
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
  add("#e99a5a", 0.8, [0, 1.1, -18], [38, 1.6, 0.2]);
  add("#e99a5a", 0.9, [-18, 1.1, 0], [0.2, 1.6, 38]);
  add("#9fb6c4", 2, [0, 4.4, 18], [38, 5, 0.2]);
  add("#dce8ef", 9, [0, 1.5, 17], [38, 0.32, 0.2]); // lit shopfront across the street: the line that draws a dark car
  add("#c7d6df", 2.4, [0, 0.95, 17], [38, 0.7, 0.2]);
  add("#a9c0cd", 2.6, [18, 2.6, 8], [0.2, 2.6, 22]);
  add("#ffdfb4", 2.4, [0, 5, -12], [15, 1.6, 0.2]);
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

function flareTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgb(255 246 224 / 1)");
  r.addColorStop(0.18, "rgb(255 226 166 / 0.6)");
  r.addColorStop(1, "rgb(255 200 110 / 0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

/** Silver and grey are metallic paints: they show the street darker and clearer than a solid white does. */
const metalOf = (hex: string) => (METALLIC.has(hex) ? 0.7 : 0.2);

export async function createCarScene(canvas: HTMLCanvasElement, opts: { paint: string; pose: CarPose; still: boolean; onLost: () => void }): Promise<CarScene> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: new URLSearchParams(location.search).has("3d") });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, matchMedia("(pointer: coarse)").matches ? 1.5 : 2));

  const scene = new Scene();
  scene.environment = duskEnvironment(renderer);
  scene.add(new AmbientLight("#b9cfdd", 0.85));
  const key = new DirectionalLight("#fff3e4", 3);
  key.position.set(-4, 5, 6);
  scene.add(key);

  // Rim light from behind, so roof and pillars part from the road even in black.
  const rim = new DirectionalLight("#ffd9b0", 2);
  rim.position.set(5, 4, -7);
  scene.add(rim);

  // Sodium street lamp overhead: it passes along the body as the car drives under the row of lamps.
  const sodium = new PointLight("#ff9f45", 0, 7, 2);
  scene.add(sodium);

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

  const paint = new MeshPhysicalMaterial({ color: opts.paint, metalness: metalOf(opts.paint), roughness: 0.32, ior: 1.7, clearcoat: 1, clearcoatRoughness: 0.03 });
  // New paint is laid nose to tail: a soft edge moves along the body, the old colour stays behind it.
  const sweep = { uOld: { value: new Color(opts.paint) }, uSweep: { value: 1 } };
  paint.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sweep);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vSweepZ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSweepZ = position.z;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vSweepZ;\nuniform vec3 uOld;\nuniform float uSweep;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float sweepEdge = mix(1.25, -1.25, uSweep);
        float sweepNew = smoothstep(sweepEdge - 0.08, sweepEdge + 0.08, vSweepZ);
        diffuseColor.rgb = mix(uOld, diffuseColor.rgb, sweepNew) + vec3(0.18) * (1.0 - abs(sweepNew * 2.0 - 1.0)) * step(uSweep, 0.999);`,
      );
  };
  const plate = new MeshStandardMaterial({ map: plateTexture(), roughness: 0.5 });
  const wheels: Object3D[] = [];
  const bulbs: MeshStandardMaterial[] = [];
  body.traverse((o) => {
    if (o.name.startsWith("Wheel_")) wheels.push(o);
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as MeshStandardMaterial;
    if (mat.name === "Paint") mesh.material = paint;
    else if (mat.name === "Tire") {
      mat.roughness = 0.92; // rubber: no shine, only a faint sheen on the shoulder
      mat.metalness = 0;
    }
    else if (mat.name === "Rim") mat.side = DoubleSide;
    else if (mat.name === "Glass") {
      // Tinted glass acts as a dim mirror of the dusk sky and the lamps.
      mat.color.set("#5b7282");
      mat.metalness = 0.92;
      mat.roughness = 0.07;
    }
    else if (mat.name === "Bulb") {
      mat.emissive = new Color("#ffe9c4");
      mat.emissiveIntensity = BULB;
      bulbs.push(mat);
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

  // Light bloom in front of each headlamp, only visible while they blink.
  const flare = new SpriteMaterial({ map: flareTexture(), blending: AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
  for (const x of [-0.58, 0.58]) {
    const s = new Sprite(flare);
    s.position.set(x, 0.7, 1.82);
    s.scale.setScalar(0.95);
    body.add(s);
  }

  let target = { ...opts.pose };
  let pointer = 0;
  const now = { ...opts.pose, pointer: 0, pitch: 0 };
  // Hand spin and suspension are damped springs, so a release overshoots a little and settles.
  const spin = { x: 0, v: 0, held: false, from: 0 };
  const bounce = { x: 0, v: 0 };
  let sweepT = 1;
  let blinkT = BLINK;
  let visible = true;
  let raf = 0;
  let last = 0;
  let dead = false;

  const apply = () => {
    car.rotation.y = now.yaw + now.pointer * 0.09 + spin.x;
    inner.rotation.x = now.pitch + bounce.x * 0.6;
    inner.position.y = -Math.abs(bounce.x) * 0.5;
    // Lamps every 9 m; the light rides over the roof and fades out between them.
    const lamp = ((((now.travel * 0.9) % 9) + 9) % 9) - 4.5;
    sodium.position.set(-lamp * 1.2, 2.6, 0.6);
    sodium.intensity = 14 * Math.max(0, 1 - Math.abs(lamp) / 3.2) * Math.min(1, now.travel);
    sweep.uSweep.value = sweepT;
    const pulse = blinkT < BLINK ? Math.sin((blinkT / BLINK) * Math.PI * 2) ** 2 : 0;
    flare.opacity = pulse * Math.max(0, Math.cos(car.rotation.y)) ** 0.4; // no glow through the car from behind
    for (const b of bulbs) b.emissiveIntensity = BULB + pulse * 9;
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
    if (!spin.held) {
      const before = spin.v;
      spin.v += (-70 * spin.x - 7 * spin.v) * dt;
      spin.x += spin.v * dt;
      // When the swing turns round, the body leans on its springs.
      if (Math.sign(before) !== Math.sign(spin.v) && Math.abs(before) > 0.4) bounce.v += 0.06 * Math.sign(before);
      if (opts.still) spin.v = spin.x = 0;
    }
    bounce.v += (-160 * bounce.x - 9 * bounce.v) * dt;
    bounce.x += bounce.v * dt;
    blinkT = Math.min(BLINK, blinkT + dt);
    sweepT = opts.still ? 1 : Math.min(1, sweepT + dt / 0.9);
    apply();
    const settled =
      Math.abs(step) < 0.002 &&
      Math.abs(target.yaw - now.yaw) < 0.0005 &&
      Math.abs(pointer - now.pointer) < 0.002 &&
      Math.abs(now.pitch) < 0.0002 &&
      !spin.held &&
      Math.abs(spin.x) + Math.abs(spin.v) < 0.002 &&
      blinkT >= BLINK &&
      Math.abs(bounce.x) + Math.abs(bounce.v) < 0.0002 &&
      sweepT >= 1;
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
  const onLost = (e: Event) => {
    e.preventDefault();
    opts.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  // Shaders are linked off the main thread before the first draw, so the visitor's first scroll never waits for them.
  await renderer.compileAsync(scene, camera);
  resize();
  ro.observe(canvas);

  return {
    setPose: (p) => {
      target = p;
      wake();
    },
    setPaint: (hex) => {
      if (paint.color.getHexString() === new Color(hex).getHexString()) return;
      // Start from whatever the visitor sees now, even mid-sweep.
      sweep.uOld.value.copy(sweepT < 0.5 ? sweep.uOld.value : paint.color);
      paint.color.set(hex);
      paint.metalness = metalOf(hex);
      sweepT = 0;
      wake();
    },
    drag: (r) => {
      // Grabbing a car that is still turning continues from its present angle.
      if (!spin.held) spin.from = spin.x;
      spin.held = true;
      spin.x = spin.from + r;
      spin.v = 0;
      wake();
    },
    release: (v) => {
      spin.held = false;
      spin.x = ((((spin.x + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI; // the short way home
      spin.v = Math.max(-12, Math.min(12, v));
      bounce.v += 0.04;
      wake();
    },
    nudge: (v) => {
      spin.v += v;
      wake();
    },
    blink: () => {
      if (opts.still) return;
      blinkT = 0;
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
