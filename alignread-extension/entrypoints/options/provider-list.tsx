import { PROVIDER_IDS, TRANSLATION_PROVIDERS, type ProviderId, type ProviderStatus } from '../../src/shared/reader-messages';

type BadgeInfo = { text: string; tone: 'active' | 'ready' | 'warning' | 'idle' };

function providerBadge(id: ProviderId, current: ProviderId, status: ProviderStatus): BadgeInfo {
  const ready = status.configured && status.consent && status.hostPermission;
  if (id === current) {
    return ready ? { text: '当前使用', tone: 'active' } : { text: '当前 · 待配置', tone: 'warning' };
  }
  if (ready) return { text: '可用', tone: 'ready' };
  if (status.configured) return { text: '待授权', tone: 'warning' };
  return { text: '未配置', tone: 'idle' };
}

export function SetupStepper({ status, isCurrent }: { status: ProviderStatus; isCurrent: boolean }) {
  const step1Done = status.configured;
  const step2Done = status.configured && status.consent && status.hostPermission;
  const step3Done = step2Done && isCurrent;
  return (
    <ol className="setup-stepper" aria-label="首次配置步骤">
      <li data-done={step1Done || undefined} data-active={!step1Done || undefined}>1. 选择服务并填写密钥</li>
      <li data-done={step2Done || undefined} data-active={(step1Done && !step2Done) || undefined}>2. 勾选同意并保存授权</li>
      <li data-done={step3Done || undefined} data-active={(step2Done && !step3Done) || undefined}>3. 设为当前服务</li>
    </ol>
  );
}

export function ProviderList({
  selected,
  current,
  providers,
  disabled,
  onSelect,
}: {
  selected: ProviderId;
  current: ProviderId;
  providers: Record<ProviderId, ProviderStatus>;
  disabled: boolean;
  onSelect: (provider: ProviderId) => void;
}) {
  return (
    <div className="provider-list" role="listbox" aria-label="翻译服务列表">
      {PROVIDER_IDS.map((id) => {
        const badge = providerBadge(id, current, providers[id]);
        const isSelected = id === selected;
        return (
          <button
            key={id}
            type="button"
            role="option"
            data-provider={id}
            aria-selected={isSelected}
            className="provider-item"
            disabled={disabled}
            onClick={() => onSelect(id)}
          >
            <span className="provider-item-name">{TRANSLATION_PROVIDERS[id].label}</span>
            <span className="provider-badge" data-badge={badge.tone}>{badge.text}</span>
          </button>
        );
      })}
    </div>
  );
}
