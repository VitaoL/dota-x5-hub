/**
 * Cena 3D da Aegis. O brasão procedural aparece de imediato (primeiro frame síncrono) e,
 * quando o modelo real (public/models/aegis*.glb) termina de carregar, é trocado por ele.
 * Se o modelo falhar (404, rede, decodificação), o brasão procedural fica.
 *
 * ESTE ARQUIVO PUXA O three.js: só pode ser importado via `import("./aegis-three")`
 * (feito por AegisScene depois do idle + perto da tela). Nunca importe estaticamente.
 *
 * Botões de ajuste ficam em TUNING, logo abaixo.
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Material,
  Box3,
  Mesh,
  type Object3D,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Path,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  Shape,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Texture,
  type WebGLRenderTarget,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import {
  CREST_OUTLINE,
  EMBLEM_CENTER,
  WING_FEATHERS,
  WING_ORIGIN,
  LAUREL,
  leafSegments,
  transformOutline,
  type Seg,
} from "./crest-shape";

/** Valores dos tokens do styles.css (three precisa de cor numérica). */
const TOKEN = {
  gold: 0xe9b949,
  goldAccent: 0xf3d27f,
  goldDeep: 0xa9802e,
  radiant: 0x45d483,
  dire: 0xff6b5e,
} as const;

/** Botões de intensidade. Mexa aqui para deixar a cena mais ou menos dramática. */
export const TUNING = {
  exposure: 1.25,
  /** Brilho do reflexo do ambiente no ouro. */
  envIntensity: 1.15,
  /** Reflexo do ambiente no modelo real (o ouro dele já vem das texturas). */
  modelEnvIntensity: 1.0,
  keyLight: 3.2,
  radiantRim: 26,
  direRim: 26,
  /** Opacidade máxima do halo dourado atrás do brasão. */
  haloOpacity: 0.6,
  /** Quantidade de brasas [full, lite]. */
  embers: [400, 120] as const,
  emberSize: 0.12,
  emberRiseSpeed: [0.16, 0.5] as const,
  /** Rotação ociosa (rad) e paralaxe do ponteiro (rad). */
  idleYaw: 0.24,
  idlePitch: 0.045,
  parallax: 0.15,
  /** Fração da meia-largura visível em que o brasão desloca para a direita. */
  rightShift: 0.34,
  fov: 30,
  /** Tamanho do modelo na cena (mesmo espaço que o brasão ocupa: ~±1,78 de altura, ~±1,4 de largura). */
  modelFit: { height: 3.05, width: 2.7 } as const,
  /** Giro em Y do modelo (rad) para a frente ficar virada para a câmera. */
  modelYaw: 0,
  /** Duração (s) da troca brasão -> modelo. */
  swapSeconds: 0.6,
} as const;

/** Caminhos do modelo real (relativos ao `base` do Vite). */
export const MODEL_FILES = { full: "models/aegis.glb", lite: "models/aegis-lite.glb" } as const;

/**
 * Centro e escala para encaixar um modelo (caixa min/max) no espaço do brasão:
 * cabe em `fit.height` x `fit.width`, centrado no centro da caixa.
 */
export function computeFit(
  min: { x: number; y: number; z: number },
  max: { x: number; y: number; z: number },
  fit: { height: number; width: number } = TUNING.modelFit,
) {
  const w = Math.max(1e-6, max.x - min.x);
  const h = Math.max(1e-6, max.y - min.y);
  return {
    scale: Math.min(fit.height / h, fit.width / w),
    center: { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 },
  };
}

/** Libera geometrias, materiais e texturas de uma árvore de objetos. */
function disposeTree(root: Object3D) {
  root.traverse((o) => {
    const m = o as Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      for (const v of Object.values(mat)) if ((v as Texture | null)?.isTexture) (v as Texture).dispose();
      mat.dispose();
    }
  });
}

export interface AegisOptions {
  reducedMotion: boolean;
  lite: boolean;
  /** "right": brasão desloca para a direita em telas largas. */
  align?: "center" | "right";
  /** Chamado depois do primeiro frame desenhado (fade-in do canvas). */
  onFirstFrame?: () => void;
  /** Chamado se o contexto WebGL for perdido (volta para o fallback). */
  onContextLost?: () => void;
}

