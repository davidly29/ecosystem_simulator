import { create } from 'zustand';
import type {
  AIAuditEntry,
  DesignBrief,
  EcosystemConfig,
  EnvironmentType,
  Intention,
  SimulationState,
} from '@ecotank/shared';

/**
 * Wizard steps. Navigation itself lives in TanStack Router (spec §2.1); this
 * enum/order is shared by the Breadcrumb and the route map (app/routes).
 */
export type Screen =
  | 'environment'
  | 'intention'
  | 'autodesign'
  | 'catalogue'
  | 'recommendations'
  | 'simulation';

export const SCREEN_ORDER: Screen[] = [
  'environment',
  'intention',
  'catalogue',
  'recommendations',
  'simulation',
];

export const VOLUME_PRESETS: Record<EnvironmentType, number[]> = {
  tank: [50, 120, 250, 500],
  pond: [1000, 4000, 10000, 20000],
};

function makeSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff) || 1;
}

function freshConfig(): EcosystemConfig {
  return {
    environment: 'tank',
    intention: 'sustainability',
    volumeLitres: 0, // 0 = not yet chosen
    selectedWildlife: [],
    acceptedRecommendations: {
      substrateId: null,
      plantIds: [],
      companionIds: [],
      featureIds: [],
    },
    seed: makeSeed(),
  };
}

function freshSimulation(): SimulationState {
  return { simDays: 0, playing: false, playbackSpeed: 7, rangeDays: 365 };
}

interface StoreState {
  config: EcosystemConfig;
  simulation: SimulationState;

  /** UI gating — whether the user has explicitly picked an environment card. */
  environmentChosen: boolean;
  intentionChosen: boolean;

  // ── Screen 1: environment ──
  selectEnvironment: (env: EnvironmentType) => void;
  setVolume: (litres: number) => void;

  // ── Screen 2: intention ──
  selectIntention: (intention: Intention) => void;

  // ── Screen 3: wildlife ──
  toggleWildlife: (wildlifeId: string, count: number) => void;
  setCount: (wildlifeId: string, count: number) => void;
  isSelected: (wildlifeId: string) => boolean;

  // ── Screen 4: recommendations ──
  setAcceptedAll: (accepted: EcosystemConfig['acceptedRecommendations']) => void;
  setAcceptedSubstrate: (substrateId: string | null) => void;
  toggleAcceptedPlant: (plantId: string, count: number) => void;
  setAcceptedPlantCount: (plantId: string, count: number) => void;
  toggleAcceptedCompanion: (wildlifeId: string, count: number) => void;
  setAcceptedCompanionCount: (wildlifeId: string, count: number) => void;
  toggleAcceptedFeature: (featureId: string) => void;

  // ── Screen 5: simulation ──
  setSimDays: (days: number) => void;
  /** Advance playback (does not toggle `playing`); auto-pauses at the end. */
  advanceSim: (deltaDays: number) => void;
  setPlaying: (playing: boolean) => void;
  togglePlaying: () => void;
  setPlaybackSpeed: (speed: SimulationState['playbackSpeed']) => void;
  setRangeDays: (range: SimulationState['rangeDays']) => void;

  // ── Addendum A: AI preference & AutoDesign ──
  aiEnabled: boolean;                  // user preference, NOT a key gate
  designBrief: DesignBrief | null;     // candidates are computed in a Web Worker (useOptimiser)
  optSeed: number;                     // optimiser sub-seed (re-rolled on regenerate)
  aiAuditLog: AIAuditEntry[];
  aiCallCount: number;

  setAiEnabled: (enabled: boolean) => void;
  /** Build candidates from a brief (navigation to /auto-design is the caller's job). */
  runAutoDesign: (brief: DesignBrief) => void;
  updateBrief: (brief: DesignBrief) => void;
  regenerate: () => void;
  /** Accept a candidate's config (caller navigates to /recommendations). */
  acceptCandidate: (config: EcosystemConfig) => void;
  /** Open a candidate for manual editing (caller navigates to /catalogue). */
  customiseCandidate: (config: EcosystemConfig) => void;
  /** Replace the config in place (used by F5 repair-plan buttons). */
  applyConfig: (config: EcosystemConfig) => void;
  logAudit: (entry: AIAuditEntry) => void;
  bumpAiCalls: () => number;

