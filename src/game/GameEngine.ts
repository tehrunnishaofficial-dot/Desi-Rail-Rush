import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { soundEngine } from './audio';
import { createCustomHeroFromBuffer } from './customCharacter';
import { clearCustomGlb, loadCustomGlb, saveCustomGlb } from './customModelStorage';
import {
  claimDailyRewardRecord,
  evaluateDailyRewardState,
  loadPersistedDailyReward,
  PersistedDailyReward,
  savePersistedDailyReward,
} from './dailyRewards';
import {
  CharacterRig,
  createCloudCluster,
  createCoinMesh,
  createHeroRunner,
  createIndianCityHouse,
  createIndianPolice,
  createLushTree,
  createObstacle,
  createOheGantry,
  createPowerupMesh,
  createTrainCar,
  createVillageCottage,
  TRAIN_HEIGHT,
  TRAIN_LENGTH,
  TRAIN_WIDTH,
} from './models';
import { createTextureLibrary, TextureLibrary } from './textures';
import {
  AVATARS,
  AvatarId,
  BOARDS,
  BoardId,
  GamePhase,
  GraphicsQuality,
  HudSnapshot,
  MissionMetric,
  MissionProgress,
  NANCY_DRESS_COLORS,
  NANCY_DRESSES,
  NancyDressColorId,
  NancyDressId,
  ObstacleType,
  PowerupType,
  TrainVariant,
  ZONES,
  ZoneConfig,
} from './types';

