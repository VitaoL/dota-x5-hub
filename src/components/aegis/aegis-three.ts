/**
 * Cena 3D da Aegis. A única Aegis é o modelo real (public/models/aegis*.glb): não há brasão
 * procedural. A cena só desenha o primeiro frame depois que o modelo entrou, e ele "se
 * materializa" (fade + leve subida/escala) sobre o halo e as brasas.
 * O GLB chega já baixado (ArrayBuffer, buscado por AegisScene em paralelo com este chunk) e
 * é decodificado aqui com GLTFLoader.parse + MeshoptDecoder. Se o parse falhar, `onError`
 * avisa e quem chamou volta para o fallback (brilho + brasas CSS).
 *
 * ESTE ARQUIVO PUXA O three.js: só pode ser importado via `import("./aegis-three")`
 * (feito por AegisScene). Nunca importe estaticamente.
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
  Group,
  Material,
  Box3,
  Mesh,
  type Object3D,
  type MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Texture,
  type WebGLRenderTarget,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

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
  /** Reflexo do ambiente no modelo real (o ouro dele já vem das texturas). */
  modelEnvIntensity: 1.0,
  keyLight: 3.2,
  radiantRim: 26,
  direRim: 26,
  /** Opacidade máxima do halo dourado atrás do modelo. */
  haloOpacity: 0.6,
  /** Raio máximo do halo (unidades da cena); em canvas baixo é reduzido para caber na área visível. */
  haloRadius: 3.2,
  /** Quantidade de brasas [full, lite]. */
  embers: [400, 120] as const,
  emberSize: 0.12,
  emberRiseSpeed: [0.16, 0.5] as const,
  /** Rotação ociosa (rad) e paralaxe do ponteiro (rad). */
  idleYaw: 0.24,
  idlePitch: 0.045,
  parallax: 0.15,
  /** Fração da meia-largura visível em que a Aegis desloca para a direita. */
  rightShift: 0.34,
  fov: 30,
  /** Tamanho do modelo na cena (enquadramento do hero: ~±1,78 de altura, ~±1,4 de largura). */
  modelFit: { height: 3.05, width: 2.7 } as const,
  /** Giro em Y do modelo (rad) para a frente ficar virada para a câmera. */
  modelYaw: 0,
  /** Duração (s) da materialização do modelo (fade + escala + subida). */
  revealSeconds: 0.7,
  /** Quanto o modelo sobe (unidades da cena) enquanto se materializa. */
  revealRise: 0.14,
} as const;

/**
 * Centro e escala para encaixar um modelo (caixa min/max) no espaço da cena:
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
  /** "right": a Aegis desloca para a direita em telas largas. */
  align?: "center" | "right";
  /** Bytes do GLB já baixado (full ou lite, escolhido por quem chama). */
  modelData: ArrayBuffer;
  /** Chamado no primeiro frame desenhado, já com o modelo em cena (fade-in do canvas). */
  onFirstFrame?: () => void;
  /** Chamado se o modelo não puder ser decodificado/montado (volta para o fallback). */
  onError?: (err: unknown) => void;
  /** Chamado se o contexto WebGL for perdido (volta para o fallback). */
  onContextLost?: () => void;
}

export interface AegisHandle {
  /** Começa o loop assim que o modelo estiver em cena (com reducedMotion: um único frame, sem loop). */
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
  let envTarget: WebGLRenderTarget;
  try {
    envTarget = pmrem.fromScene(room, 0.04);
  } catch (err) {
    // Falhou no meio da criação: libera o que já existe antes de repassar o erro.
    room.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw err;
  }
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

  const rig = new Group();
  scene.add(rig);

  // Modelo real: entra aqui quando o parse terminar (veja parseModel mais abaixo).
  const modelHolder = new Group();
  rig.add(modelHolder);
  let model: Group | null = null;
  /** Materialização em andamento: t0 é preenchido no primeiro frame depois da chegada. */
  let reveal: { t0: number | null } | null = null;
  let revealY = 0;
  const modelMats: Material[] = [];