export interface AegisHandle {
  /** Começa o loop (com reducedMotion: desenha um único frame e não anima). */
  start(): void;
  stop(): void;
  /** Ponteiro normalizado em [-1, 1]; ignorado com reducedMotion. */
  setPointer(x: number, y: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

const DEG = Math.PI / 180;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function pathFromSegs<T extends Path>(target: T, segs: readonly Seg[]): T {
  for (const s of segs) {
    if (s[0] === "M") target.moveTo(s[1], s[2]);
    else if (s[0] === "L") target.lineTo(s[1], s[2]);
    else if (s[0] === "C") target.bezierCurveTo(s[1], s[2], s[3], s[4], s[5], s[6]);
  }
  return target;
}

function makeSpriteTexture(size: number, stops: Array<[number, string]>): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function createAegis(canvas: HTMLCanvasElement, opts: AegisOptions): AegisHandle {
  const { reducedMotion, lite } = opts;
  const align = opts.align ?? "center";

  const renderer = new WebGLRenderer({
    canvas,
    antialias: !lite,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = TUNING.exposure;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(TUNING.fov, 1, 0.1, 60);

  // Ambiente (reflexos no metal) via PMREM a partir do RoomEnvironment.
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTarget: WebGLRenderTarget = pmrem.fromScene(room, 0.04);
  scene.environment = envTarget.texture;
  room.dispose();
  pmrem.dispose();

  // Luzes: chave quente + contraluzes baixos (Radiant à esquerda, Dire à direita).
  const key = new DirectionalLight(new Color(TOKEN.goldAccent), TUNING.keyLight);
  key.position.set(2.6, 3.2, 4.2);
  const radiantRim = new PointLight(new Color(TOKEN.radiant), TUNING.radiantRim, 14, 1.6);
  radiantRim.position.set(-3.4, -0.6, 1.8);
  const direRim = new PointLight(new Color(TOKEN.dire), TUNING.direRim, 14, 1.6);
  direRim.position.set(3.4, -0.9, 1.8);
  scene.add(key, radiantRim, direRim);

  // ---------- materiais ----------
  const gold = new MeshPhysicalMaterial({
    color: TOKEN.gold,
    metalness: 1,
    roughness: 0.28,
    clearcoat: 0.6,
    clearcoatRoughness: 0.2,
    envMapIntensity: TUNING.envIntensity,
  });
  const goldWorn = new MeshPhysicalMaterial({
    color: TOKEN.goldDeep,
    metalness: 1,
    roughness: 0.4,
    clearcoat: 0.3,
    envMapIntensity: TUNING.envIntensity,
  });
  const enamel = new MeshPhysicalMaterial({
    color: 0x1c1409,
    metalness: 0.55,
    roughness: 0.42,
    clearcoat: 0.9,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.9,
  });
  const gem = new MeshStandardMaterial({
    color: TOKEN.gold,
    emissive: new Color(TOKEN.goldAccent),
    emissiveIntensity: 1.6,
    metalness: 0.2,
    roughness: 0.15,
    envMapIntensity: 1.2,
  });

  // ---------- geometria ----------
  const geoms: BufferGeometry[] = []; // geometrias do brasão procedural
  const seg = lite ? 10 : 22;
  const bevelSeg = lite ? 1 : 3;
  const extrude = (shape: Shape, depth: number, bevel: number): ExtrudeGeometry => {
    const g = new ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: bevelSeg,
      curveSegments: seg,
    });
    geoms.push(g);
    return g;
  };
  const outline = (scale: number, dy = 0) =>
    transformOutline(CREST_OUTLINE, scale, 0, dy, scale);

  const crest = new Group();

  // Placa base (a moldura dourada)
  const base = new Mesh(extrude(pathFromSegs(new Shape(), outline(1)), 0.2, 0.05), gold);
  crest.add(base);

  // Campo esmaltado, afundado dentro da moldura
  const field = new Mesh(extrude(pathFromSegs(new Shape(), outline(0.84, -0.01)), 0.03, 0.012), enamel);
  field.position.z = 0.235;
  crest.add(field);

  // Fio dourado fino contornando o campo
  const pinShape = pathFromSegs(new Shape(), outline(0.905, -0.012));
  pinShape.holes.push(pathFromSegs(new Path(), outline(0.875, -0.012)));
  const pin = new Mesh(extrude(pinShape, 0.03, 0.01), goldWorn);
  pin.position.z = 0.235;
  crest.add(pin);

  // Emblema: asas + louros + boss. Tudo sobre o campo.
  const emblem = new Group();
  emblem.position.set(0, 0, 0.29);
  crest.add(emblem);

  // Asas (um lado; o outro é espelhado por escala negativa)
  const wing = new Group();
  for (const f of WING_FEATHERS) {
    const leaf = new Shape();
    pathFromSegs(leaf, leafSegments(f.len, f.w));
    const m = new Mesh(extrude(leaf, 0.025, 0.014), gold);
    m.position.set(WING_ORIGIN.x, WING_ORIGIN.y, 0);
    m.rotation.z = f.angle * DEG;
    wing.add(m);
  }
  const wingL = wing.clone();
  wingL.scale.x = -1;
  emblem.add(wing, wingL);

  // Louros embaixo do boss
  const laurelLeaf = new Shape();
  pathFromSegs(laurelLeaf, leafSegments(LAUREL.len, LAUREL.w));
  const laurelGeo = extrude(laurelLeaf, 0.02, 0.01);
  const laurel = new Group();
  for (let i = 0; i < LAUREL.count; i++) {
    const a = (LAUREL.start + i * LAUREL.step) * DEG;
    const m = new Mesh(laurelGeo, i % 2 ? goldWorn : gold);
    m.position.set(EMBLEM_CENTER.x + LAUREL.radius * Math.cos(a), EMBLEM_CENTER.y + LAUREL.radius * Math.sin(a), 0);
    m.rotation.z = a + 90 * DEG - LAUREL.tilt * DEG;
    laurel.add(m);
  }
  const laurelL = laurel.clone();
  laurelL.scale.x = -1;
  emblem.add(laurel, laurelL);

  // Boss: cúpula (lathe) + anel (torus) + gema
  const profile: Vector2[] = [];
  const steps = lite ? 8 : 16;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * (Math.PI / 2);
    profile.push(new Vector2(Math.cos(t) * 0.3, Math.sin(t) * 0.17));
  }
  const domeGeo = new LatheGeometry(profile, lite ? 20 : 40);
  geoms.push(domeGeo);
  const dome = new Mesh(domeGeo, gold);
  dome.rotation.x = Math.PI / 2;
  dome.position.set(EMBLEM_CENTER.x, EMBLEM_CENTER.y, 0);
  emblem.add(dome);

  const ringGeo = new TorusGeometry(0.36, 0.045, lite ? 8 : 14, lite ? 28 : 56);
  geoms.push(ringGeo);
  const ring = new Mesh(ringGeo, gold);
  ring.position.set(EMBLEM_CENTER.x, EMBLEM_CENTER.y, 0.02);
  emblem.add(ring);

  const gemGeo = new IcosahedronGeometry(0.1, 1);
  geoms.push(gemGeo);
  const gemMesh = new Mesh(gemGeo, gem);
  gemMesh.position.set(EMBLEM_CENTER.x, EMBLEM_CENTER.y, 0.17);
  emblem.add(gemMesh);

  // Centraliza o brasão (a placa vai de z=-0.05 a ~0.25).
  crest.position.z = -0.1;
  const rig = new Group();
  rig.add(crest);
  scene.add(rig);

  // Modelo real: entra aqui quando carregar (veja loadModel mais abaixo).
  const modelHolder = new Group();
  rig.add(modelHolder);
  let model: Group | null = null;
  let crestAlive = true;
  /** Troca em andamento: t0 é preenchido no primeiro frame depois da chegada. */
  let swap: { t0: number | null } | null = null;
  const modelMats: Material[] = [];

  // ---------- halo atrás do brasão ----------
  const haloTex = makeSpriteTexture(256, [
    [0, "rgba(255,255,255,1)"],
    [0.35, "rgba(255,255,255,0.35)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const haloMat = new SpriteMaterial({
    map: haloTex,
    color: TOKEN.gold,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: TUNING.haloOpacity,
  });
  const halo = new Sprite(haloMat);
  halo.scale.set(6.4, 6.4, 1);
  halo.position.set(0, 0, -0.7);
  rig.add(halo);

  // ---------- brasas ----------
  const N = lite ? TUNING.embers[1] : TUNING.embers[0];
  const emberTex = makeSpriteTexture(64, [
    [0, "rgba(255,255,255,1)"],
    [0.25, "rgba(255,255,255,0.8)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const positions = new Float32Array(N * 3);
  const colors = new Float32Array(N * 3);
  const nx = new Float32Array(N); // x normalizado [-1, 1]
  const speed = new Float32Array(N);
  const phase = new Float32Array(N);
  const baseRGB = new Float32Array(N * 3);
  const Y_MIN = -2.6;
  const Y_MAX = 2.9;
  const palette = [new Color(TOKEN.gold), new Color(TOKEN.goldAccent), new Color(TOKEN.radiant), new Color(TOKEN.dire)];
  const [vMin, vMax] = TUNING.emberRiseSpeed;
  for (let i = 0; i < N; i++) {
    nx[i] = Math.random() * 2 - 1;
    positions[i * 3 + 1] = Y_MIN + Math.random() * (Y_MAX - Y_MIN);
    positions[i * 3 + 2] = -1.6 + Math.random() * 3.2;
    speed[i] = vMin + Math.random() * (vMax - vMin);
    phase[i] = Math.random() * Math.PI * 2;
    const r = Math.random();
    const c = palette[r < 0.55 ? 0 : r < 0.85 ? 1 : r < 0.93 ? 2 : 3];
    baseRGB[i * 3] = c.r;
    baseRGB[i * 3 + 1] = c.g;
    baseRGB[i * 3 + 2] = c.b;
  }
  const emberGeo = new BufferGeometry();
  const posAttr = new BufferAttribute(positions, 3);
  const colAttr = new BufferAttribute(colors, 3);
  emberGeo.setAttribute("position", posAttr);
  emberGeo.setAttribute("color", colAttr);
  const emberMat = new PointsMaterial({
    map: emberTex,
    size: TUNING.emberSize,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const embers = new Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  scene.add(embers);

  let spread = 3.4; // meia-largura onde as brasas vivem (atualizada no resize)

  function stepEmbers(t: number, dt: number) {
    for (let i = 0; i < N; i++) {
      let y = positions[i * 3 + 1] + speed[i] * dt;
      if (y > Y_MAX) {
        y = Y_MIN;
        nx[i] = Math.random() * 2 - 1;
      }
      positions[i * 3 + 1] = y;
      const life = (y - Y_MIN) / (Y_MAX - Y_MIN);
      positions[i * 3] = nx[i] * spread + Math.sin(t * 0.7 + phase[i]) * 0.12;
      // Nasce suave, apaga no topo; cintilação leve.
      const fade = smooth(0, 0.12, life) * (1 - smooth(0.55, 1, life));
      const tw = 0.7 + 0.3 * Math.sin(t * 3 + phase[i] * 5);
      const k = fade * tw;
      colors[i * 3] = baseRGB[i * 3] * k;
      colors[i * 3 + 1] = baseRGB[i * 3 + 1] * k;
      colors[i * 3 + 2] = baseRGB[i * 3 + 2] * k;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  // ---------- layout / tamanho ----------
  let width = 1;
  let height = 1;
  const applyLayout = () => {
    const aspect = width / height;
    const tanH = Math.tan((TUNING.fov * DEG) / 2);
    const wide = align === "right" && aspect > 1.1;
    const shiftFrac = wide ? TUNING.rightShift : 0;
    const needHalfW = 1.4 / (1 - shiftFrac);
    const needHalfH = 1.78;
    const dist = Math.max(needHalfH / tanH, needHalfW / (tanH * aspect));
    camera.aspect = aspect;
    camera.position.set(0, 0, dist);
    camera.near = 0.1;
    camera.far = dist + 12;
    camera.updateProjectionMatrix();
    const halfW = dist * tanH * aspect;
    rig.position.x = shiftFrac * halfW;
    spread = halfW + 0.6;
  };
  const dprFor = () => Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);

  const resize = (w: number, h: number) => {
    width = Math.max(1, Math.floor(w));
    height = Math.max(1, Math.floor(h));
    renderer.setPixelRatio(dprFor());
    renderer.setSize(width, height, false);
    applyLayout();
    if (reducedMotion && started) renderFrame(clockT);
  };

  // ---------- loop ----------
  let rafId = 0;
  let started = false;
  let firstFrameDone = false;
  let lastTs = 0;
  let clockT = 0;
  let px = 0;
  let py = 0;
  let tx = 0;
  let ty = 0;
  let disposed = false;

  const crestMats = [gold, goldWorn, enamel, gem];

  /** Dissolve o brasão e faz o modelo crescer/aparecer; no fim descarta o brasão. */
  function stepSwap(t: number) {
    if (!swap || !model) return;
    swap.t0 ??= t;
    const k = smooth(0, 1, (t - swap.t0) / TUNING.swapSeconds);
    for (const m of crestMats) m.opacity = 1 - k;
    for (const m of modelMats) m.opacity = k;
    modelHolder.scale.setScalar(0.94 + 0.06 * k);
    crest.scale.setScalar(1 + 0.04 * k);
    if (k >= 1) finishSwap();
  }

  function finishSwap() {
    swap = null;
    for (const m of modelMats) {
      m.opacity = 1;
      m.transparent = false;
      m.needsUpdate = true;
    }
    modelHolder.scale.setScalar(1);
    rig.remove(crest);
    for (const g of geoms) g.dispose();
    for (const m of crestMats) m.dispose();
    crestAlive = false;
  }

  /** Chegou o modelo: prepara materiais, enquadra e inicia (ou aplica de uma vez) a troca. */
  function adoptModel(root: Group) {
    model = root;
    root.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.frustumCulled = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as MeshStandardMaterial;
        std.envMapIntensity = TUNING.modelEnvIntensity;
        modelMats.push(m);
      }
    });
    const box = new Box3().setFromObject(root);
    const { scale, center } = computeFit(box.min, box.max);
    const c = new Vector3(center.x, center.y, center.z);
    const pivot = new Group();
    root.position.copy(c).multiplyScalar(-1);
    pivot.add(root);
    pivot.rotation.y = TUNING.modelYaw;
    pivot.scale.setScalar(scale);
    modelHolder.add(pivot);
    if (reducedMotion) {
      // Sem animação: troca direta e um único re-render (se já houve o primeiro frame).
      finishSwap();
      if (started) renderFrame(clockT);
      return;
    }
    for (const m of [...crestMats, ...modelMats]) m.transparent = true;
    for (const m of modelMats) m.opacity = 0;
    modelHolder.scale.setScalar(0.94);
    swap = { t0: null }; // começa no próximo frame desenhado
  }

  function loadModel() {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const url = `${import.meta.env.BASE_URL}${lite ? MODEL_FILES.lite : MODEL_FILES.full}`;
    loader.load(
      url,
      (gltf) => {
        // Cena descartada enquanto carregava: ignora e libera o que chegou.
        if (disposed) {
          disposeTree(gltf.scene);
          return;
        }
        try {
          adoptModel(gltf.scene);
        } catch (err) {
          console.warn("Aegis: não foi possível montar o modelo, mantendo o brasão procedural.", err);
          disposeTree(gltf.scene);
        }
      },
      undefined,
      (err) => {
        if (!disposed) console.warn("Aegis: modelo 3D indisponível, mantendo o brasão procedural.", err);
      },
    );
  }

  function renderFrame(t: number) {
    const yaw = reducedMotion ? -0.2 : Math.sin(t * 0.5) * TUNING.idleYaw + px * TUNING.parallax;
    const pitch = reducedMotion ? 0.03 : Math.sin(t * 0.37) * TUNING.idlePitch - py * TUNING.parallax;
    rig.rotation.set(pitch, yaw, 0);
    const bob = reducedMotion ? 0 : Math.sin(t * 0.9) * 0.05;
    crest.position.y = bob;
    modelHolder.position.y = bob;
    if (swap) stepSwap(t);
    key.position.x = 2.6 + (reducedMotion ? 0 : Math.sin(t * 0.6) * 1.3);
    haloMat.opacity = TUNING.haloOpacity * (reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(t * 1.3));
    if (crestAlive) gem.emissiveIntensity = reducedMotion ? 1.6 : 1.4 + 0.4 * Math.sin(t * 2);
    renderer.render(scene, camera);
    if (!firstFrameDone) {
      firstFrameDone = true;
      opts.onFirstFrame?.();
    }
  }

  const tick = (ts: number) => {
    if (!started || disposed) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    clockT += dt;
    const k = 1 - Math.exp(-dt * 5);
    px += (tx - px) * k;
    py += (ty - py) * k;
    stepEmbers(clockT, dt);
    renderFrame(clockT);
    rafId = requestAnimationFrame(tick);
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    stop();
    opts.onContextLost?.();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  function start() {
    if (started || disposed) return;
    started = true;
    if (reducedMotion) {
      // Um único frame estático: brasas espalhadas, sem loop.
      stepEmbers(0, 0);
      renderFrame(0);
      return;
    }
    lastTs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    started = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function setPointer(x: number, y: number) {
    if (reducedMotion) return;
    tx = Math.max(-1, Math.min(1, x));
    ty = Math.max(-1, Math.min(1, y));
  }

  function dispose() {
    if (disposed) return;
    stop();
    disposed = true;
    canvas.removeEventListener("webglcontextlost", onLost);
    const mats = new Set<Material>([gold, goldWorn, enamel, gem, emberMat, haloMat]);
    const texs = new Set<Texture>([haloTex, emberTex]);
    for (const g of geoms) g.dispose();
    emberGeo.dispose();
    if (model) disposeTree(model);
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
    envTarget.dispose();
    scene.environment = null;
    renderer.dispose();
    renderer.forceContextLoss();
  }

  resize(canvas.clientWidth || 1, canvas.clientHeight || 1);
  loadModel();

  return { start, stop, setPointer, resize, dispose };
}
