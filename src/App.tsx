import { useEffect, useRef, useState } from 'react';
import { GameUI } from './components/GameUI';
import { evaluateDailyRewardState } from './game/dailyRewards';
import { GameEngine } from './game/GameEngine';
import { HudSnapshot, ZONES } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE',
  score: 0,
  distance: 0,
  coins: 0,
  totalCoins: 0,
  highScore: 0,
  speedMultiplier: 1,
  permanentMultiplier: 1,
  zone: ZONES[0],
  zoneProgress: 0,
  zoneBanner: null,
  eventBanner: null,
  policeProximity: 0,
  magnetRemaining: 0,
  multiplierRemaining: 0,
  jetpackRemaining: 0,
  sneakersRemaining: 0,
  skateboardRemaining: 0,
  skateboardCooldown: 0,
  isMuted: false,
  isNewRecord: false,
  crashReason: '',
  selectedAvatarId: 'nancy',
  unlockedAvatars: ['nancy'],
  selectedDressId: 'street_hoodie',
  selectedDressColorId: 'ruby',
  selectedBoardId: 'desi_surf',
  unlockedBoards: ['desi_surf'],
  missions: [],
  missionSetLevel: 1,
  playerLevel: 1,
  playerXp: 0,
  playerXpTarget: 120,
  reviveCost: 50,
  canRevive: false,
  closeCallsRun: 0,
  customModelName: null,
  customModelMode: null,
  customModelFlipped: true,
  graphicsQuality: 'high',
  dailyReward: evaluateDailyRewardState({
    lastClaimDate: null,
    streakCount: 0,
    lastClaimedAmount: 0,
  }),
};