  // ---------- halo atrás do modelo ----------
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
    // O halo é um quadrado cujo gradiente só zera na borda do próprio quadrado: se ele for maior
    // que a área visível (hero empilhado, canvas largo e baixo), o canvas o corta com alpha > 0
    // e aparece um retângulo de bordas duras. Limita o raio ao que cabe no canvas (na
    // profundidade do halo, com folga para a rotação/paralaxe e o deslocamento do rig).
    const haloDist = dist - halo.position.z;
    const visHalfH = haloDist * tanH;
    const visHalfW = visHalfH * aspect - Math.abs(rig.position.x);
    const haloRadius = Math.min(TUNING.haloRadius, Math.min(visHalfH, visHalfW) * 0.85);
    halo.scale.set(haloRadius * 2, haloRadius * 2, 1);
  };
  const dprFor = () => Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);

  const resize = (w: number, h: number) => {
    width = Math.max(1, Math.floor(w));
    height = Math.max(1, Math.floor(h));
    renderer.setPixelRatio(dprFor());
    renderer.setSize(width, height, false);
    applyLayout();
    if (reducedMotion && started && model) renderFrame(clockT);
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


  const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  /** Fade + escala + subida do modelo; no fim deixa os materiais opacos. */
  function stepReveal(t: number) {
    if (!reveal || !model) return;
    reveal.t0 ??= t;
    const k = easeOut((t - reveal.t0) / TUNING.revealSeconds);
    for (const m of modelMats) m.opacity = k;
    modelHolder.scale.setScalar(0.94 + 0.06 * k);
    revealY = (1 - k) * -TUNING.revealRise;
    if (k >= 1) finishReveal();
  }

  function finishReveal() {
    reveal = null;
    revealY = 0;
    for (const m of modelMats) {
      m.opacity = 1;
      m.transparent = false;
      m.needsUpdate = true;
    }
    modelHolder.scale.setScalar(1);
  }

  /** Chegou o modelo: prepara materiais, enquadra e inicia (ou aplica de uma vez) a materialização. */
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
    if (!reducedMotion) {
      for (const m of modelMats) {
        m.transparent = true;
        m.opacity = 0;
      }
      modelHolder.scale.setScalar(0.94);
      revealY = -TUNING.revealRise;
      reveal = { t0: null }; // começa no primeiro frame desenhado
    }
    kick();
  }

  /** Decodifica o GLB já baixado (sem nova requisição). */
  function parseModel() {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.parse(
      opts.modelData,
      "",
      (gltf) => {
        // Cena descartada enquanto decodificava: ignora e libera o que chegou.
        if (disposed) {
          disposeTree(gltf.scene);
          return;
        }
        try {
          adoptModel(gltf.scene);
        } catch (err) {
          disposeTree(gltf.scene);
          opts.onError?.(err);
        }
      },
      (err) => {
        if (!disposed) opts.onError?.(err);
      },
    );
  }

  function renderFrame(t: number) {
    const yaw = reducedMotion ? -0.2 : Math.sin(t * 0.5) * TUNING.idleYaw + px * TUNING.parallax;
    const pitch = reducedMotion ? 0.03 : Math.sin(t * 0.37) * TUNING.idlePitch - py * TUNING.parallax;
    rig.rotation.set(pitch, yaw, 0);
    const bob = reducedMotion ? 0 : Math.sin(t * 0.9) * 0.05;
    if (reveal) stepReveal(t);
    modelHolder.position.y = bob + revealY;
    key.position.x = 2.6 + (reducedMotion ? 0 : Math.sin(t * 0.6) * 1.3);
    haloMat.opacity = TUNING.haloOpacity * (reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(t * 1.3));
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

  /** Só desenha com o modelo em cena: nunca há frame sem a Aegis real. */
  function kick() {
    if (!started || disposed || !model) return;
    if (reducedMotion) {
      // Um único frame estático: brasas espalhadas, sem loop.
      stepEmbers(0, 0);
      renderFrame(0);
      return;
    }
    if (rafId) return;
    lastTs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (started || disposed) return;
    started = true;
    kick();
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
    const mats = new Set<Material>([emberMat, haloMat]);
    const texs = new Set<Texture>([haloTex, emberTex]);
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
  // Adiado: o GLTFLoader pode chamar onError de forma síncrona (cabeçalho inválido) e quem
  // chamou ainda não tem o handle; assim o erro sempre chega depois de createAegis retornar.
  queueMicrotask(() => {
    if (!disposed) parseModel();
  });

  return { start, stop, setPointer, resize, dispose };
}
