import type { DailyRewardState } from './dailyRewards';

export type GamePhase = 'TITLE' | 'INTRO_CHASE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type ZoneId = 'station' | 'village' | 'city' | 'river' | 'cave';

export type TrainVariant = 'icf_blue' | 'lhb_red' | 'cargo_olive' | 'tejas_orange' | 'garib_green';

export type ObstacleType = 'low_barricade' | 'high_gantry' | 'tall_pillar';

export type PowerupType = 'magnet' | 'multiplier' | 'jetpack' | 'sneakers' | 'mystery_box';

export type AvatarId = 'nancy';

export type NancyDressId = 'street_hoodie' | 'desi_kurti' | 'party_lehenga' | 'cyber_racer';

export type NancyDressColorId =
  | 'ruby'
  | 'orange'
  | 'gold'
  | 'emerald'
  | 'cyan'
  | 'royal'
  | 'purple'
  | 'midnight';

export interface NancyDressConfig {
  id: NancyDressId;
  name: string;
  hindiTitle: string;
  tagline: string;
}

export interface NancyDressColorConfig {
  id: NancyDressColorId;
  name: string;
  hex: string;
  threeHex: number;
  trimHex: number;
}

export const NANCY_DRESSES: NancyDressConfig[] = [
  {
    id: 'street_hoodie',
    name: 'Street Hoodie',
    hindiTitle: 'स्ट्रीट हुडी',
    tagline: 'Sporty urban jacket with dark joggers & fresh kicks',
  },
  {
    id: 'desi_kurti',
    name: 'Desi Kurti',
    hindiTitle: 'देसी कुर्ती',
    tagline: 'Festive ethnic tunic with golden zari sash & collar trim',
  },
  {
    id: 'party_lehenga',
    name: 'Festive Skirt',
    hindiTitle: 'पार्टी लहंगा',
    tagline: 'Pleated flared skirt with metallic silk sheen & waist belt',
  },
  {
    id: 'cyber_racer',
    name: 'Neon Tracksuit',
    hindiTitle: 'नियॉन रेसर',
    tagline: 'Glossy pro-runner suit with glowing chest badge & stripes',
  },
];

export const NANCY_DRESS_COLORS: NancyDressColorConfig[] = [
  { id: 'ruby', name: 'Ruby Red', hex: '#E11D48', threeHex: 0xe11d48, trimHex: 0xfde047 },
  { id: 'orange', name: 'Sunset Orange', hex: '#F97316', threeHex: 0xf97316, trimHex: 0xfef08a },
  { id: 'gold', name: 'Sunny Gold', hex: '#FACC15', threeHex: 0xfacc15, trimHex: 0xf8fafc },
  { id: 'emerald', name: 'Emerald', hex: '#22C55E', threeHex: 0x22c55e, trimHex: 0xfde047 },
  { id: 'cyan', name: 'Electric Cyan', hex: '#06B6D4', threeHex: 0x06b6d4, trimHex: 0xf8fafc },
  { id: 'royal', name: 'Royal Blue', hex: '#2563EB', threeHex: 0x2563eb, trimHex: 0x38bdf8 },
  { id: 'purple', name: 'Neon Purple', hex: '#A855F7', threeHex: 0xa855f7, trimHex: 0xf472b6 },
  { id: 'midnight', name: 'Midnight', hex: '#1E293B', threeHex: 0x1e293b, trimHex: 0x38bdf8 },
];

export type BoardId = 'desi_surf' | 'saffron_rocket' | 'neon_rickshaw';

export type GraphicsQuality = 'ultra' | 'high' | 'medium' | 'low' | 'super_low';

export type MissionMetric =
  | 'coins_run'
  | 'distance_run'
  | 'jumps_total'
  | 'slides_total'
  | 'powerups_total'
  | 'skateboards_total'
  | 'close_calls_total';

export interface MissionProgress {
  id: string;
  label: string;
  metric: MissionMetric;
  target: number;
  current: number;
  completed: boolean;
}

export interface BoardConfig {
  id: BoardId;
  name: string;
  hindiTitle: string;
  tagline: string;
  cost: number;
  deckHex: number;
  trimHex: number;
  glowHex: number;
  primaryCss: string;
  secondaryCss: string;
}

export const BOARDS: BoardConfig[] = [
  {
    id: 'desi_surf',
    name: 'Desi Surf',
    hindiTitle: 'देसी सर्फ़',
    tagline: 'Electric cyan & saffron classic hoverboard',
    cost: 0,
    deckHex: 0x0ea5e9,
    trimHex: 0xf97316,
    glowHex: 0x38bdf8,
    primaryCss: '#0EA5E9',
    secondaryCss: '#F97316',
  },
  {
    id: 'saffron_rocket',
    name: 'Tejas Turbo',
    hindiTitle: 'तेजस टर्बो',
    tagline: 'Saffron-maroon aerodynamic board with gold trim',
    cost: 150,
    deckHex: 0xea580c,
    trimHex: 0xfacc15,
    glowHex: 0xf59e0b,
    primaryCss: '#EA580C',
    secondaryCss: '#FACC15',
  },
  {
    id: 'neon_rickshaw',
    name: 'Auto Neon',
    hindiTitle: 'ऑटो नियॉन',
    tagline: 'Mumbai emerald-black chassis with magenta plasma glow',
    cost: 300,
    deckHex: 0x10b981,
    trimHex: 0xfacc15,
    glowHex: 0xec4899,
    primaryCss: '#10B981',
    secondaryCss: '#EC4899',
  },
];

