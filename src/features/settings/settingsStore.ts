import { createLocalStore } from '../../infra/storage/localStore';

export interface SettingsState {
  enhancementMode: boolean;
  acceptedDisclaimerVersion: string | null;
}

export interface SettingsStore extends SettingsState {
  hydrate(): SettingsState;
  setEnhancementMode(value: boolean): void;
  acceptDisclaimer(version: string): void;
}

const SETTINGS_STORAGE_KEY = 'stockdealer.settings';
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
    },
    acceptDisclaimer(version) {
      state = { ...state, acceptedDisclaimerVersion: version };
      localStore.save(state);
    },
  };
}

function hydrateSettings(state: SettingsState | null): SettingsState {
  if (!state) {
    return DEFAULT_SETTINGS;
  }

  return {
    enhancementMode: Boolean(state.enhancementMode),
    acceptedDisclaimerVersion: state.acceptedDisclaimerVersion ?? null,
  };
}