const GTA_CINEMATIC_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.09 },
    uSaturation: { value: 1.14 },
    uVignette: { value: 0.34 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = max(texel.rgb, vec3(0.0));

      // Filmic shadow crush & midtone punch in linear HDR space
      col = pow(col, vec3(uContrast));

      // Subtle GTA dusk split-toning: cool steel shadows, warm amber highlights
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float highlightMask = clamp(lum / (lum + 0.55), 0.0, 1.0);
      vec3 shadowTint = vec3(0.90, 0.96, 1.08);
      vec3 highlightTint = vec3(1.07, 0.99, 0.90);
      col *= mix(shadowTint, highlightTint, highlightMask);

      // Cinematic saturation lift
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Subtle anamorphic lens vignette
      vec2 centered = vUv - 0.5;
      float vig = smoothstep(0.88, 0.25, dot(centered, centered) * 1.45);
      col *= mix(1.0 - uVignette, 1.0, vig);

      gl_FragColor = vec4(max(col, vec3(0.0)), texel.a);
    }
  `,
};

const LANE_X = [-3.0, 0, 3.0] as const;
const TRACK_TILE_LEN = 32;
const NUM_TRACK_TILES = 7;
const CHUNK_LEN = 36;
const NUM_CHUNKS = 6;
const ZONE_DISTANCE = 320; // Area changes every 320m: Station -> Village -> City -> River -> Cave!
const BASE_SPEED = 16.5;
const MAX_SPEED = 32.0;

const STORAGE_BEST_SCORE = 'desi_rail_best_score_v1';
const STORAGE_TOTAL_COINS = 'desi_rail_total_coins_v1';
const STORAGE_SELECTED_AVATAR = 'desi_rail_selected_avatar_v1';
const STORAGE_UNLOCKED_AVATARS = 'desi_rail_unlocked_avatars_v1';
const STORAGE_SELECTED_BOARD = 'desi_rail_selected_board_v1';
const STORAGE_UNLOCKED_BOARDS = 'desi_rail_unlocked_boards_v1';
const STORAGE_PERM_MULT = 'desi_rail_perm_mult_v1';
const STORAGE_MISSION_LEVEL = 'desi_rail_mission_level_v1';
const STORAGE_MISSIONS = 'desi_rail_missions_v1';
const STORAGE_GRAPHICS_QUALITY = 'desi_rail_graphics_v1';
const STORAGE_PLAYER_LEVEL = 'desi_rail_player_level_v1';
const STORAGE_PLAYER_XP = 'desi_rail_player_xp_v1';
const STORAGE_NANCY_DRESS = 'desi_rail_nancy_dress_v1';
const STORAGE_NANCY_DRESS_COLOR = 'desi_rail_nancy_dress_color_v1';

function createMissionSet(level: number): MissionProgress[] {
  const s = Math.max(1, level);
  const templates: Array<{
    metric: MissionMetric;
    label: (t: number) => string;
    base: number;
    step: number;
  }> = [
    { metric: 'coins_run', label: (t) => `Collect ${t} coins in 1 run`, base: 35, step: 20 },
    { metric: 'jumps_total', label: (t) => `Jump ${t} times`, base: 14, step: 8 },
    { metric: 'distance_run', label: (t) => `Run ${t}m in 1 run`, base: 320, step: 180 },
    { metric: 'slides_total', label: (t) => `Slide ${t} times`, base: 10, step: 6 },
    { metric: 'powerups_total', label: (t) => `Pick up ${t} powerups`, base: 3, step: 2 },
    { metric: 'skateboards_total', label: (t) => `Ride skateboard ${t} times`, base: 2, step: 1 },
    { metric: 'close_calls_total', label: (t) => `Score ${t} close calls`, base: 4, step: 3 },
  ];

  const offset = ((s - 1) * 3) % templates.length;
  const set: MissionProgress[] = [];
  for (let i = 0; i < 3; i++) {
    const tpl = templates[(offset + i * 2) % templates.length];
    const target = tpl.base + Math.floor((s - 1) / 2) * tpl.step;
    set.push({
      id: `m_${s}_${i}_${tpl.metric}`,
      label: tpl.label(target),
      metric: tpl.metric,
      target,
      current: 0,
      completed: false,
    });
  }
  return set;
}

// Pre-allocated math helpers (zero GC in loop)
const _v3 = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _targetFogColor = new THREE.Color();
const _targetSunColor = new THREE.Color();
const _targetHemiSky = new THREE.Color();
const _targetHemiGround = new THREE.Color();
const _targetSkyTint = new THREE.Color();

interface ActiveTrain {
  mesh: THREE.Group;
  lane: number;
  z: number;
  hasRamp: boolean;
  moving: boolean;
  speedOffset: number;
  hornPlayed: boolean;
}

interface ActiveObstacle {
  mesh: THREE.Group;
  type: ObstacleType;
  lane: number;
  z: number;
}

interface ActiveCoin {
  mesh: THREE.Group;
  lane: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  magnetized: boolean;
}

interface ActivePowerup {
  mesh: THREE.Group;
  type: PowerupType;
  lane: number;
  y: number;
  z: number;
  collected: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface SceneryChunk {
  group: THREE.Group;
  z: number;
  zoneIdx: number;
}

interface SkyCloud {
  mesh: THREE.Group;
  speedX: number;
  baseY: number;
  baseZ: number;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private tex: TextureLibrary;
  private isSoftwareGl: boolean;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private caveLight!: THREE.PointLight;
  private fog!: THREE.FogExp2;
  private skyDome!: THREE.Mesh;
  private skyDomeMat!: THREE.MeshBasicMaterial;
  private sunHalo!: THREE.Mesh;
  private envTexture: THREE.Texture | null = null;
  private maxAnisotropy = 1;
  private clouds: SkyCloud[] = [];

  private hero!: CharacterRig;
  private police!: CharacterRig;
  private titleTrain!: THREE.Group;
  private titleDecoyTrain!: THREE.Group;

  private trackTiles: THREE.Mesh[] = [];
  private trackMat!: THREE.MeshPhysicalMaterial;
  private railMeshes: THREE.Mesh[] = [];
  private sceneryChunks: SceneryChunk[] = [];
  private oheGantries: THREE.Group[] = [];

  private composer: EffectComposer | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private trains: ActiveTrain[] = [];
  private obstacles: ActiveObstacle[] = [];
  private coins: ActiveCoin[] = [];
  private powerups: ActivePowerup[] = [];
  private particles: Particle[] = [];

  private particleGeo = new THREE.SphereGeometry(0.08, 6, 6);
  private particleMats: THREE.MeshBasicMaterial[] = [];

  // Game Loop State
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  // Gameplay State
  private phase: GamePhase = 'TITLE';
  private introTimer = 0;
  private sprayTimer = 0;

  private score = 0;
  private distance = 0;
  private runCoins = 0;
  private totalCoins = 0;
  private highScore = 0;
  private isNewRecord = false;
  private crashReason = '';

  private selectedAvatarId: AvatarId = 'nancy';
  private unlockedAvatars: AvatarId[] = ['nancy'];
  private selectedDressId: NancyDressId = 'street_hoodie';
  private selectedDressColorId: NancyDressColorId = 'ruby';
  private customisePreview = false;
  private selectedBoardId: BoardId = 'desi_surf';
  private unlockedBoards: BoardId[] = ['desi_surf'];
  private permanentMultiplier = 1;
  private missionSetLevel = 1;
  private playerLevel = 1;
  private playerXp = 0;
  private missions: MissionProgress[] = createMissionSet(1);
  private customModelName: string | null = null;
  private customModelBuffer: ArrayBuffer | null = null;
  private customModelFlipped = true;
  private customModelMode: 'clips' | 'bones' | 'mesh' | null = null;
  private avatarModelCache = new Map<string, ArrayBuffer>();
  private avatarLoadSeq = 0;
  private graphicsQuality: GraphicsQuality = 'high';
  private dailyRewardRecord: PersistedDailyReward = {
    lastClaimDate: null,
    streakCount: 0,
    lastClaimedAmount: 0,
  };

  private worldSpeed = BASE_SPEED;
  private currentZoneIdx = 0;
  private zoneBanner: string | null = null;
  private zoneBannerTimer = 0;
  private eventBanner: string | null = null;
  private eventBannerTimer = 0;

  // Player Physics
  private playerLane = 1;
  private prevLane = 1;
  private playerX = 0;
  private playerY = 0;
  private playerVy = 0;
  private groundY = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private rollTimer = 0;
  private laneTilt = 0;
  private invulnTimer = 0;
  private runPhase = 0;
  private landingSquash = 0;
  private prevFootSide = 1;

  // Input Buffering
  private jumpBufferTimer = 0;
  private rollBufferTimer = 0;
  private laneBufferDir = 0;
  private laneBufferTimer = 0;

  // Police Pursuit State
  private policeAlertTimer = 0;
  private policeZ = 3.6;
  private policeX = 0;

  // Powerups, Skateboard & Run Tracking
  private magnetTimer = 0;
  private multiplierTimer = 0;
  private jetpackTimer = 0;
  private jetpackCoinTimer = 0;
  private sneakersTimer = 0;
  private skateboardTimer = 0;
  private skateboardCooldown = 0;
  private revivesUsed = 0;
  private bankedRunCoins = 0;
  private closeCallsRun = 0;
  private newRecordNotified = false;
  private closeCallTagged = new WeakSet<object>();

  // Spawner Cursor
  private nextSpawnZ = -34;
  private spawnCounter = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // Load persisted stats, avatars, boards & missions
    try {
      this.highScore = Number(localStorage.getItem(STORAGE_BEST_SCORE) || '0') || 0;
      this.totalCoins = Number(localStorage.getItem(STORAGE_TOTAL_COINS) || '0') || 0;
      this.selectedAvatarId = 'nancy';
      this.unlockedAvatars = ['nancy'];

      const savedBoard = localStorage.getItem(STORAGE_SELECTED_BOARD) as BoardId | null;
      const savedBoards = localStorage.getItem(STORAGE_UNLOCKED_BOARDS);
      if (savedBoards) {
        const parsedBoards = JSON.parse(savedBoards) as BoardId[];
        if (Array.isArray(parsedBoards) && parsedBoards.includes('desi_surf')) {
          this.unlockedBoards = parsedBoards;
        }
      }
      if (savedBoard && this.unlockedBoards.includes(savedBoard)) {
        this.selectedBoardId = savedBoard;
      }

      const savedMult = Number(localStorage.getItem(STORAGE_PERM_MULT) || '1') || 1;
      this.permanentMultiplier = Math.max(1, savedMult);
      const savedLevel = Number(localStorage.getItem(STORAGE_MISSION_LEVEL) || '1') || 1;
      this.missionSetLevel = Math.max(1, savedLevel);
      const savedMissions = localStorage.getItem(STORAGE_MISSIONS);
      if (savedMissions) {
        const parsedMissions = JSON.parse(savedMissions) as MissionProgress[];
        if (Array.isArray(parsedMissions) && parsedMissions.length === 3) {
          this.missions = parsedMissions;
        } else {
          this.missions = createMissionSet(this.missionSetLevel);
        }
      }
      this.dailyRewardRecord = loadPersistedDailyReward();

      const savedPlayerLevel = Number(localStorage.getItem(STORAGE_PLAYER_LEVEL) || '1') || 1;
      this.playerLevel = Math.max(1, Math.floor(savedPlayerLevel));
      const savedPlayerXp = Number(localStorage.getItem(STORAGE_PLAYER_XP) || '0') || 0;
      this.playerXp = Math.max(0, Math.floor(savedPlayerXp));

      const savedDress = localStorage.getItem(STORAGE_NANCY_DRESS) as NancyDressId | null;
      if (savedDress && NANCY_DRESSES.some((d) => d.id === savedDress)) {
        this.selectedDressId = savedDress;
      }
      const savedDressColor = localStorage.getItem(STORAGE_NANCY_DRESS_COLOR) as NancyDressColorId | null;
      if (savedDressColor && NANCY_DRESS_COLORS.some((c) => c.id === savedDressColor)) {
        this.selectedDressColorId = savedDressColor;
      }
    } catch {
      this.highScore = 0;
      this.totalCoins = 0;
    }

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    try {
      const savedQuality = localStorage.getItem(STORAGE_GRAPHICS_QUALITY) as GraphicsQuality | null;
      if (
        savedQuality === 'ultra' ||
        savedQuality === 'high' ||
        savedQuality === 'medium' ||
        savedQuality === 'low' ||
        savedQuality === 'super_low'
      ) {
        this.graphicsQuality = savedQuality;
      } else {
        this.graphicsQuality = this.isSoftwareGl ? 'medium' : 'high';
      }
    } catch {
      this.graphicsQuality = this.isSoftwareGl ? 'medium' : 'high';
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 480);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    // Bright Blue Subway-Surfers Sky Scene & Atmosphere
    this.scene = new THREE.Scene();
    const initZone = ZONES[0];
    this.scene.background = new THREE.Color(initZone.skyHorizon);
    this.fog = new THREE.FogExp2(initZone.fogColor, initZone.fogDensity);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 240);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.tex = createTextureLibrary(this.maxAnisotropy);

    [0xfacc15, 0xf97316, 0x06b6d4, 0xec4899, 0xe2e8f0].forEach((col) => {
      this.particleMats.push(new THREE.MeshBasicMaterial({ color: col }));
    });

    this.setupLighting(initZone);
    this.setupBlueSkyAndClouds();
    this.buildWorldBase();
    this.setupActors();
    this.setupPostProcessing(width, height);
    this.applyGraphicsQuality();
    this.setupTitleScene();
    this.rebuildHeroAvatar();
    void this.restoreSavedCustomModel();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.emitHud();
    this.startLoop();
  }

  private setupPostProcessing(width: number, height: number) {
    if (this.isSoftwareGl) return;
    this.composerTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(this.renderer, this.composerTarget);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.composer.setSize(width, height);

    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.36, 0.48, 0.86);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new ShaderPass(GTA_CINEMATIC_SHADER));
    this.composer.addPass(new OutputPass());
  }

  private setupLighting(zone: ZoneConfig) {
    this.hemiLight = new THREE.HemisphereLight(zone.hemiSky, zone.hemiGround, zone.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(zone.sunColor, zone.sunIntensity);
    this.sunLight.position.set(22, 24, 10);
    this.sunLight.target.position.set(0, 0, -14);
    this.scene.add(this.sunLight.target);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 2048;
      this.sunLight.shadow.mapSize.height = 2048;
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 90;
      this.sunLight.shadow.camera.left = -18;
      this.sunLight.shadow.camera.right = 18;
      this.sunLight.shadow.camera.top = 26;
      this.sunLight.shadow.camera.bottom = -22;
      this.sunLight.shadow.bias = -0.0004;
      this.sunLight.shadow.normalBias = 0.022;
      this.sunLight.shadow.radius = 2.5;
    }
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.7);
    this.rimLight.position.set(-14, 12, -20);
    this.scene.add(this.rimLight);

    // Warm sodium tunnel glow that activates inside Sahyadri Cave
    this.caveLight = new THREE.PointLight(0xff9e2c, 0, 30, 1.4);
    this.caveLight.position.set(0, 5.2, -6);
    this.scene.add(this.caveLight);
  }

  private setupBlueSkyAndClouds() {
    // Rich Blue Gradient Sky Dome (never overridden by fog)
    const skyGeo = new THREE.SphereGeometry(180, 24, 16);
    this.skyDomeMat = new THREE.MeshBasicMaterial({
      map: this.tex.skyGradient,
      side: THREE.BackSide,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyDomeMat);
    this.scene.add(this.skyDome);

    // Warm Golden Atmospheric Sun Halo in upper sky
    const sunHaloMat = new THREE.MeshBasicMaterial({
      map: this.tex.sunGlow,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    this.sunHalo = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), sunHaloMat);
    this.sunHalo.position.set(28, 38, -135);
    this.scene.add(this.sunHalo);

    // Real-Life Soft Volumetric Cumulus Clouds drifting across the blue sky
    const cloudPlacements = [
      { x: -30, y: 21, z: -72, scale: 1.45, speed: 0.65 },
      { x: 16, y: 26, z: -96, scale: 1.85, speed: 0.48 },
      { x: -10, y: 19, z: -116, scale: 1.7, speed: 0.58 },
      { x: 34, y: 22, z: -84, scale: 1.5, speed: 0.72 },
      { x: -42, y: 28, z: -130, scale: 2.0, speed: 0.42 },
      { x: 4, y: 24, z: -64, scale: 1.25, speed: 0.6 },
      { x: 42, y: 25, z: -140, scale: 2.1, speed: 0.5 },
    ];

    cloudPlacements.forEach((cp, idx) => {
      const cMesh = createCloudCluster(this.tex, idx);
      cMesh.position.set(cp.x, cp.y, cp.z);
      cMesh.scale.setScalar(cp.scale);
      this.scene.add(cMesh);
      this.clouds.push({
        mesh: cMesh,
        speedX: cp.speed,
        baseY: cp.y,
        baseZ: cp.z,
      });
    });
  }

  private buildWorldBase() {
    // Ground Ballast & 3 Railway Track Tiles + Gleaming 3D Steel I-Rails!
    const trackGeo = new THREE.PlaneGeometry(10.6, TRACK_TILE_LEN);
    this.trackMat = new THREE.MeshPhysicalMaterial({
      map: this.tex.trackColor,
      bumpMap: this.tex.trackBump,
      bumpScale: 0.08,
      roughness: 0.84,
      metalness: 0.16,
      clearcoat: 0,
      clearcoatRoughness: 0.25,
    });
    const railGeo = new THREE.BoxGeometry(0.08, 0.085, TRACK_TILE_LEN);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xdbe3ec,
      roughness: 0.14,
      metalness: 0.94,
      envMapIntensity: 1.75,
    });

    for (let i = 0; i < NUM_TRACK_TILES; i++) {
      const tile = new THREE.Mesh(trackGeo, this.trackMat);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(0, 0.02, 16 - i * TRACK_TILE_LEN);
      tile.receiveShadow = true;

      // 6 physical 3D gleaming steel rails across the 3 railway lanes (rotated -90 X -> local Y is world +Z, local Z is world +Y!)
      LANE_X.forEach((lx) => {
        [-0.78, 0.78].forEach((offset) => {
          const rail = new THREE.Mesh(railGeo, railMat);
          rail.rotation.x = Math.PI / 2;
          rail.position.set(lx + offset, 0, 0.042);
          rail.castShadow = true;
          rail.receiveShadow = true;
          tile.add(rail);
          this.railMeshes.push(rail);
        });
      });

      this.scene.add(tile);
      this.trackTiles.push(tile);
    }

    // Overhead Electric (OHE) Gantries
    for (let i = 0; i < 6; i++) {
      const gantry = createOheGantry();
      gantry.position.set(0, 0, 8 - i * 32);
      this.scene.add(gantry);
      this.oheGantries.push(gantry);
    }

    // Scenery Chunks flanking both sides of the railway yard
    for (let i = 0; i < NUM_CHUNKS; i++) {
      const chunk = this.createSceneryChunk(0, 10 - i * CHUNK_LEN);
      this.scene.add(chunk.group);
      this.sceneryChunks.push(chunk);
    }
  }

  private createSceneryChunk(zoneIdx: number, zPos: number): SceneryChunk {
    const zone = ZONES[zoneIdx];
    const group = new THREE.Group();
    group.position.z = zPos;

    if (zone.id === 'station') {
      // 1. INDIAN RAILWAY STATION: Tactile Bump-Mapped Platforms + Overhead Steel Shed + Warm Station Lamps + Nameboard
      const platGeo = new THREE.BoxGeometry(7.2, 1.05, CHUNK_LEN);
      const platMat = new THREE.MeshStandardMaterial({
        map: this.tex.platformTop,
        bumpMap: this.tex.platformBump,
        bumpScale: 0.045,
        roughness: 0.76,
      });
      const wallMat = new THREE.MeshStandardMaterial({ color: zone.platformWallColor, roughness: 0.85 });
      const shedRoofMat = new THREE.MeshStandardMaterial({
        color: 0x1e40af,
        roughness: 0.38,
        metalness: 0.48,
        envMapIntensity: 1.25,
      });
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.76 });
      const lampMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfbbf24,
        emissiveIntensity: 1.5,
      });

      [-8.7, 8.7].forEach((px, sideIdx) => {
        const plat = new THREE.Mesh(platGeo, [wallMat, wallMat, platMat, wallMat, wallMat, wallMat]);
        plat.position.set(px, 0.52, 0);
        plat.receiveShadow = true;
        group.add(plat);

        const side = sideIdx === 0 ? -1 : 1;

        // Station Tin Shed Canopy, Pillars & Warm Platform Lamps
        [-10, 6].forEach((pz) => {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.4, 8), steelMat);
          pillar.position.set(side * 7.8, 3.2, pz);
          pillar.castShadow = true;
          group.add(pillar);

          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 1.1), lampMat);
          lamp.position.set(side * 7.2, 5.15, pz);
          group.add(lamp);
        });
        const shed = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, CHUNK_LEN - 2), shedRoofMat);
        shed.position.set(side * 8.6, 5.4, 0);
        shed.rotation.z = side * -0.14;
        shed.castShadow = true;
        shed.receiveShadow = true;
        group.add(shed);

        // Classic Indian Railway Platform Bench
        const bench = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.45, 2.5),
          new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 })
        );
        bench.position.set(side * 6.9, 1.27, -2);
        bench.castShadow = true;
        bench.receiveShadow = true;
        group.add(bench);

        // Textured Indian City/Station Backdrop Building
        const bgHouse = createIndianCityHouse(this.tex, sideIdx + 1, side);
        bgHouse.position.set(side * 14.5, 0, -4);
        group.add(bgHouse);

        // Yellow Station Board
        const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), steelMat);
        signPost.position.set(side * 6.4, 2.2, 10);
        signPost.castShadow = true;
        group.add(signPost);

        const board = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.1, 2.6),
          new THREE.MeshStandardMaterial({ map: this.tex.stationBoards[zone.id], roughness: 0.42 })
        );
        board.position.set(side * 6.35, 3.25, 10);
        board.rotation.y = side * -0.25;
        board.castShadow = true;
        group.add(board);
      });

      // Sub-floor earth under station
      const earth = new THREE.Mesh(
        new THREE.PlaneGeometry(140, CHUNK_LEN),
        new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.95 })
      );
      earth.rotation.x = -Math.PI / 2;
      earth.position.y = -0.05;
      earth.receiveShadow = true;
      group.add(earth);
    } else if (zone.id === 'village') {
      // 2. DESI VILLAGE: Lush Green Fields + Khaprel Cottages + Mango/Coconut Trees!
      const fieldMat = new THREE.MeshStandardMaterial({ map: this.tex.villageField, roughness: 0.92 });
      const field = new THREE.Mesh(new THREE.PlaneGeometry(140, CHUNK_LEN), fieldMat);
      field.rotation.x = -Math.PI / 2;
      field.position.y = -0.04;
      field.receiveShadow = true;
      group.add(field);

      // Stone ballast shoulder on edges of track
      const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
      [-5.6, 5.6].forEach((sx) => {
        const bank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, CHUNK_LEN), shoulderMat);
        bank.position.set(sx, 0.08, 0);
        bank.receiveShadow = true;
        group.add(bank);
      });

      [-1, 1].forEach((side, idx) => {
        const cottage1 = createVillageCottage(this.tex);
        cottage1.position.set(side * 10.6, 0, -7);
        cottage1.rotation.y = side * -Math.PI / 2;
        group.add(cottage1);

        const cottage2 = createVillageCottage(this.tex);
        cottage2.position.set(side * 12.2, 0, 10);
        cottage2.rotation.y = side * -Math.PI / 2 + 0.15;
        group.add(cottage2);

        const tree1 = createLushTree(idx % 2 === 0);
        tree1.position.set(side * 8.0, 0, 2);
        group.add(tree1);

        const tree2 = createLushTree(idx % 2 !== 0);
        tree2.position.set(side * 14.5, 0, -13);
        group.add(tree2);

        // Gramin Halt Board
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8),
          new THREE.MeshStandardMaterial({ color: 0x334155 })
        );
        pole.position.set(side * 6.2, 1.5, 13);
        pole.castShadow = true;
        group.add(pole);
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.1, 2.6),
          new THREE.MeshStandardMaterial({ map: this.tex.stationBoards[zone.id], roughness: 0.45 })
        );
        board.position.set(side * 6.15, 2.6, 13);
        board.rotation.y = side * -0.25;
        board.castShadow = true;
        group.add(board);
      });
    } else if (zone.id === 'city') {
      // 3. INDIAN CITY / BAZAAR: Multi-Story Textured Flats + Balconies + Shops + Water Tanks!
      const roadMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, CHUNK_LEN), roadMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.04;
      ground.receiveShadow = true;
      group.add(ground);

      // Concrete compound boundary wall beside railway tracks
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 });
      [-5.9, 5.9].forEach((wx) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, CHUNK_LEN), wallMat);
        wall.position.set(wx, 0.62, 0);
        wall.castShadow = true;
        wall.receiveShadow = true;
        group.add(wall);
      });

      [-1, 1].forEach((side, sIdx) => {
        for (let b = 0; b < 2; b++) {
          const bz = -CHUNK_LEN / 4 + b * (CHUNK_LEN / 2);
          const house = createIndianCityHouse(this.tex, sIdx + b * 2, side as -1 | 1);
          house.position.set(side * 10.6, 0, bz);
          group.add(house);
        }

        // Farther background taller city flats for rich urban skyline depth
        const tallBg = createIndianCityHouse(this.tex, sIdx + 1, side as -1 | 1);
        tallBg.scale.set(1.1, 1.35, 1.1);
        tallBg.position.set(side * 18.8, 0, 2);
        group.add(tallBg);
      });
    } else if (zone.id === 'cave') {
      // 5. SAHYADRI MOUNTAIN CAVE TUNNEL: Chiseled Basalt Rock Walls, High Vaulted Arch, Stone Ribs & Warm Lamps!
      const rockMat = new THREE.MeshStandardMaterial({
        map: this.tex.caveRock,
        bumpMap: this.tex.caveRockBump,
        bumpScale: 0.14,
        roughness: 0.92,
        metalness: 0.08,
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.85,
        metalness: 0.15,
      });
      const caveFloorMat = new THREE.MeshStandardMaterial({
        color: 0x1e1b18,
        roughness: 0.95,
      });
      const amberLampMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf97316,
        emissiveIntensity: 2.2,
      });

      // Dark damp rocky cavern subfloor
      const caveFloor = new THREE.Mesh(new THREE.PlaneGeometry(40, CHUNK_LEN), caveFloorMat);
      caveFloor.rotation.x = -Math.PI / 2;
      caveFloor.position.y = -0.04;
      caveFloor.receiveShadow = true;
      group.add(caveFloor);

      // Left & Right Chiseled Rock Cavern Walls (inner faces at x = ±5.8)
      [-12.8, 12.8].forEach((wx) => {
        const rockWall = new THREE.Mesh(new THREE.BoxGeometry(14, 11, CHUNK_LEN), rockMat);
        rockWall.position.set(wx, 5.4, 0);
        rockWall.castShadow = true;
        rockWall.receiveShadow = true;
        group.add(rockWall);
      });

      // High Vaulted Basalt Tunnel Ceiling Arch (clears trains + jumps + OHE wires smoothly)
      const archGeo = new THREE.CylinderGeometry(6.4, 6.4, CHUNK_LEN, 22, 1, true, Math.PI * 0.5, Math.PI);
      const arch = new THREE.Mesh(
        archGeo,
        new THREE.MeshStandardMaterial({
          map: this.tex.caveRock,
          bumpMap: this.tex.caveRockBump,
          bumpScale: 0.14,
          roughness: 0.92,
          side: THREE.BackSide,
        })
      );
      arch.rotation.x = Math.PI / 2;
      arch.position.set(0, 2.7, 0);
      arch.receiveShadow = true;
      group.add(arch);

      // Reinforced Arch Ribs, Hanging Rock Stalactites & Warm Sodium Wall Lamps
      [-9, 9].forEach((tz) => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(6.18, 0.34, 8, 24, Math.PI), ribMat);
        rib.position.set(0, 2.7, tz);
        rib.castShadow = true;
        rib.receiveShadow = true;
        group.add(rib);

        [-1, 1].forEach((side) => {
          const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.9), ribMat);
          fixture.position.set(side * 5.65, 4.35, tz);
          group.add(fixture);

          const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.72), amberLampMat);
          lamp.position.set(side * 5.46, 4.3, tz);
          group.add(lamp);

          const stalactite = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 6), rockMat);
          stalactite.rotation.x = Math.PI;
          stalactite.position.set(side * 4.5, 7.25, tz + 4.5);
          stalactite.castShadow = true;
          group.add(stalactite);
        });
      });

      [-1, 1].forEach((side) => {
        const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8), ribMat);
        signPost.position.set(side * 5.5, 1.5, 0);
        group.add(signPost);

        const board = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.05, 2.5),
          new THREE.MeshStandardMaterial({ map: this.tex.stationBoards[zone.id], roughness: 0.42 })
        );
        board.position.set(side * 5.42, 2.55, 0);
        board.rotation.y = side * -0.18;
        group.add(board);
      });
    } else {
      // 4. RIVER BRIDGE (GANGA BRIDGE): Rippling Reflective Water Below + Elevated Steel Truss Viaduct!
      const waterMat = new THREE.MeshStandardMaterial({
        map: this.tex.riverWater,
        bumpMap: this.tex.riverBump,
        bumpScale: 0.08,
        roughness: 0.12,
        metalness: 0.45,
        envMapIntensity: 1.6,
      });
      const river = new THREE.Mesh(new THREE.PlaneGeometry(150, CHUNK_LEN), waterMat);
      river.rotation.x = -Math.PI / 2;
      river.position.y = -4.2;
      river.receiveShadow = true;
      group.add(river);

      // Bridge concrete deck under the 3 tracks + stone river piers plunging into water!
      const deckMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.7, CHUNK_LEN), deckMat);
      deck.position.set(0, -0.36, 0);
      deck.receiveShadow = true;
      group.add(deck);

      // Steel Bridge Guardrails & Overhead Red-Steel Truss Arch!
      const bridgeSteel = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4, metalness: 0.65 });
      [-5.5, 5.5].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.1, CHUNK_LEN), bridgeSteel);
        rail.position.set(rx, 0.55, 0);
        rail.castShadow = true;
        rail.receiveShadow = true;
        group.add(rail);

        // Stone/Concrete river pier supporting the viaduct
        const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.4, 2.8), deckMat);
        pier.position.set(rx * 0.75, -2.5, 0);
        pier.castShadow = true;
        group.add(pier);
      });

      // Overhead Steel Truss Portal Frame every chunk
      [-9, 9].forEach((tz) => {
        [-5.5, 5.5].forEach((tx) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), bridgeSteel);
          post.position.set(tx, 3.8, tz);
          post.castShadow = true;
          group.add(post);
        });
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.5, 0.48), bridgeSteel);
        topBeam.position.set(0, 7.5, tz);
        topBeam.castShadow = true;
        group.add(topBeam);
      });
    }

    return { group, z: zPos, zoneIdx };
  }

  private setupActors() {
    this.hero = createHeroRunner(this.tex, this.selectedAvatarId, this.selectedBoardId);
    // Keep placeholder hidden briefly until Nancy's 3D GLB model finishes loading
    this.hero.root.visible = false;
    this.scene.add(this.hero.root);

    this.police = createIndianPolice(this.tex);
    this.scene.add(this.police.root);

    // Title Screen Graffiti Train (Left) + Tejas Saffron-Maroon Express (Right)
    this.titleTrain = createTrainCar(this.tex, 'icf_blue', false, true);
    this.titleTrain.position.set(LANE_X[0], 0, -2.5);
    this.scene.add(this.titleTrain);

    this.titleDecoyTrain = createTrainCar(this.tex, 'tejas_orange', false, false);
    this.titleDecoyTrain.position.set(LANE_X[2], 0, -14.5);
    this.scene.add(this.titleDecoyTrain);
  }

  private rebuildHeroAvatar() {
    if (this.customModelBuffer && this.customModelName) {
      void this.applyCustomHeroBuffer(
        this.customModelName,
        this.customModelBuffer,
        this.customModelFlipped,
        false
      );
      return;
    }

    const avatarCfg = AVATARS.find((a) => a.id === this.selectedAvatarId);
    if (avatarCfg?.modelUrl) {
      const seq = ++this.avatarLoadSeq;
      void this.loadBuiltInModelAvatar(avatarCfg.id, avatarCfg.modelUrl, seq);
      return;
    }

    this.avatarLoadSeq++;
    const prevPos = this.hero.root.position.clone();
    const prevRot = this.hero.root.rotation.clone();
    this.hero.customController?.dispose();
    this.scene.remove(this.hero.root);
    this.disposeGroupGeometries(this.hero.root);
    this.hero = createHeroRunner(this.tex, this.selectedAvatarId, this.selectedBoardId);
    this.hero.root.position.copy(prevPos);
    this.hero.root.rotation.copy(prevRot);
    if (this.hero.sprayCan) {
      this.hero.sprayCan.visible = this.phase === 'TITLE';
    }
    if (this.hero.dizzyStars) {
      this.hero.dizzyStars.visible = this.phase === 'GAME_OVER';
    }
    if (this.hero.jetpack) {
      this.hero.jetpack.visible = this.jetpackTimer > 0;
    }
    this.scene.add(this.hero.root);
  }

  private async loadBuiltInModelAvatar(avatarId: AvatarId, url: string, seq: number) {
    try {
      let buf = this.avatarModelCache.get(url);
      if (!buf) {
        const res = await fetch(url);
        if (!res.ok) return;
        buf = await res.arrayBuffer();
        this.avatarModelCache.set(url, buf);
      }
      if (
        this.disposed ||
        seq !== this.avatarLoadSeq ||
        this.customModelBuffer !== null ||
        this.selectedAvatarId !== avatarId
      ) {
        return;
      }
      const rig = await createCustomHeroFromBuffer(
        buf.slice(0),
        this.tex,
        this.selectedBoardId,
        true,
        this.selectedDressId,
        this.selectedDressColorId
      );
      if (
        this.disposed ||
        seq !== this.avatarLoadSeq ||
        this.customModelBuffer !== null ||
        this.selectedAvatarId !== avatarId
      ) {
        rig.customController?.dispose();
        this.disposeGroupGeometries(rig.root);
        return;
      }
      const prevPos = this.hero.root.position.clone();
      const prevRot = this.hero.root.rotation.clone();
      this.hero.customController?.dispose();
      this.scene.remove(this.hero.root);
      this.disposeGroupGeometries(this.hero.root);

      this.hero = rig;
      this.hero.root.position.copy(prevPos);
      this.hero.root.rotation.copy(prevRot);
      if (this.hero.dizzyStars) {
        this.hero.dizzyStars.visible = this.phase === 'GAME_OVER';
      }
      if (this.hero.jetpack) {
        this.hero.jetpack.visible = this.jetpackTimer > 0;
      }
      if (this.hero.skateboard) {
        this.hero.skateboard.visible =
          this.phase === 'PLAYING' && this.skateboardTimer > 0 && this.jetpackTimer <= 0;
      }
      this.scene.add(this.hero.root);
    } catch {
      this.hero.root.visible = true;
    }
  }

  private async restoreSavedCustomModel() {
    const saved = await loadCustomGlb();
    if (!saved || this.disposed) return;
    try {
      await this.applyCustomHeroBuffer(saved.name, saved.buffer, saved.flipFacing, false);
    } catch {
      await clearCustomGlb();
    }
  }

  private async applyCustomHeroBuffer(
    name: string,
    buffer: ArrayBuffer,
    flipFacing: boolean,
    persist: boolean
  ) {
    const rig = await createCustomHeroFromBuffer(
      buffer.slice(0),
      this.tex,
      this.selectedBoardId,
      flipFacing,
      this.selectedDressId,
      this.selectedDressColorId
    );
    if (this.disposed) {
      rig.customController?.dispose();
      this.disposeGroupGeometries(rig.root);
      return;
    }
    const prevPos = this.hero.root.position.clone();
    const prevRot = this.hero.root.rotation.clone();
    this.hero.customController?.dispose();
    this.scene.remove(this.hero.root);
    this.disposeGroupGeometries(this.hero.root);

    this.hero = rig;
    this.hero.root.position.copy(prevPos);
    this.hero.root.rotation.copy(prevRot);
    if (this.hero.dizzyStars) {
      this.hero.dizzyStars.visible = this.phase === 'GAME_OVER';
    }
    if (this.hero.jetpack) {
      this.hero.jetpack.visible = this.jetpackTimer > 0;
    }
    if (this.hero.skateboard) {
      this.hero.skateboard.visible = this.phase === 'PLAYING' && this.skateboardTimer > 0 && this.jetpackTimer <= 0;
    }
    this.scene.add(this.hero.root);

    this.customModelName = name;
    this.customModelBuffer = buffer;
    this.customModelFlipped = flipFacing;
    this.customModelMode = rig.customController?.mode ?? 'mesh';

    if (persist) {
      await saveCustomGlb({ name, buffer, flipFacing });
    }
    this.emitHud();
  }

  public async loadCustomModelFile(file: File): Promise<{ ok: boolean; error?: string }> {
    try {
      const buf = await file.arrayBuffer();
      await this.applyCustomHeroBuffer(file.name, buf, this.customModelFlipped, true);
      soundEngine.playUnlock();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse .glb/.gltf file. Try exporting a standard .glb from Sketchfab/Blender.' };
    }
  }

  public async toggleCustomModelFlip() {
    if (!this.customModelBuffer || !this.customModelName) return;
    const nextFlip = !this.customModelFlipped;
    await this.applyCustomHeroBuffer(this.customModelName, this.customModelBuffer, nextFlip, true);
    soundEngine.playLaneSwitch();
  }

  public async clearCustomModel() {
    this.customModelName = null;
    this.customModelBuffer = null;
    this.customModelMode = null;
    await clearCustomGlb();
    this.rebuildHeroAvatar();
    soundEngine.playLaneSwitch();
    this.emitHud();
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    this.graphicsQuality = quality;
    try {
      localStorage.setItem(STORAGE_GRAPHICS_QUALITY, quality);
    } catch {
      // ignore
    }
    this.applyGraphicsQuality();
    this.emitHud();
  }

  private applyGraphicsQuality() {
    const q = this.graphicsQuality;
    const width = Math.max(this.container.clientWidth, 240);
    const height = Math.max(this.container.clientHeight, 320);

    // 1. Pixel Ratio & Filmic Exposure (Ultra uses darker dramatic exposure!)
    const nativeDpr = window.devicePixelRatio || 1;
    const targetDpr =
      q === 'ultra' || q === 'high'
        ? Math.min(nativeDpr, 2)
        : q === 'medium'
          ? Math.min(nativeDpr, 1.35)
          : q === 'low'
            ? 1
            : 0.75;
    const appliedDpr = this.isSoftwareGl ? Math.min(targetDpr, 1) : targetDpr;
    this.renderer.setPixelRatio(appliedDpr);
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setPixelRatio(appliedDpr);
      this.composer.setSize(width, height);
    }
    this.renderer.toneMappingExposure =
      q === 'ultra' ? 0.9 : q === 'high' ? 1.15 : q === 'medium' ? 1.1 : 1.08;

    // 2. Real-Time Soft Shadows
    const shadowsEnabled = !this.isSoftwareGl && (q === 'ultra' || q === 'high' || q === 'medium');
    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.sunLight.castShadow = shadowsEnabled;
    if (shadowsEnabled) {
      const smSize = q === 'ultra' || q === 'high' ? 2048 : 1024;
      this.sunLight.shadow.radius = q === 'ultra' ? 1.45 : q === 'high' ? 2.5 : 1.5;
      if (this.sunLight.shadow.mapSize.width !== smSize) {
        this.sunLight.shadow.mapSize.set(smSize, smSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    // 3. IBL Reflections, GTA Damp Track Specular & Atmospheric Contrast (Ultra = GTA Dusk Realism!)
    const useEnv = q === 'ultra' || q === 'high' || q === 'medium';
    this.scene.environment = useEnv ? this.envTexture : null;
    this.scene.environmentIntensity = q === 'ultra' ? 0.24 : q === 'high' ? 0.68 : 0.85;
    this.scene.fog = q === 'super_low' ? null : this.fog;

    if (this.trackMat) {
      if (q === 'ultra') {
        // Damp rain-slicked railway ballast & ties catching reflections in GTA Ultra mode
        this.trackMat.clearcoat = 0.68;
        this.trackMat.clearcoatRoughness = 0.22;
        this.trackMat.roughness = 0.45;
        this.trackMat.metalness = 0.26;
        this.trackMat.envMapIntensity = 1.65;
      } else {
        this.trackMat.clearcoat = 0;
        this.trackMat.roughness = 0.84;
        this.trackMat.metalness = 0.16;
        this.trackMat.envMapIntensity = 1.0;
      }
      this.trackMat.needsUpdate = true;
    }

    const zc = ZONES[this.currentZoneIdx];
    const isCave = zc.id === 'cave';
    this.hemiLight.intensity =
      q === 'ultra'
        ? zc.hemiIntensity * 0.22
        : q === 'high'
          ? zc.hemiIntensity * 0.72
          : useEnv
            ? zc.hemiIntensity
            : zc.hemiIntensity + 0.35;
    this.rimLight.color.setHex(q === 'ultra' ? 0x60a5fa : 0xbae6fd);
    this.rimLight.intensity =
      q === 'ultra' ? 1.55 : q === 'high' ? 0.78 : q === 'medium' ? 0.65 : 0.45;
    this.sunLight.intensity =
      q === 'ultra'
        ? zc.sunIntensity * 1.62
        : q === 'high'
          ? zc.sunIntensity * 1.28
          : zc.sunIntensity;

    // Immediate Fog & Sky Tint sync
    if (this.fog) {
      this.fog.color.setHex(zc.fogColor);
      if (q === 'ultra') {
        this.fog.color.multiplyScalar(0.42);
        this.fog.density = zc.fogDensity * 1.28;
      } else {
        this.fog.density = zc.fogDensity;
      }
    }
    if (this.skyDomeMat) {
      this.skyDomeMat.color.setHex(isCave ? 0x161d2b : q === 'ultra' ? 0x3b4d6e : 0xffffff);
    }
    if (this.caveLight) {
      this.caveLight.intensity = isCave ? (q === 'ultra' ? 32 : 20) : 0;
    }

    // 4. Sun Halo, Cumulus Clouds & 3D Steel Rails
    if (this.sunHalo) {
      this.sunHalo.visible = !isCave && (q === 'ultra' || q === 'high' || q === 'medium');
      this.sunHalo.scale.setScalar(q === 'ultra' ? 1.25 : 1.0);
    }
    const maxClouds =
      q === 'ultra' || q === 'high' ? this.clouds.length : q === 'medium' ? 5 : q === 'low' ? 3 : 0;
    this.clouds.forEach((c, idx) => {
      c.mesh.visible = !isCave && idx < maxClouds;
    });

    const showRails = q === 'ultra' || q === 'high' || q === 'medium';
    this.railMeshes.forEach((r) => {
      r.visible = showRails;
    });

    // 5. Texture Anisotropic Filtering
    const aniso =
      q === 'ultra' || q === 'high' ? this.maxAnisotropy : q === 'medium' ? Math.min(4, this.maxAnisotropy) : 1;
    this.tex.setAnisotropy(aniso);
  }

  public selectAvatar(id: AvatarId) {
    if (!this.unlockedAvatars.includes(id)) return;
    this.customModelName = null;
    this.customModelBuffer = null;
    this.customModelMode = null;
    void clearCustomGlb();
    this.selectedAvatarId = id;
    try {
      localStorage.setItem(STORAGE_SELECTED_AVATAR, id);
    } catch {
      // ignore
    }
    this.rebuildHeroAvatar();
    soundEngine.playLaneSwitch();
    this.emitHud();
  }

  public unlockAvatar(id: AvatarId): boolean {
    const cfg = AVATARS.find((a) => a.id === id);
    if (!cfg) return false;
    if (this.unlockedAvatars.includes(id)) {
      this.selectAvatar(id);
      return true;
    }
    if (this.totalCoins < cfg.cost) return false;

    this.totalCoins -= cfg.cost;
    this.unlockedAvatars = [...this.unlockedAvatars, id];
    this.selectedAvatarId = id;

    try {
      localStorage.setItem(STORAGE_TOTAL_COINS, String(this.totalCoins));
      localStorage.setItem(STORAGE_UNLOCKED_AVATARS, JSON.stringify(this.unlockedAvatars));
      localStorage.setItem(STORAGE_SELECTED_AVATAR, id);
    } catch {
      // ignore
    }

    this.rebuildHeroAvatar();
    soundEngine.playUnlock();
    this.emitHud();
    return true;
  }

  public selectBoard(id: BoardId) {
    if (!this.unlockedBoards.includes(id)) return;
    this.selectedBoardId = id;
    try {
      localStorage.setItem(STORAGE_SELECTED_BOARD, id);
    } catch {
      // ignore
    }
    this.rebuildHeroAvatar();
    soundEngine.playLaneSwitch();
    this.emitHud();
  }

  public unlockBoard(id: BoardId): boolean {
    const cfg = BOARDS.find((b) => b.id === id);
    if (!cfg) return false;
    if (this.unlockedBoards.includes(id)) {
      this.selectBoard(id);
      return true;
    }
    if (this.totalCoins < cfg.cost) return false;

    this.totalCoins -= cfg.cost;
    this.unlockedBoards = [...this.unlockedBoards, id];
    this.selectedBoardId = id;

    try {
      localStorage.setItem(STORAGE_TOTAL_COINS, String(this.totalCoins));
      localStorage.setItem(STORAGE_UNLOCKED_BOARDS, JSON.stringify(this.unlockedBoards));
      localStorage.setItem(STORAGE_SELECTED_BOARD, id);
    } catch {
      // ignore
    }

    this.rebuildHeroAvatar();
    soundEngine.playUnlock();
    this.emitHud();
    return true;
  }

  private showEvent(msg: string, dur = 2.2) {
    this.eventBanner = msg;
    this.eventBannerTimer = dur;
  }

  private saveMissions() {
    try {
      localStorage.setItem(STORAGE_MISSIONS, JSON.stringify(this.missions));
      localStorage.setItem(STORAGE_MISSION_LEVEL, String(this.missionSetLevel));
      localStorage.setItem(STORAGE_PERM_MULT, String(this.permanentMultiplier));
      localStorage.setItem(STORAGE_TOTAL_COINS, String(this.totalCoins));
    } catch {
      // ignore
    }
  }

  private getXpTargetForLevel(level: number): number {
    return 120 + (Math.max(1, level) - 1) * 80;
  }

  private awardXp(amount: number) {
    if (amount <= 0) return;
    this.playerXp += Math.floor(amount);
    let leveledUp = false;
    while (this.playerXp >= this.getXpTargetForLevel(this.playerLevel)) {
      this.playerXp -= this.getXpTargetForLevel(this.playerLevel);
      this.playerLevel++;
      leveledUp = true;
    }
    try {
      localStorage.setItem(STORAGE_PLAYER_LEVEL, String(this.playerLevel));
      localStorage.setItem(STORAGE_PLAYER_XP, String(this.playerXp));
    } catch {
      // ignore
    }
    if (leveledUp) {
      soundEngine.playUnlock();
      this.showEvent(`LEVEL UP! LEVEL ${this.playerLevel}`, 2.8);
    }
  }

  public setCustomisePreview(open: boolean) {
    this.customisePreview = open;
  }

  public selectNancyDress(dressId: NancyDressId) {
    if (!NANCY_DRESSES.some((d) => d.id === dressId)) return;
    this.selectedDressId = dressId;
    try {
      localStorage.setItem(STORAGE_NANCY_DRESS, dressId);
    } catch {
      // ignore
    }
    this.hero.applyDressStyle?.(this.selectedDressId, this.selectedDressColorId);
    soundEngine.playLaneSwitch();
    this.emitHud();
  }

  public selectNancyDressColor(colorId: NancyDressColorId) {
    if (!NANCY_DRESS_COLORS.some((c) => c.id === colorId)) return;
    this.selectedDressColorId = colorId;
    try {
      localStorage.setItem(STORAGE_NANCY_DRESS_COLOR, colorId);
    } catch {
      // ignore
    }
    this.hero.applyDressStyle?.(this.selectedDressId, this.selectedDressColorId);
    soundEngine.playLaneSwitch();
    this.emitHud();
  }

  private trackMission(metric: MissionMetric, value: number, isMaxInRun = false) {
    let changed = false;
    let newlyCompleted = false;

    for (const m of this.missions) {
      if (m.completed || m.metric !== metric) continue;
      const nextVal = isMaxInRun ? Math.max(m.current, value) : m.current + value;
      if (nextVal !== m.current) {
        m.current = Math.min(m.target, nextVal);
        changed = true;
        if (m.current >= m.target) {
          m.completed = true;
          newlyCompleted = true;
          this.showEvent(`MISSION DONE: ${m.label}!`);
        }
      }
    }

    if (newlyCompleted) {
      soundEngine.playMissionComplete();
      this.awardXp(25);
      if (this.missions.every((m) => m.completed)) {
        this.permanentMultiplier++;
        this.missionSetLevel++;
        this.totalCoins += 100;
        this.missions = createMissionSet(this.missionSetLevel);
        this.showEvent(`ALL MISSIONS CLEAR! ${this.permanentMultiplier}X MULT + ₹100`, 3.2);
      }
    }

    if (changed) {
      this.saveMissions();
    }
  }

  private setupTitleScene() {
    this.phase = 'TITLE';
    soundEngine.setMusicPlaying(false);
    this.clearDynamicEntities();

    // Reset scenery chunks to Station (index 0) on Title
    this.currentZoneIdx = 0;
    this.rebuildAllChunksForZone(0);
    this.applyGraphicsQuality();

    this.titleTrain.visible = true;
    this.titleTrain.position.set(LANE_X[0], 0, -2.5);
    this.titleDecoyTrain.visible = true;
    this.titleDecoyTrain.position.set(LANE_X[2], 0, -14.5);

    this.hero.root.position.set(-1.3, 0, 0.6);
    this.hero.root.rotation.set(0, Math.PI / 2, 0);
    this.hero.bodyPivot.position.y = 0;
    this.hero.bodyPivot.rotation.set(0, 0, 0);
    if (this.hero.sprayCan) this.hero.sprayCan.visible = true;
    if (this.hero.skateboard) this.hero.skateboard.visible = false;
    if (this.hero.jetpack) this.hero.jetpack.visible = false;
    if (this.hero.dizzyStars) this.hero.dizzyStars.visible = false;

    this.police.root.visible = true;
    this.police.root.position.set(1.65, 0, -7.2);
    this.police.root.rotation.set(0, 0.35, 0);
    this.police.bodyPivot.position.y = 0;
    this.police.bodyPivot.rotation.set(0, 0, 0);

    this.camera.position.set(2.4, 2.35, 5.2);
    this.camera.lookAt(-0.7, 1.5, -1.8);
  }

  private rebuildAllChunksForZone(zoneIdx: number) {
    for (let i = 0; i < this.sceneryChunks.length; i++) {
      const old = this.sceneryChunks[i];
      this.scene.remove(old.group);
      this.disposeGroupGeometries(old.group);
      const rebuilt = this.createSceneryChunk(zoneIdx, old.z);
      this.scene.add(rebuilt.group);
      this.sceneryChunks[i] = rebuilt;
    }
  }

  public startGame() {
    this.customisePreview = false;
    soundEngine.unlock();
    soundEngine.setMusicPlaying(false);
    this.clearDynamicEntities();

    this.score = 0;
    this.distance = 0;
    this.runCoins = 0;
    this.bankedRunCoins = 0;
    this.revivesUsed = 0;
    this.closeCallsRun = 0;
    this.newRecordNotified = false;
    this.closeCallTagged = new WeakSet<object>();
    this.isNewRecord = false;
    this.crashReason = '';
    this.worldSpeed = BASE_SPEED;
    this.currentZoneIdx = 0;
    this.rebuildAllChunksForZone(0);
    this.applyGraphicsQuality();
    this.zoneBanner = `${ZONES[0].hindiName} · ${ZONES[0].name}`;
    this.zoneBannerTimer = 2.6;
    this.eventBanner = null;
    this.eventBannerTimer = 0;

    this.playerLane = 1;
    this.prevLane = 1;
    this.playerX = -1.3;
    this.playerY = 0;
    this.playerVy = 0;
    this.groundY = 0;
    this.isGrounded = true;
    this.rollTimer = 0;
    this.laneTilt = 0;
    this.invulnTimer = 0;
    this.runPhase = 0;
    this.landingSquash = 0;
    this.prevFootSide = 1;
    this.hero.bodyPivot.position.set(0, 0, 0);
    this.jumpBufferTimer = 0;
    this.rollBufferTimer = 0;
    this.laneBufferDir = 0;
    this.laneBufferTimer = 0;

    this.policeAlertTimer = 5.0;
    this.policeZ = 3.2;
    this.policeX = 0.9;
    this.magnetTimer = 0;
    this.multiplierTimer = 0;
    this.jetpackTimer = 0;
    this.jetpackCoinTimer = 0;
    this.sneakersTimer = 0;
    this.skateboardTimer = 0;
    this.skateboardCooldown = 0;
    this.nextSpawnZ = -40;
    this.spawnCounter = 0;

    // Reset per-run mission trackers that aren't completed yet
    for (const m of this.missions) {
      if (!m.completed && (m.metric === 'coins_run' || m.metric === 'distance_run')) {
        m.current = 0;
      }
    }

    this.titleTrain.visible = true;
    this.titleTrain.position.set(LANE_X[0], 0, -2.5);
    this.titleDecoyTrain.visible = true;
    this.titleDecoyTrain.position.set(LANE_X[2], 0, -14.5);

    this.phase = 'INTRO_CHASE';
    this.introTimer = 1.25;
    if (this.hero.sprayCan) this.hero.sprayCan.visible = true;
    if (this.hero.skateboard) this.hero.skateboard.visible = false;
    if (this.hero.jetpack) this.hero.jetpack.visible = false;
    if (this.hero.dizzyStars) this.hero.dizzyStars.visible = false;
    this.hero.bodyPivot.rotation.set(0, 0, 0);

    soundEngine.playPoliceWhistle(true);
    this.spawnWaveAhead();
    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      soundEngine.setMusicPlaying(false);
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      soundEngine.setMusicPlaying(true);
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public returnToTitle() {
    this.setupTitleScene();
    this.emitHud();
  }

  public refreshDailyRewards() {
    this.emitHud();
  }

  public claimDailyReward(): number {
    const { grantedCoins, nextRecord } = claimDailyRewardRecord(this.dailyRewardRecord);
    if (grantedCoins <= 0) return 0;

    this.dailyRewardRecord = nextRecord;
    savePersistedDailyReward(nextRecord);
    this.totalCoins += grantedCoins;
    this.awardXp(20);
    try {
      localStorage.setItem(STORAGE_TOTAL_COINS, String(this.totalCoins));
    } catch {
      // ignore
    }
    soundEngine.unlock();
    soundEngine.playUnlock();
    this.emitHud();
    return grantedCoins;
  }

  public toggleMute(): boolean {
    const next = !soundEngine.isMuted();
    soundEngine.setMuted(next);
    this.emitHud();
    return next;
  }

  public activateSkateboard() {
    if (this.phase !== 'PLAYING' || this.jetpackTimer > 0) return;
    if (this.skateboardTimer > 0 || this.skateboardCooldown > 0) return;

    this.skateboardTimer = 8.0; // Ride Skateboard for 8 seconds!
    this.rollTimer = 0;
    if (this.hero.skateboard) this.hero.skateboard.visible = true;
    soundEngine.playSkateboardOn();
    this.spawnBurst(this.playerX, this.playerY + 0.25, 0, 14, 2);
    this.trackMission('skateboards_total', 1);
    this.emitHud();
  }

  public reviveRun(): boolean {
    if (this.phase !== 'GAME_OVER') return false;
    const cost = 50 * Math.pow(2, this.revivesUsed);
    if (this.totalCoins < cost) return false;

    this.totalCoins -= cost;
    this.revivesUsed++;
    try {
      localStorage.setItem(STORAGE_TOTAL_COINS, String(this.totalCoins));
    } catch {
      // ignore
    }

    // Blast away nearby obstacles and trains for a clean safe resume
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (this.obstacles[i].z > -24 && this.obstacles[i].z < 8) {
        this.scene.remove(this.obstacles[i].mesh);
        this.obstacles.splice(i, 1);
      }
    }
    for (let i = this.trains.length - 1; i >= 0; i--) {
      if (this.trains[i].z > -26 && this.trains[i].z < 12) {
        this.scene.remove(this.trains[i].mesh);
        this.trains.splice(i, 1);
      }
    }

    this.playerY = 0;
    this.groundY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.rollTimer = 0;
    this.invulnTimer = 2.6;
    this.policeAlertTimer = 0;
    this.policeZ = 7.4;
    if (this.hero.dizzyStars) this.hero.dizzyStars.visible = false;

    this.phase = 'PLAYING';
    soundEngine.setMusicPlaying(true);
    soundEngine.playRevive();
    this.spawnBurst(this.playerX, 0.8, 0, 22, 0);
    this.showEvent('SAVED! KEEP RUNNING!', 2.2);
    this.emitHud();
    return true;
  }

  public steerLeft() {
    if (this.phase !== 'PLAYING') return;
    if (this.playerLane > 0) {
      this.prevLane = this.playerLane;
      this.playerLane--;
      this.laneTilt = 0.24;
      soundEngine.playLaneSwitch();
    } else {
      this.laneBufferDir = -1;
      this.laneBufferTimer = 0.12;
    }
  }

  public steerRight() {
    if (this.phase !== 'PLAYING') return;
    if (this.playerLane < 2) {
      this.prevLane = this.playerLane;
      this.playerLane++;
      this.laneTilt = -0.24;
      soundEngine.playLaneSwitch();
    } else {
      this.laneBufferDir = 1;
      this.laneBufferTimer = 0.12;
    }
  }

  public jump() {
    if (this.phase === 'TITLE' || this.phase === 'GAME_OVER') {
      this.startGame();
      return;
    }
    if (this.phase !== 'PLAYING' || this.jetpackTimer > 0) return;

    if (this.isGrounded || this.coyoteTimer > 0) {
      this.executeJump();
    } else {
      this.jumpBufferTimer = 0.14;
    }
  }

  private executeJump() {
    const superJump = this.sneakersTimer > 0;
    this.playerVy = superJump ? 16.4 : 12.2;
    this.isGrounded = false;
    this.coyoteTimer = 0;
    this.rollTimer = 0;
    this.jumpBufferTimer = 0;
    soundEngine.playJump(superJump);
    this.spawnBurst(this.playerX, this.playerY + 0.1, 0, superJump ? 10 : 6, superJump ? 0 : 4);
    this.trackMission('jumps_total', 1);
  }

  public roll() {
    if (this.phase !== 'PLAYING' || this.jetpackTimer > 0) return;
    if (!this.isGrounded) {
      this.playerVy = Math.min(this.playerVy, -26);
      this.rollBufferTimer = 0.25;
      soundEngine.playRoll();
      this.trackMission('slides_total', 1);
    } else if (this.rollTimer <= 0.1) {
      this.rollTimer = 0.65;
      soundEngine.playRoll();
      this.spawnBurst(this.playerX, this.playerY + 0.15, 0, 5, 4);
      this.trackMission('slides_total', 1);
    }
  }

  public resize() {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 240);
    const h = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
  }

  private clearDynamicEntities() {
    this.trains.forEach((t) => this.scene.remove(t.mesh));
    this.trains = [];
    this.obstacles.forEach((o) => this.scene.remove(o.mesh));
    this.obstacles = [];
    this.coins.forEach((c) => this.scene.remove(c.mesh));
    this.coins = [];
    this.powerups.forEach((p) => this.scene.remove(p.mesh));
    this.powerups = [];
    this.particles.forEach((pt) => this.scene.remove(pt.mesh));
    this.particles = [];
  }

  private spawnBurst(x: number, y: number, z: number, count: number, colorIdx?: number) {
    for (let i = 0; i < count; i++) {
      const mat =
        colorIdx !== undefined
          ? this.particleMats[colorIdx % this.particleMats.length]
          : this.particleMats[Math.floor(Math.random() * 4)];
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.3,
        y + (Math.random() - 0.5) * 0.2,
        z + (Math.random() - 0.5) * 0.3
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.5 + Math.random() * 4.2,
        vz: (Math.random() - 0.5) * 3.5,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
      });
    }
  }

  private spawnWaveAhead() {
    while (this.nextSpawnZ > -145) {
      this.spawnPattern(this.nextSpawnZ);
      this.nextSpawnZ -= 24 + Math.random() * 10;
    }
  }

  private spawnPattern(baseZ: number) {
    this.spawnCounter++;
    // Colorful non-white Indian Railways fleet: Tejas Saffron, ICF Blue, LHB Red, Garib Rath Green, Freight!
    const variants: TrainVariant[] = ['tejas_orange', 'icf_blue', 'lhb_red', 'garib_green', 'cargo_olive'];
    const pickVariant = () => variants[Math.floor(Math.random() * variants.length)];

    const safeLane = Math.floor(Math.random() * 3);
    const otherLanes = [0, 1, 2].filter((l) => l !== safeLane);
    const rollChoice = Math.random();

    if (rollChoice < 0.54) {
      const trainLane = otherLanes[0];
      const hasRamp = Math.random() < 0.45;
      const moving = !hasRamp && this.distance > 50 && Math.random() < 0.4;
      const variant = pickVariant();

      const trainMesh = createTrainCar(this.tex, variant, hasRamp, false);
      trainMesh.position.set(LANE_X[trainLane], 0, baseZ);
      this.scene.add(trainMesh);
      this.trains.push({
        mesh: trainMesh,
        lane: trainLane,
        z: baseZ,
        hasRamp,
        moving,
        speedOffset: moving ? (variant === 'tejas_orange' ? 11.5 : 9.5) : 0,
        hornPlayed: false,
      });

      if (hasRamp) {
        for (let c = 0; c < 6; c++) {
          this.addCoin(trainLane, TRAIN_HEIGHT + 0.7, baseZ + 5.5 - c * 2.2);
        }
      }

      const secondLane = otherLanes[1];
      if (Math.random() < 0.65) {
        const obsTypes: ObstacleType[] = ['low_barricade', 'high_gantry', 'tall_pillar'];
        const oType = obsTypes[Math.floor(Math.random() * obsTypes.length)];
        const obsMesh = createObstacle(this.tex, oType);
        obsMesh.position.set(LANE_X[secondLane], 0, baseZ + 2);
        this.scene.add(obsMesh);
        this.obstacles.push({ mesh: obsMesh, type: oType, lane: secondLane, z: baseZ + 2 });
      }

      for (let c = 0; c < 5; c++) {
        this.addCoin(safeLane, 0.72, baseZ + 6 - c * 2.4);
      }
    } else if (rollChoice < 0.85) {
      const obsTypes: ObstacleType[] = ['low_barricade', 'high_gantry', 'tall_pillar'];
      otherLanes.forEach((lane, idx) => {
        const oType = obsTypes[(this.spawnCounter + idx) % obsTypes.length];
        const obsMesh = createObstacle(this.tex, oType);
        obsMesh.position.set(LANE_X[lane], 0, baseZ - idx * 3);
        this.scene.add(obsMesh);
        this.obstacles.push({ mesh: obsMesh, type: oType, lane, z: baseZ - idx * 3 });

        if (oType === 'low_barricade') {
          for (let a = -2; a <= 2; a++) {
            const arcY = 0.72 + (1 - (a * a) / 5) * 1.42;
            this.addCoin(lane, arcY, baseZ - idx * 3 + a * 1.4);
          }
        }
      });

      if (Math.random() < 0.5) {
        const obsMesh = createObstacle(this.tex, 'low_barricade');
        obsMesh.position.set(LANE_X[safeLane], 0, baseZ);
        this.scene.add(obsMesh);
        this.obstacles.push({ mesh: obsMesh, type: 'low_barricade', lane: safeLane, z: baseZ });
        for (let a = -2; a <= 2; a++) {
          const arcY = 0.72 + (1 - (a * a) / 5) * 1.42;
          this.addCoin(safeLane, arcY, baseZ + a * 1.4);
        }
      } else {
        for (let c = 0; c < 5; c++) {
          this.addCoin(safeLane, 0.72, baseZ + 5 - c * 2.2);
        }
      }
    } else {
      otherLanes.forEach((lane, idx) => {
        const hasRamp = idx === 0;
        const variant = pickVariant();
        const trainMesh = createTrainCar(this.tex, variant, hasRamp, false);
        trainMesh.position.set(LANE_X[lane], 0, baseZ);
        this.scene.add(trainMesh);
        this.trains.push({
          mesh: trainMesh,
          lane,
          z: baseZ,
          hasRamp,
          moving: false,
          speedOffset: 0,
          hornPlayed: false,
        });
        if (hasRamp) {
          for (let c = 0; c < 6; c++) {
            this.addCoin(lane, TRAIN_HEIGHT + 0.65, baseZ + 5.5 - c * 2.2);
          }
        }
      });

      for (let c = 0; c < 6; c++) {
        this.addCoin(safeLane, 0.72, baseZ + 6 - c * 2.2);
      }
    }

    if (this.spawnCounter % 4 === 0) {
      const pPool: PowerupType[] = ['magnet', 'multiplier', 'jetpack', 'sneakers', 'mystery_box'];
      const pType = pPool[(Math.floor(this.spawnCounter / 4) - 1) % pPool.length];
      const pMesh = createPowerupMesh(pType);
      pMesh.position.set(LANE_X[safeLane], 1.15, baseZ - 9);
      this.scene.add(pMesh);
      this.powerups.push({ mesh: pMesh, type: pType, lane: safeLane, y: 1.15, z: baseZ - 9, collected: false });
    }
  }

  private addCoin(lane: number, y: number, z: number) {
    const mesh = createCoinMesh(this.tex);
    const x = LANE_X[lane];
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.coins.push({ mesh, lane, x, y, z, collected: false, magnetized: false });
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt);
      if (this.graphicsQuality === 'ultra' && !this.isSoftwareGl && this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number) {
    this.elapsed += dt;

    // Drift fluffy clouds gently across the blue sky in all active states
    for (const c of this.clouds) {
      c.mesh.position.x += c.speedX * dt;
      c.mesh.position.y = c.baseY + Math.sin(this.elapsed * 0.4 + c.baseZ) * 0.35;
      if (c.mesh.position.x > 65) c.mesh.position.x = -65;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt);
      return;
    }

    if (this.phase === 'PAUSED') {
      return;
    }

    if (this.phase === 'TITLE') {
      this.updateTitleAnimation(dt);
      this.updateParticles(dt);
      return;
    }

    if (this.phase === 'INTRO_CHASE') {
      this.updateIntroChase(dt);
      this.updateParticles(dt);
      return;
    }

    if (this.phase === 'GAME_OVER') {
      this.updateGameOver(dt);
      this.updateParticles(dt);
      return;
    }

    // --- ACTIVE PLAYING LOOP ---
    this.worldSpeed = Math.min(MAX_SPEED, BASE_SPEED + this.distance * 0.011);
    const moveStep = this.worldSpeed * dt;
    this.distance += moveStep;
    // Constant athletic run cadence regardless of world speed (only background/world speeds up!)
    this.runPhase += dt * 13.5;

    const scoreMult = this.permanentMultiplier * (this.multiplierTimer > 0 ? 2 : 1);
    this.score += moveStep * 1.4 * scoreMult;

    if (this.highScore > 0 && !this.newRecordNotified && Math.floor(this.score) > this.highScore) {
      this.newRecordNotified = true;
      this.isNewRecord = true;
      this.showEvent('NEW HIGH SCORE!', 2.6);
      soundEngine.playMissionComplete();
    }

    this.trackMission('distance_run', Math.floor(this.distance), true);

    // Area Transitions every ZONE_DISTANCE meters (Station -> Village -> City -> River -> Cave!)
    const targetZoneIdx = Math.floor(this.distance / ZONE_DISTANCE) % ZONES.length;
    if (targetZoneIdx !== this.currentZoneIdx) {
      this.currentZoneIdx = targetZoneIdx;
      const zc = ZONES[targetZoneIdx];
      this.zoneBanner = `${zc.hindiName} · ${zc.name}`;
      this.zoneBannerTimer = 3.2;
      soundEngine.playZoneTransition();
    }
    if (this.zoneBannerTimer > 0) {
      this.zoneBannerTimer -= dt;
      if (this.zoneBannerTimer <= 0) this.zoneBanner = null;
    }
    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer -= dt;
      if (this.eventBannerTimer <= 0) this.eventBanner = null;
    }
    this.lerpZoneAtmosphere(dt);

    // Animate river water flow & ripple bump
    this.tex.riverWater.offset.x += dt * 0.14;
    this.tex.riverWater.offset.y += dt * 0.08;
    this.tex.riverBump.offset.x = this.tex.riverWater.offset.x;
    this.tex.riverBump.offset.y = this.tex.riverWater.offset.y;

    // Powerups, Jetpack, Super Sneakers, Skateboard & Invulnerability timers
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.multiplierTimer > 0) this.multiplierTimer = Math.max(0, this.multiplierTimer - dt);
    if (this.sneakersTimer > 0) this.sneakersTimer = Math.max(0, this.sneakersTimer - dt);
    if (this.policeAlertTimer > 0) this.policeAlertTimer = Math.max(0, this.policeAlertTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    if (this.jetpackTimer > 0) {
      this.jetpackTimer = Math.max(0, this.jetpackTimer - dt);
      if (this.hero.jetpack) this.hero.jetpack.visible = true;
      if (this.hero.jetpackFlames) {
        this.hero.jetpackFlames.forEach((f) => {
          f.scale.set(1, 0.8 + Math.random() * 0.65, 1);
        });
      }
      if (Math.random() < 0.75) {
        this.spawnBurst(this.playerX - 0.12, this.playerY + 0.75, 0.45, 1, 1);
        this.spawnBurst(this.playerX + 0.12, this.playerY + 0.75, 0.45, 1, 0);
      }
      // Spawn sky-high Rupee coin trails while flying on Jetpack
      this.jetpackCoinTimer -= dt;
      if (this.jetpackCoinTimer <= 0) {
        this.jetpackCoinTimer = 0.36;
        const skyLane = Math.floor(Math.random() * 3);
        for (let c = 0; c < 3; c++) {
          this.addCoin(skyLane, 6.2, -55 - c * 2.5);
        }
      }
      if (this.jetpackTimer <= 0) {
        if (this.hero.jetpack) this.hero.jetpack.visible = false;
        this.invulnTimer = Math.max(this.invulnTimer, 2.2);
        this.playerVy = -2.0;
      }
    }

    if (this.skateboardTimer > 0) {
      this.skateboardTimer = Math.max(0, this.skateboardTimer - dt);
      if (Math.random() < 0.45) {
        this.spawnBurst(this.playerX, this.playerY + 0.1, 0.45, 1, 2);
      }
      if (this.skateboardTimer <= 0) {
        if (this.hero.skateboard) this.hero.skateboard.visible = false;
        this.hero.bodyPivot.rotation.y = 0;
        this.skateboardCooldown = 5.0; // short cooldown before next double-tap
      }
    } else if (this.skateboardCooldown > 0) {
      this.skateboardCooldown = Math.max(0, this.skateboardCooldown - dt);
    }

    this.advanceWorld(moveStep, dt);
    this.updatePlayerPhysics(dt);
    this.checkCollisions(dt, moveStep);
    this.updatePoliceChaser(dt);
    this.updateCoinsAndPowerups(dt, moveStep);
    this.updateParticles(dt);

    this.nextSpawnZ += moveStep;
    this.spawnWaveAhead();
    this.updateChaseCamera(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.06) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateTitleAnimation(dt: number) {
    const t = this.elapsed;
    if (this.hero.customController) {
      this.hero.customController.update({
        state: 'title',
        dt,
        runPhase: 0,
        elapsed: t,
        playerVy: 0,
        rollProgress: 0,
        laneTilt: 0,
        landingSquash: 0,
      });
    } else {
      // Natural forward lean toward the train wall (+arm raised forward toward -Z local)
      this.hero.bodyPivot.position.set(0, 0, 0);
      this.hero.bodyPivot.rotation.set(0, 0, 0);
      this.hero.torso.rotation.set(-0.09, -0.15, 0);
      this.hero.head.rotation.set(0.06, Math.sin(t * 1.6) * 0.14, 0);
      this.hero.rightArm.rotation.set(1.38 + Math.sin(t * 6.5) * 0.24, 0, Math.cos(t * 4.2) * 0.22);
      this.hero.rightForearm.rotation.set(0.45, 0, 0);
      this.hero.leftArm.rotation.set(-0.15, 0, -0.1);
      this.hero.leftForearm.rotation.set(0.35, 0, 0);
      this.hero.leftLeg.rotation.set(0.14, 0, 0);
      this.hero.rightLeg.rotation.set(-0.14, 0, 0);
      this.hero.leftShin.rotation.set(-0.18, 0, 0);
      this.hero.rightShin.rotation.set(-0.12, 0, 0);
      if (this.hero.leftFoot) this.hero.leftFoot.rotation.set(0, 0, 0);
      if (this.hero.rightFoot) this.hero.rightFoot.rotation.set(0, 0, 0);
    }

    this.sprayTimer += dt;
    if (this.sprayTimer >= 0.08) {
      this.sprayTimer = 0;
      this.spawnBurst(-1.72, 1.5 + Math.sin(t * 4) * 0.2, 0.55 + Math.cos(t * 3) * 0.2, 2);
    }

    // Havaldar peeking & gesturing menacingly
    this.police.bodyPivot.position.set(0, 0, 0);
    this.police.bodyPivot.rotation.set(0, 0, 0);
    this.police.torso.rotation.set(-0.08, 0, 0);
    this.police.head.rotation.set(0.05, Math.sin(t * 1.4) * 0.25, 0);
    this.police.rightArm.rotation.set(0.55 + Math.sin(t * 2) * 0.12, 0, 0);
    this.police.rightForearm.rotation.set(0.65, 0, 0);
    this.police.leftArm.rotation.set(-0.1, 0, 0);
    this.police.leftForearm.rotation.set(0.3, 0, 0);
    this.police.leftLeg.rotation.set(0, 0, 0);
    this.police.rightLeg.rotation.set(0, 0, 0);
    this.police.leftShin.rotation.set(0, 0, 0);
    this.police.rightShin.rotation.set(0, 0, 0);
    if (this.police.leftFoot) this.police.leftFoot.rotation.set(0, 0, 0);
    if (this.police.rightFoot) this.police.rightFoot.rotation.set(0, 0, 0);

    if (this.customisePreview) {
      // Smooth showcase camera framing Nancy squarely in upper half above Customise drawer
      const targetRotY = Math.PI + Math.sin(t * 0.75) * 0.22;
      this.hero.root.rotation.y = THREE.MathUtils.damp(this.hero.root.rotation.y, targetRotY, 8.0, dt);
      if (this.hero.sprayCan) this.hero.sprayCan.visible = false;

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, -1.3, 7.0, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 1.55, 7.0, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 3.85, 7.0, dt);
      _camTarget.set(-1.3, 0.55, 0.6);
      this.camera.lookAt(_camTarget);
    } else {
      this.hero.root.rotation.y = THREE.MathUtils.damp(this.hero.root.rotation.y, Math.PI / 2, 8.0, dt);
      if (this.hero.sprayCan) this.hero.sprayCan.visible = true;

      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        2.4 + Math.sin(t * 0.5) * 0.35,
        7.0,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        2.3 + Math.cos(t * 0.4) * 0.12,
        7.0,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 5.2, 7.0, dt);
      _camTarget.set(-0.7, 1.48, -1.8);
      this.camera.lookAt(_camTarget);
    }
  }

  private updateIntroChase(dt: number) {
    this.introTimer -= dt;
    const progress = 1 - Math.max(0, this.introTimer) / 1.25;

    this.playerX = THREE.MathUtils.damp(this.playerX, 0, 6.5, dt);
    this.hero.root.position.set(this.playerX, 0, 0);
    this.hero.root.rotation.y = THREE.MathUtils.damp(this.hero.root.rotation.y, 0, 9.0, dt);

    if (progress > 0.35 && this.hero.sprayCan) {
      this.hero.sprayCan.visible = false;
    }

    this.runPhase += dt * 13.5;
    if (this.hero.customController) {
      this.hero.customController.update({
        state: 'run',
        dt,
        runPhase: this.runPhase,
        elapsed: this.elapsed,
        playerVy: 0,
        rollProgress: 0,
        laneTilt: 0,
        landingSquash: 0,
      });
    } else {
      this.animateRunningRig(this.hero, this.runPhase, false, dt);
    }

    const accelSpeed = BASE_SPEED * THREE.MathUtils.smoothstep(progress, 0.15, 1.0);
    this.advanceWorld(accelSpeed * dt, dt);
    this.titleTrain.position.z += accelSpeed * dt;
    this.titleDecoyTrain.position.z += accelSpeed * dt;

    this.policeX = THREE.MathUtils.damp(this.policeX, 0.25, 5.0, dt);
    this.policeZ = THREE.MathUtils.damp(this.policeZ, 2.75, 4.5, dt);
    this.police.root.position.set(this.policeX, 0, this.policeZ);
    this.police.root.rotation.y = THREE.MathUtils.damp(this.police.root.rotation.y, 0, 8.0, dt);
    this.animateRunningRig(this.police, this.runPhase * 0.96 + 0.4, true, dt);

    _camPos.set(0, 4.45, 7.6);
    _camTarget.set(0, 1.85, -10);
    this.camera.position.lerp(_camPos, 1 - Math.exp(-4.5 * dt));
    _v3.set(
      THREE.MathUtils.lerp(-0.7, _camTarget.x, progress),
      THREE.MathUtils.lerp(1.48, _camTarget.y, progress),
      THREE.MathUtils.lerp(-1.8, _camTarget.z, progress)
    );
    this.camera.lookAt(_v3);

    if (this.introTimer <= 0) {
      this.titleTrain.visible = false;
      this.titleDecoyTrain.visible = false;
      this.phase = 'PLAYING';
      soundEngine.setMusicPlaying(true);
      this.emitHud();
    }
  }

  private lerpZoneAtmosphere(dt: number) {
    const zc = ZONES[this.currentZoneIdx];
    const q = this.graphicsQuality;
    const isCave = zc.id === 'cave';
    const k = 1 - Math.exp(-1.8 * dt);

    _targetFogColor.setHex(zc.fogColor);
    if (q === 'ultra') {
      _targetFogColor.multiplyScalar(0.42);
    }
    _targetSunColor.setHex(zc.sunColor);
    _targetHemiSky.setHex(zc.hemiSky);
    _targetHemiGround.setHex(zc.hemiGround);
    _targetSkyTint.setHex(isCave ? 0x161d2b : q === 'ultra' ? 0x3b4d6e : 0xffffff);

    this.fog.color.lerp(_targetFogColor, k);
    const targetFogDensity = q === 'ultra' ? zc.fogDensity * 1.28 : zc.fogDensity;
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, targetFogDensity, k);
    this.sunLight.color.lerp(_targetSunColor, k);

    const useEnv = q === 'ultra' || q === 'high' || q === 'medium';
    const targetSunIntensity =
      q === 'ultra' ? zc.sunIntensity * 1.62 : q === 'high' ? zc.sunIntensity * 1.28 : zc.sunIntensity;
    const targetHemiIntensity =
      q === 'ultra'
        ? zc.hemiIntensity * 0.22
        : q === 'high'
          ? zc.hemiIntensity * 0.72
          : useEnv
            ? zc.hemiIntensity
            : zc.hemiIntensity + 0.35;

    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, targetSunIntensity, k);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, targetHemiIntensity, k);
    this.hemiLight.color.lerp(_targetHemiSky, k);
    this.hemiLight.groundColor.lerp(_targetHemiGround, k);
    this.skyDomeMat.color.lerp(_targetSkyTint, k);

    if (this.caveLight) {
      const targetCaveInt = isCave ? (q === 'ultra' ? 32 : 20) : 0;
      this.caveLight.intensity = THREE.MathUtils.lerp(this.caveLight.intensity, targetCaveInt, k);
    }
    if (this.sunHalo) {
      this.sunHalo.visible = !isCave && (q === 'ultra' || q === 'high' || q === 'medium');
    }
    const maxClouds =
      q === 'ultra' || q === 'high' ? this.clouds.length : q === 'medium' ? 5 : q === 'low' ? 3 : 0;
    this.clouds.forEach((c, idx) => {
      c.mesh.visible = !isCave && idx < maxClouds;
    });
  }

  private disposeGroupGeometries(group: THREE.Group) {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else if (obj.material) {
          obj.material.dispose();
        }
      }
    });
  }

  private advanceWorld(moveStep: number, dt: number) {
    for (const tile of this.trackTiles) {
      tile.position.z += moveStep;
      if (tile.position.z > TRACK_TILE_LEN * 1.15) {
        tile.position.z -= NUM_TRACK_TILES * TRACK_TILE_LEN;
      }
    }

    for (const gantry of this.oheGantries) {
      gantry.position.z += moveStep;
      if (gantry.position.z > 16) {
        gantry.position.z -= 6 * 32;
      }
    }

    for (let i = 0; i < this.sceneryChunks.length; i++) {
      const chunk = this.sceneryChunks[i];
      chunk.z += moveStep;
      chunk.group.position.z = chunk.z;
      if (chunk.z > CHUNK_LEN * 0.9) {
        const newZ = chunk.z - NUM_CHUNKS * CHUNK_LEN;
        if (chunk.zoneIdx !== this.currentZoneIdx) {
          this.scene.remove(chunk.group);
          this.disposeGroupGeometries(chunk.group);
          const rebuilt = this.createSceneryChunk(this.currentZoneIdx, newZ);
          this.scene.add(rebuilt.group);
          this.sceneryChunks[i] = rebuilt;
        } else {
          chunk.z = newZ;
          chunk.group.position.z = newZ;
        }
      }
    }

    for (let i = this.trains.length - 1; i >= 0; i--) {
      const t = this.trains[i];
      const dz = moveStep + (t.moving ? t.speedOffset * dt : 0);
      t.z += dz;
      t.mesh.position.z = t.z;

      if (t.moving && !t.hornPlayed && t.z > -52) {
        t.hornPlayed = true;
        soundEngine.playTrainHorn();
      }

      if (t.z > 24) {
        this.scene.remove(t.mesh);
        this.trains.splice(i, 1);
      }
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.z += moveStep;
      o.mesh.position.z = o.z;
      if (o.z > 16) {
        this.scene.remove(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += moveStep;
      if (!c.magnetized) {
        c.mesh.position.z = c.z;
      }
      if (c.z > 14 || c.collected) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.z += moveStep;
      p.mesh.position.z = p.z;
      if (p.z > 14 || p.collected) {
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
      }
    }
  }

  private updatePlayerPhysics(dt: number) {
    if (this.laneBufferTimer > 0) {
      this.laneBufferTimer -= dt;
      if (this.laneBufferDir < 0 && this.playerLane > 0) {
        this.laneBufferTimer = 0;
        this.steerLeft();
      } else if (this.laneBufferDir > 0 && this.playerLane < 2) {
        this.laneBufferTimer = 0;
        this.steerRight();
      }
    }

    const targetX = LANE_X[this.playerLane];
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 16, dt);
    const laneDelta = targetX - this.playerX;
    // Negative Z-rotation banks the runner's head (+Y) TOWARD the right (+X) when laneDelta > 0!
    this.laneTilt = THREE.MathUtils.damp(this.laneTilt, -laneDelta * 0.16, 15, dt);
    const laneYaw = THREE.MathUtils.clamp(-laneDelta * 0.2, -0.38, 0.38);

    let surfaceY = 0;
    for (const t of this.trains) {
      if (Math.abs(this.playerX - LANE_X[t.lane]) < TRAIN_WIDTH * 0.56) {
        const halfLen = TRAIN_LENGTH / 2;
        if (t.z - halfLen <= 0.5 && t.z + halfLen >= -0.5) {
          if (this.playerY >= TRAIN_HEIGHT - 0.95) {
            surfaceY = Math.max(surfaceY, TRAIN_HEIGHT);
          }
        }
        if (t.hasRamp && t.z + halfLen <= 0.5 && t.z + halfLen + 6.0 >= -0.5) {
          const distUpRamp = Math.max(0, Math.min(6.0, t.z + halfLen + 6.0));
          const rampY = (distUpRamp / 6.0) * TRAIN_HEIGHT;
          if (this.playerY >= rampY - 1.15) {
            surfaceY = Math.max(surfaceY, rampY);
          }
        }
      }
    }
    this.groundY = surfaceY;

    if (this.jetpackTimer > 0) {
      this.playerY = THREE.MathUtils.damp(this.playerY, 6.2, 5.8, dt);
      this.playerVy = 0;
      this.isGrounded = false;
      this.groundY = 0;
    } else if (!this.isGrounded || this.playerY > this.groundY + 0.05) {
      this.playerVy -= 36.0 * dt;
      this.playerY += this.playerVy * dt;

      if (this.playerY <= this.groundY) {
        if (!this.isGrounded) {
          this.landingSquash = 1.0;
          this.spawnBurst(this.playerX, this.groundY + 0.05, 0.15, 4, 4);
        }
        this.playerY = this.groundY;
        this.playerVy = 0;
        this.isGrounded = true;
        this.coyoteTimer = 0.1;

        if (this.rollBufferTimer > 0) {
          this.rollBufferTimer = 0;
          this.rollTimer = 0.6;
        }
        if (this.jumpBufferTimer > 0) {
          this.executeJump();
        }
      }
    } else {
      this.playerY = this.groundY;
      this.isGrounded = true;
      this.coyoteTimer = 0.1;
    }

    if (this.landingSquash > 0) {
      this.landingSquash = Math.max(0, this.landingSquash - dt * 7.2);
    }
    if (!this.isGrounded && this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
    }
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.rollBufferTimer > 0) this.rollBufferTimer -= dt;
    if (this.rollTimer > 0) this.rollTimer = Math.max(0, this.rollTimer - dt);

    const onJetpack = this.jetpackTimer > 0;
    const onSkateboard = !onJetpack && this.skateboardTimer > 0;
    const hoverOffset = onSkateboard ? 0.22 + Math.sin(this.elapsed * 9) * 0.04 : 0;

    this.hero.root.position.set(this.playerX, this.playerY, 0);
    this.hero.root.rotation.set(0, laneYaw, this.laneTilt);

    const shadowHeight = Math.max(0, this.playerY - this.groundY);
    this.hero.shadow.position.y = -shadowHeight + 0.03;
    const shadowScale = Math.max(0.32, 1 - shadowHeight * 0.11);
    this.hero.shadow.scale.set(shadowScale, shadowScale, 1);

    if (this.hero.customController) {
      const state = onJetpack
        ? 'jetpack'
        : onSkateboard
          ? 'skateboard'
          : this.rollTimer > 0
            ? 'slide'
            : !this.isGrounded
              ? 'jump'
              : 'run';
      const rollProgress = this.rollTimer > 0 ? 1 - this.rollTimer / 0.65 : 0;
      this.hero.customController.update({
        state,
        dt,
        runPhase: this.runPhase,
        elapsed: this.elapsed,
        playerVy: this.playerVy,
        rollProgress,
        laneTilt: this.laneTilt,
        landingSquash: this.landingSquash,
      });
      if (onSkateboard && this.hero.skateboard) {
        this.hero.skateboard.position.y = hoverOffset - 0.12;
        this.hero.skateboard.rotation.z = this.laneTilt * 0.7;
      }
      if (state === 'run') {
        const footSide = Math.sin(this.runPhase) >= 0 ? 1 : -1;
        if (footSide !== this.prevFootSide) {
          this.prevFootSide = footSide;
          if (this.phase === 'PLAYING') {
            this.spawnBurst(this.playerX + footSide * 0.14, this.playerY + 0.04, 0.22, 2, 4);
          }
        }
      }
    } else if (onJetpack) {
      // Smooth Rocket Jetpack Aerial Flight Pose!
      const bob = Math.sin(this.elapsed * 7.5) * 0.08;
      this.dampEuler(this.hero.bodyPivot.position, 0, bob, 0, 18, dt);
      this.dampEuler(this.hero.bodyPivot.rotation, -0.36, 0, 0, 16, dt);
      this.dampEuler(this.hero.torso.rotation, -0.26, 0, 0, 16, dt);
      this.dampEuler(this.hero.head.rotation, 0.44, 0, 0, 16, dt);
      this.dampEuler(this.hero.leftLeg.rotation, -0.15, 0, 0, 18, dt);
      this.dampEuler(this.hero.rightLeg.rotation, -0.25, 0, 0, 18, dt);
      this.dampEuler(this.hero.leftShin.rotation, -0.45, 0, 0, 18, dt);
      this.dampEuler(this.hero.rightShin.rotation, -0.25, 0, 0, 18, dt);
      if (this.hero.leftFoot) this.dampEuler(this.hero.leftFoot.rotation, -0.35, 0, 0, 18, dt);
      if (this.hero.rightFoot) this.dampEuler(this.hero.rightFoot.rotation, -0.35, 0, 0, 18, dt);
      this.dampEuler(this.hero.leftArm.rotation, 0.72, 0, -0.35, 18, dt);
      this.dampEuler(this.hero.rightArm.rotation, 0.72, 0, 0.35, 18, dt);
      this.dampEuler(this.hero.leftForearm.rotation, 0.45, 0, 0, 18, dt);
      this.dampEuler(this.hero.rightForearm.rotation, 0.45, 0, 0, 18, dt);
    } else if (onSkateboard) {
      // Smooth Sideways Hover-Skateboard Stance
      this.dampEuler(this.hero.bodyPivot.position, 0, hoverOffset, 0, 20, dt);
      this.dampEuler(this.hero.bodyPivot.rotation, 0, 0.58, 0, 18, dt);
      this.dampEuler(this.hero.torso.rotation, -0.14, 0, 0, 18, dt);
      this.dampEuler(this.hero.head.rotation, 0.1, -0.45, 0, 18, dt);
      this.dampEuler(this.hero.leftLeg.rotation, 0.35, 0, 0, 20, dt);
      this.dampEuler(this.hero.rightLeg.rotation, -0.28, 0, 0, 20, dt);
      this.dampEuler(this.hero.leftShin.rotation, -0.45, 0, 0, 20, dt);
      this.dampEuler(this.hero.rightShin.rotation, -0.4, 0, 0, 20, dt);
      if (this.hero.leftFoot) this.dampEuler(this.hero.leftFoot.rotation, 0.08, 0, 0, 20, dt);
      if (this.hero.rightFoot) this.dampEuler(this.hero.rightFoot.rotation, 0.08, 0, 0, 20, dt);
      this.dampEuler(this.hero.leftArm.rotation, -0.35, 0, -0.35, 20, dt);
      this.dampEuler(this.hero.rightArm.rotation, 0.35, 0, 0.35, 20, dt);
      this.dampEuler(this.hero.leftForearm.rotation, 0.55, 0, 0, 20, dt);
      this.dampEuler(this.hero.rightForearm.rotation, 0.55, 0, 0, 20, dt);
      if (this.hero.skateboard) {
        this.hero.skateboard.position.y = hoverOffset - 0.12;
        this.hero.skateboard.rotation.z = this.laneTilt * 0.7;
      }
    } else if (this.rollTimer > 0) {
      // Smooth Subway-Surfers Low Baseball Slide (stays cleanly above ground y=0!)
      const rollProgress = 1 - this.rollTimer / 0.65;
      const slideEase = Math.min(1, rollProgress * 5.0, (1 - rollProgress) * 4.5);
      this.dampEuler(this.hero.bodyPivot.position, 0, -0.4 * slideEase, 0, 26, dt);
      this.dampEuler(this.hero.bodyPivot.rotation, 0, 0, 0, 24, dt);
      this.dampEuler(this.hero.torso.rotation, 0.84 * slideEase, -0.35 * slideEase, 0.08 * slideEase, 26, dt);
      this.dampEuler(this.hero.head.rotation, -0.42 * slideEase, 0.32 * slideEase, 0, 24, dt);
      this.dampEuler(this.hero.leftLeg.rotation, 1.36 * slideEase, 0, 0, 26, dt);
      this.dampEuler(this.hero.leftShin.rotation, -0.18 * slideEase, 0, 0, 26, dt);
      this.dampEuler(this.hero.rightLeg.rotation, -0.36 * slideEase, 0, 0, 26, dt);
      this.dampEuler(this.hero.rightShin.rotation, -1.55 * slideEase, 0, 0, 26, dt);
      if (this.hero.leftFoot) this.dampEuler(this.hero.leftFoot.rotation, -0.42 * slideEase, 0, 0, 26, dt);
      if (this.hero.rightFoot) this.dampEuler(this.hero.rightFoot.rotation, -0.25 * slideEase, 0, 0, 26, dt);
      this.dampEuler(this.hero.leftArm.rotation, -0.62 * slideEase, 0, -0.45 * slideEase, 26, dt);
      this.dampEuler(this.hero.rightArm.rotation, 0.72 * slideEase, 0, 0.32 * slideEase, 26, dt);
      this.dampEuler(this.hero.leftForearm.rotation, 0.75 * slideEase, 0, 0, 26, dt);
      this.dampEuler(this.hero.rightForearm.rotation, 1.15 * slideEase, 0, 0, 26, dt);
    } else if (!this.isGrounded) {
      // Smooth Mid-Air Parkour Jump -> Apex -> Landing Prep Arc!
      const rising = this.playerVy > 0;
      const airPitch = THREE.MathUtils.clamp(-this.playerVy * 0.015, -0.18, 0.18);
      this.dampEuler(this.hero.bodyPivot.position, 0, 0, 0, 22, dt);
      this.dampEuler(this.hero.bodyPivot.rotation, airPitch, 0, 0, 20, dt);
      this.dampEuler(this.hero.torso.rotation, rising ? -0.16 : -0.22, 0, 0, 18, dt);
      this.dampEuler(this.hero.head.rotation, 0.14, 0, 0, 18, dt);
      if (rising) {
        this.dampEuler(this.hero.leftLeg.rotation, 0.95, 0, 0, 22, dt);
        this.dampEuler(this.hero.leftShin.rotation, -1.35, 0, 0, 22, dt);
        this.dampEuler(this.hero.rightLeg.rotation, -0.4, 0, 0, 22, dt);
        this.dampEuler(this.hero.rightShin.rotation, -0.6, 0, 0, 22, dt);
        if (this.hero.leftFoot) this.dampEuler(this.hero.leftFoot.rotation, -0.2, 0, 0, 22, dt);
        if (this.hero.rightFoot) this.dampEuler(this.hero.rightFoot.rotation, -0.45, 0, 0, 22, dt);
        this.dampEuler(this.hero.leftArm.rotation, 1.1, 0, -0.15, 22, dt);
        this.dampEuler(this.hero.rightArm.rotation, -0.5, 0, 0.15, 22, dt);
      } else {
        this.dampEuler(this.hero.leftLeg.rotation, 0.5, 0, 0, 18, dt);
        this.dampEuler(this.hero.leftShin.rotation, -0.6, 0, 0, 18, dt);
        this.dampEuler(this.hero.rightLeg.rotation, 0.22, 0, 0, 18, dt);
        this.dampEuler(this.hero.rightShin.rotation, -0.4, 0, 0, 18, dt);
        if (this.hero.leftFoot) this.dampEuler(this.hero.leftFoot.rotation, 0.22, 0, 0, 18, dt);
        if (this.hero.rightFoot) this.dampEuler(this.hero.rightFoot.rotation, 0.18, 0, 0, 18, dt);
        this.dampEuler(this.hero.leftArm.rotation, 0.6, 0, -0.28, 18, dt);
        this.dampEuler(this.hero.rightArm.rotation, 0.5, 0, 0.28, 18, dt);
      }
      this.dampEuler(this.hero.leftForearm.rotation, 0.95, 0, 0, 20, dt);
      this.dampEuler(this.hero.rightForearm.rotation, 0.95, 0, 0, 20, dt);
    } else {
      this.animateRunningRig(this.hero, this.runPhase, false, dt);
      // Spawn subtle track dust puff at each real footstrike during active gameplay
      const footSide = Math.sin(this.runPhase) >= 0 ? 1 : -1;
      if (footSide !== this.prevFootSide) {
        this.prevFootSide = footSide;
        if (this.phase === 'PLAYING') {
          this.spawnBurst(this.playerX + footSide * 0.14, this.playerY + 0.04, 0.22, 2, 4);
        }
      }
    }
  }

  private dampEuler(
    target: { x: number; y: number; z: number },
    x: number,
    y: number,
    z: number,
    rate: number,
    dt: number
  ) {
    if (dt <= 0) {
      target.x = x;
      target.y = y;
      target.z = z;
      return;
    }
    target.x = THREE.MathUtils.damp(target.x, x, rate, dt);
    target.y = THREE.MathUtils.damp(target.y, y, rate, dt);
    target.z = THREE.MathUtils.damp(target.z, z, rate, dt);
  }

  private animateRunningRig(rig: CharacterRig, phase: number, isPolice = false, dt = 0) {
    const sL = Math.sin(phase);
    const cL = Math.cos(phase);
    const sR = Math.sin(phase + Math.PI);
    const cR = Math.cos(phase + Math.PI);

    const squash = isPolice ? 0 : this.landingSquash;

    // 1. Grounded Pelvis Bounce (dips slightly on foot-plant, springs cleanly during push-off float)
    const rawBounce = Math.pow(Math.abs(sL), 1.45) * 0.095 - Math.max(0, 0.35 - Math.abs(sL)) * 0.03;
    const flightBounce = Math.max(-0.025, rawBounce - squash * 0.12);
    this.dampEuler(rig.bodyPivot.position, -cL * 0.032, flightBounce, 0, 28, dt);

    // Correct Anatomical Hip Twist: when left leg (-X) drives forward (sL > 0), left hip rotates forward (-Y)!
    this.dampEuler(rig.bodyPivot.rotation, 0, -sL * 0.1, cL * 0.045, 26, dt);

    // 2. Athletic Forward Sprint Lean + True Shoulder Counter-Twist (opposite arm drives shoulder forward!)
    this.dampEuler(
      rig.torso.rotation,
      (isPolice ? -0.19 : -0.24) - Math.abs(cL) * 0.035 - squash * 0.12,
      sL * 0.22,
      -cL * 0.055,
      26,
      dt
    );
    // Gaze-stabilized Head counters torso bob & twist smoothly
    this.dampEuler(rig.head.rotation, 0.2 + Math.abs(cL) * 0.03, -sL * 0.12, cL * 0.025, 24, dt);

    // 3. Asymmetric Biomechanical Leg Stride (fast knee drive forward, powerful rear toe-off)
    const thighL = (sL + 0.16 * Math.sin(2 * phase)) * 0.9 + 0.08;
    const thighR = (sR + 0.16 * Math.sin(2 * (phase + Math.PI))) * 0.9 + 0.08;
    this.dampEuler(rig.leftLeg.rotation, thighL, 0, 0, 34, dt);
    this.dampEuler(rig.rightLeg.rotation, thighR, 0, 0, 34, dt);

    // Knee bends tightly under glutes during forward swing recovery, softens softly on foot-strike, snaps straight at push-off
    const recoverL = 1.38 * Math.max(0, cL + 0.15);
    const stanceL = 0.34 * Math.max(0, -cL) * Math.max(0, sL + 0.65);
    const recoverR = 1.38 * Math.max(0, cR + 0.15);
    const stanceR = 0.34 * Math.max(0, -cR) * Math.max(0, sR + 0.65);

    this.dampEuler(rig.leftShin.rotation, -Math.max(0.08, 0.1 + recoverL + stanceL + squash * 0.36), 0, 0, 34, dt);
    this.dampEuler(rig.rightShin.rotation, -Math.max(0.08, 0.1 + recoverR + stanceR + squash * 0.36), 0, 0, 34, dt);

    // 4. Ankle Dorsiflexion (lift toes before strike) & Plantarflexion (spring off toes behind)
    if (rig.leftFoot) {
      const toeDriveL = Math.max(0, sL) * 0.28 - Math.max(0, -sL) * 0.56;
      this.dampEuler(rig.leftFoot.rotation, toeDriveL, 0, 0, 34, dt);
    }
    if (rig.rightFoot) {
      const toeDriveR = Math.max(0, sR) * 0.28 - Math.max(0, -sR) * 0.56;
      this.dampEuler(rig.rightFoot.rotation, toeDriveR, 0, 0, 34, dt);
    }

    // 5. Cheek-to-Hip Athletic Arm Pump (forward punch +0.98, clean rear swing -0.70, elbow opens naturally on backswing)
    this.dampEuler(
      rig.leftArm.rotation,
      -sL * 0.84 + 0.14,
      sL * 0.16,
      -0.09 + Math.max(0, -sL) * 0.14,
      32,
      dt
    );
    this.dampEuler(
      rig.leftForearm.rotation,
      0.54 + Math.max(0, -sL) * 1.06 + Math.max(0, sL) * 0.12,
      0,
      0,
      32,
      dt
    );

    if (isPolice) {
      // Havaldar pumps left arm and thrusts lathi forward while sprinting
      this.dampEuler(rig.rightArm.rotation, 0.88 - sR * 0.34, -0.08, 0.09, 30, dt);
      this.dampEuler(rig.rightForearm.rotation, 0.88 + cR * 0.24, 0, 0, 30, dt);
    } else {
      this.dampEuler(
        rig.rightArm.rotation,
        -sR * 0.84 + 0.14,
        -sR * 0.16,
        0.09 - Math.max(0, -sR) * 0.14,
        32,
        dt
      );
      this.dampEuler(
        rig.rightForearm.rotation,
        0.54 + Math.max(0, -sR) * 1.06 + Math.max(0, sR) * 0.12,
        0,
        0,
        32,
        dt
      );
    }
  }

  private absorbHitWithSkateboard(): boolean {
    if (this.skateboardTimer <= 0) return false;

    this.skateboardTimer = 0;
    this.skateboardCooldown = 5.0;
    this.invulnTimer = 1.2;
    if (this.hero.skateboard) this.hero.skateboard.visible = false;
    this.hero.bodyPivot.rotation.y = 0;

    this.shakeIntensity = 0.6;
    this.hitstopTimer = 0.05;
    soundEngine.playSkateboardBreak();
    this.spawnBurst(this.playerX, this.playerY + 0.5, 0, 18, 1);

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (Math.abs(this.obstacles[i].z) < 8) {
        this.scene.remove(this.obstacles[i].mesh);
        this.obstacles.splice(i, 1);
      }
    }
    this.emitHud();
    return true;
  }

  private checkCollisions(dt: number, moveStep: number) {
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);
    }

    if (this.invulnTimer > 0 || this.jetpackTimer > 0) return;

    const isRolling = this.rollTimer > 0;
    const playerTop = isRolling ? this.playerY + 0.85 : this.playerY + 1.65;

    for (const t of this.trains) {
      const tx = LANE_X[t.lane];
      const dx = Math.abs(this.playerX - tx);
      const halfLen = TRAIN_LENGTH / 2;

      if (t.z - halfLen <= 0.45 && t.z + halfLen >= -0.45) {
        if (dx < TRAIN_WIDTH * 0.48 && this.playerY < TRAIN_HEIGHT - 0.55) {
          // Seamless step-up at ramp-to-roof transition so climbing a ramp never false-crashes
          if (t.hasRamp && t.z + halfLen <= 0.65 && this.playerY >= TRAIN_HEIGHT - 1.15) {
            this.playerY = TRAIN_HEIGHT;
            this.groundY = TRAIN_HEIGHT;
            this.playerVy = Math.max(0, this.playerVy);
            continue;
          }
          if (this.absorbHitWithSkateboard()) {
            this.playerY = TRAIN_HEIGHT;
            this.playerVy = 6;
            return;
          }
          const trainFrontZ = t.z + halfLen;
          if (trainFrontZ > 1.2 && Math.abs(LANE_X[this.playerLane] - tx) < 0.5) {
            this.playerLane = this.prevLane;
            this.triggerStumble('Grazed a moving train coach!');
            return;
          } else {
            this.triggerGameOver('Crashed into an Indian Railways coach!');
            return;
          }
        } else if (
          dx >= TRAIN_WIDTH * 0.48 &&
          dx < TRAIN_WIDTH * 0.72 &&
          this.playerY < TRAIN_HEIGHT - 0.2 &&
          Math.abs(t.z + halfLen) < 1.2 &&
          !this.closeCallTagged.has(t)
        ) {
          this.closeCallTagged.add(t);
          this.rewardCloseCall();
        }
      }
    }

    const sweepHalfZ = Math.max(0.7, moveStep * 0.55);
    for (const o of this.obstacles) {
      const ox = LANE_X[o.lane];
      const dx = Math.abs(this.playerX - ox);
      const dz = Math.abs(o.z);

      if (dx < 0.84 && dz < sweepHalfZ) {
        if (o.type === 'low_barricade') {
          if (this.playerY < 1.02) {
            if (this.absorbHitWithSkateboard()) return;
            if (this.playerY > 0.7) {
              o.z = 99;
              this.triggerStumble('Tripped over a railway barricade!');
            } else {
              this.triggerGameOver('Hit the railway caution barricade!');
            }
            return;
          }
        } else if (o.type === 'high_gantry') {
          if (playerTop > 1.32 && this.playerY < 2.65) {
            if (this.absorbHitWithSkateboard()) return;
            this.triggerGameOver('Hit the 25000V overhead signal bar!');
            return;
          }
        } else if (o.type === 'tall_pillar') {
          if (this.playerY < 3.6) {
            if (this.absorbHitWithSkateboard()) return;
            this.triggerGameOver('Ran into a railway signal mast!');
            return;
          }
        }
      } else if (dz < 1.0 && dx >= 0.84 && dx < 1.65 && !this.closeCallTagged.has(o)) {
        this.closeCallTagged.add(o);
        this.rewardCloseCall();
      }
    }
  }

  private rewardCloseCall() {
    const mult = this.permanentMultiplier * (this.multiplierTimer > 0 ? 2 : 1);
    const pts = 25 * mult;
    this.score += pts;
    this.closeCallsRun++;
    soundEngine.playCloseCall();
    this.showEvent(`CLOSE CALL! +${pts}`, 1.45);
    this.trackMission('close_calls_total', 1);
  }

  private triggerStumble(reason: string) {
    if (this.policeAlertTimer > 0.4) {
      this.triggerGameOver(reason);
      return;
    }

    this.policeAlertTimer = 6.5;
    this.shakeIntensity = 0.45;
    this.hitstopTimer = 0.045;
    this.worldSpeed = Math.max(BASE_SPEED, this.worldSpeed * 0.8);
    soundEngine.playStumble();
    this.spawnBurst(this.playerX, this.playerY + 1.0, 0, 10, 1);
    this.emitHud();
  }

  private triggerGameOver(reason: string) {
    this.phase = 'GAME_OVER';
    soundEngine.setMusicPlaying(false);
    this.crashReason = reason;
    this.shakeIntensity = 0.85;
    this.hitstopTimer = 0.065;
    if (this.hero.skateboard) this.hero.skateboard.visible = false;
    if (this.hero.jetpack) this.hero.jetpack.visible = false;
    this.skateboardTimer = 0;
    this.jetpackTimer = 0;
    soundEngine.playCrash();

    const finalScore = Math.floor(this.score);
    if (finalScore > this.highScore) {
      this.highScore = finalScore;
      this.isNewRecord = true;
    }
    const unbanked = Math.max(0, this.runCoins - this.bankedRunCoins);
    this.totalCoins += unbanked;
    this.bankedRunCoins = this.runCoins;
    const runXp = Math.max(
      15,
      Math.floor(this.distance / 10) + Math.floor(this.runCoins * 1.5) + this.closeCallsRun * 8
    );
    this.awardXp(runXp);
    try {
      localStorage.setItem(STORAGE_BEST_SCORE, String(this.highScore));
      localStorage.setItem(STORAGE_TOTAL_COINS, String(this.totalCoins));
    } catch {
      // ignore
    }

    this.policeAlertTimer = 99;
    if (this.hero.dizzyStars) {
      this.hero.dizzyStars.visible = true;
    }
    this.emitHud();
  }

  private updatePoliceChaser(dt: number) {
    const isChasingClose = this.policeAlertTimer > 0;
    const targetZ = isChasingClose ? 2.45 : 7.8;
    this.policeZ = THREE.MathUtils.damp(this.policeZ, targetZ, isChasingClose ? 5.5 : 2.2, dt);
    this.policeX = THREE.MathUtils.damp(this.policeX, this.playerX, 8.0, dt);

    this.police.root.visible = this.policeZ < 7.2;
    this.police.root.position.set(this.policeX, Math.max(0, this.playerY * 0.75), this.policeZ);
    this.police.root.rotation.set(0, 0, 0);
    this.animateRunningRig(this.police, this.runPhase * 0.96 + 0.4, true, dt);
  }

  private updateGameOver(dt: number) {
    this.police.root.visible = true;
    this.policeZ = THREE.MathUtils.damp(this.policeZ, 1.45, 7.0, dt);
    this.policeX = THREE.MathUtils.damp(this.policeX, this.playerX + 0.35, 7.0, dt);
    this.police.root.position.set(this.policeX, this.playerY, this.policeZ);
    this.police.bodyPivot.position.set(0, 0, 0);
    this.police.bodyPivot.rotation.set(0, 0, 0);
    this.police.torso.rotation.set(-0.1, 0.2, 0);
    this.police.rightArm.rotation.set(1.3 + Math.sin(this.elapsed * 9) * 0.35, 0, 0);
    this.police.rightForearm.rotation.set(0.65, 0, 0);
    this.police.leftLeg.rotation.set(0.15, 0, 0);
    this.police.rightLeg.rotation.set(-0.15, 0, 0);
    this.police.leftShin.rotation.set(-0.1, 0, 0);
    this.police.rightShin.rotation.set(-0.1, 0, 0);
    if (this.police.leftFoot) this.police.leftFoot.rotation.set(0, 0, 0);
    if (this.police.rightFoot) this.police.rightFoot.rotation.set(0, 0, 0);

    // Runner drops to a knee with dizzy woozy head wobble & spinning stars above head!
    if (this.hero.customController) {
      this.hero.customController.update({
        state: 'busted',
        dt,
        runPhase: this.runPhase,
        elapsed: this.elapsed,
        playerVy: 0,
        rollProgress: 0,
        laneTilt: 0,
        landingSquash: 0,
      });
    } else {
      this.hero.bodyPivot.position.set(0, -0.26, 0);
      this.hero.bodyPivot.rotation.set(0, 0, 0);
      this.hero.torso.rotation.set(-0.4, Math.sin(this.elapsed * 3.1) * 0.1, Math.cos(this.elapsed * 2.8) * 0.08);
      this.hero.head.rotation.set(
        -0.2 + Math.sin(this.elapsed * 5.0) * 0.08,
        Math.sin(this.elapsed * 3.4) * 0.28,
        Math.cos(this.elapsed * 4.2) * 0.16
      );
      this.hero.leftLeg.rotation.set(0.72, 0, 0);
      this.hero.leftShin.rotation.set(-1.42, 0, 0);
      if (this.hero.leftFoot) this.hero.leftFoot.rotation.set(0.35, 0, 0);
      if (this.hero.rightFoot) this.hero.rightFoot.rotation.set(-0.2, 0, 0);
      this.hero.rightLeg.rotation.set(-0.35, 0, 0);
      this.hero.rightShin.rotation.set(-1.48, 0, 0);
      this.hero.leftArm.rotation.set(0.3, 0, -0.2);
      this.hero.rightArm.rotation.set(0.3, 0, 0.2);
    }

    if (this.hero.dizzyStars) {
      this.hero.dizzyStars.visible = true;
      this.hero.dizzyStars.rotation.y += dt * 5.2;
      this.hero.dizzyStars.rotation.z = Math.sin(this.elapsed * 3.8) * 0.14;
      for (let i = 1; i < this.hero.dizzyStars.children.length; i++) {
        this.hero.dizzyStars.children[i].rotation.z += dt * 4.2;
      }
    }

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.5);
    }
    this.updateChaseCamera(dt);
  }

  private updateCoinsAndPowerups(dt: number, moveStep: number) {
    const spin = this.elapsed * 3.8;
    const hasMagnet = this.magnetTimer > 0;
    // Wide vertical pickup envelope ensures every coin in the jump arc is collected reliably
    const playerFootY = this.playerY - 1.05;
    const playerHeadY = this.playerY + 2.35;

    for (const c of this.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y = spin + c.z * 0.25;

      const prevZ = c.mesh.position.z - moveStep;

      if (hasMagnet && c.z > -16 && c.z < 3) {
        c.magnetized = true;
      }
      if (c.magnetized) {
        c.mesh.position.x = THREE.MathUtils.damp(c.mesh.position.x, this.playerX, 16, dt);
        c.mesh.position.y = THREE.MathUtils.damp(c.mesh.position.y, this.playerY + 1.0, 16, dt);
        c.mesh.position.z = THREE.MathUtils.damp(c.mesh.position.z, 0, 16, dt);
      }

      const cx = c.mesh.position.x;
      const cy = c.mesh.position.y;
      const cz = c.mesh.position.z;

      const dx = Math.abs(cx - this.playerX);
      const inHeight = cy >= playerFootY && cy <= playerHeadY;
      // Swept Z check prevents coins from tunneling past the runner during jumps or high speed!
      const inSweptZ = c.magnetized
        ? Math.abs(cz) < 1.35
        : (prevZ <= 1.1 && cz >= -1.1) || Math.abs(cz) < 1.2;

      if (dx < (hasMagnet ? 1.75 : 1.35) && inHeight && inSweptZ) {
        c.collected = true;
        c.mesh.visible = false;
        this.runCoins++;
        const mult = this.permanentMultiplier * (this.multiplierTimer > 0 ? 2 : 1);
        this.score += 10 * mult;
        soundEngine.playCoin();
        this.spawnBurst(cx, cy, cz, 5, 0);
        this.trackMission('coins_run', this.runCoins, true);
      }
    }

    for (const p of this.powerups) {
      if (p.collected) continue;
      p.mesh.rotation.y = this.elapsed * 2.6;
      p.mesh.position.y = p.y + Math.sin(this.elapsed * 4) * 0.14;

      const dx = Math.abs(p.mesh.position.x - this.playerX);
      const py = p.mesh.position.y;
      const pz = p.mesh.position.z;
      const prevZ = pz - moveStep;
      const inSweptZ = (prevZ <= 1.0 && pz >= -1.0) || Math.abs(pz) < 1.1;

      if (dx < 1.2 && py >= playerFootY && py <= playerHeadY && inSweptZ) {
        p.collected = true;
        p.mesh.visible = false;
        this.trackMission('powerups_total', 1);

        if (p.type === 'magnet') {
          this.magnetTimer = 9.0;
          soundEngine.playPowerup();
        } else if (p.type === 'multiplier') {
          this.multiplierTimer = 10.0;
          soundEngine.playPowerup();
        } else if (p.type === 'jetpack') {
          this.jetpackTimer = 7.5;
          this.jetpackCoinTimer = 0.15;
          this.rollTimer = 0;
          if (this.hero.skateboard) this.hero.skateboard.visible = false;
          this.skateboardTimer = 0;
          soundEngine.playJetpackStart();
          this.showEvent('MASALA JETPACK!', 2.0);
        } else if (p.type === 'sneakers') {
          this.sneakersTimer = 10.0;
          soundEngine.playPowerup();
          this.showEvent('SUPER SNEAKERS!', 2.0);
        } else if (p.type === 'mystery_box') {
          soundEngine.playMysteryBox();
          const roll = Math.random();
          if (roll < 0.38) {
            this.runCoins += 75;
            this.showEvent('MYSTERY BOX: +75 COINS!', 2.4);
          } else if (roll < 0.66) {
            this.runCoins += 150;
            this.showEvent('JACKPOT DABBA: +150 COINS!', 2.6);
          } else if (roll < 0.85) {
            this.jetpackTimer = 6.5;
            this.jetpackCoinTimer = 0.15;
            this.showEvent('MYSTERY BOX: ROCKET JETPACK!', 2.4);
          } else {
            this.magnetTimer = 9.0;
            this.multiplierTimer = 10.0;
            this.showEvent('MYSTERY BOX: MAGNET + 2X!', 2.4);
          }
          this.trackMission('coins_run', this.runCoins, true);
        }
        this.spawnBurst(p.mesh.position.x, py, pz, 14, 0);
        this.emitHud();
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 12 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const sc = Math.max(0.05, 1 - pt.life / pt.maxLife);
      pt.mesh.scale.set(sc, sc, sc);
    }
  }

  private updateChaseCamera(dt: number) {
    // Lower camera snugly behind runner on train roofs; frame sky cleanly during Jetpack flight!
    const roofFactor = THREE.MathUtils.smoothstep(this.groundY, 0.4, TRAIN_HEIGHT);
    const jetFactor = THREE.MathUtils.smoothstep(this.playerY, 4.0, 6.2);
    const camAboveGround = THREE.MathUtils.lerp(4.45, 2.05, roofFactor);
    const jumpLift =
      Math.max(0, this.playerY - this.groundY) *
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.54, 0.32, roofFactor), 0.92, jetFactor);

    const targetCamX = this.playerX * 0.62;
    const targetCamY = this.groundY + camAboveGround + jumpLift;
    const targetCamZ = THREE.MathUtils.lerp(THREE.MathUtils.lerp(7.65, 7.1, roofFactor), 8.8, jetFactor);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 9.0, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 8.0, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 8.0, dt);

    const targetFov = 58 + ((this.worldSpeed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 7 + jetFactor * 6;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4.0, dt);
    this.camera.updateProjectionMatrix();

    if (this.shakeIntensity > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * 0.7;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.5;
    }

    const lookAboveGround = THREE.MathUtils.lerp(1.85, 0.85, roofFactor);
    const lookJumpLift =
      Math.max(0, this.playerY - this.groundY) *
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.48, 0.3, roofFactor), 0.86, jetFactor);
    _camTarget.set(this.playerX * 0.42, this.groundY + lookAboveGround + lookJumpLift, -10);
    this.camera.lookAt(_camTarget);
  }

  private emitHud() {
    const zone = ZONES[this.currentZoneIdx];
    const zoneProgress = (this.distance % ZONE_DISTANCE) / ZONE_DISTANCE;
    const policeProximity = this.policeAlertTimer > 0 ? Math.min(1, this.policeAlertTimer / 6.5) : 0;
    const reviveCost = 50 * Math.pow(2, this.revivesUsed);

    this.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.runCoins,
      totalCoins: this.totalCoins,
      highScore: this.highScore,
      speedMultiplier: this.permanentMultiplier * (this.multiplierTimer > 0 ? 2 : 1),
      permanentMultiplier: this.permanentMultiplier,
      zone,
      zoneProgress,
      zoneBanner: this.zoneBanner,
      eventBanner: this.eventBanner,
      policeProximity,
      magnetRemaining: this.magnetTimer,
      multiplierRemaining: this.multiplierTimer,
      jetpackRemaining: this.jetpackTimer,
      sneakersRemaining: this.sneakersTimer,
      skateboardRemaining: this.skateboardTimer,
      skateboardCooldown: this.skateboardCooldown,
      isMuted: soundEngine.isMuted(),
      isNewRecord: this.isNewRecord,
      crashReason: this.crashReason,
      selectedAvatarId: this.selectedAvatarId,
      unlockedAvatars: this.unlockedAvatars,
      selectedDressId: this.selectedDressId,
      selectedDressColorId: this.selectedDressColorId,
      selectedBoardId: this.selectedBoardId,
      unlockedBoards: this.unlockedBoards,
      missions: this.missions.map((m) => ({ ...m })),
      missionSetLevel: this.missionSetLevel,
      playerLevel: this.playerLevel,
      playerXp: this.playerXp,
      playerXpTarget: this.getXpTargetForLevel(this.playerLevel),
      reviveCost,
      canRevive: this.phase === 'GAME_OVER' && this.totalCoins >= reviveCost,
      closeCallsRun: this.closeCallsRun,
      customModelName: this.customModelName,
      customModelMode: this.customModelMode,
      customModelFlipped: this.customModelFlipped,
      graphicsQuality: this.graphicsQuality,
      dailyReward: evaluateDailyRewardState(this.dailyRewardRecord),
    });
  }

  public dispose() {
    this.disposed = true;
    soundEngine.setMusicPlaying(false);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.clearDynamicEntities();
    this.sceneryChunks.forEach((ch) => {
      this.scene.remove(ch.group);
      this.disposeGroupGeometries(ch.group);
    });
    this.sceneryChunks = [];
    this.clouds.forEach((c) => {
      this.scene.remove(c.mesh);
      this.disposeGroupGeometries(c.mesh);
    });
    this.clouds = [];
    this.trackTiles.forEach((t) => {
      this.scene.remove(t);
      t.geometry.dispose();
      (t.material as THREE.Material).dispose();
    });
    this.trackTiles = [];
    this.railMeshes.forEach((r) => {
      r.geometry.dispose();
      (r.material as THREE.Material).dispose();
    });
    this.railMeshes = [];
    this.oheGantries.forEach((g) => {
      this.scene.remove(g);
      this.disposeGroupGeometries(g);
    });
    this.oheGantries = [];
    this.hero.customController?.dispose();
    this.disposeGroupGeometries(this.hero.root);
    this.disposeGroupGeometries(this.police.root);
    this.disposeGroupGeometries(this.titleTrain);
    this.disposeGroupGeometries(this.titleDecoyTrain);
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.sunHalo.geometry.dispose();
    (this.sunHalo.material as THREE.Material).dispose();
    this.envTexture?.dispose();
    this.particleGeo.dispose();
    this.particleMats.forEach((m) => m.dispose());
    this.tex.dispose();
    this.composer?.dispose();
    this.composerTarget?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
