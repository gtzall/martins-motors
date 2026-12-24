import {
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
import { MM_PATH } from "./mark";
import { METALLIC } from "./paint";

const MODEL = "/models/hatch.glb";
const WHEEL_RADIUS = 0.322;
const BULB = 0.5;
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
  setSize: (width: number, height: number, ratio: number) => void;
  /** The picture as it is now, for the still image of the first paint (tools/shoot-poster.mjs). */
  shoot: () => Promise<Blob>;
  /** The headlights blink twice, like a car being unlocked. */
  blink: () => void;
  dispose: () => void;
};

const sketch = (w: number, h: number) => new OffscreenCanvas(w, h).getContext("2d")!;

/** The shop's own mark on the plate, in white. */
function plateTexture() {
  const g = sketch(512, 168);
  g.fillStyle = "#14161a";
  g.fillRect(0, 0, 512, 168);
  g.fillStyle = "#f4f5f7";
  g.translate(118, 17);
  g.scale(0.335, 0.335);
  g.fill(new Path2D(MM_PATH));
  const t = new CanvasTexture(g.canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** What the paint mirrors: a pale room, one long softbox overhead, a tall one on each side, and a dark line at the floor that gives the body its edge. */
function studio(renderer: WebGLRenderer) {
  const world = new Scene();
  const box = new BoxGeometry();
  const add = (hex: string, power: number, pos: [number, number, number], size: [number, number, number], side?: typeof BackSide) => {
    const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(power), ...(side ? { side } : {}) }));
    m.position.set(...pos);
    m.scale.set(...size);
    world.add(m);
  };
  add("#dfe3ea", 0.2, [0, 9, 0], [40, 20, 40], BackSide);
  // The floor under the car is dark and gets lighter away from it: the doors mirror that as a slow fade.
  add("#b9bec8", 0.5, [0, -0.6, 0], [40, 0.2, 40]);
  add("#8f959f", 0.2, [0, -0.45, 0], [13, 0.1, 15]);
  add("#5b616b", 0.12, [0, -0.35, 0], [6, 0.1, 9]);
  for (const x of [-2.6, 2.6]) add("#ffffff", 34, [x, 7.2, 0.5], [1.1, 0.1, 13]);
  add("#ffffff", 4, [0, 7.6, 0], [4.2, 0.1, 13]);
  add("#ffffff", 9, [0, 4.6, 17.8], [30, 2.6, 0.2]);
  add("#ffffff", 7, [-17.8, 4.4, 2], [0.2, 2.4, 24]);
  add("#ffffff", 7, [17.8, 4.4, 2], [0.2, 2.4, 24]);
  // Dark band at eye height: the edge the flanks and the glass mirror.
  for (const [x, z, w, d] of [[0, 17.6, 36, 0.2], [0, -17.6, 36, 0.2], [-17.6, 0, 0.2, 36], [17.6, 0, 0.2, 36]]) add("#1d2026", 0.9, [x, 1.3, z], [w, 2.8, d]);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(world, 0.02, 0.1, 60);
  pmrem.dispose();
  box.dispose();
  return target.texture;
}

/** Wide and soft for the body, tight and dark under the sills. Its canvas has room to fade out before the edge. */
function shadowTexture() {
  const g = sketch(256, 512);
  for (const [blur, alpha, inset] of [[24, 0.42, 0], [8, 0.7, 12]]) {
    g.filter = `blur(${blur}px)`;
    g.fillStyle = `rgb(14 17 24 / ${alpha})`;
    g.beginPath();
    g.roundRect(80 + inset, 100 + inset, 96 - inset * 2, 312 - inset * 2, 40);
    g.fill();
  }
  return new CanvasTexture(g.canvas);
}

/** Silver and grey are metallic paints: they show the street darker and clearer than a solid white does. */
const metalOf = (hex: string) => (METALLIC.has(hex) ? 0.7 : 0.2);

/** Runs in a worker (carWorker.ts) on a canvas handed over by the page, so loading and drawing never hold the page still. */
export async function createCarScene(canvas: OffscreenCanvas, opts: { paint: string; pose: CarPose; still: boolean; size: [number, number, number]; calm: () => Promise<void>; onLost: () => void }): Promise<CarScene> {
  await opts.calm();
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 0.86;

  const scene = new Scene();
  scene.environment = studio(renderer);
  const key = new DirectionalLight("#ffffff", 1.7);
  key.position.set(-5, 6, 3);
  scene.add(key);

  const camera = new PerspectiveCamera(18, 2, 0.5, 60);
  camera.position.set(0, 1.3, 8.7);
  camera.lookAt(new Vector3(0, 0.6, 0));

  const car = new Group();
  scene.add(car);

  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL);
  const body = gltf.scene;
  const inner = new Group();
  inner.add(body);
  car.add(inner);

  const paint = new MeshPhysicalMaterial({ color: opts.paint, metalness: metalOf(opts.paint), roughness: 0.34, ior: 1.8, clearcoat: 1, clearcoatRoughness: 0.03 });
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
  const panes: Mesh[] = [];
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
    else if (mat.name === "Glass" || mat.name === "Cover") panes.push(mesh);
    else if (mat.name === "Bulb") {
      mat.emissive = new Color("#ffffff");
      mat.emissiveIntensity = BULB;
      bulbs.push(mat);
    } else if (mat.name === "Tail") {
      mat.emissive = new Color("#ff2410");
      mat.emissiveIntensity = 0.12;
    }
  });
  // Glass is drawn twice: a tint that lets the cabin through, and the room mirrored on top of it.
  const mirror = new MeshPhysicalMaterial({ color: "#000000", roughness: 0.02, ior: 1.75, transparent: true, premultipliedAlpha: true, depthWrite: false });
  // The canvas is see-through: a reflection covers the page only as much as it shines, or every pane turns black.
  mirror.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <premultiplied_alpha_fragment>", "gl_FragColor.a = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));");
  };
  for (const pane of panes) {
    const shine = new Mesh(pane.geometry, mirror);
    shine.renderOrder = 2;
    pane.add(shine);
    const tint = (pane.material as MeshStandardMaterial).name === "Glass" ? 0.42 : 0.04;
    pane.material = new MeshBasicMaterial({ color: "#0b1016", opacity: tint, transparent: true, depthWrite: false });
    pane.renderOrder = 1;
  }
  const front = new Mesh(new PlaneGeometry(0.4, 0.13), plate);
  front.position.set(0, 0.52, 1.99);
  const rear = new Mesh(new PlaneGeometry(0.4, 0.13), plate);
  rear.position.set(0, 0.705, -1.868);
  rear.rotation.set(0.23, Math.PI, 0);
  body.add(front, rear);

  const shadow = new Mesh(new PlaneGeometry(4.3, 6.1), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  car.add(shadow);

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
    sweep.uSweep.value = sweepT;
    const pulse = blinkT < BLINK ? Math.sin((blinkT / BLINK) * Math.PI * 2) ** 2 : 0;
    for (const b of bulbs) b.emissiveIntensity = BULB + pulse * 7;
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

  const setSize = (w: number, h: number, ratio: number) => {
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    opts.onLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  setSize(...opts.size);
  await opts.calm();
  await renderer.compileAsync(scene, camera);
  await opts.calm();
  apply();

  return {
    setSize: (w, h, ratio) => {
      setSize(w, h, ratio);
      apply();
    },
    shoot: () => {
      apply();
      return canvas.convertToBlob({ type: "image/png" });
    },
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
