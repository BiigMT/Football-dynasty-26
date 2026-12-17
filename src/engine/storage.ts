import type { CareerState, GraphicsSettings, SaveSlotMeta } from '../types/game';

const SLOT_KEY_PREFIX = 'fd26_career_slot_';
const META_KEY = 'fd26_career_meta';
const SETTINGS_KEY = 'fd26_settings';
const LAST_SLOT_KEY = 'fd26_last_slot';

export const TOTAL_SAVE_SLOTS = 4;

export const DEFAULT_SETTINGS: GraphicsSettings = {
  preset: 'High',
  resolutionScale: 1,
  crowdQuality: 'High',
  shadowQuality: 'High',
  grassQuality: 'High',
  animationQuality: 'High',
  stadiumDetail: 'High',
  targetFps: 60,
  muted: false,
  masterVolume: 0.7,
  defaultCamera: 'broadcast',
  autosave: true,
};

function safeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSettings(): GraphicsSettings {
  const store = safeStorage();
  if (!store) return { ...DEFAULT_SETTINGS };
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GraphicsSettings): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota
  }
}

export function getSaveSlotsMeta(): (SaveSlotMeta | null)[] {
  const store = safeStorage();
  const result: (SaveSlotMeta | null)[] = Array(TOTAL_SAVE_SLOTS).fill(null);
  if (!store) return result;
  try {
    const raw = store.getItem(META_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw) as Record<string, SaveSlotMeta>;
    for (let i = 0; i < TOTAL_SAVE_SLOTS; i++) {
      if (parsed[String(i)]) {
        result[i] = parsed[String(i)];
      }
    }
  } catch {
    return result;
  }
  return result;
}

export function getLastSlotIndex(): number | null {
  const store = safeStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(LAST_SLOT_KEY);
    if (raw === null) return null;
    const idx = Number(raw);
    if (!Number.isInteger(idx) || idx < 0 || idx >= TOTAL_SAVE_SLOTS) return null;
    const metas = getSaveSlotsMeta();
    return metas[idx] ? idx : null;
  } catch {
    return null;
  }
}

export function findFirstEmptySlot(): number {
  const metas = getSaveSlotsMeta();
  const empty = metas.findIndex((m) => m === null);
  return empty;
}

export function saveCareerToSlot(career: CareerState, slotIndex: number): boolean {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= TOTAL_SAVE_SLOTS) return false;
  const store = safeStorage();
  if (!store) return false;
  try {
    const club = career.clubs[career.userClubId];
    const table = career.standings[club?.leagueId ?? ''] ?? [];
    const pos = Math.max(1, table.findIndex((r) => r.clubId === career.userClubId) + 1);
    const updated: CareerState = {
      ...career,
      slotIndex,
      updatedAt: new Date().toISOString(),
    };
    store.setItem(`${SLOT_KEY_PREFIX}${slotIndex}`, JSON.stringify(updated));

    const metaMap: Record<string, SaveSlotMeta> = {};
    const existing = getSaveSlotsMeta();
    existing.forEach((m, i) => {
      if (m) metaMap[String(i)] = m;
    });
    metaMap[String(slotIndex)] = {
      slotIndex,
      careerId: updated.id,
      managerName: updated.manager.name,
      clubName: club?.name ?? 'Unknown Club',
      clubPrimaryColor: club?.primaryColor ?? '#10b981',
      clubSecondaryColor: club?.secondaryColor ?? '#ffffff',
      clubShortName: club?.shortName ?? 'CLB',
      seasonLabel: updated.seasonLabel,
      currentDate: updated.currentDate,
      leaguePosition: pos,
      updatedAt: updated.updatedAt,
    };
    store.setItem(META_KEY, JSON.stringify(metaMap));
    store.setItem(LAST_SLOT_KEY, String(slotIndex));
    return true;
  } catch {
    return false;
  }
}

export function loadCareerFromSlot(slotIndex: number): CareerState | null {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= TOTAL_SAVE_SLOTS) return null;
  const store = safeStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(`${SLOT_KEY_PREFIX}${slotIndex}`);
    if (!raw) return null;
    const career = JSON.parse(raw) as CareerState;
    store.setItem(LAST_SLOT_KEY, String(slotIndex));
    return career;
  } catch {
    return null;
  }
}

export function deleteCareerSlot(slotIndex: number): void {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= TOTAL_SAVE_SLOTS) return;
  const store = safeStorage();
  if (!store) return;
  try {
    store.removeItem(`${SLOT_KEY_PREFIX}${slotIndex}`);
    const existing = getSaveSlotsMeta();
    const metaMap: Record<string, SaveSlotMeta> = {};
    existing.forEach((m, i) => {
      if (m && i !== slotIndex) metaMap[String(i)] = m;
    });
    store.setItem(META_KEY, JSON.stringify(metaMap));
    const last = store.getItem(LAST_SLOT_KEY);
    if (last === String(slotIndex)) {
      const nextSlot = Object.keys(metaMap)[0];
      if (nextSlot !== undefined) store.setItem(LAST_SLOT_KEY, nextSlot);
      else store.removeItem(LAST_SLOT_KEY);
    }
  } catch {
    // ignore
  }
}

export function formatMoney(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) return `${sign}€${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}€${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2)}M`;
  if (abs >= 1_000) return `${sign}€${Math.round(abs / 1_000)}K`;
  return `${sign}€${Math.round(abs)}`;
}

export function formatDateShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}
