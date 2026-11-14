import React, { useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Home,
  Backpack,
  X,
  Check,
  Lock,
  Settings,
  Flame,
  Target,
  Heart,
  Zap,
  Trophy,
  Gift,
  Shirt,
  Star,
} from 'lucide-react';
import type { LobbyTab } from '../App';
import {
  AVATARS,
  AvatarId,
  BOARDS,
  BoardId,
  GraphicsQuality,
  HudSnapshot,
  NANCY_DRESS_COLORS,
  NANCY_DRESSES,
  NancyDressColorId,
  NancyDressId,
} from '../game/types';

const GRAPHICS_OPTIONS: Array<{
  id: GraphicsQuality;
  label: string;
  badge: string;
  desc: string;
}> = [
  {
    id: 'ultra',
    label: 'Ultra',
    badge: 'GTA Cinematic',
    desc: 'HDR bloom, wet specular tracks, clearcoat trains, dusk color grading & darkest 2048px shadows',
  },
  {
    id: 'high',
    label: 'High',
    badge: 'Ultra HD',
    desc: '2048px soft shadows, IBL reflections, 3D rails & sun bloom',
  },
  {
    id: 'medium',
    label: 'Medium',
    badge: 'Balanced',
    desc: 'HD textures, 1024px shadows, clouds & smooth frame rate',
  },
  {
    id: 'low',
    label: 'Low',
    badge: 'Battery',
    desc: 'Shadows off with crisp lighting for cooler performance',
  },
  {
    id: 'super_low',
    label: 'Super Low',
    badge: 'Max FPS',
    desc: 'Lightweight shaders & minimal GPU load for older phones',
  },
];

interface GameUIProps {
  hud: HudSnapshot;
  lobbyTab: LobbyTab;
  onSelectLobbyTab: (tab: LobbyTab) => void;
  showSettings: boolean;
  onSetShowSettings: (open: boolean) => void;
  showDailyRewards: boolean;
  onSetShowDailyRewards: (open: boolean) => void;
  showCustomise: boolean;
  onSetShowCustomise: (open: boolean) => void;
  onSelectDress: (dressId: NancyDressId) => void;
  onSelectDressColor: (colorId: NancyDressColorId) => void;
  onClaimDailyReward: () => number;
  onSelectGraphics: (quality: GraphicsQuality) => void;
  onStart: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onReturnTitle: () => void;
  onSelectAvatar: (id: AvatarId) => void;
  onUnlockAvatar: (id: AvatarId) => void;
  onSelectBoard: (id: BoardId) => void;
  onUnlockBoard: (id: BoardId) => void;
  onActivateSkateboard: () => void;
  onRevive: () => void;
  onUploadCustomModel: (file: File) => Promise<{ ok: boolean; error?: string }>;
  onToggleCustomFlip: () => void;
  onClearCustomModel: () => void;
}

const COMIC_PANEL =
  'bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-3xl shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_6px_0_#0b132b]';
const COMIC_CARD =
  'bg-[#1c387d] border-[3px] border-[#0b132b] rounded-2xl shadow-[inset_0_2px_0_rgba(255,255,255,0.18),0_4px_0_#0b132b]';
const COMIC_BTN_BASE =
  'border-[3px] border-[#0b132b] shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_4px_0_#0b132b] active:translate-y-[2px] active:shadow-[inset_0_2px_0_rgba(255,255,255,0.25),0_2px_0_#0b132b] transition cursor-pointer whitespace-nowrap shrink-0';

function RupeeCoinSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#F59E0B" stroke="#0b132b" strokeWidth="3" />
      <circle cx="16" cy="16" r="10" fill="#FDE047" />
      <text
        x="16"
        y="21"
        textAnchor="middle"
        fill="#78350F"
        fontSize="15"
        fontWeight="900"
        fontFamily="sans-serif"
      >
        ₹
      </text>
    </svg>
  );
}

function TitleLockupSvg() {
  return (
    <svg
      viewBox="0 0 340 112"
      className="w-full max-w-[285px] mx-auto drop-shadow-[0_6px_0_rgba(11,19,43,0.9)]"
      aria-label="Desi Rail Rush"
    >
      <defs>
        <linearGradient id="desiGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="52%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <rect x="64" y="6" width="70" height="5" rx="2.5" fill="#F97316" stroke="#0b132b" strokeWidth="1.5" />
      <rect x="136" y="6" width="68" height="5" rx="2.5" fill="#F8FAFC" stroke="#0b132b" strokeWidth="1.5" />
      <rect x="206" y="6" width="70" height="5" rx="2.5" fill="#22C55E" stroke="#0b132b" strokeWidth="1.5" />

      <text
        x="170"
        y="52"
        textAnchor="middle"
        fill="#0b132b"
        stroke="#0b132b"
        strokeWidth="12"
        strokeLinejoin="round"
        fontFamily="Outfit, sans-serif"
        fontWeight="900"
        fontSize="44"
        letterSpacing="1.5"
      >
        DESI RAIL
      </text>
      <text
        x="170"
        y="52"
        textAnchor="middle"
        fill="url(#desiGrad)"
        fontFamily="Outfit, sans-serif"
        fontWeight="900"
        fontSize="44"
        letterSpacing="1.5"
      >
        DESI RAIL
      </text>

      <text
        x="170"
        y="94"
        textAnchor="middle"
        fill="#0b132b"
        stroke="#0b132b"
        strokeWidth="11"
        strokeLinejoin="round"
        fontFamily="Outfit, sans-serif"
        fontWeight="900"
        fontSize="38"
        letterSpacing="4"
      >
        RUSH
      </text>
      <text
        x="170"
        y="94"
        textAnchor="middle"
        fill="#38BDF8"
        fontFamily="Outfit, sans-serif"
        fontWeight="900"
        fontSize="38"
        letterSpacing="4"
      >
        RUSH
      </text>
    </svg>
  );
}

