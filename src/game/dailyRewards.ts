export const STORAGE_DAILY_REWARD = 'desi_rail_daily_reward_v1';

export const BASE_DAILY_COINS = [50, 100, 175, 275, 400, 600, 1000] as const;

export type DailyRewardDayStatus = 'claimed' | 'today' | 'upcoming';

export interface DailyRewardDay {
  day: number;
  streakDayNumber: number;
  coins: number;
  status: DailyRewardDayStatus;
}

export interface DailyRewardState {
  streakDays: number;
  cycleWeek: number;
  canClaimToday: boolean;
  claimedToday: boolean;
  todayCoins: number;
  tomorrowCoins: number;
  streakReset: boolean;
  lastClaimedCoins: number;
  days: DailyRewardDay[];
}

export interface PersistedDailyReward {
  lastClaimDate: string | null;
  streakCount: number;
  lastClaimedAmount: number;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffCalendarDays(fromKey: string, toKey: string): number {
  const fromParts = fromKey.split('-').map(Number);
  const toParts = toKey.split('-').map(Number);
  if (
    fromParts.length !== 3 ||
    toParts.length !== 3 ||
    fromParts.some((n) => !Number.isFinite(n)) ||
    toParts.some((n) => !Number.isFinite(n))
  ) {
    return 999;
  }
  const fromUtc = Date.UTC(fromParts[0], fromParts[1] - 1, fromParts[2]);
  const toUtc = Date.UTC(toParts[0], toParts[1] - 1, toParts[2]);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function getRewardCoinsForStep(dayIndexZeroBased: number, cycleIndex: number): number {
  const base = BASE_DAILY_COINS[dayIndexZeroBased] ?? BASE_DAILY_COINS[0];
  const weekBonus = Math.min(Math.max(0, cycleIndex), 10) * 50;
  return base + weekBonus;
}

export function loadPersistedDailyReward(): PersistedDailyReward {
  try {
    const raw = localStorage.getItem(STORAGE_DAILY_REWARD);
    if (!raw) {
      return { lastClaimDate: null, streakCount: 0, lastClaimedAmount: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedDailyReward>;
    return {
      lastClaimDate: typeof parsed.lastClaimDate === 'string' ? parsed.lastClaimDate : null,
      streakCount:
        typeof parsed.streakCount === 'number' && Number.isFinite(parsed.streakCount) && parsed.streakCount >= 0
          ? Math.floor(parsed.streakCount)
          : 0,
      lastClaimedAmount:
        typeof parsed.lastClaimedAmount === 'number' && Number.isFinite(parsed.lastClaimedAmount)
          ? Math.max(0, Math.floor(parsed.lastClaimedAmount))
          : 0,
    };
  } catch {
    return { lastClaimDate: null, streakCount: 0, lastClaimedAmount: 0 };
  }
}

export function savePersistedDailyReward(record: PersistedDailyReward): void {
  try {
    localStorage.setItem(STORAGE_DAILY_REWARD, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
}

export function evaluateDailyRewardState(
  persisted: PersistedDailyReward,
  now: Date = new Date()
): DailyRewardState {
  const todayKey = getLocalDateKey(now);

  let effectiveStreak = 0;
  let canClaimToday = true;
  let claimedToday = false;
  let streakReset = false;

  if (!persisted.lastClaimDate || persisted.streakCount <= 0) {
    effectiveStreak = 0;
    canClaimToday = true;
    claimedToday = false;
  } else {
    const diff = diffCalendarDays(persisted.lastClaimDate, todayKey);
    if (diff === 0) {
      effectiveStreak = persisted.streakCount;
      canClaimToday = false;
      claimedToday = true;
    } else if (diff === 1) {
      effectiveStreak = persisted.streakCount;
      canClaimToday = true;
      claimedToday = false;
    } else if (diff > 1) {
      effectiveStreak = 0;
      canClaimToday = true;
      claimedToday = false;
      streakReset = true;
    } else {
      // Clock moved backward relative to lastClaimDate; prevent duplicate claims
      effectiveStreak = persisted.streakCount;
      canClaimToday = false;
      claimedToday = true;
    }
  }

  const cycleIndex = canClaimToday
    ? Math.floor(effectiveStreak / 7)
    : Math.floor(Math.max(0, effectiveStreak - 1) / 7);

  const activeIndex = canClaimToday
    ? effectiveStreak % 7
    : Math.max(0, effectiveStreak - 1) % 7;

  const days: DailyRewardDay[] = BASE_DAILY_COINS.map((_, idx) => {
    let status: DailyRewardDayStatus = 'upcoming';
    if (canClaimToday) {
      if (idx < activeIndex) status = 'claimed';
      else if (idx === activeIndex) status = 'today';
    } else {
      if (idx <= activeIndex) status = 'claimed';
    }
    return {
      day: idx + 1,
      streakDayNumber: cycleIndex * 7 + idx + 1,
      coins: getRewardCoinsForStep(idx, cycleIndex),
      status,
    };
  });

  const todayCoins = canClaimToday ? getRewardCoinsForStep(activeIndex, cycleIndex) : 0;

  const nextStepStreak = canClaimToday ? effectiveStreak + 1 : effectiveStreak;
  const nextDayIdx = nextStepStreak % 7;
  const nextCycleIdx = Math.floor(nextStepStreak / 7);
  const tomorrowCoins = getRewardCoinsForStep(nextDayIdx, nextCycleIdx);

  return {
    streakDays: effectiveStreak,
    cycleWeek: cycleIndex + 1,
    canClaimToday,
    claimedToday,
    todayCoins,
    tomorrowCoins,
    streakReset,
    lastClaimedCoins: claimedToday ? persisted.lastClaimedAmount : 0,
    days,
  };
}

export function claimDailyRewardRecord(
  persisted: PersistedDailyReward,
  now: Date = new Date()
): { grantedCoins: number; nextRecord: PersistedDailyReward; nextState: DailyRewardState } {
  const currentState = evaluateDailyRewardState(persisted, now);
  if (!currentState.canClaimToday || currentState.todayCoins <= 0) {
    return {
      grantedCoins: 0,
      nextRecord: persisted,
      nextState: currentState,
    };
  }

  const nextStreak = currentState.streakDays + 1;
  const nextRecord: PersistedDailyReward = {
    lastClaimDate: getLocalDateKey(now),
    streakCount: nextStreak,
    lastClaimedAmount: currentState.todayCoins,
  };

  return {
    grantedCoins: currentState.todayCoins,
    nextRecord,
    nextState: evaluateDailyRewardState(nextRecord, now),
  };
}
