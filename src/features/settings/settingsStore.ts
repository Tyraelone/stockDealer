import { createLocalStore } from '../../infra/storage/localStore';

export interface SettingsState {
  enhancementMode: boolean;
  acceptedDisclaimerVersion: string | null;
}

export interface SettingsStore extends SettingsState {
  hydrate(): SettingsState;
  setEnhancementMode(value: boolean): SettingsState;
  acceptDisclaimer(version: string): SettingsState;
}

export const SETTINGS_STORAGE_KEY = 'stockdealer.settings';
export const CURRENT_DISCLAIMER_VERSION = 'v1';

const DEFAULT_SETTINGS: SettingsState = {
  enhancementMode: false,
  acceptedDisclaimerVersion: null,
};

export function createSettingsStore(storage: Storage): SettingsStore {
  const localStore = createLocalStore<SettingsState>(storage, SETTINGS_STORAGE_KEY);
  let state = hydrateSettings(localStore.load());

  return {
    get enhancementMode() {
      return state.enhancementMode;
    },
    get acceptedDisclaimerVersion() {
      return state.acceptedDisclaimerVersion;
    },
    hydrate() {
      state = hydrateSettings(localStore.load());
      return state;
    },
    setEnhancementMode(value) {
      state = { ...state, enhancementMode: value };
      localStore.save(state);
      return state;
    },
    acceptDisclaimer(version) {
      state = { ...state, acceptedDisclaimerVersion: version };
      localStore.save(state);
      return state;
    },
  };
}

function hydrateSettings(state: unknown): SettingsState {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return DEFAULT_SETTINGS;
  }

  const candidate = state as Record<string, unknown>;

  return {
    enhancementMode:
      typeof candidate.enhancementMode === 'boolean'
        ? candidate.enhancementMode
        : DEFAULT_SETTINGS.enhancementMode,
    acceptedDisclaimerVersion:
      typeof candidate.acceptedDisclaimerVersion === 'string'
        ? candidate.acceptedDisclaimerVersion
        : DEFAULT_SETTINGS.acceptedDisclaimerVersion,
  };
}