export const GameUI: React.FC<GameUIProps> = ({
  hud,
  lobbyTab,
  onSelectLobbyTab,
  showSettings,
  onSetShowSettings,
  showDailyRewards,
  onSetShowDailyRewards,
  showCustomise,
  onSetShowCustomise,
  onSelectDress,
  onSelectDressColor,
  onClaimDailyReward,
  onSelectGraphics,
  onStart,
  onTogglePause,
  onToggleMute,
  onReturnTitle,
  onSelectBoard,
  onUnlockBoard,
  onActivateSkateboard,
  onRevive,
}) => {
  const { phase } = hud;
  const [inventoryTab, setInventoryTab] = useState<'boards' | 'runner'>('boards');
  const [justClaimedCoins, setJustClaimedCoins] = useState<number | null>(null);

  const handleClaimDaily = () => {
    const granted = onClaimDailyReward();
    if (granted > 0) {
      setJustClaimedCoins(granted);
    }
  };

  const activeAvatar = AVATARS[0];
  const activeBoard = BOARDS.find((b) => b.id === hud.selectedBoardId) || BOARDS[0];
  const activeDress = NANCY_DRESSES.find((d) => d.id === hud.selectedDressId) || NANCY_DRESSES[0];
  const activeDressColor =
    NANCY_DRESS_COLORS.find((c) => c.id === hud.selectedDressColorId) || NANCY_DRESS_COLORS[0];
  const activeRunnerLabel = activeAvatar.name;
  const levelPct = Math.min(
    100,
    Math.max(4, Math.round((hud.playerXp / Math.max(1, hud.playerXpTarget)) * 100))
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
      {/* IN-GAME TOP PERIMETER HUD */}
      {phase !== 'TITLE' && (
        <div className="flex items-start justify-between gap-2 p-3 sm:p-4">
          {/* Top-Left: Score, Distance & Current Zone */}
          <div className="bg-[#14285c]/92 border-[3px] border-[#0b132b] rounded-2xl px-3 py-2 min-w-[150px] shadow-[inset_0_2px_0_rgba(255,255,255,0.2),0_4px_0_#0b132b]">
            <div className="flex items-baseline gap-2">
              <span className="font-mono-num text-xl sm:text-2xl font-black tracking-tight text-white drop-shadow-[0_2px_0_#0b132b]">
                {hud.score.toLocaleString()}
              </span>
              {hud.speedMultiplier > 1 && (
                <span className="font-mono-num text-xs font-black text-sky-300">
                  {hud.speedMultiplier}X
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200 mt-0.5">
              <span className="font-mono-num text-amber-300">{hud.distance}m</span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[115px]">{hud.zone.name}</span>
            </div>
            <div className="w-full h-2 bg-[#0b132b] rounded-full overflow-hidden mt-1.5 p-[1px]">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.round(hud.zoneProgress * 100)}%`,
                  backgroundColor: hud.zone.accentHex,
                }}
              />
            </div>
          </div>

          {/* Top-Right: Rupee Coins + Action Controls */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <div className="bg-[#14285c]/92 border-[3px] border-[#0b132b] rounded-2xl px-2.5 h-11 flex items-center gap-1.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.2),0_4px_0_#0b132b]">
              <RupeeCoinSvg className="w-5 h-5 shrink-0" />
              <span className="font-mono-num text-base font-black text-amber-300">
                {hud.coins}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.isMuted ? 'Unmute audio' : 'Mute audio'}
              className={`w-11 h-11 rounded-2xl bg-[#1c387d] text-white hover:bg-[#24469c] flex items-center justify-center ${COMIC_BTN_BASE}`}
            >
              {hud.isMuted ? <VolumeX className="w-5 h-5 text-slate-300" /> : <Volume2 className="w-5 h-5" />}
            </button>

            {(phase === 'PLAYING' || phase === 'PAUSED') && (
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className={`w-11 h-11 rounded-2xl bg-[#facc15] text-[#0b132b] hover:bg-[#fde047] flex items-center justify-center ${COMIC_BTN_BASE}`}
              >
                {phase === 'PAUSED' ? <Play className="w-5 h-5 fill-current" /> : <Pause className="w-5 h-5 fill-current" />}
              </button>
            )}
          </div>
        </div>
      )}

      {/* SUBWAY SURFERS STYLE CARTOONISH LOBBY (TITLE PHASE) */}
      {phase === 'TITLE' && (
        <div className="flex flex-col justify-between h-full">
          {/* Top Bar: Left-Top Level Badge + Coin Bank | Right Mute + Settings */}
          {!showCustomise && (
            <div className="flex items-start justify-between gap-2 px-3.5 pt-3.5 pb-1">
              <div className="flex flex-col items-start gap-1.5 min-w-0">
                {/* LOBBY-ONLY TOP-LEFT LEVEL BADGE + XP BAR */}
                <div className="bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-2xl px-2.5 py-1.5 flex items-center gap-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_4px_0_#0b132b]">
                  <div className="w-7 h-7 rounded-xl bg-gradient-to-b from-[#fde047] to-[#f59e0b] border-2 border-[#0b132b] flex items-center justify-center shrink-0">
                    <Star className="w-4 h-4 text-[#0b132b] fill-current" />
                  </div>
                  <div className="min-w-[82px]">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display font-black text-xs text-amber-300 tracking-wide">
                        LVL <span className="font-mono-num text-white">{hud.playerLevel}</span>
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-sky-200">
                        {hud.playerXp}/{hud.playerXpTarget}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#0b132b] rounded-full overflow-hidden mt-0.5 p-[1px]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#4ade80] transition-all duration-300"
                        style={{ width: `${levelPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Coin Bank + Best + Multiplier */}
                <div className="bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-2xl px-2.5 h-9 flex items-center gap-2 text-xs font-extrabold shadow-[inset_0_2px_0_rgba(255,255,255,0.2),0_3px_0_#0b132b]">
                  <div className="flex items-center gap-1">
                    <RupeeCoinSvg className="w-4 h-4 shrink-0" />
                    <span className="font-mono-num text-xs text-amber-300">
                      {hud.totalCoins.toLocaleString()}
                    </span>
                  </div>
                  <span className="text-sky-300/40" aria-hidden="true">|</span>
                  <span className="text-sky-100 whitespace-nowrap text-[11px]">
                    Best <span className="font-mono-num text-white ml-0.5">{hud.highScore.toLocaleString()}</span>
                  </span>
                  <span className="text-sky-300/40" aria-hidden="true">|</span>
                  <span className="font-mono-num text-cyan-300 font-black text-[11px]">
                    {hud.permanentMultiplier}X
                  </span>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={hud.isMuted ? 'Unmute audio' : 'Mute audio'}
                  className={`w-11 h-11 rounded-2xl bg-[#1c387d] text-white hover:bg-[#24469c] flex items-center justify-center ${COMIC_BTN_BASE}`}
                >
                  {hud.isMuted ? <VolumeX className="w-5 h-5 text-slate-300" /> : <Volume2 className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetShowDailyRewards(false);
                    onSetShowCustomise(false);
                    onSetShowSettings(true);
                  }}
                  aria-label="Graphics settings"
                  className={`w-11 h-11 rounded-2xl bg-[#1c387d] text-amber-300 hover:bg-[#24469c] flex items-center justify-center ${COMIC_BTN_BASE}`}
                >
                  <Settings className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* HOME TAB: Live 3D Nancy & Trains Showcase + Cartoon CTA */}
          {lobbyTab === 'home' && !showCustomise && (
            <div className="flex-1 min-h-0 flex flex-col justify-between px-4 pb-3">
              {/* Upper Title Lockup */}
              <div className="text-center pt-0.5">
                <TitleLockupSvg />
                <div className="inline-flex items-center gap-1.5 bg-[#14285c]/90 border-2 border-[#0b132b] rounded-full px-3 py-1 mt-1 shadow-[0_3px_0_#0b132b]">
                  <span className="text-[11px] font-extrabold text-white">{activeRunnerLabel}</span>
                  <span className="text-sky-300/60" aria-hidden="true">·</span>
                  <span className="text-[11px] font-extrabold text-amber-300">{activeDress.name}</span>
                  <span className="text-sky-300/60" aria-hidden="true">·</span>
                  <span className="text-[11px] font-extrabold text-cyan-300">{activeBoard.name}</span>
                </div>
              </div>

              {/* Open Center Stage for 3D Nancy */}
              <div className="flex-1" />

              {/* Bottom Arcade Action Stack above Bottom Nav */}
              <div className="pointer-events-auto flex flex-col items-center gap-2">
                <div className="w-full max-w-[332px] flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setJustClaimedCoins(null);
                        onSetShowDailyRewards(true);
                      }}
                      aria-label="Open daily login rewards"
                      className={`h-11 px-3 rounded-2xl font-display font-black text-xs flex items-center justify-center gap-1.5 ${COMIC_BTN_BASE} ${
                        hud.dailyReward.canClaimToday
                          ? 'bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] text-[#0b132b] hover:brightness-105'
                          : 'bg-[#1c387d] text-white hover:bg-[#24469c]'
                      }`}
                    >
                      <Gift
                        className={`w-4 h-4 shrink-0 ${
                          hud.dailyReward.canClaimToday ? 'text-[#0b132b]' : 'text-amber-300'
                        }`}
                      />
                      <span>{hud.dailyReward.canClaimToday ? 'Daily · Claim' : 'Daily Rewards'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSetShowCustomise(true)}
                      aria-label="Customise Nancy dress and color"
                      className={`h-11 px-3 rounded-2xl bg-gradient-to-b from-[#f472b6] via-[#ec4899] to-[#db2777] text-white font-display font-black text-xs flex items-center justify-center gap-1.5 hover:brightness-105 ${COMIC_BTN_BASE}`}
                    >
                      <Shirt className="w-4 h-4 shrink-0" />
                      <span>Customise</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onStart}
                    className={`w-full h-12 rounded-2xl bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] text-[#052e16] font-display font-black text-lg tracking-wide hover:brightness-105 flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
                  >
                    <Play className="w-5 h-5 fill-current shrink-0" />
                    <span>TAP TO RUN</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* LIVE 3D CHARACTER CUSTOMISE DRAWER (Dress & Color) */}
          {showCustomise && (
            <div className="flex-1 min-h-0 flex flex-col justify-between z-20">
              {/* Top Showcase Header keeping Nancy visible below it */}
              <div className="pointer-events-auto flex items-center justify-between gap-2 px-3.5 pt-3.5">
                <div className="bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-2xl px-3 h-11 flex items-center gap-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_4px_0_#0b132b]">
                  <Shirt className="w-4 h-4 text-pink-300 shrink-0" />
                  <span className="font-display font-black text-sm text-white">
                    Customise Nancy
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSetShowCustomise(false)}
                  aria-label="Close character customise"
                  className={`w-11 h-11 rounded-2xl bg-[#ef4444] text-white hover:bg-[#f87171] flex items-center justify-center ${COMIC_BTN_BASE}`}
                >
                  <X className="w-5 h-5 stroke-[3]" />
                </button>
              </div>

              {/* Unobstructed upper viewport showing 3D Nancy live */}
              <div className="flex-1 min-h-[160px]" />

              {/* Bottom Cartoonish Dress & Color Drawer */}
              <div className="pointer-events-auto bg-[#14285c]/96 border-t-[3px] border-[#0b132b] rounded-t-3xl px-4 pt-3 pb-3.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_-8px_24px_rgba(11,19,43,0.75)] flex flex-col gap-3">
                {/* Dress Style Section */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-display font-black text-xs text-sky-200 uppercase tracking-wider">
                      Dress Style
                    </span>
                    <span className="text-xs font-extrabold text-amber-300">
                      {activeDress.name} · {activeDress.hindiTitle}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {NANCY_DRESSES.map((dress) => {
                      const active = hud.selectedDressId === dress.id;
                      return (
                        <button
                          key={dress.id}
                          type="button"
                          onClick={() => onSelectDress(dress.id)}
                          className={`h-11 px-2.5 rounded-2xl border-[3px] border-[#0b132b] font-display font-black text-xs flex items-center justify-between gap-1.5 transition cursor-pointer ${
                            active
                              ? 'bg-gradient-to-b from-[#fde047] to-[#f59e0b] text-[#0b132b] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_3px_0_#0b132b]'
                              : 'bg-[#1c387d] text-white hover:bg-[#24469c] shadow-[0_3px_0_#0b132b]'
                          }`}
                        >
                          <span className="truncate">{dress.name}</span>
                          {active && <Check className="w-4 h-4 shrink-0 stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dress Color Swatches */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-display font-black text-xs text-sky-200 uppercase tracking-wider">
                      Dress Color
                    </span>
                    <span className="text-xs font-extrabold text-cyan-300">
                      {activeDressColor.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {NANCY_DRESS_COLORS.map((col) => {
                      const active = hud.selectedDressColorId === col.id;
                      const isLight = col.id === 'gold';
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => onSelectDressColor(col.id)}
                          aria-label={`Select ${col.name} dress color`}
                          className={`h-11 rounded-2xl border-[3px] flex items-center justify-center transition cursor-pointer active:translate-y-[2px] ${
                            active
                              ? 'border-white ring-2 ring-[#facc15] shadow-[0_3px_0_#0b132b] scale-[1.03]'
                              : 'border-[#0b132b] shadow-[inset_0_2px_0_rgba(255,255,255,0.3),0_3px_0_#0b132b] hover:brightness-110'
                          }`}
                          style={{ backgroundColor: col.hex }}
                        >
                          {active && (
                            <Check
                              className={`w-5 h-5 stroke-[3] ${
                                isLight ? 'text-[#0b132b]' : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onSetShowCustomise(false)}
                    className={`h-12 px-5 rounded-2xl bg-[#1c387d] text-white hover:bg-[#24469c] font-display font-black text-sm flex items-center justify-center ${COMIC_BTN_BASE}`}
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={onStart}
                    className={`flex-1 h-12 rounded-2xl bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] text-[#052e16] font-display font-black text-base flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>TAP TO RUN</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* MISSIONS FULL SCREEN OVERLAY (Left Bottom Nav Item) */}
          {lobbyTab === 'missions' && (
            <div className="pointer-events-auto absolute inset-0 bg-[#0b132b]/95 flex flex-col p-4 z-20">
              <div className="flex items-center justify-between gap-2 pb-3 border-b-[3px] border-[#0b132b]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#34d399] to-[#059669] border-[3px] border-[#0b132b] flex items-center justify-center shrink-0 shadow-[0_3px_0_#0b132b]">
                    <Target className="w-5 h-5 text-[#052e16]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-xl font-black text-white leading-tight drop-shadow-[0_2px_0_#0b132b]">
                      Missions · Set {hud.missionSetLevel}
                    </h2>
                    <p className="text-[11px] font-bold text-sky-200 truncate">
                      Multiplier{' '}
                      <span className="font-mono-num text-cyan-300 font-black">
                        {hud.permanentMultiplier}X
                      </span>
                      {' · '}Complete all 3 tasks
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="bg-[#14285c] border-[3px] border-[#0b132b] rounded-2xl px-2.5 h-11 flex items-center gap-1.5 shadow-[0_3px_0_#0b132b]">
                    <RupeeCoinSvg className="w-4 h-4 shrink-0" />
                    <span className="font-mono-num text-sm font-black text-amber-300">
                      {hud.totalCoins.toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectLobbyTab('home')}
                    aria-label="Close missions"
                    className={`w-11 h-11 rounded-2xl bg-[#ef4444] text-white hover:bg-[#f87171] flex items-center justify-center ${COMIC_BTN_BASE}`}
                  >
                    <X className="w-5 h-5 stroke-[3]" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto touch-pan-y py-3 flex flex-col gap-3">
                <div className={`${COMIC_CARD} p-3.5 flex items-center gap-3`}>
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-[#fde047] to-[#f59e0b] border-[3px] border-[#0b132b] flex items-center justify-center shrink-0 shadow-[0_3px_0_#0b132b]">
                    <Trophy className="w-5 h-5 text-[#0b132b]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-white">
                      Set Reward: <span className="text-amber-300">+1X Multiplier &amp; ₹100</span>
                    </div>
                    <div className="text-[11px] font-semibold text-sky-200 mt-0.5">
                      Finish all 3 tasks below to permanently boost your score multiplier
                    </div>
                  </div>
                </div>

                {hud.missions.map((m) => {
                  const pct = Math.min(100, Math.round((m.current / Math.max(1, m.target)) * 100));
                  return (
                    <div
                      key={m.id}
                      className={`rounded-2xl p-3.5 border-[3px] border-[#0b132b] shadow-[inset_0_2px_0_rgba(255,255,255,0.16),0_4px_0_#0b132b] ${
                        m.completed ? 'bg-[#124e3f]' : 'bg-[#14285c]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-white">{m.label}</span>
                        <span
                          className={`font-mono-num text-xs font-black px-2.5 py-0.5 rounded-lg border-2 border-[#0b132b] shrink-0 ${
                            m.completed
                              ? 'bg-[#4ade80] text-[#052e16]'
                              : 'bg-[#0b132b] text-amber-300'
                          }`}
                        >
                          {m.completed ? 'DONE' : `${m.current}/${m.target}`}
                        </span>
                      </div>
                      <div className="w-full h-3.5 bg-[#0b132b] rounded-full overflow-hidden mt-2.5 p-[2px]">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            m.completed
                              ? 'bg-gradient-to-r from-[#4ade80] to-[#22c55e]'
                              : 'bg-gradient-to-r from-[#fde047] to-[#f97316]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectLobbyTab('home')}
                  className={`h-12 px-5 rounded-2xl bg-[#1c387d] text-white hover:bg-[#24469c] font-display font-black text-sm flex items-center justify-center gap-1.5 ${COMIC_BTN_BASE}`}
                >
                  <Home className="w-4 h-4 text-amber-300" />
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  onClick={onStart}
                  className={`flex-1 h-12 rounded-2xl bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] text-[#052e16] font-display font-black text-base flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>TAP TO RUN</span>
                </button>
              </div>
            </div>
          )}

          {/* INVENTORY FULL SCREEN OVERLAY (Right Bottom Nav Item) */}
          {lobbyTab === 'inventory' && (
            <div className="pointer-events-auto absolute inset-0 bg-[#0b132b]/95 flex flex-col p-4 z-20">
              <div className="flex items-center justify-between gap-2 pb-3 border-b-[3px] border-[#0b132b]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#38bdf8] to-[#0284c7] border-[3px] border-[#0b132b] flex items-center justify-center shrink-0 shadow-[0_3px_0_#0b132b]">
                    <Backpack className="w-5 h-5 text-[#082f49]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-xl font-black text-white leading-tight drop-shadow-[0_2px_0_#0b132b]">
                      Inventory
                    </h2>
                    <p className="text-[11px] font-bold text-sky-200 truncate">
                      {inventoryTab === 'boards'
                        ? 'Double-tap mid-run to ride & shield 1 hit'
                        : '3D rigged runner with sprint animations'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="bg-[#14285c] border-[3px] border-[#0b132b] rounded-2xl px-2.5 h-11 flex items-center gap-1.5 shadow-[0_3px_0_#0b132b]">
                    <RupeeCoinSvg className="w-4 h-4 shrink-0" />
                    <span className="font-mono-num text-sm font-black text-amber-300">
                      {hud.totalCoins.toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectLobbyTab('home')}
                    aria-label="Close inventory"
                    className={`w-11 h-11 rounded-2xl bg-[#ef4444] text-white hover:bg-[#f87171] flex items-center justify-center ${COMIC_BTN_BASE}`}
                  >
                    <X className="w-5 h-5 stroke-[3]" />
                  </button>
                </div>
              </div>

              {/* Segmented Comic Switch */}
              <div className="grid grid-cols-2 gap-2 bg-[#0f1f48] p-1.5 rounded-2xl border-[3px] border-[#0b132b] mt-3">
                <button
                  type="button"
                  onClick={() => setInventoryTab('boards')}
                  className={`h-11 rounded-xl font-display font-black text-xs transition cursor-pointer whitespace-nowrap ${
                    inventoryTab === 'boards'
                      ? 'bg-gradient-to-b from-[#38bdf8] to-[#0ea5e9] text-[#082f49] border-2 border-[#0b132b] shadow-[inset_0_2px_0_rgba(255,255,255,0.4),0_3px_0_#0b132b]'
                      : 'text-sky-200 hover:bg-white/5'
                  }`}
                >
                  Hoverboards
                </button>
                <button
                  type="button"
                  onClick={() => setInventoryTab('runner')}
                  className={`h-11 rounded-xl font-display font-black text-xs transition cursor-pointer whitespace-nowrap ${
                    inventoryTab === 'runner'
                      ? 'bg-gradient-to-b from-[#fde047] to-[#f59e0b] text-[#0b132b] border-2 border-[#0b132b] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_3px_0_#0b132b]'
                      : 'text-sky-200 hover:bg-white/5'
                  }`}
                >
                  Runner · Nancy
                </button>
              </div>

              <div className="flex-1 overflow-y-auto touch-pan-y py-3 flex flex-col gap-2.5">
                {inventoryTab === 'boards' &&
                  BOARDS.map((b) => {
                    const isUnlocked = hud.unlockedBoards.includes(b.id);
                    const isSelected = hud.selectedBoardId === b.id;
                    const canAfford = hud.totalCoins >= b.cost;

                    return (
                      <div
                        key={b.id}
                        className={`rounded-2xl p-3.5 border-[3px] border-[#0b132b] shadow-[inset_0_2px_0_rgba(255,255,255,0.18),0_4px_0_#0b132b] flex items-center justify-between gap-3 ${
                          isSelected ? 'bg-[#214596]' : 'bg-[#14285c]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-12 h-12 rounded-xl shrink-0 border-[3px] border-[#0b132b] flex items-center justify-center font-display font-black text-lg text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_3px_0_#0b132b]"
                            style={{
                              background: `linear-gradient(135deg, ${b.primaryCss}, ${b.secondaryCss})`,
                            }}
                          >
                            {b.name[0]}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-display font-black text-base text-white">
                                {b.name}
                              </span>
                              <span className="text-[11px] text-cyan-300 font-bold truncate">
                                {b.hindiTitle}
                              </span>
                            </div>
                            <p className="text-[11px] font-medium text-sky-200 leading-snug mt-0.5 line-clamp-2">
                              {b.tagline}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isSelected ? (
                            <span className="h-11 px-3 rounded-xl bg-[#4ade80] border-[3px] border-[#0b132b] text-[#052e16] text-xs font-black flex items-center gap-1 whitespace-nowrap shadow-[0_3px_0_#0b132b]">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                              Equipped
                            </span>
                          ) : isUnlocked ? (
                            <button
                              type="button"
                              onClick={() => onSelectBoard(b.id)}
                              className={`h-11 px-3.5 rounded-xl bg-gradient-to-b from-[#38bdf8] to-[#0ea5e9] text-[#082f49] font-display font-black text-xs hover:brightness-105 ${COMIC_BTN_BASE}`}
                            >
                              Equip
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => onUnlockBoard(b.id)}
                              className={`h-11 px-3 rounded-xl font-display font-black text-xs flex items-center gap-1.5 border-[3px] border-[#0b132b] whitespace-nowrap ${
                                canAfford
                                  ? 'bg-gradient-to-b from-[#fde047] to-[#f97316] text-[#0b132b] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_4px_0_#0b132b] active:translate-y-[2px] active:shadow-[0_2px_0_#0b132b] cursor-pointer'
                                  : 'bg-[#0f1f48] text-slate-400 cursor-not-allowed shadow-[0_3px_0_#0b132b]'
                              }`}
                            >
                              <Lock className="w-3 h-3" />
                              <span>₹{b.cost}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                {inventoryTab === 'runner' &&
                  AVATARS.map((av) => (
                    <div
                      key={av.id}
                      className="rounded-2xl p-3.5 border-[3px] border-[#0b132b] bg-[#214596] shadow-[inset_0_2px_0_rgba(255,255,255,0.18),0_4px_0_#0b132b] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-12 h-12 rounded-xl shrink-0 border-[3px] border-[#0b132b] flex items-center justify-center font-display font-black text-lg text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_3px_0_#0b132b]"
                          style={{
                            background: `linear-gradient(135deg, ${av.primaryHex}, ${av.secondaryHex})`,
                          }}
                        >
                          {av.name[0]}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display font-black text-base text-white">
                              {av.name}
                            </span>
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-rose-500 text-white border-2 border-[#0b132b] shrink-0">
                              3D GLB
                            </span>
                            <span className="text-[11px] text-amber-300 font-bold truncate">
                              {av.hindiTitle}
                            </span>
                          </div>
                          <p className="text-[11px] font-medium text-sky-200 leading-snug mt-0.5 line-clamp-2">
                            {av.tagline}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSetShowCustomise(true)}
                        className={`h-11 px-3 rounded-xl bg-gradient-to-b from-[#f472b6] to-[#db2777] text-white font-display font-black text-xs flex items-center gap-1.5 ${COMIC_BTN_BASE}`}
                      >
                        <Shirt className="w-3.5 h-3.5 shrink-0" />
                        <span>Customise</span>
                      </button>
                    </div>
                  ))}
              </div>

              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectLobbyTab('home')}
                  className={`h-12 px-5 rounded-2xl bg-[#1c387d] text-white hover:bg-[#24469c] font-display font-black text-sm flex items-center justify-center gap-1.5 ${COMIC_BTN_BASE}`}
                >
                  <Home className="w-4 h-4 text-amber-300" />
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  onClick={onStart}
                  className={`flex-1 h-12 rounded-2xl bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] text-[#052e16] font-display font-black text-base flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>TAP TO RUN</span>
                </button>
              </div>
            </div>
          )}

          {/* CARTOONISH DOCKED BOTTOM NAVIGATION (Left: Missions | Center: Home | Right: Inventory) */}
          {!showCustomise && (
            <nav
              aria-label="Lobby navigation"
              className="pointer-events-auto bg-[#0f1f48] border-t-[3px] border-[#0b132b] px-3 pt-2 pb-2.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.16)]"
            >
            <div className="grid grid-cols-3 gap-2 items-end max-w-[380px] mx-auto">
              {/* LEFT: MISSIONS */}
              <button
                type="button"
                onClick={() => onSelectLobbyTab('missions')}
                aria-current={lobbyTab === 'missions' ? 'page' : undefined}
                className={`h-12 px-2 rounded-2xl font-display font-black text-xs flex items-center justify-center gap-1.5 ${COMIC_BTN_BASE} ${
                  lobbyTab === 'missions'
                    ? 'bg-gradient-to-b from-[#34d399] to-[#059669] text-[#052e16]'
                    : 'bg-[#1c387d] text-sky-100 hover:bg-[#24469c]'
                }`}
              >
                <Target
                  className={`w-4 h-4 shrink-0 ${
                    lobbyTab === 'missions' ? 'text-[#052e16]' : 'text-emerald-300'
                  }`}
                />
                <span>Missions</span>
              </button>

              {/* CENTER: HOME */}
              <button
                type="button"
                onClick={() => onSelectLobbyTab('home')}
                aria-current={lobbyTab === 'home' ? 'page' : undefined}
                className={`px-2 rounded-2xl font-display font-black text-sm flex items-center justify-center gap-1.5 ${COMIC_BTN_BASE} ${
                  lobbyTab === 'home'
                    ? 'h-[52px] -mt-2 bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] text-[#0b132b]'
                    : 'h-12 bg-[#1c387d] text-sky-100 hover:bg-[#24469c]'
                }`}
              >
                <Home
                  className={`w-4 h-4 shrink-0 ${
                    lobbyTab === 'home' ? 'text-[#0b132b]' : 'text-amber-300'
                  }`}
                />
                <span>Home</span>
              </button>

              {/* RIGHT: INVENTORY */}
              <button
                type="button"
                onClick={() => onSelectLobbyTab('inventory')}
                aria-current={lobbyTab === 'inventory' ? 'page' : undefined}
                className={`h-12 px-2 rounded-2xl font-display font-black text-xs flex items-center justify-center gap-1.5 ${COMIC_BTN_BASE} ${
                  lobbyTab === 'inventory'
                    ? 'bg-gradient-to-b from-[#38bdf8] to-[#0284c7] text-[#082f49]'
                    : 'bg-[#1c387d] text-sky-100 hover:bg-[#24469c]'
                }`}
              >
                <Backpack
                  className={`w-4 h-4 shrink-0 ${
                    lobbyTab === 'inventory' ? 'text-[#082f49]' : 'text-cyan-300'
                  }`}
                />
                <span>Inventory</span>
              </button>
            </div>
          </nav>
          )}
        </div>
      )}

      {/* ZONE BANNER, EVENT TOAST & POLICE WARNING */}
      {(phase === 'PLAYING' || phase === 'INTRO_CHASE') && (
        <div className="flex flex-col items-center gap-2 px-4 mb-auto mt-1">
          {hud.zoneBanner && (
            <div className="bg-[#14285c]/92 border-[3px] border-[#0b132b] rounded-2xl px-4 py-1.5 text-center shadow-[0_4px_0_#0b132b]">
              <div className="text-xs font-black text-amber-300 tracking-wide">
                {hud.zoneBanner}
              </div>
            </div>
          )}

          {hud.eventBanner && (
            <div className="bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-2xl px-3.5 py-1.5 text-center shadow-[0_4px_0_#0b132b]">
              <div className="text-xs font-black text-emerald-300 tracking-wide">
                {hud.eventBanner}
              </div>
            </div>
          )}

          {hud.policeProximity > 0.05 && phase === 'PLAYING' && (
            <div className="bg-[#991b1b]/95 border-[3px] border-[#0b132b] rounded-2xl px-3.5 py-1.5 flex items-center gap-2 shadow-[0_4px_0_#0b132b]">
              <span className="text-xs font-extrabold text-amber-200">
                Havaldar right behind you — stay clean!
              </span>
            </div>
          )}
        </div>
      )}

      {/* BOTTOM ACTIVE POWERUPS & SKATEBOARD BAR */}
      {phase === 'PLAYING' && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 p-3 pb-4">
          {hud.skateboardRemaining > 0 ? (
            <div className="bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-2xl px-3 py-1.5 flex items-center gap-1.5 shadow-[0_4px_0_#0b132b]">
              <span className="text-xs font-black text-cyan-300">Skateboard</span>
              <span className="font-mono-num text-xs font-black text-white">
                {hud.skateboardRemaining.toFixed(1)}s
              </span>
            </div>
          ) : hud.skateboardCooldown <= 0 ? (
            <button
              type="button"
              onClick={onActivateSkateboard}
              className={`pointer-events-auto bg-[#14285c]/92 hover:bg-[#1c387d] rounded-2xl px-3.5 h-11 text-[11px] font-black text-cyan-300 ${COMIC_BTN_BASE}`}
            >
              Double-Tap · Board Ready
            </button>
          ) : null}

          {hud.jetpackRemaining > 0 && (
            <div className="bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-2xl px-3 py-1.5 flex items-center gap-1.5 shadow-[0_4px_0_#0b132b]">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              <span className="text-xs font-black text-orange-300">Jetpack</span>
              <span className="font-mono-num text-xs font-black text-white">
                {hud.jetpackRemaining.toFixed(1)}s
              </span>
            </div>
          )}

          {hud.sneakersRemaining > 0 && (
            <div className="bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-2xl px-3 py-1.5 flex items-center gap-1.5 shadow-[0_4px_0_#0b132b]">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-xs font-black text-emerald-300">Super Boots</span>
              <span className="font-mono-num text-xs font-black text-white">
                {hud.sneakersRemaining.toFixed(1)}s
              </span>
            </div>
          )}

          {hud.magnetRemaining > 0 && (
            <div className="bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-2xl px-3 py-1.5 flex items-center gap-1.5 shadow-[0_4px_0_#0b132b]">
              <span className="text-xs font-black text-rose-300">Magnet</span>
              <span className="font-mono-num text-xs font-black text-white">
                {hud.magnetRemaining.toFixed(1)}s
              </span>
            </div>
          )}

          {hud.multiplierRemaining > 0 && (
            <div className="bg-[#14285c]/95 border-[3px] border-[#0b132b] rounded-2xl px-3 py-1.5 flex items-center gap-1.5 shadow-[0_4px_0_#0b132b]">
              <span className="text-xs font-black text-sky-300">2X Score</span>
              <span className="font-mono-num text-xs font-black text-white">
                {hud.multiplierRemaining.toFixed(1)}s
              </span>
            </div>
          )}
        </div>
      )}

      {/* GRAPHICS SETTINGS MODAL */}
      {showSettings && phase === 'TITLE' && (
        <div className="pointer-events-auto absolute inset-0 bg-[#0b132b]/88 flex flex-col p-4 z-30">
          <div className="flex items-center justify-between pb-3 border-b-[3px] border-[#0b132b]">
            <div>
              <h2 className="font-display text-xl font-black text-white drop-shadow-[0_2px_0_#0b132b]">
                Graphics Quality
              </h2>
              <p className="text-[11px] font-bold text-sky-200">Tune visual detail &amp; frame rate</p>
            </div>
            <button
              type="button"
              onClick={() => onSetShowSettings(false)}
              aria-label="Close graphics settings"
              className={`w-11 h-11 rounded-2xl bg-[#ef4444] text-white hover:bg-[#f87171] flex items-center justify-center ${COMIC_BTN_BASE}`}
            >
              <X className="w-5 h-5 stroke-[3]" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto touch-pan-y py-3 flex flex-col gap-2.5">
            {GRAPHICS_OPTIONS.map((opt) => {
              const active = hud.graphicsQuality === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectGraphics(opt.id)}
                  className={`w-full text-left rounded-2xl p-3.5 border-[3px] border-[#0b132b] transition flex items-center justify-between gap-3 cursor-pointer shadow-[inset_0_2px_0_rgba(255,255,255,0.18),0_4px_0_#0b132b] ${
                    active ? 'bg-[#214596]' : 'bg-[#14285c] hover:bg-[#1c387d]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-black text-base text-white">
                        {opt.label}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-lg border-2 border-[#0b132b] ${
                          active ? 'bg-[#facc15] text-[#0b132b]' : 'bg-[#0f1f48] text-sky-200'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-sky-200 leading-snug mt-1">
                      {opt.desc}
                    </p>
                  </div>

                  <div
                    className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border-[3px] border-[#0b132b] ${
                      active
                        ? 'bg-[#4ade80] text-[#052e16]'
                        : 'bg-[#0f1f48] text-transparent'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onSetShowSettings(false)}
            className={`mt-2 h-12 rounded-2xl bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] text-[#0b132b] font-display font-black text-base ${COMIC_BTN_BASE}`}
          >
            Done
          </button>
        </div>
      )}

      {/* DAILY LOGIN REWARDS MODAL */}
      {showDailyRewards && phase === 'TITLE' && (
        <div className="pointer-events-auto absolute inset-0 bg-[#0b132b]/90 flex flex-col p-4 z-30">
          <div className="flex items-center justify-between pb-3 border-b-[3px] border-[#0b132b]">
            <div>
              <h2 className="font-display text-xl font-black text-white drop-shadow-[0_2px_0_#0b132b]">
                Daily Rewards
              </h2>
              <p className="text-[11px] font-bold text-sky-200">
                Streak:{' '}
                <span className="font-mono-num text-amber-300 font-black">
                  {hud.dailyReward.streakDays}{' '}
                  {hud.dailyReward.streakDays === 1 ? 'day' : 'days'}
                </span>
                {' · '}Week <span className="font-mono-num">{hud.dailyReward.cycleWeek}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="bg-[#14285c] border-[3px] border-[#0b132b] rounded-2xl px-2.5 h-11 flex items-center gap-1.5 shadow-[0_3px_0_#0b132b]">
                <RupeeCoinSvg className="w-4 h-4" />
                <span className="font-mono-num text-sm font-black text-amber-300">
                  {hud.totalCoins.toLocaleString()}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSetShowDailyRewards(false)}
                aria-label="Close daily rewards"
                className={`w-11 h-11 rounded-2xl bg-[#ef4444] text-white hover:bg-[#f87171] flex items-center justify-center ${COMIC_BTN_BASE}`}
              >
                <X className="w-5 h-5 stroke-[3]" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto touch-pan-y py-3 flex flex-col gap-3">
            {hud.dailyReward.streakReset && hud.dailyReward.canClaimToday && (
              <div className="rounded-2xl p-3 bg-[#1c387d] border-[3px] border-[#0b132b] text-xs font-bold text-amber-200 shadow-[0_3px_0_#0b132b]">
                Missed a day — streak restarted at Day 1. Log in daily to build bigger rewards.
              </div>
            )}

            {justClaimedCoins !== null && (
              <div className="rounded-2xl p-3 bg-[#124e3f] border-[3px] border-[#0b132b] flex items-center gap-2 text-xs font-extrabold text-emerald-200 shadow-[0_3px_0_#0b132b]">
                <Check className="w-4 h-4 text-[#4ade80] shrink-0 stroke-[3]" />
                <span>
                  +₹{justClaimedCoins.toLocaleString()} added to your bank! Return tomorrow for ₹
                  {hud.dailyReward.tomorrowCoins.toLocaleString()}.
                </span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              {hud.dailyReward.days.slice(0, 6).map((d) => {
                const isToday = d.status === 'today';
                const isClaimed = d.status === 'claimed';
                const baseClasses = `rounded-2xl p-2.5 border-[3px] border-[#0b132b] flex flex-col items-center justify-between gap-1.5 text-center transition shadow-[inset_0_2px_0_rgba(255,255,255,0.2),0_4px_0_#0b132b] ${
                  isToday
                    ? 'bg-gradient-to-b from-[#b45309] to-[#78350f] cursor-pointer hover:brightness-110 active:translate-y-[2px] active:shadow-[0_2px_0_#0b132b]'
                    : isClaimed
                      ? 'bg-[#124e3f]'
                      : 'bg-[#14285c]'
                }`;

                const inner = (
                  <>
                    <span className="font-mono-num text-[11px] font-black text-sky-100">
                      Day {d.streakDayNumber}
                    </span>
                    <div className="flex flex-col items-center gap-1 py-0.5">
                      <RupeeCoinSvg className="w-6 h-6" />
                      <span className="font-mono-num text-sm font-black text-amber-300">
                        ₹{d.coins.toLocaleString()}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-black flex items-center gap-1 ${
                        isToday
                          ? 'text-amber-200'
                          : isClaimed
                            ? 'text-[#4ade80]'
                            : 'text-sky-300/75'
                      }`}
                    >
                      {isClaimed ? (
                        <>
                          <Check className="w-3 h-3 shrink-0 stroke-[3]" />
                          <span>Claimed</span>
                        </>
                      ) : isToday ? (
                        <>
                          <Gift className="w-3 h-3 shrink-0" />
                          <span>Ready</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>Locked</span>
                        </>
                      )}
                    </span>
                  </>
                );

                return isToday ? (
                  <button
                    key={d.day}
                    type="button"
                    onClick={handleClaimDaily}
                    className={baseClasses}
                  >
                    {inner}
                  </button>
                ) : (
                  <div key={d.day} className={baseClasses}>
                    {inner}
                  </div>
                );
              })}
            </div>

            {hud.dailyReward.days[6] && (() => {
              const day7 = hud.dailyReward.days[6];
              const isToday = day7.status === 'today';
              const isClaimed = day7.status === 'claimed';
              const day7Classes = `rounded-2xl p-3.5 border-[3px] border-[#0b132b] flex items-center justify-between gap-3 transition text-left shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_4px_0_#0b132b] ${
                isToday
                  ? 'bg-gradient-to-b from-[#b45309] to-[#78350f] cursor-pointer hover:brightness-110 active:translate-y-[2px] active:shadow-[0_2px_0_#0b132b]'
                  : isClaimed
                    ? 'bg-[#124e3f]'
                    : 'bg-[#14285c]'
              }`;

              const day7Inner = (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#0b132b]/50 border-2 border-[#0b132b] flex items-center justify-center shrink-0">
                      <RupeeCoinSvg className="w-7 h-7" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-black text-sm text-white">
                        Day {day7.streakDayNumber} · Weekly Mega Bonus
                      </div>
                      <div className="text-[11px] font-bold text-sky-200 mt-0.5">
                        7-day consecutive login jackpot
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
                    <span className="font-mono-num text-base font-black text-amber-300">
                      ₹{day7.coins.toLocaleString()}
                    </span>
                    <span
                      className={`text-[10px] font-black flex items-center gap-1 mt-0.5 ${
                        isToday
                          ? 'text-amber-200'
                          : isClaimed
                            ? 'text-[#4ade80]'
                            : 'text-sky-300/75'
                      }`}
                    >
                      {isClaimed ? (
                        <>
                          <Check className="w-3 h-3 shrink-0 stroke-[3]" />
                          <span>Claimed</span>
                        </>
                      ) : isToday ? (
                        <>
                          <Gift className="w-3 h-3 shrink-0" />
                          <span>Ready</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 shrink-0" />
                          <span>Locked</span>
                        </>
                      )}
                    </span>
                  </div>
                </>
              );

              return isToday ? (
                <button
                  type="button"
                  onClick={handleClaimDaily}
                  className={day7Classes}
                >
                  {day7Inner}
                </button>
              ) : (
                <div className={day7Classes}>{day7Inner}</div>
              );
            })()}

            {!hud.dailyReward.canClaimToday && justClaimedCoins === null && (
              <div className="rounded-2xl p-3 bg-[#14285c] border-[3px] border-[#0b132b] text-xs font-bold text-sky-100 text-center shadow-[0_3px_0_#0b132b]">
                Today&apos;s reward claimed · Come back tomorrow for{' '}
                <span className="font-mono-num font-black text-amber-300">
                  ₹{hud.dailyReward.tomorrowCoins.toLocaleString()}
                </span>
              </div>
            )}
          </div>

          {hud.dailyReward.canClaimToday ? (
            <button
              type="button"
              onClick={handleClaimDaily}
              className={`mt-2 h-12 rounded-2xl bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] text-[#052e16] font-display font-black text-base ${COMIC_BTN_BASE}`}
            >
              Claim ₹{hud.dailyReward.todayCoins.toLocaleString()}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSetShowDailyRewards(false)}
              className={`mt-2 h-12 rounded-2xl bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] text-[#0b132b] font-display font-black text-base ${COMIC_BTN_BASE}`}
            >
              Done
            </button>
          )}
        </div>
      )}

      {/* PAUSE MODAL */}
      {phase === 'PAUSED' && (
        <div className="pointer-events-auto absolute inset-0 bg-[#0b132b]/78 flex items-center justify-center p-5">
          <div className={`w-full max-w-[305px] ${COMIC_PANEL} p-6 text-center`}>
            <h2 className="font-display text-2xl font-black text-white drop-shadow-[0_2px_0_#0b132b]">
              Game Paused
            </h2>
            <p className="text-xs font-bold text-sky-200 mt-1">
              {hud.zone.hindiName} · {hud.distance}m covered
            </p>

            <div className="flex flex-col gap-2.5 mt-5">
              <button
                type="button"
                onClick={onTogglePause}
                className={`h-12 rounded-2xl bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] text-[#052e16] font-display font-black text-base flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
              >
                <Play className="w-4 h-4 fill-current" />
                Resume Run
              </button>
              <button
                type="button"
                onClick={onStart}
                className={`h-11 rounded-2xl bg-gradient-to-b from-[#fde047] to-[#f59e0b] text-[#0b132b] font-display font-black text-sm flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
              >
                <RotateCcw className="w-4 h-4" />
                Restart
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className={`h-11 rounded-2xl bg-[#1c387d] text-white font-display font-black text-sm hover:bg-[#24469c] flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
              >
                <Home className="w-4 h-4" />
                Main Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {phase === 'GAME_OVER' && (
        <div className="pointer-events-auto absolute inset-0 bg-[#0b132b]/82 flex items-center justify-center p-5">
          <div className={`w-full max-w-[320px] ${COMIC_PANEL} p-6 text-center`}>
            {hud.isNewRecord ? (
              <div className="text-xs font-black text-amber-300 tracking-wide mb-1">
                NEW HIGH SCORE!
              </div>
            ) : (
              <div className="text-xs font-black text-rose-300 tracking-wide mb-1">
                CAUGHT BY HAVALDAR!
              </div>
            )}
            <h2 className="font-display text-3xl font-black text-white drop-shadow-[0_3px_0_#0b132b]">
              Busted!
            </h2>
            <p className="text-xs font-bold text-sky-200 mt-1">{hud.crashReason}</p>

            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <div className="bg-[#0f1f48] border-[3px] border-[#0b132b] rounded-2xl p-3">
                <div className="text-[11px] font-bold text-sky-200">Score</div>
                <div className="font-mono-num text-xl font-black text-white mt-0.5">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="bg-[#0f1f48] border-[3px] border-[#0b132b] rounded-2xl p-3">
                <div className="text-[11px] font-bold text-sky-200">Best</div>
                <div className="font-mono-num text-xl font-black text-amber-300 mt-0.5">
                  {hud.highScore.toLocaleString()}
                </div>
              </div>
              <div className="bg-[#0f1f48] border-[3px] border-[#0b132b] rounded-2xl p-3">
                <div className="text-[11px] font-bold text-sky-200">Distance</div>
                <div className="font-mono-num text-lg font-black text-sky-100 mt-0.5">
                  {hud.distance}m
                </div>
              </div>
              <div className="bg-[#0f1f48] border-[3px] border-[#0b132b] rounded-2xl p-3">
                <div className="text-[11px] font-bold text-sky-200">Coins</div>
                <div className="font-mono-num text-lg font-black text-amber-300 mt-0.5 flex items-center justify-center gap-1">
                  <RupeeCoinSvg className="w-4 h-4" />
                  {hud.coins}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-center gap-3 text-[11px] font-bold text-sky-200">
              <span>
                Multiplier <span className="font-mono-num text-cyan-300">{hud.permanentMultiplier}X</span>
              </span>
              <span className="text-sky-400/50" aria-hidden="true">·</span>
              <span>
                Close Calls <span className="font-mono-num text-emerald-300">{hud.closeCallsRun}</span>
              </span>
            </div>

            <div className="flex flex-col gap-2.5 mt-4">
              {hud.canRevive && (
                <button
                  type="button"
                  onClick={onRevive}
                  className={`h-12 rounded-2xl bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] text-[#052e16] font-display font-black text-base flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
                >
                  <Heart className="w-4 h-4 fill-current" />
                  Save Me · ₹{hud.reviveCost}
                </button>
              )}
              <button
                type="button"
                onClick={onStart}
                className={`h-12 rounded-2xl bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] text-[#0b132b] font-display font-black text-base flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
              >
                <RotateCcw className="w-4 h-4" />
                Run Again
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className={`h-11 rounded-2xl bg-[#1c387d] text-white font-display font-black text-sm hover:bg-[#24469c] flex items-center justify-center gap-2 ${COMIC_BTN_BASE}`}
              >
                <Home className="w-4 h-4" />
                Main Screen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
