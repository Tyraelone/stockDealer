export interface SettingsPanelProps {
  enhancementMode: boolean;
  acceptedDisclaimerVersion: string | null;
  currentDisclaimerVersion: string;
  onEnhancementModeChange: (value: boolean) => void;
  onAcceptDisclaimer: () => void;
}

export function SettingsPanel({
  enhancementMode,
  acceptedDisclaimerVersion,
  currentDisclaimerVersion,
  onEnhancementModeChange,
  onAcceptDisclaimer,
}: SettingsPanelProps) {
  const isCurrentDisclaimerAccepted =
    acceptedDisclaimerVersion === currentDisclaimerVersion;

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
        {isCurrentDisclaimerAccepted ? `Accepted (${currentDisclaimerVersion})` : 'Pending'}
      </p>
      <button type="button" onClick={onAcceptDisclaimer}>
        Accept current disclaimer
      </button>
    </section>
  );
}
