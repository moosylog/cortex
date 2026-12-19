import type { DifficultyId, GameModeId, LayoutId, PersistedConfig } from '../types/cortex';

const STORAGE_KEY_V2 = 'cortex_v2';
const LEGACY_KEY = 'cortex7';

export function createDefaultConfig(): PersistedConfig {
  const prefersReduced =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;

  return {
    v: 2,
    st: {},
    sc: [],
    lay: 'qwerty',
    dif: 3,
    md: 0,
    sd: '',
    ak: 0,
    rm: prefersReduced ? 1 : 0,
    cb: 0,
    tut: 0,
    seen: {},
    board: 'grid',
    sk: 2,
    fx: 1,
    music: 0,
    pan: 1,
    mute: 0,
    vol: 0.85,
    coach: 1,
    ps: {},
    bg: {},
    cm: {},
    hist: [],
    pb: {},
    gh: {},
    lp: {},
    ad: 1,
  };
}

export function loadConfig(): PersistedConfig {
  const base = createDefaultConfig();
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<PersistedConfig>;
      return mergeConfig(base, parsed);
    }

    // One-time seamless migration from legacy cortex7 single-file version
    const rawLegacy = localStorage.getItem(LEGACY_KEY);
    if (rawLegacy) {
      const old = JSON.parse(rawLegacy) as Record<string, unknown>;
      const migrated = mergeConfig(base, {
        st: (old.st as PersistedConfig['st']) || {},
        lay: (old.lay as LayoutId) || 'qwerty',
        custom: old.custom as string[] | undefined,
        ex: old.ex as PersistedConfig['ex'],
        dif: (old.dif as DifficultyId) ?? 3,
        md: (old.md as GameModeId) ?? 0,
        sd: typeof old.sd === 'string' ? old.sd : '',
        ak: Number(old.ak) || 0,
        rm: old.rm != null ? Number(old.rm) : base.rm,
        cb: Number(old.cb) || 0,
        tut: Number(old.tut) || 0,
        seen: (old.seen as Record<string, number>) || {},
        board: typeof old.board === 'string' ? old.board : 'grid',
        boards: old.boards as PersistedConfig['boards'],
        sk: (old.sk as PersistedConfig['sk']) ?? 2,
        fx: old.fx != null ? Number(old.fx) : 1,
        pan: old.pan != null ? Number(old.pan) : 1,
        mute: Number(old.mute) || 0,
        ps: (old.ps as PersistedConfig['ps']) || {},
        bg: (old.bg as PersistedConfig['bg']) || {},
        ad: typeof old.ad === 'number' ? old.ad : 1,
      });
      saveConfig(migrated);
      return migrated;
    }
  } catch {
    // Fallback to clean defaults if storage is unavailable or corrupted
  }
  return base;
}

function mergeConfig(base: PersistedConfig, patch: Partial<PersistedConfig>): PersistedConfig {
  return {
    ...base,
    ...patch,
    v: 2,
    st: patch.st && typeof patch.st === 'object' ? patch.st : {},
    sc: Array.isArray(patch.sc) ? patch.sc : [],
    ps: patch.ps && typeof patch.ps === 'object' ? patch.ps : {},
    bg: patch.bg && typeof patch.bg === 'object' ? patch.bg : {},
    cm: patch.cm && typeof patch.cm === 'object' ? patch.cm : {},
    hist: Array.isArray(patch.hist) ? patch.hist : [],
    pb: patch.pb && typeof patch.pb === 'object' ? patch.pb : {},
    gh: patch.gh && typeof patch.gh === 'object' ? patch.gh : {},
    lp: patch.lp && typeof patch.lp === 'object' ? patch.lp : {},
    seen: patch.seen && typeof patch.seen === 'object' ? patch.seen : {},
    vol: typeof patch.vol === 'number' ? Math.max(0, Math.min(1, patch.vol)) : base.vol,
    music: patch.music != null ? Number(patch.music) : 0,
    coach: patch.coach != null ? Number(patch.coach) : 1,
  };
}

export function saveConfig(cfg: PersistedConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetAllStorage(): PersistedConfig {
  try {
    localStorage.removeItem(STORAGE_KEY_V2);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Ignore
  }
  return createDefaultConfig();
}

export function exportConfigJson(cfg: PersistedConfig): void {
  const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cortex-data-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function validateImportedConfig(txt: string): PersistedConfig | null {
  try {
    const parsed = JSON.parse(txt);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.hist)) return null;
    return mergeConfig(createDefaultConfig(), parsed as Partial<PersistedConfig>);
  } catch {
    return null;
  }
}
