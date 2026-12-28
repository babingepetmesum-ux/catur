(function () {
  const SQ_SIZE = 1.0;
  const BASE_CAMERA_DIST = 14.6;
  const DRACO_PATH = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

  // Target heights in board square units (King tallest, Pawn shortest)
  const TARGET_HEIGHTS = {
    k: 1.40,
    q: 1.26,
    b: 1.08,
    n: 1.04,
    r: 1.00,
    p: 0.80
  };

  // Optional per-model yaw calibration (radians) if any imported .glb faces +X / -Z instead of +Z
  const MODEL_YAW_OFFSET = {};

  const RELIEF_HEIGHTS = {
    k: 1.54,
    q: 1.40,
    b: 1.24,
    n: 1.22,
    r: 1.14,
    p: 0.92
  };
  const RELIEF_MAX_WIDTHS = {
    k: 0.96,
    q: 0.88,
    b: 0.84,
    n: 0.88,
    r: 0.84,
    p: 0.76
  };

  const PIECE_KEYS = ["wK", "wQ", "wB", "wN", "wR", "wP", "bK", "bQ", "bB", "bN", "bR", "bP"];

  let THREE = null;
  let OrbitControlsCtor = null;
  let GLTFLoaderCtor = null;
  let DRACOLoaderCtor = null;
  let RoomEnvironmentCtor = null;

  let mountEl = null;
  let scene = null;
  let camera = null;
  let renderer = null;
  let controls = null;
  let resizeObserver = null;
  let boardGroup = null;
  let piecesGroup = null;
  let indicatorsGroup = null;
  let roleMarkersGroup = null;
  let fxGroup = null;
  let pmremGenerator = null;
  let gltfLoader = null;
  let dracoLoader = null;

  let initialized = false;
  let initFailed = false;
  let isPaused = false;
  let animFrameId = 0;
  let lastFrameTime = performance.now();
  let cameraShakeTime = 0;
  let cameraShakeStrength = 0;

  let isApplyingProgrammaticCam = false;
  let camState = { tilt: 48, yaw: 34, zoom: 0.90, flipped: false, orbitMode: false };
  let lastSyncSnapshot = null;

  let onSquareClickCb = null;
  let onCameraChangeCb = null;

  // Caches & pools
  const textureCache = new Map();
  const glbTemplateCache = new Map(); // key -> THREE.Group | null
  const glbLoadPromises = new Map();
  const classicTemplateCache = new Map(); // key -> THREE.Group
  const reliefTemplateCache = new Map(); // key -> THREE.Group
  const reliefLoadStarted = new Set();
  const MAX_RELIEF_THEMES = 2;
  const reliefThemeLru = [];
  const PARTICLE_POOL_SIZE = 72;
  const particlePool = [];
  const squareMeshes = new Map(); // 'e4' -> Mesh
  const squareOverlayMeshes = new Map(); // 'e4' -> Mesh
  const roleMarkerMatCache = new Map(); // 'wK' -> MeshBasicMaterial
  let activePieceEntries = [];
  let roleMarkerEntries = [];
  let legalDotMeshes = [];
  let checkRingMesh = null;
  let activeMoveTweens = [];
  let activeParticles = [];
  let phantomGroups = [];
  let sharedResources = null;
  let modelRevision = 0;
  let lastBoardStateKey = "";
  let lastRoleMarkerKey = "";
  let activeSelectedSquare = null;
  let hoveredSquare = null;
  let lastHoverRayAt = 0;

  // Pointer drag vs click tracking & reusable math scratch objects
  let pointerDownPos = { x: 0, y: 0 };
  let raycaster = null;
  let ndcPointer = null;
  let raycastTargets = [];
  let tmpVec3 = null;
  let tmpSph = null;
  let savedCamPos = null;

  const EMPTY_PARTS = Object.freeze({
    head: null,
    torso: null,
    armL: null,
    armR: null,
    rasengan: null,
    rasenganRing1: null,
    rasenganRing2: null,
    shurikenBlades: null,
    chidori: null,
    wingL: null,
    wingR: null,
    wpn: null,
    crown: null,
    earL: null,
    earR: null,
    flagGroup: null,
    crystal: null,
    gargTop: null,
    hat: null,
    shield: null,
    door: null
  });

  function cacheArticulatedParts(visual, kind) {
    if (!visual || (kind !== "sculpted3d" && kind !== "glb")) return EMPTY_PARTS;
    return {
      head: visual.getObjectByName("headGroup") || null,
      torso: visual.getObjectByName("torsoGroup") || null,
      armL: visual.getObjectByName("armL") || null,
      armR: visual.getObjectByName("armR") || null,
      rasengan: visual.getObjectByName("rasenganGroup") || null,
      rasenganRing1: visual.getObjectByName("rasenganRing1") || null,
      rasenganRing2: visual.getObjectByName("rasenganRing2") || null,
      shurikenBlades: visual.getObjectByName("shurikenBlades") || null,
      chidori: visual.getObjectByName("chidoriGroup") || null,
      wingL: visual.getObjectByName("wingL") || null,
      wingR: visual.getObjectByName("wingR") || null,
      wpn: visual.getObjectByName("weaponGroup") || null,
      crown: visual.getObjectByName("crownGroup") || null,
      earL: visual.getObjectByName("earL") || null,
      earR: visual.getObjectByName("earR") || null,
      flagGroup: visual.getObjectByName("flagGroup") || null,
      crystal: visual.getObjectByName("crystalMesh") || null,
      gargTop: visual.getObjectByName("gargoyleTop") || null,
      hat: visual.getObjectByName("hatGroup") || null,
      shield: visual.getObjectByName("shieldGroup") || null,
      door: visual.getObjectByName("doorGroup") || null
    };
  }

  function squareToWorld(sq) {
    const fileIdx = sq.charCodeAt(0) - 97; // 'a' = 0 .. 'h' = 7
    const rankNum = Number(sq[1]);        // 1 .. 8
    return {
      x: (fileIdx - 3.5) * SQ_SIZE,
      z: (4.5 - rankNum) * SQ_SIZE
    };
  }

  function worldToPhase(sq) {
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]);
    return ((f * 7 + r * 13) % 16) * 0.42;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function applyCrispTextureSampling(tex) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = renderer ? Math.min(16, renderer.capabilities.getMaxAnisotropy()) : 16;
    return tex;
  }

  function createContactShadowTexture() {
    const key = "tex_contact_ao";
    if (textureCache.has(key)) return textureCache.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0.0, "rgba(4, 6, 12, 0.62)");
    grad.addColorStop(0.45, "rgba(4, 6, 12, 0.34)");
    grad.addColorStop(0.8, "rgba(4, 6, 12, 0.10)");
    grad.addColorStop(1.0, "rgba(4, 6, 12, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    textureCache.set(key, tex);
    return tex;
  }

  // ---------- Procedural Canvas Textures ----------
  function createWoodTexture() {
    const key = "tex_wood";
    if (textureCache.has(key)) return textureCache.get(key);

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#8a5a32";
    ctx.fillRect(0, 0, 512, 512);

    // Subtle oak plank joints + natural warm golden wood grain
    for (let px = 128; px < 512; px += 128) {
      ctx.fillStyle = "rgba(42, 22, 8, 0.32)";
      ctx.fillRect(px, 0, 3, 512);
    }

    for (let y = 0; y < 512; y += 2) {
      const wave = Math.sin(y * 0.045) * 14 + Math.cos(y * 0.13) * 6;
      ctx.strokeStyle = y % 12 === 0 ? "rgba(45, 24, 10, 0.28)" : "rgba(186, 134, 82, 0.22)";
      ctx.lineWidth = y % 20 === 0 ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + wave, 340, y - wave, 512, y);
      ctx.stroke();
    }

    const tex = applyCrispTextureSampling(new THREE.CanvasTexture(canvas));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    textureCache.set(key, tex);
    return tex;
  }

  function createMarbleTexture(isLight) {
    const key = isLight ? "tex_marble_light" : "tex_marble_dark";
    if (textureCache.has(key)) return textureCache.get(key);

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    if (isLight) {
      grad.addColorStop(0, "#f2e8d4");
      grad.addColorStop(0.5, "#e6d8be");
      grad.addColorStop(1, "#dac8a8");
    } else {
      grad.addColorStop(0, "#12161f");
      grad.addColorStop(0.5, "#191e2b");
      grad.addColorStop(1, "#10131c");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.lineCap = "round";
    for (let i = 0; i < 20; i++) {
      ctx.strokeStyle = isLight
        ? `rgba(176, 152, 114, ${0.18 + (i % 4) * 0.04})`
        : `rgba(128, 144, 178, ${0.11 + (i % 3) * 0.04})`;
      ctx.lineWidth = 1.4 + (i % 3) * 1.1;
      ctx.beginPath();
      let x = (i * 53) % 512;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 1; s <= 6; s++) {
        x += Math.sin(i * 1.9 + s) * 44;
        y = (s / 6) * 512;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const tex = applyCrispTextureSampling(new THREE.CanvasTexture(canvas));
    textureCache.set(key, tex);
    return tex;
  }

  function createCoordStripTexture(labels) {
    const key = `tex_strip_${labels.join("")}`;
    if (textureCache.has(key)) return textureCache.get(key);

    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#6e4423";
    ctx.fillRect(0, 0, 1024, 96);
    ctx.fillStyle = "rgba(40, 20, 8, 0.28)";
    ctx.fillRect(0, 0, 1024, 4);
    ctx.fillRect(0, 92, 1024, 4);

    ctx.fillStyle = "#f4d799";
    ctx.font = "700 42px Georgia, 'Times New Roman', serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    labels.forEach((lbl, idx) => {
      const cx = ((idx + 0.5) / labels.length) * 1024;
      ctx.fillText(lbl, cx, 49);
    });

    const tex = applyCrispTextureSampling(new THREE.CanvasTexture(canvas));
    textureCache.set(key, tex);
    return tex;
  }

  function getSharedResources() {
    if (sharedResources) return sharedResources;
    const contactTex = createContactShadowTexture();
    sharedResources = {
      vfxSphereGeo: new THREE.SphereGeometry(0.06, 10, 8),
      legalDotGeo: new THREE.SphereGeometry(0.115, 16, 12),
      legalDotMat: new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        transparent: true,
        opacity: 0.90
      }),
      captureRingGeo: new THREE.RingGeometry(0.32, 0.43, 28),
      captureRingMat: new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false
      }),
      fallbackRingGeo: new THREE.CylinderGeometry(0.28, 0.32, 0.14, 18),
      fallbackMatW: new THREE.MeshStandardMaterial({ color: 0xf2e7d2, roughness: 0.35 }),
      fallbackMatB: new THREE.MeshStandardMaterial({ color: 0x202432, roughness: 0.35 }),
      contactGeo: new THREE.CircleGeometry(0.42, 28),
      contactTopMat: new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
      }),
      contactSideMat: new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false
      }),
      roleMarkerGeo: (() => {
        const g = new THREE.PlaneGeometry(0.84, 0.255);
        g.rotateX(-Math.PI / 2);
        return g;
      })(),
      colliderMat: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    };
    return sharedResources;
  }

  function makeContactDisc(isTop) {
    const res = getSharedResources();
    const disc = new THREE.Mesh(res.contactGeo, isTop ? res.contactTopMat : res.contactSideMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.004;
    disc.userData.ignoreRaycast = true;
    return disc;
  }

  // ---------- Scene & Lighting Construction ----------
  function createNeutralTableTexture() {
    const key = "tex_neutral_table";
    if (textureCache.has(key)) return textureCache.get(key);

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#2b303a";
    ctx.fillRect(0, 0, 512, 512);

    // Subtle matte mineral/slate neutral grain so surface feels grounded without distracting color
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? "rgba(255, 255, 255, 0.015)" : "rgba(0, 0, 0, 0.025)";
      ctx.fillRect(0, y, 512, 1);
    }
    for (let i = 0; i < 650; i++) {
      const rx = (i * 73) % 512;
      const ry = (i * 137) % 512;
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.02)" : "rgba(0,0,0,0.03)";
      ctx.fillRect(rx, ry, 2, 2);
    }

    const tex = applyCrispTextureSampling(new THREE.CanvasTexture(canvas));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    textureCache.set(key, tex);
    return tex;
  }

  function buildSceneEnvironment() {
    scene = new THREE.Scene();
    // Neutral studio slate backdrop & subtle horizon fade so pieces and board remain the focal point
    scene.background = new THREE.Color(0x161920);
    scene.fog = new THREE.FogExp2(0x181c24, 0.015);

    pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const envTex = pmremGenerator.fromScene(new RoomEnvironmentCtor(), 0.04).texture;
    scene.environment = envTex;
    if ("environmentIntensity" in scene) {
      scene.environmentIntensity = 0.26;
    }

    const hemi = new THREE.HemisphereLight(0xf6f7fa, 0x1a1d24, 0.40);
    scene.add(hemi);

    // Side-diagonal sunlight from Left-Upper so neither White nor Black view gets mirror-glare blowout
    const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.38);
    keyLight.position.set(-8.5, 11.5, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    const d = 5.4;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.018;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffeed9, 0.56);
    fillLight.position.set(8.5, 8.0, -3.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe4f0ff, 0.48);
    rimLight.position.set(0.0, 7.5, -10.0);
    scene.add(rimLight);
  }

  function buildBoardGeometry() {
    boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const woodTex = createWoodTexture();

    // Neutral matte slate tabletop filling the frame calmly
    const tableTex = createNeutralTableTexture();
    const tableGeo = new THREE.BoxGeometry(48, 0.5, 48);
    const tableMat = new THREE.MeshStandardMaterial({
      map: tableTex,
      color: 0xffffff,
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.08
    });
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.position.y = -0.63;
    tableMesh.receiveShadow = true;
    boardGroup.add(tableMesh);

    // Classic walnut outer board plinth toned balanced neutral-warm
    const frameGeo = new THREE.BoxGeometry(9.26, 0.36, 9.26);
    const frameMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x99795c,
      roughness: 0.65,
      metalness: 0.02,
      envMapIntensity: 0.14
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.position.y = -0.20;
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    boardGroup.add(frameMesh);

    // Gold brass inner trim bevel around playing surface
    const trimGeo = new THREE.BoxGeometry(8.14, 0.05, 8.14);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xcfa44e,
      roughness: 0.32,
      metalness: 0.72
    });
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.y = -0.028;
    trimMesh.receiveShadow = true;
    boardGroup.add(trimMesh);

    // Engraved file/rank coordinate ribbons on all 4 wooden borders
    const filesAsc = ["A", "B", "C", "D", "E", "F", "G", "H"];
    const filesDesc = [...filesAsc].reverse();
    const ranksDesc = ["8", "7", "6", "5", "4", "3", "2", "1"];
    const ranksAsc = [...ranksDesc].reverse();

    const stripGeo = new THREE.PlaneGeometry(8.0, 0.42);
    const makeRail = (labels, x, z, rotY) => {
      const mat = new THREE.MeshStandardMaterial({
        map: createCoordStripTexture(labels),
        roughness: 0.45,
        metalness: 0.15
      });
      const m = new THREE.Mesh(stripGeo, mat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rotY;
      m.position.set(x, -0.018, z);
      m.receiveShadow = true;
      boardGroup.add(m);
    };

    makeRail(filesAsc, 0, 4.35, 0);               // South rail (White side)
    makeRail(filesDesc, 0, -4.35, Math.PI);       // North rail (Black side)
    makeRail(ranksDesc, -4.35, 0, -Math.PI / 2);  // West rail
    makeRail(ranksAsc, 4.35, 0, Math.PI / 2);     // East rail

    // 64 marble squares with top surface exactly at y = 0.0
    const sqGeo = new THREE.BoxGeometry(SQ_SIZE, 0.06, SQ_SIZE);
    const overlayGeo = new THREE.PlaneGeometry(SQ_SIZE * 0.94, SQ_SIZE * 0.94);

    const lightTex = createMarbleTexture(true);
    const darkTex = createMarbleTexture(false);

    // Zero mirror glare on marble tiles so black & cream square contrast stays razor clear from every angle
    const lightMat = new THREE.MeshStandardMaterial({
      map: lightTex,
      roughness: 0.76,
      metalness: 0.0,
      envMapIntensity: 0.06
    });
    const darkMat = new THREE.MeshStandardMaterial({
      map: darkTex,
      roughness: 0.74,
      metalness: 0.0,
      envMapIntensity: 0.06
    });

    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
    for (let rankNum = 1; rankNum <= 8; rankNum++) {
      for (let fileIdx = 0; fileIdx < 8; fileIdx++) {
        const sq = `${files[fileIdx]}${rankNum}`;
        // FIDE chess rule: a1 (0+1=1) is dark, h1 (7+1=8) is light
        const isLight = (fileIdx + rankNum) % 2 === 0;
        const pos = squareToWorld(sq);

        const sqMesh = new THREE.Mesh(sqGeo, isLight ? lightMat : darkMat);
        sqMesh.position.set(pos.x, -0.03, pos.z);
        sqMesh.receiveShadow = true;
        sqMesh.userData.square = sq;
        boardGroup.add(sqMesh);
        squareMeshes.set(sq, sqMesh);

        const ovMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false
        });
        const ovMesh = new THREE.Mesh(overlayGeo, ovMat);
        ovMesh.rotation.x = -Math.PI / 2;
        ovMesh.position.set(pos.x, 0.004, pos.z);
        ovMesh.userData.square = sq;
        boardGroup.add(ovMesh);
        squareOverlayMeshes.set(sq, ovMesh);
      }
    }

    piecesGroup = new THREE.Group();
    indicatorsGroup = new THREE.Group();
    roleMarkersGroup = new THREE.Group();
    roleMarkersGroup.userData.ignoreRaycast = true;
    fxGroup = new THREE.Group();
    scene.add(piecesGroup);
    scene.add(indicatorsGroup);
    scene.add(roleMarkersGroup);
    scene.add(fxGroup);

    // Threat ring beneath threatened King
    const checkGeo = new THREE.RingGeometry(0.32, 0.47, 36);
    const checkMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    checkRingMesh = new THREE.Mesh(checkGeo, checkMat);
    checkRingMesh.rotation.x = -Math.PI / 2;
    checkRingMesh.position.y = 0.009;
    checkRingMesh.visible = false;
    indicatorsGroup.add(checkRingMesh);

    raycastTargets = [piecesGroup, ...squareMeshes.values()];
  }

  // ---------- GLTF / GLB Loader with Box3 Normalization & Clone Cache ----------
  function ensureLoaders() {
    if (gltfLoader) return;
    dracoLoader = new DRACOLoaderCtor();
    dracoLoader.setDecoderPath(DRACO_PATH);
    gltfLoader = new GLTFLoaderCtor();
    gltfLoader.setDRACOLoader(dracoLoader);
  }

  function normalizeLoadedModel(rawScene, key) {
    const type = key[1].toLowerCase();
    const targetH = TARGET_HEIGHTS[type] || 1.0;

    rawScene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material && "envMapIntensity" in child.material) {
          child.material.envMapIntensity = Math.max(child.material.envMapIntensity || 1.0, 1.15);
        }
      }
    });

    rawScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rawScene);
    const size = new THREE.Vector3();
    box.getSize(size);

    const scaleByH = targetH / Math.max(0.001, size.y);
    const maxFootprint = Math.max(size.x, size.z) * scaleByH;
    const finalScale = maxFootprint > 0.80 ? scaleByH * (0.80 / maxFootprint) : scaleByH;
    rawScene.scale.multiplyScalar(finalScale);
    rawScene.updateMatrixWorld(true);

    // Re-compute Box3 after scaling so bottom touches y = 0 and X/Z are centered strictly
    const normedBox = new THREE.Box3().setFromObject(rawScene);
    const center = new THREE.Vector3();
    normedBox.getCenter(center);

    rawScene.position.x -= center.x;
    rawScene.position.z -= center.z;
    rawScene.position.y -= normedBox.min.y;

    const calibPivot = new THREE.Group();
    calibPivot.add(rawScene);
    calibPivot.rotation.y = MODEL_YAW_OFFSET[key] || 0;
    return calibPivot;
  }

  function loadGlbTemplate(key) {
    if (glbTemplateCache.has(key)) {
      return Promise.resolve(glbTemplateCache.get(key));
    }
    if (glbLoadPromises.has(key)) {
      return glbLoadPromises.get(key);
    }

    ensureLoaders();
    const url = `assets/models/${key}.glb`;

    const promise = fetch(url, { method: "HEAD" })
      .then((res) => {
        if (!res.ok) return null;
        return new Promise((resolve) => {
          gltfLoader.load(
            url,
            (gltf) => {
              const normalized = normalizeLoadedModel(gltf.scene, key);
              resolve(normalized);
            },
            undefined,
            () => resolve(null)
          );
        });
      })
      .catch(() => null)
      .then((modelOrNull) => {
        glbTemplateCache.set(key, modelOrNull);
        if (modelOrNull) {
          modelRevision++;
          if (lastSyncSnapshot) {
            // Upgrade active scene smoothly once the 3D .glb finishes streaming in
            syncBoard(lastSyncSnapshot);
          }
        }
        return modelOrNull;
      });

    glbLoadPromises.set(key, promise);
    return promise;
  }

  const CUSTOM_RELIEF_THEMES = new Set(["naruto", "gibran", "satpam", "beladiri", "kerajaan", "religisains", "elfdevil"]);

  function getPieceMeta(key, theme = "fantasy") {
    if (theme === "naruto" && window.NarutoRoster && typeof window.NarutoRoster.getHero === "function") {
      const hero = window.NarutoRoster.getHero(key);
      if (hero) {
        return {
          isWhite: hero.pieceKey[0] === "w",
          type: hero.pieceKey[1].toLowerCase(),
          hero
        };
      }
    }
    const safeKey = String(key || "wP");
    return {
      isWhite: safeKey[0] === "w",
      type: (safeKey[1] || "P").toLowerCase(),
      hero: null
    };
  }

  function buildPhotoReliefFromImage(img, cacheKey, pieceKey, viewName, theme = "fantasy", cropRect = null) {
    if (reliefTemplateCache.has(cacheKey)) {
      return reliefTemplateCache.get(cacheKey);
    }
    const isArtToyPack = CUSTOM_RELIEF_THEMES.has(theme);
    const meta = getPieceMeta(pieceKey, theme);
    const type = meta.type;
    const isWhite = meta.isWhite;
    const rawW = cropRect ? cropRect.sw : (img.naturalWidth || img.width || 64);
    const rawH = cropRect ? cropRect.sh : (img.naturalHeight || img.height || 64);
    const scaleUp = rawW < 110 ? 2 : 1;
    const W = rawW * scaleUp;
    const H = rawH * scaleUp;

    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = W;
    srcCanvas.height = H;
    const sCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = "high";
    if (cropRect) {
      sCtx.drawImage(img, cropRect.sx, cropRect.sy, cropRect.sw, cropRect.sh, 0, 0, W, H);
    } else {
      sCtx.drawImage(img, 0, 0, W, H);
    }

    let pixels = null;
    try {
      pixels = sCtx.getImageData(0, 0, W, H).data;
    } catch (_) {
      pixels = null;
    }

    // Find tight opaque bounding box so the character's own painted base touches y = 0
    let minX = 0, maxX = W - 1, minY = 0, maxY = H - 1;
    if (pixels) {
      minX = W; maxX = -1; minY = H; maxY = -1;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (pixels[(y * W + x) * 4 + 3] > 30) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX <= minX || maxY <= minY) {
        minX = 0; maxX = W - 1; minY = 0; maxY = H - 1;
      } else {
        minX = Math.max(0, minX - 2);
        maxX = Math.min(W - 1, maxX + 2);
        minY = Math.max(0, minY - 2);
        maxY = Math.min(H - 1, maxY + 2);
      }
    }

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;

    // Create crisp tight-cropped canvas texture + subtle 3x3 unsharp detail enhancement
    const cropCanvas = document.createElement("canvas");
    cropCanvas.width = cropW;
    cropCanvas.height = cropH;
    const cCtx = cropCanvas.getContext("2d", { willReadFrequently: true });
    cCtx.drawImage(srcCanvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

    if (cropW >= 24 && cropH >= 24) {
      try {
        const imgD = cCtx.getImageData(0, 0, cropW, cropH);
        const srcD = new Uint8ClampedArray(imgD.data);
        const dstD = imgD.data;
        const amt = viewName === "front" ? 0.28 : 0.45;
        const stride = cropW * 4;
        for (let y = 1; y < cropH - 1; y++) {
          for (let x = 1; x < cropW - 1; x++) {
            const p = (y * cropW + x) * 4;
            if (srcD[p + 3] < 40) continue;

            const ch = [0, 0, 0];
            for (let c = 0; c < 3; c++) {
              const i = p + c;
              const avg = (srcD[i - 4] + srcD[i + 4] + srcD[i - stride] + srcD[i + stride]) * 0.25;
              ch[c] = clamp(srcD[i] + (srcD[i] - avg) * amt, 0, 255);
            }
            const [rS, gS, bS] = ch;

            const maxC = Math.max(rS, gS, bS);
            const minC = Math.min(rS, gS, bS);
            const sat = maxC - minC;
            const lum = 0.299 * rS + 0.587 * gS + 0.114 * bS;

            if (isArtToyPack) {
              const keepLight = isWhite || theme === "kerajaan";
              const isMixedSci = theme === "religisains" && !isWhite;
              const satBoost = isWhite ? 1.08 : (theme === "kerajaan" ? 1.06 : 1.09);
              const lift = keepLight ? 2 : (isMixedSci ? 2 : 3);
              const mul = keepLight ? 1.01 : (isMixedSci ? 1.02 : 1.04);
              dstD[p] = clamp(Math.round((lum + (rS - lum) * satBoost) * mul + lift), 0, 255);
              dstD[p + 1] = clamp(Math.round((lum + (gS - lum) * satBoost) * mul + lift), 0, 255);
              dstD[p + 2] = clamp(Math.round((lum + (bS - lum) * satBoost) * mul + lift), 0, 255);
            } else if (isWhite) {
              // Keep White team creamy, warm, rich crimson/gold without muddy shadow crush
              const satBoost = 1.24;
              const rV = (lum + (rS - lum) * satBoost) * 1.05 + 4;
              const gV = (lum + (gS - lum) * satBoost) * 1.03 + 2;
              const bV = (lum + (bS - lum) * satBoost) * 1.00;
              dstD[p] = clamp(Math.round(rV), 0, 255);
              dstD[p + 1] = clamp(Math.round(gV), 0, 255);
              dstD[p + 2] = clamp(Math.round(bV), 0, 255);
            } else {
              // Deepen dark obsidian body shadows while making purple crystals & glowing eyes pop
              if (sat > 24) {
                const satBoost = 1.38;
                const boost = 1.18;
                dstD[p] = clamp(Math.round((lum + (rS - lum) * satBoost) * boost), 0, 255);
                dstD[p + 1] = clamp(Math.round((lum + (gS - lum) * satBoost) * boost), 0, 255);
                dstD[p + 2] = clamp(Math.round((lum + (bS - lum) * satBoost) * boost), 0, 255);
              } else {
                const gamma = 0.88;
                dstD[p] = clamp(Math.round(Math.pow(rS / 255, gamma) * 252), 0, 255);
                dstD[p + 1] = clamp(Math.round(Math.pow(gS / 255, gamma) * 252), 0, 255);
                dstD[p + 2] = clamp(Math.round(Math.pow(bS / 255, gamma) * 255), 0, 255);
              }
            }
          }
        }
        cCtx.putImageData(imgD, 0, 0);
      } catch (_) {}
    }

    const croppedTex = new THREE.CanvasTexture(cropCanvas);
    croppedTex.colorSpace = THREE.SRGBColorSpace;
    croppedTex.generateMipmaps = true;
    croppedTex.minFilter = THREE.LinearMipmapLinearFilter;
    croppedTex.magFilter = THREE.LinearFilter;
    croppedTex.anisotropy = renderer ? Math.min(16, renderer.capabilities.getMaxAnisotropy()) : 16;

    // Downsample alpha silhouette onto GW x GH grid and run Chamfer interior distance transform
    const GW = 56;
    const GH = 68;
    const mask = new Uint8Array(GW * GH);
    const dist = new Float32Array(GW * GH);

    const cropPixels = pixels ? cCtx.getImageData(0, 0, cropW, cropH).data : null;
    for (let gy = 0; gy < GH; gy++) {
      const sy = Math.min(cropH - 1, Math.round((gy / (GH - 1)) * (cropH - 1)));
      for (let gx = 0; gx < GW; gx++) {
        const sx = Math.min(cropW - 1, Math.round((gx / (GW - 1)) * (cropW - 1)));
        const idx = gy * GW + gx;
        let inside = false;
        if (cropPixels) {
          inside = cropPixels[(sy * cropW + sx) * 4 + 3] > 65;
        } else {
          const nx = (gx / (GW - 1)) * 2 - 1;
          const ny = (gy / (GH - 1)) * 2 - 1;
          inside = nx * nx * 1.3 + ny * ny <= 0.92;
        }
        mask[idx] = inside ? 1 : 0;
        dist[idx] = inside ? 9999 : 0;
      }
    }

    // Two-pass Chamfer 3x3 Euclidean distance inside silhouette
    for (let gy = 1; gy < GH - 1; gy++) {
      for (let gx = 1; gx < GW - 1; gx++) {
        const i = gy * GW + gx;
        if (!mask[i]) continue;
        let d = dist[i];
        d = Math.min(d, dist[i - 1] + 1);
        d = Math.min(d, dist[i - GW] + 1);
        d = Math.min(d, dist[i - GW - 1] + 1.414);
        d = Math.min(d, dist[i - GW + 1] + 1.414);
        dist[i] = d;
      }
    }
    for (let gy = GH - 2; gy >= 1; gy--) {
      for (let gx = GW - 2; gx >= 1; gx--) {
        const i = gy * GW + gx;
        if (!mask[i]) continue;
        let d = dist[i];
        d = Math.min(d, dist[i + 1] + 1);
        d = Math.min(d, dist[i + GW] + 1);
        d = Math.min(d, dist[i + GW + 1] + 1.414);
        d = Math.min(d, dist[i + GW - 1] + 1.414);
        dist[i] = d;
      }
    }

    let maxDist = 1;
    for (let i = 0; i < dist.length; i++) {
      if (dist[i] < 9000 && dist[i] > maxDist) maxDist = dist[i];
    }

    // Smooth 3x3 pass so bulge curve has soft sculptural bevels
    const smooth = new Float32Array(GW * GH);
    for (let gy = 0; gy < GH; gy++) {
      for (let gx = 0; gx < GW; gx++) {
        let sum = 0;
        let cnt = 0;
        for (let oy = -1; oy <= 1; oy++) {
          const yy = gy + oy;
          if (yy < 0 || yy >= GH) continue;
          for (let ox = -1; ox <= 1; ox++) {
            const xx = gx + ox;
            if (xx < 0 || xx >= GW) continue;
            const v = dist[yy * GW + xx];
            sum += v > 9000 ? 0 : v / maxDist;
            cnt++;
          }
        }
        smooth[gy * GW + gx] = sum / Math.max(1, cnt);
      }
    }

    // Per-row horizontal center & half-width for seamless cylindrical 3D pedestal base bulge
    const rowMinX = new Int16Array(GH).fill(GW);
    const rowMaxX = new Int16Array(GH).fill(-1);
    for (let gy = 0; gy < GH; gy++) {
      for (let gx = 0; gx < GW; gx++) {
        if (mask[gy * GW + gx]) {
          if (gx < rowMinX[gy]) rowMinX[gy] = gx;
          if (gx > rowMaxX[gy]) rowMaxX[gy] = gx;
        }
      }
    }

    let worldH = RELIEF_HEIGHTS[type] || 1.1;
    let worldW = worldH * (cropW / cropH);
    const maxW = RELIEF_MAX_WIDTHS[type] || 0.88;
    if (worldW > maxW) {
      const s = maxW / worldW;
      worldW *= s;
      worldH *= s;
    }

    const applyBulgeToGeometry = (geo) => {
      const pos = geo.attributes.position;
      const bodyMaxZ = 0.17;
      const baseMaxZ = 0.24;
      for (let gy = 0; gy < GH; gy++) {
        const yFrac = gy / (GH - 1); // 0 top .. 1 bottom
        const rMin = rowMinX[gy];
        const rMax = rowMaxX[gy];
        const rMid = (rMin + rMax) * 0.5;
        const rHalf = Math.max(1, (rMax - rMin) * 0.5);

        for (let gx = 0; gx < GW; gx++) {
          const vIdx = gy * GW + gx;
          const dNorm = smooth[vIdx];
          let z = bodyMaxZ * Math.pow(Math.max(0, dNorm), 0.52);

          // Lower 18% smoothly transitions into a full cylindrical 3D base volume
          if (yFrac > 0.80 && rMax > rMin && gx >= rMin && gx <= rMax) {
            const blend = (yFrac - 0.80) / 0.20;
            const xNorm = clamp(Math.abs(gx - rMid) / rHalf, 0, 1);
            const cyl = baseMaxZ * Math.sqrt(Math.max(0, 1 - xNorm * xNorm));
            z = Math.max(z, cyl * blend + z * (1 - blend));
          }
          pos.setZ(vIdx, z);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      // Soften curvature normals so pre-shaded figurines keep gentle 3D rim highlights without harsh double-shadowing
      const normAttr = geo.attributes.normal;
      for (let i = 0; i < normAttr.count; i++) {
        const nx = normAttr.getX(i) * 0.28;
        const ny = normAttr.getY(i) * 0.28;
        const nz = normAttr.getZ(i) * 0.28 + 0.72;
        const len = Math.hypot(nx, ny, nz) || 1;
        normAttr.setXYZ(i, nx / len, ny / len, nz / len);
      }
      normAttr.needsUpdate = true;
      geo.translate(0, worldH * 0.5, 0);
    };

    const frontGeo = new THREE.PlaneGeometry(worldW, worldH, GW - 1, GH - 1);
    applyBulgeToGeometry(frontGeo);

    const backGeo = new THREE.PlaneGeometry(worldW, worldH, GW - 1, GH - 1);
    applyBulgeToGeometry(backGeo);
    backGeo.rotateY(Math.PI);

    const reliefMat = new THREE.MeshStandardMaterial({
      map: croppedTex,
      emissiveMap: croppedTex,
      emissive: 0xffffff,
      emissiveIntensity: isArtToyPack ? (isWhite || theme === "kerajaan" ? 0.44 : theme === "religisains" ? 0.48 : 0.56) : (isWhite ? 0.45 : 0.66),
      transparent: true,
      alphaTest: 0.36,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.08,
      side: THREE.FrontSide
    });
    const depthMat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: croppedTex,
      alphaTest: 0.38
    });

    const frontMesh = new THREE.Mesh(frontGeo, reliefMat);
    frontMesh.castShadow = true;
    frontMesh.receiveShadow = false;
    frontMesh.customDepthMaterial = depthMat;
    frontMesh.userData.ignoreRaycast = true;

    const backMesh = new THREE.Mesh(backGeo, reliefMat);
    backMesh.castShadow = false;
    backMesh.receiveShadow = false;
    backMesh.userData.ignoreRaycast = true;

    // Ground contact ambient-occlusion shadow & invisible cylinder collider
    const group = new THREE.Group();
    if (viewName === "top") {
      const topScale = Math.min(0.82, 0.82 * (type === "k" || type === "q" ? 1.0 : type === "p" ? 0.86 : 0.94));
      const topW = topScale;
      const topH = topScale * (cropH / cropW);
      const topGeo = new THREE.PlaneGeometry(topW, topH);
      topGeo.rotateX(-Math.PI / 2);
      const topMesh = new THREE.Mesh(
        topGeo,
        new THREE.MeshStandardMaterial({
          map: croppedTex,
          emissiveMap: croppedTex,
          emissive: 0xffffff,
          emissiveIntensity: isWhite ? 0.46 : 0.68,
          transparent: true,
          alphaTest: 0.36,
          roughness: 0.86,
          metalness: 0.0,
          envMapIntensity: 0.08
        })
      );
      topMesh.position.y = 0.028;
      topMesh.castShadow = true;
      topMesh.receiveShadow = true;
      topMesh.userData.ignoreRaycast = true;
      group.add(makeContactDisc(true), topMesh);
      reliefTemplateCache.set(cacheKey, group);
      return group;
    }

    const collider = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, worldH * 0.88, 12),
      getSharedResources().colliderMat
    );
    collider.position.y = worldH * 0.44;

    group.add(frontMesh, backMesh, makeContactDisc(false), collider);
    reliefTemplateCache.set(cacheKey, group);
    return group;
  }

  let reliefSyncTimer = 0;

  const RELIEF_VIEW_NAMES = [
    "front",
    "frontLeft",
    "left",
    "backLeft",
    "back",
    "backRight",
    "right",
    "frontRight",
    "top"
  ];

  function getViewImageUrl(pieceKey, viewName, theme = "fantasy") {
    if (theme === "naruto") {
      return `assets/pieces/naruto/heroes/sheets/${pieceKey}.png?v=3d68`;
    }
    if (CUSTOM_RELIEF_THEMES.has(theme)) {
      return `assets/pieces/${theme}/views/${pieceKey}_${viewName}.png?v=3d17`;
    }
    return `assets/pieces/views/${pieceKey}_${viewName}.png?v=3d17`;
  }

  function disposeReliefTheme(themeName) {
    if (!themeName) return;
    const prefix = `${themeName}:`;
    const res = sharedResources;
    const sharedSet = new Set();
    if (res) {
      Object.values(res).forEach((item) => {
        if (item) sharedSet.add(item);
      });
    }
    const disposedMats = new Set();
    const disposedGeos = new Set();
    const disposedTex = new Set();

    for (const [cacheKey, group] of reliefTemplateCache.entries()) {
      if (!cacheKey.startsWith(prefix)) continue;
      if (group && typeof group.traverse === "function") {
        group.traverse((obj) => {
          if (obj.geometry && !sharedSet.has(obj.geometry) && !disposedGeos.has(obj.geometry)) {
            obj.geometry.dispose();
            disposedGeos.add(obj.geometry);
          }
          const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
          if (obj.customDepthMaterial) mats.push(obj.customDepthMaterial);
          mats.forEach((mat) => {
            if (!mat || sharedSet.has(mat) || disposedMats.has(mat)) return;
            if (mat.map && !sharedSet.has(mat.map) && !disposedTex.has(mat.map)) {
              mat.map.dispose();
              disposedTex.add(mat.map);
            }
            if (mat.emissiveMap && !sharedSet.has(mat.emissiveMap) && !disposedTex.has(mat.emissiveMap)) {
              mat.emissiveMap.dispose();
              disposedTex.add(mat.emissiveMap);
            }
            mat.dispose();
            disposedMats.add(mat);
          });
        });
      }
      reliefTemplateCache.delete(cacheKey);
    }

    for (const startKey of Array.from(reliefLoadStarted)) {
      if (startKey.startsWith(prefix)) {
        reliefLoadStarted.delete(startKey);
      }
    }
  }

  function touchReliefThemeLru(reliefTheme) {
    if (!reliefTheme) return;
    const idx = reliefThemeLru.indexOf(reliefTheme);
    if (idx >= 0) reliefThemeLru.splice(idx, 1);
    reliefThemeLru.push(reliefTheme);

    while (reliefThemeLru.length > MAX_RELIEF_THEMES) {
      const oldest = reliefThemeLru[0];
      if (lastSyncSnapshot && lastSyncSnapshot.theme === oldest) break;
      reliefThemeLru.shift();
      disposeReliefTheme(oldest);
    }
  }

  function preloadAllReliefModels(theme = "fantasy") {
    const reliefTheme = CUSTOM_RELIEF_THEMES.has(theme) ? theme : "fantasy";
    touchReliefThemeLru(reliefTheme);
    const triggerSync = () => {
      modelRevision++;
      clearTimeout(reliefSyncTimer);
      reliefSyncTimer = setTimeout(() => {
        if (lastSyncSnapshot) syncBoard(lastSyncSnapshot);
      }, 25);
    };

    if (reliefTheme === "naruto" && window.NarutoRoster && Array.isArray(window.NarutoRoster.HEROES)) {
      window.NarutoRoster.HEROES.forEach((hero) => {
        const heroId = hero.id;
        const sheetStartKey = `${reliefTheme}:sheet_${heroId}`;
        if (reliefLoadStarted.has(sheetStartKey)) return;
        reliefLoadStarted.add(sheetStartKey);

        const img = new Image();
        img.onload = () => {
          if (!initialized || !reliefLoadStarted.has(sheetStartKey)) return;
          const nw = img.naturalWidth || 576;
          const nh = img.naturalHeight || 1584;
          const cellW = Math.floor(nw / 3);
          const cellH = Math.floor(nh / 3);
          RELIEF_VIEW_NAMES.forEach((viewName, idx) => {
            const col = idx % 3;
            const row = Math.floor(idx / 3);
            const cacheKey = `${reliefTheme}:${heroId}_${viewName}`;
            buildPhotoReliefFromImage(img, cacheKey, heroId, viewName, reliefTheme, {
              sx: col * cellW,
              sy: row * cellH,
              sw: cellW,
              sh: cellH
            });
          });
          triggerSync();
        };
        img.onerror = () => {
          // Fallback to front hero portrait so hero never renders as a blank disc
          const fbImg = new Image();
          fbImg.onload = () => {
            if (!initialized || !reliefLoadStarted.has(sheetStartKey)) return;
            buildPhotoReliefFromImage(fbImg, `${reliefTheme}:${heroId}_front`, heroId, "front", reliefTheme);
            triggerSync();
          };
          fbImg.onerror = () => {
            reliefLoadStarted.delete(sheetStartKey);
          };
          fbImg.src = `assets/pieces/naruto/heroes/${heroId}.png?v=3d68`;
        };
        img.src = getViewImageUrl(heroId, "front", reliefTheme);
      });
      return;
    }

    RELIEF_VIEW_NAMES.forEach((viewName) => {
      PIECE_KEYS.forEach((pieceKey) => {
        const cacheKey = `${reliefTheme}:${pieceKey}_${viewName}`;
        if (reliefLoadStarted.has(cacheKey)) return;
        reliefLoadStarted.add(cacheKey);
        const img = new Image();
        img.onload = () => {
          if (!initialized || !reliefLoadStarted.has(cacheKey)) return;
          buildPhotoReliefFromImage(img, cacheKey, pieceKey, viewName, reliefTheme);
          triggerSync();
        };
        img.onerror = () => {
          reliefLoadStarted.delete(cacheKey);
        };
        img.src = getViewImageUrl(pieceKey, viewName, reliefTheme);
      });
    });
  }

  function preloadAllGlbModels() {
    preloadAllReliefModels();
    fetch("assets/models/manifest.json", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.models)) {
          const avail = new Set(data.models);
          PIECE_KEYS.forEach((key) => {
            if (avail.has(`${key}.glb`)) {
              loadGlbTemplate(key);
            } else {
              glbTemplateCache.set(key, null);
            }
          });
          return;
        }
        PIECE_KEYS.forEach(loadGlbTemplate);
      })
      .catch(() => {
        PIECE_KEYS.forEach(loadGlbTemplate);
      });
  }

  // ---------- Classic 3D Procedural Staunton Geometry ----------
  function buildClassicStauntonTemplate(key) {
    if (classicTemplateCache.has(key)) return classicTemplateCache.get(key);

    const isWhite = key[0] === "w";
    const type = key[1].toLowerCase();

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: isWhite ? 0xf3ead8 : 0x222632,
      roughness: isWhite ? 0.24 : 0.20,
      metalness: isWhite ? 0.04 : 0.14,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xd9b35b : 0x8b6ce6,
      roughness: 0.28,
      metalness: 0.72
    });

    const group = new THREE.Group();

    const addLathe = (points, segs = 28) => {
      const vecs = points.map(([x, y]) => new THREE.Vector2(x, y));
      const geo = new THREE.LatheGeometry(vecs, segs);
      const mesh = new THREE.Mesh(geo, bodyMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };

    if (type === "p") {
      addLathe([
        [0.0, 0.0], [0.30, 0.0], [0.30, 0.07], [0.24, 0.12],
        [0.19, 0.17], [0.14, 0.36], [0.11, 0.48], [0.16, 0.52],
        [0.10, 0.55], [0.145, 0.65], [0.11, 0.74], [0.0, 0.78]
      ]);
    } else if (type === "r") {
      addLathe([
        [0.0, 0.0], [0.34, 0.0], [0.34, 0.08], [0.28, 0.14],
        [0.24, 0.20], [0.19, 0.60], [0.25, 0.70], [0.27, 0.84],
        [0.18, 0.84], [0.18, 0.76], [0.0, 0.76]
      ]);
      const merlonGeo = new THREE.BoxGeometry(0.11, 0.11, 0.09);
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const m = new THREE.Mesh(merlonGeo, bodyMat);
        m.position.set(Math.sin(angle) * 0.215, 0.895, Math.cos(angle) * 0.215);
        m.rotation.y = angle;
        m.castShadow = true;
        group.add(m);
      }
    } else if (type === "b") {
      addLathe([
        [0.0, 0.0], [0.33, 0.0], [0.33, 0.08], [0.26, 0.14],
        [0.21, 0.20], [0.14, 0.58], [0.20, 0.64], [0.15, 0.69],
        [0.19, 0.82], [0.14, 0.96], [0.05, 1.03], [0.0, 1.05]
      ]);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), trimMat);
      orb.position.y = 1.08;
      orb.castShadow = true;
      group.add(orb);
    } else if (type === "n") {
      // Turned pedestal base + sculpted 3D Knight silhouette facing +Z locally
      addLathe([
        [0.0, 0.0], [0.34, 0.0], [0.34, 0.08], [0.27, 0.15],
        [0.24, 0.23], [0.0, 0.23]
      ]);
      const shape = new THREE.Shape();
      shape.moveTo(-0.18, 0.22);
      shape.lineTo(-0.20, 0.45);
      shape.quadraticCurveTo(-0.24, 0.72, -0.06, 0.94);
      shape.lineTo(-0.02, 1.04); // ear
      shape.lineTo(0.05, 0.95);
      shape.lineTo(0.25, 0.82);  // muzzle
      shape.lineTo(0.21, 0.69);
      shape.quadraticCurveTo(0.08, 0.66, 0.10, 0.54);
      shape.quadraticCurveTo(0.18, 0.40, 0.17, 0.22);
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.035,
        bevelSegments: 3
      });
      extrudeGeo.center();
      const head = new THREE.Mesh(extrudeGeo, bodyMat);
      // Orient extruded X-plane silhouette so horse muzzle (+X) points to +Z locally
      head.rotation.y = -Math.PI / 2;
      head.position.set(0, 0.62, 0.02);
      head.castShadow = true;
      head.receiveShadow = true;
      group.add(head);
    } else if (type === "q") {
      addLathe([
        [0.0, 0.0], [0.36, 0.0], [0.36, 0.09], [0.29, 0.16],
        [0.23, 0.24], [0.15, 0.72], [0.22, 0.80], [0.16, 0.85],
        [0.24, 1.05], [0.16, 1.12], [0.06, 1.16], [0.0, 1.18]
      ]);
      const spikeGeo = new THREE.ConeGeometry(0.042, 0.13, 10);
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const s = new THREE.Mesh(spikeGeo, trimMat);
        s.position.set(Math.sin(angle) * 0.20, 1.11, Math.cos(angle) * 0.20);
        s.rotation.x = Math.cos(angle) * 0.22;
        s.rotation.z = -Math.sin(angle) * 0.22;
        s.castShadow = true;
        group.add(s);
      }
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), trimMat);
      orb.position.y = 1.24;
      orb.castShadow = true;
      group.add(orb);
    } else {
      // King
      addLathe([
        [0.0, 0.0], [0.38, 0.0], [0.38, 0.10], [0.30, 0.17],
        [0.25, 0.26], [0.16, 0.80], [0.24, 0.88], [0.17, 0.94],
        [0.24, 1.12], [0.21, 1.18], [0.0, 1.20]
      ]);
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.23, 0.065), trimMat);
      vBar.position.y = 1.31;
      vBar.castShadow = true;
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.065), trimMat);
      hBar.position.y = 1.34;
      hBar.castShadow = true;
      group.add(vBar, hBar);
    }

    classicTemplateCache.set(key, group);
    return group;
  }

  function buildFantasyMultiViewRelief3D(key, theme = "fantasy") {
    const reliefTheme = CUSTOM_RELIEF_THEMES.has(theme) ? theme : "fantasy";
    preloadAllReliefModels(reliefTheme);
    const wrap = new THREE.Group();
    const viewChildren = {};
    let anyLoaded = false;

    RELIEF_VIEW_NAMES.forEach((v) => {
      const tpl = reliefTemplateCache.get(`${reliefTheme}:${key}_${v}`);
      if (tpl) {
        const clone = tpl.clone(true);
        clone.visible = v === "front";
        wrap.add(clone);
        viewChildren[v] = clone;
        anyLoaded = true;
      }
    });

    if (!anyLoaded) {
      const res = getSharedResources();
      const { isWhite } = getPieceMeta(key, reliefTheme);
      const ring = new THREE.Mesh(
        res.fallbackRingGeo,
        isWhite ? res.fallbackMatW : res.fallbackMatB
      );
      ring.position.y = 0.07;
      wrap.add(ring);
    }

    return { visual: wrap, viewChildren, isMultiView: anyLoaded };
  }

  function buildFantasySculpted3D(key, theme = "sculpted") {
    if (window.ChessPieces3D && window.ChessPieces3D.createPiece) {
      return window.ChessPieces3D.createPiece(THREE, key, theme);
    }
    return buildClassicStauntonTemplate(key).clone(true);
  }

  function instantiatePieceVisual(key, theme) {
    if (theme === "classic") {
      return {
        visual: buildClassicStauntonTemplate(key).clone(true),
        isGlb: false,
        isMultiView: false,
        viewChildren: null,
        kind: "classic"
      };
    }

    if (theme === "sculpted") {
      return {
        visual: buildFantasySculpted3D(key, theme),
        isGlb: false,
        isMultiView: false,
        viewChildren: null,
        kind: "sculpted3d"
      };
    }

    if (!CUSTOM_RELIEF_THEMES.has(theme)) {
      const glbTpl = glbTemplateCache.get(key);
      if (glbTpl) {
        return {
          visual: glbTpl.clone(true),
          isGlb: true,
          isMultiView: false,
          viewChildren: null,
          kind: "glb"
        };
      }
    }

    const mv = buildFantasyMultiViewRelief3D(key, theme);
    return {
      visual: mv.visual,
      isGlb: false,
      isMultiView: mv.isMultiView,
      viewChildren: mv.viewChildren,
      kind: "multiview3d"
    };
  }

  // ---------- Particles & Special Moment VFX ----------
  function acquirePooledSphereParticle(colorHex) {
    if (particlePool.length > 0) {
      const reused = particlePool.pop();
      reused.material.color.setHex(colorHex);
      reused.material.opacity = 0.95;
      return reused;
    }
    const { vfxSphereGeo } = getSharedResources();
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95
    });
    return new THREE.Mesh(vfxSphereGeo, mat);
  }

  function releaseBurstParticle(p) {
    if (!p || !p.mesh) return;
    fxGroup.remove(p.mesh);
    if (!p.isRing && particlePool.length < PARTICLE_POOL_SIZE) {
      particlePool.push(p.mesh);
      return;
    }
    if (p.disposeGeo && p.mesh.geometry) p.mesh.geometry.dispose();
    if (p.mesh.material) p.mesh.material.dispose();
  }

  function spawnBurstParticles(x, y, z, colorHex, count = 14, speed = 2.1, gravity = 4.2, size = 0.048) {
    if (count <= 0) return;
    const roomLeft = Math.max(0, PARTICLE_POOL_SIZE - activeParticles.length);
    const spawnCount = Math.min(count, roomLeft);
    if (spawnCount <= 0) return;

    for (let i = 0; i < spawnCount; i++) {
      const p = acquirePooledSphereParticle(colorHex);
      p.scale.setScalar(size / 0.06);
      p.position.set(x, y, z);
      fxGroup.add(p);

      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      activeParticles.push({
        mesh: p,
        vx: Math.cos(angle) * spd,
        vy: (0.45 + Math.random() * 0.85) * speed * 0.85,
        vz: Math.sin(angle) * spd,
        gravity,
        age: 0,
        life: 0.45 + Math.random() * 0.35
      });
    }
  }

  function spawnShockwaveRing(x, z, colorHex, maxScale = 1.6, duration = 0.48) {
    const geo = new THREE.RingGeometry(0.18, 0.28, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.02, z);
    fxGroup.add(ring);

    activeParticles.push({
      mesh: ring,
      isRing: true,
      maxScale,
      age: 0,
      life: duration,
      disposeGeo: true
    });
  }

  function spawnCaptureKnockback(piece, atSq, theme, delay = 0.16, capturedHeroId = null) {
    if (!piece || typeof piece.type !== "string" || !piece.color) return;
    const baseKey = `${piece.color}${piece.type.toUpperCase()}`;
    const assetKey =
      theme === "naruto" && capturedHeroId
        ? capturedHeroId
        : theme === "naruto" && window.NarutoRoster
        ? window.NarutoRoster.getHeroIdForPiece(atSq, baseKey, null)
        : baseKey;
    const built = instantiatePieceVisual(assetKey, theme);
    const pos = squareToWorld(atSq);
    const pRoot = new THREE.Group();
    pRoot.position.set(pos.x, 0, pos.z);
    const facing = new THREE.Group();
    facing.rotation.y = piece.color === "w" ? Math.PI : 0;
    facing.add(built.visual);
    pRoot.add(facing);
    fxGroup.add(pRoot);

    const dirZ = piece.color === "w" ? 1 : -1;
    phantomGroups.push({
      group: pRoot,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 3.1,
      vz: dirZ * 3.0,
      rotSpdX: dirZ * 6.5,
      rotSpdZ: (Math.random() - 0.5) * 5.0,
      delay,
      age: 0,
      life: 0.42
    });
  }

  let jutsuGeoShared = null;
  function getJutsuSharedGeos() {
    if (!jutsuGeoShared) {
      jutsuGeoShared = {
        core: new THREE.SphereGeometry(0.14, 16, 12),
        shell: new THREE.SphereGeometry(0.21, 16, 12),
        ring: new THREE.TorusGeometry(0.26, 0.022, 8, 28),
        wideRing: new THREE.TorusGeometry(0.46, 0.024, 8, 36),
        floorRing: new THREE.RingGeometry(0.36, 0.44, 32),
        floorDisc: new THREE.RingGeometry(0.18, 0.24, 16),
        boltRod: new THREE.BoxGeometry(0.026, 0.30, 0.026),
        blade: new THREE.OctahedronGeometry(0.095, 0),
        kunaiBody: new THREE.ConeGeometry(0.045, 0.24, 4),
        shard: new THREE.ConeGeometry(0.068, 0.38, 5),
        tallFlame: new THREE.ConeGeometry(0.11, 0.62, 6),
        cyclone: new THREE.CylinderGeometry(0.48, 0.22, 0.96, 14, 1, true),
        auraShell: new THREE.CylinderGeometry(0.42, 0.34, 1.08, 12, 1, true),
        petal: new THREE.BoxGeometry(0.11, 0.015, 0.075),
        crystal: new THREE.DodecahedronGeometry(0.088, 0),
        ribArc: new THREE.TorusGeometry(0.46, 0.036, 8, 18, Math.PI * 1.15),
        shadowBar: new THREE.BoxGeometry(0.07, 0.025, 0.56),
        rodBlack: new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6)
      };
    }
    return jutsuGeoShared;
  }

  function buildJaggedBolt(geos, mainMat, coreMat, lenScale = 1) {
    const bolt = new THREE.Group();
    const s1 = new THREE.Mesh(geos.boltRod, coreMat);
    s1.position.set(0, 0.13 * lenScale, 0);
    s1.rotation.z = 0.36;
    const s2 = new THREE.Mesh(geos.boltRod, mainMat);
    s2.position.set(-0.07 * lenScale, 0.34 * lenScale, 0.02);
    s2.rotation.z = -0.52;
    s2.scale.set(0.85, 0.9, 0.85);
    const s3 = new THREE.Mesh(geos.shard, mainMat);
    s3.position.set(0.03 * lenScale, 0.55 * lenScale, 0);
    s3.rotation.z = 0.28;
    s3.scale.set(0.45, 0.72, 0.45);
    bolt.add(s1, s2, s3);
    return bolt;
  }

  function createHeroJutsuOrb(heroCfg, isWhiteFallback = true, typeFallback = "p") {
    const geos = getJutsuSharedGeos();
    const heroId = heroCfg ? heroCfg.id : "";
    const jutsuType = (heroCfg && heroCfg.jutsuType) || (isWhiteFallback ? "rasengan" : "lightning");
    const coreHex = heroCfg ? heroCfg.coreHex : (isWhiteFallback ? 0xe0f2fe : 0xfda4af);
    const mainHex = heroCfg ? heroCfg.mainHex : (isWhiteFallback ? 0x38bdf8 : 0xa855f7);
    const ringHex = heroCfg ? heroCfg.ringHex : (isWhiteFallback ? 0x7dd3fc : 0xc084fc);
    const heroScale = heroCfg && heroCfg.scale
      ? heroCfg.scale
      : (typeFallback === "k" ? 1.22 : typeFallback === "q" ? 1.15 : 0.98);

    const mkMat = (color, opacity = 0.92, wire = false, doubleSide = false) =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        wireframe: wire,
        depthWrite: opacity >= 0.85,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide
      });

    const grp = new THREE.Group();
    const isWhiteHero = heroCfg ? heroCfg.pieceKey[0] === "w" : isWhiteFallback;
    const fwdSign = isWhiteHero ? -1 : 1;
    const coreMat = mkMat(coreHex, 0.96, false, true);
    const mainMat = mkMat(mainHex, 0.88, false, true);
    const ringMat = mkMat(ringHex, 0.84, false, true);
    const obsidianMat = mkMat(0x0b0b12, 0.96, false, true);

    const animParts = {
      spinFast: [],
      spinSlow: [],
      risePulse: [],
      flicker: [],
      orbiters: new THREE.Group(),
      flapL: null,
      flapR: null
    };
    grp.add(animParts.orbiters);

    let anchorMode = "hand"; // "hand" | "body" | "floor"

    if (jutsuType === "rasengan") {
      // Genuine Rasengan (Naruto / Jiraiya only!)
      anchorMode = "hand";
      const core = new THREE.Mesh(geos.core, coreMat);
      const shell = new THREE.Mesh(geos.shell, mkMat(mainHex, 0.45, false, true));
      const r1 = new THREE.Mesh(geos.ring, mainMat);
      r1.rotation.set(Math.PI / 2.2, 0.3, 0);
      const r2 = new THREE.Mesh(geos.ring, ringMat);
      r2.rotation.set(-0.5, Math.PI / 2.4, 0.4);
      grp.add(core, shell, r1, r2);
      animParts.spinFast.push(r1, r2);
      for (let i = 0; i < (heroId === "jiraiya" ? 6 : 4); i++) {
        const blade = new THREE.Mesh(geos.blade, ringMat);
        const a = (i / (heroId === "jiraiya" ? 6 : 4)) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28);
        blade.scale.set(1.2, 0.4, 0.8);
        animParts.orbiters.add(blade);
      }
      animParts.spinFast.push(animParts.orbiters);
    } else if (jutsuType === "lightning") {
      // Chidori / Raikiri: NO orb rings! Jagged 3D thunderbolts snapping off the palm!
      anchorMode = "hand";
      const sparkCore = new THREE.Mesh(geos.blade, coreMat);
      sparkCore.scale.setScalar(0.95);
      grp.add(sparkCore);
      for (let i = 0; i < 8; i++) {
        const bolt = buildJaggedBolt(geos, i % 2 === 0 ? mainMat : ringMat, coreMat, 0.72 + (i % 3) * 0.18);
        const a = (i / 8) * Math.PI * 2;
        bolt.rotation.y = a;
        bolt.rotation.x = ((i % 3) - 1) * 0.75 + 0.35;
        bolt.rotation.z = Math.cos(a * 2) * 0.9;
        animParts.orbiters.add(bolt);
        animParts.flicker.push(bolt);
      }
      animParts.spinFast.push(sparkCore);
    } else if (jutsuType === "gates") {
      // Eight Gates Aura (Rock Lee green tornado / Might Guy 8th Gate Crimson Dragon Vapor!)
      anchorMode = "body";
      const isNightGuy = heroId === "mightguy";
      const floorAura = new THREE.Mesh(geos.floorRing, mkMat(isNightGuy ? 0xdc2626 : mainHex, 0.9, false, true));
      floorAura.rotation.x = -Math.PI / 2;
      floorAura.position.y = 0.035;
      floorAura.scale.setScalar(isNightGuy ? 1.55 : 1.32);
      grp.add(floorAura);

      const cyclone = new THREE.Mesh(geos.cyclone, mkMat(mainHex, isNightGuy ? 0.42 : 0.38, true, true));
      cyclone.position.y = 0.62;
      cyclone.scale.set(isNightGuy ? 1.32 : 1.1, isNightGuy ? 1.25 : 1.0, isNightGuy ? 1.32 : 1.1);
      grp.add(cyclone);
      animParts.spinFast.push(cyclone);

      const flameCount = isNightGuy ? 10 : 8;
      for (let i = 0; i < flameCount; i++) {
        const pillar = new THREE.Mesh(geos.tallFlame, i % 2 === 0 ? mainMat : ringMat);
        const a = (i / flameCount) * Math.PI * 2;
        const rad = isNightGuy ? 0.44 : 0.38;
        pillar.position.set(Math.cos(a) * rad, 0.46 + (i % 2) * 0.14, Math.sin(a) * rad);
        pillar.scale.set(1.0, isNightGuy ? 1.55 : 1.22, 1.0);
        animParts.orbiters.add(pillar);
        animParts.risePulse.push(pillar);
      }
      if (isNightGuy) {
        // 8th Gate Crimson Dragon Jaw/Horn Arc surging upward around Guy
        const dragonArc = new THREE.Mesh(geos.ribArc, mkMat(0xfef2f2, 0.85, false, true));
        dragonArc.position.set(0, 1.18, 0);
        dragonArc.rotation.y = Math.PI / 4;
        dragonArc.scale.setScalar(1.15);
        grp.add(dragonArc);
        animParts.spinSlow.push(dragonArc);
      }
      animParts.spinSlow.push(animParts.orbiters);
    } else if (jutsuType === "amaterasu") {
      // Itachi Amaterasu: Rising Pitch-Black Jagged Hellfire Spires rimmed with Crimson glow!
      anchorMode = "body";
      const scorchRing = new THREE.Mesh(geos.floorRing, mkMat(0xdc2626, 0.88, false, true));
      scorchRing.rotation.x = -Math.PI / 2;
      scorchRing.position.y = 0.032;
      scorchRing.scale.setScalar(1.36);
      grp.add(scorchRing);
      for (let i = 0; i < 10; i++) {
        const isBlack = i % 2 === 0;
        const fMesh = new THREE.Mesh(geos.tallFlame, isBlack ? obsidianMat : mainMat);
        const a = (i / 10) * Math.PI * 2;
        const rad = isBlack ? 0.34 : 0.42;
        fMesh.position.set(Math.cos(a) * rad, 0.42 + (i % 3) * 0.1, Math.sin(a) * rad);
        fMesh.rotation.z = -Math.cos(a) * 0.18;
        fMesh.rotation.x = Math.sin(a) * 0.18;
        fMesh.scale.set(isBlack ? 1.15 : 0.9, isBlack ? 1.45 : 1.15, isBlack ? 1.15 : 0.9);
        animParts.orbiters.add(fMesh);
        animParts.risePulse.push(fMesh);
      }
      animParts.spinSlow.push(animParts.orbiters);
    } else if (jutsuType === "susanoo") {
      // Madara Susanoo: Towering Violet Spectral Samurai Ribcage + Horns + Twin Susanoo Blades!
      anchorMode = "body";
      for (let i = 0; i < 4; i++) {
        const rib = new THREE.Mesh(geos.ribArc, i % 2 === 0 ? mainMat : ringMat);
        rib.position.y = 0.34 + i * 0.24;
        rib.rotation.x = Math.PI / 2 - 0.18;
        rib.rotation.z = i % 2 === 0 ? 0.2 : -0.2;
        rib.scale.setScalar(1.0 + i * 0.08);
        grp.add(rib);
      }
      const swordL = new THREE.Mesh(geos.tallFlame, ringMat);
      swordL.position.set(-0.56, 0.85, -0.1);
      swordL.rotation.z = -0.35;
      swordL.scale.set(1.2, 2.0, 0.45);
      const swordR = new THREE.Mesh(geos.tallFlame, ringMat);
      swordR.position.set(0.56, 0.85, -0.1);
      swordR.rotation.z = 0.35;
      swordR.scale.set(1.2, 2.0, 0.45);
      const hornCrown = new THREE.Mesh(geos.floorRing, coreMat);
      hornCrown.rotation.x = Math.PI / 2;
      hornCrown.position.y = 1.42;
      hornCrown.scale.setScalar(0.8);
      grp.add(swordL, swordR, hornCrown);
      animParts.risePulse.push(swordL, swordR);
    } else if (jutsuType === "kamui") {
      // Obito Kamui: Vertical Space-Time Dimensional Spiral Vortex!
      anchorMode = "body";
      const blackHole = new THREE.Mesh(geos.floorDisc, obsidianMat);
      blackHole.position.set(0, 0.72, fwdSign * 0.22);
      blackHole.scale.setScalar(0.95);
      const spiral1 = new THREE.Mesh(geos.ribArc, mainMat);
      spiral1.position.set(0, 0.72, fwdSign * 0.24);
      spiral1.scale.setScalar(0.95);
      const spiral2 = new THREE.Mesh(geos.ribArc, ringMat);
      spiral2.position.set(0, 0.72, fwdSign * 0.24);
      spiral2.rotation.z = Math.PI;
      spiral2.scale.setScalar(0.65);
      grp.add(blackHole, spiral1, spiral2);
      animParts.spinFast.push(spiral1, spiral2);
    } else if (jutsuType === "gravity") {
      // Pain Shinra Tensei / Kabuto Sage Rage: Levitating Chakra Rods & Orbiting Chibaku Boulders + Shock Dome!
      anchorMode = "body";
      const shockWave = new THREE.Mesh(geos.floorRing, mainMat);
      shockWave.rotation.x = -Math.PI / 2;
      shockWave.position.y = 0.04;
      shockWave.scale.setScalar(1.45);
      grp.add(shockWave);
      for (let i = 0; i < 6; i++) {
        const rock = new THREE.Mesh(geos.crystal, i % 2 === 0 ? ringMat : obsidianMat);
        const a = (i / 6) * Math.PI * 2;
        rock.position.set(Math.cos(a) * 0.52, 0.55 + Math.sin(i * 1.4) * 0.25, Math.sin(a) * 0.52);
        rock.scale.setScalar(1.15);
        animParts.orbiters.add(rock);
      }
      for (let i = 0; i < 5; i++) {
        const rod = new THREE.Mesh(geos.rodBlack, obsidianMat);
        const a = (i / 5) * Math.PI * 2;
        rod.position.set(Math.cos(a) * 0.34, 0.92, Math.sin(a) * 0.34);
        rod.rotation.z = Math.cos(a) * 0.45;
        rod.rotation.x = Math.sin(a) * 0.45;
        animParts.orbiters.add(rod);
      }
      animParts.spinSlow.push(animParts.orbiters);
      animParts.risePulse.push(shockWave);
    } else if (jutsuType === "byakugan") {
      if (heroId === "hinata") {
        // Hinata Twin Lion Fists: Two blazing Lion Chakra Fists on left & right hands!
        anchorMode = "body";
        for (const side of [-1, 1]) {
          const fist = new THREE.Group();
          fist.position.set(side * 0.36, 0.58, -0.22);
          const head = new THREE.Mesh(geos.crystal, mainMat);
          head.scale.set(1.3, 1.1, 1.65);
          const mane = new THREE.Mesh(geos.shard, ringMat);
          mane.rotation.x = -Math.PI / 2;
          mane.position.z = 0.08;
          mane.scale.set(1.35, 1.1, 1.35);
          fist.add(head, mane);
          grp.add(fist);
          animParts.flicker.push(fist);
        }
      } else {
        // Neji 8 Trigrams 64 Palms / Kaiten Bagua Magic Floor Circle!
        anchorMode = "floor";
        const outerBagua = new THREE.Mesh(geos.floorRing, mainMat);
        outerBagua.rotation.x = -Math.PI / 2;
        outerBagua.scale.setScalar(1.55);
        const innerBagua = new THREE.Mesh(geos.floorDisc, coreMat);
        innerBagua.rotation.x = -Math.PI / 2;
        innerBagua.scale.setScalar(1.55);
        grp.add(outerBagua, innerBagua);
        for (let i = 0; i < 8; i++) {
          const pillar = new THREE.Mesh(geos.boltRod, ringMat);
          const a = (i / 8) * Math.PI * 2;
          pillar.position.set(Math.cos(a) * 0.55, 0.25, Math.sin(a) * 0.55);
          animParts.orbiters.add(pillar);
        }
        animParts.spinFast.push(animParts.orbiters);
      }
    } else if (jutsuType === "shadow") {
      // Shikamaru Kage Mane / Orochimaru Shadow Snakes: Jagged black ground shadows!
      anchorMode = "floor";
      for (let i = 0; i < 5; i++) {
        const tendril = new THREE.Mesh(geos.shadowBar, i === 2 ? mainMat : obsidianMat);
        const spread = (i - 2) * 0.28;
        tendril.position.set(Math.sin(spread) * 0.35, 0.01, fwdSign * 0.34);
        tendril.rotation.y = (fwdSign > 0 ? Math.PI : 0) + spread;
        tendril.scale.set(1.1, 1.0, 1.15);
        animParts.orbiters.add(tendril);
        animParts.risePulse.push(tendril);
      }
    } else if (jutsuType === "blades") {
      anchorMode = "body";
      if (heroId === "konan") {
        // Konan Origami Paper Angel Wings!
        const wL = new THREE.Group();
        const wR = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const fL = new THREE.Mesh(geos.tallFlame, coreMat);
          fL.position.set(-0.22 - i * 0.14, 0.72 + (3 - i) * 0.1, 0.16);
          fL.rotation.z = 0.7 + i * 0.18;
          fL.scale.set(0.95, 1.25 - i * 0.12, 0.12);
          wL.add(fL);
          const fR = new THREE.Mesh(geos.tallFlame, coreMat);
          fR.position.set(0.22 + i * 0.14, 0.72 + (3 - i) * 0.1, 0.16);
          fR.rotation.z = -0.7 - i * 0.18;
          fR.scale.set(0.95, 1.25 - i * 0.12, 0.12);
          wR.add(fR);
        }
        grp.add(wL, wR);
        animParts.flapL = wL;
        animParts.flapR = wR;
      } else {
        // Minato Flying Raijin Kunai / Kimimaro Bone Spears / Tenten Scroll Blades
        const count = heroId === "kimimaro" ? 8 : 6;
        for (let i = 0; i < count; i++) {
          const kMesh = new THREE.Mesh(heroId === "kimimaro" ? geos.tallFlame : geos.kunaiBody, i % 2 === 0 ? mainMat : ringMat);
          const a = (i / count) * Math.PI * 2;
          kMesh.position.set(Math.cos(a) * 0.44, 0.68, Math.sin(a) * 0.44);
          kMesh.rotation.y = -a;
          kMesh.rotation.z = heroId === "kimimaro" ? -0.35 : Math.PI / 2;
          kMesh.scale.setScalar(heroId === "kimimaro" ? 0.9 : 1.15);
          animParts.orbiters.add(kMesh);
        }
        animParts.spinFast.push(animParts.orbiters);
      }
    } else if (jutsuType === "blossom") {
      // Sakura / Ino / Tsunade: Swirling 5-petal Cherry Blossom Tornado around hero!
      anchorMode = "body";
      for (let i = 0; i < 12; i++) {
        const ptl = new THREE.Mesh(geos.petal, i % 2 === 0 ? mainMat : ringMat);
        const a = (i / 12) * Math.PI * 2;
        const rad = 0.36 + (i % 3) * 0.08;
        ptl.position.set(Math.cos(a) * rad, 0.32 + (i % 4) * 0.22, Math.sin(a) * rad);
        ptl.rotation.set(a * 0.6, a, 0.4);
        animParts.orbiters.add(ptl);
        animParts.risePulse.push(ptl);
      }
      animParts.spinSlow.push(animParts.orbiters);
    } else if (jutsuType === "sand" || jutsuType === "water") {
      // Gaara Sand Waves / Sasori Iron Sand / Kisame & Suigetsu Water Shark Waves!
      anchorMode = "body";
      const waveCount = 6;
      for (let i = 0; i < waveCount; i++) {
        const wArc = new THREE.Mesh(geos.tallFlame, i % 2 === 0 ? mainMat : ringMat);
        const a = (i / waveCount) * Math.PI * 2;
        wArc.position.set(Math.cos(a) * 0.44, 0.48, Math.sin(a) * 0.44);
        wArc.rotation.z = Math.cos(a) * 0.42;
        wArc.rotation.x = Math.sin(a) * 0.42;
        wArc.scale.set(1.35, 1.3, 0.75);
        animParts.orbiters.add(wArc);
      }
      const waveRing = new THREE.Mesh(geos.wideRing, mkMat(mainHex, 0.55, false, true));
      waveRing.rotation.x = Math.PI / 2;
      waveRing.position.y = 0.36;
      grp.add(waveRing);
      animParts.spinFast.push(animParts.orbiters);
    } else if (jutsuType === "blood") {
      // Hidan Jashin Circle + Crimson Scythe / Kakuzu Masked Tentacles!
      anchorMode = heroId === "hidan" ? "floor" : "body";
      if (heroId === "hidan") {
        const jCircle = new THREE.Mesh(geos.floorRing, mainMat);
        jCircle.rotation.x = -Math.PI / 2;
        jCircle.scale.setScalar(1.45);
        const scythe = new THREE.Mesh(geos.ribArc, ringMat);
        scythe.position.set(0.38, 0.92, 0);
        scythe.rotation.y = Math.PI / 2;
        scythe.scale.setScalar(0.8);
        grp.add(jCircle, scythe);
        animParts.spinSlow.push(scythe);
      } else {
        for (let i = 0; i < 4; i++) {
          const mask = new THREE.Mesh(geos.crystal, i % 2 === 0 ? mainMat : ringMat);
          const a = (i / 4) * Math.PI * 2;
          mask.position.set(Math.cos(a) * 0.42, 0.78 + (i % 2) * 0.2, Math.sin(a) * 0.42);
          animParts.orbiters.add(mask);
        }
        animParts.spinSlow.push(animParts.orbiters);
      }
    } else if (jutsuType === "explosion") {
      // Deidara C3 Clay Bomb / Jugo Curse Mark Pistons
      anchorMode = "hand";
      const clayBomb = new THREE.Mesh(geos.crystal, coreMat);
      clayBomb.scale.set(1.2, 0.9, 1.4);
      const fuse = new THREE.Mesh(geos.shard, mainMat);
      fuse.position.y = 0.16;
      fuse.scale.setScalar(0.7);
      grp.add(clayBomb, fuse);
      animParts.flicker.push(clayBomb);
      animParts.risePulse.push(fuse);
    } else {
      // fang (Kiba & Akamaru Gatsuga): Twin Horizontal Spiral Tornado Drills!
      anchorMode = "hand";
      for (const side of [-0.14, 0.14]) {
        const drill = new THREE.Mesh(geos.tallFlame, ringMat);
        drill.position.set(side, 0, 0);
        drill.rotation.x = fwdSign * (Math.PI / 2);
        drill.scale.set(0.9, 1.15, 0.9);
        grp.add(drill);
        animParts.spinFast.push(drill);
      }
    }

    grp.visible = false;
    grp.userData = {
      animParts,
      anchorMode,
      jutsuType,
      heroId,
      heroScale,
      coreHex,
      mainHex,
      ringHex
    };
    return grp;
  }

  function animateHeroJutsuOrb(orb, dt, t = 0) {
    if (!orb) return;
    const ud = orb.userData || {};
    const ap = ud.animParts;
    if (!ap) return;

    // Reset root tilt for upright/floor effects so only proper internal subparts animate
    if (ud.anchorMode !== "hand") {
      orb.rotation.x = 0;
      orb.rotation.z = 0;
    }

    for (let i = 0; i < ap.spinFast.length; i++) {
      const m = ap.spinFast[i];
      if (ud.jutsuType === "kamui") {
        m.rotation.z -= dt * 16;
      } else if (ud.jutsuType === "rasengan") {
        m.rotation.x += dt * 28;
        m.rotation.y += dt * 24;
      } else if (ud.jutsuType === "fang") {
        m.rotation.y += dt * 36;
      } else {
        m.rotation.y += dt * 18;
      }
    }
    for (let i = 0; i < ap.spinSlow.length; i++) {
      ap.spinSlow[i].rotation.y += dt * 5.2;
    }
    for (let i = 0; i < ap.risePulse.length; i++) {
      const m = ap.risePulse[i];
      const baseScale = m.userData._sy || (m.userData._sy = m.scale.y);
      m.scale.y = baseScale * (0.86 + Math.sin(t * 15 + i * 1.1) * 0.24);
    }
    for (let i = 0; i < ap.flicker.length; i++) {
      const m = ap.flicker[i];
      if (ud.jutsuType === "lightning") {
        m.visible = Math.sin(t * 54 + i * 2.3) > -0.45;
        m.rotation.z += (Math.random() - 0.5) * 0.45;
      } else {
        const sc = 0.92 + Math.sin(t * 22 + i) * 0.16;
        m.scale.setScalar(sc);
      }
    }
    if (ap.flapL && ap.flapR) {
      const flap = Math.sin(t * 7.5) * 0.22;
      ap.flapL.rotation.y = flap;
      ap.flapR.rotation.y = -flap;
    }
  }

  function triggerMoveChoreography(entry, moveObj, isCapture, isCastleRook = false) {
    const fromPos = squareToWorld(moveObj.from);
    const toPos = squareToWorld(moveObj.to);
    const color = entry.color;
    const type = entry.type;

    const flags = moveObj.flags || "";
    const isPromotion = flags.includes("p");
    const isNarutoTheme = entry.theme === "naruto";
    const isKnightJump = type === "n";
    const isBatCatBlink = !isNarutoTheme && type === "q" && color === "b";
    const isBunnyFloat = !isNarutoTheme && type === "q" && color === "w";
    const isRookHeavy = type === "r" && !(isNarutoTheme && isCapture);

    const duration = isNarutoTheme && isCapture
      ? 0.74
      : isNarutoTheme
      ? 0.52
      : isKnightJump
      ? 0.52
      : isBatCatBlink
      ? 0.46
      : isRookHeavy
      ? 0.48
      : 0.36;

    const dx = toPos.x - fromPos.x;
    const dz = toPos.z - fromPos.z;
    const moveYaw = (dx !== 0 || dz !== 0) ? Math.atan2(dx, dz) : (color === "w" ? Math.PI : 0);

    entry.isMoving = true;
    entry.rootGroup.position.set(fromPos.x, 0, fromPos.z);

    activeMoveTweens.push({
      entry,
      fromPos,
      toPos,
      duration,
      elapsed: 0,
      theme: entry.theme || "fantasy",
      hero: entry.hero || null,
      moveYaw,
      isKnightJump,
      isBatCatBlink,
      isBunnyFloat,
      isRookHeavy,
      isCapture,
      isPromotion,
      isCastleRook,
      color,
      type,
      impactFired: false
    });

    if (isNarutoTheme) {
      const heroColor = entry.hero ? entry.hero.mainHex : (color === "w" ? 0x38bdf8 : 0xef4444);
      spawnBurstParticles(fromPos.x, 0.25, fromPos.z, isCapture ? heroColor : (entry.hero ? entry.hero.ringHex : 0xe2e8f0), isCapture ? 11 : 7, 1.5, 1.2, 0.044);
    } else if (isKnightJump) {
      spawnBurstParticles(fromPos.x, 0.14, fromPos.z, color === "w" ? 0xeef2ff : 0x64748b, 8, 1.3, 2.5, 0.04);
    } else if (isBatCatBlink) {
      spawnBurstParticles(fromPos.x, 0.45, fromPos.z, 0xa855f7, 14, 1.8, -0.5, 0.045);
    }
  }

  // ---------- Board Sync ----------
  function syncBoard(snapshot) {
    const pendingAnim = snapshot ? snapshot.pendingAnim : null;
    if (snapshot) snapshot.pendingAnim = null;
    lastSyncSnapshot = snapshot ? { ...snapshot, pendingAnim: null } : null;
    if (!initialized || initFailed) return;

    if (typeof snapshot.flipped === "boolean" && snapshot.flipped !== camState.flipped) {
      setCamera({ ...camState, flipped: snapshot.flipped });
    }

    const { chess, selectedSquare, legalTargets, lastMove, theme, isCheck, isCheckmate, checkTurn } = snapshot;
    if (!chess) return;

    // Update square highlights
    squareOverlayMeshes.forEach((ov, sq) => {
      const mat = ov.material;
      if (selectedSquare === sq) {
        mat.color.setHex(0x10b981);
        mat.opacity = 0.48;
      } else if (lastMove && (lastMove.from === sq || lastMove.to === sq)) {
        mat.color.setHex(0xf59e0b);
        mat.opacity = 0.32;
      } else if (legalTargets && legalTargets.includes(sq)) {
        const targetPiece = chess.get(sq);
        mat.color.setHex(targetPiece ? 0xef4444 : 0x34d399);
        mat.opacity = targetPiece ? 0.34 : 0.12;
      } else {
        mat.opacity = 0;
      }
    });

    // Clear old legal indicator meshes
    legalDotMeshes.forEach((m) => indicatorsGroup.remove(m));
    legalDotMeshes = [];

    if (legalTargets && legalTargets.length) {
      const res = getSharedResources();
      legalTargets.forEach((sq) => {
        const p = squareToWorld(sq);
        const occ = chess.get(sq);
        if (occ) {
          const capRing = new THREE.Mesh(res.captureRingGeo, res.captureRingMat);
          capRing.rotation.x = -Math.PI / 2;
          capRing.position.set(p.x, 0.014, p.z);
          capRing.userData.isLegalCapture = true;
          indicatorsGroup.add(capRing);
          legalDotMeshes.push(capRing);
        } else {
          const dot = new THREE.Mesh(res.legalDotGeo, res.legalDotMat);
          dot.scale.y = 0.55;
          dot.position.set(p.x, 0.08, p.z);
          dot.userData.baseY = 0.08;
          dot.userData.phase = worldToPhase(sq);
          indicatorsGroup.add(dot);
          legalDotMeshes.push(dot);
        }
      });
    }

    // Update per-square role symbol badges (universal icon + label anchored to each square)
    syncRoleMarkers(chess, snapshot.showRoleMarkers !== false);

    // Track touched/selected square immediately even when board pieces aren't rebuilt
    const prevSelected = activeSelectedSquare;
    activeSelectedSquare = selectedSquare || null;
    if (theme === "naruto" && activeSelectedSquare && activeSelectedSquare !== prevSelected) {
      const selPiece = chess.get(activeSelectedSquare);
      if (selPiece) {
        const sp = squareToWorld(activeSelectedSquare);
        const pKey = `${selPiece.color}${selPiece.type.toUpperCase()}`;
        const hId = window.NarutoRoster
          ? window.NarutoRoster.getHeroIdForPiece(activeSelectedSquare, pKey, snapshot.heroMap)
          : null;
        const hObj = hId && window.NarutoRoster ? window.NarutoRoster.getHero(hId) : null;
        const selHex = hObj ? hObj.mainHex : (selPiece.color === "w" ? 0x38bdf8 : 0xa855f7);
        const ringHex = hObj ? hObj.ringHex : selHex;
        spawnShockwaveRing(sp.x, sp.z, selHex, 1.22, 0.38);
        spawnBurstParticles(sp.x, 0.52, sp.z, ringHex, 12, 1.75, 1.2, 0.046);
      }
    }

    // Skip tearing down 3D pieces when only square selection / legal highlights changed
    const boardStateKey = `${chess.fen()}|${theme}|${isCheck}|${isCheckmate}|${checkTurn}|${modelRevision}`;
    if (!pendingAnim && boardStateKey === lastBoardStateKey && activePieceEntries.length > 0) {
      return;
    }
    lastBoardStateKey = boardStateKey;

    // Rebuild pieces cleanly from Chess.js state
    while (piecesGroup.children.length > 0) {
      piecesGroup.remove(piecesGroup.children[0]);
    }
    activePieceEntries = [];
    activeMoveTweens = [];
    checkRingMesh.visible = false;

    // Spawn knocked-back phantom if capture just happened
    if (pendingAnim && pendingAnim.captured) {
      const capType = typeof pendingAnim.captured === "string"
        ? pendingAnim.captured
        : (pendingAnim.moveObj && typeof pendingAnim.moveObj.captured === "string"
          ? pendingAnim.moveObj.captured
          : null);
      if (capType) {
        const capColor = pendingAnim.moveObj.color === "w" ? "b" : "w";
        const isEnPassant = Boolean(
          pendingAnim.moveObj && pendingAnim.moveObj.flags && pendingAnim.moveObj.flags.includes("e")
        );
        const capSq = isEnPassant ? `${pendingAnim.to[0]}${pendingAnim.from[1]}` : pendingAnim.to;
        const attackerType = pendingAnim.moveObj ? pendingAnim.moveObj.piece : "";
        spawnCaptureKnockback(
          { color: capColor, type: capType },
          capSq,
          theme,
          theme === "naruto" ? 0.48 : (attackerType === "n" ? 0.28 : 0.16),
          pendingAnim.capturedHeroId || null
        );
      }
    }

    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
    for (let r = 1; r <= 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = `${files[f]}${r}`;
        const piece = chess.get(sq);
        if (!piece) continue;

        const key = `${piece.color}${piece.type.toUpperCase()}`;
        const assetKey =
          theme === "naruto" && window.NarutoRoster
            ? window.NarutoRoster.getHeroIdForPiece(sq, key, snapshot.heroMap)
            : key;
        const heroCfg =
          theme === "naruto" && window.NarutoRoster
            ? window.NarutoRoster.getHero(assetKey)
            : null;
        const worldPos = squareToWorld(sq);

        // Hierarchy: rootGroup (x,0,z) -> actorGroup (animations) -> facingGroup (Math.PI / 0) -> visual
        const rootGroup = new THREE.Group();
        rootGroup.position.set(worldPos.x, 0, worldPos.z);
        rootGroup.userData.pieceSquare = sq;

        const actorGroup = new THREE.Group();
        const facingGroup = new THREE.Group();
        // White pieces on +Z face North (-Z => Math.PI); Black pieces on -Z face South (+Z => 0)
        facingGroup.rotation.y = piece.color === "w" ? Math.PI : 0;

        const built = instantiatePieceVisual(assetKey, theme);
        facingGroup.add(built.visual);
        actorGroup.add(facingGroup);
        let jutsuOrb = null;
        if (theme === "naruto") {
          jutsuOrb = createHeroJutsuOrb(heroCfg, piece.color === "w", piece.type);
          actorGroup.add(jutsuOrb);
        }
        rootGroup.add(actorGroup);
        piecesGroup.add(rootGroup);

        const entry = {
          sq,
          key,
          heroId: heroCfg ? heroCfg.id : null,
          hero: heroCfg,
          theme,
          color: piece.color,
          type: piece.type,
          kind: built.kind,
          phase: worldToPhase(sq),
          rootGroup,
          actorGroup,
          facingGroup,
          visual: built.visual,
          jutsuOrb,
          parts: cacheArticulatedParts(built.visual, built.kind),
          isMoving: false,
          isMultiView: Boolean(built.isMultiView),
          viewChildren: built.viewChildren || null,
          currentView: "front",
          inCheck: Boolean(isCheck && piece.type === "k" && piece.color === checkTurn),
          defeated: Boolean(isCheckmate && piece.type === "k" && piece.color === checkTurn),
          smokeTimer: Math.random() * 2.5
        };

        if (entry.inCheck) {
          checkRingMesh.visible = true;
          checkRingMesh.position.set(worldPos.x, 0.011, worldPos.z);
        }

        activePieceEntries.push(entry);

        if (pendingAnim) {
          if (pendingAnim.to === sq) {
            triggerMoveChoreography(
              entry,
              pendingAnim.moveObj,
              Boolean(pendingAnim.captured),
              false
            );
          } else if (pendingAnim.rookMove && pendingAnim.rookMove.to === sq) {
            triggerMoveChoreography(
              entry,
              {
                from: pendingAnim.rookMove.from,
                to: sq,
                color: piece.color,
                flags: pendingAnim.moveObj.flags
              },
              false,
              true
            );
          }
        }
      }
    }
    if (camera) {
      updateMultiViewOrientations();
    }
  }

  // ---------- Camera Control Sync ----------
  function setCamera(cam) {
    camState = { ...camState, ...cam };
    if (!initialized || initFailed) return;

    if (mountEl) {
      mountEl.classList.toggle("orbit-active", Boolean(camState.orbitMode));
    }

    const polarRad = THREE.MathUtils.degToRad(clamp(camState.tilt, 0.8, 72));
    const yawRad = THREE.MathUtils.degToRad(camState.yaw) + (camState.flipped ? Math.PI : 0);
    const dist = BASE_CAMERA_DIST / clamp(camState.zoom || 0.9, 0.65, 1.45);

    tmpSph.set(dist, polarRad, yawRad);
    tmpVec3.setFromSpherical(tmpSph);

    isApplyingProgrammaticCam = true;
    camera.position.copy(controls.target).add(tmpVec3);
    controls.update();
    isApplyingProgrammaticCam = false;
  }

  function bindOrbitEvents() {
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 8.4;
    controls.maxDistance = 24.0;
    controls.minPolarAngle = 0.014;
    controls.maxPolarAngle = THREE.MathUtils.degToRad(72);
    controls.target.set(0, -0.12, 0);
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE
    };

    controls.addEventListener("change", () => {
      if (isApplyingProgrammaticCam || !onCameraChangeCb) return;

      tmpVec3.copy(camera.position).sub(controls.target);
      tmpSph.setFromVector3(tmpVec3);

      const tiltDeg = Math.round(clamp(THREE.MathUtils.radToDeg(tmpSph.phi), 0, 72));
      const cleanTilt = tiltDeg <= 1 ? 0 : tiltDeg;

      let yawDeg = THREE.MathUtils.radToDeg(tmpSph.theta) - (camState.flipped ? 180 : 0);
      while (yawDeg > 180) yawDeg -= 360;
      while (yawDeg < -180) yawDeg += 360;
      yawDeg = Math.round(yawDeg);

      const zoomVal = clamp(Number((BASE_CAMERA_DIST / tmpSph.radius).toFixed(2)), 0.7, 1.3);

      camState.tilt = cleanTilt;
      camState.yaw = yawDeg;
      camState.zoom = zoomVal;

      onCameraChangeCb({ tilt: cleanTilt, yaw: yawDeg, zoom: zoomVal });
    });

    const dom = renderer.domElement;
    dom.addEventListener("contextmenu", (e) => e.preventDefault());

    const pickSquareAtEvent = (e, allowEmptyFloor = false) => {
      const rect = dom.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      ndcPointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndcPointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndcPointer, camera);
      const hits = raycaster.intersectObjects(raycastTargets, true);
      for (const hit of hits) {
        if (hit.object && hit.object.userData && hit.object.userData.ignoreRaycast) continue;
        let cur = hit.object;
        while (cur) {
          if (cur.userData && cur.userData.pieceSquare) {
            return cur.userData.pieceSquare;
          }
          if (allowEmptyFloor && cur.userData && cur.userData.square) {
            return cur.userData.square;
          }
          cur = cur.parent;
        }
      }
      return null;
    };

    dom.addEventListener("pointermove", (e) => {
      if (!lastSyncSnapshot || lastSyncSnapshot.theme !== "naruto") {
        if (hoveredSquare) hoveredSquare = null;
        return;
      }
      const now = performance.now();
      if (now - lastHoverRayAt < 55) return;
      lastHoverRayAt = now;
      hoveredSquare = pickSquareAtEvent(e, false);
    });

    dom.addEventListener("pointerleave", () => {
      hoveredSquare = null;
    });

    dom.addEventListener("pointerdown", (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (lastSyncSnapshot && lastSyncSnapshot.theme === "naruto") {
        hoveredSquare = pickSquareAtEvent(e, false);
      }
    });

    dom.addEventListener("pointerup", (e) => {
      if (e.button !== 0) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6 || !onSquareClickCb) return;

      const picked = pickSquareAtEvent(e, true);
      if (picked) {
        onSquareClickCb(picked);
      }
    });
  }

  // ---------- 60 FPS Character & VFX Animation Loop ----------
  function updateMoveTweens(dt) {
    for (let i = activeMoveTweens.length - 1; i >= 0; i--) {
      const tw = activeMoveTweens[i];
      tw.elapsed += dt;
      const rawT = clamp(tw.elapsed / tw.duration, 0, 1);
      // Smooth ease-in-out cubic
      const t = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

      const curX = THREE.MathUtils.lerp(tw.fromPos.x, tw.toPos.x, t);
      const curZ = THREE.MathUtils.lerp(tw.fromPos.z, tw.toPos.z, t);
      let curY = 0;

      const parts = tw.entry.parts;
      const jutsuOrb = tw.entry.jutsuOrb || parts.rasengan || parts.chidori;

      if (tw.theme === "naruto") {
        const dx = tw.toPos.x - tw.fromPos.x;
        const dz = tw.toPos.z - tw.fromPos.z;
        const dist = Math.hypot(dx, dz) || 1;
        const dirX = dx / dist;
        const dirZ = dz / dist;
        if (!tw.entry.isMultiView) {
          tw.entry.facingGroup.rotation.y = tw.moveYaw;
        }

        if (tw.isCapture && !tw.isCastleRook) {
          // 2-stage Jutsu Rasengan (Konoha) / Chidori (Akatsuki): Charge (0..0.38) -> Ninja Dash Thrust (0.38..1)
          const dashPhase = rawT < 0.38 ? (rawT / 0.38) * 0.12 : 0.12 + Math.pow((rawT - 0.38) / 0.62, 1.45) * 0.88;
          const posX = THREE.MathUtils.lerp(tw.fromPos.x, tw.toPos.x, dashPhase);
          const posZ = THREE.MathUtils.lerp(tw.fromPos.z, tw.toPos.z, dashPhase);
          curY = rawT < 0.38
            ? Math.sin((rawT / 0.38) * Math.PI) * 0.14
            : Math.sin(((rawT - 0.38) / 0.62) * Math.PI) * (tw.isKnightJump ? 1.15 : 0.44);
          tw.entry.rootGroup.position.set(posX, curY, posZ);

          const lean = rawT < 0.38 ? 0.14 : 0.32;
          tw.entry.actorGroup.rotation.x = dirZ * lean;
          tw.entry.actorGroup.rotation.z = -dirX * lean;
          if (rawT < 0.38) {
            const crouch = 1 - Math.sin((rawT / 0.38) * Math.PI) * 0.09;
            tw.entry.actorGroup.scale.set(1.04, crouch, 1.04);
          } else {
            tw.entry.actorGroup.scale.setScalar(1.04);
          }

          if (jutsuOrb) {
            jutsuOrb.visible = true;
            const ud = jutsuOrb.userData || {};
            if (ud.anchorMode === "body") {
              jutsuOrb.position.set(0, 0, 0);
            } else if (ud.anchorMode === "floor") {
              jutsuOrb.position.set(dirX * 0.18, 0.035, dirZ * 0.18);
            } else {
              const reach = rawT < 0.38 ? 0.30 : 0.42;
              jutsuOrb.position.set(dirX * reach, 0.56, dirZ * reach);
            }
            const baseScale = ud.anchorMode === "hand"
              ? (ud.heroScale || (tw.type === "k" ? 1.25 : tw.type === "q" ? 1.18 : 1.0))
              : 1.05;
            const orbScale = baseScale * (
              rawT < 0.38
                ? 0.65 + (rawT / 0.38) * 0.45
                : rawT >= 0.72
                ? 1.1 + Math.sin(((rawT - 0.72) / 0.28) * Math.PI) * 0.48
                : 1.1
            );
            jutsuOrb.scale.setScalar(orbScale);
            animateHeroJutsuOrb(jutsuOrb, dt, tw.elapsed);
          }

          if (Math.random() < 0.65) {
            const chakraHex = tw.hero ? tw.hero.ringHex : (tw.color === "w" ? 0x38bdf8 : 0x818cf8);
            spawnBurstParticles(posX + dirX * 0.24, curY + 0.52, posZ + dirZ * 0.24, chakraHex, 1, 1.05, 0.2, 0.042);
          }

          if (!tw.impactFired && rawT >= 0.72) {
            tw.impactFired = true;
            const mainHex = tw.hero ? tw.hero.mainHex : (tw.color === "w" ? 0x38bdf8 : 0xa855f7);
            const coreHex = tw.hero ? tw.hero.coreHex : (tw.color === "w" ? 0xe0f2fe : 0xf43f5e);
            const ringHex = tw.hero ? tw.hero.ringHex : mainHex;
            spawnShockwaveRing(tw.toPos.x, tw.toPos.z, mainHex, 2.25, 0.56);
            spawnShockwaveRing(tw.toPos.x, tw.toPos.z, ringHex, 1.48, 0.42);
            spawnBurstParticles(tw.toPos.x, 0.45, tw.toPos.z, mainHex, 24, 3.2, 4.2, 0.058);
            spawnBurstParticles(tw.toPos.x, 0.36, tw.toPos.z, coreHex, 12, 2.4, 1.6, 0.052);
            cameraShakeTime = 0.24;
            cameraShakeStrength = 0.09;
          }

          if (rawT >= 1) {
            tw.entry.isMoving = false;
            tw.entry.rootGroup.position.set(tw.toPos.x, 0, tw.toPos.z);
            tw.entry.actorGroup.rotation.set(0, 0, 0);
            tw.entry.actorGroup.scale.setScalar(1);
            if (!tw.entry.isMultiView) {
              tw.entry.facingGroup.rotation.y = tw.color === "w" ? Math.PI : 0;
            }
            if (jutsuOrb) {
              jutsuOrb.visible = false;
              jutsuOrb.scale.setScalar(1);
            }
            activeMoveTweens.splice(i, 1);
          }
          continue;
        }

        // Non-capture move: Ninja Dash WITH active Rasengan / Chidori Jutsu!
        curY = tw.isKnightJump
          ? Math.sin(rawT * Math.PI) * 1.45
          : Math.abs(Math.sin(rawT * Math.PI * 3)) * 0.16;
        tw.entry.rootGroup.position.set(curX, curY, curZ);
        const runAmt = Math.sin(rawT * Math.PI);
        tw.entry.actorGroup.rotation.x = dirZ * runAmt * 0.28;
        tw.entry.actorGroup.rotation.z = -dirX * runAmt * 0.28;

        if (jutsuOrb && !tw.isCastleRook) {
          jutsuOrb.visible = true;
          const ud = jutsuOrb.userData || {};
          if (ud.anchorMode === "body") {
            jutsuOrb.position.set(0, 0, 0);
          } else if (ud.anchorMode === "floor") {
            jutsuOrb.position.set(dirX * 0.14, 0.035, dirZ * 0.14);
          } else {
            jutsuOrb.position.set(dirX * 0.34, 0.55, dirZ * 0.34);
          }
          const baseScale = ud.anchorMode === "hand"
            ? (ud.heroScale || (tw.type === "k" ? 1.15 : tw.type === "q" ? 1.1 : 0.94))
            : 1.0;
          const moveScale = baseScale * (0.75 + Math.sin(rawT * Math.PI) * 0.32);
          jutsuOrb.scale.setScalar(moveScale);
          animateHeroJutsuOrb(jutsuOrb, dt, tw.elapsed);
        }

        if (Math.random() < 0.48) {
          const trailHex = tw.hero ? tw.hero.ringHex : (tw.color === "w" ? 0x38bdf8 : 0x818cf8);
          spawnBurstParticles(curX + dirX * 0.18, curY + 0.5, curZ + dirZ * 0.18, trailHex, 1, 0.85, 0.3, 0.036);
        }

        if (!tw.impactFired && rawT >= 0.72) {
          tw.impactFired = true;
          const landHex = tw.hero ? tw.hero.mainHex : (tw.color === "w" ? 0x38bdf8 : 0xa855f7);
          spawnShockwaveRing(tw.toPos.x, tw.toPos.z, landHex, 1.42, 0.44);
          spawnBurstParticles(tw.toPos.x, 0.42, tw.toPos.z, landHex, 12, 2.2, 3.0, 0.048);
          if (tw.isPromotion) {
            const promColor = tw.color === "w" ? 0xfbbf24 : 0xef4444;
            spawnShockwaveRing(tw.toPos.x, tw.toPos.z, promColor, 1.9, 0.65);
            spawnBurstParticles(tw.toPos.x, 0.5, tw.toPos.z, promColor, 22, 2.2, 2.0, 0.058);
          }
        }
        if (rawT >= 1) {
          tw.entry.isMoving = false;
          tw.entry.rootGroup.position.set(tw.toPos.x, 0, tw.toPos.z);
          tw.entry.actorGroup.rotation.set(0, 0, 0);
          tw.entry.actorGroup.scale.setScalar(1);
          if (!tw.entry.isMultiView) {
            tw.entry.facingGroup.rotation.y = tw.color === "w" ? Math.PI : 0;
          }
          if (jutsuOrb) {
            jutsuOrb.visible = false;
            jutsuOrb.scale.setScalar(1);
          }
          activeMoveTweens.splice(i, 1);
        }
        continue;
      }

      if (tw.isKnightJump) {
        curY = Math.sin(rawT * Math.PI) * 1.65;
        tw.entry.actorGroup.rotation.x = Math.cos(rawT * Math.PI) * 0.24;
        const flap = Math.sin(rawT * Math.PI * 5) * 0.52;
        if (parts.wingL) parts.wingL.rotation.z = flap;
        if (parts.wingR) parts.wingR.rotation.z = -flap;
      } else if (tw.isBatCatBlink) {
        const visScale = rawT < 0.45 ? 1 - (rawT / 0.45) * 0.85 : 0.15 + ((rawT - 0.45) / 0.55) * 0.85;
        tw.entry.actorGroup.scale.setScalar(visScale);
        curY = Math.sin(rawT * Math.PI) * 0.28;
      } else if (tw.isBunnyFloat) {
        curY = 0.16 + Math.sin(rawT * Math.PI) * 0.24;
        if (Math.random() < 0.35) {
          spawnBurstParticles(curX, curY + 0.35, curZ, 0xfef08a, 1, 0.4, 0.4, 0.032);
        }
      } else if (tw.isRookHeavy) {
        curY = Math.abs(Math.sin(rawT * Math.PI * 4)) * 0.11;
        if (tw.isCastleRook && parts.door) {
          const openAmt = Math.sin(rawT * Math.PI);
          if (tw.color === "w") parts.door.rotation.y = -openAmt * 1.1;
          else parts.door.position.y = 0.29 + openAmt * 0.18;
        }
      } else if (tw.type === "b") {
        curY = Math.sin(rawT * Math.PI) * 0.26;
      } else if (tw.type === "p") {
        curY = Math.abs(Math.sin(rawT * Math.PI * 5)) * 0.09;
      } else {
        curY = Math.sin(rawT * Math.PI) * 0.18;
      }

      if (tw.isCapture && parts.wpn) {
        parts.wpn.rotation.x = Math.sin(rawT * Math.PI) * 0.85;
      }

      tw.entry.rootGroup.position.set(curX, curY, curZ);

      // Fire capture / promotion impact VFX at climax
      if (!tw.impactFired && rawT >= 0.72) {
        tw.impactFired = true;

        if (tw.isCapture) {
          const isWhite = tw.color === "w";
          const burstColor = isWhite ? 0xfacc15 : 0xa855f7;
          spawnShockwaveRing(tw.toPos.x, tw.toPos.z, burstColor, 1.5, 0.44);
          spawnBurstParticles(tw.toPos.x, 0.38, tw.toPos.z, burstColor, 16, 2.5, 4.8, 0.052);
          if (tw.isRookHeavy || tw.isKnightJump || tw.type === "k") {
            cameraShakeTime = 0.16;
            cameraShakeStrength = 0.06;
          }
        }

        if (tw.isPromotion) {
          const promColor = tw.color === "w" ? 0xfde047 : 0xc084fc;
          spawnShockwaveRing(tw.toPos.x, tw.toPos.z, promColor, 1.9, 0.65);
          spawnBurstParticles(tw.toPos.x, 0.5, tw.toPos.z, promColor, 22, 2.2, 2.0, 0.058);
        }

        if (tw.isRookHeavy && tw.isCastleRook) {
          spawnShockwaveRing(tw.toPos.x, tw.toPos.z, 0x38bdf8, 1.35, 0.5);
        }
      }

      if (rawT >= 1) {
        tw.entry.isMoving = false;
        tw.entry.rootGroup.position.set(tw.toPos.x, 0, tw.toPos.z);
        tw.entry.actorGroup.scale.setScalar(1);
        tw.entry.actorGroup.rotation.set(0, 0, 0);
        if (parts.wingL) parts.wingL.rotation.z = 0;
        if (parts.wingR) parts.wingR.rotation.z = 0;
        if (parts.wpn) parts.wpn.rotation.x = 0;
        if (parts.door) {
          if (tw.color === "w") parts.door.rotation.y = 0;
          else parts.door.position.y = 0.29;
        }
        if (tw.isRookHeavy && !tw.isCapture) {
          cameraShakeTime = 0.10;
          cameraShakeStrength = 0.03;
        }
        activeMoveTweens.splice(i, 1);
      }
    }
  }

  function updatePieceIdles(dt, elapsed) {
    for (let i = 0; i < activePieceEntries.length; i++) {
      const entry = activePieceEntries[i];
      if (entry.isMoving) continue;
      const g = entry.actorGroup;
      const parts = entry.parts;
      const t = elapsed + entry.phase;

      if (entry.defeated) {
        if (entry.isMultiView && camState.tilt <= 14) {
          g.position.set(0, 0.02, 0);
          g.rotation.set(0, entry.color === "w" ? -0.65 : 0.65, 0);
          g.scale.setScalar(0.92);
          continue;
        }
        if (entry.color === "w") {
          g.rotation.x = 0.48;
          g.rotation.z = -0.18;
          g.position.y = -0.05;
          if (parts.crown) {
            parts.crown.position.set(0.18, -0.78, 0.32);
            parts.crown.rotation.set(0.4, 0.2, 1.35);
          }
        } else {
          g.rotation.x = 0.38;
          g.scale.set(1.06, 0.86, 1.06);
          if (parts.wingL) parts.wingL.rotation.y = 1.05;
          if (parts.wingR) parts.wingR.rotation.y = -1.05;
        }
        continue;
      }

      if (entry.inCheck) {
        g.position.y = Math.abs(Math.sin(t * 14)) * 0.06;
        g.rotation.z = Math.sin(t * 22) * 0.08;
        if (entry.color === "w") {
          if (parts.crown) parts.crown.rotation.z = Math.sin(t * 18) * 0.24;
        } else {
          if (parts.wingL) parts.wingL.rotation.y = -0.45 + Math.sin(t * 14) * 0.15;
          if (parts.wingR) parts.wingR.rotation.y = 0.45 - Math.sin(t * 14) * 0.15;
        }
        continue;
      }

      // Reset neutral baseline
      g.position.set(0, 0, 0);
      g.rotation.set(0, 0, 0);
      g.scale.setScalar(1);

      if (entry.kind === "classic") {
        g.scale.set(1, 1 + Math.sin(t * 1.8) * 0.012, 1);
        continue;
      }

      const { type, color } = entry;
      const { head, torso, armL, armR, wingL: wl, wingR: wr, wpn, crown, earL, earR, flagGroup, crystal, gargTop, hat, shield } = parts;

      if (entry.theme === "naruto") {
        const isJutsuReady =
          !entry.defeated &&
          (entry.sq === activeSelectedSquare || entry.sq === hoveredSquare);
        const orb = entry.jutsuOrb;
        if (isJutsuReady) {
          g.position.y = 0.08 + Math.sin(t * 6.5) * 0.028;
          g.scale.set(1.03, 1.03 + Math.sin(t * 5.0) * 0.02, 1.03);
          g.rotation.z = Math.sin(t * 3.5) * 0.04;
          if (orb) {
            orb.visible = true;
            const ud = orb.userData || {};
            if (ud.anchorMode === "body") {
              orb.position.set(0, 0, 0);
              const s = 0.96 + Math.sin(t * 7) * 0.06;
              orb.scale.setScalar(s);
            } else if (ud.anchorMode === "floor") {
              orb.position.set(0, 0.035, 0);
              const s = 0.98 + Math.sin(t * 6) * 0.05;
              orb.scale.setScalar(s);
            } else {
              const zFront = entry.color === "w" ? -0.34 : 0.34;
              const xSide = entry.color === "w" ? 0.16 : -0.16;
              orb.position.set(xSide, 0.56, zFront);
              const s = (ud.heroScale || (entry.type === "k" ? 1.15 : entry.type === "q" ? 1.1 : 0.92)) *
                (0.92 + Math.sin(t * 10) * 0.12);
              orb.scale.setScalar(s);
            }
            animateHeroJutsuOrb(orb, dt, t);
          }
          entry.smokeTimer -= dt;
          if (entry.smokeTimer <= 0) {
            entry.smokeTimer = 0.18;
            const p = entry.rootGroup.position;
            const jt = entry.hero ? entry.hero.jutsuType : "rasengan";
            const pHex = entry.hero ? entry.hero.mainHex : (entry.color === "w" ? 0x38bdf8 : 0xa855f7);
            if (jt === "gates" || jt === "amaterasu" || jt === "susanoo") {
              // Vertical rising Eight Gates / Amaterasu / Susanoo flames
              spawnBurstParticles(p.x + (Math.random() - 0.5) * 0.45, 0.12, p.z + (Math.random() - 0.5) * 0.45, pHex, 2, 1.8, -4.5, 0.044);
            } else {
              const zOff = entry.color === "w" ? -0.26 : 0.26;
              spawnBurstParticles(p.x, 0.56, p.z + zOff, pHex, 2, 0.95, 0.4, 0.036);
            }
          }
        } else {
          if (orb) orb.visible = false;
          // Alive ninja breathing & chakra stance
          g.scale.set(1, 1 + Math.sin(t * 2.5) * 0.018, 1);
          g.rotation.z = Math.sin(t * 1.4) * 0.024;
        }
        continue;
      }

      if (type === "k" && color === "w") {
        g.scale.set(1, 1 + Math.sin(t * 2.2) * 0.018, 1);
        if (crown) crown.rotation.z = -0.08 + Math.sin(t * 2.5) * 0.10;
        if (head) head.rotation.x = Math.sin(t * 1.4) * 0.06;
      } else if (type === "k" && color === "b") {
        g.scale.set(1, 1 + Math.sin(t * 2.0) * 0.024, 1);
        if (wl) wl.rotation.z = Math.sin(t * 2.0) * 0.14;
        if (wr) wr.rotation.z = -Math.sin(t * 2.0) * 0.14;
        if (head) head.rotation.x = Math.sin(t * 1.5) * 0.07;
        entry.smokeTimer -= dt;
        if (entry.smokeTimer <= 0) {
          entry.smokeTimer = 3.2 + Math.random() * 2.8;
          const p = entry.rootGroup.position;
          spawnBurstParticles(p.x, 1.05, p.z + 0.14, 0xc084fc, 3, 0.32, -0.9, 0.04);
        }
      } else if (type === "q" && color === "w") {
        g.position.y = 0.05 + Math.sin(t * 2.6) * 0.04;
        if (earL) earL.rotation.z = 0.18 + Math.sin(t * 4.5) * 0.12;
        if (earR) earR.rotation.z = -0.16 - Math.cos(t * 3.8) * 0.10;
        if (wpn) wpn.rotation.y = Math.sin(t * 2.2) * 0.25;
      } else if (type === "q" && color === "b") {
        if (head) head.rotation.z = Math.sin(t * 2.1) * 0.09;
        if (wl) wl.rotation.y = Math.sin(t * 2.6) * 0.16;
        if (wr) wr.rotation.y = -Math.sin(t * 2.6) * 0.16;
        if (wpn) wpn.rotation.z = Math.sin(t * 3.0) * 0.14;
      } else if (type === "b" && color === "w") {
        if (head) {
          head.rotation.x = 0.08 + Math.sin(t * 1.8) * 0.08;
          head.rotation.z = Math.sin(t * 1.1) * 0.06;
        }
        if (wpn) wpn.rotation.z = Math.sin(t * 2.3) * 0.07;
      } else if (type === "b" && color === "b") {
        const look = Math.sin((t * 0.55) % (Math.PI * 2));
        if (head) head.rotation.y = Math.abs(look) > 0.5 ? (look - Math.sign(look) * 0.5) * 2.6 : 0;
      } else if (type === "n" && color === "w") {
        const beat = Math.max(0, Math.sin(t * 2.6));
        g.position.y = Math.pow(beat, 2) * 0.11;
        const flap = Math.sin(t * 7.2) * 0.34;
        if (wl) wl.rotation.z = flap;
        if (wr) wr.rotation.z = -flap;
      } else if (type === "n" && color === "b") {
        const mod = (t % 5.0) / 5.0;
        if (mod > 0.80) {
          const act = Math.sin((mod - 0.80) * Math.PI * 10);
          if (head) head.rotation.y = act * 0.52;
          if (wpn) wpn.rotation.z = act * 0.35;
        } else {
          if (head) head.rotation.y = 0;
          if (wpn) wpn.rotation.z = 0;
        }
      } else if (type === "r") {
        if (flagGroup) flagGroup.rotation.y = Math.sin(t * 5.2) * 0.38;
        if (crystal) crystal.rotation.y = t * 1.9;
        if (gargTop) gargTop.rotation.y = Math.sin(t * 1.4) * 0.55;
        if (color === "w") {
          entry.smokeTimer -= dt;
          if (entry.smokeTimer <= 0) {
            entry.smokeTimer = 3.5 + Math.random() * 2.5;
            const p = entry.rootGroup.position;
            spawnBurstParticles(p.x - 0.1, 0.96, p.z, 0xe2e8f0, 2, 0.22, -0.7, 0.036);
          }
        }
      } else if (type === "p" && color === "w") {
        if (hat) hat.rotation.z = 0.08 + Math.sin(t * 2.8) * 0.08;
        if (head) head.rotation.y = Math.sin(t * 1.9) * 0.18;
        if (shield) shield.position.z = 0.13 + Math.max(0, Math.sin(t * 2.1)) * 0.03;
      } else {
        const slip = Math.max(0, Math.sin(t * 1.6) - 0.55);
        if (hat) {
          hat.rotation.x = slip * 0.55;
          hat.position.y = 0.06 - slip * 0.04;
        }
        if (wpn) wpn.rotation.x = slip * 0.22;
      }
    }
  }

  function updateParticlesAndIndicators(dt, elapsed) {
    if (checkRingMesh && checkRingMesh.visible) {
      const s = 1 + Math.sin(elapsed * 8) * 0.12;
      checkRingMesh.scale.set(s, s, 1);
    }

    legalDotMeshes.forEach((m) => {
      if (m.userData.isLegalCapture) {
        m.rotation.z += dt * 1.6;
      } else if (typeof m.userData.baseY === "number") {
        m.position.y = m.userData.baseY + Math.sin(elapsed * 4.0 + m.userData.phase) * 0.03;
      }
    });

    for (let i = activeParticles.length - 1; i >= 0; i--) {
      const p = activeParticles[i];
      p.age += dt;
      const ratio = clamp(p.age / p.life, 0, 1);

      if (p.isRing) {
        const s = 1 + ratio * (p.maxScale * 2.6);
        p.mesh.scale.set(s, s, 1);
        p.mesh.material.opacity = 0.85 * (1 - ratio);
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.02, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        p.mesh.material.opacity = 0.95 * (1 - ratio);
      }

      if (ratio >= 1) {
        releaseBurstParticle(p);
        activeParticles.splice(i, 1);
      }
    }

    for (let i = phantomGroups.length - 1; i >= 0; i--) {
      const ph = phantomGroups[i];
      ph.age += dt;
      if (ph.age < (ph.delay || 0)) continue;
      const ratio = clamp((ph.age - (ph.delay || 0)) / ph.life, 0, 1);
      ph.vy -= 11.5 * dt;
      ph.group.position.x += ph.vx * dt;
      ph.group.position.y = Math.max(-0.4, ph.group.position.y + ph.vy * dt);
      ph.group.position.z += ph.vz * dt;
      ph.group.rotation.x += ph.rotSpdX * dt;
      ph.group.rotation.z += ph.rotSpdZ * dt;
      const sc = Math.max(0.01, 1 - ratio * 0.85);
      ph.group.scale.setScalar(sc);

      if (ratio >= 1) {
        fxGroup.remove(ph.group);
        phantomGroups.splice(i, 1);
      }
    }
  }

  const VIEW_SECTORS = [
    "front",
    "frontRight",
    "right",
    "backRight",
    "back",
    "backLeft",
    "left",
    "frontLeft"
  ];

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function getRoleMarkerMaterial(pieceKey, lang = "id") {
    const cacheKey = `${lang}:${pieceKey}`;
    if (roleMarkerMatCache.has(cacheKey)) return roleMarkerMatCache.get(cacheKey);

    const isWhite = pieceKey[0] === "w";
    const type = pieceKey[1].toLowerCase();
    const labelMap =
      (window.ChessI18n && typeof window.ChessI18n.getRoleLabels === "function"
        ? window.ChessI18n.getRoleLabels()
        : null) ||
      (window.ChessPiecesTheme && window.ChessPiecesTheme.ROLE_LABELS) || {
        k: "RAJA",
        q: "RATU",
        r: "BENTENG",
        b: "GAJAH",
        n: "KUDA",
        p: "PION"
      };
    const roleLabel = labelMap[type] || type.toUpperCase();

    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 98;
    const ctx = canvas.getContext("2d");

    const drawBase = () => {
      ctx.clearRect(0, 0, 320, 98);
      drawRoundedRectPath(ctx, 4, 4, 312, 90, 24);
      ctx.fillStyle = isWhite ? "rgba(252, 247, 234, 0.96)" : "rgba(17, 22, 34, 0.96)";
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = isWhite ? "#9a7428" : "#94a3b8";
      ctx.stroke();

      // Contrasting circular medallion for instant classic chess silhouette recognition
      ctx.beginPath();
      ctx.arc(52, 49, 31, 0, Math.PI * 2);
      ctx.fillStyle = isWhite ? "#1e293b" : "#e2e8f0";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isWhite ? "#c89f43" : "#475569";
      ctx.stroke();

      ctx.fillStyle = isWhite ? "#111827" : "#f8fafc";
      ctx.font = `800 ${roleLabel.length > 6 ? 27 : 31}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(roleLabel, 198, 51);
    };

    drawBase();
    const tex = applyCrispTextureSampling(new THREE.CanvasTexture(canvas));

    const svg = window.ChessPiecesTheme && window.ChessPiecesTheme.getClassicSvg
      ? window.ChessPiecesTheme.getClassicSvg(pieceKey)
      : "";
    if (svg) {
      const img = new Image();
      img.onload = () => {
        drawBase();
        ctx.drawImage(img, 24, 21, 56, 56);
        tex.needsUpdate = true;
      };
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    roleMarkerMatCache.set(cacheKey, mat);
    return mat;
  }

  function syncRoleMarkers(chess, visible) {
    if (!roleMarkersGroup) return;
    roleMarkersGroup.visible = Boolean(visible);
    if (!visible) {
      lastRoleMarkerKey = "";
      return;
    }

    const lang = window.ChessI18n && window.ChessI18n.getLang ? window.ChessI18n.getLang() : "id";
    const markerKey = `${chess.fen()}|${lang}|on`;
    if (markerKey === lastRoleMarkerKey && roleMarkerEntries.length > 0) {
      updateRoleMarkerOrientations();
      return;
    }
    lastRoleMarkerKey = markerKey;

    while (roleMarkersGroup.children.length > 0) {
      roleMarkersGroup.remove(roleMarkersGroup.children[0]);
    }
    roleMarkerEntries = [];

    const geo = getSharedResources().roleMarkerGeo;
    const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
    for (let r = 1; r <= 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = `${files[f]}${r}`;
        const piece = chess.get(sq);
        if (!piece) continue;
        const pieceKey = `${piece.color}${piece.type.toUpperCase()}`;
        const worldPos = squareToWorld(sq);
        const mesh = new THREE.Mesh(geo, getRoleMarkerMaterial(pieceKey, lang));
        mesh.userData.ignoreRaycast = true;
        mesh.renderOrder = 2;
        roleMarkersGroup.add(mesh);
        roleMarkerEntries.push({ mesh, baseX: worldPos.x, baseZ: worldPos.z });
      }
    }
    updateRoleMarkerOrientations();
  }

  function updateRoleMarkerOrientations() {
    if (!camera || !controls || !roleMarkersGroup || !roleMarkersGroup.visible || !roleMarkerEntries.length) {
      return;
    }
    const theta = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    const fx = Math.sin(theta) * 0.355;
    const fz = Math.cos(theta) * 0.355;
    for (let i = 0; i < roleMarkerEntries.length; i++) {
      const e = roleMarkerEntries[i];
      e.mesh.position.set(e.baseX + fx, 0.007, e.baseZ + fz);
      e.mesh.rotation.y = theta;
    }
  }

  function updateMultiViewOrientations() {
    if (!camera || !activePieceEntries.length) return;
    const isTopMode = camState.tilt <= 14;

    for (let i = 0; i < activePieceEntries.length; i++) {
      const entry = activePieceEntries[i];
      if (!entry.isMultiView || !entry.viewChildren) continue;

      let targetView = "front";
      if (isTopMode && entry.viewChildren.top) {
        targetView = "top";
        entry.facingGroup.rotation.y = entry.color === "w" ? Math.PI : 0;
      } else {
        const pos = entry.rootGroup.position;
        let vx = camera.position.x - pos.x;
        let vz = camera.position.z - pos.z;
        const vLen = Math.hypot(vx, vz) || 1;
        vx /= vLen;
        vz /= vLen;

        // White faces North (-Z => fz=-1, right=(+1,0)); Black faces South (+Z => fz=+1, right=(-1,0))
        const fz = entry.color === "w" ? -1 : 1;
        const rightX = -fz;
        const angDeg = Math.atan2(vx * rightX, vz * fz) * (180 / Math.PI);
        const sector = Math.round(((angDeg + 360) % 360) / 45) % 8;
        targetView = VIEW_SECTORS[sector];

        entry.facingGroup.rotation.y = Math.atan2(vx, vz);
      }

      if (!entry.viewChildren[targetView]) {
        const fallbackMap = {
          frontLeft: ["front", "left"],
          frontRight: ["front", "right"],
          backLeft: ["back", "left"],
          backRight: ["back", "right"]
        };
        const alts = fallbackMap[targetView];
        const foundAlt = alts && alts.find((v) => entry.viewChildren[v]);
        targetView = foundAlt || (entry.viewChildren.front ? "front" : Object.keys(entry.viewChildren)[0]);
      }
      if (targetView !== entry.currentView) {
        const prev = entry.viewChildren[entry.currentView];
        const next = entry.viewChildren[targetView];
        if (prev) prev.visible = false;
        if (next) next.visible = true;
        entry.currentView = targetView;
      }
    }
  }

  function animate(now) {
    if (isPaused) {
      animFrameId = 0;
      return;
    }
    animFrameId = requestAnimationFrame(animate);
    if (document.hidden) {
      lastFrameTime = now;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    const elapsed = now * 0.001;

    updateMoveTweens(dt);
    updatePieceIdles(dt, elapsed);
    updateMultiViewOrientations();
    updateRoleMarkerOrientations();
    updateParticlesAndIndicators(dt, elapsed);

    controls.update();

    if (cameraShakeTime > 0) {
      cameraShakeTime = Math.max(0, cameraShakeTime - dt);
      savedCamPos.copy(camera.position);
      const mag = cameraShakeStrength * (cameraShakeTime / 0.16);
      camera.position.x += (Math.random() - 0.5) * mag;
      camera.position.y += (Math.random() - 0.5) * mag;
      renderer.render(scene, camera);
      camera.position.copy(savedCamPos);
    } else {
      renderer.render(scene, camera);
    }
  }

  // ---------- Public Initialization ----------
  function init(options = {}) {
    if (initialized || initFailed) return initialized;

    const threePack = window.ShidoLibs && window.ShidoLibs.Three;
    if (!threePack || !threePack.THREE) return false;

    mountEl = options.mountEl || document.getElementById("threeCanvasMount");
    if (!mountEl) return false;

    THREE = threePack.THREE;
    OrbitControlsCtor = threePack.OrbitControls;
    GLTFLoaderCtor = threePack.GLTFLoader;
    DRACOLoaderCtor = threePack.DRACOLoader;
    RoomEnvironmentCtor = threePack.RoomEnvironment;

    onSquareClickCb = options.onSquareClick || null;
    onCameraChangeCb = options.onCameraChange || null;

    try {
      const rect = mountEl.getBoundingClientRect();
      const width = Math.max(300, Math.floor(rect.width || 640));
      const height = Math.max(300, Math.floor(rect.height || 540));

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      mountEl.innerHTML = "";
      mountEl.appendChild(renderer.domElement);

      renderer.domElement.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        isPaused = true;
        if (animFrameId) {
          cancelAnimationFrame(animFrameId);
          animFrameId = 0;
        }
        mountEl.classList.add("hidden");
        const fallbackEl = document.getElementById("boardPerspective");
        if (fallbackEl) fallbackEl.classList.remove("hidden");
        console.warn("WebGL context lost: fallback ke papan CSS.");
      });

      renderer.domElement.addEventListener("webglcontextrestored", () => {
        const vpEl = document.getElementById("boardViewport");
        const inClassic2D = Boolean(vpEl && vpEl.classList.contains("classic-2d-mode"));
        const fallbackEl = document.getElementById("boardPerspective");
        if (!inClassic2D) {
          mountEl.classList.remove("hidden");
          if (fallbackEl) fallbackEl.classList.add("hidden");
        }
        modelRevision++;
        if (lastSyncSnapshot) syncBoard(lastSyncSnapshot);
        setPaused(inClassic2D);
      });

      camera = new THREE.PerspectiveCamera(39, width / height, 0.1, 80);
      controls = new OrbitControlsCtor(camera, renderer.domElement);
      raycaster = new THREE.Raycaster();
      ndcPointer = new THREE.Vector2();
      tmpVec3 = new THREE.Vector3();
      tmpSph = new THREE.Spherical();
      savedCamPos = new THREE.Vector3();

      buildSceneEnvironment();
      buildBoardGeometry();
      bindOrbitEvents();
      preloadAllGlbModels();

      if (window.ResizeObserver) {
        resizeObserver = new ResizeObserver((entries) => {
          if (isPaused) return;
          for (const entry of entries) {
            const w = Math.floor(entry.contentRect.width);
            const h = Math.floor(entry.contentRect.height);
            if (w < 40 || h < 40) continue;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h, false);
          }
        });
        resizeObserver.observe(mountEl);
      }

      initialized = true;
      setCamera(camState);
      lastFrameTime = performance.now();
      animFrameId = requestAnimationFrame(animate);

      if (lastSyncSnapshot) {
        syncBoard(lastSyncSnapshot);
      }
      return true;
    } catch (err) {
      console.error("WebGL ThreeChessBoard gagal inisialisasi, memakai fallback CSS 3D:", err);
      initFailed = true;
      if (animFrameId) cancelAnimationFrame(animFrameId);
      return false;
    }
  }

  function setPaused(shouldPause) {
    const next = Boolean(shouldPause);
    if (next === isPaused) return;
    isPaused = next;
    if (isPaused) {
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = 0;
      }
      return;
    }
    if (initialized && !initFailed) {
      if (mountEl && renderer && camera) {
        const rect = mountEl.getBoundingClientRect();
        if (rect.width >= 40 && rect.height >= 40) {
          const w = Math.floor(rect.width);
          const h = Math.floor(rect.height);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        }
      }
      lastFrameTime = performance.now();
      if (!animFrameId) animFrameId = requestAnimationFrame(animate);
      if (lastSyncSnapshot) syncBoard(lastSyncSnapshot);
    }
  }

  window.ThreeChessBoard = {
    init,
    isActive: () => initialized && !initFailed,
    syncBoard,
    setCamera,
    setPaused,
    setOrbitMode: (enabled) => {
      camState.orbitMode = Boolean(enabled);
      if (mountEl) mountEl.classList.toggle("orbit-active", camState.orbitMode);
    }
  };
})();
