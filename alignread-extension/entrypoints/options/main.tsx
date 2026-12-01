import { useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import {
  AI_PROVIDERS, EMPTY_AI_SERVICES, aiHostPermission, isAiProviderId, parseAiKey, parseAiSettings, type AiProviderId,
} from '../../src/shared/ai-settings';
import { ConfirmDialog } from '../../src/shared/confirm-dialog';
import { request } from '../../src/shared/extension';
import { LanguageFields } from '../../src/shared/language-fields';
import { DEFAULT_PARAGRAPH_SHORTCUT } from '../../src/shared/paragraph-shortcut';
import {
  DEFAULT_PDF_LOOK_AHEAD, LIMITS, MAX_YOUDAO_CREDENTIAL_LENGTH, PROVIDER_IDS, TRANSLATION_PROVIDERS, defaults, errors,
  type ProviderId, type ProviderStatus, type PublicSettings, type ReadingOptions, type YoudaoCredentials,
} from '../../src/shared/reader-messages';
import { AiProviderForm, type AiDraft, type FormFeedback } from './ai-provider-form';
import { PdfRangeSettings } from './pdf-range-settings';
import { ProviderList, SetupStepper } from './provider-list';
import { ProviderStatusBar } from './provider-status';
import { ShortcutSettings } from './shortcut-settings';
import '../../src/shared/settings-controls.css';
import './options.css';

const emptyYoudaoCredentials: YoudaoCredentials = { appKey: '', appSecret: '' };
const emptyStatus: ProviderStatus = { configured: false, consent: false, hostPermission: false, lastCheck: null };
const categoryLabels = {
  translation: '翻译服务',
  reading: '阅读偏好',
  pdf: 'PDF 阅读',
  shortcuts: '快捷键',
  sites: '站点与缓存',
} as const;
const categories = ['translation', 'reading', 'pdf', 'shortcuts', 'sites'] as const;
type Category = typeof categories[number];
type PreferenceCategory = 'reading' | 'sites';
type ReadingPreferences = ReadingOptions & Pick<PublicSettings, 'ratio' | 'syncScroll' | 'highlight' | 'dualComments' | 'replaceComments'>;
type PendingConfirm = { kind: 'reset' } | { kind: 'clear-provider'; provider: ProviderId };

const DOMAIN_PATTERN = /^(?:[a-z0-9-]+\.)*[a-z0-9-]+$/i;

function currentCategory(): Category {
  return categories.find((category) => location.hash === `#${category}`) ?? 'translation';
}

function readingPreferences({ source, target, range, ratio, syncScroll, highlight, dualComments, replaceComments }: ReadingPreferences): ReadingPreferences {
  return { source, target, range, ratio, syncScroll, highlight, dualComments, replaceComments };
}

function parseSiteLines(raw: string): { valid: string[]; invalid: string[] } {
  const tokens = raw.split(/[\n,\s]+/).map((item) => item.trim().toLowerCase().replace(/\.$/, '')).filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    if (!DOMAIN_PATTERN.test(token)) invalid.push(token);
    else if (!seen.has(token)) {
      seen.add(token);
      valid.push(token);
    }
  }
  return { valid, invalid };
}