export interface AvatarConfig {
  id: AvatarId;
  name: string;
  hindiTitle: string;
  tagline: string;
  cost: number;
  primaryHex: string;
  secondaryHex: string;
  pantsHex: string;
  skinHex: number;
  jacketHex: number;
  accentHex: number;
  pantsColor: number;
  shoeHex: number;
  headwear: 'cap' | 'ponytail' | 'shades' | 'turban';
  modelUrl?: string;
}

export const AVATARS: AvatarConfig[] = [
  {
    id: 'nancy',
    name: 'Nancy',
    hindiTitle: 'नैन्सी · 3D रनर',
    tagline: 'Real 3D rigged runner with retro jacket & sneaker stride',
    cost: 0,
    modelUrl: '/models/nancy/nancy.glb',
    primaryHex: '#E11D48',
    secondaryHex: '#38BDF8',
    pantsHex: '#1E293B',
    skinHex: 0xf1c2a0,
    jacketHex: 0xbe123c,
    accentHex: 0x38bdf8,
    pantsColor: 0x1e293b,
    shoeHex: 0xf8fafc,
    headwear: 'ponytail',
  },
];

export interface ZoneConfig {
  id: ZoneId;
  name: string;
  hindiName: string;
  subtitle: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  accentHex: string;
  platformWallColor: number;
}

export const ZONES: ZoneConfig[] = [
  {
    id: 'station',
    name: 'Central Station',
    hindiName: 'सेंट्रल स्टेशन',
    subtitle: 'Busy Indian Railway Junction',
    skyTop: 0x1d75e8,
    skyHorizon: 0x87cefa,
    fogColor: 0x88cffa,
    fogDensity: 0.0062,
    sunColor: 0xfff5e0,
    sunIntensity: 2.35,
    hemiSky: 0x9be0ff,
    hemiGround: 0x6d5c4e,
    hemiIntensity: 1.05,
    accentHex: '#F97316',
    platformWallColor: 0xc8a97e,
  },
  {
    id: 'village',
    name: 'Desi Village',
    hindiName: 'हरित गाँव',
    subtitle: 'Khaprel Cottages & Lush Fields',
    skyTop: 0x2284ee,
    skyHorizon: 0x9ae0ff,
    fogColor: 0x96dcfa,
    fogDensity: 0.0062,
    sunColor: 0xfff8e6,
    sunIntensity: 2.3,
    hemiSky: 0xa7e6ff,
    hemiGround: 0x5c7344,
    hemiIntensity: 1.1,
    accentHex: '#22C55E',
    platformWallColor: 0xb08968,
  },
  {
    id: 'city',
    name: 'Shehar Bazaar',
    hindiName: 'शहर बाज़ार',
    subtitle: 'Colorful Indian Flats & Shops',
    skyTop: 0x256fd6,
    skyHorizon: 0x93c5fd,
    fogColor: 0x8ec3fa,
    fogDensity: 0.0066,
    sunColor: 0xffeacc,
    sunIntensity: 2.25,
    hemiSky: 0x9ed8ff,
    hemiGround: 0x6e5d56,
    hemiIntensity: 1.05,
    accentHex: '#EC4899',
    platformWallColor: 0x9e9289,
  },
  {
    id: 'river',
    name: 'Ganga River Bridge',
    hindiName: 'गंगा ब्रिज',
    subtitle: 'Steel Viaduct Over Blue Waters',
    skyTop: 0x1a7ae0,
    skyHorizon: 0x7dd3fc,
    fogColor: 0x80d4fb,
    fogDensity: 0.0062,
    sunColor: 0xfff6e5,
    sunIntensity: 2.4,
    hemiSky: 0x9ae6ff,
    hemiGround: 0x2e6f8e,
    hemiIntensity: 1.15,
    accentHex: '#06B6D4',
    platformWallColor: 0x64748b,
  },
  {
    id: 'cave',
    name: 'Sahyadri Cave',
    hindiName: 'पहाड़ी सुरंग',
    subtitle: 'Mountain Rock Tunnel & Warm Lamps',
    skyTop: 0x090f1d,
    skyHorizon: 0x162238,
    fogColor: 0x0f172a,
    fogDensity: 0.015,
    sunColor: 0xffd29d,
    sunIntensity: 1.5,
    hemiSky: 0x3b4d6b,
    hemiGround: 0x261d17,
    hemiIntensity: 0.56,
    accentHex: '#F59E0B',
    platformWallColor: 0x334155,
  },
];

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  coins: number;
  totalCoins: number;
  highScore: number;
  speedMultiplier: number;
  permanentMultiplier: number;
  zone: ZoneConfig;
  zoneProgress: number;
  zoneBanner: string | null;
  eventBanner: string | null;
  policeProximity: number;
  magnetRemaining: number;
  multiplierRemaining: number;
  jetpackRemaining: number;
  sneakersRemaining: number;
  skateboardRemaining: number;
  skateboardCooldown: number;
  isMuted: boolean;
  isNewRecord: boolean;
  crashReason: string;
  selectedAvatarId: AvatarId;
  unlockedAvatars: AvatarId[];
  selectedDressId: NancyDressId;
  selectedDressColorId: NancyDressColorId;
  selectedBoardId: BoardId;
  unlockedBoards: BoardId[];
  missions: MissionProgress[];
  missionSetLevel: number;
  playerLevel: number;
  playerXp: number;
  playerXpTarget: number;
  reviveCost: number;
  canRevive: boolean;
  closeCallsRun: number;
  customModelName: string | null;
  customModelMode: 'clips' | 'bones' | 'mesh' | null;
  customModelFlipped: boolean;
  graphicsQuality: GraphicsQuality;
  dailyReward: DailyRewardState;
}
