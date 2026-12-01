import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import { request } from '../../src/shared/extension';
import { LanguageFields } from '../../src/shared/language-fields';
import { currentPdf, pdfAddress } from '../../src/shared/pdf-source';
import {
  TRANSLATION_PROVIDERS, defaults, errors, isProviderId, selectedProviderAccess,
  type ErrorCode, type PageState, type ProviderId, type ReaderControl, type ReaderMode, type ReadingOptions, type ReaderState,
} from '../../src/shared/reader-messages';
import { READER_MODE_OPTIONS } from '../../src/shared/reader-mode-options';
import '../../src/shared/settings-controls.css';
import './popup.css';

const progressLabels = {
  preparing: '正在提取页面内容', translating: '正在翻译', paused: '已暂停',
  partial: '已显示部分译文', ready: '翻译完成', error: '翻译遇到问题',
};
const stopLabels: Record<ReaderMode, string> = {
  dual: '关闭双栏',
  bilingual: '关闭段落双语',
  replace: '恢复原文',
};
const providers = Object.keys(TRANSLATION_PROVIDERS).filter(isProviderId);

function Popup() {
  const [tabId, setTabId] = useState<number>();
  const [pdfTab, setPdfTab] = useState(false);
  const [panelReady, setPanelReady] = useState(false);
  const [panelError, setPanelError] = useState(false);
  const [page, setPage] = useState<PageState>();
  const [choice, setChoice] = useState<ReadingOptions>(defaults);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorCode>();
  const [confirmedProvider, setConfirmedProvider] = useState<ProviderId>();
  const initialized = useRef(false);
  const modeButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const provider = page?.settings.provider;
  const confirmSensitive = provider !== undefined && confirmedProvider === provider;
  const reader = page?.reader;
  const readerMode = reader?.mode ?? 'dual';

  useEffect(() => {
    let disposed = false;
    void browser.tabs.query({ active: true, currentWindow: true }).then(async ([tab]) => {
      if (disposed) return;
      if (tab?.id === undefined) { setError('unsupported-page'); return; }
      const isPdf = Boolean(pdfAddress(tab.pendingUrl) ?? await currentPdf(tab.id, tab.url)) ||
        (!tab.url && /\.pdf$/i.test(tab.title ?? ''));
      if (disposed) return;
      setTabId(tab.id);
      setPdfTab(isPdf);
      if (isPdf) {
        void browser.sidePanel.setOptions({ tabId: tab.id, path: 'pdf.html#' + tab.id, enabled: true })
          .then(() => { if (!disposed) setPanelReady(true); }, () => { if (!disposed) setPanelError(true); });
      }
    }, () => { if (!disposed) setError('unavailable'); });
    return () => { disposed = true; };
  }, []);

  useEffect(() => {
    if (tabId === undefined || pending) return;
    let disposed = false;
    let timer = 0;
    const update = async () => {
      const result = await request<PageState>({ type: 'page', tabId });
      if (disposed) return;
      if (result.ok) {
        setPage(result.value);
        if (!initialized.current) {
          initialized.current = true;
          setChoice(result.value.reader?.options ?? result.value.settings);
          setError(undefined);
        }
      } else if (!initialized.current) setError(result.error);
      timer = window.setTimeout(() => void update(), 900);
    };
    void update();
    return () => { disposed = true; clearTimeout(timer); };
  }, [tabId, pending]);

  async function switchProvider(next: string) {
    if (tabId === undefined || pending || next === provider || !isProviderId(next)) return;
    setPending(true);
    setError(undefined);
    const result = await request<PageState>({ type: 'switch-provider', tabId, provider: next });
    if (result.ok) {
      setPage(result.value);
      setConfirmedProvider(undefined);
    } else setError(result.error);
    setPending(false);
  }

  async function execute(command: 'start' | ReaderControl, targetMode: ReaderMode = readerMode) {
    if (tabId === undefined || provider === undefined || pending) return;
    setPending(true);
    setError(undefined);
    const result = await request<ReaderState | null>(command === 'start'
      ? { type: 'start', tabId, provider, options: choice, mode: targetMode, confirmSensitive }
      : { type: 'control', tabId, command });
    if (result.ok) {
      setPage((current) => current && ({ ...current, reader: result.value }));
    } else setError(result.error);
    setPending(false);
  }

  async function toggleSelection(kind: 'selection' | 'paragraph') {
    if (tabId === undefined || provider === undefined || !page || pending) return;
    const field = kind === 'paragraph' ? 'paragraphEnabled' : 'selectionEnabled';
    const enable = !page[field];
    setPending(true);
    setError(undefined);
    const result = await request<null>(enable
      ? { type: `${kind}-start`, tabId, provider, options: choice, confirmSensitive }
      : { type: `${kind}-stop`, tabId });
    if (result.ok) setPage((current) => current && ({ ...current, [field]: enable }));
    else setError(result.error);
    setPending(false);
  }

  function handleModeKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const nextIndex = (currentIndex + delta + READER_MODE_OPTIONS.length) % READER_MODE_OPTIONS.length;
    modeButtons.current[nextIndex]?.focus();
  }

  const active = Boolean(reader && (reader.status !== 'error' || reader.total > 0));
  const retry = (reader?.failed ?? 0) > 0 || reader?.error === 'timeout';
  const access = page && selectedProviderAccess(page.settings);
  const configuredProviders = page ? providers.filter((id) => page.settings.providers[id].configured) : [];
  const setup = Boolean(access && (!access.configured || !access.authorized));
  const blocked = pending || !page || Boolean(page.error || (page.sensitive && !confirmSensitive));
  const info = error ?? page?.error ?? reader?.error ??
    (setup && access ? (access.configured ? 'consent-required' : 'not-configured') : undefined);

  return <main>
    <header>
      <div className="brand"><img src="/icons/32.png" alt="" width="20" height="20" /><h1>AlignRead</h1></div>
      <div className="header-actions">
        <button type="button" className="open-settings" onClick={() => void browser.runtime.openOptionsPage()}>设置</button>
        {!pdfTab && <button type="button" disabled={tabId === undefined}
          onClick={() => void browser.tabs.create({ url: browser.runtime.getURL('/pdf.html') })}>PDF</button>}
      </div>
    </header>

    {pdfTab && tabId !== undefined && <section className="primary-card pdf-actions">
      <button type="button" className="primary" disabled={!panelReady} onClick={() => {
        void browser.sidePanel.open({ tabId }).then(() => window.close(), () => setPanelError(true));
      }}>在此页对照翻译</button>
      <button type="button" onClick={() => {
        void browser.tabs.create({ url: browser.runtime.getURL('/pdf.html') + '#inplace=' + tabId })
          .then(() => window.close(), () => setError('unavailable'));
      }}>在新标签页原位翻译</button>
    </section>}
    {panelError && <p className="notice notice-error" role="alert">无法打开侧边栏，请重新打开扩展后重试。</p>}

    {!pdfTab && <>
      {page?.sensitive && <label className="check sensitive notice notice-warning">
        <input type="checkbox" checked={confirmSensitive} disabled={pending}
          onChange={(event) => setConfirmedProvider(event.target.checked ? provider : undefined)} />
        <span>确认可向当前翻译服务发送此敏感页面的文字</span>
      </label>}

      {info && <p className="notice notice-error" role="alert">{errors[info]}</p>}

      {setup ? (
        <section className="primary-card setup-card">
          <button type="button" className="primary setup-cta" onClick={() => void browser.runtime.openOptionsPage()}>
            配置翻译服务
          </button>
        </section>
      ) : (
        <section className="primary-card" aria-label="网页翻译">
          <div className="mode-actions" role="group" aria-label="翻译模式">
            {READER_MODE_OPTIONS.map((option, index) => {
              const isCurrent = active && readerMode === option.value;
              const isDefaultStart = !active && option.value === 'dual';
              return (
                <button
                  key={option.value}
                  ref={(element) => { modeButtons.current[index] = element; }}
                  type="button"
                  data-mode={option.value}
                  className={isDefaultStart ? 'primary mode-action' : 'mode-action'}
                  aria-pressed={active ? isCurrent : undefined}
                  disabled={blocked || (active && isCurrent)}
                  onKeyDown={(event) => handleModeKeyDown(event, index)}
                  onClick={() => void execute('start', option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {reader && !reader.error && reader.status !== 'ready' && (
            <div className="progress-box" role="status">
              <div className="progress-line">
                <span>{progressLabels[reader.status]}</span>
                {reader.total > 0 && <span className="progress-num">{reader.done}/{reader.total}</span>}
              </div>
              {reader.total > 0 && <progress max={reader.total} value={reader.done + reader.failed} aria-label="翻译进度" />}
            </div>
          )}
          {reader && !reader.error && reader.status === 'ready' && (
            <p className="progress-ready" role="status">
              {reader.total === 0 ? '已显示原文' : `翻译完成 · ${reader.done}/${reader.total}`}
            </p>
          )}

          {active && (
            <div className="session-controls">
              {reader && (!retry || !reader.error) && (reader.status === 'paused' || reader.done + reader.failed < reader.total) && (
                <button type="button" disabled={pending}
                  onClick={() => void execute(reader.status === 'paused' || reader.error ? 'resume' : 'pause')}>
                  {reader.status === 'paused' || reader.error ? '继续' : '暂停'}
                </button>
              )}
              {retry && (
                <button type="button" className="primary" disabled={pending} onClick={() => void execute('retry')}>
                  重试失败项
                </button>
              )}
              <button type="button" className="stop-action" disabled={pending} onClick={() => void execute('stop')}>
                {stopLabels[readerMode]}
              </button>
              <button type="button" className="quiet retranslate-action" disabled={pending}
                onClick={() => void execute('start', readerMode)}>
                重新翻译
              </button>
            </div>
          )}
        </section>
      )}

      <div className="selection-actions">
        <button type="button" disabled={page?.selectionEnabled ? pending : blocked || setup}
          aria-pressed={Boolean(page?.selectionEnabled)}
          onClick={() => void toggleSelection('selection')}>
          {page?.selectionEnabled ? '关闭选词翻译' : '开启选词翻译'}
        </button>
        <div className="paragraph-toggle-group">
          <button type="button" disabled={page?.paragraphEnabled ? pending : blocked || setup || (active && readerMode === 'bilingual')}
            aria-pressed={Boolean(page?.paragraphEnabled)}
            onClick={() => void toggleSelection('paragraph')}>
            {page?.paragraphEnabled ? '关闭段落翻译' : '开启段落翻译'}
          </button>
          {page && <a className="shortcut-settings" href="options.html#shortcuts" target="_blank" rel="noopener noreferrer">
            快捷键 · {page.settings.paragraphShortcut}
          </a>}
        </div>
      </div>

      <section className="config-card" aria-label="翻译选项">
        <LanguageFields value={choice} change={setChoice} locked={pending || Boolean(page?.error)} />
        {page && <label className="field provider-field">翻译服务
          <select value={access?.configured ? provider : ''} disabled={pending || configuredProviders.length === 0}
            onChange={(event) => void switchProvider(event.target.value)}>
            {!access?.configured && <option value="" disabled>
              {configuredProviders.length ? '选择已配置的服务' : '暂无已配置的服务'}
            </option>}
            {configuredProviders.map((id) => {
              const { consent, hostPermission } = page.settings.providers[id];
              return <option key={id} value={id}>
                {TRANSLATION_PROVIDERS[id].label}{consent && hostPermission ? '' : '（待授权）'}
              </option>;
            })}
          </select>
        </label>}
      </section>
    </>}
  </main>;
}

createRoot(document.getElementById('root')!).render(<Popup />);