export type LobbyTab = 'missions' | 'home' | 'inventory';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('home');
  const [showSettings, setShowSettings] = useState(false);
  const [showDailyRewards, setShowDailyRewards] = useState(false);
  const [showCustomise, setShowCustomise] = useState(false);
  const lobbyTabRef = useRef<LobbyTab>('home');
  lobbyTabRef.current = lobbyTab;
  const showSettingsRef = useRef(false);
  showSettingsRef.current = showSettings;
  const showDailyRewardsRef = useRef(false);
  showDailyRewardsRef.current = showDailyRewards;
  const showCustomiseRef = useRef(false);
  showCustomiseRef.current = showCustomise;

  // Touch / Pointer swipe + double-tap tracking
  const swipeStartRef = useRef<{ x: number; y: number; active: boolean; moved: boolean }>({
    x: 0,
    y: 0,
    active: false,
    moved: false,
  });
  const lastTapTimeRef = useRef<number>(0);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new GameEngine(mountEl, (snapshot) => {
      setHud(snapshot);
      if (snapshot.phase !== 'TITLE') {
        setLobbyTab('home');
        setShowSettings(false);
        setShowDailyRewards(false);
        setShowCustomise(false);
        engine.setCustomisePreview(false);
      }
    });
    engineRef.current = engine;

    const ro = new ResizeObserver(() => {
      engine.resize();
    });
    ro.observe(mountEl);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const code = e.code;

      if (
        lobbyTabRef.current !== 'home' ||
        showSettingsRef.current ||
        showDailyRewardsRef.current ||
        showCustomiseRef.current
      ) {
        if (code === 'Escape') {
          e.preventDefault();
          setLobbyTab('home');
          setShowSettings(false);
          setShowDailyRewards(false);
          setShowCustomise(false);
          engine.setCustomisePreview(false);
        }
        return;
      }

      if (code === 'ArrowLeft' || code === 'KeyA') {
        e.preventDefault();
        engine.steerLeft();
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        e.preventDefault();
        engine.steerRight();
      } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
        e.preventDefault();
        engine.jump();
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        e.preventDefault();
        engine.roll();
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyB') {
        e.preventDefault();
        engine.activateSkateboard();
      } else if (code === 'Enter') {
        e.preventDefault();
        engine.jump();
      } else if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        engine.togglePause();
      } else if (code === 'KeyM') {
        engine.toggleMute();
      }
    };

    const handleWindowBlur = () => {
      swipeStartRef.current.active = false;
    };

    const handleWindowFocus = () => {
      engine.refreshDailyRewards();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      ro.disconnect();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      lobbyTabRef.current !== 'home' ||
      showSettingsRef.current ||
      showDailyRewardsRef.current ||
      showCustomiseRef.current ||
      (e.target as HTMLElement).closest('button')
    ) {
      lastTapTimeRef.current = 0;
      return;
    }
    swipeStartRef.current = { x: e.clientX, y: e.clientY, active: true, moved: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      !swipeStartRef.current.active ||
      !engineRef.current ||
      lobbyTabRef.current !== 'home' ||
      showSettingsRef.current ||
      showDailyRewardsRef.current ||
      showCustomiseRef.current
    ) {
      return;
    }
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    const threshold = 24;

    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      swipeStartRef.current.active = false;
      swipeStartRef.current.moved = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) engineRef.current.steerLeft();
        else engineRef.current.steerRight();
      } else {
        if (dy < 0) engineRef.current.jump();
        else engineRef.current.roll();
      }
    }
  };

  const handlePointerUp = () => {
    if (
      lobbyTabRef.current === 'home' &&
      !showSettingsRef.current &&
      !showDailyRewardsRef.current &&
      !showCustomiseRef.current &&
      swipeStartRef.current.active &&
      !swipeStartRef.current.moved &&
      engineRef.current
    ) {
      const now = performance.now();
      if (now - lastTapTimeRef.current < 320) {
        lastTapTimeRef.current = 0;
        engineRef.current.activateSkateboard();
      } else {
        lastTapTimeRef.current = now;
      }
    }
    swipeStartRef.current.active = false;
  };

  return (
    <main className="w-full h-dvh bg-[#070a10] flex items-center justify-center overflow-hidden">
      <div
        ref={frameRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          swipeStartRef.current.active = false;
        }}
        className="relative w-full h-dvh sm:h-[min(95dvh,900px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[28px] overflow-hidden bg-[#1e6fd9] sm:border sm:border-white/12 sm:shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
      >
        <div ref={canvasMountRef} className="w-full h-full" />

        <GameUI
          hud={hud}
          lobbyTab={lobbyTab}
          onSelectLobbyTab={(tab) => {
            setShowSettings(false);
            setShowDailyRewards(false);
            setShowCustomise(false);
            engineRef.current?.setCustomisePreview(false);
            setLobbyTab(tab);
          }}
          showSettings={showSettings}
          onSetShowSettings={(open) => {
            if (open) {
              setShowDailyRewards(false);
              setShowCustomise(false);
              engineRef.current?.setCustomisePreview(false);
            }
            setShowSettings(open);
          }}
          showDailyRewards={showDailyRewards}
          onSetShowDailyRewards={(open) => {
            if (open) {
              setShowSettings(false);
              setShowCustomise(false);
              engineRef.current?.setCustomisePreview(false);
              engineRef.current?.refreshDailyRewards();
            }
            setShowDailyRewards(open);
          }}
          showCustomise={showCustomise}
          onSetShowCustomise={(open) => {
            if (open) {
              setShowSettings(false);
              setShowDailyRewards(false);
              setLobbyTab('home');
            }
            setShowCustomise(open);
            engineRef.current?.setCustomisePreview(open);
          }}
          onSelectDress={(dressId) => engineRef.current?.selectNancyDress(dressId)}
          onSelectDressColor={(colorId) => engineRef.current?.selectNancyDressColor(colorId)}
          onClaimDailyReward={() => engineRef.current?.claimDailyReward() ?? 0}
          onSelectGraphics={(q) => engineRef.current?.setGraphicsQuality(q)}
          onStart={() => engineRef.current?.startGame()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
          onSelectAvatar={(id) => engineRef.current?.selectAvatar(id)}
          onUnlockAvatar={(id) => engineRef.current?.unlockAvatar(id)}
          onSelectBoard={(id) => engineRef.current?.selectBoard(id)}
          onUnlockBoard={(id) => engineRef.current?.unlockBoard(id)}
          onActivateSkateboard={() => engineRef.current?.activateSkateboard()}
          onRevive={() => engineRef.current?.reviveRun()}
          onUploadCustomModel={async (file) =>
            engineRef.current
              ? engineRef.current.loadCustomModelFile(file)
              : { ok: false, error: 'Engine not ready' }
          }
          onToggleCustomFlip={() => engineRef.current?.toggleCustomModelFlip()}
          onClearCustomModel={() => engineRef.current?.clearCustomModel()}
        />
      </div>
    </main>
  );
}