  resetAll: () => void;
}

export const useStore = create<StoreState>((set, get) => ({
  config: freshConfig(),
  simulation: freshSimulation(),
  environmentChosen: false,
  intentionChosen: false,
  aiEnabled: false, // opt-in (deterministic-first)
  designBrief: null,
  optSeed: 0,
  aiAuditLog: [],
  aiCallCount: 0,

  selectEnvironment: (env) =>
    set((s) => {
      if (s.config.environment === env && s.environmentChosen) return {};
      // Switching environment invalidates wildlife/recommendation selections.
      return {
        environmentChosen: true,
        config: {
          ...freshConfig(),
          environment: env,
          intention: s.config.intention,
          seed: s.config.seed,
          volumeLitres: 0,
        },
      };
    }),

  setVolume: (litres) =>
    set((s) => ({ config: { ...s.config, volumeLitres: litres } })),

  selectIntention: (intention) =>
    set((s) => ({ intentionChosen: true, config: { ...s.config, intention } })),

  toggleWildlife: (wildlifeId, count) =>
    set((s) => {
      const exists = s.config.selectedWildlife.some((w) => w.wildlifeId === wildlifeId);
      const selectedWildlife = exists
        ? s.config.selectedWildlife.filter((w) => w.wildlifeId !== wildlifeId)
        : [...s.config.selectedWildlife, { wildlifeId, count }];
      return { config: clearAccepted({ ...s.config, selectedWildlife }) };
    }),

  setCount: (wildlifeId, count) =>
    set((s) => ({
      config: {
        ...s.config,
        selectedWildlife: s.config.selectedWildlife.map((w) =>
          w.wildlifeId === wildlifeId ? { ...w, count: Math.max(1, count) } : w,
        ),
      },
    })),

  isSelected: (wildlifeId) =>
    get().config.selectedWildlife.some((w) => w.wildlifeId === wildlifeId),

  setAcceptedAll: (accepted) =>
    set((s) => ({ config: { ...s.config, acceptedRecommendations: accepted } })),

  setAcceptedSubstrate: (substrateId) =>
    set((s) => ({
      config: {
        ...s.config,
        acceptedRecommendations: { ...s.config.acceptedRecommendations, substrateId },
      },
    })),

  toggleAcceptedPlant: (plantId, count) =>
    set((s) => {
      const list = s.config.acceptedRecommendations.plantIds;
      const exists = list.some((p) => p.plantId === plantId);
      const plantIds = exists
        ? list.filter((p) => p.plantId !== plantId)
        : [...list, { plantId, count }];
      return {
        config: {
          ...s.config,
          acceptedRecommendations: { ...s.config.acceptedRecommendations, plantIds },
        },
      };
    }),

  setAcceptedPlantCount: (plantId, count) =>
    set((s) => ({
      config: {
        ...s.config,
        acceptedRecommendations: {
          ...s.config.acceptedRecommendations,
          plantIds: s.config.acceptedRecommendations.plantIds.map((p) =>
            p.plantId === plantId ? { ...p, count: Math.max(1, count) } : p,
          ),
        },
      },
    })),

  toggleAcceptedCompanion: (wildlifeId, count) =>
    set((s) => {
      const list = s.config.acceptedRecommendations.companionIds;
      const exists = list.some((c) => c.wildlifeId === wildlifeId);
      const companionIds = exists
        ? list.filter((c) => c.wildlifeId !== wildlifeId)
        : [...list, { wildlifeId, count }];
      return {
        config: {
          ...s.config,
          acceptedRecommendations: { ...s.config.acceptedRecommendations, companionIds },
        },
      };
    }),

  setAcceptedCompanionCount: (wildlifeId, count) =>
    set((s) => ({
      config: {
        ...s.config,
        acceptedRecommendations: {
          ...s.config.acceptedRecommendations,
          companionIds: s.config.acceptedRecommendations.companionIds.map((c) =>
            c.wildlifeId === wildlifeId ? { ...c, count: Math.max(1, count) } : c,
          ),
        },
      },
    })),

  toggleAcceptedFeature: (featureId) =>
    set((s) => {
      const list = s.config.acceptedRecommendations.featureIds;
      const featureIds = list.includes(featureId)
        ? list.filter((f) => f !== featureId)
        : [...list, featureId];
      return {
        config: {
          ...s.config,
          acceptedRecommendations: { ...s.config.acceptedRecommendations, featureIds },
        },
      };
    }),

  setSimDays: (days) =>
    set((s) => ({
      simulation: {
        ...s.simulation,
        simDays: clamp(days, 0, s.simulation.rangeDays),
        playing: false,
      },
    })),

  advanceSim: (deltaDays) =>
    set((s) => {
      const next = clamp(s.simulation.simDays + deltaDays, 0, s.simulation.rangeDays);
      const reachedEnd = next >= s.simulation.rangeDays && s.simulation.simDays < s.simulation.rangeDays;
      return {
        simulation: {
          ...s.simulation,
          simDays: next,
          playing: reachedEnd ? false : s.simulation.playing,
        },
      };
    }),

  setPlaying: (playing) => set((s) => ({ simulation: { ...s.simulation, playing } })),
  togglePlaying: () =>
    set((s) => ({ simulation: { ...s.simulation, playing: !s.simulation.playing } })),
  setPlaybackSpeed: (playbackSpeed) =>
    set((s) => ({ simulation: { ...s.simulation, playbackSpeed } })),
  setRangeDays: (rangeDays) =>
    set((s) => ({
      simulation: {
        ...s.simulation,
        rangeDays,
        simDays: clamp(s.simulation.simDays, 0, rangeDays),
      },
    })),

  // ── Addendum A: AI preference & AutoDesign ──
  setAiEnabled: (enabled) => set({ aiEnabled: enabled }),

  runAutoDesign: (brief) =>
    set((s) => ({
      designBrief: brief,
      config: applyBrief(s.config, brief),
      environmentChosen: true,
      intentionChosen: true,
    })),

  updateBrief: (brief) =>
    set((s) => ({ designBrief: brief, config: applyBrief(s.config, brief) })),

  regenerate: () => set({ optSeed: makeSeed() }),

  acceptCandidate: (config) => set({ config }),

  customiseCandidate: (config) => set({ config: clearAccepted(config) }),

  applyConfig: (config) => set({ config }),

  logAudit: (entry) => set((s) => ({ aiAuditLog: [...s.aiAuditLog.slice(-49), entry] })),

  bumpAiCalls: () => {
    const next = get().aiCallCount + 1;
    set({ aiCallCount: next });
    return next;
  },

  resetAll: () =>
    set({
      config: freshConfig(),
      simulation: freshSimulation(),
      environmentChosen: false,
      intentionChosen: false,
      aiEnabled: false, // opt-in (deterministic-first)
      designBrief: null,
      optSeed: 0,
      aiAuditLog: [],
      aiCallCount: 0,
    }),
}));

/** Merge a DesignBrief's hard constraints into a base config for the optimiser. */
function applyBrief(config: EcosystemConfig, brief: DesignBrief): EcosystemConfig {
  return {
    ...config,
    environment: brief.environment ?? config.environment,
    intention: brief.intention ?? config.intention,
    volumeLitres: brief.volumeLitres ?? (config.volumeLitres || VOLUME_PRESETS[brief.environment ?? config.environment][1]!),
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Wildlife selection changed → previously accepted recs are stale; clear them. */
function clearAccepted(config: EcosystemConfig): EcosystemConfig {
  return {
    ...config,
    acceptedRecommendations: {
      substrateId: null,
      plantIds: [],
      companionIds: [],
      featureIds: [],
    },
  };
}
