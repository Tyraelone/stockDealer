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
    <section className="settings-panel" aria-label="工作台设置">
      <label className="toggle-row" htmlFor="enhancement-mode">
        <input
          id="enhancement-mode"
          type="checkbox"
          checked={enhancementMode}
          onChange={(event) => onEnhancementModeChange(event.target.checked)}
        />
        启用增强解释
      </label>
      <p className="settings-copy">
        风险提示确认状态：
        {' '}
        {isCurrentDisclaimerAccepted ? `已确认 (${currentDisclaimerVersion})` : '待确认'}
      </p>
      <button className="secondary-button" type="button" onClick={onAcceptDisclaimer}>
        确认当前风险提示
      </button>
    </section>
  );
}
