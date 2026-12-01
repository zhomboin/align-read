import { errors, type ProviderId, type ProviderStatus } from '../../src/shared/reader-messages';

export function ProviderStatusBar({
  provider,
  status,
  testing,
}: {
  provider: ProviderId;
  status: ProviderStatus;
  testing: boolean;
}) {
  const { configured, consent, hostPermission, lastCheck, appKeySuffix } = status;
  const suffix = provider === 'youdao' && appKeySuffix ? `（尾号 ${appKeySuffix}）` : '';

  if (testing) {
    return <div className="connection-status" data-tone="neutral" role="status">正在测试连接…</div>;
  }
  if (!configured) {
    return <div className="connection-status" data-tone="neutral" role="status">未保存密钥</div>;
  }
  if (!consent) {
    return <div className="connection-status" data-tone="warning" role="status">已保存密钥{suffix} · 待勾选外发同意并保存</div>;
  }
  if (!hostPermission) {
    return <div className="connection-status" data-tone="warning" role="status">已保存密钥{suffix} · 待授予浏览器域名访问权限</div>;
  }
  if (lastCheck?.error) {
    const reason = lastCheck.error === 'timeout' ? '等待翻译接口响应超时。' : errors[lastCheck.error];
    return (
      <div className="connection-status" data-tone="error" role="alert">
        <div><strong>连接测试失败</strong>{suffix} · {reason}</div>
        <time className="hint" dateTime={new Date(lastCheck.checkedAt).toISOString()}>
          {new Date(lastCheck.checkedAt).toLocaleString()}
        </time>
      </div>
    );
  }
  if (lastCheck) {
    return (
      <div className="connection-status" data-tone="success" role="status">
        <div><strong>连接测试通过</strong>{suffix}</div>
        <time className="hint" dateTime={new Date(lastCheck.checkedAt).toISOString()}>
          {new Date(lastCheck.checkedAt).toLocaleString()}
        </time>
      </div>
    );
  }
  return <div className="connection-status" data-tone="success" role="status">已就绪可用{suffix}</div>;
}
