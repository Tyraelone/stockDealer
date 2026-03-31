export interface SettingsPanelProps {
  enhancementMode: boolean;
  acceptedDisclaimerVersion: string | null;
  onEnhancementModeChange: (value: boolean) => void;
  onAcceptDisclaimer: () => void;
}

export function SettingsPanel({
  enhancementMode,
  acceptedDisclaimerVersion,
  onEnhancementModeChange,
  onAcceptDisclaimer,
}: SettingsPanelProps) {
  return (
    <section aria-label="settings">
      <h2>Settings</h2>
      <label htmlFor="enhancement-mode">
        <input
          id="enhancement-mode"
          type="checkbox"
          checked={enhancementMode}
          onChange={(event) => onEnhancementModeChange(event.target.checked)}
        />
        Enable enhanced explanations
      </label>
      <p>
        Disclaimer status:{' '}
        {acceptedDisclaimerVersion ? `Accepted (${acceptedDisclaimerVersion})` : 'Pending'}
      </p>
      <button type="button" onClick={onAcceptDisclaimer}>
        Accept current disclaimer
      </button>
    </section>
  );
}