function Options() {
  const [category, setCategory] = useState(currentCategory);
  const [editor, setEditor] = useState<ProviderId>();
  const [settings, setSettings] = useState<PublicSettings>({
    ...defaults, pdfLookAhead: DEFAULT_PDF_LOOK_AHEAD, paragraphShortcut: DEFAULT_PARAGRAPH_SHORTCUT,
    provider: 'google', aiServices: { ...EMPTY_AI_SERVICES },
    providers: Object.fromEntries(PROVIDER_IDS.map((provider) => [provider, emptyStatus])) as PublicSettings['providers'],
  });
  const [key, setKey] = useState('');
  const [googleConsent, setGoogleConsent] = useState(false);
  const [googleFeedback, setGoogleFeedback] = useState<FormFeedback>();
  const [youdao, setYoudao] = useState(emptyYoudaoCredentials);
  const [youdaoConsent, setYoudaoConsent] = useState(false);
  const [youdaoFeedback, setYoudaoFeedback] = useState<FormFeedback>();
  const [aiDrafts, setAiDrafts] = useState<Partial<Record<AiProviderId, AiDraft>>>({});
  const [aiFeedbacks, setAiFeedbacks] = useState<Partial<Record<AiProviderId, FormFeedback>>>({});
  const [providerFeedback, setProviderFeedback] = useState<FormFeedback>();
  const [reading, setReading] = useState(() => readingPreferences(defaults));
  const [cache, setCache] = useState(defaults.cache);
  const [sites, setSites] = useState('');
  const [saving, setBusy] = useState(true);
  const [testing, setTesting] = useState<ProviderId | null>(null);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState<{ category: PreferenceCategory | 'global'; text: string; tone: 'success' | 'error' }>();
  const [confirmState, setConfirmState] = useState<PendingConfirm>();

  const { google, youdao: youdaoStatus } = settings.providers;
  const busy = saving || testing !== null;
  const visibleEditor = editor ?? settings.provider;
  const aiEditor = isAiProviderId(visibleEditor) ? visibleEditor : null;
  const savedAi = aiEditor && settings.aiServices[aiEditor];
  const aiConfig = aiEditor && (aiDrafts[aiEditor] ?? {
    endpoint: savedAi?.endpoint ?? AI_PROVIDERS[aiEditor].endpoint,
    model: savedAi?.model ?? AI_PROVIDERS[aiEditor].model,
    apiKey: '', authorized: settings.providers[aiEditor].consent,
  });
  const googleEdited = Boolean(key.trim()) || googleConsent !== google.consent;
  const youdaoEdited = Boolean(youdao.appKey.trim() || youdao.appSecret.trim()) || youdaoConsent !== youdaoStatus.consent;
  const anyReadyProvider = PROVIDER_IDS.some((id) => {
    const item = settings.providers[id];
    return item.configured && item.consent && item.hostPermission;
  });

  function adopt(saved: PublicSettings) {
    setSettings(saved);
    setReading(readingPreferences(saved));
    setCache(saved.cache);
    setSites(saved.disabledSites.join('\n'));
    setEditor(undefined);
    setKey('');
    setGoogleConsent(saved.providers.google.consent);
    setYoudaoConsent(saved.providers.youdao.consent);
    setYoudao(emptyYoudaoCredentials);
    setAiDrafts({});
  }

  function adoptProviders(saved: PublicSettings) {
    setSettings((current) => ({ ...current, providers: saved.providers, provider: saved.provider, aiServices: saved.aiServices }));
  }

  useEffect(() => {
    const updateCategory = () => setCategory(currentCategory());
    window.addEventListener('hashchange', updateCategory);
    return () => window.removeEventListener('hashchange', updateCategory);
  }, []);

  useEffect(() => {
    void request<PublicSettings>({ type: 'settings' }).then((result) => {
      if (result.ok) adopt(result.value);
      else setLoadError(errors[result.error]);
      setBusy(false);
    });
  }, []);

  async function persistPreferences(section: PreferenceCategory, nextReading = reading, nextCache = cache, nextSitesRaw = sites) {
    if (section === 'sites') {
      const parsed = parseSiteLines(nextSitesRaw);
      if (parsed.invalid.length > 0) {
        setFeedback({ category: 'sites', text: `无效域名：${parsed.invalid[0]}`, tone: 'error' });
        return;
      }
      const preferences = { ...nextReading, cache: nextCache, disabledSites: parsed.valid };
      const result = await request<PublicSettings>({ type: 'save', preferences, scope: 'sites' });
      if (result.ok) {
        setSettings(result.value);
        setCache(result.value.cache);
        setSites(result.value.disabledSites.join('\n'));
        setFeedback({ category: 'sites', text: '设置已保存。', tone: 'success' });
      } else {
        setFeedback({ category: 'sites', text: errors[result.error], tone: 'error' });
      }
      return;
    }

    const preferences = { ...nextReading, cache: settings.cache, disabledSites: settings.disabledSites };
    const result = await request<PublicSettings>({ type: 'save', preferences, scope: 'reading' });
    if (result.ok) {
      setSettings(result.value);
      setFeedback({ category: 'reading', text: '设置已保存。', tone: 'success' });
    } else {
      setFeedback({ category: 'reading', text: errors[result.error], tone: 'error' });
    }
  }

  function updateReadingImmediate(patch: Partial<ReadingPreferences>) {
    const next = { ...reading, ...patch };
    setReading(next);
    void persistPreferences('reading', next);
  }

  async function clearCache() {
    setBusy(true);
    const result = await request<null>({ type: 'clear-cache' });
    setFeedback({
      category: 'sites',
      text: result.ok ? '缓存已清空。' : errors[result.error],
      tone: result.ok ? 'success' : 'error',
    });
    setBusy(false);
  }

  async function selectProvider(provider: ProviderId) {
    setBusy(true);
    setProviderFeedback(undefined);
    const result = await request<PublicSettings>({ type: 'select-provider', provider });
    if (result.ok) {
      adoptProviders(result.value);
      setEditor(provider);
      setProviderFeedback({ text: `已切换为 ${TRANSLATION_PROVIDERS[provider].label}。`, tone: 'success' });
    } else {
      setProviderFeedback({ text: errors[result.error], tone: 'error' });
    }
    setBusy(false);
  }

  function grantPermission(origin: string) {
    return browser.permissions.request({ origins: [origin] }).catch(() => false);
  }

  function setProviderFormFeedback(provider: ProviderId, value: FormFeedback | undefined) {
    if (provider === 'google') setGoogleFeedback(value);
    else if (provider === 'youdao') setYoudaoFeedback(value);
    else setAiFeedbacks((current) => ({ ...current, [provider]: value }));
  }

  async function saveGoogle(clear = false) {
    if (!clear && !key.trim() && !google.configured) {
      setGoogleFeedback({ text: '请填写 API 密钥。', tone: 'error' });
      return;
    }
    setBusy(true);
    setGoogleFeedback(undefined);
    const authorized = !clear && googleConsent && Boolean(key.trim() || google.configured);
    if (authorized) await grantPermission(TRANSLATION_PROVIDERS.google.origin);
    const result = await request<PublicSettings>({ type: 'save-google', authorized, key: clear ? '' : key.trim() || undefined });
    if (result.ok) {
      adoptProviders(result.value);
      setGoogleConsent(result.value.providers.google.consent);
      setKey('');
      setGoogleFeedback({ text: clear ? '凭据已清除。' : '配置已保存。', tone: 'success' });
    } else {
      setGoogleFeedback({ text: errors[result.error], tone: 'error' });
    }
    setBusy(false);
  }

  async function saveYoudao(clear = false) {
    const appKey = youdao.appKey.trim();
    const appSecret = youdao.appSecret.trim();
    const replacing = Boolean(appKey || appSecret);
    if (!clear && (replacing || !youdaoStatus.configured) && (!appKey || !appSecret)) {
      setYoudaoFeedback({ text: '请同时填写应用 ID 和应用密钥。', tone: 'error' });
      return;
    }
    setBusy(true);
    setYoudaoFeedback(undefined);
    const authorized = !clear && youdaoConsent;
    if (authorized) await grantPermission(TRANSLATION_PROVIDERS.youdao.origin);
    const credentials = clear ? null : replacing ? { appKey, appSecret } : undefined;
    const result = await request<PublicSettings>({ type: 'save-youdao', credentials, authorized });
    if (result.ok) {
      adoptProviders(result.value);
      setYoudaoConsent(result.value.providers.youdao.consent);
      setYoudao(emptyYoudaoCredentials);
      setYoudaoFeedback({ text: clear ? '凭据已清除。' : '配置已保存。', tone: 'success' });
    } else {
      setYoudaoFeedback({ text: errors[result.error], tone: 'error' });
    }
    setBusy(false);
  }

  async function saveAi(provider: AiProviderId, draft: AiDraft, clear = false) {
    const fields = clear ? null : parseAiSettings(provider, draft);
    const apiKey = parseAiKey(draft.apiKey);
    if (!clear && (!fields || (!apiKey && (draft.apiKey || fields.endpoint !== settings.aiServices[provider]?.endpoint)))) {
      setProviderFormFeedback(provider, { text: errors['ai-config'], tone: 'error' });
      return;
    }
    setBusy(true);
    setProviderFormFeedback(provider, undefined);
    const authorized = Boolean(fields) && draft.authorized;
    if (fields && authorized) await grantPermission(aiHostPermission(fields.endpoint));
    const config = fields ? { ...fields, apiKey: apiKey ?? undefined } : null;
    const result = await request<PublicSettings>({ type: 'save-ai', provider, config, authorized });
    if (result.ok) {
      adoptProviders(result.value);
      setAiDrafts((current) => ({ ...current, [provider]: undefined }));
      setProviderFormFeedback(provider, { text: clear ? '配置已清除。' : '配置已保存。', tone: 'success' });
    } else {
      setProviderFormFeedback(provider, { text: errors[result.error], tone: 'error' });
    }
    setBusy(false);
  }

  function originForProvider(provider: ProviderId): string | undefined {
    if (provider === 'google' || provider === 'youdao') return TRANSLATION_PROVIDERS[provider].origin;
    const saved = settings.aiServices[provider];
    return saved ? aiHostPermission(saved.endpoint) : undefined;
  }

  async function testConnection(provider: ProviderId, edited: boolean) {
    const status = settings.providers[provider];
    if (edited) {
      setProviderFormFeedback(provider, { text: '有未保存的修改，请先点击「保存」后再测试。', tone: 'error' });
      return;
    }
    if (!status.configured) {
      setProviderFormFeedback(provider, { text: '请先填写密钥并点击「保存」。', tone: 'error' });
      return;
    }
    if (!status.consent) {
      setProviderFormFeedback(provider, { text: '请先勾选同意发送待译文字并点击「保存」。', tone: 'error' });
      return;
    }
    if (!status.hostPermission) {
      const origin = originForProvider(provider);
      const granted = origin ? await grantPermission(origin) : false;
      if (!granted) {
        setProviderFormFeedback(provider, { text: '尚未授予浏览器域名访问权限。', tone: 'error' });
        return;
      }
    }
    setTesting(provider);
    setProviderFormFeedback(provider, undefined);
    const result = await request<PublicSettings>({ type: 'test-provider', provider });
    if (result.ok) {
      adoptProviders(result.value);
      const checkError = result.value.providers[provider].lastCheck?.error;
      setProviderFormFeedback(provider, checkError
        ? { text: checkError === 'timeout' ? '等待翻译接口响应超时。' : errors[checkError], tone: 'error' }
        : { text: '连接测试通过。', tone: 'success' });
    } else {
      setProviderFormFeedback(provider, { text: errors[result.error], tone: 'error' });
      const refreshed = await request<PublicSettings>({ type: 'settings' });
      if (refreshed.ok) adoptProviders(refreshed.value);
    }
    setTesting(null);
  }

  async function executeReset() {
    setConfirmState(undefined);
    setBusy(true);
    const result = await request<PublicSettings>({ type: 'reset' });
    if (result.ok) {
      adopt(result.value);
      setGoogleFeedback(undefined);
      setYoudaoFeedback(undefined);
      setAiFeedbacks({});
      setProviderFeedback(undefined);
      setFeedback({ category: 'global', text: '已恢复默认设置。', tone: 'success' });
    } else {
      setFeedback({ category: 'global', text: errors[result.error], tone: 'error' });
    }
    setBusy(false);
  }

  function handleConfirm() {
    if (!confirmState) return;
    if (confirmState.kind === 'reset') {
      void executeReset();
      return;
    }
    const target = confirmState.provider;
    setConfirmState(undefined);
    if (target === 'google') void saveGoogle(true);
    else if (target === 'youdao') void saveYoudao(true);
    else if (aiConfig) void saveAi(target, aiConfig, true);
  }

  const ratio = Math.round(reading.ratio * 100);

  return <div className="settings-shell">
    <header className="settings-header">
      <div className="brand">
        <img src="/icons/48.png" width="32" height="32" alt="" />
        <div>
          <h1>AlignRead · 对阅设置</h1>
          <small className="hint">版本 {browser.runtime.getManifest().version}</small>
        </div>
      </div>
      <button className="quiet destructive reset" type="button" disabled={busy}
        onClick={() => setConfirmState({ kind: 'reset' })}>恢复默认设置</button>
    </header>

    <nav className="settings-nav" aria-label="设置分类">
      {categories.map((id) => (
        <a key={id} href={`#${id}`} aria-current={category === id ? 'page' : undefined}>
          {categoryLabels[id]}
        </a>
      ))}
    </nav>

    <main>
      {loadError && <p className="feedback" data-tone="error" role="alert">{loadError}</p>}
      {feedback?.category === 'global' && (
        <p className="feedback global-feedback" data-tone={feedback.tone} role={feedback.tone === 'error' ? 'alert' : 'status'}>
          {feedback.text}
        </p>
      )}

      {category === 'translation' && (
        <div className="translation-section">
          {!anyReadyProvider && (
            <SetupStepper status={settings.providers[visibleEditor]} isCurrent={visibleEditor === settings.provider} />
          )}
          <div className="provider-workspace">
            <ProviderList
              selected={visibleEditor}
              current={settings.provider}
              providers={settings.providers}
              disabled={busy}
              onSelect={(next) => { setEditor(next); setProviderFeedback(undefined); }}
            />
            <section className="panel provider-detail" aria-label="翻译服务配置">
              <div className="provider-detail-header">
                <div>
                  <h2>{TRANSLATION_PROVIDERS[visibleEditor].label}</h2>
                  <p className="hint provider-current" role="status">
                    当前服务：{TRANSLATION_PROVIDERS[settings.provider].label}
                  </p>
                </div>
                <button className="set-current-provider" type="button"
                  disabled={busy || visibleEditor === settings.provider}
                  onClick={() => void selectProvider(visibleEditor)}>
                  {visibleEditor === settings.provider ? '当前正在使用' : '设为当前服务'}
                </button>
              </div>
              {providerFeedback && (
                <p className="feedback" data-tone={providerFeedback.tone} role={providerFeedback.tone === 'error' ? 'alert' : 'status'}>
                  {providerFeedback.text}
                </p>
              )}
              <ProviderStatusBar
                provider={visibleEditor}
                status={settings.providers[visibleEditor]}
                testing={testing === visibleEditor}
              />
              <div className="provider-layout">
                {aiEditor && aiConfig ? (
                  <AiProviderForm
                    key={aiEditor}
                    provider={aiEditor}
                    draft={aiConfig}
                    saved={savedAi}
                    status={settings.providers[aiEditor]}
                    busy={busy}
                    feedback={aiFeedbacks[aiEditor]}
                    onChange={(draft) => setAiDrafts((current) => ({ ...current, [aiEditor]: draft }))}
                    onSave={() => void saveAi(aiEditor, aiConfig, false)}
                    onClear={() => setConfirmState({ kind: 'clear-provider', provider: aiEditor })}
                    onTest={(edited) => void testConnection(aiEditor, edited)}
                  />
                ) : visibleEditor === 'youdao' ? (
                  <form key="youdao" aria-label="有道智云" onSubmit={(event) => { event.preventDefault(); void saveYoudao(); }}>
                    <label className="field">应用 ID（AppKey）
                      <input type="text" autoComplete="off" spellCheck={false} value={youdao.appKey}
                        maxLength={MAX_YOUDAO_CREDENTIAL_LENGTH} required={!youdaoStatus.configured} disabled={busy}
                        placeholder={youdaoStatus.configured ? '留空保留当前应用 ID' : undefined}
                        onChange={(event) => setYoudao({ ...youdao, appKey: event.target.value })} />
                    </label>
                    <label className="field">应用密钥（AppSecret）
                      <input type="password" autoComplete="off" spellCheck={false} value={youdao.appSecret}
                        maxLength={MAX_YOUDAO_CREDENTIAL_LENGTH} required={!youdaoStatus.configured} disabled={busy}
                        placeholder={youdaoStatus.configured ? '留空保留当前应用密钥' : undefined}
                        onChange={(event) => setYoudao({ ...youdao, appSecret: event.target.value })} />
                    </label>
                    <label className="check"><input type="checkbox" checked={youdaoConsent} disabled={busy}
                      onChange={(event) => setYoudaoConsent(event.target.checked)} />
                      <span>同意将待译文字和语言参数发送给有道智云</span>
                    </label>
                    <div className="actions">
                      <button className="primary" type="submit" disabled={busy}>保存</button>
                      <button type="button" className="test-connection" disabled={busy}
                        onClick={() => void testConnection('youdao', youdaoEdited)}>测试连接</button>
                      {youdaoStatus.configured && <button className="quiet destructive" type="button" disabled={busy}
                        onClick={() => setConfirmState({ kind: 'clear-provider', provider: 'youdao' })}>清除配置</button>}
                    </div>
                    <p className="feedback" data-tone={youdaoFeedback?.tone} role={youdaoFeedback?.tone === 'error' ? 'alert' : 'status'}>
                      {youdaoFeedback?.text ?? ''}
                    </p>
                  </form>
                ) : (
                  <form key="google" aria-label={TRANSLATION_PROVIDERS.google.label}
                    onSubmit={(event: FormEvent) => { event.preventDefault(); void saveGoogle(false); }}>
                    <label className="field">API 密钥
                      <input type="password" autoComplete="off" spellCheck={false} value={key} maxLength={250}
                        required={!google.configured}
                        placeholder={google.configured ? '留空保留当前密钥' : undefined}
                        disabled={busy} onChange={(event) => setKey(event.target.value)} />
                    </label>
                    <label className="check"><input type="checkbox" checked={googleConsent} disabled={busy}
                      onChange={(event) => setGoogleConsent(event.target.checked)} />
                      <span>同意将待译文字和语言参数发送给 Google Cloud Translation</span>
                    </label>
                    <div className="actions">
                      <button className="primary" type="submit" disabled={busy}>保存</button>
                      <button type="button" className="test-connection" disabled={busy}
                        onClick={() => void testConnection('google', googleEdited)}>测试连接</button>
                      {google.configured && <button className="quiet destructive" type="button" disabled={busy}
                        onClick={() => setConfirmState({ kind: 'clear-provider', provider: 'google' })}>清除配置</button>}
                    </div>
                    <p className="feedback" data-tone={googleFeedback?.tone} role={googleFeedback?.tone === 'error' ? 'alert' : 'status'}>
                      {googleFeedback?.text ?? ''}
                    </p>
                  </form>
                )}
              </div>
            </section>
          </div>
        </div>
      )}

      {category === 'reading' && (
        <form className="preference-form" onSubmit={(event) => { event.preventDefault(); void persistPreferences('reading'); }}>
          <section className="panel">
            <h3>语言与范围</h3>
            <LanguageFields value={reading} change={(value) => updateReadingImmediate(value)} locked={busy} />
          </section>
          <section className="panel reading-panel">
            <h3>阅读选项</h3>
            <label className="check"><input type="checkbox" checked={reading.dualComments} disabled={busy}
              onChange={(event) => updateReadingImmediate({ dualComments: event.target.checked })} />
              <span>在双栏中翻译代码注释</span></label>
            <label className="check"><input type="checkbox" checked={reading.replaceComments} disabled={busy}
              onChange={(event) => updateReadingImmediate({ replaceComments: event.target.checked })} />
              <span>在原网页中翻译代码注释</span></label>
            <label className="check"><input type="checkbox" checked={reading.syncScroll} disabled={busy}
              onChange={(event) => updateReadingImmediate({ syncScroll: event.target.checked })} />
              <span>默认开启同步滚动</span></label>
            <label className="check"><input type="checkbox" checked={reading.highlight} disabled={busy}
              onChange={(event) => updateReadingImmediate({ highlight: event.target.checked })} />
              <span>默认开启悬停高亮</span></label>
            <div className="range-field">
              <label htmlFor="original-width">原文栏默认宽度</label>
              <span className="range-value" aria-hidden="true">{ratio}%</span>
              <input id="original-width" type="range" min={LIMITS.minRatio * 100} max={LIMITS.maxRatio * 100}
                value={ratio} aria-valuetext={`${ratio}%`} disabled={busy}
                onChange={(event) => updateReadingImmediate({ ratio: Number(event.target.value) / 100 })} />
            </div>
          </section>
          <footer className="actions">
            <button className="primary" type="submit" disabled={busy}>保存</button>
            <p className="feedback" data-tone={feedback?.category === 'reading' ? feedback.tone : undefined}
              role={feedback?.category === 'reading' && feedback.tone === 'error' ? 'alert' : 'status'}>
              {feedback?.category === 'reading' ? feedback.text : ''}
            </p>
          </footer>
        </form>
      )}

      {category === 'pdf' && (
        <PdfRangeSettings value={settings.pdfLookAhead} disabled={busy || Boolean(loadError)}
          onSaved={(pdfLookAhead) => setSettings((current) => ({ ...current, pdfLookAhead }))} />
      )}

      {category === 'shortcuts' && (
        <ShortcutSettings value={settings.paragraphShortcut} disabled={busy || Boolean(loadError)}
          onSaved={(paragraphShortcut) => setSettings((current) => ({ ...current, paragraphShortcut }))} />
      )}

      {category === 'sites' && (
        <form className="preference-form" onSubmit={(event) => { event.preventDefault(); void persistPreferences('sites'); }}>
          <section className="panel">
            <label className="field" htmlFor="disabled-sites">禁用域名</label>
            <textarea id="disabled-sites" rows={4} value={sites} disabled={busy} spellCheck={false}
              onChange={(event) => { setSites(event.target.value); setFeedback(undefined); }}
              placeholder="每行一个域名，例如 example.com" />
          </section>
          <section className="panel cache-panel">
            <h3>翻译缓存</h3>
            <label className="check"><input type="checkbox" checked={cache} disabled={busy}
              onChange={(event) => {
                const next = event.target.checked;
                setCache(next);
                void persistPreferences('sites', reading, next, sites);
              }} /><span>启用本页临时译文缓存</span></label>
            <div className="actions">
              <button type="button" disabled={busy} onClick={() => void clearCache()}>清空缓存</button>
            </div>
          </section>
          <footer className="actions">
            <button className="primary" type="submit" disabled={busy}>保存</button>
            <p className="feedback" data-tone={feedback?.category === 'sites' ? feedback.tone : undefined}
              role={feedback?.category === 'sites' && feedback.tone === 'error' ? 'alert' : 'status'}>
              {feedback?.category === 'sites' ? feedback.text : ''}
            </p>
          </footer>
        </form>
      )}
    </main>

    <ConfirmDialog
      open={Boolean(confirmState)}
      title={confirmState?.kind === 'reset' ? '恢复默认设置' : '清除服务配置'}
      description={confirmState?.kind === 'reset'
        ? '此操作将恢复所有默认偏好，并移除已保存的服务密钥与翻译授权。'
        : `确认移除 ${confirmState?.kind === 'clear-provider' ? TRANSLATION_PROVIDERS[confirmState.provider].label : ''} 的已保存密钥与授权？`}
      confirmLabel={confirmState?.kind === 'reset' ? '确认恢复' : '确认清除'}
      onConfirm={handleConfirm}
      onCancel={() => setConfirmState(undefined)}
    />
  </div>;
}

createRoot(document.getElementById('root')!).render(<Options />);
